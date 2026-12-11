const TWO_FACTOR_CALLBACK_STORAGE_KEY = "prism.two-factor.callback-path";

// Auth callback destinations are client-controlled input. Only same-app
// absolute paths are valid; full URLs and protocol-relative URLs must never
// become redirects.
export function sanitizeAuthCallbackPath(value: string | null | undefined) {
  if (!value || value.length > 500) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export function readAuthCallbackPath() {
  if (typeof window === "undefined") return "/";
  return sanitizeAuthCallbackPath(
    new URLSearchParams(window.location.search).get("callbackUrl"),
  );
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
