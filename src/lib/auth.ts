import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";

import { db } from "@/db";
import { env } from "@/env";
import {
  sendOrganizationInvitationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email";
import { site } from "@/lib/site";

export const auth = betterAuth({
  appName: site.name,
  database: drizzleAdapter(db, { provider: "pg" }),

  emailAndPassword: {
    enabled: true,
    // Mirrored by the client-side zod schemas in features/auth/schemas.ts —
    // the two are the same policy enforced at both boundaries.
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Fire-and-forget per the official guidance — the response must not
      // wait on the email provider, both for latency and timing resistance.
      void sendPasswordResetEmail({ to: user.email, url });
    },
  },

  emailVerification: {
    // Sent on sign-up so the infrastructure and templates are real, but
    // verification is not required to sign in — deliberate product decision
    // for this milestone, enforced by leaving requireEmailVerification off.
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({ to: user.email, url });
    },
  },

  socialProviders: {
    // Provider only exists in config when its credentials do — an
    // unconfigured provider is never half-real.
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
  },

  session: {
    // Database-backed sessions (real revocation) plus a short-lived signed
    // cookie cache — the documented hybrid: at most one database read per
    // session per 5 minutes, without giving up the ability to revoke.
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
      strategy: "compact",
    },
  },

  rateLimit: {
    enabled: true,
  },

  trustedOrigins: [env.BETTER_AUTH_URL],

  advanced: {
    // Retain the promise so the fire-and-forget email above isn't dropped
    // by the runtime; proper serverless waitUntil handling is a deployment
    // hardening item.
    backgroundTasks: {
      handler: (promise) => {
        promise.catch((error) => {
          console.error("[auth] background task failed", error);
        });
      },
    },
  },

  // nextCookies must be the last plugin — it makes cookie-setting work
  // inside server actions and route handlers.
  plugins: [
    organization({
      // Workspaces are organizations internally (blueprint Decision 2).
      // Teams are first-class from day one — enabling them on the server
      // here must be mirrored on organizationClient or the client API
      // surface silently lacks team methods.
      teams: { enabled: true },
      async sendInvitationEmail(data) {
        // Fire-and-forget like the other transactional email — invitation
        // latency must not hold the inviter's response hostage.
        const url = `${env.BETTER_AUTH_URL}/accept-invitation/${data.id}`;
        void sendOrganizationInvitationEmail({
          to: data.email,
          url,
          workspaceName: data.organization.name,
          inviterName: data.inviter.user.name,
        });
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
