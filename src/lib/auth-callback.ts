import type { Route } from "next";

const TWO_FACTOR_CALLBACK_STORAGE_KEY = "prism.two-factor.callback-path";

// Auth callback destinations are client-controlled input. Only same-app
// absolute paths are valid; full URLs and protocol-relative URLs must never
// become redirects.
export function sanitizeAuthCallbackPath(value: string | null | undefined) {
  if (!value || value.length > 500) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    // Backslashes are path delimiters in WHATWG URLs: `/\host` resolves like
    // a protocol-relative URL even though it does not start with `//`.
    // Resolve against a fixed same-app origin instead of relying on string
    // shape alone, then return the normalized local URL reference rather than
    // raw control characters or other caller-supplied URL syntax.
    const url = new URL(value, "https://prism.local");
    if (url.origin !== "https://prism.local") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function readAuthCallbackPath() {
  if (typeof window === "undefined") return "/";
  return sanitizeAuthCallbackPath(
    new URLSearchParams(window.location.search).get("callbackUrl"),
  );
}

// Auth routes should not accumulate noise in the common no-callback case.
// Only an explicit non-root destination needs to round-trip through links.
export function authPathWithCallback(
  path: "/sign-in" | "/sign-up",
  callbackPath: string,
): Route {
  // typedRoutes narrowing: callbackPath is already restricted to same-app
  // absolute paths, and the query string is encoded before interpolation.
  return (
    callbackPath === "/"
      ? path
      : `${path}?callbackUrl=${encodeURIComponent(callbackPath)}`
  ) as Route;
}

// Better Auth navigates directly to the two-factor page and does not carry
// the original callback through the challenge. sessionStorage is enough:
// the challenge is same-tab, short-lived, and deliberately not persistent.
export function storeTwoFactorCallbackPath(path: string) {
  try {
    sessionStorage.setItem(TWO_FACTOR_CALLBACK_STORAGE_KEY, path);
  } catch {
    // Storage can be unavailable in hardened/private browser contexts. The
    // challenge still works; completion simply falls back to the app root.
  }
}

export function consumeTwoFactorCallbackPath() {
  try {
    const path = sanitizeAuthCallbackPath(
      sessionStorage.getItem(TWO_FACTOR_CALLBACK_STORAGE_KEY),
    );
    sessionStorage.removeItem(TWO_FACTOR_CALLBACK_STORAGE_KEY);
    return path;
  } catch {
    return "/";
  }
}
