import { z } from "zod";
import { qualifyAuditPricing, reserveAuditUsage } from "./budget-pricing.js";

const stages = new Map([
  [
    "decision",
    { schema: "bim_diagnostic_decision", input: 8_000, output: 600 },
  ],
  [
    "assessment",
    { schema: "bim_automation_assessment", input: 12_000, output: 4_000 },
  ],
]);

// A final slot can be held before the final request exists. Only a counted
// request may convert that capacity to a dispatch reservation.
/** @param {string} stage @param {string} version @param {number} [countedInputTokens] */
export function auditStageReservation(stage, version, countedInputTokens) {
  const limits = stages.get(stage);
  if (!limits) throw new Error("Unknown audit operation");
  return reserveAuditUsage(
    version,
    countedInputTokens ?? limits.input,
    limits.input,
    limits.output,
  );
}

// Restrict the contract to the exact text-only Audit request family. New
// context sources, tools, cache policies and truncation require qualification.
const wireSchema = z.strictObject({
  model: z.string(),
  service_tier: z.string(),
  prompt_cache_options: z.strictObject({
    mode: z.literal("implicit"),
    ttl: z.literal("30m"),
  }),
  instructions: z.string().min(1),
  input: z.tuple([
    z.strictObject({ role: z.literal("user"), content: z.string().min(1) }),
  ]),
  reasoning: z.strictObject({ effort: z.literal("low") }),
  text: z.strictObject({
    format: z.strictObject({
      type: z.literal("json_schema"),
      name: z.string(),
      strict: z.literal(true),
      schema: z.object({ type: z.literal("object") }).catchall(z.json()),
    }),
    verbosity: z.literal("low"),
  }),
  store: z.literal(false),
  max_output_tokens: z.number().int().positive(),
});

/** @typedef {(body: import("openai/resources/responses/input-tokens").InputTokenCountParams) =>
 * Promise<import("openai/resources/responses/input-tokens").InputTokenCountResponse>} CountAuditInput */

/**
 * countInputTokens(countBody) is injected and returns the SDK count envelope.
 * generationBody is the matching transient wire JSON for a future dispatch.
 * Only reservation is suitable for persistence. This module provides no transport.
 * @param {{stage: "decision" | "assessment", request: unknown, baseURL: string, countInputTokens: CountAuditInput}} options
 */
export async function prepareAuditReservation({
  stage,
  request,
  baseURL,
  countInputTokens,
}) {
  const limits = stages.get(stage);
  if (!limits) throw new Error("Unknown audit operation");
  if (typeof countInputTokens !== "function")
    throw new Error("Audit input count unavailable");
  const generationBody = JSON.stringify(request);
  const body = JSON.parse(generationBody);
  if (
    !wireSchema.safeParse(body).success ||
    body.text.format.name !== limits.schema ||
    body.max_output_tokens !== limits.output
  )
    throw new Error("Unqualified audit request");
  const version = qualifyAuditPricing(body.model, body.service_tier, baseURL);

  // Output ceiling, storage and serving tier are generation-only fields. The
  // original wire JSON preserves message and schema ordering across both calls.
  const { model, instructions, input, reasoning, text } = body;
  let count;
  try {
    count = await countInputTokens({
      model,
      instructions,
      input,
      reasoning,
      text,
    });
  } catch {
    throw new Error("Audit input count unavailable");
  }
  if (count?.object !== "response.input_tokens")
    throw new Error("Invalid audit input count");
  return {
    generationBody,
    reservation: reserveAuditUsage(
      version,
      count.input_tokens,
      limits.input,
      limits.output,
    ),
  };
}
