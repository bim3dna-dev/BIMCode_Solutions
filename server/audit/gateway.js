import OpenAI from "openai";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { auditInputSchema, workflowSchema } from "../../shared/audit-input.js";
import {
  diagnosticTopics,
  interviewDecisionSchema,
  MAX_QUESTIONS,
} from "../../shared/audit-interview.js";
import { auditResultSchema } from "../../shared/audit-result.js";
import { prepareAuditReservation } from "./budget-input.js";
import {
  BUDGET_KEY,
  budgetHmac,
  createBudgetLedger,
  createBudgetRedisCommand,
} from "./budget-ledger.js";
import { qualifyAuditPricing } from "./budget-pricing.js";
import {
  buildAuditRequest,
  safeUsage,
  DEFAULT_MODEL,
  DECISION_TIMEOUT_MS,
  PROVIDER_TIMEOUT_MS,
} from "./provider.js";

const endpoint = "https://api.openai.com/v1";
export const REQUEST_DEADLINE_MS = 53_000;
const REDIS_MS = 3_000;
const finishMs = 3 * REDIS_MS + 1_000; // Settlement, optional uncertainty fence, session CAS, local work.
const uuid = z.uuid();
const answersSchema = z
  .array(
    z
      .strictObject({
        questionId: uuid,
        topic: z.enum(diagnosticTopics),
        question: z.string().min(1).max(300),
        answer: z.string().max(2000),
        skipped: z.boolean(),
      })
      .refine((a) => (a.skipped ? a.answer === "" : a.answer.length > 0)),
  )
  .max(MAX_QUESTIONS);

export class GatewayError extends Error {
  constructor(status = 503, code = "UNAVAILABLE", beforeReservation = false) {
    super(code);
    this.status = status;
    this.code = code;
    this.beforeReservation = beforeReservation;
  }
}
const unavailable = (before = false) =>
  new GatewayError(503, "UNAVAILABLE", before);

/** Interpret application content only after the original SDK envelope reaches settlement. */
export function readAuditOutput(response, decision) {
  const messages = Array.isArray(response?.output)
    ? response.output.filter((item) => item?.type === "message")
    : [];
  const parts = messages.flatMap((item) =>
    Array.isArray(item.content) ? item.content : [],
  );
  if (parts.some((part) => part?.type === "refusal"))
    throw new GatewayError(422, "ANALYSIS_REFUSED");
  if (response?.status !== "completed")
    throw new GatewayError(502, "INCOMPLETE_ANALYSIS");
  const invalid = () =>
    new GatewayError(502, decision ? "INVALID_INTERVIEW" : "INVALID_ANALYSIS");
  if (
    messages.length !== 1 ||
    messages[0].role !== "assistant" ||
    (messages[0].status !== undefined && messages[0].status !== "completed") ||
    parts.length !== 1 ||
    parts[0]?.type !== "output_text" ||
    typeof parts[0].text !== "string"
  )
    throw invalid();
  let value;
  try {
    value = JSON.parse(parts[0].text);
  } catch {
    throw invalid();
  }
  const result = (
    decision ? interviewDecisionSchema : auditResultSchema
  ).safeParse(value);
  if (!result.success) throw invalid();
  return { result: result.data, usage: safeUsage(response) };
}

/** @typedef {{now?:()=>number, deadline?:number, command?:import("./budget-ledger.js").RedisCommand, fetcher?:typeof fetch}} GatewayOptions */

/** Public HTTP callers can select neither the environment nor the budget binding.
 * @param {NodeJS.ProcessEnv} env @param {GatewayOptions} options */
export function createAuditGateway(
  env,
  {
    now = Date.now,
    deadline = now() + REQUEST_DEADLINE_MS,
    command,
    fetcher,
  } = {},
) {
  if (
    env.VERCEL !== "1" ||
    !["preview", "production"].includes(env.VERCEL_ENV ?? "") ||
    env.AUDIT_ANALYSIS_ENABLED !== "true" ||
    env.AUDIT_BUDGET_MODE !== "enforce"
  )
    throw unavailable(true);
  return configuredGateway(
    env,
    env.VERCEL_ENV === "production" ? "production" : "preview",
    { now, deadline, command, fetcher },
  );
}

/** @param {NodeJS.ProcessEnv} env @param {"development"|"preview"|"production"} environment
 * @param {GatewayOptions & {now:()=>number,deadline:number}} options @param {(record:object)=>void} [evidence] */
function configuredGateway(
  env,
  environment,
  { now, deadline, command, fetcher },
  evidence = undefined,
) {
  try {
    const model =
      env.OPENAI_MODEL === undefined ? DEFAULT_MODEL : env.OPENAI_MODEL.trim();
    const baseURL = env.OPENAI_BASE_URL ?? endpoint;
    const generation = env.AUDIT_BUDGET_GENERATION,
      pilotId = env.AUDIT_BUDGET_PILOT_ID,
      policyVersion = env.AUDIT_BUDGET_POLICY_VERSION;
    if (!generation || !pilotId || !policyVersion) throw unavailable(true);
    const binding = {
      generation,
      pilotId,
      policyVersion,
      priceCardVersion: qualifyAuditPricing(model, "default", baseURL),
    };
    const keyText = env.AUDIT_BUDGET_HMAC_KEY ?? "";
    const key = Buffer.from(keyText, "base64");
    if (
      key.length !== 32 ||
      key.toString("base64") !== keyText ||
      !env.OPENAI_API_KEY?.trim()
    )
      throw unavailable(true);
    const ledger = createBudgetLedger(
      command ??
        createBudgetRedisCommand({
          AUDIT_STATE_REDIS_REST_URL: env.AUDIT_STATE_REDIS_REST_URL ?? "",
          AUDIT_STATE_REDIS_REST_TOKEN: env.AUDIT_STATE_REDIS_REST_TOKEN ?? "",
        }),
      binding,
      environment,
    );
    const sdk = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      baseURL: endpoint,
      organization: null,
      project: env.OPENAI_PROJECT_ID ?? null,
      adminAPIKey: null,
      webhookSecret: null,
      maxRetries: 0,
      logLevel: "off",
      fetchOptions: { redirect: "error" },
      ...(fetcher && { fetch: fetcher }),
    });
    if (sdk.baseURL !== endpoint) throw unavailable(true);
    const digest = (...parts) =>
      budgetHmac(
        key,
        "audit-credits",
        environment,
        binding.generation,
        binding.pilotId,
        ...parts,
      );
    return gateway({
      ledger,
      sdk,
      digest,
      now,
      deadline,
      interview: env.AUDIT_INTERVIEW_ENABLED === "true",
      evidence,
    });
  } catch {
    throw unavailable(true);
  }
}

function gateway({ ledger, sdk, digest, now, deadline, interview, evidence }) {
  // The clock and deadline come from the invoking server, never the HTTP payload.
  const hardEnd = Math.min(deadline, now() + REQUEST_DEADLINE_MS);
  function remaining(end, maximum, reservedMs, before = false) {
    const ms = Math.floor(Math.min(maximum, end - now() - reservedMs));
    if (!Number.isSafeInteger(ms) || ms < 1) throw unavailable(before);
    return ms;
  }
  async function execute(kind, workflow, answers, context) {
    const adaptive = kind !== "direct";
    const parsedWorkflow = workflowSchema.safeParse(workflow);
    if (adaptive !== interview || !parsedWorkflow.success)
      throw unavailable(true);
    let id, session, series;
    let end = hardEnd;
    if (adaptive) {
      if (
        !uuid.safeParse(context?.sessionId).success ||
        !Number.isSafeInteger(context.expiresAt) ||
        !answersSchema.safeParse(answers).success
      )
        throw unavailable(true);
      end = Math.min(end, context.expiresAt);
      session = digest("session-final", context.sessionId);
      if (kind === "final") id = session;
      else {
        if (
          !Number.isInteger(context.ordinal) ||
          context.ordinal !== answers.length + 1 ||
          context.ordinal < 1 ||
          context.ordinal > MAX_QUESTIONS ||
          (kind === "first") !== (context.ordinal === 1)
        )
          throw unavailable(true);
        id = digest("decision", context.sessionId, String(context.ordinal));
      }
    } else {
      const contact = auditInputSchema.shape.contact.safeParse(context);
      if (!contact.success) throw unavailable(true);
      series = digest(
        "legacy-series",
        JSON.stringify(contact.data),
        JSON.stringify(parsedWorkflow.data),
      );
      id = digest(
        "legacy-operation",
        series,
        String(Math.floor(now() / 86_400_000)),
      );
    }
    const decision = kind === "first" || kind === "decision";
    const stage = decision ? "decision" : "assessment";
    const request = buildAuditRequest(kind, workflow, answers);
    const started = now();
    let qualified;
    try {
      remaining(end, REDIS_MS, finishMs + 2 * REDIS_MS, true);
      if ((await ledger.preflight()).status !== "ready")
        throw unavailable(true);
      qualified = await prepareAuditReservation({
        stage,
        request,
        baseURL: endpoint,
        countInputTokens: (body) => {
          const timeout = remaining(end, 5_000, finishMs + 2 * REDIS_MS, true);
          return sdk.responses.inputTokens.count(body, {
            timeout,
            signal: AbortSignal.timeout(timeout),
          });
        },
      });
      remaining(end, REDIS_MS, finishMs + REDIS_MS, true);
    } catch {
      throw unavailable(true);
    }

    const { reservation, generationBody } = qualified;
    const countedAt = now();
    const fingerprint = digest(
      "qualified-wire",
      id,
      generationBody,
      String(reservation.countedInputTokens),
      reservation.priceCardVersion,
    );
    const admission =
      kind === "final"
        ? await ledger.prepareFinal(id, fingerprint, reservation)
        : await ledger.admit({
            kind,
            id,
            fingerprint,
            reservation,
            ...(adaptive ? { session } : { series }),
          });
    if (
      kind === "decision" &&
      admission.status === "denied" &&
      admission.next === "finalize_with_unknowns"
    )
      return { outcome: "finalize_with_unknowns" };
    if (admission.status !== "reserved")
      throw unavailable(
        admission.status === "denied" || admission.status === "unavailable",
      );
    // Once reserved, any failure fences this operation. Never reinterpret a duplicate as authority.
    remaining(end, REDIS_MS, finishMs);
    const claim = await ledger.claim(id, fingerprint);
    if (claim.status !== "granted") throw unavailable();
    const receipt = claim.receipt;
    // A plausible quote for some other stage or count is not authority for this wire request.
    if (JSON.stringify(receipt.reservation) !== JSON.stringify(reservation))
      throw unavailable();
    const claimedAt = now();
    let response;
    try {
      const timeout = remaining(
        end,
        decision ? DECISION_TIMEOUT_MS : PROVIDER_TIMEOUT_MS,
        finishMs,
      );
      response = await sdk.responses.create(JSON.parse(generationBody), {
        timeout,
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      await ledger.markUncertain(receipt);
      if (error?.status === 429) throw new GatewayError(429, "RATE_LIMITED");
      if (
        error instanceof OpenAI.APIConnectionTimeoutError ||
        error instanceof OpenAI.APIUserAbortError ||
        [
          "APIConnectionTimeoutError",
          "APIUserAbortError",
          "AbortError",
          "TimeoutError",
        ].includes(error?.name)
      )
        throw new GatewayError(504, "ANALYSIS_TIMEOUT");
      if (
        [400, 401, 403, 404].includes(error?.status) ||
        error instanceof GatewayError
      )
        throw unavailable();
      throw new GatewayError(502, "ANALYSIS_FAILED");
    }
    // Reconcile even late, refused, incomplete or invalid output. No automatic settlement or HTTP retry.
    const returnedAt = now();
    let settled;
    try {
      settled = await ledger.settle(receipt, response, true);
      if (settled.status !== "applied") throw unavailable();
    } catch {
      // If settlement committed, this is a no-op. Otherwise keep the full hold and pause.
      await ledger.markUncertain(receipt);
      throw unavailable();
    }
    const accounting = settled.accounting;
    if (evidence) {
      const details = response?.usage?.input_tokens_details;
      const tokens = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : null);
      evidence({
        countedInput: reservation.countedInputTokens,
        ...safeUsage({
          ...response,
          model:
            response?.model === DEFAULT_MODEL ? DEFAULT_MODEL : "unqualified",
        }),
        defaultTier: response?.service_tier === "default",
        confirmedWritePolicy30m:
          response?.prompt_cache_options == null
            ? null
            : response.prompt_cache_options.mode === "implicit" &&
              response.prompt_cache_options.ttl === "30m",
        writes: tokens(details?.cache_write_tokens),
        writes30m: tokens(details?.cache_write_tokens_details?.ttl_30m_tokens),
        writes12h: tokens(details?.cache_write_tokens_details?.ttl_12h_tokens),
        estimatedMicroUsd: accounting.estimatedMicroUsd,
        accounting: accounting.status,
        paused: accounting.pauseAdmissions,
        preflightAndCountMs: countedAt - started,
        admitAndClaimMs: claimedAt - countedAt,
        providerMs: returnedAt - claimedAt,
        settlementMs: now() - returnedAt,
        headroomMs: end - now(),
      });
    }
    if (accounting.pauseAdmissions) throw unavailable();
    return readAuditOutput(response, decision);
  }
  return {
    decideNextAuditQuestion: (workflow, answers, context) =>
      execute(
        context?.ordinal === 1 ? "first" : "decision",
        workflow,
        answers,
        context,
      ),
    generateAuditAssessment: (workflow, answers, context) =>
      execute("final", workflow, answers, context),
    analyze: (workflow, contact) => execute("direct", workflow, [], contact),
  };
}

/** Only qualification commands constructed here can reach the dedicated scratch keys. */
export function qualificationStore(runId, command) {
  if (!uuid.safeParse(runId).success) throw unavailable();
  const prefix = "bimcode:audit:qualification:{" + runId + "}:v1";
  const key = prefix + ":ledger";
  const shippedScript = readFileSync(
    new URL("./budget-ledger.lua", import.meta.url),
    "utf8",
  );
  return {
    binding: {
      generation: runId,
      pilotId: runId,
      policyVersion: "qualification-v1",
      priceCardVersion: qualifyAuditPricing(DEFAULT_MODEL, "default", endpoint),
    },
    command(args) {
      if (
        args.length !== 9 ||
        args[0] !== "EVAL" ||
        args[1] !== shippedScript ||
        args[2] !== "2" ||
        args[3] !== BUDGET_KEY ||
        args[4] !== BUDGET_KEY + ":bootstrap"
      )
        throw unavailable();
      return command([
        ...args.slice(0, 3),
        key,
        key + ":bootstrap",
        ...args.slice(5),
      ]);
    },
    async takeAttempt() {
      return (
        (await command([
          "SET",
          prefix + ":provider-attempt",
          "consumed",
          "NX",
        ])) === "OK"
      );
    },
  };
}

/** Operator-only one-shot. Accepts dedicated credentials and a short, run-specific authorization.
 * @param {NodeJS.ProcessEnv} env @param {string} runId @param {unknown} workflow
 * @param {GatewayOptions & {evidence?:(record:object)=>void}} options */
export async function qualificationDecision(
  env,
  runId,
  workflow,
  { now = Date.now, command, fetcher, evidence } = {},
) {
  const start = now(),
    until = Date.parse(env.AUDIT_QUALIFICATION_UNTIL ?? "");
  const apiKey = env.AUDIT_QUALIFICATION_OPENAI_KEY;
  if (
    env.VERCEL === "1" ||
    env.AUDIT_QUALIFICATION_CONFIRM !== runId ||
    !Number.isFinite(until) ||
    until <= start ||
    until > start + 900_000 ||
    !env.AUDIT_QUALIFICATION_PROJECT_ID?.trim() ||
    typeof apiKey !== "string" ||
    !/^sk-proj-[A-Za-z0-9_-]+$/.test(apiKey) ||
    // The SDK reads these headers from the process even with an explicit apiKey.
    process.env.OPENAI_CUSTOM_HEADERS?.trim()
  )
    throw unavailable();
  const store = qualificationStore(
    runId,
    command ??
      createBudgetRedisCommand({
        AUDIT_STATE_REDIS_REST_URL: env.AUDIT_QUALIFICATION_REDIS_URL ?? "",
        AUDIT_STATE_REDIS_REST_TOKEN: env.AUDIT_QUALIFICATION_REDIS_TOKEN ?? "",
      }),
  );
  const scoped = configuredGateway(
    {
      OPENAI_API_KEY: apiKey,
      OPENAI_PROJECT_ID: env.AUDIT_QUALIFICATION_PROJECT_ID,
      AUDIT_BUDGET_HMAC_KEY: env.AUDIT_QUALIFICATION_HMAC_KEY,
      AUDIT_BUDGET_GENERATION: runId,
      AUDIT_BUDGET_PILOT_ID: runId,
      AUDIT_BUDGET_POLICY_VERSION: store.binding.policyVersion,
      AUDIT_INTERVIEW_ENABLED: "true",
    },
    "development",
    {
      command: store.command,
      fetcher,
      now,
      deadline: Math.min(until, start + REQUEST_DEADLINE_MS),
    },
    evidence,
  );
  if (!(await store.takeAttempt())) throw unavailable();
  return scoped.decideNextAuditQuestion(workflow, [], {
    sessionId: runId,
    ordinal: 1,
    expiresAt: until,
  });
}
