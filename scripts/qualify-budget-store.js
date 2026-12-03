// Owner-only M4.3D scratch procedure. No website key or provider client is accepted here.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import { auditStageReservation } from "../server/audit/budget-input.js";
import {
  createBudgetAdministration,
  createBudgetLedger,
  createBudgetRedisCommand,
} from "../server/audit/budget-ledger.js";
import { qualificationStore } from "../server/audit/gateway.js";

const stages = [
  "race",
  "lost-ack",
  "prepare-provider",
  "inspect",
  "pause",
  "reap",
];
function scope(calls, tokens, estimatedMicroUsd, maxActiveFinals) {
  const amount = { calls, tokens, estimatedMicroUsd };
  return {
    day: amount,
    month: amount,
    pilotMicroUsd: estimatedMicroUsd,
    maxActiveFinals,
  };
}

// Compare charged periods and balances, including the zero-allowance website scopes.
async function checkReceipt(admin, receipt, state, amount, paused) {
  const snapshot = await admin.inspect();
  if (snapshot.status !== "inspected")
    throw new Error("Scratch inspection failed");
  const { data } = snapshot;
  const zero = ["0", "0", "0"];
  const totals = (value) => ({
    all: value,
    development: value,
    production: zero,
    preview: zero,
  });
  for (const [period, row] of Object.entries(data.fixed)) {
    const charged = ["pilot", receipt.utcDay, receipt.utcMonth].includes(
      period,
    );
    assert.deepEqual(row, totals(charged ? amount : zero));
  }
  for (const period of ["pilot", receipt.utcDay, receipt.utcMonth])
    assert.ok(data.fixed[period]);
  assert.deepEqual(data.floating, totals(zero));
  assert.deepEqual(data.activeFinals, {
    all: 0,
    production: 0,
    preview: 0,
    development: 0,
  });
  assert.deepEqual(data.states, { [state]: 1 });
  assert.equal(data.count, 1);
  assert.equal(data.paused, paused);
  assert.equal(data.incident, false);
  const utc = new Date(data.now * 1000).toISOString();
  assert.equal(data.day, utc.slice(0, 10));
  assert.equal(data.month, utc.slice(0, 7));
  return data;
}
/** @param {NodeJS.ProcessEnv} env @param {string} stage @param {string} id
 * @param {{transport?:import("../server/audit/budget-ledger.js").RedisCommand, emit?:(record:object)=>void}} options */
export async function qualifyStore(
  env,
  stage,
  id,
  { transport, emit = (record) => console.info(JSON.stringify(record)) } = {},
) {
  const until = Date.parse(env.AUDIT_QUALIFICATION_UNTIL ?? ""),
    start = Date.now();
  const ownerDir = env.AUDIT_QUALIFICATION_OWNER_DIR;
  if (
    !stages.includes(stage) ||
    env.VERCEL === "1" ||
    env.AUDIT_QUALIFICATION_CONFIRM !== id ||
    !Number.isFinite(until) ||
    until <= start ||
    until > start + 900_000 ||
    !ownerDir ||
    !isAbsolute(ownerDir)
  )
    throw new Error("Qualification is closed");
  const httpStatuses = {};
  let transportFailure;
  const raw =
    transport ??
    createBudgetRedisCommand(
      {
        AUDIT_STATE_REDIS_REST_URL: env.AUDIT_QUALIFICATION_REDIS_URL ?? "",
        AUDIT_STATE_REDIS_REST_TOKEN: env.AUDIT_QUALIFICATION_REDIS_TOKEN ?? "",
      },
      async (url, options) => {
        try {
          const response = await fetch(url, options);
          httpStatuses[response.status] =
            (httpStatuses[response.status] ?? 0) + 1;
          if (!response.ok) {
            // Only report known categories and primitive names, never a provider body, URL or headers.
            const detail = await response
              .clone()
              .json()
              .catch(() => null);
            const message =
              typeof detail?.error === "string" ? detail.error : "";
            transportFailure = {
              http: response.status,
              kind: /quota|limit exceeded/i.test(message)
                ? "quota"
                : /not supported|unsupported|not allowed|unknown command/i.test(
                      message,
                    )
                  ? "command_rejected"
                  : /NOAUTH|NOPERM|unauthoriz/i.test(message)
                    ? "authorization"
                    : "http_error",
              primitive: message
                .match(/\b(PTTL|TIME|MSET|SET|GET|EVAL|sha1hex|cjson)\b/i)?.[0]
                ?.toUpperCase(),
              scriptLine: message.match(
                /(?:user_script:|\bline\s+)(\d+)\b/i,
              )?.[1],
            };
          }
          return response;
        } catch (error) {
          const code = error?.cause?.code;
          transportFailure = {
            kind: ["TimeoutError", "AbortError"].includes(error?.name)
              ? "timeout"
              : "transport",
            code: [
              "ENOTFOUND",
              "ECONNRESET",
              "ECONNREFUSED",
              "ETIMEDOUT",
              "EAI_AGAIN",
              "UND_ERR_CONNECT_TIMEOUT",
            ].includes(code)
              ? code
              : undefined,
          };
          throw error;
        }
      },
    );
  let calls = 0,
    maxMs = 0,
    totalMs = 0;
  const discarded = { admit: 0, claim: 0, settle: 0 };
  const dropStatus = { admit: "reserved", claim: "granted", settle: "applied" };
  const ledgerKey = "bimcode:audit:qualification:{" + id + "}:v1:ledger";
  let lastOperation,
    maxRequestBytes = 0;
  const sendScratch = async (args) => {
    if (args[0] === "EVAL")
      assert.deepEqual(args.slice(2, 5), [
        "2",
        ledgerKey,
        ledgerKey + ":bootstrap",
      ]);
    else assert.deepEqual(args, ["GET", ledgerKey]);
    if (Date.now() >= until || calls >= 24)
      throw new Error("Scratch command bound reached");
    calls++;
    lastOperation = args[5] ?? "read_snapshot";
    maxRequestBytes = Math.max(
      maxRequestBytes,
      Buffer.byteLength(JSON.stringify(args)),
    );
    const begun = performance.now();
    try {
      const value = await raw(args);
      const action = args[5];
      if (
        stage === "lost-ack" &&
        Object.hasOwn(dropStatus, action) &&
        JSON.parse(value).status === dropStatus[action]
      ) {
        discarded[action]++;
        throw new Error("Synthetic lost acknowledgment");
      }
      return value;
    } finally {
      const ms = Math.ceil(performance.now() - begun);
      totalMs += ms;
      maxMs = Math.max(maxMs, ms);
    }
  };
  const scoped = qualificationStore(id, sendScratch);
  const dir = join(ownerDir, id);
  const admin = createBudgetAdministration(
    scoped.command,
    scoped.binding,
    () => true,
    dir,
  );
  try {
    if (stage === "pause") {
      assert.ok(["paused", "duplicate"].includes((await admin.pause()).status));
      return;
    }
    if (stage === "reap") {
      const r = await admin.reapExpired(2);
      assert.equal(r.status, "released");
      emit({ released: r.count });
      return;
    }
    if (stage === "inspect") {
      const r = await admin.inspect();
      if (r.status !== "inspected")
        throw new Error("Scratch snapshot unavailable");
      const { day, month, now, paused, incident, states, fixed, floating } =
        r.data;
      emit({
        day,
        month,
        redisUnixSeconds: now,
        paused,
        incident,
        states,
        fixedPilot: fixed.pilot.all,
        floating: floating.all,
      });
      return;
    }
    // mkdir without recursive mode fences a repeated scratch initialization, even after Redis data loss.
    await mkdir(dir, { mode: 0o700 });
    const funded = stage === "prepare-provider";
    const cap = funded
      ? scope(2, 24600, "480000", 1)
      : scope(1, 16000, "350000", 0);
    const zero = scope(0, 0, "0", 0);
    assert.equal(
      (
        await admin.initialize(
          {
            limits: {
              all: cap,
              development: cap,
              production: zero,
              preview: zero,
            },
            maxReceipts: 2,
            retentionDays: 45,
          },
          [],
        )
      ).status,
      "initialized",
    );
    assert.equal((await admin.activate()).status, "activated");
    if (funded) {
      emit({
        scratchDevelopment: cap,
        scratchGlobal: cap,
        scratchProduction: zero,
        scratchPreview: zero,
      });
      return;
    }
    const clients = Array.from({ length: 4 }, () =>
      createBudgetLedger(scoped.command, scoped.binding, "development"),
    );
    const digest = (tag) =>
      createHash("sha256")
        .update(id + ":" + tag)
        .digest("hex");
    const quote = auditStageReservation(
      "assessment",
      scoped.binding.priceCardVersion,
      500,
    );
    const operations = clients.map((_, i) => ({
      id: digest("id" + i),
      fingerprint: digest("input" + i),
      reservation: quote,
    }));
    const admissions = await Promise.all(
      clients.map((c, i) => c.admit({ kind: "direct", ...operations[i] })),
    );
    const loss = stage === "lost-ack";
    assert.deepEqual(admissions.map((r) => r.status).sort(), [
      "denied",
      "denied",
      "denied",
      loss ? "indeterminate" : "reserved",
    ]);
    assert.equal(discarded.admit, loss ? 1 : 0);
    let winner =
      operations[admissions.findIndex((r) => r.status === "reserved")];
    if (loss) {
      const lookups = await Promise.all(
        clients.map((c, i) => c.lookup(operations[i].id)),
      );
      assert.deepEqual(lookups.map((r) => r.status).sort(), [
        "found",
        "stale",
        "stale",
        "stale",
      ]);
      const index = lookups.findIndex((r) => r.status === "found");
      assert.deepEqual(lookups[index], { status: "found", state: "RESERVED" });
      winner = operations[index];
      assert.deepEqual(
        await clients[index].admit({ kind: "direct", ...winner }),
        { status: "duplicate", state: "RESERVED" },
      );
    }
    const claims = await Promise.all(
      clients.map((c) => c.claim(winner.id, winner.fingerprint)),
    );
    const expected = stage === "race" ? "granted" : "indeterminate";
    assert.deepEqual(claims.map((r) => r.status).sort(), [
      "duplicate",
      "duplicate",
      "duplicate",
      expected,
    ]);
    assert.equal(discarded.claim, loss ? 1 : 0);
    const entry = await clients[0].lookup(winner.id);
    if (
      entry.status !== "found" ||
      entry.state !== "DISPATCHED" ||
      !("receipt" in entry)
    )
      throw new Error("Missing scratch fence");
    let outstanding;
    if (loss) {
      const data = await checkReceipt(
        admin,
        entry.receipt,
        "DISPATCHED",
        ["1", "16000", "350000"],
        false,
      );
      outstanding = data.fixed.pilot.all;
    } else {
      const grant = claims.find((r) => r.status === "granted");
      if (grant?.status !== "granted")
        throw new Error("Missing acknowledged grant");
      assert.deepEqual(grant.receipt, entry.receipt);
    }
    const measured = {
      model: "gpt-6-astra",
      service_tier: "default",
      usage: {
        input_tokens: 500,
        output_tokens: 0,
        total_tokens: 500,
        input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
        output_tokens_details: { reasoning_tokens: 0 },
      },
    };
    // This is fabricated usage on an isolated Redis-only drill. It must never be used to resolve a funded incident.
    const envelope =
      /** @type {Partial<import("openai/resources/responses/responses").Response>} */ (
        measured
      );
    assert.equal(
      (await clients[0].settle(entry.receipt, envelope)).status,
      loss ? "indeterminate" : "applied",
    );
    assert.equal(discarded.settle, loss ? 1 : 0);
    assert.equal(
      (await clients[1].settle(entry.receipt, envelope)).status,
      "duplicate",
    );
    assert.equal((await admin.pause()).status, "paused");
    const settled = ["1", "500", "5000"];
    const final = await checkReceipt(
      admin,
      entry.receipt,
      "SETTLED",
      settled,
      true,
    );
    if (loss) {
      const repeat = await checkReceipt(
        admin,
        entry.receipt,
        "SETTLED",
        settled,
        true,
      );
      assert.equal(repeat.checkpoint, final.checkpoint);
      assert.ok(repeat.now >= final.now);
    }
    const ledgerOperations = calls;
    assert.equal(ledgerOperations, loss ? 23 : 16);
    // One read of this exact scratch key measures payload storage. Every successful
    // inspection already compared the snapshot's manifest against the separate witness.
    const sealed = await sendScratch(["GET", ledgerKey]);
    const json = sealed.slice(40);
    assert.equal(sealed.slice(0, 40), final.checkpoint);
    assert.equal(
      createHash("sha1").update(json).digest("hex"),
      final.checkpoint,
    );
    const manifest = JSON.parse(json).manifest;
    assert.match(manifest, /^[a-f0-9]{64}$/);
    const ledgerBytes = Buffer.byteLength(sealed);
    assert.ok(ledgerBytes <= 512 * 1024 + 40);
    emit({
      admissions: 1,
      rejectedAdmissions: 3,
      acknowledgedGrants: loss ? 0 : 1,
      duplicateClaims: 3,
      discarded,
      outstandingBeforeSettlement: outstanding,
      fixedPilot: final.fixed.pilot.all,
      settled: final.states.SETTLED,
      paused: final.paused,
      repeatInspection: loss,
      ledgerOperations,
      ledgerBytes,
      witnessBytes: Buffer.byteLength(manifest),
      keyNameBytes:
        Buffer.byteLength(ledgerKey) +
        Buffer.byteLength(ledgerKey + ":bootstrap"),
      day: final.day,
      redisUnixSeconds: final.now,
    });
  } finally {
    emit({
      stage,
      restCommands: calls,
      lastOperation,
      maxRequestBytes,
      maxRestMs: maxMs,
      summedRestMs: totalMs,
      elapsedMs: Date.now() - start,
      ...(transport ? {} : { httpStatuses, transportFailure }),
    });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [stage, id, ...extra] = process.argv.slice(2);
  try {
    if (extra.length) throw new Error();
    await qualifyStore(process.env, stage, id);
  } catch {
    console.error(
      "Scratch qualification stopped. Preserve this run and inspect its isolated receipts.",
    );
    process.exitCode = 1;
  }
}
