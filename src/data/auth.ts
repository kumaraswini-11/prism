import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/lib/auth";

// React cache() gives per-request memoization for free — layout, page, and
// any server action in the same request share one session lookup instead of
// hitting the database repeatedly. Never pass the session down through
// client-component props; re-read it here.
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

// For pages AND actions: redirect() throws, which propagates correctly out
// of server actions too. Every entry point independently verifies — layout
// protection alone is not security.
export async function requireSession() {
  const session = await getSession();
  if (!session) {
    redirect("/sign-in");
  }
  return session;
}

// Inverse gate for credential-entry routes. Keep it per-route rather than in
// the auth layout: invitation acceptance, password reset, and the pre-session
// two-factor challenge have intentionally different authentication states.
export async function redirectIfAuthenticated() {
  const session = await getSession();
  if (session) {
    redirect("/");
  }
}
