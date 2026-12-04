import assert from "node:assert/strict";
import { before, after, describe, it } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import {
  startDisposableRedis,
  redisAvailable,
} from "../../tests/helpers/disposable-redis.js";
import { validInput, validResult } from "./fixtures.js";
import { toModelWorkflow, buildAuditRequest } from "./provider.js";
import { BUDGET_KEY, createBudgetAdministration } from "./budget-ledger.js";
import {
  createAuditGateway,
  qualificationDecision,
  qualificationStore,
} from "./gateway.js";
import { createAuditHandler } from "./handler.js";
import { createInterviewStore } from "./interview-store.js";
import { qualifyStore } from "../../scripts/qualify-budget-store.js";

const origin = "https://audit.example.test",
  model = "gpt-6-astra";
const env = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  AUDIT_ANALYSIS_ENABLED: "true",
  AUDIT_INTERVIEW_ENABLED: "true",
  AUDIT_ALLOWED_ORIGIN: origin,
  OPENAI_API_KEY: "unit-test-placeholder",
  AUDIT_STATE_REDIS_REST_URL: "https://redis.example.test",
  AUDIT_STATE_REDIS_REST_TOKEN: "unit-test-placeholder",
  AUDIT_BUDGET_MODE: "enforce",
  AUDIT_BUDGET_GENERATION: "gateway-test",
  AUDIT_BUDGET_PILOT_ID: "gateway-test",
  AUDIT_BUDGET_POLICY_VERSION: "test-1",
  AUDIT_BUDGET_HMAC_KEY: Buffer.alloc(32, 11).toString("base64"),
};
const binding = {
  generation: env.AUDIT_BUDGET_GENERATION,
  pilotId: env.AUDIT_BUDGET_PILOT_ID,
  policyVersion: env.AUDIT_BUDGET_POLICY_VERSION,
  priceCardVersion: "gpt-6-astra-default-2026-12-01",
};
const policy = () => {
  const amount = {
    calls: 90,
    tokens: 1_000_000,
    estimatedMicroUsd: "30000000",
  };
  const scope = {
    day: amount,
    month: amount,
    pilotMicroUsd: "30000000",
    maxActiveFinals: 8,
  };
  return structuredClone({
    limits: {
      all: scope,
      preview: structuredClone(scope),
      production: structuredClone(scope),
    },
    maxReceipts: 100,
    retentionDays: 45,
  });
};
const ready = { status: "ready_for_assessment", question: null };
const ask = (i) => ({
  status: "needs_clarification",
  question: {
    topic: ["approval", "deployment", "worksharing", "volume"][i],
    text: "Which synthetic requirement applies to case " + i + "?",
    reason: "It affects the inspection scope.",
  },
});
function rawReply(result) {
  return {
    object: "response",
    status: "completed",
    model,
    service_tier: "default",
    prompt_cache_options: { mode: "implicit", ttl: "30m" },
    prompt_cache_retention: "24h",
    output: [
      {
        type: "message",
        role: "assistant",
        status: "completed",
        content: [
          {
            type: "output_text",
            text: JSON.stringify(result),
            annotations: [],
          },
        ],
      },
    ],
    usage: {
      input_tokens: 500,
      output_tokens: 100,
      total_tokens: 600,
      input_tokens_details: {
        cached_tokens: 0,
        cache_write_tokens: 0,
        cache_write_tokens_details: { ttl_30m_tokens: 0, ttl_12h_tokens: 0 },
      },
      output_tokens_details: { reasoning_tokens: 20 },
    },
  };
}
const counted = (n = 500) => ({
  object: "response.input_tokens",
  input_tokens: n,
});
let server, root;
async function fixture({ config = policy(), start = true, clock = null } = {}) {
  const raw = server.connection(),
    directory = mkdtempSync(join(root, "pool-"));
  let time = clock;
  const now = () => time ?? Date.now();
  const setTime = async (n) => {
    time = n;
    await raw(["SET", "test:clock", String(Math.floor(n / 1000))]);
  };
  if (clock !== null) await setTime(clock);
  const command = (args) => {
    if (time === null || args[0] !== "EVAL") return raw(args);
    const copy = [...args];
    copy[1] = copy[1].replace(
      "redis.call('TIME')[1]",
      "redis.call('GET','test:clock')",
    );
    return raw(copy);
  };
  const admin = createBudgetAdministration(
    command,
    binding,
    () => true,
    directory,
  );
  if (start) {
    assert.equal((await admin.initialize(config, [])).status, "initialized");
    assert.equal((await admin.activate()).status, "activated");
  }
  const events = [],
    actions = [],
    logs = [];
  const behavior = {
    count: () => counted(),
    generate: (body) =>
      rawReply(body.max_output_tokens === 600 ? ready : validResult()),
    ledger: async (args) => command(args),
    session: (args) => raw(args),
  };
  const fetcher = async (url, opts) => {
    const path = new URL(url).pathname;
    assert.equal(new URL(url).origin, "https://api.openai.com");
    assert.equal(opts.method, "POST");
    assert.equal(opts.redirect, "error");
    const body = JSON.parse(opts.body);
    const op =
      path === "/v1/responses/input_tokens"
        ? "count"
        : path === "/v1/responses"
          ? "generate"
          : assert.fail("unexpected SDK endpoint");
    events.push({ op, body });
    const reply = await behavior[op](body, opts);
    return reply instanceof Response ? reply : Response.json(reply);
  };
  const gatewayOptions = {
    now,
    fetcher,
    command: (args) => {
      actions.push(args[5]);
      return behavior.ledger(args);
    },
  };
  function post(body, operation = "interview", patch = {}) {
    const h = createAuditHandler({
      env: { ...env, ...patch },
      operation,
      now,
      log: (entry) => logs.push(entry),
      gatewayFactory: (config, opts) =>
        createAuditGateway(config, { ...gatewayOptions, ...opts }),
      storeFactory: (config) =>
        createInterviewStore(config, async (_url, opts) =>
          Response.json({
            result: await behavior.session(JSON.parse(opts.body)),
          }),
        ),
    });
    return h(
      new Request(origin + "/api/audit/" + operation, {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
          "x-vercel-forwarded-for": "192.0.2.1",
        },
        body: JSON.stringify(body),
      }),
    );
  }
  const begin = (requestId = randomUUID()) =>
    post({ action: "start", requestId, input: validInput() });
  const answer = (state, skipped = false) =>
    post({
      action: "answer",
      interviewId: state.interviewId,
      questionId: state.question.id,
      skipped,
      answer: skipped ? "" : "The BIM lead reviews results.",
    });
  const final = (id) => post({ interviewId: id }, "analyze");
  const direct = (input = validInput()) =>
    post(input, "analyze", { AUDIT_INTERVIEW_ENABLED: "false" });
  const inspect = async () => {
    const r = await admin.inspect();
    assert.equal(r.status, "inspected");
    return r.data;
  };
  return {
    raw,
    command,
    admin,
    inspect,
    behavior,
    events,
    actions,
    logs,
    begin,
    answer,
    final,
    direct,
    post,
    setTime,
    now,
    fetcher,
    gatewayOptions,
  };
}
async function ok(response) {
  const r = await response;
  assert.equal(r.status, 200);
  return r.json();
}
async function denied(response, expected = 503) {
  const r = await response;
  assert.equal(r.status, expected);
  const text = await r.text();
  assert.doesNotMatch(
    text,
    /microUsd|ledger|Redis|unit-test-placeholder|private-sentinel|pilotId|fingerprint/i,
  );
  return text;
}

function clearCustomHeaders(t) {
  const saved = process.env.OPENAI_CUSTOM_HEADERS;
  delete process.env.OPENAI_CUSTOM_HEADERS;
  t.after(() => {
    if (saved === undefined) delete process.env.OPENAI_CUSTOM_HEADERS;
    else process.env.OPENAI_CUSTOM_HEADERS = saved;
  });
}

it("rejects malformed qualification credentials and ambient SDK headers before consuming the attempt", async (t) => {
  clearCustomHeaders(t);
  const run = randomUUID();
  const key = "sk-proj-test-only";
  let transportCalls = 0;
  const unexpectedCall = async () => {
    transportCalls++;
    throw new Error("unexpected store or provider call");
  };
  const attempt = (apiKey) =>
    qualificationDecision(
      {
        AUDIT_QUALIFICATION_CONFIRM: run,
        AUDIT_QUALIFICATION_UNTIL: new Date(Date.now() + 600_000).toISOString(),
        AUDIT_QUALIFICATION_OPENAI_KEY: apiKey,
        AUDIT_QUALIFICATION_PROJECT_ID: "proj_fixture",
        AUDIT_QUALIFICATION_HMAC_KEY: env.AUDIT_BUDGET_HMAC_KEY,
      },
      run,
      toModelWorkflow(validInput()),
      { command: unexpectedCall, fetcher: unexpectedCall },
    );
  for (const malformed of [
    undefined,
    "",
    " " + key,
    key + "\n",
    "sk-proj-test only",
    '"' + key + '"',
    "'" + key + "'",
    "`" + key + "`",
    "Bearer " + key,
    "OPENAI_API_KEY=" + key,
    "key_tracking",
    "sk-…1234",
    "sk-proj-...1234",
    "sk-proj-****1234",
    "System.Security.SecureString",
  ]) {
    await assert.rejects(attempt(malformed));
  }
  process.env.OPENAI_CUSTOM_HEADERS = "Authorization: Bearer synthetic-override";
  await assert.rejects(attempt(key));
  assert.equal(transportCalls, 0);
});

describe(
  "gateway, session CAS and real Redis ledger with intercepted SDK HTTP",
  { skip: !redisAvailable && "requires disposable Redis" },
  () => {
    before(async () => {
      server = await startDisposableRedis();
      root = mkdtempSync(join(tmpdir(), "gateway-owner-"));
    });
    after(async () => {
      await server?.stop();
      if (root) rmSync(root, { recursive: true, force: true });
    });
    it("runs four decisions and one final, preserves Skip, then serves the cached result with no budget or SDK call", async () => {
      const f = await fixture();
      let i = 0;
      f.behavior.generate = (body) =>
        rawReply(body.max_output_tokens === 600 ? ask(i++) : validResult());
      let state = await ok(f.begin());
      for (let turn = 0; turn < 4; turn++)
        state = await ok(f.answer(state, turn === 0));
      assert.equal(state.status, "ready_for_assessment");
      assert.deepEqual(await ok(f.final(state.interviewId)), {
        result: validResult(),
      });
      const before = f.actions.length;
      assert.deepEqual(await ok(f.final(state.interviewId)), {
        result: validResult(),
      });
      assert.equal(f.actions.length, before);
      assert.equal(f.events.length, 10);
      assert.equal(f.actions.filter((x) => x === "prepareFinal").length, 1);
      for (let n = 0; n < 10; n += 2) {
        const [count, generate] = f.events.slice(n, n + 2);
        assert.equal(count.op, "count");
        assert.equal(generate.op, "generate");
        const {
          service_tier,
          prompt_cache_options,
          max_output_tokens,
          store,
          ...input
        } = generate.body;
        assert.equal(service_tier, "default");
        assert.deepEqual(prompt_cache_options, {
          mode: "implicit",
          ttl: "30m",
        });
        assert.deepEqual(input, count.body);
        assert.equal(store, false);
        assert.equal(max_output_tokens, n === 8 ? 4000 : 600);
        assert.ok(!JSON.stringify(input).includes(validInput().contact.email));
      }
      const history = JSON.parse(
        f.events.at(-1).body.input[0].content,
      ).diagnosticAnswers;
      assert.equal(history.length, 4);
      assert.equal(history[0].skipped, true);
      assert.equal(history[0].answer, "");
      const s = await f.inspect();
      assert.deepEqual(s.fixed.pilot.all, ["5", "3000", "50000"]);
      assert.equal(s.states.SETTLED, 5);
      assert.deepEqual(s.floating.all, ["0", "0", "0"]);
      assert.ok(!JSON.stringify(f.logs).includes(state.interviewId));
    });
    it("runs a zero-question workflow and keeps the cached assessment available with local admissions paused", async () => {
      const f = await fixture();
      const s = await ok(f.begin());
      assert.equal(s.questionNumber, 0);
      assert.equal(s.status, "ready_for_assessment");
      assert.equal((await f.inspect()).states.HELD, 1);
      await ok(f.final(s.interviewId));
      const cached = await ok(
        f.post({ interviewId: s.interviewId }, "analyze", {
          AUDIT_BUDGET_MODE: "pause",
          AUDIT_BUDGET_HMAC_KEY: "",
        }),
      );
      assert.deepEqual(cached.result, validResult());
      assert.equal(f.events.length, 4);
    });
    it("only exhausted additional decision capacity uses the existing final hold", async () => {
      const cfg = policy();
      cfg.limits.preview.day.calls = 2;
      const f = await fixture({ config: cfg });
      f.behavior.generate = (b) =>
        rawReply(b.max_output_tokens === 600 ? ask(0) : validResult());
      const first = await ok(f.begin()),
        state = await ok(f.answer(first, true));
      assert.equal(state.status, "ready_for_assessment");
      assert.equal(f.events.filter((x) => x.op === "generate").length, 1);
      assert.equal((await f.inspect()).states.HELD, 1);
      await ok(f.final(state.interviewId));
      assert.equal(
        JSON.parse(f.events.at(-1).body.input[0].content).diagnosticAnswers[0]
          .skipped,
        true,
      );
      assert.deepEqual((await f.inspect()).fixed.pilot.all, [
        "2",
        "1200",
        "20000",
      ]);
    });
    it("rejects corrupted state and exhausted receipt storage without converting either into final readiness", async () => {
      for (const problem of ["corruption", "slots"]) {
        const cfg = policy();
        if (problem === "slots") cfg.maxReceipts = 2;
        const f = await fixture({ config: cfg });
        f.behavior.generate = () => rawReply(ask(0));
        const s = await ok(f.begin());
        if (problem === "corruption")
          await f.raw(["SET", BUDGET_KEY, "invalid"]);
        await denied(f.answer(s));
        await denied(f.final(s.interviewId), 409);
        assert.equal(f.events.filter((x) => x.op === "generate").length, 1);
      }
    });
    it("coalesces legacy requests across UTC midnight for a rolling day, never returning another caller's assessment", async () => {
      const clock = Date.parse("2027-01-31T23:59:55Z"),
        f = await fixture({ clock });
      await ok(f.direct());
      await f.setTime(clock + 10000);
      await denied(f.direct());
      const input = validInput();
      input.contact.email = "other@example.test";
      await ok(f.direct(input));
      await f.setTime(clock + 86400000);
      await ok(f.direct());
      assert.equal(f.events.filter((x) => x.op === "generate").length, 3);
      assert.equal((await f.inspect()).states.SETTLED, 3);
    });
    it("serializes competing sessions for the final available slot and concurrent final attempts for one session", async () => {
      const cfg = policy();
      cfg.limits.all.maxActiveFinals = 1;
      const f = await fixture({ config: cfg });
      const starts = await Promise.all([f.begin(), f.begin()]);
      assert.deepEqual(starts.map((x) => x.status).sort(), [200, 503]);
      const { interviewId } = await starts.find((x) => x.status === 200).json();
      let entered, release;
      const waiting = new Promise((r) => (entered = r)),
        unlock = new Promise((r) => (release = r));
      f.behavior.generate = async () => {
        entered();
        await unlock;
        return rawReply(validResult());
      };
      const final = f.final(interviewId);
      await waiting;
      await denied(f.final(interviewId), 409);
      release();
      await ok(final);
      assert.equal(f.events.filter((x) => x.op === "generate").length, 2);
    });
    it("carries the final across month-end and admits a replacement after abandoned sessions expire", async () => {
      const clock = Date.parse("2027-01-31T23:59:55Z"),
        cfg = policy();
      cfg.limits.preview.maxActiveFinals = 1;
      const f = await fixture({ clock, config: cfg }),
        s = await ok(f.begin());
      await f.setTime(clock + 10000);
      await ok(f.final(s.interviewId));
      let data = await f.inspect();
      assert.equal(data.fixed["2027-01"].all[0], "1");
      assert.equal(data.fixed["2027-02"].all[0], "1");
      const abandoned = await ok(f.begin());
      const replacement = randomUUID();
      await denied(f.begin(replacement));
      await f.setTime(clock + 1811000);
      await denied(f.final(abandoned.interviewId), 410);
      // The old denied start has itself expired. Restart uses a fresh logical session.
      await ok(f.begin());
      data = await f.inspect();
      assert.equal(data.states.RELEASED, 1);
      assert.equal(data.activeFinals.all, 1);
    });
    it("checks site, execution context and private binding before a paid request, and an inactive ledger before counting", async () => {
      const f = await fixture({ start: false });
      await denied(f.direct());
      assert.equal(f.events.length, 0);
      await f.admin.initialize(policy(), []);
      await denied(f.direct());
      assert.equal(f.events.length, 0);
      await f.admin.activate();
      for (const patch of [
        { VERCEL: "0" },
        { VERCEL_ENV: "development" },
        { VERCEL_ENV: "other" },
        { VERCEL_ENV: undefined },
        { AUDIT_BUDGET_MODE: "pause" },
        { AUDIT_BUDGET_MODE: undefined },
        { AUDIT_BUDGET_GENERATION: "wrong" },
        { AUDIT_BUDGET_PILOT_ID: "" },
        { AUDIT_BUDGET_POLICY_VERSION: "wrong" },
        { AUDIT_BUDGET_HMAC_KEY: "short" },
        { OPENAI_MODEL: "unqualified" },
        { OPENAI_BASE_URL: "https://other.example/v1" },
      ])
        await denied(
          f.post(validInput(), "analyze", {
            AUDIT_INTERVIEW_ENABLED: "false",
            ...patch,
          }),
        );
      assert.equal(f.events.length, 0);
      assert.equal((await f.inspect()).count, 0);
    });
    it("count failures and input overflow restore the pending turn for a deliberate retry with zero reservations", async () => {
      const f = await fixture(),
        id = randomUUID();
      f.behavior.count = () => counted(8001);
      await denied(f.begin(id));
      assert.equal((await f.inspect()).count, 0);
      assert.equal(f.events.length, 1);
      f.behavior.count = () =>
        Response.json(
          { error: { message: "private-sentinel" } },
          { status: 500 },
        );
      await denied(f.begin(id));
      assert.equal(f.events.length, 2);
      f.behavior.count = () => counted();
      f.behavior.generate = () => rawReply(ask(0));
      const s = await ok(f.begin(id));
      f.behavior.count = () => ({});
      await denied(f.answer(s));
      f.behavior.count = () => counted();
      f.behavior.generate = () => rawReply(ready);
      await ok(f.answer(s));
      f.behavior.count = () => counted(12001);
      await denied(f.final(id));
      f.behavior.count = () => counted();
      f.behavior.generate = () => rawReply(validResult());
      await ok(f.final(id));
      assert.equal(f.events.filter((x) => x.op === "generate").length, 3);
    });
    it("rejects a valid-looking dispatch receipt carrying a different counted quote", async () => {
      const f = await fixture();
      f.behavior.ledger = async (args) => {
        const raw = await f.command(args);
        if (args[5] !== "claim") return raw;
        const reply = JSON.parse(raw);
        const quote = JSON.parse(reply.receipt.reservation);
        reply.receipt.reservation = JSON.stringify({
          ...quote,
          countedInputTokens: quote.countedInputTokens + 1,
        });
        return JSON.stringify(reply);
      };
      await denied(f.direct());
      assert.equal(f.events.filter((e) => e.op === "generate").length, 0);
      assert.equal((await f.inspect()).states.DISPATCHED, 1);
    });
    it("lost reservation, dispatch and settlement acknowledgments never authorize a replay", async () => {
      for (const action of ["admit", "claim", "settle"]) {
        const f = await fixture(),
          id = randomUUID();
        let lost = false;
        f.behavior.ledger = async (args) => {
          const result = await f.command(args);
          if (!lost && args[5] === action) {
            lost = true;
            throw Error("timeout");
          }
          return result;
        };
        await denied(f.begin(id));
        await denied(f.begin(id), 409);
        assert.equal(
          f.events.filter((x) => x.op === "generate").length,
          action === "settle" ? 1 : 0,
        );
        const data = await f.inspect();
        assert.equal(
          data.states[
            { admit: "RESERVED", claim: "DISPATCHED", settle: "SETTLED" }[
              action
            ]
          ],
          1,
        );
      }
    });
    it("transport failure, bad usage, tier or retention and overrun retain exposure and fence later traffic", async () => {
      for (const issue of [
        "provider-timeout",
        "usage",
        "malformed",
        "tier",
        "tier-overrun",
        "ttl",
        "echo",
        "unknown-ttl",
        "overrun",
        "settlement",
      ]) {
        const f = await fixture();
        f.behavior.generate = () => {
          if (issue === "provider-timeout")
            throw new DOMException("private-sentinel", "TimeoutError");
          const r = rawReply(validResult());
          if (issue === "usage") delete r.usage;
          if (issue === "malformed") r.usage.total_tokens = -1;
          if (issue === "tier") r.service_tier = "fast";
          if (issue === "tier-overrun") {
            r.service_tier = "fast";
            r.usage.output_tokens = 5000;
            r.usage.total_tokens = 5500;
          }
          if (issue === "ttl")
            r.usage.input_tokens_details = {
              cached_tokens: 0,
              cache_write_tokens: 500,
              cache_write_tokens_details: {
                ttl_30m_tokens: 0,
                ttl_12h_tokens: 500,
              },
            };
          if (issue === "echo") r.prompt_cache_options.ttl = "12h";
          if (issue === "unknown-ttl")
            r.usage.input_tokens_details.cache_write_tokens_details.ttl_1d_tokens = 1;
          if (issue === "overrun") {
            r.usage.output_tokens = 5000;
            r.usage.total_tokens = 5500;
          }
          return r;
        };
        if (issue === "settlement")
          f.behavior.ledger = (args) =>
            args[5] === "settle"
              ? Promise.reject(Error("store unavailable"))
              : f.command(args);
        const resp = await f.direct();
        assert.ok([502, 503, 504].includes(resp.status));
        assert.ok(!(await resp.text()).includes("private-sentinel"));
        const data = await f.inspect();
        assert.equal(data.paused, true);
        assert.equal(data.incident, true);
        if (issue === "overrun")
          assert.deepEqual(data.fixed.pilot.all, ["1", "5500", "255000"]);
        else if (issue === "tier-overrun")
          assert.deepEqual(data.fixed.pilot.all, ["1", "17000", "400000"]);
        else if (issue === "ttl")
          assert.deepEqual(data.fixed.pilot.all, ["1", "600", "17500"]);
        else if (["echo", "unknown-ttl"].includes(issue))
          assert.deepEqual(data.fixed.pilot.all, ["1", "16000", "500000"]);
        else assert.deepEqual(data.fixed.pilot.all, ["1", "16000", "350000"]);
        await denied(f.direct());
        assert.equal(f.events.filter((x) => x.op === "generate").length, 1);
      }
    });
    it("bounds a pending SDK fetch and suppresses SDK retries on timeouts, 429 and 5xx", async () => {
      for (const [mode, expected] of [
        ["deadline", 504],
        ["429", 429],
        ["500", 502],
      ]) {
        const f = await fixture({ clock: Date.now() }),
          start = f.now();
        f.behavior.ledger = async (args) => {
          const value = await f.command(args);
          if (args[5] === "claim") await f.setTime(start + 42_950);
          return value;
        };
        f.behavior.generate = (_body, options) =>
          mode === "deadline"
            ? new Promise((_, reject) => {
                const abort = () =>
                  reject(new DOMException("private-sentinel", "AbortError"));
                if (options.signal.aborted) abort();
                else
                  options.signal.addEventListener("abort", abort, {
                    once: true,
                  });
              })
            : Response.json(
                { error: { message: "private-sentinel" } },
                { status: Number(mode) },
              );
        await denied(f.direct(), expected);
        assert.equal(f.events.filter((e) => e.op === "generate").length, 1);
        assert.equal((await f.inspect()).states.UNCERTAIN, 1);
      }
    });
    it("settles provider refusals, incomplete replies and invalid structured JSON before surfacing the controlled error", async () => {
      for (const [issue, status] of [
        ["refusal", 422],
        ["incomplete", 502],
        ["json", 502],
      ]) {
        const f = await fixture();
        f.behavior.generate = () => {
          const r = rawReply(validResult());
          if (issue === "refusal")
            r.output[0].content = [
              { type: "refusal", refusal: "private-sentinel" },
            ];
          if (issue === "incomplete") r.status = "incomplete";
          if (issue === "json")
            r.output[0].content[0].text = "private-sentinel";
          return r;
        };
        await denied(f.direct(), status);
        assert.deepEqual((await f.inspect()).fixed.pilot.all, [
          "1",
          "600",
          "10000",
        ]);
        await denied(f.direct());
        assert.equal(f.events.filter((x) => x.op === "generate").length, 1);
      }
    });
    it("session result write loss after a settled dispatch leaves a fence and never generates a second result", async () => {
      const f = await fixture(),
        s = await ok(f.begin());
      f.behavior.session = (args) =>
        args[0] === "EVAL" && args[5]?.includes('"phase":"complete"')
          ? Promise.reject(Error("lost cache write"))
          : f.raw(args);
      await denied(f.final(s.interviewId), 502);
      await denied(f.final(s.interviewId), 409);
      assert.equal((await f.inspect()).states.SETTLED, 2);
      assert.equal(f.events.filter((x) => x.op === "generate").length, 2);
    });
    it("keeps a possibly dispatched call charged when the process disappears before reconciliation", async () => {
      const f = await fixture();
      // A terminated worker leaves exactly these persistent writes: no settle, no uncertainty fence, no final session CAS.
      f.behavior.ledger = (args) =>
        ["settle", "uncertain"].includes(args[5])
          ? Promise.reject(Error("worker no longer available"))
          : f.command(args);
      f.behavior.session = (args) =>
        args[0] === "EVAL" && args[5]?.includes('"phase":"failed"')
          ? Promise.reject(Error("worker gone"))
          : f.raw(args);
      const id = randomUUID();
      await denied(f.begin(id));
      await denied(f.begin(id), 409);
      const s = await f.inspect();
      assert.equal(s.states.DISPATCHED, 1);
      assert.equal(s.states.HELD, 1);
      assert.deepEqual(s.fixed.pilot.all, ["1", "8600", "130000"]);
      assert.equal(f.events.filter((x) => x.op === "generate").length, 1);
    });
    it("checks the remaining deadline before admission, claim and SDK send", async () => {
      for (const op of ["count", "admit", "claim"]) {
        const f = await fixture({ clock: Date.now() });
        const clock = f.now();
        if (op === "count")
          f.behavior.count = async () => {
            await f.setTime(clock + 52000);
            return counted();
          };
        else
          f.behavior.ledger = async (args) => {
            const result = await f.command(args);
            if (args[5] === op) await f.setTime(clock + 52000);
            return result;
          };
        await denied(f.direct());
        assert.equal(f.events.filter((x) => x.op === "generate").length, 0);
        const s = await f.inspect();
        if (op === "claim") assert.equal(s.states.UNCERTAIN, 1);
      }
    });
    it("the dedicated qualification mode permits a single synthetic decision and cannot reach either website namespace", async (t) => {
      clearCustomHeaders(t);
      const f = await fixture(),
        run = randomUUID(),
        keys = [];
      const transport = (args) => {
        keys.push(args[0] === "EVAL" ? args.slice(3, 5) : [args[1]]);
        return f.command(args);
      };
      const scoped = qualificationStore(run, transport);
      assert.throws(() =>
        scoped.command([
          "EVAL",
          "return 1",
          "2",
          BUDGET_KEY,
          BUDGET_KEY + ":bootstrap",
          "inspect",
          "{}",
          "{}",
          run,
        ]),
      );
      const a = createBudgetAdministration(
        scoped.command,
        scoped.binding,
        () => true,
        mkdtempSync(join(root, "qual-")),
      );
      const cfg = policy();
      cfg.limits.development = structuredClone(cfg.limits.preview);
      await a.initialize(cfg, []);
      await a.activate();
      const privateEnv = {
        AUDIT_QUALIFICATION_CONFIRM: run,
        AUDIT_QUALIFICATION_UNTIL: new Date(Date.now() + 600000).toISOString(),
        AUDIT_QUALIFICATION_OPENAI_KEY: "sk-proj-test-only",
        AUDIT_QUALIFICATION_PROJECT_ID: "test-project",
        AUDIT_QUALIFICATION_HMAC_KEY: env.AUDIT_BUDGET_HMAC_KEY,
      };
      const records = [],
        opts = {
          command: transport,
          fetcher: (url, init) => {
            const headers = new Headers(init.headers);
            assert.ok(
              headers.get("authorization") ===
                "Bearer " + privateEnv.AUDIT_QUALIFICATION_OPENAI_KEY,
              "the SDK must use the dedicated credential exactly once",
            );
            assert.ok(
              headers.get("openai-project") ===
                privateEnv.AUDIT_QUALIFICATION_PROJECT_ID,
            );
            assert.equal(headers.has("openai-organization"), false);
            return f.fetcher(url, init);
          },
          evidence: (m) => records.push(m),
        },
        wf = toModelWorkflow(validInput());
      await assert.rejects(qualificationDecision(env, run, wf, opts));
      await assert.rejects(
        qualificationDecision(
          { ...privateEnv, AUDIT_QUALIFICATION_OPENAI_KEY: undefined },
          run,
          wf,
          opts,
        ),
      );
      await assert.rejects(
        qualificationDecision(
          { ...privateEnv, AUDIT_QUALIFICATION_UNTIL: "2000-01-01T00:00:00Z" },
          run,
          wf,
          opts,
        ),
      );
      assert.equal(f.events.length, 0);
      const r = await qualificationDecision(privateEnv, run, wf, opts);
      assert.deepEqual(r.result, ready);
      await assert.rejects(qualificationDecision(privateEnv, run, wf, opts));
      assert.equal(f.events.length, 2);
      assert.equal(records[0].defaultTier, true);
      assert.equal(records[0].confirmedWritePolicy30m, true);
      assert.equal(records[0].countedInput, records[0].inputTokens);
      assert.ok(
        keys
          .flat()
          .every((k) =>
            k.startsWith("bimcode:audit:qualification:{" + run + "}:v1:"),
          ),
      );
      assert.equal((await f.inspect()).count, 0);
    });
    it("rehearses every isolated operator command on loopback Redis and never touches the website pool", async () => {
      const f = await fixture();
      for (const stage of ["race", "lost-ack", "prepare-provider"]) {
        const run = randomUUID(),
          logs = [],
          commands = [];
        const e = {
          AUDIT_QUALIFICATION_CONFIRM: run,
          AUDIT_QUALIFICATION_UNTIL: new Date(
            Date.now() + 600000,
          ).toISOString(),
          AUDIT_QUALIFICATION_OWNER_DIR: root,
        };
        const options = {
          transport: (args) => {
            commands.push(args);
            return f.raw(args);
          },
          emit: (r) => logs.push(r),
        };
        await qualifyStore(e, stage, run, options);
        const key = "bimcode:audit:qualification:{" + run + "}:v1:ledger";
        if (stage !== "prepare-provider") {
          const [result, metrics] = logs;
          const loss = stage === "lost-ack";
          assert.deepEqual(
            result.discarded,
            loss
              ? { admit: 1, claim: 1, settle: 1 }
              : { admit: 0, claim: 0, settle: 0 },
          );
          assert.equal(result.acknowledgedGrants, loss ? 0 : 1);
          assert.equal(result.repeatInspection, loss);
          assert.deepEqual(
            result.outstandingBeforeSettlement,
            loss ? ["1", "16000", "350000"] : undefined,
          );
          assert.deepEqual(result.fixedPilot, ["1", "500", "5000"]);
          assert.equal(result.ledgerOperations, loss ? 23 : 16);
          assert.equal(metrics.restCommands, commands.length);
          assert.equal(metrics.restCommands, result.ledgerOperations + 1);
          assert.ok(commands.slice(0, -1).every((c) => c[0] === "EVAL"));
          assert.deepEqual(commands.at(-1), ["GET", key]);
          assert.equal(result.ledgerBytes, await f.raw(["STRLEN", key]));
          assert.equal(
            result.witnessBytes,
            await f.raw(["STRLEN", key + ":bootstrap"]),
          );
        }
        await qualifyStore(e, "inspect", run, options);
        if (stage === "prepare-provider") {
          await qualifyStore(e, "pause", run, options);
          await qualifyStore(e, "reap", run, options);
        }
        for (const command of commands) {
          if (command[0] === "GET") assert.deepEqual(command, ["GET", key]);
          else {
            assert.equal(command[0], "EVAL");
            assert.deepEqual(command.slice(2, 5), [
              "2",
              key,
              key + ":bootstrap",
            ]);
          }
        }
        assert.ok(
          logs.filter((r) => r.stage).every((r) => r.restCommands <= 24),
        );
        await assert.rejects(qualifyStore(e, stage, run, options));
      }
      assert.equal((await f.inspect()).count, 0);
      assert.equal(f.events.length, 0);
    });
  },
);
