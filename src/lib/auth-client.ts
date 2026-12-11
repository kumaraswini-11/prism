"use client";

import {
  organizationClient,
  twoFactorClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import {
  readAuthCallbackPath,
  storeTwoFactorCallbackPath,
} from "@/lib/auth-callback";
import { ac, roles } from "@/lib/permissions";

// No baseURL — the client defaults to the current origin, correct for the
// single-deployment shape of this app. Teams must be enabled here as well
// as on the server plugin — the client API surface depends on it. The
// access controller must match the server's exactly, or client-side
// permission checks disagree with the checks that actually enforce.
export const authClient = createAuthClient({
  plugins: [
    organizationClient({ teams: { enabled: true }, ac, roles }),
    twoFactorClient({
      twoFactorPage: "/two-factor",
      onTwoFactorRedirect: () => {
        storeTwoFactorCallbackPath(readAuthCallbackPath());
        window.location.href = "/two-factor";
      },
    }),
  ],
});

export const { signIn, signUp, signOut, useSession, organization, twoFactor } =
  authClient;
