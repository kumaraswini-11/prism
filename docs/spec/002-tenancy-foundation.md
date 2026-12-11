# 002 — Tenancy Foundation: Workspaces, Teams, Invitations, Access Control

**Status:** complete — implementation and verification landed
**Predecessor:** `001-core-authentication.md` (complete)
**Reference:** `docs/blueprint.md` — sections 5, 8, 9.1, 10.1–10.3, 14 (Phase 0/1), 18, 20. Blueprint is reference, not gospel; official docs win conflicts.

## Objective

Establish the multi-tenant foundation every future feature stands on: Better Auth organizations as workspaces, first-class teams, invitations, a server-only data-access layer with per-operation authorization, workspace onboarding/switching, and audit hooks for membership events. Every subsequent table carries `workspaceId` — this phase is what makes that correct by construction rather than by discipline.

## Evidence base (already verified — do not re-research)

From bundled Next.js 16.5 docs (`node_modules/next/dist/docs/`):

1. **DAL is officially recommended** — "For new projects, we recommend creating a dedicated Data Access Layer" (data-security guide). Official naming: `data/` with domain-organized modules, each `import 'server-only'`.
2. **Server Actions are thin and colocated in `app/`** — they delegate to the DAL and handle revalidation; auth/logic lives in the DAL. Every action independently re-verifies auth and object-level authorization (IDOR prevention).
3. **DTO minimization everywhere** — never return raw database records from reads or actions.
4. **`React.cache()` wraps session helpers** — per-request memoization, no manual prop threading.
5. **Organization mechanisms**: route groups `(group)` for intent separation, `_private` folders for colocated non-route files, dynamic `[workspaceSlug]` at URL root (static segments win precedence → reserved-slug denylist required).
6. **`proxy.ts`** is this version's middleware successor — UX-level redirects only, never security.
7. `cacheComponents` requires request-time reads inside `<Suspense>` boundaries (established in 001).
8. Testing infrastructure is **parked by explicit user decision** — acknowledged debt; tenant-isolation tests become mandatory before the work-graph phase.

## Movement 0 — close authentication completely

| #   | Task                                      | Notes                                                                                                            |
| --- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 0.1 | Resolve port 3000 conflict                | stale process occupies it; dev must match `BETTER_AUTH_URL`                                                      |
| 0.2 | Email-loop verification in browser        | sign up with a real user-controlled email → verification arrives → forgot/reset loop → sign in with new password |
| 0.3 | Google OAuth credentials                  | USER GATE: Google Cloud console values into `.env`; redirect URI `{BETTER_AUTH_URL}/api/auth/callback/google`    |
| 0.4 | Commit `docs/blueprint.md` + `docs/spec/` | documentation versions with the code it governs                                                                  |

## Movement 1 — architecture lock

Structural decisions, executed once, correct before domain code exists:

1. **`src/data/` server-only layer** — install `server-only` package; create `data/auth.ts` (`requireSession`, `getSession` — `React.cache()`-wrapped), empty-shaped `data/workspace.ts` and `data/audit.ts` filled in Movement 2.
2. **Schema split** — `src/db/schema/auth.ts` (better-auth generated, never hand-edit; `auth:generate` script retargeted), `src/db/schema/audit.ts` (hand-written), `src/db/schema/index.ts` barrel; drizzle config repointed.
3. **`src/proxy.ts`** — verify exact Next 16.5 API in bundled docs first (`app/api-reference/file-conventions/proxy.md`); narrow scope: unauthenticated users redirected away from interior.
4. **Conventions documented** — append architecture-lock decisions to `AGENTS.md` (thin actions colocated in app/, DTO rule, server-only rule, domain-module rule).
5. **Parked explicitly:** test infrastructure, `authentication-with-cache-components.md` deep-read (relevant when interior pages materialize).

## Movement 2 — tenancy foundation

Sequenced; each step verifiable before the next:

### 2.1 Verify before building — RESOLVED (verified against official v1.7 docs, `better-auth.com/docs/plugins/organization`)

Deep R&D completed; the plugin provides more than the plan assumed. Confirmed facts that reshape implementation:

- **Tables**: `organization`, `member`, `invitation` always; `team` + `teamMember` when teams enabled (invitation also gains a `teamId` field — team-scoped invites are built-in).
- **Teams require `teams: { enabled: true }` on BOTH the server plugin AND `organizationClient`** — easy detail to miss; client API surface depends on it.
- **Active organization is built-in**: `organization.setActive` persists to the session — no custom cookie/persistence machinery needed. Blueprint requirement satisfied by the plugin.
- **`organizationHooks.afterCreateOrganization({ organization, member, user })` exists** — the confirmed mechanism for default-team auto-creation (write inside the hook, not a parallel path).
- **Invitation acceptance enforcement is plugin-native**: requires logged-in session whose email matches the invitation. Branch 3 of the acceptance flow (wrong identity) is enforced by the plugin — our UI surfaces its error states rather than implementing the check. Default expiry 48h (`invitationExpiresIn` configurable).
- **Decision point — `requireEmailVerificationOnInvitation`**: default off; docs recommend enabling when unverified email/password sessions are allowed (ours are, deliberately). Counterpoint: opaque invitation IDs already act as mailbox-ownership proof. Decide at implementation; default posture acceptable, stricter is defensible.
- **Access control is built-in**: default roles owner/admin/member; `auth.api.hasPermission({ headers })` for server-side checks. **2.3 scope reduced** — delegate org-permission logic to the plugin; hand-build only context resolution (slug→authorized workspace), Prism-owned-table scoping, and DTO shaping.
- **Viewer role does not exist by default** — blueprint's Viewer/Guest needs custom roles via `createAccessControl` — already deferred, now confirmed as future work.

### 2.2 Plugin + schema

- `organization` server plugin (teams enabled) in `lib/auth.ts`; `organizationClient` in `lib/auth-client.ts`.
- `auth:generate` → review diff → `drizzle-kit generate` → inspect SQL → `db:migrate` against Neon.
- Expected new tables: `organization`, `member`, `invitation`, `team`, `teamMember`.
- Hand-write `audit_event` table in `db/schema/audit.ts` (workspaceId, actorId, actorType, action, entityType, entityId, metadata jsonb, createdAt; index `(workspaceId, createdAt)`).

### 2.3 DAL + policy layer

- `data/workspace.ts`: `requireWorkspaceAccess(slug)`, `requireWorkspacePermission(...)`, `getWorkspaceContext()` — cache-wrapped, DTO-returning.
- `data/audit.ts`: `writeAuditEvent()` — **durability decision required**: naive fire-and-forget can be killed when a serverless response completes. Either write synchronously inside the mutation transaction (simple, correct, negligible cost at this scale) or use the same `waitUntil` pattern better-auth uses for emails. Verify what the deployment target supports; default to synchronous until proven otherwise.

### 2.3b Auth-flow integration (audit-found gap — do not skip)

Tenancy changes where authentication _lands_. Update:

- sign-in/sign-up success destination: active workspace if one exists, else `/onboarding` — not `/`.
- root `/` page: signed-in → redirect to active workspace; signed-out → `/sign-in` (replaces the interim session-aware home; the sign-out button moves into the workspace interior).
- post-invitation-acceptance destination: the joined workspace.

### 2.4 Routes + UI (minimum honest set)

```text
app/(workspace)/
├── layout.tsx                     # requireSession + Suspense boundary
├── onboarding/page.tsx            # create-or-join first workspace
└── [workspaceSlug]/
    ├── page.tsx                   # workspace home — real minimal overview
    └── settings/members/
        ├── page.tsx               # member list + pending invitations
        └── actions.ts             # thin: createWorkspace, inviteMember, revokeInvitation
app/(auth)/accept-invitation/[invitationId]/page.tsx
```

**Invitation acceptance is a branched flow, not a single page** (audit-found correction). Three branches must be handled explicitly:

1. signed-in user, matching invitation email → accept → land in workspace;
2. no account / not signed in → redirect to sign-up/sign-in with the invitation carried through (return URL), resume acceptance after auth;
3. signed in as a _different_ email than invited → honest state: explain, offer sign-out-and-continue — never silently join the wrong identity.

Verify in 2.1 what the org plugin's acceptance API enforces natively (email match, expiry, revocation) before designing the branches — build only the gap.

- `features/workspace/`: `create-workspace-form`, `workspace-switcher`, `invite-member-form` compositions + zod schemas.
- `emails/invitation-email.tsx` — composes the shared branded layout.
- Reserved-slug denylist in workspace creation validation (`home`, `inbox`, `my-work`, `settings`, `api`, `sign-in`, `sign-up`, `onboarding`, `new`, …).
- Workspace switching with active-workspace persistence (cookie or better-auth activeOrganization — verify plugin capability first).
- Default team auto-created on workspace creation (verify: plugin hook vs. our own write path).

### 2.5 Security wiring

- Rate limiting on invitation creation (abuse vector).
- `trustedOrigins` unchanged; invitation emails carry expiring single-use links.
- Audit hooks: member invited/joined/removed, role changed, workspace created — written through `data/audit.ts`.

## Verification gates

- [ ] lint / tsc / production build green at every commit boundary
- [ ] `auth:generate` + migration reproducible on Neon
- [ ] Browser flow: create workspace → lands in `[workspaceSlug]` → invite real email → invitation arrives → accept in second browser/incognito → both users see correct member list
- [ ] Cross-tenant probe: user B cannot load workspace A's pages or invoke its actions (manual verification now; automated tests when infrastructure arrives)
- [ ] No dead UI — every visible control works or honestly explains

## Explicitly deferred (do not build)

- Test infrastructure (parked — user decision; mandatory before Phase 2)
- App shell/sidebar, inbox, my-work (Phase 3)
- Projects/issues/workflow (Phase 2)
- 2FA/passkeys/SSO (Phase 8 lane)
- Custom roles beyond owner/admin/member

## Risks

- **Org plugin capability gaps** — mitigated by 2.1 verify-first step; fallback is wrapping/extending, never hacking around.
- **`[workspaceSlug]` static-route collisions** — mitigated by reserved-slug denylist.
- **cacheComponents interaction** with workspace layout — apply the established Suspense pattern; consult `authentication-with-cache-components.md` if anything unexpected appears.

## Sources

R&D sources behind the decisions in this plan, so future revisions can re-verify rather than re-research:

### Next.js — bundled official docs (`node_modules/next/dist/docs/`, version-pinned to the installed framework)

The bundled copies are the exact-version source of truth; each mirrors a public docs page (listed for human-readable reference):

- `app/getting-started/project-structure.md` — <https://nextjs.org/docs/app/getting-started/project-structure> — organization strategies, colocation, `_private` folders, route groups, `src/` folder. Basis for: `(workspace)` route group, organizational consistency rule.
- `app/guides/data-security.md` — <https://nextjs.org/docs/app/guides/data-security> — the Data Access Layer recommendation, `import 'server-only'` enforcement, DTO minimization, thin-action delegation pattern, per-action re-verification, IDOR prevention, `React.cache()` session memoization. Basis for: the entire `src/data/` layer design.
- `app/getting-started/mutating-data.md` — <https://nextjs.org/docs/app/getting-started/mutating-data> — server functions/actions conventions, `app/posts/actions.ts` colocation examples. Basis for: actions colocated in `app/`, never in `features/`.
- `app/guides/server-actions.md` — <https://nextjs.org/docs/app/guides/server-actions> — action placement and security examples. Same basis as above.
- `app/api-reference/file-conventions/proxy.md` — <https://nextjs.org/docs/app/api-reference/file-conventions/proxy> — **to be read before Movement 1 step 3** (not yet read — do not write `proxy.ts` from training knowledge).
- `app/guides/authentication-with-cache-components.md` — <https://nextjs.org/docs/app/guides/authentication-with-cache-components> — flagged for interior-page work if cacheComponents interactions surface.

### Better Auth

- <https://better-auth.com/docs/plugins/organization> — **CONSULTED** (v1.7 line, clean-markdown `.md` variant via `llms.txt` index): tables, teams config, active organization, organizationHooks, invitation enforcement, access control, expiry defaults. Basis for everything in step 2.1.
- <https://better-auth.com/llms.txt> — versioned docs index; use the v1.7 line for all future verification (v1.8 is beta).
- Installed skills `.agents/skills/organization-best-practices` + `better-auth-security-best-practices` — treated as leads, not truth: the organization skill carried an audit warning, so every claim gets cross-checked against official docs before use.

### Project-internal

- `docs/blueprint.md` — sections 5, 8, 9.1, 10, 14, 18, 20 (domain model, DAL/policy layering, route blueprint, roadmap phasing, key decisions, next-slice sequencing). Reference posture: verified against official docs wherever they intersect.
- `docs/spec/001-core-authentication.md` — established precedents carried forward: cacheComponents Suspense pattern, `src/emails/` shared-root decision, trustedOrigins/rate-limit posture, honest-UI rule.

### External ecosystem — actually fetched/verified during R&D

- <https://orm.drizzle.team/docs/sqlite/drizzle-kit-skills> — fetched: the official drizzle agent-skill page; established the skill is RC-line only (`drizzle-orm@rc` / `drizzle-kit@rc`) while installed stable `0.31.11` lacks the `skills` command — basis for deferring the drizzle skill.
- <https://orm.drizzle.team/llms.txt> — verified live (HTTP 200): drizzle's official machine-readable docs, the safer alternative to community skills.
- <https://github.com/drizzle-team/skills> — verified **404**: evidence that no standalone official drizzle-skills repo exists; registry hits (`skills.sh` search) were community-authored only.
- drizzle official docs — schema/migration conventions behind the `db/schema/` split.
- <https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html> — linked from the Next.js data-security guide; the object-level authorization requirement originates there.
