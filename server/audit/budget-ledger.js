import { createHash, createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { z } from "zod";
import { auditStageReservation } from "./budget-input.js";
import { reconcileAuditUsage } from "./budget-pricing.js";

let script;
export const BUDGET_KEY = "bimcode:audit:budget:{audit-credits}:v1:ledger";
const witness = BUDGET_KEY + ":bootstrap";
const envName = z.enum(["production", "preview", "development"]);
const label = z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/);
const opaque = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const decimal = z.string().regex(/^(0|[1-9][0-9]{0,31})$/);
const limitMoney = decimal.refine(
  (n) => BigInt(n) <= BigInt(Number.MAX_SAFE_INTEGER),
);
const bindingSchema = z.strictObject({
  generation: label,
  pilotId: label,
  policyVersion: label,
  priceCardVersion: label,
});
const amountSchema = z.strictObject({
  calls: count,
  tokens: count,
  estimatedMicroUsd: limitMoney,
});
const scopeSchema = z.strictObject({
  day: amountSchema,
  month: amountSchema,
  pilotMicroUsd: limitMoney,
  maxActiveFinals: z.number().int().min(0).max(256),
});
const noAllowance = { calls: 0, tokens: 0, estimatedMicroUsd: "0" };
const noDevelopment = {
  day: noAllowance,
  month: noAllowance,
  pilotMicroUsd: "0",
  maxActiveFinals: 0,
};
const policySchema = z.strictObject({
  limits: z.strictObject({
    all: scopeSchema,
    production: scopeSchema,
    preview: scopeSchema,
    development: scopeSchema.default(noDevelopment),
  }),
  maxReceipts: z.number().int().min(2).max(256),
  retentionDays: z.number().int().min(30).max(365).default(45),
});
const day = z.iso.date();
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const openingSchema = z
  .array(
    z.strictObject({
      period: z.union([day, month, z.literal("pilot"), z.literal("carry")]),
      environment: envName,
      amount: amountSchema,
    }),
  )
  .max(48);
const quoteSchema = z.strictObject({
  priceCardVersion: label,
  countedInputTokens: count,
  inputLimit: count,
  outputLimit: count,
  reservedMicroUsd: limitMoney,
});
const receiptSchema = z.strictObject({
  id: opaque,
  environment: envName,
  generation: label,
  pilotId: label,
  policyVersion: label,
  reservation: quoteSchema,
  utcDay: day,
  utcMonth: month,
});
const wireReceipt = receiptSchema.extend({ reservation: z.string().max(512) });
const dispatchGrant = z.strictObject({
  status: z.literal("granted"),
  nonce: z.uuid(),
  fingerprint: opaque,
  receipt: wireReceipt,
});
const states = z.enum([
  "HELD",
  "RESERVED",
  "DISPATCHED",
  "SETTLED",
  "RELEASED",
  "UNCERTAIN",
]);
const vector = z.tuple([decimal, decimal, decimal]);
const four = z.strictObject({
  all: vector,
  production: vector,
  preview: vector,
  development: vector,
});
const inspection = z.strictObject({
  checkpoint: z.string().regex(/^[0-9a-f]{40}$/),
  now: count,
  started: count.optional(),
  ends: count.optional(),
  paused: z.boolean(),
  incident: z.boolean(),
  fixed: z.record(z.string(), four),
  floating: four,
  activeFinals: z.strictObject({
    all: count,
    production: count,
    preview: count,
    development: count,
  }),
  states: z.partialRecord(states, count),
  count,
  day,
  month,
});
const hash = (text) => createHash("sha256").update(text).digest("hex");
/** @template T @param {z.ZodType<T>} schema @param {unknown} value @returns {T} */
const parsed = (schema, value) => {
  const data = schema.safeParse(value);
  if (!data.success) throw new Error("Invalid internal budget input");
  return data.data;
};
const amounts = (v) => [String(v.calls), String(v.tokens), v.estimatedMicroUsd];

/** Values used to form this digest never enter Redis. Keep the server key stable through retention. */
export function budgetHmac(key, ...parts) {
  if (
    !Buffer.isBuffer(key) ||
    key.length < 32 ||
    !parts.length ||
    !parts.every((p) => typeof p === "string")
  )
    throw new Error("Invalid budget identity");
  return createHmac("sha256", key).update(JSON.stringify(parts)).digest("hex");
}

function qualifiedQuote(stage, binding, value) {
  const supplied = parsed(quoteSchema, value);
  const quote = auditStageReservation(
    stage,
    binding.priceCardVersion,
    supplied.countedInputTokens,
  );
  if (JSON.stringify(supplied) !== JSON.stringify(quote))
    throw new Error("Budget reservation mismatch");
  return quote;
}
function quoteAmount(q) {
  return ["1", String(q.inputLimit + q.outputLimit), q.reservedMicroUsd];
}
function validateReceipt(input, b, env, id) {
  const r = parsed(receiptSchema, input);
  if (
    r.id !== id ||
    r.environment !== env ||
    r.generation !== b.generation ||
    r.pilotId !== b.pilotId ||
    r.policyVersion !== b.policyVersion ||
    !r.utcDay.startsWith(r.utcMonth + "-")
  )
    throw new Error("Budget receipt mismatch");
  qualifiedQuote(
    r.reservation.outputLimit ===
      auditStageReservation("decision", b.priceCardVersion).outputLimit
      ? "decision"
      : "assessment",
    b,
    r.reservation,
  );
  return r;
}

const successes = {
  preflight: "ready",
  verifyInitialization: "absent",
  initialize: "initialized",
  activate: "activated",
  pause: "paused",
  resume: "resumed",
  inspect: "inspected",
  recover: "recovered",
  admit: "reserved",
  prepareFinal: "reserved",
  claim: "granted",
  lookup: "found",
  cancel: "released",
  reap: "released",
  settle: "applied",
  uncertain: "uncertain",
  prune: "pruned",
};
const noGrant = ["conflict", "denied", "duplicate", "stale", "unavailable"];
function client(command, identity) {
  script ??= readFileSync(
    new URL("./budget-ledger.lua", import.meta.url),
    "utf8",
  );
  const b = parsed(bindingSchema, identity);
  auditStageReservation("assessment", b.priceCardVersion);
  /** @param {string} action @param {Record<string, any>} p */
  async function run(action, p = {}) {
    const nonce = randomUUID();
    try {
      const raw = await command([
        "EVAL",
        script,
        "2",
        BUDGET_KEY,
        witness,
        action,
        JSON.stringify(b),
        JSON.stringify(p),
        nonce,
      ]);
      const result = JSON.parse(raw);
      if (typeof raw !== "string" || result.nonce !== nonce) throw new Error();
      const status = result.status;
      if (noGrant.includes(status)) {
        if (
          status === "denied" &&
          action === "admit" &&
          p.kind === "decision" &&
          result.next === "finalize_with_unknowns"
        )
          return { status, next: "finalize_with_unknowns" };
        return result.state === undefined
          ? { status }
          : { status, state: parsed(states, result.state) };
      }
      if (status !== successes[action]) throw new Error();
      if (status === "inspected") {
        const data = result.data;
        // Upstash can encode the empty Lua table of receipt-state counts as [].
        if (
          data?.count === 0 &&
          Array.isArray(data.states) &&
          data.states.length === 0
        )
          data.states = {};
        return { status, data: parsed(inspection, data) };
      }
      if (status === "released" || status === "pruned")
        return { status, count: parsed(count, result.count) };
      if (status === "granted" || status === "found") {
        const state =
          status === "granted" ? "DISPATCHED" : parsed(states, result.state);
        if (
          !result.receipt &&
          status === "found" &&
          ["HELD", "RESERVED", "RELEASED"].includes(state)
        )
          return { status, state };
        const r =
          status === "granted"
            ? parsed(dispatchGrant, result).receipt
            : parsed(wireReceipt, result.receipt);
        if (status === "granted" && result.fingerprint !== p.fingerprint)
          throw new Error("Budget claim mismatch");
        const receipt = validateReceipt(
          { ...r, reservation: JSON.parse(r.reservation) },
          b,
          p.environment,
          p.id,
        );
        return { status, state, receipt };
      }
      return { status };
    } catch {
      // A write may have committed. Never retry it or infer authority from an unreadable acknowledgment.
      return { status: "indeterminate" };
    }
  }
  return { b, run };
}

/** Server-only operation surface. Environment is trusted deployment configuration. */
export function createBudgetLedger(command, identity, environment) {
  const { b, run } = client(command, identity);
  const env = parsed(envName, environment);
  const target = (id) => ({ id: parsed(opaque, id), environment: env });
  const ref = (receipt) => {
    const r = validateReceipt(receipt, b, env, receipt?.id);
    return {
      ...target(r.id),
      quote: JSON.stringify(r.reservation),
      day: r.utcDay,
      month: r.utcMonth,
    };
  };
  return {
    preflight: () => run("preflight", { environment: env }),
    admit({ kind, id, session, fingerprint, reservation, series }) {
      parsed(z.enum(["first", "decision", "direct"]), kind);
      const q = qualifiedQuote(
        kind === "direct" ? "assessment" : "decision",
        b,
        reservation,
      );
      if (kind === "direct" && session !== undefined)
        throw new Error("Unexpected budget session");
      if (series !== undefined && kind !== "direct")
        throw new Error("Unexpected legacy budget identity");
      return run("admit", {
        ...target(id),
        kind,
        fingerprint: parsed(opaque, fingerprint),
        amount: quoteAmount(q),
        quote: JSON.stringify(q),
        ...(series !== undefined && { series: parsed(opaque, series) }),
        ...(kind !== "direct" && { session: parsed(opaque, session) }),
        ...(kind === "first" && {
          finalAmount: quoteAmount(
            auditStageReservation("assessment", b.priceCardVersion),
          ),
        }),
      });
    },
    prepareFinal(id, fingerprint, reservation) {
      const q = qualifiedQuote("assessment", b, reservation);
      return run("prepareFinal", {
        ...target(id),
        fingerprint: parsed(opaque, fingerprint),
        amount: quoteAmount(q),
        quote: JSON.stringify(q),
      });
    },
    claim: (id, fingerprint) =>
      run("claim", { ...target(id), fingerprint: parsed(opaque, fingerprint) }),
    lookup: (id) => run("lookup", target(id)),
    cancel: (id) => run("cancel", target(id)),
    markUncertain: (receipt) => run("uncertain", ref(receipt)),
    settle(receipt, providerResponse, includeAccounting = false) {
      const reference = ref(receipt);
      const usage = reconcileAuditUsage(receipt.reservation, providerResponse);
      const tokens =
        usage.status === "settle"
          ? BigInt(usage.inputTokens) + BigInt(usage.outputTokens)
          : BigInt(
              Math.max(usage.inputTokens ?? 0, receipt.reservation.inputLimit),
            ) +
            BigInt(
              Math.max(
                usage.outputTokens ?? 0,
                receipt.reservation.outputLimit,
              ),
            );
      const acknowledgment = run("settle", {
        ...reference,
        hold: usage.status === "hold",
        pause: usage.pauseAdmissions,
        amount: ["1", String(tokens), usage.estimatedMicroUsd],
        outcome: hash(JSON.stringify(usage)),
      });
      if (!includeAccounting) return acknowledgment;
      return acknowledgment.then((result) =>
        result.status === "applied" ? { ...result, accounting: usage } : result,
      );
    },
  };
}

// The sole operator keeps this permanent witness outside Redis. A lost Redis
// database or an ambiguous first write cannot silently bootstrap another pilot.
async function consumeBootstrap(directory, binding, manifest) {
  if (typeof directory !== "string" || !isAbsolute(directory)) return false;
  try {
    const file = await open(
      join(directory, "audit-credits.v1.bootstrap"),
      "wx",
      0o600,
    );
    try {
      await file.writeFile(
        JSON.stringify({ pool: "audit-credits", binding, manifest }),
      );
      await file.sync();
    } finally {
      await file.close();
    }
    if (process.platform !== "win32") {
      const parent = await open(directory, "r");
      try {
        await parent.sync();
      } finally {
        await parent.close();
      }
    }
    return true;
  } catch {
    return false;
  }
}
/** Separate, owner-authorized interface. No operator filesystem access on the serving path. */
export function createBudgetAdministration(
  command,
  identity,
  authorize,
  bootstrapDirectory = undefined,
) {
  const { b, run } = client(command, identity);
  async function permitted(action) {
    if (
      typeof authorize !== "function" ||
      (await authorize(action, { ...b })) !== true
    )
      throw new Error("Budget administration not authorized");
  }
  async function admin(action, p = {}) {
    await permitted(action === "reap" ? "reapExpired" : action);
    return run(action, p);
  }
  const batch = (limit) => ({
    limit: parsed(z.number().int().min(1).max(64), limit),
  });
  return {
    async initialize(policy, verifiedOpenings) {
      await permitted("initialize");
      const config = parsed(policySchema, policy);
      const entries = Object.entries(config.limits).map(([scope, v]) => [
        scope,
        { ...v, day: amounts(v.day), month: amounts(v.month) },
      ]);
      const wireConfig = { ...config, limits: Object.fromEntries(entries) };
      const seen = new Set();
      const openings = parsed(openingSchema, verifiedOpenings)
        .map(({ period, environment, amount }) => {
          const key = period + "/" + environment;
          if (seen.has(key))
            throw new Error("Duplicate opening budget balance");
          seen.add(key);
          return { period, environment, amount: amounts(amount) };
        })
        .sort((a, c) =>
          (a.period + a.environment).localeCompare(
            c.period + c.environment,
            "en",
          ),
        );
      const manifest = hash(JSON.stringify([b, wireConfig, openings]));
      const existing = await run("verifyInitialization", { manifest });
      if (existing.status !== "absent") return existing;
      if (!(await consumeBootstrap(bootstrapDirectory, b, manifest)))
        return { status: "unavailable" };
      return run("initialize", { config: wireConfig, openings, manifest });
    },
    activate: () => admin("activate"),
    pause: () => admin("pause"),
    resume: () => admin("resume"),
    recover: (checkpoint, evidence) =>
      admin("recover", {
        checkpoint: parsed(z.string().regex(/^[0-9a-f]{40}$/), checkpoint),
        evidence: parsed(opaque, evidence),
      }),
    inspect: () => admin("inspect"),
    reapExpired: (limit) => admin("reap", batch(limit)),
    prune: (limit) => admin("prune", batch(limit)),
  };
}

/** Existing Upstash REST contract. Imported code never reads environment values or opens a connection. */
export function createBudgetRedisCommand(env, fetcher = fetch) {
  if (
    typeof env?.AUDIT_STATE_REDIS_REST_URL !== "string" ||
    !URL.canParse(env.AUDIT_STATE_REDIS_REST_URL)
  )
    throw new Error("Budget storage unavailable");
  const url = new URL(env.AUDIT_STATE_REDIS_REST_URL);
  const token = env.AUDIT_STATE_REDIS_REST_TOKEN;
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    typeof token !== "string" ||
    !token.trim() ||
    /[\r\n]/.test(token)
  )
    throw new Error("Budget storage unavailable");
  return async (command) => {
    try {
      const response = await fetcher(url, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(3000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(command),
      });
      if (response.ok) {
        const body = await response.json();
        if (
          body &&
          !Object.hasOwn(body, "error") &&
          typeof body.result === "string"
        )
          return body.result;
      }
    } catch {
      // Transport exceptions may contain request headers or a URL.
    }
    throw new Error("Budget storage unavailable");
  };
}
