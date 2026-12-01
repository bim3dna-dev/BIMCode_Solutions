// Server-only. Rates are integer micro-USD per million tokens. Keep earlier
// versions in this registry for receipts that settle after a price change.
const standardAstra = {
  version: "gpt-6-astra-default-2026-12-01",
  model: "gpt-6-astra",
  tier: "default",
  shortContextMax: 272_000,
  short: {
    input: 10_000_000n,
    read: 1_000_000n,
    write30m: 12_500_000n,
    write12h: 25_000_000n,
    output: 50_000_000n,
  },
  long: {
    input: 20_000_000n,
    read: 2_000_000n,
    write30m: 25_000_000n,
    write12h: 50_000_000n,
    output: 75_000_000n,
  },
};
const cards = new Map([[standardAstra.version, standardAstra]]);

/** @param {unknown} value @returns {value is number} */
const isCount = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function cardForVersion(version) {
  const card = cards.get(version);
  if (!card) throw new Error("Unknown audit price card");
  return card;
}

export function qualifyAuditPricing(model, serviceTier, baseURL) {
  const card = standardAstra;
  if (
    model !== card.model ||
    serviceTier !== card.tier ||
    !["https://api.openai.com/v1", "https://api.openai.com/v1/"].includes(
      baseURL,
    )
  )
    throw new Error("Unqualified audit pricing");
  return card.version;
}

function costMicroUsd(
  rates,
  { ordinary = 0, read = 0, write30m = 0, write12h = 0 },
  output,
) {
  const numerator =
    BigInt(ordinary) * rates.input +
    BigInt(read) * rates.read +
    BigInt(write30m) * rates.write30m +
    BigInt(write12h) * rates.write12h +
    BigInt(output) * rates.output;
  return (numerator + 999_999n) / 1_000_000n;
}

/** The full stage allowance stays reserved even when preflight counts less.
 * @returns {import("./budget-ledger.d.ts").AuditReservation}
 */
export function reserveAuditUsage(
  priceCardVersion,
  countedInputTokens,
  inputLimit,
  outputLimit,
) {
  const card = cardForVersion(priceCardVersion);
  if (
    !isCount(countedInputTokens) ||
    countedInputTokens === 0 ||
    !isCount(inputLimit) ||
    inputLimit > card.shortContextMax ||
    !isCount(outputLimit) ||
    outputLimit === 0
  )
    throw new Error("Invalid audit token allowance");
  if (countedInputTokens > inputLimit)
    throw new RangeError("Audit input exceeds its limit");
  return Object.freeze({
    priceCardVersion,
    countedInputTokens,
    inputLimit,
    outputLimit,
    reservedMicroUsd: costMicroUsd(
      card.short,
      { write30m: inputLimit },
      outputLimit,
    ).toString(),
  });
}

function inputBreakdown(input, details) {
  if (details === undefined || details === null) details = {};
  if (!isRecord(details)) return null;
  const {
    cached_tokens: reads,
    cache_write_tokens: writes,
    cache_write_tokens_details: ttl,
  } = details;
  if (
    (reads !== undefined && !isCount(reads)) ||
    (writes !== undefined && !isCount(writes))
  )
    return null;
  const read = reads ?? 0;
  if (read > input) return null;

  let writeCount = writes;
  let write12h = 0;
  if (ttl !== undefined && ttl !== null) {
    if (
      !isRecord(ttl) ||
      Object.keys(ttl).some(
        (key) => key !== "ttl_30m_tokens" && key !== "ttl_12h_tokens",
      ) ||
      !isCount(ttl.ttl_30m_tokens) ||
      !isCount(ttl.ttl_12h_tokens)
    )
      return null;
    write12h = ttl.ttl_12h_tokens;
    const sum = ttl.ttl_30m_tokens + write12h;
    if (!isCount(sum) || (writes !== undefined && writes !== sum)) return null;
    writeCount = sum;
  }
  // An absent read count earns no discount. Absent writes can account for
  // every remaining token under this request's qualified default 30m policy.
  const write = writeCount ?? input - read;
  if (write > input - read) return null;
  return {
    ordinary: input - read - write,
    read,
    write30m: write - write12h,
    write12h,
    conservative: reads === undefined || writeCount === undefined,
  };
}

/** Consume the original SDK envelope, before schema/refusal handling.
 * @param {import("./budget-ledger.d.ts").AuditReservation} reservation
 * @param {Partial<import("openai/resources/responses/responses").Response> | null | undefined} response
 * @returns {import("./budget-ledger.d.ts").AuditReconciliation}
 */
export function reconcileAuditUsage(reservation, response) {
  const {
    priceCardVersion,
    countedInputTokens,
    inputLimit,
    outputLimit,
    reservedMicroUsd,
  } = reservation;
  const card = cardForVersion(priceCardVersion);
  if (
    reserveAuditUsage(
      priceCardVersion,
      countedInputTokens,
      inputLimit,
      outputLimit,
    ).reservedMicroUsd !== reservedMicroUsd
  )
    throw new Error("Invalid audit reservation");

  const usage = response?.usage;
  const input = usage?.input_tokens;
  const output = usage?.output_tokens;
  const hold = Object.freeze({
    status: "hold",
    priceCardVersion,
    pauseAdmissions: true,
    estimatedMicroUsd: reservedMicroUsd,
    inputTokens: isCount(input) ? input : null,
    outputTokens: isCount(output) ? output : null,
  });
  const qualifiedIdentity =
    response?.model === card.model && response?.service_tier === card.tier;
  const total = usage?.total_tokens;
  const outputDetails = usage?.output_tokens_details;
  const reasoning = outputDetails?.reasoning_tokens;
  const breakdown = isCount(input)
    ? inputBreakdown(input, usage?.input_tokens_details)
    : null;
  const cache = response?.prompt_cache_options;
  // The documented 24h maximum retention is independent of the priced 30m write TTL.
  const unexpectedCache =
    (response?.prompt_cache_retention != null &&
      response.prompt_cache_retention !== "24h") ||
    (cache != null &&
      (!isRecord(cache) ||
        cache.ttl !== "30m" ||
        cache.mode !== "implicit" ||
        cache.comparison_response_id != null ||
        Object.keys(cache).some(
          (k) => !["mode", "ttl", "comparison_response_id"].includes(k),
        )));
  if (
    !qualifiedIdentity ||
    unexpectedCache ||
    !isCount(input) ||
    !isCount(output) ||
    !isCount(total) ||
    total - input !== output ||
    !breakdown ||
    (outputDetails != null && !isRecord(outputDetails)) ||
    (reasoning !== undefined && (!isCount(reasoning) || reasoning > output))
  ) {
    // Keep the existing hold. Account conservatively for any larger observed
    // dimensions even when the envelope is inconsistent.
    const knownInput = Math.max(inputLimit, hold.inputTokens ?? 0);
    const knownOutput = Math.max(outputLimit, hold.outputTokens ?? 0);
    const rates = knownInput > card.shortContextMax ? card.long : card.short;
    const unknownRetention =
      unexpectedCache ||
      (!breakdown && usage?.input_tokens_details != null) ||
      (breakdown?.write12h ?? 0) > 0;
    const worstInput = unknownRetention
      ? { write12h: knownInput }
      : { write30m: knownInput };
    const cost = costMicroUsd(rates, worstInput, knownOutput);
    return {
      ...hold,
      reason: qualifiedIdentity ? "invalid_usage" : "unqualified_response",
      estimatedMicroUsd: cost.toString(),
    };
  }

  const rates = input > card.shortContextMax ? card.long : card.short;
  const estimate = costMicroUsd(rates, breakdown, output);
  const overReservation =
    input > inputLimit ||
    output > outputLimit ||
    estimate > BigInt(reservedMicroUsd);
  return {
    status: "settle",
    priceCardVersion,
    inputTokens: input,
    outputTokens: output,
    estimatedMicroUsd: estimate.toString(),
    conservativeInput: breakdown.conservative,
    overReservation,
    pauseAdmissions:
      overReservation || input !== countedInputTokens || breakdown.write12h > 0,
  };
}
