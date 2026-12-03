import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditStageReservation } from "./budget-input.js";
import { qualifyAuditPricing } from "./budget-pricing.js";
import {
  BUDGET_KEY,
  budgetHmac,
  createBudgetLedger,
  createBudgetAdministration,
  createBudgetRedisCommand,
} from "./budget-ledger.js";
import {
  redisAvailable,
  startDisposableRedis,
} from "../../tests/helpers/disposable-redis.js";

const version = qualifyAuditPricing(
  "gpt-6-astra",
  "default",
  "https://api.openai.com/v1",
);
const binding = {
  generation: "test-generation",
  pilotId: "test-pilot",
  policyVersion: "test-policy",
  priceCardVersion: version,
};
const id = (...parts) =>
  budgetHmac(Buffer.alloc(32, 17), "test-ledger", ...parts);
const decision = auditStageReservation("decision", version, 500);
const assessment = auditStageReservation("assessment", version, 750);
const cap = () => ({
  calls: 200,
  tokens: 2_000_000,
  estimatedMicroUsd: "40000000",
});
const scope = () => ({
  day: cap(),
  month: cap(),
  pilotMicroUsd: "40000000",
  maxActiveFinals: 32,
});
const policy = () => ({
  limits: { all: scope(), production: scope(), preview: scope() },
  maxReceipts: 240,
  retentionDays: 30,
});
const first = (name) => ({
  kind: "first",
  id: id("first", name),
  session: id("session", name),
  fingerprint: id("first-input", name),
  reservation: decision,
});
const direct = (name) => ({
  kind: "direct",
  id: id("assessment", name),
  fingerprint: id("inputs", name),
  reservation: assessment,
});
const extra = (session, n) => ({
  kind: "decision",
  id: id("turn", session, String(n)),
  session,
  fingerprint: id("answers", String(n)),
  reservation: decision,
});
function envelope(input = 500, output = 100) {
  return {
    model: "gpt-6-astra",
    service_tier: "default",
    usage: {
      input_tokens: input,
      output_tokens: output,
      total_tokens: input + output,
      input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
      output_tokens_details: { reasoning_tokens: 0 },
    },
  };
}
const pilotStart = Date.parse("2026-12-31T23:55:00Z") / 1000;
const day = 86400;
let redis;
let ownerRoot;
function fixture(clock) {
  const raw = redis.connection();
  const setTime = (n) => raw(["SET", "test:clock", String(n)]);
  // Only the clock source is substituted for date/expiry tests; financial operations execute in Redis.
  const command =
    clock === undefined
      ? raw
      : (args) => {
          const copy = [...args];
          copy[1] = copy[1].replace(
            "redis.call('TIME')[1]",
            "redis.call('GET','test:clock')",
          );
          return raw(copy);
        };
  const ledger = (env = "preview", transport = command, b = binding) =>
    createBudgetLedger(transport, b, env);
  const directory = mkdtempSync(join(ownerRoot, "pool-"));
  const admin = createBudgetAdministration(
    command,
    binding,
    () => true,
    directory,
  );
  return {
    raw,
    setTime,
    command,
    ledger,
    admin,
    directory,
    async initialize(config = policy(), openings = []) {
      if (clock !== undefined) await setTime(clock);
      assert.equal(
        (await admin.initialize(config, openings)).status,
        "initialized",
      );
    },
    async start(config = policy(), openings = []) {
      await this.initialize(config, openings);
      assert.equal((await admin.activate()).status, "activated");
    },
    async inspect() {
      const result = await admin.inspect();
      assert.equal(result.status, "inspected");
      return result.data;
    },
    snapshot: () => raw(["GET", BUDGET_KEY]),
  };
}
async function reserve(ledger, request) {
  assert.equal((await ledger.admit(request)).status, "reserved");
}
async function claim(ledger, request) {
  const r = await ledger.claim(request.id, request.fingerprint);
  assert.equal(r.status, "granted");
  return r.receipt;
}
async function settle(
  ledger,
  request,
  response = envelope(request.reservation.countedInputTokens),
) {
  const r = await claim(ledger, request);
  assert.deepEqual(await ledger.settle(r, response), { status: "applied" });
  return r;
}
function loseAck(command, action) {
  let lost = false;
  return async (args) => {
    const result = await command(args);
    if (!lost && args[5] === action) {
      lost = true;
      throw new Error("Test acknowledgment lost");
    }
    return result;
  };
}

describe(
  "atomic budget script on disposable Redis",
  {
    skip:
      !redisAvailable &&
      "Install redis-server or set AUDIT_TEST_REDIS_SERVER to qualify the Lua ledger",
  },
  () => {
    before(async () => {
      redis = await startDisposableRedis();
      ownerRoot = mkdtempSync(join(tmpdir(), "audit-ledger-owner-"));
    });
    after(async () => {
      await redis?.stop();
      if (ownerRoot) rmSync(ownerRoot, { recursive: true, force: true });
    });

    it("accepts an empty array of state counts only for an inspection with zero receipts", async () => {
      const f = fixture();
      await f.start();
      const snapshot = await f.inspect();
      const inspect = (overrides) =>
        createBudgetAdministration(
          async (args) =>
            JSON.stringify({
              status: "inspected",
              nonce: args.at(-1),
              data: { ...snapshot, ...overrides },
            }),
          binding,
          () => true,
        ).inspect();

      assert.deepEqual(await inspect({ states: [] }), {
        status: "inspected",
        data: { ...snapshot, states: {} },
      });
      for (const invalid of [
        { count: 1, states: [] },
        { count: "0", states: [] },
        { states: ["SETTLED"] },
        { states: null },
        { states: undefined },
        { states: [], paused: "false" },
      ]) {
        assert.deepEqual(await inspect(invalid), { status: "indeterminate" });
      }
    });

    it("requires owner initialization and activation, fences openings and never resets an existing ledger", async () => {
      const f = fixture(),
        l = f.ledger(),
        req = direct("cold");
      const refused = createBudgetAdministration(
        () => assert.fail("unauthorized Redis call"),
        binding,
        () => false,
      );
      await assert.rejects(refused.initialize(policy(), []), /not authorized/);
      assert.equal((await l.admit(req)).status, "unavailable");
      await f.initialize();
      assert.equal((await f.inspect()).paused, true);
      assert.equal((await l.admit(req)).status, "unavailable");
      assert.equal((await f.admin.resume()).status, "unavailable");
      assert.equal((await f.admin.activate()).status, "activated");
      const snap = await f.snapshot();
      assert.equal(
        (await f.admin.initialize(policy(), [])).status,
        "duplicate",
      );
      assert.equal((await f.admin.activate()).status, "duplicate");
      const changed = policy();
      changed.retentionDays = 39;
      assert.equal((await f.admin.initialize(changed, [])).status, "conflict");
      assert.equal(await f.snapshot(), snap);
      assert.equal((await f.admin.pause()).status, "paused");
      assert.equal((await l.admit(req)).status, "unavailable");
      assert.equal((await f.admin.resume()).status, "resumed");
      assert.equal((await f.ledger("development").admit(req)).status, "denied");
      assert.equal(
        (
          await f
            .ledger("preview", f.command, {
              ...binding,
              policyVersion: "wrong",
            })
            .admit(req)
        ).status,
        "unavailable",
      );
      assert.throws(() =>
        f.ledger("preview", f.command, {
          ...binding,
          priceCardVersion: "unknown",
        }),
      );
      assert.throws(() => f.ledger("unknown"));
      assert.equal(await f.raw(["PTTL", BUDGET_KEY]), -1);
    });

    for (const scopeName of ["all", "preview", "production"]) {
      for (const [period, metric, limit] of [
        ...["day", "month"].flatMap((period) =>
          [
            ["calls", 2],
            ["tokens", 24600],
            ["estimatedMicroUsd", 480000],
          ].map(([m, n]) => [period, m, n]),
        ),
        ["pilot", "pilotMicroUsd", 480000],
      ]) {
        it(
          "checks " +
            scopeName +
            " " +
            period +
            " " +
            metric +
            " at the exact admission boundary",
          async () => {
            const config = policy(),
              capScope = config.limits[scopeName];
            const capRow = period === "pilot" ? capScope : capScope[period];
            const set = (n) => {
              capRow[metric] =
                metric === "estimatedMicroUsd" || period === "pilot"
                  ? String(n)
                  : n;
            };
            for (const delta of [-1, 0]) {
              set(limit + delta);
              const f = fixture();
              await f.start(config);
              const l = f.ledger(
                  scopeName === "production" ? "production" : "preview",
                ),
                a = first("boundary");
              let before = await f.snapshot();
              if (delta < 0) {
                assert.deepEqual(await l.admit(a), { status: "denied" });
              } else {
                await reserve(l, a);
                const inspected = await f.inspect();
                assert.deepEqual(inspected.floating.all, [
                  "2",
                  "24600",
                  "480000",
                ]);
                before = await f.snapshot();
                assert.deepEqual(await l.admit(first("second")), {
                  status: "denied",
                });
              }
              assert.equal(await f.snapshot(), before);
            }
          },
        );
      }
    }
    it("serializes independent Preview deployments and Production against one remaining global slot and one dispatch claim", async () => {
      const f = fixture(),
        cfg = policy();
      cfg.limits.all.day.calls = 1;
      await f.start(cfg);
      const clients = Array.from({ length: 20 }, (_, i) =>
        f.ledger(i % 3 ? "preview" : "production"),
      );
      const requests = clients.map((_, i) => direct("race" + i));
      const results = await Promise.all(
        clients.map((l, i) => l.admit(requests[i])),
      );
      const winner = results.findIndex((x) => x.status === "reserved");
      assert.equal(results.filter((x) => x.status === "reserved").length, 1);
      assert.equal(results.filter((x) => x.status === "denied").length, 19);
      const l = clients[winner],
        req = requests[winner];
      const claims = await Promise.all(
        clients.map(() => l.claim(req.id, req.fingerprint)),
      );
      assert.equal(claims.filter((x) => x.status === "granted").length, 1);
      assert.equal(
        claims.filter((x) => x.status === "duplicate" && !x.receipt).length,
        19,
      );
      assert.deepEqual((await f.inspect()).fixed.pilot.all, [
        "1",
        "16000",
        "350000",
      ]);
      const alien = f.ledger(winner % 3 ? "production" : "preview");
      assert.equal((await alien.lookup(req.id)).status, "stale");
      assert.equal(
        (await alien.claim(req.id, req.fingerprint)).status,
        "conflict",
      );
    });
    it("coalesces simultaneous identical admissions and fences a mismatched grant acknowledgment", async () => {
      const f = fixture(),
        a = first("identical");
      await f.start();
      const replies = await Promise.all(
        Array.from({ length: 12 }, () => f.ledger().admit(a)),
      );
      assert.equal(replies.filter((x) => x.status === "reserved").length, 1);
      assert.equal(replies.filter((x) => x.status === "duplicate").length, 11);
      const corruptedReply = async (args) => {
        const response = JSON.parse(await f.command(args));
        response.fingerprint = id("other input");
        return JSON.stringify(response);
      };
      assert.deepEqual(
        await f.ledger("preview", corruptedReply).claim(a.id, a.fingerprint),
        { status: "indeterminate" },
      );
      assert.deepEqual(await f.ledger().claim(a.id, a.fingerprint), {
        status: "duplicate",
        state: "DISPATCHED",
      });
      assert.equal((await f.inspect()).count, 2);
    });
    it("enforces independent environment and global active-final ceilings and finite receipt capacity", async () => {
      for (const limit of ["perEnv", "global", "storage"]) {
        const f = fixture(),
          cfg = policy();
        if (limit === "perEnv") cfg.limits.preview.maxActiveFinals = 1;
        if (limit === "global") cfg.limits.all.maxActiveFinals = 1;
        if (limit === "storage") cfg.maxReceipts = 2;
        await f.start(cfg);
        await reserve(f.ledger(), first("active"));
        assert.equal(
          (await f.ledger().admit(first("another"))).status,
          "denied",
        );
        const result = await f.ledger("production").admit(first("other"));
        assert.equal(result.status, limit === "perEnv" ? "reserved" : "denied");
        assert.equal((await f.inspect()).activeFinals.preview, 1);
      }
    });
    it("pairs the first decision with the final hold, converts it once and reconciles the original quote", async () => {
      const f = fixture(),
        l = f.ledger(),
        a = first("adaptive");
      await f.start();
      await reserve(l, a);
      const initial = await f.snapshot();
      assert.deepEqual(await l.admit(a), {
        status: "duplicate",
        state: "RESERVED",
      });
      assert.equal(
        (await l.admit({ ...a, fingerprint: id("other") })).status,
        "conflict",
      );
      assert.equal(await f.snapshot(), initial);
      const fp = id("reviewed final");
      assert.equal((await l.lookup(a.session)).state, "HELD");
      assert.equal(
        (await l.prepareFinal(a.session, fp, assessment)).status,
        "conflict",
      );
      const receipt = await settle(l, a);
      assert.deepEqual((await f.inspect()).fixed.pilot.preview, [
        "1",
        "600",
        "10000",
      ]);
      assert.deepEqual((await f.inspect()).floating.preview, [
        "1",
        "16000",
        "350000",
      ]);
      assert.equal(
        (await l.prepareFinal(a.session, fp, assessment)).status,
        "reserved",
      );
      assert.equal(
        (await l.prepareFinal(a.session, fp, assessment)).status,
        "duplicate",
      );
      assert.deepEqual((await f.inspect()).floating.preview, [
        "1",
        "16000",
        "350000",
      ]);
      await settle(l, {
        id: a.session,
        fingerprint: fp,
        reservation: assessment,
      });
      assert.deepEqual((await f.inspect()).fixed.pilot.all, [
        "2",
        "1450",
        "22500",
      ]);
      assert.deepEqual((await f.inspect()).floating.all, ["0", "0", "0"]);
      const snap = await f.snapshot();
      assert.equal((await l.settle(receipt, envelope())).status, "duplicate");
      assert.equal(await f.snapshot(), snap);
      assert.equal(
        (await l.settle(receipt, envelope(500, 101))).status,
        "conflict",
      );
      assert.equal((await f.inspect()).incident, true);
    });
    it("admits clarification decisions individually and offers finalization when their budget or turn limit is exhausted", async () => {
      for (const max of [2, 10]) {
        const f = fixture(),
          l = f.ledger(),
          cfg = policy(),
          a = first("questions");
        cfg.limits.preview.day.calls = max;
        await f.start(cfg);
        await reserve(l, a);
        assert.equal((await l.admit(extra(a.session, 2))).status, "conflict");
        await settle(l, a);
        if (max > 2) {
          for (let i = 2; i <= 4; i++) {
            const next = extra(a.session, i);
            await reserve(l, next);
            await settle(l, next);
          }
        }
        assert.deepEqual(await l.admit(extra(a.session, 5)), {
          status: "denied",
          next: "finalize_with_unknowns",
        });
        assert.equal(
          (await l.prepareFinal(a.session, id("f"), assessment)).status,
          "reserved",
        );
      }
    });
    it("carries floating work across UTC midnight/month-end and settles charged work in its original periods", async () => {
      const f = fixture(pilotStart),
        l = f.ledger(),
        a = first("rollover"),
        d = direct("pending");
      const cfg = policy();
      cfg.limits.all.day.calls = 3;
      await f.start(cfg);
      await reserve(l, a);
      const r = await claim(l, a);
      await reserve(l, d);
      await f.setTime(pilotStart + 300);
      let snap = await f.inspect();
      assert.equal(snap.day, "2027-01-01");
      assert.equal(snap.month, "2027-01");
      assert.deepEqual(snap.fixed["2026-12"].all, ["1", "8600", "130000"]);
      assert.deepEqual(snap.floating.all, ["2", "32000", "700000"]);
      assert.deepEqual(await l.admit(first("competes with hold")), {
        status: "denied",
      });
      await l.settle(r, envelope());
      await settle(l, d);
      assert.equal(
        (await l.prepareFinal(a.session, id("final"), assessment)).status,
        "reserved",
      );
      const final = await claim(l, { id: a.session, fingerprint: id("final") });
      assert.equal(final.utcDay, "2027-01-01");
      snap = await f.inspect();
      assert.deepEqual(snap.fixed["2026-12-31"].all, ["1", "600", "10000"]);
      assert.deepEqual(snap.fixed["2026-12"].all, snap.fixed["2026-12-31"].all);
      assert.deepEqual(snap.fixed["2027-01-01"].all, ["2", "16850", "362500"]);
      assert.deepEqual(snap.fixed["2027-01"].all, snap.fixed["2027-01-01"].all);
      assert.deepEqual(snap.fixed.pilot.all, ["3", "17450", "372500"]);
      assert.equal((await l.settle(r, envelope())).status, "duplicate");
      await f.setTime(pilotStart + 299);
      assert.equal(
        (await l.admit(direct("backward clock"))).status,
        "unavailable",
      );
    });
    it("accounts for verified openings, future calendar windows, carry and fixed pilot spend", async () => {
      for (const period of ["2027-01", "2027-01-01", "pilot", "carry"]) {
        const f = fixture(pilotStart),
          cfg = policy();
        cfg.limits.all.pilotMicroUsd = "500000";
        cfg.limits.all.day.estimatedMicroUsd = "500000";
        cfg.limits.all.month.estimatedMicroUsd = "500000";
        await f.start(cfg, [
          {
            period,
            environment: "production",
            amount: { calls: 0, tokens: 0, estimatedMicroUsd: "151000" },
          },
        ]);
        const l = f.ledger();
        assert.equal((await l.admit(direct("before"))).status, "denied");
        await f.setTime(pilotStart + 300);
        assert.equal((await l.admit(direct("after"))).status, "denied");
      }
    });
    it("reaps only provably undispatched capacity after 30 minutes and serializes cancellation against a claim", async () => {
      const f = fixture(pilotStart),
        l = f.ledger(),
        a = first("abandoned"),
        b = first("crash");
      await f.start();
      await reserve(l, a);
      await reserve(l, b);
      const r = await claim(l, b);
      const d = direct("race");
      await reserve(l, d);
      const [c, release] = await Promise.all([
        l.claim(d.id, d.fingerprint),
        l.cancel(d.id),
      ]);
      assert.equal((c.status === "granted" ? 1 : 0) + release.count, 1);
      await f.setTime(pilotStart + 1799);
      assert.equal((await f.admin.reapExpired(64)).count, 0);
      await f.setTime(pilotStart + 1800);
      assert.equal((await l.claim(a.id, a.fingerprint)).status, "stale");
      assert.equal(
        (await l.prepareFinal(a.session, id("late"), assessment)).status,
        "stale",
      );
      assert.equal((await f.admin.reapExpired(1)).count, 1);
      assert.equal((await f.admin.reapExpired(64)).count, 2);
      assert.equal((await l.lookup(b.id)).state, "DISPATCHED");
      assert.equal((await l.markUncertain(r)).status, "uncertain");
      assert.equal((await l.cancel(b.id)).count, 0);
      assert.equal((await l.lookup(b.id)).state, "UNCERTAIN");
      assert.equal((await f.inspect()).activeFinals.all, 0);
      const second = fixture(),
        l2 = second.ledger();
      await second.start();
      await reserve(l2, a);
      assert.equal((await l2.cancel(a.session)).count, 2);
      assert.equal((await l2.admit(a)).status, "duplicate");
    });
    it("refuses expired pilots, keeps unresolved receipts and compacts terminal receipts without erasing charges", async () => {
      const f = fixture(pilotStart),
        l = f.ledger(),
        expired = direct("undispatched");
      await f.start();
      const early = direct("early"),
        late = direct("late"),
        unresolved = direct("uncertain");
      for (const a of [early, late, unresolved]) await reserve(l, a);
      await settle(l, early);
      const r = await claim(l, late);
      await claim(l, unresolved);
      await f.setTime(pilotStart + 7 * day - 1);
      await reserve(l, expired);
      await f.setTime(pilotStart + 7 * day);
      assert.equal(
        (await l.claim(expired.id, expired.fingerprint)).status,
        "unavailable",
      );
      assert.equal((await l.admit(direct("expired"))).status, "unavailable");
      assert.equal((await f.admin.activate()).status, "duplicate");
      assert.equal((await f.admin.resume()).status, "unavailable");
      await f.setTime(pilotStart + 8 * day);
      await l.settle(r, envelope(750));
      await f.admin.reapExpired(64);
      await f.setTime(pilotStart + 37 * day - 1);
      assert.equal((await f.admin.prune(64)).count, 0);
      const fixed = (await f.inspect()).fixed;
      await f.setTime(pilotStart + 37 * day);
      assert.equal((await f.admin.prune(64)).count, 1);
      assert.equal((await l.lookup(early.id)).status, "stale");
      await f.setTime(pilotStart + 38 * day);
      assert.equal((await f.admin.prune(1)).count, 1);
      assert.equal((await f.admin.prune(64)).count, 1);
      assert.deepEqual((await f.inspect()).fixed, fixed);
      assert.equal((await l.lookup(unresolved.id)).state, "DISPATCHED");
      assert.equal((await l.admit(early)).status, "unavailable");
    });
    it("keeps unknown charges, records a full overrun exactly and permits only separately reviewed recovery", async () => {
      const f = fixture(),
        l = f.ledger(),
        a = direct("timeout");
      await f.start();
      await reserve(l, a);
      const r = await claim(l, a);
      await l.settle(r, null);
      let snap = await f.inspect();
      assert.equal(snap.incident, true);
      assert.equal((await l.lookup(a.id)).state, "UNCERTAIN");
      assert.deepEqual(snap.fixed.pilot.all, ["1", "16000", "350000"]);
      assert.equal((await f.admin.resume()).status, "unavailable");
      assert.equal(
        (await f.admin.recover(snap.checkpoint, id("review"))).status,
        "unavailable",
      );
      await l.settle(r, envelope(750));
      assert.equal(
        (await f.admin.recover(snap.checkpoint, id("stale review"))).status,
        "conflict",
      );
      snap = await f.inspect();
      assert.equal(
        (await f.admin.recover(snap.checkpoint, id("review"))).status,
        "recovered",
      );
      assert.equal((await f.inspect()).paused, true);
      assert.equal((await f.admin.resume()).status, "resumed");
      const huge = direct("overrun");
      await reserve(l, huge);
      const rr = await claim(l, huge);
      await l.settle(rr, envelope(Number.MAX_SAFE_INTEGER, 0));
      snap = await f.inspect();
      assert.deepEqual(snap.fixed.pilot.all, [
        "2",
        (BigInt(Number.MAX_SAFE_INTEGER) + 850n).toString(),
        (20n * BigInt(Number.MAX_SAFE_INTEGER) + 12500n).toString(),
      ]);
      assert.equal(snap.incident, true);
      assert.equal(
        (await f.admin.recover(snap.checkpoint, id("over"))).status,
        "unavailable",
      );
    });
    it("recovers receipts after lost acknowledgments without returning ambiguous provider execution authority", async () => {
      const f = fixture(),
        l = f.ledger(),
        a = direct("ack");
      const lostInit = createBudgetAdministration(
        loseAck(f.command, "initialize"),
        binding,
        () => true,
        f.directory,
      );
      assert.equal(
        (await lostInit.initialize(policy(), [])).status,
        "indeterminate",
      );
      assert.equal(
        (await f.admin.initialize(policy(), [])).status,
        "duplicate",
      );
      await f.admin.activate();
      const lose = (act) => f.ledger("preview", loseAck(f.command, act));
      assert.equal((await lose("admit").admit(a)).status, "indeterminate");
      assert.deepEqual(await l.lookup(a.id), {
        status: "found",
        state: "RESERVED",
      });
      assert.equal((await l.admit(a)).status, "duplicate");
      assert.equal(
        (await lose("claim").claim(a.id, a.fingerprint)).status,
        "indeterminate",
      );
      assert.deepEqual(await l.claim(a.id, a.fingerprint), {
        status: "duplicate",
        state: "DISPATCHED",
      });
      const found = await l.lookup(a.id);
      assert.equal(found.status, "found");
      assert.equal(
        (await lose("settle").settle(found.receipt, envelope(750))).status,
        "indeterminate",
      );
      assert.equal(
        (await l.settle(found.receipt, envelope(750))).status,
        "duplicate",
      );
      assert.deepEqual((await f.inspect()).fixed.pilot.all, [
        "1",
        "850",
        "12500",
      ]);
    });
    it("blocks repeat bootstrap after total Redis loss and requires a durable operator-side opening witness", async () => {
      const f = fixture();
      const noWitness = createBudgetAdministration(
        f.command,
        binding,
        () => true,
      );
      assert.equal(
        (await noWitness.initialize(policy(), [])).status,
        "unavailable",
      );
      await f.start();
      await f.raw(["DEL", BUDGET_KEY, BUDGET_KEY + ":bootstrap"]);
      assert.equal(
        (await f.admin.initialize(policy(), [])).status,
        "unavailable",
      );
      assert.equal(
        (await f.ledger().admit(direct("lost generation"))).status,
        "unavailable",
      );
      assert.equal(await f.snapshot(), null);
    });
    it("denies missing, damaged, expiring, wrong-type or incompatible state without recreation", async () => {
      for (const damage of [
        "missing",
        "missingWitness",
        "wrongWitness",
        "missingCalendar",
        "ttl",
        "corrupt",
        "type",
        "schema",
      ]) {
        const f = fixture();
        await f.start();
        if (damage === "missing") await f.raw(["DEL", BUDGET_KEY]);
        if (damage === "missingCalendar")
          await f.raw([
            "EVAL",
            "local j=cjson.decode(string.sub(redis.call('GET',KEYS[1]),41)); j.base[ARGV[1]]=nil; local t=cjson.encode(j); return redis.call('SET',KEYS[1],redis.sha1hex(t)..t)",
            "1",
            BUDGET_KEY,
            (await f.inspect()).day,
          ]);
        if (damage === "missingWitness")
          await f.raw(["DEL", BUDGET_KEY + ":bootstrap"]);
        if (damage === "wrongWitness")
          await f.raw(["SET", BUDGET_KEY + ":bootstrap", "different"]);
        if (damage === "ttl") await f.raw(["EXPIRE", BUDGET_KEY, 600]);
        if (damage === "corrupt")
          await f.raw(["SET", BUDGET_KEY, "0".repeat(40) + "{}"]);
        if (damage === "type") {
          await f.raw(["DEL", BUDGET_KEY]);
          await f.raw(["HSET", BUDGET_KEY, "wrong", "type"]);
        }
        if (damage === "schema")
          await f.raw([
            "EVAL",
            "local j=cjson.decode(string.sub(redis.call('GET',KEYS[1]),41)); j.schema=7; local t=cjson.encode(j); return redis.call('SET',KEYS[1],redis.sha1hex(t)..t)",
            "1",
            BUDGET_KEY,
          ]);
        const expected = damage === "type" ? "indeterminate" : "unavailable";
        assert.equal((await f.ledger().admit(direct("deny"))).status, expected);
        assert.equal((await f.admin.initialize(policy(), [])).status, expected);
      }
    });
    it("denies an actual Redis out-of-memory write without a partial reservation", async () => {
      const f = fixture();
      await f.start();
      const snapshot = await f.snapshot();
      try {
        assert.equal(await f.raw(["CONFIG", "SET", "maxmemory", "1"]), "OK");
        assert.equal(
          (await f.ledger().admit(direct("oom"))).status,
          "indeterminate",
        );
      } finally {
        assert.equal(await f.raw(["CONFIG", "SET", "maxmemory", "0"]), "OK");
      }
      assert.equal(await f.snapshot(), snapshot);
    });
    it("compares integer limits at the largest safe policy boundary and rejects malformed Lua wire arithmetic", async () => {
      const f = fixture(pilotStart),
        cfg = policy(),
        l = f.ledger(),
        a = direct("integer");
      cfg.limits.preview.day.estimatedMicroUsd = String(
        Number.MAX_SAFE_INTEGER,
      );
      cfg.limits.all.day.estimatedMicroUsd = String(Number.MAX_SAFE_INTEGER);
      await f.start(cfg, [
        {
          environment: "preview",
          period: "2026-12-31",
          amount: {
            calls: 0,
            tokens: 0,
            estimatedMicroUsd: (
              BigInt(Number.MAX_SAFE_INTEGER) - 350000n
            ).toString(),
          },
        },
      ]);
      for (const bad of ["01", "1.5", "-1", "9007199254740992"]) {
        const corruptWire = async (args) => {
          const copy = [...args],
            p = JSON.parse(copy[7]);
          p.amount[2] = bad;
          copy[7] = JSON.stringify(p);
          return f.command(copy);
        };
        const snapshot = await f.snapshot();
        assert.equal(
          (await f.ledger("preview", corruptWire).admit(a)).status,
          "unavailable",
        );
        assert.equal(await f.snapshot(), snapshot);
      }
      await reserve(l, a);
      assert.equal((await l.admit(direct("larger"))).status, "denied");
    });
    it("leaves space to settle every receipt at the maximum ledger population", async (t) => {
      const f = fixture(),
        cfg = policy(),
        l = f.ledger();
      cfg.maxReceipts = 256;
      for (const name of ["all", "preview"]) {
        const cap = {
          calls: 300,
          tokens: 5_000_000,
          estimatedMicroUsd: "100000000",
        };
        Object.assign(cfg.limits[name], {
          day: cap,
          month: cap,
          pilotMicroUsd: cap.estimatedMicroUsd,
        });
      }
      await f.start(cfg);
      for (let i = 0; i < 256; i++) {
        const a = direct("capacity " + i);
        await reserve(l, a);
        await settle(l, a);
      }
      const snap = await f.inspect();
      assert.equal(snap.states.SETTLED, 256);
      assert.deepEqual(snap.fixed.pilot.all, ["256", "217600", "3200000"]);
      assert.equal((await l.admit(direct("one too many"))).status, "denied");
      const size = await f.raw(["STRLEN", BUDGET_KEY]);
      assert.ok(size < 512 * 1024);
      t.diagnostic(
        "256 terminal receipts occupied " +
          size +
          " bytes in the Redis test ledger",
      );
    });
    it("persists only opaque identities and accounting metadata; rejects altered or cross-environment receipts", async () => {
      const f = fixture(),
        l = f.ledger(),
        secretMarker = "unit private workflow contact";
      await f.start();
      const a = direct(secretMarker);
      await reserve(l, a);
      const r = await claim(l, a);
      assert.throws(() => f.ledger("production").settle(r, envelope(750)));
      assert.throws(() =>
        l.settle(
          { ...r, reservation: { ...assessment, reservedMicroUsd: "1" } },
          envelope(750),
        ),
      );
      assert.equal(
        (
          await l.settle(
            { ...r, utcDay: "2000-01-01", utcMonth: "2000-01" },
            envelope(750),
          )
        ).status,
        "conflict",
      );
      await l.settle(r, { ...envelope(750), output_text: secretMarker });
      assert.equal((await f.snapshot()).includes(secretMarker), false);
    });
  },
);

it("never infers dispatch authority from errors, malformed Redis replies, stale nonces or malformed receipts", async () => {
  const a = direct("transport");
  for (const raw of [
    "error",
    "null",
    JSON.stringify({ status: "granted", nonce: "old" }),
    null,
  ]) {
    let calls = 0;
    const l = createBudgetLedger(
      async () => {
        calls++;
        if (raw === null) throw new Error("simulated OOM/quota");
        return raw;
      },
      binding,
      "preview",
    );
    assert.deepEqual(await l.claim(a.id, a.fingerprint), {
      status: "indeterminate",
    });
    assert.equal(calls, 1);
  }
  const l = createBudgetLedger(
    async (args) =>
      JSON.stringify({ status: "granted", nonce: args.at(-1), receipt: {} }),
    binding,
    "production",
  );
  assert.deepEqual(await l.claim(a.id, a.fingerprint), {
    status: "indeterminate",
  });
  const invalid = policy();
  invalid.limits.preview.day.tokens = Number.MAX_SAFE_INTEGER + 1;
  const adm = createBudgetAdministration(
    () => assert.fail("invalid policy reached Redis"),
    binding,
    () => true,
  );
  await assert.rejects(adm.initialize(invalid, []));
  await assert.rejects(adm.initialize(policy(), undefined));
  assert.throws(() => budgetHmac(Buffer.alloc(1), "no"));
  assert.throws(() =>
    l.admit({ ...a, reservation: { ...assessment, outputLimit: 1 } }),
  );
});

it("uses the existing server-only REST command shape and surfaces failure without transport retries", async () => {
  const env = {
    AUDIT_STATE_REDIS_REST_URL: "https://store.example.test",
    AUDIT_STATE_REDIS_REST_TOKEN: "unit-test-placeholder",
  };
  let calls = 0;
  const cmd = createBudgetRedisCommand(env, async (url, options) => {
    calls++;
    assert.equal(url.origin, env.AUDIT_STATE_REDIS_REST_URL);
    assert.equal(options.redirect, "error");
    assert.deepEqual(JSON.parse(options.body), ["example"]);
    assert.ok(options.signal);
    return { ok: true, json: async () => ({ error: "simulated quota" }) };
  });
  await assert.rejects(cmd(["example"]), /unavailable/);
  assert.equal(calls, 1);
  const ok = createBudgetRedisCommand(env, async () => ({
    ok: true,
    json: async () => ({ result: "opaque acknowledgment" }),
  }));
  assert.equal(await ok(["example"]), "opaque acknowledgment");
  const failing = createBudgetRedisCommand(env, async () => {
    throw new Error("private transport detail");
  });
  await assert.rejects(failing(["example"]), {
    message: "Budget storage unavailable",
  });
  assert.throws(() =>
    createBudgetRedisCommand({
      ...env,
      AUDIT_STATE_REDIS_REST_URL: "http://store.example.test",
    }),
  );
});
