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

function safeLandingReferrer(referrer, siteOrigin) {
  // The collector omits same-site referrers. An external referrer can be sent verbatim.
  if (!referrer || referrer.startsWith(siteOrigin + "/")) return true;
  const source = new URL(referrer);
  return (
    ["https:", "http:"].includes(source.protocol) &&
    (referrer === source.origin || referrer === source.origin + "/")
  );
}

export function createPageviewFilter(browser = window) {
  let firstPageview = true;
  return (event) => {
    if (event.type !== "pageview") return null;
    // Only the first router pageview attempt can carry document.referrer.
    const landing = firstPageview;
    firstPageview = false;
    try {
      // The collector adds stored identity and group traits after beforeSend.
      if (Object.hasOwn(browser.localStorage, "__va_attribution")) return null;
      const url = new URL(event.url);
      if (
        url.origin !== browser.location.origin ||
        !["https:", "http:"].includes(url.protocol)
      )
        return null;
      if (
        landing &&
        !safeLandingReferrer(browser.document.referrer, url.origin)
      )
        return null;
      const path = publicPagePath(url.pathname);
      return path ? { type: "pageview", url: url.origin + path } : null;
    } catch {
      return null;
    }
  };
}
