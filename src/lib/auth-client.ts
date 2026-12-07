"use client";

import { createAuthClient } from "better-auth/react";

// No baseURL — the client defaults to the current origin, correct for the
// single-deployment shape of this app.
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
