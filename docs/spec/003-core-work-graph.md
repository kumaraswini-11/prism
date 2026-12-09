# 003 — Core Work Graph: Projects, Workflows, Labels, Issues

**Status:** Movement R complete — **awaiting owner review. No implementation until approved.**
**Predecessor:** `002-tenancy-foundation.md`
**Reference:** `docs/blueprint.md` §5, §6.3–6.7, §9.2–9.9, §10.4–10.6, §11.3, §14 Phase 2, §18. Blueprint is reference, not scripture; official docs and verified runtime behavior win conflicts.

> Spec discipline inherited from 001/002: verify against official docs before
> building, no commits without owner review, no dead UI, honest states
> everywhere.

**Decision markers used throughout:**

- **[E]** evidence-backed — cites a verified source (installed dist, bundled docs, official docs, live DB read).
- **[J]** judgment call — reasoned, no single authoritative source; open to owner override.
- **[O]** owner decision required before the movement it belongs to starts.

## Objective

Teams can manage real work end-to-end: create projects, create and structure issues with team-scoped identifiers, move them through a per-team workflow, label and comment on them, and see every change in an auditable activity stream — all inside the shell built in 002.

---

## Movement R — research (complete)

- [x] R.1 current state inventoried
- [x] R.2 practice evaluation written into spec
- [x] R.3 official docs verified, citations added (see **Sources**)
- [ ] R.4 spec revised — **owner reviewed before implementation begins**

### R.1 Where we stand

#### What exists and works

| Area           | State                                                                                                                                                                                                                                                                                                                              | Evidence           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Shell          | `[workspaceSlug]/layout.tsx`: sidebar (header = switcher, content = `SidebarNav` with Home + Members, footer = user menu) + inset header (trigger + breadcrumb). Structure is final; teams/projects join `SidebarContent`.                                                                                                         | read source        |
| DAL            | `data/auth.ts` (`getSession`/`requireSession`, `cache`-wrapped), `data/workspace.ts` (`getWorkspaceBySlug` via `auth.api.getFullOrganization`, `requireWorkspaceAccess`, `getWorkspaceTeams` — a direct Drizzle read of `team`), `data/audit.ts` (`writeAuditEvent`, `getRecentActivity`).                                         | read source        |
| Audit pipeline | `audit_event` (org, actor, actorType, action, entityType, entityId, metadata jsonb, createdAt; index `(organization_id, created_at)`). Written from plugin `organizationHooks` through `writeAuditEventSafely` (errors swallowed — correct for after-the-fact hooks). Humanizer is the `describe()` switch in `activity-feed.tsx`. | read source        |
| Live data      | 3 workspaces, **4 teams**, 3 members, 2 pending invitations (test data, fake `@prism.dev`), 4 audit events.                                                                                                                                                                                                                        | read-only DB query |
| Postgres       | Neon **PG 18.7**, `default_transaction_isolation = read committed`.                                                                                                                                                                                                                                                                | read-only DB query |

#### What the better-auth organization plugin already does — verified in `better-auth@1.7.29` dist

- **[E] Default team:** `createOrganization` creates a team **named after the organization** and adds the creator as team member whenever `teams.enabled` and `teams.defaultTeam.enabled !== false` (`routes/crud-org.mjs` L106-136). `beforeCreateTeam` and `afterCreateTeam` **fire for this default team too** (L112, L131). `defaultTeam` / `customCreateDefaultTeam` exist in `types.d.mts` L91-102 but **are not documented** in the v1.7 organization docs — the docs/runtime gap behind the 002 duplicate-team bug.
- **[E] Not atomic:** `createOrganization` runs org → member → team → teamMember as separate writes with no transaction. The drizzle adapter's `transaction` option defaults to `false` (`@better-auth/drizzle-adapter` L565), so even `runWithTransaction` in `removeTeam`/`acceptInvitation` executes sequentially. The comment in `lib/auth.ts` claiming the default team is created "atomically" is inaccurate.
- **[E] Team API surface (server `auth.api.*` + client `authClient.organization.*`):** `createTeam`, `updateTeam`, `removeTeam`, `listOrganizationTeams`, `listUserTeams`, `listTeamMembers`, `addTeamMember`, `removeTeamMember`, `setActiveTeam`. Hooks: `before/afterCreateTeam`, `before/afterUpdateTeam`, `before/afterDeleteTeam`, `before/afterAddTeamMember`, `before/afterRemoveTeamMember`. `schema.team.additionalFields` is honored by create/update bodies.
- **[E] Permissions (default roles, `access/statement.mjs`):** `team:create|update|delete` → owner + admin only. `addTeamMember` requires `member:update`, `removeTeamMember` requires `member:delete` → **members cannot join or leave teams themselves** through the plugin.
- **[E] Limits:** `removeTeam` refuses the last team (`allowRemovingAllTeams` default false) and refuses the caller's own active team. No `maximumTeams` by default.
- **[E] Invitations and teams:** an invitation joins a team on acceptance **only if it carries `teamId`** (`crud-invites.mjs` L296-318). Our `InviteMemberForm` sends no `teamId` → **every invited member today belongs to zero teams.**
- **[E] Team has no key/identifier field.** `team` = id, name, memberCount, organizationId, createdAt, updatedAt.

#### Defects and gaps surfaced by the inventory

1. **[E] Root cause candidate for the `notFound()` follow-up** — see Movement 0.2.
2. **[E] Root cause candidate for the invite round-trip follow-up** — see Movement 0.1.
3. **[E] Orphan duplicate team:** `prism-test` still holds the 002-bug team `General` (0 members) next to its real default team `Prism Test`. It must be removed before backfilling team keys — **[O] destructive; owner confirmation required** (single row, test workspace).
4. **[E] `getFullOrganization` has a side effect:** a non-member request clears the session's `activeOrganizationId` (`crud-org.mjs` L369-371). Harmless today (we route by URL, not active org), noted so nothing comes to depend on active org.
5. **[E] `src/proxy.ts` planned in 002 does not exist.** Not required by 003 (layout gates + DAL re-verification cover it). Recorded, not scheduled.

#### Open questions R.1 was asked to answer

- **How do teams appear before any exist beyond the default?** Every workspace always has ≥1 team (plugin default + last-team guard). The sidebar gets a **Teams** group listing all workspace teams (each expandable to Issues; later Backlog/Cycles), with the default team present from minute one. No empty-teams state is reachable. **[E]** (plugin behavior) + **[J]** (show all vs. joined — see D3).
- **First-run path to real work:** create workspace → land on workspace home → sidebar already shows the default team → "New issue" (primary create action in the header's reserved right zone, per the shell comment) → issue gets `KEY-1`. Projects are optional, never a prerequisite — consistent with Linear (issues belong to teams; projects group them). **[E]** Linear concepts doc.

---

### R.2 Is the blueprint's way the right way? — practice evaluation

Compared against Linear (primary), Plane, and the blueprint. Linear and Plane were read from their current official docs (see Sources).

| Topic           | Blueprint implies                                           | Best current practice                                                                                                                                                                                                                                                                                                                                               | Decision                                                                                                                                                                                       |
| --------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain shape    | Workspace → Teams → Issues; Projects span teams             | Linear: identical — "issues belong to a team", "projects can be shared across many teams (but issues can only be tied to one team)". Plane is project-centric (Jira-like).                                                                                                                                                                                          | **Keep blueprint** — Linear-validated. **[E]**                                                                                                                                                 |
| Default team    | "Every workspace starts with one default team"              | Linear: "When creating a workspace, we'll generate a team the same name." better-auth does exactly this.                                                                                                                                                                                                                                                            | **Keep plugin default, don't re-implement.** **[E]**                                                                                                                                           |
| Team key        | `ENG`, unique per workspace, `unique(teamId, key)` on issue | Linear: team **identifier is editable** in team settings; issue identifiers follow it.                                                                                                                                                                                                                                                                              | Store key on the team; **do not denormalize the key onto issues** — issue stores `number` only, identifier is computed. A stored key goes stale on rename/team-move. **Deviation D1.** **[E]** |
| Workflow model  | 7 default categories incl. "In Review" and "Triage"         | Linear and Plane converge: **fixed category set** (`triage`, `backlog`, `unstarted`, `started`, `completed`, `canceled`), free names/colors/order within a category, categories in fixed order, ≥1 state per category, a default state. Default set in both: Backlog → Todo → In Progress → Done → Canceled. "In Review" is a _state_ in `started`, not a category. | **Deviation D2:** six categories; seed five states; triage category exists in the enum but no triage state is seeded until Phase 4. **[E]**                                                    |
| Sub-issue depth | parent/sub-issues                                           | Linear supports **unlimited nesting** (Jira import guide: "infinite nesting in Linear"; nested sub-issue display shipped Feb 2026). The scaffold's claim "one level (Linear)" was **wrong**. Sub-issues may belong to a different team than the parent.                                                                                                             | **Deviation D4:** schema allows any depth; v1 UI creates/shows direct children only. **[E]**                                                                                                   |
| Issue types     | 8 built-in types (Bug, Feature, Task, …)                    | Linear has **no type field** — type is a label ("create labels used by all teams (e.g. 'Bug') at the workspace level"); label groups give single-select "Type". Plane gates work-item types behind paid plans.                                                                                                                                                      | **Deviation D5 [O]:** no `type` column; seed workspace labels Bug / Feature / Improvement. Recommend accepting.                                                                                |
| Priority        | Urgent/High/Medium/Low/No priority                          | Linear: exactly these five, deliberately not customizable.                                                                                                                                                                                                                                                                                                          | **Keep** — integer 0-4 (0 = none, 1 = urgent … 4 = low), check constraint, "none" sorts last. **[E]**                                                                                          |
| Estimates       | `estimate` nullable                                         | Linear: opt-in per team, scales exponential/fibonacci/linear/t-shirt; t-shirt maps to fibonacci numerically.                                                                                                                                                                                                                                                        | Store `estimate` as nullable integer **[E]**; scale configurability — **[O] D6**.                                                                                                              |
| Dates           | startDate + dueDate on issues                               | Linear issues carry a due date; start/target dates live on projects.                                                                                                                                                                                                                                                                                                | **Deviation D7 [J]:** issue `due_date` only (Postgres `date`); `start_date` on projects.                                                                                                       |
| Relations       | 13 relation kinds                                           | Linear stores three: `related`, `blocks` (blocked-by is the inverse view), `duplicate`.                                                                                                                                                                                                                                                                             | **Deviation D8:** `issue_relation.type ∈ {related, blocks, duplicate}`; inverses derived. Schema only (UI deferred, as scaffolded). **[E]**                                                    |
| Labels          | workspace labels                                            | Linear: workspace **and** team-scoped labels; label groups (one level).                                                                                                                                                                                                                                                                                             | Workspace + team scope in v1 (`team_id` nullable); groups deferred. **[E]**                                                                                                                    |
| Projects        | project key, members, status, health …                      | Linear: no free-form project key (ID is `P-TEAM-n`); one lead; multi-team with a lead team; status categories.                                                                                                                                                                                                                                                      | **Deviation D9:** no project key in v1; addressed by id. Team association — **[O] D10**.                                                                                                       |
| Activity        | `activity_event` **and** `audit_event` tables (§9.3)        | Single event stream is blueprint Decision 6's intent; one table avoids dual writes.                                                                                                                                                                                                                                                                                 | **Deviation D11 [J]:** one `audit_event` stream + an entity index, as §9.9 itself specifies.                                                                                                   |
| Ordering        | `rank` (fractional) on issue                                | Needed for manual board/backlog ordering — Phase 3.                                                                                                                                                                                                                                                                                                                 | Defer `rank` to Phase 3 (additive column). **[J]**                                                                                                                                             |

---

### R.3 Official docs and runtime verification — findings that change the plan

1. **[E] `neon-http` cannot run interactive transactions.** Installed `drizzle-orm@0.45.4` `neon-http/session.js` L151-153: `transaction()` throws `"No transactions support in neon-http driver"`. `db.batch([...])` **is** transactional — it calls Neon's HTTP `transaction()` (L117-133). Neon's official guidance: use HTTP by default, including "multiple queries in one non-interactive transaction"; switch to WebSocket `Pool` _only_ for interactive transactions, and then create/close the pool per request (`after(() => pool.end())`). **The scaffold's "`UPDATE … RETURNING` in the same transaction as the insert" is achievable on the current driver via `db.batch`** — no driver change needed (see Movement 1, numbering).
2. **[E] Counter correctness under concurrency** (PostgreSQL docs, read committed): a second `UPDATE` of the same row **waits** for the first transaction to commit, then re-applies to the updated version → strictly sequential numbers. A failed batch rolls back its increment → **no gaps from failures**. Gaps only from deletions (expected, and identifiers are never reused).
3. **[E] FK delete actions** (PostgreSQL docs): `NO ACTION` (default) checks at end of statement; `RESTRICT` checks immediately. Workspace deletion cascades through multiple paths at once, so protective FKs must be `NO ACTION`, never `RESTRICT`, or org deletion breaks.
4. **[E] Drizzle 0.45.4 supports everything the schema needs** (checked in dist `.d.ts`): `pgEnum`, `check()`, composite `foreignKey({ columns, foreignColumns })` with `onDelete`, `unique().nullsNotDistinct()` (PG ≥15 ✓), partial `uniqueIndex().where()`, self-reference via `(): AnyPgColumn => issue.id`. Note: orm.drizzle.team now documents **v1** (e.g. Batch API on `drizzle-orm/postgres`) — **installed dist is the source of truth**, not the live site.
5. **[E] Next.js 16.5 mutation model** (bundled `guides/server-actions.md`, `functions/refresh.md`): our reads are uncached request-time reads (no `'use cache'`), so after a mutation the correct primitive is **`refresh()`** ("use when the view depends on state outside the cache") — it re-renders the current route in the same roundtrip. `updateTag`/`revalidatePath` are for cached data. Model expected failures as **return values** (`error-handling.md`), not throws. Actions: authenticate, authorize, validate, return narrow DTOs, send IDs not rows (`server-actions.md` §Security).
6. **[E] `notFound()` after streaming** (bundled `functions/not-found.md`, `file-conventions/not-found.md`): after the Suspense shell has streamed, the not-found UI renders in place **but the status stays 200** (+ `noindex`). A real 404 status is only possible if `notFound()` runs before streaming starts. `try/catch` around it swallows it (use `unstable_rethrow`).
7. **[E] better-auth custom permissions** (v1.7 docs §Custom Permissions): domain resources can be added to the plugin's access controller via `createAccessControl`; overriding a default role **replaces** its permissions unless `defaultStatements`/default role permissions are merged in; the `ac`/`roles` must be passed to both server and client plugins.
8. **[E] `afterCreateTeam` is the officially documented seam for per-team resources** (v1.7 docs: `afterCreateTeam: … await createDefaultTeamResources(team.id)`), and verified in dist to fire for both plugin-created default teams and `createTeam`.

---

## Movement 0 — close the 002 follow-ups (small, first)

### 0.1 Real-email invite round-trip

**Findings [E]:**

- `EMAIL_FROM` is on the `resend.dev` testing domain. Resend: "You can only send testing emails to your own email address… verify a domain" (403 `validation_error`).
- `sendEmail` ignores the SDK's return value. The Resend SDK reports API failures as `{ data, error }`, it does not throw — so a rejected invite email is **silent**, and the invite UI reports success. That is an honest-UI violation regardless of domain.

**Tasks:**

- [ ] Check `error` on `resend.emails.send` and log it server-side (invite email stays fire-and-forget; the invitation row itself is valid and copyable).
- [ ] **[O] USER GATE:** either verify a sending domain in Resend and set `EMAIL_FROM`, or run the round-trip against the Resend account-owner address (the only recipient `resend.dev` allows).
- [ ] Round-trip: invite → email arrives → accept in a second browser → both see the member list; invitee lands in a team (needs 0.3).

### 0.2 `notFound()` swallowed by the error boundary

**Mechanism found [E], browser confirmation pending:**

- `getFullOrganization` throws `APIError.from("BAD_REQUEST" | "FORBIDDEN", …)` for unknown slugs and non-members.
- Verified at runtime in this install: `APIError.status` is the **string** `"FORBIDDEN"`; the number is `statusCode` (403).
- `getWorkspaceBySlug` checks `typeof status === "number"`. That is never true for an `APIError`, so every expected not-found is **rethrown as an unexpected error** → `app/error.tsx` ("Something went wrong") instead of not-found.

**Fix:** classify with better-auth's public `isAPIError()` (exported from `better-auth/api`; it avoids class-identity pitfalls across bundles) and treat it as not found when `statusCode < 500`. Everything else still rethrows: 5xx, non-API errors, and unknown failures.
**Confirming check (before closing):** user B opens user A's workspace URL. Expected: not-found UI, no error boundary. Also add the reverse check: a DB outage (bad `DATABASE_URL` locally) must still reach the error boundary.

**Second-order finding — [J], verify in the same browser pass:**

- The sidebar calls `requireWorkspaceAccess` from inside `[workspaceSlug]/layout.tsx`.
- Per the component hierarchy (layout > error > loading > not-found > page), a segment's `not-found.tsx` wraps only its **children**, not the layout itself. A `notFound()` thrown from the layout's sidebar therefore resolves to the nearest ancestor boundary (root `app/not-found.tsx`), not `[workspaceSlug]/not-found.tsx`.
- Expected outcome: the not-found UI renders, but possibly the root one. Status stays 200 because streaming has already started (documented, R.3 item 6). Accept 200 + `noindex` as documented behavior; make sure the right copy renders.

### 0.3 Invitations join a team (gap found in R.1)

- [ ] `InviteMemberForm` gains a team picker (default team preselected) → passes plugin-native `teamId`. Build only this gap; acceptance is already plugin-handled. **[E]**

### 0.4 Orphan cleanup

- [ ] **[O]** Delete the orphan `General` team in `prism-test` (0 members, 002 bug relic). This runs before the Movement 2 backfill. Exact statement shown to the owner before it runs.

---

## Movement 1 — architecture lock (decisions)

### D1 Team identity: `team_settings` domain table **[E + J]**

A 1:1 domain table keyed by `team_id`. Rejected alternative: `key` as a plugin `additionalFields` column on `team`.

- **Why not `additionalFields`:** it is the official way to extend plugin tables. But it can only express column attributes, **not a composite `unique(organization_id, key)`**: `unique: true` would make keys globally unique, and two workspaces must both be able to own `ENG`. Adding that constraint would mean hand-editing the generated `auth.ts`, which AGENTS architecture rule 5 forbids.
- **Why a domain table:** it also anchors the composite FKs that make tenancy DB-enforced (D12). Its row is the counter row for numbering, so there is one lock target per team.

```text
team_settings
  team_id            text PK  → team.id ON DELETE CASCADE
  organization_id    text     → organization.id ON DELETE CASCADE
  key                text     NOT NULL, check: ^[A-Z][A-Z0-9]{0,6}$     [J] 1–7 chars
  last_issue_number  integer  NOT NULL DEFAULT 0
  created_at / updated_at
  unique (organization_id, key)
  unique (organization_id, team_id)   -- composite FK target
```

**Bootstrap — single seam:** `organizationHooks.afterCreateTeam` covers both the plugin default team and `createTeam` **[E]**. It writes **one atomic `db.batch`**: `team_settings` (key derived from the team name) + the five seeded workflow states. The insert is idempotent (`ON CONFLICT (team_id) DO NOTHING`), so a re-run is safe. Unlike audit hooks, **bootstrap failures throw** — a team without settings is a broken team, not a missing log line.

- _Residual risk [E]:_ the plugin's team insert is not in our transaction, so a hook failure leaves an orphan team. Mitigation: the backfill script doubles as a repair tool. Teams without settings are excluded from nav (inner join), so they never render half-broken.

**Key derivation [J]:**

- Multi-word names → initials (`Prism Test` → `PT`). Single word → first three letters (`Engineering` → `ENG`).
- Uppercase, letters and digits only. A name with no Latin letters (for example, CJK) falls back to `TEAM`.
- Collision → append a digit (`ENG2`).
- **Race:** two teams created at once in one workspace can derive the same key. Bootstrap retries on a `(organization_id, key)` unique violation with the next suffix (bounded, 5 attempts). `ON CONFLICT (team_id) DO NOTHING` covers only re-runs, not key clashes.
- The create-team form previews the derived key and lets the user edit it. The action calls `auth.api.createTeam` (plugin keeps permission/limit checks), then updates `key` if the user changed it; the unique constraint returns a field error on a race.

**Key editing:** deferred to team settings in a later spec. It is safe whenever it lands, because identifiers are computed, never stored (D1 deviation).

### D2 Workflow states **[E]**

```text
workflow_state_category  pgEnum: triage | backlog | unstarted | started | completed | canceled
workflow_state
  id, organization_id, team_id
  name, color, category, position (integer, order within category)
  is_default boolean
  unique (team_id, id)                                  -- composite FK target
  unique index (team_id, lower(name))                   -- expression → index, not constraint
  unique index (team_id) WHERE is_default               -- at most one default; bootstrap seeds exactly one
```

- **pgEnum for the category:** the set is closed and stable across Linear and Plane, and behavior keys off it (completion, progress). Adding a value later is an `ALTER TYPE … ADD VALUE` migration; values are never removed. **[E + J]**
- **Seed (per team):** Backlog (backlog, **default**), Todo (unstarted), In Progress (started), Done (completed), Canceled (canceled). Identical to the Linear and Plane defaults.
- **Customization (add/rename/reorder/recolor) is deferred.** The schema fully supports it; no settings UI ships in 003, so there are no dead controls. **[J]**
- On a status change, the write path sets `started_at` / `completed_at` / `canceled_at` from the target **category** (and clears them on reopen).

### D3 Team membership semantics **[J — owner confirm]**

- Team membership is **not an access boundary in v1**. Every workspace member can read and write every team's issues. This matches Linear's public teams ("anyone in the workspace can create issues for other teams") and the copy already on the members page ("Members can view and join all teams…").
- The sidebar lists **all** workspace teams. A "your teams vs. explore" split waits until team counts make it useful.
- Team creation stays plugin-default **owner/admin only**. Linear defaults to anyone, with an admin restriction available; we start restricted and can loosen later. Self-join/leave is deferred, because the plugin requires `member:update`/`member:delete` for it (R.1).
- Private teams: deferred (blueprint §11.3 future).

### D4 Issues and numbering **[E]**

```text
issue
  id (text uuid), organization_id, team_id, number (int)
  title (text, 1–255), description (text, nullable, plain text — D13)
  state_id, priority (int 0–4, check, default 0), estimate (int, nullable)
  assignee_id → user (set null), creator_id → user (set null)
  project_id (nullable), parent_id (nullable, self-FK)
  due_date (date, nullable)
  started_at / completed_at / canceled_at (nullable)
  created_at / updated_at
  unique (team_id, number)
  unique (organization_id, id)                          -- composite FK target (self)
  FK organization_id               → organization (id)                          CASCADE (workspace deletion path)
  FK (organization_id, team_id)    → team_settings (organization_id, team_id)   NO ACTION
  FK (team_id, state_id)           → workflow_state (team_id, id)               NO ACTION
  FK (organization_id, project_id) → project (organization_id, id)              NO ACTION (MATCH SIMPLE: null skips)
  FK (organization_id, parent_id)  → issue (organization_id, id)                NO ACTION — see "Deletion"
  index (organization_id, team_id, state_id), (organization_id, assignee_id), (organization_id, project_id), (parent_id)
```

**Composite FKs cannot use `ON DELETE SET NULL` here [E, audit probe]:**

- The plain form nulls **every** FK column, including `NOT NULL organization_id`, so it fails at delete time.
- Postgres 15+ accepts `SET NULL (parent_id)`, but Drizzle 0.45's `UpdateDeleteAction` has no column-list form. Writing it by hand in SQL would let the migration snapshot drift from the schema.
- Decision: `NO ACTION`. `deleteIssue` detaches children (`UPDATE … SET parent_id = NULL`) and deletes the issue in **one batch**. The order is explicit, the database enforces it, and it is verified.

**Identifier:** `ENG-123` = `team_settings.key || '-' || issue.number`, computed in the DAL. Routes resolve `/issues/ENG-123` like this: parse the key → `team_settings (organization_id, key)` → `issue (team_id, number)`.

**Numbering — the correctness-critical piece.** Issue id is generated in app code. One `db.batch` (a single Neon HTTP transaction, read committed) runs:

1. `UPDATE team_settings SET last_issue_number = last_issue_number + 1 WHERE team_id = $t RETURNING last_issue_number` — takes the row lock and serializes concurrent creators.
2. `INSERT INTO issue (…, number) VALUES (…, (SELECT last_issue_number FROM team_settings WHERE team_id = $t))` — the subquery sees statement 1's write in the same transaction.
3. `INSERT INTO issue_label …` (when labels were chosen).
4. `INSERT INTO audit_event …` (`issue.created`).

All or nothing. No `max+1`, no per-workspace serial, no driver change. The concurrency probe in Movement 4 verifies this empirically — not reasoning alone.

**Sub-issues (D4 deviation):**

- Arbitrary depth in the schema; children may be in another team (Linear).
- v1 can only _create_ a child under an existing issue, which cannot form a cycle. **Re-parenting is deferred**, and with it the cycle check.
- When re-parenting lands, it needs an ancestor check (recursive CTE) in the same statement.
- Children inherit project and priority at creation (Linear: team, priority, project), with the team defaulting to the parent's.

**Deletion [O] D14:** recommend hard delete with confirmation in v1. Children are detached first, in the same batch. Comments, labels, and relations cascade; `audit_event` rows survive (no FK) with a title/identifier snapshot; numbers are never reused. Trash/restore is deferred. Alternative: soft delete, which adds a filter to every read.

**Team protection [E]:** `issue → team_settings` is `NO ACTION`. The plugin's `removeTeam` (callable by any admin straight from the client API) therefore **fails at the database** for a team that still has issues, instead of cascading them away. A `beforeDeleteTeam` hook throws first with an honest message. Workspace deletion still cascades cleanly: all paths resolve inside one statement under `NO ACTION` (R.3 item 3). **Both behaviors were verified by the audit probe** against Neon PG 18.7 (see Audit log).

### D5 Labels **[E]**

```text
label
  id, organization_id, team_id (nullable = workspace label), name, color, created_at
  unique (organization_id, id)                                         -- composite FK target
  unique index (organization_id, lower(name)) WHERE team_id IS NULL    -- workspace labels
  unique index (team_id, lower(name))         WHERE team_id IS NOT NULL -- team labels
issue_label
  organization_id, issue_id, label_id; PK (issue_id, label_id)
  FK (organization_id, issue_id) → issue (organization_id, id) CASCADE
  FK (organization_id, label_id) → label (organization_id, id) CASCADE
```

- **Uniqueness:** the earlier `NULLS NOT DISTINCT` + `lower(name)` design is **not expressible in Drizzle 0.45**. Index builders lack `nullsNotDistinct`, and constraints can't take expressions. Two partial expression indexes give identical semantics and are supported (`uniqueIndex().on(sql…).where(sql…)`). **[E, audit probe]**
- **Cross-workspace labels are rejected by the database** (composite FKs). **[E, audit probe]**
- **Invariant (DAL):** a label applied to an issue is a workspace label or belongs to the issue's team.
- **Seed per workspace:** Bug, Feature, Improvement (they replace issue types — D5 deviation). They are seeded in `afterCreateOrganization` and by the backfill.

### D6 Estimates **[O]**

- (a) **Recommended:** a fixed Fibonacci picker (1, 2, 3, 5, 8) in v1; a per-team scale setting later.
- (b) Defer estimates entirely.

Option (a) ships the blueprint deliverable without a settings surface.

### D9/D10 Projects **[O on D10]**

```text
project_status  pgEnum: backlog | planned | started | paused | completed | canceled   [J] Linear-style categories
project
  id, organization_id, name (1–80), description (text), status (default planned)
  lead_id → user (set null), start_date, target_date (date), archived_at
  created_at / updated_at; unique (organization_id, id)
```

- Archive = `archived_at`; archived projects are hidden from nav but still resolvable.
- **D10 [O]:** (a) **Recommended:** projects are workspace-scoped in v1, and their teams are _derived_ from their issues. (b) Add a `project_team` join with a lead team now (Linear model). Option (a) is smaller and adds no invariant to enforce; (b) can be added without a migration of existing data.

### D11 Activity **[E + J]**

- One stream: `audit_event`, plus a new index `(organization_id, entity_type, entity_id, created_at)` (blueprint §9.9).
- Actions: `team.created`, `project.created`, `project.updated`, `project.archived`, `issue.created`, `issue.updated`, `issue.deleted`, `comment.created`.
- `issue.updated` carries `metadata.changes: [{ field, from, to }]`. This replaces the scaffold's separate `issue.statusChanged`: one action, typed changes (DRY), and the humanizer renders each change.
  - Scalar fields store ids/values. **`description` changes record `{ field: "description" }` only**, so an append-only log doesn't copy long text.
  - State, assignee, and project changes store ids **plus a display snapshot** (name), so history stays readable after renames or deletions.
- **Domain audit writes are atomic with the mutation** (inside the same `db.batch`). Plugin-hook audits stay best-effort. This is the honest split: hooks run after a committed plugin write and cannot roll it back.
- `data/audit.ts` gains a query-builder variant (`auditEventInsert(event)` returning the unexecuted insert) so batches can include it. `writeAuditEvent` stays for hooks.
- The issue timeline merges `audit_event` rows for the issue with `comment` rows, ordered by time.

### D12 Tenancy enforcement **[E]**

- Every domain table carries `organization_id` (and `team_id` where applicable).
- Cross-tenant references are **DB-enforced by composite FKs** (D4). Blueprint §9.9 listed these as "application-level invariants"; the database can hold them, so it should.
- Assignee-is-member stays an app check, because `member` (generated) has no `unique(organization_id, user_id)` to reference.
  - The check and the assignee picker **query `member` directly**. They do not reuse `getFullOrganization().members`, which the plugin caps at `membershipLimit` (default 100, `adapter.mjs` L456).
  - The members page has the same latent cap; recorded, and out of scope for 003.
- Comments and relations carry `organization_id` with composite FKs to `issue (organization_id, id)`, the same pattern as `issue_label`.
- `team_settings.organization_id` must equal `team.organization_id`. The database can't enforce this, because generated `team` has no `unique(organization_id, id)`. It holds by construction: bootstrap is the only writer and copies the value from the team row.
- Every DAL read is scoped by `organization_id` from `requireWorkspaceAccess`. Every action re-resolves the workspace from the slug and re-verifies object ownership by `(organization_id, id)` — IDOR prevention unchanged from 002.

### D13 Text format **[J]**

- Descriptions and comments are **plain text**, stored as `text`, rendered with whitespace preserved. No HTML, ever.
- Markdown later is forward-compatible: plain text is valid markdown.
- Comments are flat (threads deferred). v1 ships create; edit/delete-own is **[O]** (recommend including delete-own; edit deferred).

### D15 Authorization model **[E + J]**

- Extend the plugin's access controller (`createAccessControl`, v1.7 docs) with domain statements `project`, `issue`, `label`, `comment`. **Merge `defaultStatements` and the default role permissions** (the docs warn that overriding replaces them).
- Pass `ac` + `roles` to both `organization()` and `organizationClient()`.
- v1 matrix: owner/admin → all; member → create/update on issue, project, label, comment; delete on own comment. Team create/update stays owner/admin (plugin default).
- Checked server-side per action via the plugin's `hasPermission`, so roles stay centralized in one place.
  - **Always pass `organizationId` explicitly.** Without it, the endpoint falls back to the session's _active_ organization (`organization.mjs` L59), and we route by URL, not by active org. That fallback would be a cross-tenant authorization bug.
- Static roles don't change the plugin schema (only `dynamicAccessControl` does). Still, run `auth:generate` after the config change and confirm a **zero diff**, per architecture rule 5.
- `lib/permissions.ts` is imported by the client plugin, so it must stay free of `server-only` imports.

### D16 IDs **[J]**

Text UUIDs via `crypto.randomUUID()`, consistent with every existing table. PG 18 offers native `uuidv7()` — noted for a future id-strategy decision, not adopted piecemeal.

---

## Movement 2 — schema + data access layer

- **Schema modules** (`src/db/schema/`, exported through the barrel): `team-settings.ts`, `workflow.ts`, `label.ts`, `project.ts`, `issue.ts` (issue, issue_label, issue_relation), `comment.ts`. Plus the new `audit_event` entity index.
- **Migration:**
  - `db:generate`, then inspect the SQL. Check especially the composite FKs, the partial expression indexes, and enum creation.
  - Then `db:migrate` on Neon.
- **Backfill is a script, not a migration** (corrected in the audit). Deriving keys in SQL would duplicate the TS key logic, and drift is how keys break. `scripts/backfill-work-graph.ts` runs through the same pure builders the `afterCreateTeam` hook uses: `team_settings` with derived keys, five states per team, three workspace labels. It is idempotent, so re-running it is the repair tool for orphan teams (D1 risk). Order: `db:migrate`, then the script, then the Movement 4 gates.
  - The pure builders live in `src/db/seed.ts` — **no `server-only` import**, so both `lib/auth.ts` hooks and the script can use them. Key derivation stays in `features/team/team-key.ts` because the create-team form also needs it client-side.
- **`issue_relation`:** `(id, organization_id, issue_id, related_issue_id, type pgEnum{related, blocks, duplicate}, created_at)`. `unique(issue_id, related_issue_id, type)`, plus a check that `issue_id <> related_issue_id`. Schema only.
- **DAL** (`src/data/`, `import "server-only"`, `cache()` on reads, narrow DTOs): `team.ts` (`getWorkspaceTeams` moves here with key; `requireTeamByKey`; bootstrap), `workflow.ts`, `label.ts`, `project.ts`, `issue.ts` (create with numbering batch, update with change-set diff, `getIssueByIdentifier`, list by team/project), `comment.ts`, and `audit.ts` (query-builder variant + entity timeline).
- **Actions** colocated in `app/` and thin: validate (zod in `features/<domain>/schemas.ts`), delegate to the DAL, `refresh()`, and return `{ ok } | { error, fieldErrors }`.

## Movement 3 — UI: the shell fills in

**Routes** (blueprint §10.4–10.6 kept; static segments under `[workspaceSlug]` don't touch the root reserved-slug list):

```text
[workspaceSlug]/
  teams/[teamKey]/            → redirect to issues
  teams/[teamKey]/issues/     → team issue list (grouped by state category)
  projects/                   → project list
  projects/[projectId]/       → project overview + its issues
  issues/[issueKey]/          → issue detail (canonical deep link)
```

- `params` is awaited inside Suspense on every route (architecture rule 3).
- Not-found on a missing team, project, or issue is handled through the fixed 0.2 path.
- Each new route group gets its own `not-found.tsx` **at the page level**, so the right copy renders.

**Sidebar:**

- Below Home/Members: a **Teams** group, one collapsible item per team (Issues), and a **Projects** item.
- Built from registry primitives: `Sidebar*` and `Collapsible`. Add `collapsible` via the shadcn CLI if it is absent.

**Issue list:**

- Dense rows: identifier, priority icon, title, labels, assignee avatar, due date. Grouped by workflow state in category order.
- Every row is a link to the canonical detail page.

**Issue detail:**

- Title and description, edited inline with explicit save.
- Properties sidebar: state, priority, assignee, labels, estimate, due date, project, parent.
- Sub-issues list with "Add sub-issue".
- Timeline: events + comments, with a comment composer.

**Create:**

- A "New issue" dialog from the header's reserved right zone. Team preselected from context.
  - The dialog needs teams, states, labels, members, and projects. Loading them into the layout would tax every page in the workspace. Decision **[J]**: the dialog content is a **server-loaded island inside its own Suspense** that only resolves when opened — a dialog that renders nothing until expanded, matching the layout's existing boundary pattern. It resolves, never fetches client-side (DAL is server-only).
- Projects get a create dialog on `/projects`; a team gets its create dialog from the sidebar Teams group header, admin-only and hidden for members (no dead UI).

**States:**

- Empty, loading (layout-matched skeleton), error with retry, and not-found for every surface — the 002 bar.
- "No issues yet" and "no results" are distinct states (blueprint §12.4).

**Craft bar (owner standards):**

- Consistent density across list, detail, and sidebar.
- Hover surfaces leave breathing room around icons; no icon flush against a hover edge.
- **Circular avatars for people, square tiles for workspaces and teams.**
- Priority and state icons sized and aligned on a shared grid.

**Lookup order:** reuse → shadcn registry CLI → custom last. Zero raw `<button>`/`<input>` outside primitives, verified by a scan at each commit boundary.

## File/folder structure (target, after 003)

Legend: `+` new · `~` modified · unmarked = unchanged, shown for orientation. Generated files (`db/schema/auth.ts`, `drizzle/meta/*`) are never hand-edited.

```text
drizzle/
├── 0000_blushing_hydra.sql
├── 0001_same_masque.sql
├── + 0002_<generated>.sql            # work-graph tables, enums, composite FKs, audit entity index
└── meta/                             # ~ snapshots + journal (drizzle-kit)

scripts/
└── + backfill-work-graph.ts          # idempotent: team_settings keys, 5 states/team, 3 workspace labels
                                      # (run after db:migrate; doubles as the orphan-team repair tool)

src/
├── app/(workspace)/[workspaceSlug]/
│   ├── ~ layout.tsx                  # header right zone: "New issue"
│   ├── page.tsx
│   ├── not-found.tsx
│   ├── ~ settings/members/page.tsx   # passes workspace teams to the invite form (team picker, 0.3)
│   ├── + teams/
│   │   ├── + actions.ts              # createTeam (admin) → auth.api.createTeam + key
│   │   └── + [teamKey]/
│   │       ├── + page.tsx            # redirects to issues
│   │       ├── + not-found.tsx
│   │       └── + issues/page.tsx     # team issue list, grouped by state category
│   ├── + projects/
│   │   ├── + page.tsx                # project list + create
│   │   ├── + actions.ts              # createProject, updateProject, archiveProject
│   │   └── + [projectId]/
│   │       ├── + page.tsx            # overview + project issues
│   │       └── + not-found.tsx
│   └── + issues/
│       ├── + actions.ts              # createIssue, updateIssue, deleteIssue, createComment, deleteComment
│       └── + [issueKey]/
│           ├── + page.tsx            # canonical issue detail (ENG-123)
│           └── + not-found.tsx
│
├── components/shadcn-ui/
│   ├── + collapsible.tsx             # via shadcn CLI (sidebar team tree)
│   └── + alert-dialog.tsx            # via shadcn CLI (delete confirmations)
│
├── data/                             # server-only DAL
│   ├── auth.ts
│   ├── ~ workspace.ts                # getWorkspaceBySlug fix (0.2); team reads move out
│   ├── ~ audit.ts                    # + auditEventInsert (batchable), entity timeline
│   ├── + team.ts                     # getWorkspaceTeams (+key), requireTeamByKey, bootstrapTeam
│   ├── + workflow.ts                 # states per team, default state
│   ├── + label.ts
│   ├── + project.ts
│   ├── + issue.ts                    # numbering batch, change-set updates, getIssueByIdentifier
│   └── + comment.ts
│
├── db/
│   ├── index.ts
│   ├── + seed.ts                     # pure query builders for team bootstrap — no server-only, shared by hooks + backfill script
│   └── schema/
│       ├── auth.ts                   # generated — untouched
│       ├── ~ audit.ts                # + (organization_id, entity_type, entity_id, created_at) index
│       ├── ~ index.ts                # barrel exports new modules
│       ├── + team-settings.ts        # key, last_issue_number
│       ├── + workflow.ts             # workflow_state_category enum, workflow_state
│       ├── + label.ts
│       ├── + project.ts              # project_status enum, project
│       ├── + issue.ts                # issue, issue_label, issue_relation (+ relation enum)
│       └── + comment.ts
│
├── features/
│   ├── + activity/
│   │   └── + describe-event.ts       # humanizer extracted from activity-feed — shared by workspace feed + issue timeline
│   ├── workspace/
│   │   ├── components/
│   │   │   ├── ~ activity-feed.tsx   # uses shared describe-event
│   │   │   ├── ~ sidebar-nav.tsx     # + Teams group (collapsible per team) + Projects
│   │   │   ├── ~ invite-member-form.tsx  # + team picker (0.3)
│   │   │   └── …                     # switcher, user-menu, sidebar, breadcrumb unchanged
│   │   └── schemas.ts                # inviteMemberSchema changes inside here (+ teamId)
│   ├── + team/
│   │   ├── + components/create-team-dialog.tsx
│   │   ├── + team-key.ts             # key derivation — shared by hook (server) and form preview (client)
│   │   └── + schemas.ts
│   ├── + issue/
│   │   ├── + components/
│   │   │   ├── + create-issue-dialog.tsx
│   │   │   ├── + issue-list.tsx / issue-row.tsx
│   │   │   ├── + issue-properties.tsx    # state, priority, assignee, labels, estimate, due, project, parent
│   │   │   ├── + sub-issue-list.tsx
│   │   │   ├── + issue-timeline.tsx      # events + comments
│   │   │   ├── + comment-composer.tsx
│   │   │   ├── + priority-icon.tsx
│   │   │   └── + state-icon.tsx
│   │   ├── + constants.ts            # priority scale, estimate scale
│   │   └── + schemas.ts
│   ├── + project/
│   │   ├── + components/ (create-project-dialog, project-list, project-status-badge)
│   │   └── + schemas.ts
│   └── + label/
│       └── + components/ (label-badge, label-picker)
│
├── lib/
│   ├── ~ auth.ts                     # afterCreateTeam bootstrap, beforeDeleteTeam guard, label seed, ac/roles
│   ├── ~ auth-client.ts              # ac/roles mirrored on organizationClient
│   ├── + permissions.ts              # createAccessControl: defaults merged + project/issue/label/comment
│   └── ~ email.ts                    # surface Resend { error } (0.1)
│
└── emails/, hooks/, env.ts           # unchanged
```

Two judgment calls in this layout:

- **`features/activity/`:** the humanizer gets its own feature module because two features now consume it. Keeping it inside `workspace/` would make `issue/` depend on another feature's component file. **[J]**
- **One `issues/actions.ts` for all issue and comment mutations:** the "New issue" dialog opens from any route. Comments belong to the issue route, so they stay with it rather than getting a separate `comments/` segment that has no page. **[J]**

## Movement 4 — verification gates

- [ ] `bunx biome check` (2.6.10 — **never `npx biome`**), `tsc --noEmit`, `next build` green at every commit boundary
- [ ] `db:generate` SQL inspected before migrate; migration + backfill reproducible on Neon; backfill re-run is a no-op
- [ ] 0.2 browser check: cross-tenant URL → not-found UI (not error boundary); simulated DB failure → error boundary
- [ ] Browser: create team (admin) → create project → create issue → keys increment per team (`ENG-1`, `ENG-2` vs `DES-1`) → visible in activity
- [ ] **Concurrency probe:** N parallel `createIssue` calls on one team yield exactly `1…N`, no duplicates, no gaps; a forced-failure insert leaves no gap
- [ ] Integrity probes: cross-team `state_id`, cross-workspace `project_id`/`parent_id`/label are rejected **by the database**; `removeTeam` on a team with issues fails with the honest message
- [ ] Cross-tenant probe extended: user B cannot read team/project/issue of workspace A — by URL and by action (crafted POST with A's ids)
- [ ] Member vs admin probe: member cannot create teams (control hidden **and** action rejected)
- [ ] Comments render in the issue timeline with correct actor attribution; deleted-user actor degrades to "A former member"
- [ ] Invite round-trip (0.1) with team assignment (0.3)
- [ ] No dead UI — every visible control works or honestly explains

## Explicitly deferred (do not build)

- Cycles, triage (state category exists, no state seeded), milestones — Phase 4
- Views/saved filters, notifications, search, command palette, bulk ops, board + `rank` — Phase 3
- Workflow-state customization UI, team-key editing, team self-join/leave, private teams
- Issue relationships UI (schema only), re-parenting, move-issue-to-team (requires renumbering + identifier history)
- Label groups, issue types as a field, project keys, project–team join (pending D10)
- File attachments, rich text/markdown rendering, threaded comments, issue trash/restore
- Test infrastructure — **owner decision (2026-12-08): deferred to a later spec.** This overrides 002's "mandatory before the work-graph phase". 003 is verified by the manual probes in Movement 4; the concurrency and cross-tenant probes stay mandatory gates. Acknowledged debt.

## Audit log — the pre-implementation audit (2026-12-08)

The revised spec above incorporates the audit. Nothing below remains unfixed. Probes ran in a single transaction that was **rolled back** — the shared DB is unchanged.

**Runtime probe 1 (Neon PG 18.7, temp tables replicating the FK design):**

- Counter: `UPDATE … RETURNING` then `INSERT` with a subquery in the same transaction → insert gets the incremented value. A missing `team_settings` row fails loudly (NOT NULL violation), not silently.
- Cross-team `state_id`, cross-workspace `team_id`/`parent_id` → all rejected by the database.
- Sub-issue in a _different team of the same workspace_ → allowed, as Linear does.
- Composite `ON DELETE SET NULL` nulls the **whole** tuple → fails on `NOT NULL organization_id` → the original D4 design was broken. Replaced with `NO ACTION` + detach-in-batch.
- `SET NULL (parent_id)` (PG 15+) works in SQL, but Drizzle 0.45 can't express it.
- Delete team **with** issues → blocked by FK, even after `team_settings` cascade tries to remove the row. Delete team **without** issues → succeeds, states cascade.
- **Workspace deletion cascades through all paths in one statement** under NO ACTION.
- `NULLS NOT DISTINCT` duplicate detection works, but the constraint form can't take `lower(name)`.

**Runtime probe 2 (replacement designs):** partial expression unique indexes for labels (workspace vs team, case-insensitive), cross-workspace `issue_label` rejected by composite FK, same-workspace accepted, parent delete blocked while children exist, **detach-then-delete in one transaction succeeds**, join rows cascade with the issue.

**Dist verification additions:**

- `better-auth/api` exports both `APIError` and `isAPIError` publicly (used in the 0.2 fix).
- `auth.api.hasPermission` accepts an explicit `organizationId` but **falls back to active org** when omitted (`organization.mjs` L59) → the always-pass rule in D15.
- `getFullOrganization` caps members at `membershipLimit` (default 100, `adapter.mjs` L456) → the direct `member`-table queries in D12.
- `refresh` is exported by the installed `next/cache` (`revalidate.d.ts`).
- Drizzle 0.45: `uniqueIndex().on(…SQL…).where(sql…)` (partial expression indexes), but no `nullsNotDistinct` on index builders and no column-list `SET NULL`.
- `generatedAlwaysAs` exists as a fallback but was not needed.

## Owner decisions needed before implementation

| #     | Decision                                                                               | Recommendation                                  |
| ----- | -------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 0.1   | Resend: verify a domain vs. owner-address-only round-trip                              | Verify a domain if one is available             |
| 0.4   | Delete orphan `General` team in `prism-test`                                           | Yes                                             |
| D3    | Team membership not an access boundary; all teams in sidebar; team creation admin-only | Accept                                          |
| D5    | No issue `type` field; seed Bug/Feature/Improvement labels                             | Accept                                          |
| D6    | Estimates: fixed Fibonacci now vs. defer                                               | Fibonacci now                                   |
| D10   | Projects workspace-scoped (teams derived) vs. `project_team` now                       | Workspace-scoped                                |
| D13   | Comment delete-own in v1                                                               | Include delete; defer edit                      |
| D14   | Issue hard delete (confirm) vs. soft delete                                            | Hard delete                                     |
| Tests | Manual probes for 003 vs. test harness first                                           | **Decided: tests later; manual probes for 003** |

## Risks

- **Scope:** still the largest phase so far. Commit boundaries are Movement 0 → schema + backfill → DAL + actions → UI per surface (team list, issue detail, projects). If a boundary balloons, split the spec.
- **Numbering:** correctness rests on one batch shape. The concurrency probe is the gate; if Neon HTTP batching ever behaves otherwise, the fallback is a per-request WebSocket `Pool` transaction (Neon-documented). No other part of the design changes.
- **Plugin non-atomicity:** team bootstrap can orphan a team on hook failure. Mitigated by the idempotent backfill/repair and the inner-join visibility rule (D1).
- **Docs/runtime drift:** better-auth's `defaultTeam` and the `APIError.status` type are both undocumented runtime facts that bit us. Any new plugin interaction gets a dist read before code.

## Sources

### Installed packages (runtime truth)

- `better-auth@1.7.29` — `dist/plugins/organization/routes/crud-org.mjs` (default team L106-136, non-member side effect L369-371), `routes/crud-team.mjs` (team endpoints, permissions, hooks, last-team guard), `routes/crud-invites.mjs` (team join on accept L296-318), `access/statement.mjs` (default role matrix), `types.d.mts` (`defaultTeam`, limits).
- `@better-auth/drizzle-adapter@1.7.29` — `dist/index.mjs` L565 (`transaction` defaults false).
- `better-call` — `dist/error.mjs` L102-111; runtime check: `APIError.status === "FORBIDDEN"` (string), `statusCode === 403`.
- `drizzle-orm@0.45.4` — `neon-http/session.js` L117-133 (batch → Neon transaction), L151-153 (no interactive transactions); `pg-core` `.d.ts` for `foreignKey`, `nullsNotDistinct`, partial index `where`, `check`, `pgEnum`, `AnyPgColumn`.
- `resend` — `dist/index.mjs` (`{ data, error }` return convention).
- Live Neon (read-only): PG 18.7, read committed; row counts and team listing in R.1.

### Next.js 16.5 — bundled docs (`node_modules/next/dist/docs/`)

- `app/api-reference/functions/not-found.md` — after-streaming behavior, try/catch swallowing, `unstable_rethrow`.
- `app/api-reference/file-conventions/not-found.md` — 200 after streaming + noindex; boundary placement.
- `app/getting-started/project-structure.md` §Component hierarchy — boundaries wrap children, not their own layout.
- `app/getting-started/error-handling.md` — expected errors as return values.
- `app/guides/server-actions.md` — security checklist, choosing `refresh`/`updateTag`/`revalidatePath`.
- `app/api-reference/functions/refresh.md` — Server-Action-only route re-render without cache invalidation.
- Carried from 002: `app/guides/data-security.md` (DAL, DTOs, IDOR).

### Better Auth — official docs v1.7

- <https://better-auth.com/docs/plugins/organization.md> (via <https://better-auth.com/docs/llms.txt>, the v1.7 line) — teams config, team hooks (`afterCreateTeam` for default team resources), `teamId` on invitations, Custom Permissions / `createAccessControl` merge warning. `defaultTeam` is absent from these docs (dist-only).

### Database

- PostgreSQL — <https://www.postgresql.org/docs/current/transaction-iso.html> (read committed concurrent-update semantics), <https://www.postgresql.org/docs/current/ddl-constraints.html> (NO ACTION vs RESTRICT, partial unique indexes).
- Neon — <https://neon.com/docs/serverless/serverless-driver> (HTTP default; WebSockets only for interactive transactions; per-request Pool with `after()`).
- Drizzle — <https://orm.drizzle.team/docs/connect-neon> (neon-http vs neon-serverless), <https://orm.drizzle.team/docs/transactions>; site documents v1 — cross-checked against installed 0.45.4 dist.

### Email

- Resend — <https://resend.com/docs/api-reference/errors> (`resend.dev` sends only to the account owner, 403 `validation_error`).

### Product practice

- Linear — <https://linear.app/docs/conceptual-model.md>, <https://linear.app/docs/teams.md> (default team same name, identifier editable, team creation restriction, cross-team sub-issues), <https://linear.app/docs/projects.md> (multi-team, lead team, `P-TEAM-n`, one project per issue), <https://linear.app/docs/issue-property.md> (status categories and defaults, priority set, labels/groups, relations, estimate scales), <https://linear.app/docs/parent-and-sub-issues.md> (inheritance), <https://linear.app/switch/jira-guide> ("infinite nesting").
- Plane — <https://docs.plane.so/core-concepts/issues/states> (five state groups + triage; group drives behavior), <https://docs.plane.so/work-items/overview> (project-scoped identifiers — the model we are _not_ following).
