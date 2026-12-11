import "server-only";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { cache } from "react";

import { auth } from "@/lib/auth";

// Sessions are auth-plugin-owned state, but reads still enter through the
// server-only data layer so account surfaces never become endpoint clients.
// Better Auth intentionally requires a recently authenticated session before
// disclosing every active session. That staleness is a product state, not an
// unexpected failure: the page renders a re-authentication control instead
// of crashing the whole account surface.
export const getAccountAuthMethods = cache(async () => {
  const accounts = await auth.api.listUserAccounts({
    headers: await headers(),
  });
  return {
    hasCredentialAccount: accounts.some(
      (account) => account.providerId === "credential",
    ),
    hasGoogleAccount: accounts.some(
      (account) => account.providerId === "google",
    ),
  };
});

export const getAccountSessions = cache(async () => {
  try {
    return {
      status: "ready" as const,
      sessions: await auth.api.listSessions({ headers: await headers() }),
    };
  } catch (error) {
    if (
      isAPIError(error) &&
      (error.body as { code?: string } | undefined)?.code ===
        "SESSION_NOT_FRESH"
    ) {
      return { status: "reauthentication-required" as const };
    }
    throw error;
  }
});
