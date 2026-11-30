import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { blogPosts } from "../data/content.js";
import { publicPagePath, sanitizePageview } from "./pageviews.js";

const origin = "https://site.example";
const pageview = (path) => ({ type: "pageview", url: origin + path });
const browser = (referrer = "") => ({
  document: { referrer },
  localStorage: {},
});

test("only published routes and article slugs have a measurement path", () => {
  for (const path of [
    "/",
    "/solutions",
    "/audit",
    "/case-study",
    "/blog",
    ...blogPosts.map((post) => post.link),
  ]) {
    assert.equal(publicPagePath(path), path);
  }
  assert.equal(publicPagePath("/SOLUTIONS/"), "/solutions");
  assert.equal(publicPagePath("/BLOG/" + blogPosts[0].slug), blogPosts[0].link);
  for (const path of [
    "/products",
    "/blog/unpublished",
    "/api/audit/analyze",
    "/audit/session/example",
    "/someone%40example.test",
  ]) {
    assert.equal(publicPagePath(path), null);
  }
});

test("pageviews retain only the published origin and path", () => {
  const event = {
    ...pageview(
      "/AUDIT/?email=sample%40example.test&session=private&utm_source=campaign#answer",
    ),
    payload: { company: "Example", answer: "sample text" },
  };
  assert.deepEqual(
    sanitizePageview(event, browser("https://search.example/")),
    pageview("/audit"),
  );
  assert.deepEqual(
    sanitizePageview(pageview("/?inquiry=tool#contact"), browser()),
    pageview("/"),
  );
});

test("pageviews with a detailed inbound referrer are withheld", () => {
  for (const referrer of [
    "https://other.example/?private=sample",
    "https://other.example/private",
    "https://other.example/#sample",
    "invalid",
  ]) {
    assert.equal(sanitizePageview(pageview("/"), browser(referrer)), null);
  }
});

test("saved attribution and unavailable storage suppress the pageview", () => {
  const identified = browser();
  identified.localStorage.__va_attribution = "sample";
  assert.equal(sanitizePageview(pageview("/"), identified), null);

  const restricted = browser();
  Object.defineProperty(restricted, "localStorage", {
    get() {
      throw new Error("Storage unavailable");
    },
  });
  assert.equal(sanitizePageview(pageview("/"), restricted), null);
});

test("custom events, unpublished paths and invalid page URLs are dropped", () => {
  for (const event of [
    { ...pageview("/"), type: "event", payload: { name: "example" } },
    pageview("/blog/private-id"),
    { type: "pageview", url: "file:///audit" },
    { type: "pageview", url: "invalid" },
  ]) {
    assert.equal(sanitizePageview(event, browser()), null);
  }
});

test("the SPA rewrite leaves the analytics script and ingestion endpoint to Vercel", () => {
  const { rewrites } = JSON.parse(
    readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"),
  );
  const fallback = new RegExp("^" + rewrites[0].source + "$");
  for (const path of [
    "/_vercel/insights",
    "/_vercel/insights/script.js",
    "/_vercel/insights/view",
  ]) {
    assert.equal(fallback.test(path), false);
  }
  assert.equal(fallback.test("/_vercel/insights-other"), true);
});
