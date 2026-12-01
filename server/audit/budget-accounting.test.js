import assert from "node:assert/strict";
import { before, test } from "node:test";
import OpenAI from "openai";
import { MAX_QUESTIONS } from "../../shared/audit-interview.js";
import { prepareAuditReservation } from "./budget-input.js";
import {
  qualifyAuditPricing,
  reconcileAuditUsage,
  reserveAuditUsage,
} from "./budget-pricing.js";
import { validInput } from "./fixtures.js";
import { createProvider, toModelWorkflow } from "./provider.js";

const baseURL = "https://api.openai.com/v1";
const model = "gpt-6-astra";
const version = qualifyAuditPricing(model, "default", baseURL);
const countReply = (input_tokens) => ({
  object: "response.input_tokens",
  input_tokens,
});
const reserve = (count) => reserveAuditUsage(version, count, 8_000, 600);
const envelope = (
  input,
  output,
  details = { cached_tokens: 0, cache_write_tokens: 0 },
) => ({
  model,
  service_tier: "default",
  usage: {
    input_tokens: input,
    output_tokens: output,
    total_tokens: input + output,
    input_tokens_details: details,
  },
});

const answers = Array.from({ length: MAX_QUESTIONS }, (_, i) => ({
  topic: ["approval", "volume", "deployment", "worksharing"][i],
  question: "Wie prüft die Anschlüsse?",
  answer: "管🔧".repeat(666) + String(i) + "界",
  skipped: false,
}));
const requests = {};

before(async () => {
  // Capture the actual SDK wire bodies. Both SDK clients in this suite have
  // in-process transports, so neither counting nor generation leaves Node.
  const sent = [];
  const provider = createProvider("unit-test-placeholder", {
    fetch: async (_url, options) => {
      sent.push(JSON.parse(options.body));
      return Response.json({
        object: "response",
        status: "completed",
        model,
        output: [],
      });
    },
  });
  const workflow = toModelWorkflow(validInput());
  workflow.description =
    'Cijevi Željezara, 配管, e\u0301, "quotes" and\na second line.';
  await provider.decideNextAuditQuestion(workflow, answers.slice(0, 3), model);
  await provider.generateAuditAssessment(workflow, answers, model);
  await provider.analyze(workflow, model);
  [requests.decision, requests.final, requests.legacy] = sent;
});

function quote(stage, request, count = 100) {
  return prepareAuditReservation({
    stage,
    request: { ...request, service_tier: "default" },
    baseURL,
    countInputTokens: async () => countReply(count),
  });
}

test("qualifies only the global Standard Astra card with an explicit serving tier", () => {
  assert.equal(version, "gpt-6-astra-default-2026-12-01");
  assert.equal(qualifyAuditPricing(model, "default", baseURL + "/"), version);
  for (const tier of [
    undefined,
    null,
    "auto",
    "flex",
    "fast",
    "priority",
    "ultrafast",
    "batch",
    "standard",
  ])
    assert.throws(
      () => qualifyAuditPricing(model, tier, baseURL),
      /Unqualified/,
    );
  for (const badModel of ["gpt-6-astra-new", "gpt-6-astra-law", undefined])
    assert.throws(
      () => qualifyAuditPricing(badModel, "default", baseURL),
      /Unqualified/,
    );
  for (const endpoint of [
    undefined,
    "https://eu.api.openai.com/v1",
    "https://example.com/v1",
  ])
    assert.throws(
      () => qualifyAuditPricing(model, "default", endpoint),
      /Unqualified/,
    );
});

test("all three current builders omit the tier and cannot claim a qualified reservation", async () => {
  let calls = 0;
  for (const [name, request] of Object.entries(requests)) {
    assert.equal(request.service_tier, undefined);
    await assert.rejects(
      prepareAuditReservation({
        stage: name === "decision" ? "decision" : "assessment",
        request,
        baseURL,
        countInputTokens: async () => {
          calls++;
          return countReply(1);
        },
      }),
      /Unqualified/,
    );
  }
  assert.equal(calls, 0);
});

test("the SDK counting contract preserves real prompts, strict schemas, Unicode and every answer", async () => {
  for (const [kind, captured] of Object.entries(requests)) {
    const request = { ...captured, service_tier: "default" };
    const sdk = new OpenAI({
      apiKey: "unit-test-placeholder",
      baseURL,
      maxRetries: 0,
      fetch: async (url, { method, body }) => {
        assert.equal(String(url), baseURL + "/responses/input_tokens");
        assert.equal(method, "POST");
        const payload = JSON.parse(body);
        const { store, max_output_tokens, service_tier, ...expected } = request;
        assert.deepEqual(payload, expected);
        assert.equal(payload.text.format.strict, true);
        assert.ok(
          Object.keys(payload.text.format.schema.properties).length >= 2,
        );
        const contents = JSON.parse(payload.input[0].content);
        const workflow = kind === "legacy" ? contents : contents.workflow;
        assert.ok(workflow.description.includes("配管"));
        if (kind !== "legacy") {
          const expectedAnswers =
            kind === "decision" ? answers.slice(0, 3) : answers;
          assert.deepEqual(contents.diagnosticAnswers, expectedAnswers);
          assert.ok(
            contents.diagnosticAnswers.every(
              ({ answer }) => answer.length === 2_000,
            ),
          );
        }
        return Response.json(countReply(2_300));
      },
    });
    const { generationBody, reservation } = await prepareAuditReservation({
      stage: kind === "decision" ? "decision" : "assessment",
      request,
      baseURL,
      countInputTokens: (payload) => sdk.responses.inputTokens.count(payload),
    });
    assert.equal(generationBody, JSON.stringify(request));
    assert.equal(reservation.countedInputTokens, 2_300);
    assert.deepEqual(
      Object.keys(reservation).sort(),
      [
        "priceCardVersion",
        "countedInputTokens",
        "inputLimit",
        "outputLimit",
        "reservedMicroUsd",
      ].sort(),
    );
  }
});

test("the counted request snapshot survives caller edits while the counter is pending", async () => {
  const request = structuredClone({
    ...requests.final,
    service_tier: "default",
  });
  const original = JSON.stringify(request);
  const result = await prepareAuditReservation({
    stage: "assessment",
    request,
    baseURL,
    countInputTokens: async (payload) => {
      request.input[0].content = "different requirements";
      assert.notEqual(payload.input[0].content, request.input[0].content);
      return countReply(500);
    },
  });
  assert.equal(result.generationBody, original);
});

test("unsupported context, cache, model, tier and generation options fail before counting", async () => {
  let calls = 0;
  const check = (request, stage = "decision") =>
    prepareAuditReservation({
      stage,
      request,
      baseURL,
      countInputTokens: async () => {
        calls++;
        return countReply(1);
      },
    });
  const original = { ...requests.decision, service_tier: "default" };
  for (const change of [
    { tools: [] },
    { previous_response_id: "earlier" },
    { conversation: "thread" },
    { truncation: "auto" },
    { prompt_cache_options: { ttl: "12h" } },
    { background: true },
    { service_tier: "auto" },
    { model: "other" },
    { instructions: "" },
    { store: true },
    { max_output_tokens: 601 },
    { input: [{ role: "user", content: [{ type: "input_image" }] }] },
    {
      input: [
        { ...original.input[0], prompt_cache_breakpoint: { ttl: "12h" } },
      ],
    },
    {
      text: {
        verbosity: "low",
        format: { ...original.text.format, schema: {} },
      },
    },
  ])
    await assert.rejects(check({ ...original, ...change }), /Unqualified/);
  await assert.rejects(check(original, "assessment"), /Unqualified/);
  await assert.rejects(check(original, "other"), /Unknown audit operation/);
  assert.equal(calls, 0);
});

test("inclusive input ceilings apply to the complete count, including schema overhead", async () => {
  for (const [stage, captured, limit] of [
    ["decision", requests.decision, 8_000],
    ["assessment", requests.final, 12_000],
    ["assessment", requests.legacy, 12_000],
  ]) {
    assert.equal(
      (await quote(stage, captured, limit)).reservation.inputLimit,
      limit,
    );
    const request = { ...captured, service_tier: "default" };
    const original = JSON.stringify(request);
    let calls = 0;
    await assert.rejects(
      prepareAuditReservation({
        stage,
        request,
        baseURL,
        countInputTokens: async (payload) => {
          calls++;
          // Synthetic counts. Dropping the schema would incorrectly fit this case.
          return countReply(
            payload.text?.format.schema ? limit + 1 : limit - 100,
          );
        },
      }),
      /exceeds/,
    );
    assert.equal(calls, 1);
    assert.equal(JSON.stringify(request), original);
  }
});

test("counter errors and invalid count envelopes never yield an allowance", async () => {
  const input = {
    stage: "decision",
    request: { ...requests.decision, service_tier: "default" },
    baseURL,
  };
  await assert.rejects(prepareAuditReservation(input), /count unavailable/);
  let calls = 0;
  await assert.rejects(
    prepareAuditReservation({
      ...input,
      countInputTokens: async () => {
        calls++;
        throw new Error("private upstream detail");
      },
    }),
    { message: "Audit input count unavailable" },
  );
  assert.equal(calls, 1);
  for (const reply of [
    null,
    12,
    {},
    { object: "response", input_tokens: 1 },
    ...[0, NaN, -1, 2.5, "45", undefined, Number.MAX_SAFE_INTEGER + 1].map(
      countReply,
    ),
  ])
    await assert.rejects(
      prepareAuditReservation({
        ...input,
        countInputTokens: async () => reply,
      }),
    );
});

test("integer reservations round upward and cover four decisions plus one final", async () => {
  assert.equal(reserveAuditUsage(version, 1, 1, 1).reservedMicroUsd, "63");
  const { reservation: decision } = await quote("decision", requests.decision);
  const { reservation: final } = await quote("assessment", requests.final);
  assert.equal(MAX_QUESTIONS + 1, 5);
  assert.equal(decision.reservedMicroUsd, "130000");
  assert.equal(final.reservedMicroUsd, "350000");
  assert.equal(
    BigInt(decision.reservedMicroUsd) * BigInt(MAX_QUESTIONS) +
      BigInt(final.reservedMicroUsd),
    870_000n,
  );
  assert.equal(decision.inputLimit * MAX_QUESTIONS + final.inputLimit, 44_000);
  assert.equal(decision.outputLimit * MAX_QUESTIONS + final.outputLimit, 6_400);
});

test("ordinary input, cache reads and writes partition input, and reasoning is already in output", () => {
  const response = envelope(1_000, 200, {
    cached_tokens: 400,
    cache_write_tokens: 200,
    cache_write_tokens_details: { ttl_30m_tokens: 200, ttl_12h_tokens: 0 },
  });
  response.usage.output_tokens_details = { reasoning_tokens: 80 };
  const actual = reconcileAuditUsage(reserve(1_000), response);
  assert.deepEqual(actual, {
    status: "settle",
    priceCardVersion: version,
    inputTokens: 1_000,
    outputTokens: 200,
    estimatedMicroUsd: "16900",
    conservativeInput: false,
    overReservation: false,
    pauseAdmissions: false,
  });
  response.usage.output_tokens_details.reasoning_tokens = 200;
  response.status = "incomplete";
  assert.deepEqual(reconcileAuditUsage(reserve(1_000), response), actual);
  assert.equal(
    reconcileAuditUsage(
      reserve(1),
      envelope(1, 0, { cached_tokens: 0, cache_write_tokens: 1 }),
    ).estimatedMicroUsd,
    "13",
  );
});

test("unexpected 12-hour writes are priced at their full rate and signal review", () => {
  const actual = reconcileAuditUsage(
    reserve(10),
    envelope(10, 0, {
      cached_tokens: 3,
      cache_write_tokens: 5,
      cache_write_tokens_details: { ttl_30m_tokens: 1, ttl_12h_tokens: 4 },
    }),
  );
  assert.equal(actual.estimatedMicroUsd, "136");
  assert.equal(actual.pauseAdmissions, true);
});

test("missing cache detail uses the worst eligible input category without inventing a discount", () => {
  for (const [details, expected] of [
    [null, "88"],
    [{}, "88"],
    [{ cached_tokens: 1 }, "76"],
    [{ cache_write_tokens: 0 }, "80"],
  ]) {
    const result = reconcileAuditUsage(reserve(3), envelope(3, 1, details));
    assert.equal(result.status, "settle");
    assert.equal(result.estimatedMicroUsd, expected);
    assert.equal(result.conservativeInput, true);
  }
});

test("unknown billed identity and missing or inconsistent usage cannot refund a reservation", () => {
  const original = reserve(3);
  for (const response of [
    null,
    { model, service_tier: "default" },
    { ...envelope(3, 1), model: "unknown" },
    { ...envelope(3, 1), service_tier: "priority" },
    { ...envelope(3, 1), service_tier: undefined },
  ]) {
    const result = reconcileAuditUsage(original, response);
    assert.equal(result.status, "hold");
    assert.equal(result.estimatedMicroUsd, original.reservedMicroUsd);
    assert.equal(result.pauseAdmissions, true);
  }
  for (const invalid of [
    { total_tokens: 5 },
    { input_tokens: "3" },
    { input_tokens: -1 },
    { output_tokens: 1.2 },
    { total_tokens: Number.MAX_SAFE_INTEGER + 1 },
    { input_tokens_details: { cached_tokens: 2, cache_write_tokens: 2 } },
    { input_tokens_details: { cached_tokens: -1 } },
    { input_tokens_details: [] },
    {
      input_tokens_details: {
        cache_write_tokens: 2,
        cache_write_tokens_details: { ttl_30m_tokens: 2, ttl_12h_tokens: 1 },
      },
    },
    { output_tokens_details: { reasoning_tokens: 2 } },
  ]) {
    const response = envelope(3, 1);
    Object.assign(response.usage, invalid);
    const result = reconcileAuditUsage(original, response);
    assert.equal(result.status, "hold");
    assert.ok(
      BigInt(result.estimatedMicroUsd) >= BigInt(original.reservedMicroUsd),
    );
    assert.equal(result.pauseAdmissions, true);
  }
});

test("actual usage above the reservation is recorded in full and stops further admissions", () => {
  const original = reserve(8_000);
  const result = reconcileAuditUsage(original, envelope(8_001, 601, null));
  assert.equal(result.status, "settle");
  assert.equal(result.overReservation, true);
  assert.equal(result.estimatedMicroUsd, "130063");
  assert.equal(result.pauseAdmissions, true);
  const drift = reconcileAuditUsage(reserve(2), envelope(3, 1));
  assert.equal(drift.overReservation, false);
  assert.equal(drift.pauseAdmissions, true);
  const incomplete = envelope(21_000, 1_000, null);
  delete incomplete.usage.total_tokens;
  const held = reconcileAuditUsage(original, incomplete);
  assert.equal(held.status, "hold");
  assert.equal(held.estimatedMicroUsd, "312500");
});

test("unexpected long context reprices the entire request and integer cost remains lossless", () => {
  for (const [tokens, inputRate, outputRate] of [
    [272_000, 10n, 50n],
    [272_001, 20n, 75n],
    [Number.MAX_SAFE_INTEGER - 1, 20n, 75n],
  ]) {
    const result = reconcileAuditUsage(reserve(1), envelope(tokens, 1));
    assert.equal(
      result.estimatedMicroUsd,
      (BigInt(tokens) * inputRate + outputRate).toString(),
    );
    assert.equal(result.overReservation, true);
  }
});

test("settlement uses the receipt's archived version after serialization and rejects a missing card", () => {
  const original = reserve(1);
  const receipt = JSON.parse(JSON.stringify(original));
  assert.equal(receipt.priceCardVersion, version);
  const response = {
    ...envelope(1, 1),
    priceCardVersion: "irrelevant-new-version",
  };
  assert.deepEqual(
    reconcileAuditUsage(receipt, response),
    reconcileAuditUsage(original, response),
  );
  assert.equal(reconcileAuditUsage(receipt, response).estimatedMicroUsd, "60");
  for (const badVersion of [undefined, "unknown-version"])
    assert.throws(
      () =>
        reconcileAuditUsage(
          { ...receipt, priceCardVersion: badVersion },
          response,
        ),
      /Unknown audit price card/,
    );
  assert.throws(
    () => reconcileAuditUsage({ ...receipt, reservedMicroUsd: "0" }, response),
    /Invalid audit reservation/,
  );
});
