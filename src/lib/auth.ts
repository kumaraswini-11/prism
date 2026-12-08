import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";

import { writeAuditEvent } from "@/data/audit";
import { db } from "@/db";
import { env } from "@/env";
import {
  sendOrganizationInvitationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email";
import { site } from "@/lib/site";

// Audit is observability, never a gate: a failure to write an event must
// not fail the user-facing operation that produced it. The plugin awaits
// these hooks, so an unguarded throw here surfaces as a broken invite or
// removal even though the operation itself already succeeded.
async function writeAuditEventSafely(
  event: Parameters<typeof writeAuditEvent>[0],
) {
  try {
    await writeAuditEvent(event);
  } catch (error) {
    console.error("[audit] failed to write event", event.action, error);
  }
}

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
      organizationHooks: {
        // Default teams need no manual creation here: the plugin itself
        // auto-creates one (named after the organization) atomically with
        // org creation and adds the creator as a member — verified
        // empirically against production data (team and org share a
        // creation second; the creator's team_member row follows one
        // second later). Duplicating that in this hook produced exactly
        // the double-team anomaly it was meant to prevent.
        afterCreateOrganization: async ({ organization: org, user }) => {
          await writeAuditEventSafely({
            organizationId: org.id,
            actorId: user.id,
            action: "workspace.created",
            entityType: "organization",
            entityId: org.id,
            metadata: { name: org.name, slug: org.slug },
          });
        },
        afterCreateInvitation: async ({ invitation, inviter }) => {
          await writeAuditEventSafely({
            organizationId: invitation.organizationId,
            // inviter IS the session user object here — unlike
            // sendInvitationEmail, where inviter is the member record with
            // a nested user. Verified against the installed plugin's
            // dist; the shapes genuinely differ between the two hooks.
            actorId: inviter.id,
            action: "member.invited",
            entityType: "invitation",
            entityId: invitation.id,
            metadata: { email: invitation.email, role: invitation.role },
          });
        },
        afterAcceptInvitation: async ({ invitation, user }) => {
          await writeAuditEventSafely({
            organizationId: invitation.organizationId,
            actorId: user.id,
            action: "member.joined",
            entityType: "invitation",
            entityId: invitation.id,
            metadata: { email: invitation.email },
          });
        },
        afterRemoveMember: async ({ member, user }) => {
          await writeAuditEventSafely({
            organizationId: member.organizationId,
            // The payload's user is the member being removed — the plugin
            // does not pass the actor who initiated the removal. Correct
            // for self-removal (leave), approximate for admin removals.
            actorId: user.id,
            action: "member.removed",
            entityType: "member",
            entityId: member.id,
          });
        },
      },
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
