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
  const raw =
    transport ??
    createBudgetRedisCommand({
      AUDIT_STATE_REDIS_REST_URL: env.AUDIT_QUALIFICATION_REDIS_URL ?? "",
      AUDIT_STATE_REDIS_REST_TOKEN: env.AUDIT_QUALIFICATION_REDIS_TOKEN ?? "",
    });
  let calls = 0,
    maxMs = 0,
    totalMs = 0,
    discarded = 0;
  const scoped = qualificationStore(id, async (args) => {
    if (Date.now() >= until || ++calls > 24)
      throw new Error("Scratch command bound reached");
    const begun = performance.now();
    try {
      const value = await raw(args);
      if (
        stage === "lost-ack" &&
        args[5] === "claim" &&
        JSON.parse(value).status === "granted"
      ) {
        discarded++;
        throw new Error("Synthetic lost acknowledgment");
      }
      return value;
    } finally {
      const ms = Math.ceil(performance.now() - begun);
      totalMs += ms;
      maxMs = Math.max(maxMs, ms);
    }
  });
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
    assert.deepEqual(admissions.map((r) => r.status).sort(), [
      "denied",
      "denied",
      "denied",
      "reserved",
    ]);
    const winner =
      operations[admissions.findIndex((r) => r.status === "reserved")];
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
    assert.equal(discarded, stage === "race" ? 0 : 1);
    const entry = await clients[0].lookup(winner.id);
    if (
      entry.status !== "found" ||
      entry.state !== "DISPATCHED" ||
      !("receipt" in entry)
    )
      throw new Error("Missing scratch fence");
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
      "applied",
    );
    assert.equal(
      (await clients[1].settle(entry.receipt, envelope)).status,
      "duplicate",
    );
    assert.equal((await admin.pause()).status, "paused");
    const s = await admin.inspect();
    if (s.status !== "inspected") throw new Error("Scratch inspection failed");
    assert.deepEqual(s.data.fixed.pilot.all, ["1", "500", "5000"]);
    emit({
      admissions: 1,
      acknowledgedGrants: stage === "race" ? 1 : 0,
      discarded,
      settled: s.data.states.SETTLED,
      paused: s.data.paused,
      day: s.data.day,
      redisUnixSeconds: s.data.now,
    });
  } finally {
    emit({
      stage,
      restCommands: calls,
      maxRestMs: maxMs,
      summedRestMs: totalMs,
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
