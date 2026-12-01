import { auditInputSchema } from "../../shared/audit-input.js";
import {
  interviewRequestSchema,
  interviewAssessmentSchema,
} from "../../shared/audit-interview.js";
import { createInterviewStore, interviewClientIp } from "./interview-store.js";
import { createInterviewService, InterviewError } from "./interview-service.js";
import { toModelWorkflow } from "./provider.js";
import {
  createAuditGateway,
  GatewayError,
  REQUEST_DEADLINE_MS,
} from "./gateway.js";

export const MAX_BODY_BYTES = 32768;
const unavailable =
  "Analysis is temporarily unavailable. Your workflow details have not been lost; please try again.";
class RequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const reply = (status, body, headers = {}) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
const failure = (status, code, message = unavailable, headers) =>
  reply(status, { error: { code, message } }, headers);

async function readJson(request) {
  const declared = request.headers.get("content-length");
  if (
    declared &&
    (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)
  )
    throw new RequestError(
      413,
      "PAYLOAD_TOO_LARGE",
      "Please shorten your workflow details and try again.",
    );
  const reader = request.body?.getReader();
  if (!reader)
    throw new RequestError(
      400,
      "INVALID_JSON",
      "Provide a JSON workflow request.",
    );
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RequestError(
          413,
          "PAYLOAD_TOO_LARGE",
          "Please shorten your workflow details and try again.",
        );
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(
      400,
      "INVALID_JSON",
      "Provide a valid JSON workflow request.",
    );
  } finally {
    reader.releaseLock();
  }
}

export function createAuditHandler({
  env = process.env,
  operation = "analyze",
  storeFactory = createInterviewStore,
  gatewayFactory = createAuditGateway,
  now = Date.now,
  log = (metadata) => console.info(JSON.stringify(metadata)),
} = {}) {
  return async (request) => {
    const deadline = now() + REQUEST_DEADLINE_MS;
    if (request.method !== "POST")
      return failure(
        405,
        "METHOD_NOT_ALLOWED",
        "Use POST for workflow analysis.",
        { Allow: "POST" },
      );
    // Fail closed until the deployment owner enables this after configuring edge rate limits.
    if (
      env.AUDIT_ANALYSIS_ENABLED !== "true" ||
      !env.OPENAI_API_KEY?.trim() ||
      !env.AUDIT_ALLOWED_ORIGIN
    )
      return failure(503, "UNAVAILABLE");
    let allowedOrigin;
    const configuredOrigin = env.AUDIT_ALLOWED_ORIGIN.trim();
    try {
      const configured = new URL(configuredOrigin);
      if (
        !["http:", "https:"].includes(configured.protocol) ||
        configured.origin !== configuredOrigin
      )
        throw new Error();
      allowedOrigin = configured.origin;
    } catch {
      return failure(503, "UNAVAILABLE");
    }
    if (
      request.headers.get("origin") !== allowedOrigin ||
      (request.headers.has("sec-fetch-site") &&
        request.headers.get("sec-fetch-site") !== "same-origin")
    ) {
      return failure(
        403,
        "ORIGIN_NOT_ALLOWED",
        "Open the Audit page on this website to request analysis.",
      );
    }
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return failure(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Send the workflow as JSON.",
      );
    if (
      request.headers.has("content-encoding") &&
      request.headers.get("content-encoding") !== "identity"
    )
      return failure(415, "UNSUPPORTED_ENCODING", "Send uncompressed JSON.");
    let interviewStore;
    if (operation === "interview") {
      if (env.AUDIT_INTERVIEW_ENABLED !== "true")
        return failure(503, "UNAVAILABLE");
      try {
        const ip = interviewClientIp(request, env);
        interviewStore = storeFactory(env);
        const limit = await interviewStore.consumeInterviewRequest(ip);
        if (!limit.allowed)
          return failure(
            429,
            "RATE_LIMITED",
            "You've reached the analysis limit. Please wait a few minutes and try again.",
            { "Retry-After": String(limit.retryAfter) },
          );
      } catch {
        return failure(503, "UNAVAILABLE");
      }
    }
    let input;
    try {
      input = await readJson(request);
    } catch (error) {
      return failure(error.status, error.code, error.message);
    }
    const interviewMode =
      operation === "interview" ||
      env.AUDIT_INTERVIEW_ENABLED === "true" ||
      Object.hasOwn(input ?? {}, "interviewId");
    if (interviewMode && env.AUDIT_INTERVIEW_ENABLED !== "true")
      return failure(503, "UNAVAILABLE");
    const schema = interviewMode
      ? operation === "interview"
        ? interviewRequestSchema
        : interviewAssessmentSchema
      : auditInputSchema;
    const parsed = schema.safeParse(input);
    if (!parsed.success)
      return failure(
        400,
        "INVALID_INPUT",
        "Please review the required fields, lengths, and numeric values, then try again.",
      );
    try {
      const getGateway = () => gatewayFactory(env, { now, deadline });
      if ("action" in parsed.data || "interviewId" in parsed.data) {
        const service = createInterviewService({
          store: interviewStore ?? storeFactory(env),
          getGateway,
          now,
          log,
        });
        return reply(
          200,
          "action" in parsed.data
            ? await service.interview(parsed.data)
            : await service.assess(parsed.data.interviewId),
        );
      }
      const { result, usage } = await getGateway().analyze(
        toModelWorkflow(parsed.data),
        parsed.data.contact,
      );
      log({ event: "audit_usage", ...usage });
      return reply(200, { result });
    } catch (error) {
      if (error instanceof GatewayError) {
        log({
          event: "audit_failure",
          category: "gateway",
          status: error.status,
        });
        if (error.status === 429)
          return failure(
            429,
            error.code,
            "Analysis is busy. Please wait a minute before trying again.",
            { "Retry-After": "60" },
          );
        if (!interviewMode && error.code === "ANALYSIS_REFUSED")
          return failure(
            422,
            error.code,
            "We could not assess this workflow. Please review its description or request a manual review.",
          );
        return failure(error.status, error.code);
      }
      if (error instanceof InterviewError)
        return failure(error.status, error.code);
      const status = Number.isInteger(error?.status) ? error.status : null;
      const timeout = ["APIConnectionTimeoutError", "AbortError"].includes(
        error?.name,
      );
      // Never log provider messages, request/response objects, keys, or user content.
      log({
        event: "audit_failure",
        category: timeout ? "timeout" : "provider_or_schema",
        status,
      });
      if (status === 429)
        return failure(
          429,
          "RATE_LIMITED",
          "Analysis is busy. Please wait a minute before trying again.",
          { "Retry-After": "60" },
        );
      if (timeout) return failure(504, "ANALYSIS_TIMEOUT");
      if ([400, 401, 403, 404].includes(status))
        return failure(503, "UNAVAILABLE");
      return failure(502, "ANALYSIS_FAILED");
    }
  };
}
