import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { twoFactor } from "better-auth/plugins/two-factor";
import { after } from "next/server";

import { db } from "@/db";
import { bootstrapTeamGraph, seedWorkspaceLabels } from "@/db/seed";
import { env } from "@/env";
import { RESERVED_SLUGS } from "@/features/workspace/schemas";
import {
  sendOrganizationInvitationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email";
import { ac, roles } from "@/lib/permissions";
import { site } from "@/lib/site";

const WORKSPACE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assertValidWorkspaceSlug(slug: string | undefined) {
  if (slug === undefined) return;
  if (
    slug.length < 2 ||
    slug.length > 40 ||
    !WORKSPACE_SLUG_PATTERN.test(slug)
  ) {
    throw new APIError("BAD_REQUEST", {
      message: "Slug must be 2–40 lowercase letters, numbers, or hyphens only.",
    });
  }
  if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
    throw new APIError("BAD_REQUEST", {
      message: "This slug is reserved.",
    });
  }
}

// The data layer is server-only-poisoned, and the auth CLI evaluates this
// config's module graph when generating the schema — a static import of
// data/* makes `auth:generate` fail. Dynamic imports inside the hooks defer
// evaluation to hook-execution time, which the CLI never reaches. Runtime
// cost is zero: the module is cached after the first hook fires.
type AuditEvent = Parameters<
  typeof import("@/data/audit")["writeAuditEvent"]
>[0];

// Audit is observability, never a gate: a failure to write an event must
// not fail the user-facing operation that produced it. The plugin awaits
// these hooks, so an unguarded throw here surfaces as a broken invite or
// removal even though the operation itself already succeeded.
async function writeAuditEventSafely(event: AuditEvent) {
  try {
    const { writeAuditEvent } = await import("@/data/audit");
    await writeAuditEvent(event);
  } catch (error) {
    console.error("[audit] failed to write event", event.action, error);
  }
}

export const auth = betterAuth({
  appName: site.name,
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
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
    // Persistent storage is mandatory on Vercel serverless — in-memory maps
    // reset on cold starts and do not share state across instances.
    storage: "database",
  },

  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.context.returned instanceof APIError) return;
      const sessionUserId = ctx.context.session?.user.id;
      const returned = ctx.context.returned;
      const returnedUserId =
        returned && typeof returned === "object" && "user" in returned
          ? (returned.user as { id?: string } | undefined)?.id
          : undefined;
      const userId = sessionUserId ?? returnedUserId;
      if (!userId) return;

      const action = (() => {
        if (ctx.path === "/two-factor/enable") {
          return "account.mfa_enrollment_started";
        }
        if (ctx.path === "/two-factor/disable") return "account.mfa_disabled";
        if (ctx.path === "/two-factor/generate-backup-codes") {
          return "account.mfa_backup_codes_regenerated";
        }
        if (ctx.path === "/two-factor/verify-totp") {
          return sessionUserId
            ? "account.mfa_enabled"
            : "account.mfa_sign_in_verified";
        }
        if (ctx.path === "/two-factor/verify-backup-code") {
          return "account.mfa_backup_code_used";
        }
        return null;
      })();
      if (!action) return;

      await writeAuditEventSafely({
        actorId: userId,
        action,
        entityType: "user",
        entityId: userId,
      });
    }),
  },

  trustedOrigins: [env.BETTER_AUTH_URL],

  advanced: {
    // Use Next.js `after()` so Vercel keeps the invocation alive until
    // fire-and-forget emails finish instead of freezing post-response.
    // Note: `after()` is best-effort; a durable retry queue is planned for
    // pre-launch hardening.
    backgroundTasks: {
      handler: (promise) => {
        const task = promise.catch((error) => {
          console.error("[auth] background task failed", error);
        });
        try {
          after(() => task);
        } catch {
          // Outside a Next.js request context (e.g., CLI probes), fall back
          // to attaching the catch handler above.
        }
      },
    },
  },

  // nextCookies must be the last plugin — it makes cookie-setting work
  // inside server actions and route handlers.
  plugins: [
    twoFactor({
      issuer: site.name,
      backupCodeOptions: {
        amount: 10,
        length: 10,
        storeBackupCodes: "encrypted",
      },
    }),
    organization({
      // Workspaces are organizations internally (blueprint Decision 2).
      // Teams are first-class from day one — enabling them on the server
      // here must be mirrored on organizationClient or the client API
      // surface silently lacks team methods.
      teams: { enabled: true },
      // Prevent unverified accounts from claiming workspaces before proving
      // ownership of their email address.
      allowUserToCreateOrganization: async (user) =>
        Boolean(user.emailVerified),
      // One access controller for plugin and domain permissions alike —
      // the defaults are merged inside lib/permissions, never replaced.
      ac,
      roles,
      organizationHooks: {
        // Server-side enforcement of slug format and reserved route names so
        // direct calls to /api/auth/organization/* cannot shadow static routes.
        beforeCreateOrganization: async ({ organization: org }) => {
          assertValidWorkspaceSlug(org.slug);
          return { data: org };
        },
        beforeUpdateOrganization: async ({ organization: org }) => {
          assertValidWorkspaceSlug(org.slug);
          return { data: org };
        },
        // Block pre-registration hijacking of pending workspace invitations.
        beforeAcceptInvitation: async ({ user }) => {
          if (!user.emailVerified) {
            throw new APIError("FORBIDDEN", {
              message:
                "Please verify your email address before accepting a workspace invitation.",
            });
          }
        },
        // Default teams need no manual creation here: the plugin itself
        // auto-creates one (named after the organization) atomically with
        // org creation and adds the creator as a member — verified
        // empirically against production data (team and org share a
        // creation second; the creator's team_member row follows one
        // second later). Duplicating that in this hook produced exactly
        // the double-team anomaly it was meant to prevent.
        afterCreateOrganization: async ({ organization: org, user }) => {
          // Workspace labels seed here — Bug, Feature, Improvement, the
          // set that replaces an issue type field. Unlike audit writes,
          // bootstrap failures throw: a workspace without its labels is
          // broken, and the backfill script repairs the orphan case.
          await seedWorkspaceLabels(org.id);
          await writeAuditEventSafely({
            organizationId: org.id,
            actorId: user.id,
            action: "workspace.created",
            entityType: "organization",
            entityId: org.id,
            metadata: { name: org.name, slug: org.slug },
          });
        },
        afterUpdateOrganization: async ({ organization: org, user }) => {
          if (!org) return;
          await writeAuditEventSafely({
            organizationId: org.id,
            actorId: user?.id,
            action: "workspace.updated",
            entityType: "organization",
            entityId: org.id,
            metadata: { name: org.name, slug: org.slug },
          });
        },
        afterDeleteOrganization: async ({ organization: org, user }) => {
          await writeAuditEventSafely({
            // The organization row is already gone when this hook fires and
            // audit_event.organization_id cascades with it. Keep deletion as
            // account-level audit truth instead of losing or rejecting it.
            organizationId: null,
            actorId: user?.id,
            action: "workspace.deleted",
            entityType: "organization",
            entityId: org.id,
            metadata: { name: org.name, slug: org.slug },
          });
        },
        // The single bootstrap seam for a team's domain half: the plugin
        // fires this for the auto-created default team and for createTeam
        // alike (verified in dist), so team_settings + workflow states
        // exist for every team through exactly one path — the lesson of
        // the 002 duplicate-team bug. Throws on failure: a team without
        // settings cannot number issues.
        afterCreateTeam: async ({ team, user }) => {
          await bootstrapTeamGraph({
            id: team.id,
            organizationId: team.organizationId,
            name: team.name,
          });
          await writeAuditEventSafely({
            organizationId: team.organizationId,
            actorId: user?.id,
            action: "team.created",
            entityType: "team",
            entityId: team.id,
            metadata: { name: team.name },
          });
        },
        afterUpdateTeam: async ({ team, user }) => {
          if (!team) return;
          await writeAuditEventSafely({
            organizationId: team.organizationId,
            actorId: user?.id,
            action: "team.updated",
            entityType: "team",
            entityId: team.id,
            metadata: { name: team.name },
          });
        },
        // The database already refuses to delete a team that has issues
        // (composite FK, NO ACTION) — this hook fires first so the user
        // gets an honest message instead of a constraint error.
        beforeDeleteTeam: async ({ team }) => {
          const { countTeamIssues } = await import("@/data/team");
          const issues = await countTeamIssues(team.id);
          if (issues > 0) {
            throw new APIError("FORBIDDEN", {
              message: `This team still has ${issues} issue${issues === 1 ? "" : "s"}. Move or delete them before removing the team.`,
            });
          }
        },
        afterDeleteTeam: async ({ team, user }) => {
          await writeAuditEventSafely({
            organizationId: team.organizationId,
            actorId: user?.id,
            action: "team.deleted",
            entityType: "team",
            entityId: team.id,
            metadata: { name: team.name },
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
        afterCancelInvitation: async ({ invitation, cancelledBy }) => {
          await writeAuditEventSafely({
            organizationId: invitation.organizationId,
            actorId: cancelledBy.id,
            action: "member.invitation_canceled",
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
