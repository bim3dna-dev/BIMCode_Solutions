import { blogPosts } from "../data/content.js";

const publicPaths = new Set([
  "/",
  "/solutions",
  "/audit",
  "/case-study",
  "/blog",
  ...blogPosts.map((post) => post.link),
]);

export function publicPagePath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  // The router ignores case for static sections. Article slugs use an exact lookup.
  const canonical = path.replace(/^\/[^/]+/, (section) =>
    section.toLowerCase(),
  );
  return publicPaths.has(canonical) ? canonical : null;
}

export function sanitizePageview(event, browser = window) {
  if (event.type !== "pageview") return null;
  try {
    // The collector adds stored identity and group traits after beforeSend.
    if (Object.hasOwn(browser.localStorage, "__va_attribution")) return null;
    // The collector can attach the inbound referrer separately from the page URL.
    const referrer = browser.document.referrer;
    if (referrer && referrer !== new URL(referrer).origin + "/") return null;
    const url = new URL(event.url);
    const path = publicPagePath(url.pathname);
    if (!path || !["https:", "http:"].includes(url.protocol)) return null;
    return { type: "pageview", url: url.origin + path };
  } catch {
    return null;
  }
}
