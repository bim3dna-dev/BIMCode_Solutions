import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { build } from "vite";
import { validInput, validResult } from "../server/audit/fixtures.js";
import { translate } from "../src/i18n/locale.js";

const preview = process.env.HANDOFF_PREVIEW_URL;
const origin = new URL(preview || "https://bimcode.test").origin;
if (
  preview &&
  (!origin.startsWith("https://") ||
    !origin.endsWith(".vercel.app") ||
    origin !== preview.replace(/\/$/, ""))
) {
  throw new Error(
    "Use the HTTPS origin of the selected Vercel Preview deployment.",
  );
}
const contactEndpoint = "https://formspree.test/f/consultation";
const cta = "Request a Consultation About This Assessment";
const question = "Which views need the synthetic QA review?";
const answer = "Only SyntheticReviewViews are approved.";
const formSelector = 'form[aria-labelledby="consultation-title"]';
const input = validInput();
let browser, previewContext, configured, unconfigured;
const contextOptions = {
  serviceWorkers: "block",
  reducedMotion: "reduce",
  viewport: { width: 1366, height: 900 },
};

async function buildFixture(endpoint) {
  const bundle = await build({
    envDir: false,
    logLevel: "error",
    define: {
      "import.meta.env.VITE_CONTACT_FORM_ENDPOINT": JSON.stringify(endpoint),
    },
    build: { write: false, reportCompressedSize: false },
  });
  return new Map(
    bundle.output.map((item) => [
      "/" + item.fileName,
      item.code ?? item.source,
    ]),
  );
}

before(async () => {
  browser = await chromium.launch({
    channel: process.env.HANDOFF_BROWSER_CHANNEL || undefined,
    headless: !preview,
  });
  if (!preview) {
    configured = await buildFixture(contactEndpoint);
    unconfigured = await buildFixture("");
    return;
  }
  // For protected Preview deployments the operator can sign in in this window.
  // No audit interaction or form delivery is needed to obtain Preview access.
  previewContext = await browser.newContext(contextOptions);
  await previewContext.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname.startsWith("/api/audit/") ||
      (url.origin === origin && url.pathname.startsWith("/_vercel/insights/")) ||
      (url.origin === origin &&
        !["GET", "HEAD"].includes(route.request().method()) &&
        !url.pathname.startsWith("/_vercel/"))
    )
      return route.abort();
    if (
      url.hostname === "formspree.io" ||
      url.hostname.endsWith(".formspree.io")
    )
      return route.abort();
    return route.continue();
  });
  const page = await previewContext.newPage();
  await page.goto(origin + "/audit", { waitUntil: "domcontentloaded" });
  await page.locator("#audit-name").waitFor({ timeout: 180000 });
  await page.close();
  await previewContext.unrouteAll({ behavior: "wait" });
});
after(async () => {
  await browser?.close();
});

async function scenario(
  t,
  {
    clarification = true,
    malformed = false,
    missingEndpoint = false,
    reply,
  } = {},
) {
  const context = previewContext || (await browser.newContext(contextOptions));
  const page = await context.newPage();
  t.after(async () => {
    if (preview) {
      await page.close();
      await context.unrouteAll({ behavior: "wait" });
    } else await context.close();
  });
  await page.addInitScript(() => {
    window.handoffWrites = [];
    for (const [target, names] of [
      [Storage.prototype, ["setItem"]],
      [history, ["pushState", "replaceState"]],
      [console, ["debug", "info", "log", "warn", "error"]],
    ]) {
      for (const name of names) {
        const original = target[name];
        target[name] = function (...args) {
          try {
            window.handoffWrites.push(JSON.stringify(args));
          } catch {
            /* Nonserializable browser messages. */
          }
          return original.apply(this, args);
        };
      }
    }
  });
  const interviewId = randomUUID(),
    questionId = randomUUID();
  const audit = [],
    contact = [],
    unexpected = [],
    urls = [],
    consoleMessages = [],
    pageErrors = [];
  const assets = missingEndpoint ? unconfigured : configured;
  const cors = {
    "access-control-allow-origin": origin,
    "access-control-allow-headers": "Content-Type, Accept",
    "access-control-allow-methods": "POST, OPTIONS",
  };
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    urls.push(url.href);
    if (
      request.method() === "GET" &&
      url.origin === origin &&
      url.pathname === "/_vercel/insights/script.js"
    ) {
      // Leave the installed SDK's real command queue intact for inspection without publishing test visits.
      return route.fulfill({ contentType: "application/javascript", body: "" });
    }
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    if (request.method() === "POST") {
      let body;
      try {
        body = request.postDataJSON();
      } catch {
        /* An unexpected request is rejected below. */
      }
      if (url.origin === origin && url.pathname === "/api/audit/interview") {
        audit.push({ path: url.pathname, body });
        const ask = clarification && body.action === "start";
        return route.fulfill({
          json: {
            interviewId,
            question: ask ? { id: questionId, text: question } : null,
            questionNumber: clarification ? 1 : 0,
            status: ask ? "needs_clarification" : "ready_for_assessment",
          },
        });
      }
      if (url.origin === origin && url.pathname === "/api/audit/analyze") {
        audit.push({ path: url.pathname, body });
        return route.fulfill({
          json: { result: malformed ? {} : validResult() },
        });
      }
      if (
        (!preview
          ? url.href === contactEndpoint
          : url.origin === "https://formspree.io" &&
            /^\/f\/[^/]+$/.test(url.pathname)) &&
        body?.workflowToAutomate
      ) {
        if (body.workflowToAutomate.startsWith("AI Audit consultation (v1)")) {
          assert.equal(await request.headerValue("referer"), null);
          assert.equal(await request.headerValue("accept"), "application/json");
        }
        contact.push(body);
        const response = reply
          ? await reply(contact.length)
          : { json: { ok: true } };
        return route.fulfill({ headers: cors, ...response });
      }
      unexpected.push(url.pathname);
      return route.abort();
    }
    if (
      request.method() !== "GET" ||
      url.origin !== origin ||
      url.pathname.startsWith("/_vercel/") ||
      url.pathname.startsWith("/api/")
    )
      return route.abort();
    if (preview) return route.continue();
    const pathname =
      request.resourceType() === "document" ? "/index.html" : url.pathname;
    const source = assets.get(pathname);
    if (source === undefined) return route.fulfill({ status: 404, body: "" });
    const types = {
      html: "text/html",
      js: "text/javascript",
      css: "text/css",
      png: "image/png",
      svg: "image/svg+xml",
      webp: "image/webp",
    };
    return route.fulfill({
      contentType:
        types[pathname.split(".").pop()] || "application/octet-stream",
      body: Buffer.from(source),
    });
  });
  page.setDefaultTimeout(7500);
  page.on("console", (message) => consoleMessages.push(message.text()));
  page.on("pageerror", (error) => pageErrors.push(error.message));
  t.after(() => {
    assert.deepEqual(unexpected, []);
    assert.deepEqual(pageErrors, []);
  });
  return {
    page,
    audit,
    contact,
    urls,
    consoleMessages,
    interviewId,
    questionId,
  };
}

async function runAudit(
  flow,
  { clarification = true, malformed = false } = {},
) {
  const { page } = flow,
    { contact, workflow } = input;
  await page.goto(origin + "/audit");
  await page.locator("header select:visible").selectOption("en");
  assert.equal(await page.getByRole("button", { name: cta }).count(), 0);
  for (const [field, value] of Object.entries({
    ...contact,
    title: workflow.title,
    description: workflow.description,
    duration: "1",
    painPoint: workflow.painPoint,
    desiredOutcome: workflow.desiredOutcome,
  })) {
    await page.locator("#audit-" + field).fill(value);
  }
  await page.locator("#audit-discipline").selectOption(workflow.discipline);
  await page.locator("#audit-frequencyType").selectOption("weekly");
  await page.getByRole("button", { name: "Review My Workflow" }).click();
  assert.deepEqual(flow.audit, []);
  await page
    .getByRole("button", { name: "Analyze Workflow", exact: true })
    .click();
  if (clarification) {
    await page.locator("#diagnostic-answer").fill(answer);
    assert.equal(await page.getByRole("button", { name: cta }).count(), 0);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  await (
    malformed
      ? page.getByRole("alert")
      : page.getByRole("button", { name: cta })
  ).waitFor();
  assert.equal(flow.audit.length, clarification ? 3 : 2);
  assert.deepEqual(flow.audit.at(-1), {
    path: "/api/audit/analyze",
    body: { interviewId: flow.interviewId },
  });
  assert.deepEqual(flow.contact, []);
}

test("review, explicit authorization, one in-flight request and deliberate retry preserve only the reviewed data", async (t) => {
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const flow = await scenario(t, {
    reply: async (attempt) => {
      if (attempt > 1) return { json: { ok: true } };
      await pending;
      return { status: 422, json: { error: "Synthetic server detail" } };
    },
  });
  const { page, contact } = flow;
  await runAudit(flow);
  await page.getByRole("button", { name: cta }).click();
  const form = page.locator(formSelector),
    consent = form.locator("#consultation-consent");
  const send = form.getByRole("button", { name: "Send consultation request" });
  const field = (key) => form.locator("#consultation-" + key);
  for (const [key, value] of Object.entries({
    fullName: input.contact.name,
    email: input.contact.email,
    company: input.contact.company,
    role: input.contact.role,
    summary: input.workflow.title + "\n\n" + input.workflow.description,
    currentProblem: input.workflow.painPoint,
    desiredOutcome: input.workflow.desiredOutcome,
    additionalMessage: "",
  })) {
    assert.equal(await field(key).inputValue(), value);
  }
  const options = form.locator('input[id^="include-"]');
  assert.equal(await options.count(), 5);
  assert.equal(await form.locator("input:checked").count(), 0);
  assert.ok(await send.isDisabled());
  await form.evaluate((f) => f.requestSubmit());
  assert.deepEqual(contact, []);
  await field("email").fill("invalid");
  await consent.check();
  await send.click();
  await form
    .getByRole("alert")
    .getByText("Enter a valid work email address.")
    .waitFor();
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "consultation-email",
  );
  assert.deepEqual(contact, []);
  await field("email").fill(input.contact.email);
  assert.ok(!(await consent.isChecked()));
  await field("fullName").fill("Revised Example");
  await field("summary").fill("Reviewed synthetic workflow");
  await field("company").fill("");
  await field("currentProblem").fill("");
  await form.locator("#include-interviewContext").check();
  assert.equal(
    await field("interviewContext").inputValue(),
    question + "\n" + answer,
  );
  await field("interviewContext").fill("ApprovedContextOnly");
  await form.locator("#include-risksAndUnknowns").check();
  await form.locator("#include-risksAndUnknowns").uncheck();
  await field("additionalMessage").fill("SyntheticCustomerMessage");
  await consent.check();
  await form.evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await form.getByRole("button", { name: "Sending..." }).waitFor();
  try {
    assert.ok(
      await form.getByRole("button", { name: "Cancel request" }).isDisabled(),
    );
    assert.ok(
      await page
        .getByRole("button", { name: "Restart interview" })
        .isDisabled(),
    );
    assert.ok(
      await page.getByRole("button", { name: "Edit workflow" }).isDisabled(),
    );
  } finally {
    release();
  }
  await form
    .getByRole("alert")
    .getByText(/Delivery could not be confirmed/)
    .waitFor();
  assert.equal(contact.length, 1);
  assert.ok(!(await consent.isChecked()));
  assert.equal(
    await field("additionalMessage").inputValue(),
    "SyntheticCustomerMessage",
  );
  assert.equal(
    await field("interviewContext").inputValue(),
    "ApprovedContextOnly",
  );
  assert.equal(await page.getByText("Synthetic server detail").count(), 0);
  await consent.check();
  await send.click();
  await page
    .getByText("Your consultation request was sent to BIMCode Solutions.")
    .waitFor();
  assert.equal(await form.count(), 0);
  assert.equal(await page.getByRole("button", { name: cta }).count(), 0);
  assert.equal(contact.length, 2);
  const { timestamp: firstTime, ...first } = contact[0],
    { timestamp: retryTime, ...retry } = contact[1];
  assert.ok(firstTime && retryTime);
  assert.deepEqual(first, retry);
  assert.equal(retry.fullName, "Revised Example");
  assert.equal(retry.company, "");
  assert.ok(retry.workflowToAutomate.includes("Reviewed synthetic workflow"));
  assert.ok(retry.workflowToAutomate.includes("ApprovedContextOnly"));
  for (const omitted of [
    question,
    answer,
    validResult().risks[0].risk,
    input.workflow.painPoint,
    input.workflow.description,
    flow.interviewId,
    flow.questionId,
  ]) {
    assert.ok(!JSON.stringify(retry).includes(omitted));
  }
  assert.equal(flow.audit.length, 3);
  assert.equal(page.url(), origin + "/audit");
  const browserData = await page.evaluate(() => {
    const queue = window.vaq;
    const filter = queue.find(([command]) => command === "beforeSend")[1];
    return {
      history: history.state,
      local: { ...localStorage },
      session: { ...sessionStorage },
      writes: window.handoffWrites,
      analytics: queue.filter(([command]) => command !== "beforeSend"),
      filteredView: filter({ type: "pageview", url: location.href }),
    };
  });
  const surfaces = JSON.stringify([
    browserData,
    flow.urls.map((url) => decodeURI(url)),
    flow.consoleMessages,
  ]);
  for (const privateText of [
    ...Object.values(input.contact),
    input.workflow.description,
    answer,
    validResult().summary,
    "Revised Example",
    "ApprovedContextOnly",
    "SyntheticCustomerMessage",
    flow.interviewId,
    flow.questionId,
  ])
    assert.ok(!surfaces.includes(privateText));
  assert.deepEqual(browserData.analytics, [
    ["pageview", { route: "/audit", path: "/audit" }],
  ]);
  assert.deepEqual(browserData.filteredView, {
    type: "pageview",
    url: origin + "/audit",
  });
  assert.equal(
    flow.urls.filter((url) => url === origin + "/_vercel/insights/script.js")
      .length,
    1,
  );
});

test("review follows the current language and theme, fits mobile and desktop, and discards canceled drafts", async (t) => {
  const flow = await scenario(t, { clarification: false });
  const { page } = flow;
  await runAudit(flow, { clarification: false });
  for (const [width, locale] of [
    [360, "en"],
    [360, "nl"],
    [1366, "de"],
    [1366, "bs"],
  ]) {
    await page.setViewportSize({ width, height: 850 });
    await page.locator("header select:visible").selectOption(locale);
    await page.getByRole("button", { name: translate(locale, cta) }).click();
    const form = page.locator(formSelector);
    await form
      .getByRole("heading", {
        name: translate(locale, "Review your consultation request"),
      })
      .waitFor();
    assert.equal(await form.locator("#include-interviewContext").count(), 0);
    await form
      .getByRole("button", {
        name: translate(locale, "Send consultation request"),
      })
      .waitFor();
    const dark = () =>
      page.locator("html").evaluate((el) => el.classList.contains("dark"));
    const beforeToggle = await dark();
    await page
      .getByRole("button", { name: translate(locale, "Toggle dark mode") })
      .click();
    assert.notEqual(await dark(), beforeToggle);
    await form.locator("#include-recommendations").check();
    await form
      .locator("#consultation-recommendations")
      .fill("TemporaryReviewEdit");
    assert.ok(
      await form.evaluate((f) =>
        [...f.querySelectorAll("input, button, textarea")].every((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.width > 0;
        }),
      ),
    );
    await form
      .getByRole("button", { name: translate(locale, "Cancel request") })
      .click();
    await page.getByRole("button", { name: translate(locale, cta) }).waitFor();
    assert.equal(
      await page.locator("#consultation-recommendations").count(),
      0,
    );
  }
  await page.getByRole("button", { name: translate("bs", cta) }).click();
  const message = page.locator("#consultation-additionalMessage");
  assert.equal(await message.inputValue(), "");
  await message.fill("EphemeralReviewEdit");
  await page.locator("#consultation-consent").check();
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );
  await page.getByRole("button", { name: translate("bs", cta) }).click();
  assert.equal(await message.inputValue(), "");
  assert.ok(!(await page.locator("#consultation-consent").isChecked()));
  await page.reload();
  await page.locator("#audit-name").waitFor();
  assert.equal(await page.locator(formSelector).count(), 0);
  assert.deepEqual(flow.contact, []);
});

test("an HTML response or reported error cannot confirm delivery and a deliberate 204 retry can", async (t) => {
  const replies = [
    { contentType: "text/html", body: "<html>Generic response</html>" },
    { json: { ok: false, errors: [{ message: "Synthetic server detail" }] } },
    { status: 204 },
  ];
  const flow = await scenario(t, {
    clarification: false,
    reply: (attempt) => replies[attempt - 1],
  });
  await runAudit(flow, { clarification: false });
  const { page } = flow;
  await page.getByRole("button", { name: cta }).click();
  const form = page.locator(formSelector);
  for (let attempt = 1; attempt <= replies.length; attempt++) {
    await form.locator("#consultation-consent").check();
    await form.locator("[type=submit]").click();
    if (attempt < replies.length) {
      await form
        .getByRole("alert")
        .getByText(/Delivery could not be confirmed/)
        .waitFor();
      assert.ok(!(await form.locator("#consultation-consent").isChecked()));
    } else {
      await page
        .getByText("Your consultation request was sent to BIMCode Solutions.")
        .waitFor();
    }
    assert.equal(flow.contact.length, attempt);
  }
});

test("malformed assessments keep the manual path available and never offer the handoff", async (t) => {
  const flow = await scenario(t, { clarification: false, malformed: true });
  await runAudit(flow, { clarification: false, malformed: true });
  assert.equal(await flow.page.getByRole("button", { name: cta }).count(), 0);
  assert.equal(
    await flow.page.locator('a[href="/?inquiry=audit#contact"]').count(),
    1,
  );
});

test("the manual contact form submits its original JSON contract independently of an assessment", async (t) => {
  const flow = await scenario(t);
  const { page } = flow;
  await page.goto(origin + "/?inquiry=tool#contact");
  await page.locator("header select:visible").selectOption("en");
  await page.locator("#fullName").fill(input.contact.name);
  await page.locator("#email").fill(input.contact.email);
  await page.locator("#message").fill("Manually entered synthetic workflow");
  await page.locator("#contact button[type=submit]").click();
  await page.getByText(/Thanks. Your request was sent successfully/).waitFor();
  assert.equal(flow.contact.length, 1);
  assert.equal(flow.contact[0].intent, "tool");
  assert.equal(
    flow.contact[0].workflowToAutomate,
    "Manually entered synthetic workflow",
  );
  assert.deepEqual(flow.audit, []);
});

test(
  "missing contact configuration offers an empty manual email link and never sends the assessment",
  { skip: Boolean(preview) },
  async (t) => {
    const flow = await scenario(t, {
      clarification: false,
      missingEndpoint: true,
    });
    await runAudit(flow, { clarification: false });
    const { page } = flow;
    await page.getByRole("button", { name: cta }).click();
    const form = page.locator(formSelector);
    assert.equal(
      await form.getByRole("link").getAttribute("href"),
      "mailto:emin@bimcodesolutions.com",
    );
    assert.ok(await form.locator("#consultation-consent").isDisabled());
    assert.ok(await form.locator("[type=submit]").isDisabled());
    await form.evaluate((f) => f.requestSubmit());
    assert.deepEqual(flow.contact, []);
    assert.equal(page.url(), origin + "/audit");
  },
);
