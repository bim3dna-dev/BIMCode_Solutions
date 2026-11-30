import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { blogPosts } from "../data/content.js";
import { publicPagePath, createPageviewFilter } from "./pageviews.js";

const origin = "https://site.example";
const pageview = (path) => ({ type: "pageview", url: origin + path });
const browser = (referrer = "") => ({
  document: { referrer },
  location: { origin },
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
  const filter = createPageviewFilter(browser("https://search.example/"));
  const event = {
    ...pageview(
      "/AUDIT/?email=sample%40example.test&session=private&utm_source=campaign#answer",
    ),
    payload: { company: "Example", answer: "sample text" },
  };
  assert.deepEqual(filter(event), pageview("/audit"));
  assert.deepEqual(filter(pageview("/?inquiry=tool#contact")), pageview("/"));
});

test("direct visits, referring origins and same-origin links retain the landing view", () => {
  for (const referrer of [
    "",
    "https://www.linkedin.com/",
    "https://t.co/",
    "https://x.com/",
    "https://www.xing.com/",
    "https://www.google.ba/",
    "https://www.google.com/",
    "https://vercel.com",
    "https://another.example/",
    origin + "/solutions?from=private",
  ]) {
    assert.deepEqual(
      createPageviewFilter(browser(referrer))(pageview("/")),
      pageview("/"),
    );
  }
});

test("a detailed external referrer withholds only the landing view", () => {
  for (const referrer of [
    "https://www.linkedin.com/in/sample",
    "https://x.com/example/status/123",
    "https://www.xing.com/profile/sample",
    "https://www.google.com/search?q=sample",
    "https://site.example.other.example/?private=sample",
    "https://other.example/?next=" + origin,
    "https://other.example/private",
    "https://other.example/#sample",
    "https://user:sample@other.example/",
    "file:///private",
    "invalid",
  ]) {
    const filter = createPageviewFilter(browser(referrer));
    assert.equal(filter({ ...pageview("/"), type: "event" }), null);
    assert.equal(filter(pageview("/")), null);
    assert.deepEqual(
      filter(pageview("/solutions?token=sample#private")),
      pageview("/solutions"),
    );
    assert.deepEqual(filter(pageview("/audit")), pageview("/audit"));
  }
});

test("saved attribution and unavailable storage suppress the pageview", () => {
  const identified = browser();
  identified.localStorage.__va_attribution = "sample";
  const filter = createPageviewFilter(identified);
  assert.equal(filter(pageview("/")), null);
  assert.equal(filter(pageview("/solutions")), null);

  const restricted = browser();
  Object.defineProperty(restricted, "localStorage", {
    get() {
      throw new Error("Storage unavailable");
    },
  });
  assert.equal(createPageviewFilter(restricted)(pageview("/")), null);
});

test("custom events, unpublished paths and invalid page URLs are dropped", () => {
  for (const event of [
    { ...pageview("/"), type: "event", payload: { name: "example" } },
    pageview("/blog/private-id"),
    { type: "pageview", url: "https://foreign.example/solutions" },
    { type: "pageview", url: "file:///audit" },
    { type: "pageview", url: "invalid" },
  ]) {
    assert.equal(createPageviewFilter(browser())(event), null);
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
