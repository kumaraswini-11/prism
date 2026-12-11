# 005 — Release Shape: Cycles, Projects, Settings, Workspace Home

**Status:** implementation-ready — scope owner-approved, dist-verified 2026-12-09. This spec **supersedes its own earlier scaffold** (which planned triage/milestones/backlog-surface/dependencies/workload — all now cut or deferred by owner decision) and replaces the blueprint phase ordering for the release slice.
**Predecessor:** `004-execution-ux.md` (complete — verification gates all pass, commit `06020e6`)
**Reference:** `docs/blueprint.md` — long-term vision. Where this spec and the blueprint disagree, **this spec wins for v1** — it is the later, owner-confirmed decision.

> Discipline inherited from 001–004: verify against official docs before
> building, no commits without owner review, no dead UI, honest states
> everywhere, measure scale rather than assume it.

## Objective

Give Prism a **complete, releasable shape**. Not more breadth — closure.
When this spec finishes, every visible area of the product is finished
rather than half-present, and the product can be put in front of real
users as v1: a fast multi-tenant tracker with workspaces, teams, cycles,
projects, and honest administration.

The owner's framing, verbatim intent: _complete all the outer-side things
first so the project has some shape to release._

---

## ⛔ DECIDED NOT TO BUILD — owner-cut scope, binding for v1

**This section exists so that any future implementer — human or AI — does
not re-add these. These are not "forgotten" and not "missing". Each was
evaluated and deliberately cut or deferred by the owner. Do not build them
in v1. Do not add menu items, placeholders, or "coming soon" UI for them.
If you believe one is needed, stop and ask the owner first — never just build it.**

| Cut / deferred item                                  | Why it was cut                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Triage inbox / triage screens                        | Backlog/triage are workflow STATES, not screens. Triage UI returns only with forms/intake, post-release |
| Backlog as separate page/menu item                   | It is the `backlog` state — filter the Issues screen. Nothing to build                                  |
| Ranked backlog surface                               | Same — ordering + state filter already deliver this                                                     |
| Table view (as separate view)                        | The list IS the table — rows with columns. Pure duplication                                             |
| Calendar view                                        | Low real usage; only useful with religious due-date discipline. Post-release at earliest                |
| Timeline / Gantt view                                | A project-roadmap concern, not team execution. Post-release                                             |
| Milestones                                           | Real modeling complexity, doesn't change release shape (S5). Post-release candidate                     |
| Dependencies UI (blocks/blocked-by)                  | Schema exists from 003 by design; UI deferred. Post-release                                             |
| Workload view                                        | Distribution analytics — Phase 6 material                                                               |
| More filter types beyond the existing five + `cycle` | Filters are sufficient by owner decision — more types = more clutter                                    |
| More sidebar items per team                          | Team sidebar = exactly `Issues` + `Cycles`. Nothing else, ever, in v1                                   |
| Notifications/inbox, mentions, attachments           | Phase 5 — post-release                                                                                  |
| Reports/analytics, goals                             | Phase 6 — post-release                                                                                  |
| Integrations, public API, webhooks                   | Phase 7 — post-release                                                                                  |
| Billing, SSO, enterprise                             | Phase 8 — post-release                                                                                  |
| Workspace-level MFA enforcement                      | User-level TOTP MFA shipped by later owner decision; enforcement/policy remains enterprise post-release |
| **AI features, MCP**                                 | Owner-locked as the LAST lane, only after the non-AI product is stable                                  |

---

## Movement R — already done differently: the brainstorm IS the research

This spec's scoping came from an evidence-backed audit of the tree
(004 §A.1, §A.2) plus the owner brainstorm. Key findings:

1. **Most "features" inside a team are the same data in different lenses.**
   Issues, board, backlog, triage = one pile of issues with different
   filters — not four systems. Only cycles are genuinely new data.
2. **Backlog already exists** — it is the `backlog` workflow-state category
   seeded per team in 003. "See the backlog" = filter by state. No UI to build.
3. **Tasks are not missing** — reference projects say "task", Prism says
   "issue"; same concept, and Prism's is already richer. Vocabulary stays
   "issue" — cosmetic rename available anytime, non-blocking.
4. **Reference projects show many views partly because clones show off.**
   Two great views beat five mediocre ones.

### Scope locks — owner decisions, binding for v1

| #   | Decision                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | **Team sidebar = exactly two items: `Issues` and `Cycles`.** Nothing else.                                                                      |
| S2  | **Views = list + board only.** Table/calendar/timeline cut or deferred (see table above).                                                       |
| S3  | **Backlog and triage are states, not screens.** No menu items, no dedicated pages in v1.                                                        |
| S4  | **Filters sufficient as-built** + exactly one addition with cycles: `cycle`. Nothing more.                                                      |
| S5  | **Milestones cut from v1.**                                                                                                                     |
| S6  | **Build order: Cycles → Projects → Settings → Workspace home LAST.** Home is a mirror of the others; building it first means building it twice. |
| S7  | **Triage UI deferred entirely** — the enum category stays; a triage state seeds only when intake/forms exist post-release.                      |
| S8  | **Tests + scale fix are the release gate** — Movement 4, not optional.                                                                          |

---

### R verification addendum — dist-checked 2026-12-09, binding facts

The endpoints Movement 2 depends on were verified in installed better-auth
**1.7.29** dist (`plugins/organization/routes/`), not from memory:

| Assumption in this spec                | Verified reality                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `updateMemberRole` exists              | ✅ present in `crud-members.mjs`                                                                                                                                                                                                                                                                                                    |
| `removeMember` exists                  | ✅ present                                                                                                                                                                                                                                                                                                                          |
| last-owner protection is plugin-native | ✅ CONFIRMED — three distinct guards (leave / remove / role-change) throwing `YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER` / `..._WITHOUT_AN_OWNER`. UI surfaces these errors honestly; no custom guard needed                                                                                                              |
| cancel invitation                      | ✅ present in `crud-invites.mjs`                                                                                                                                                                                                                                                                                                    |
| **resend invitation**                  | ⚠️ **NO separate endpoint exists.** Resend = call `createInvitation` again with body param `resend: true` (re-uses the pending invitation and re-sends mail). Without it, re-inviting throws `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION`. Alternative: org option `cancelPendingInvitationsOnReInvite`. Implement the param form |
| role equality checks                   | ⚠️ **Roles are comma-separated lists in 1.7.x** — the plugin itself uses `parseRoleList` everywhere. Prism equality checks (`role === "admin"`) are latent bugs wherever a user holds multiple roles; the debt-sweep item is confirmed real, fix with list-parsing everywhere                                                       |

**Current-state inventory (verified, not assumed):**

- Settings routes: ONLY `members/` exists — workspace/teams/labels/workflow
  surfaces are genuinely absent. Movement 2 is greenfield, no duplication risk.
- Project page exists but minimal: name, description, archive toggle, issue
  list. No editing, no progress, no updates, no lead/dates display. Movement 1
  extends an existing shell — compose into it, don't rebuild the route.
- Cycles: fully greenfield — zero cycle data concepts in the codebase.
- Tests: zero test files, no test script. Movement 4 starts from nothing.
- `team_settings` is the proven anchor: 1:1 with plugin team, holds the issue
  counter ("one row, one lock target for numbering" per its own schema
  comment). Cycle cadence config lands here as new columns; cycle numbering
  reuses the same batch-lock pattern. No new tenancy invention needed.

### Owner-approved implementation addendum — 2026-12-11

These later owner decisions supersede the older scaffold text above; the rest
of the release shape and the Movement 4 release gate remain binding:

1. **User-level TOTP MFA is implemented** with encrypted secrets, backup
   codes, trusted-device sign-in, `/two-factor`, and audit events. The deferred
   enterprise lane now means workspace/organization MFA enforcement and
   policy — not the already-shipped account-level authenticator flow.
2. **Account settings are route-based outside workspace settings**:
   `/settings/account/profile` and `/settings/account/security`. Appearance is
   part of Profile rather than a separate tab.
3. **Workflow configuration lives inside the owning team's settings drilldown**
   (`settings/teams/[teamKey]`), not as a separate top-level workspace-settings
   tab. This matches the data model: workflow states are team-owned.
4. **Workspace settings navigation is visible to every workspace member** while
   every mutating control remains permission-gated. This is deliberate product
   transparency and matches member-level label create/update capability; nav
   visibility is never the security boundary.
5. **Role permissions are fixed and read-only in v1.** The Members surface may
   explain owner/admin/member capabilities, but custom roles and permission
   editors remain enterprise expansion, not v1 scope.

---

## Movement 0 — Cycles (finishes the teams section forever)

The only genuinely new data concept in team scope.

### Data model (design direction — verify against Drizzle/PG at implementation)

```text
cycle
  id, organization_id, team_id         — composite tenancy FKs like issue (D12 pattern)
  name / number                        — per-team counter, same batch pattern as issue numbering
  starts_on, ends_on                   — date, validated start < end
  status                               — upcoming | active | completed
  created_at, updated_at

issue.cycle_id                         — nullable; null = no cycle
team_settings cycle config             — cadence (1/2/3/4 weeks), auto-create on/off
```

### Behavior

- **Cycle screen per team**: progress bar (done/total by count — honest),
  its issues in the existing list/board with the cycle filter pre-applied.
  Reuse existing rendering — no new machinery.
- **Assign to cycle**: field on issue detail + create dialog; `cycle` joins
  the filter bar and URL contract (S4).
- **One active cycle per team** — the Linear model, enforced in the write path.
  - **Activation is manual, always.** Nothing clock-driven exists in v1: an
    `upcoming` cycle NEVER auto-becomes active when its start date passes, and
    no read path may mutate cycle status — the overdue nudge is read-only
    display logic. Activation/completion happen only through explicit user
    actions in the write path. This is what keeps date arithmetic out of the
    product entirely in v1.
- **Rollover** (the correctness-critical piece — research preserved from the
  earlier scaffold):
  - **v1 model: explicit "complete cycle" action — LOCKED.** Completing cycle N
    moves unfinished issues into cycle N+1 in ONE batched write with audit
    events — same discipline as issue writes. No background jobs exist in v1 —
    everything user-triggered.
  - **No-N+1 rule (pinned, no implementer guessing):** if cycle N+1 does not
    exist yet, completion CREATES it from the team's cadence config as part of
    the same batched write — regardless of the auto-create setting (that flag
    governs whether upcoming cycles appear ahead of time, never whether
    completion works). If cadence config is absent entirely, completion is
    blocked with an honest error pointing at team cycle settings — unfinished
    issues NEVER silently fall back to no-cycle.
  - **Overdue detection is read-only**: an active cycle past its end date
    surfaces an honest "ends X days ago — complete it" nudge. No automatic
    mutation on read in v1.
  - Lazy-on-read auto-advance and scheduled jobs are post-release job-
    infrastructure territory (blueprint §8.5) — explicitly NOT v1.
  - **Timezone warning (kept from scaffold research):** cycle boundaries are
    team-local-time concepts. Because v1 rollover is user-triggered rather
    than clock-triggered, naive date math cannot corrupt anything — but
    starts_on/ends_on are stored as dates, never datetimes, so no timezone
    conversion enters the arithmetic at all. If lazy/scheduled automation
    ever lands post-release, DST correctness becomes a hard gate again.
- **Not in cycles v1**: capacity planning, velocity, burndown, cycle reports
  (Phase 6 material).

---

## Movement 1 — Projects, completely

```text

✓ edit everything: name, description, status, lead, start/target dates
✓ project page: real progress — computed from its issues, never stored
✓ project updates: lead posts short status notes with a health marker
  (on track / at risk / off track) — newest pinned, history kept
✓ archive/unarchive exists; add delete with the same honest-confirm pattern
  as issues (issues are detached, never cascade-deleted — verify FK shape)

```

### project_update table

```text
id, organization_id, project_id (composite FK), author_id (set null),
health enum (on_track | at_risk | off_track), body (plain text, D13),
created_at
```

Audit events on create/update/delete of both projects and updates — the
established atomic-batch pattern.

**Not in projects v1**: milestones (S5), analytics/charts, attachments,
project–team join (D10 workspace-scoped — unchanged).

---

## Movement 2 — Settings, completely

The administration layer that makes the product honest. **Verify every
better-auth endpoint in `dist` before use** — docs/runtime drift has burned
this repo twice already.

### 2.1 Members (the big one — currently invite-only, read-only after)

- change member role (`auth.api.updateMemberRole`, explicit organizationId);
- remove member (`auth.api.removeMember` — last-owner protection is
  plugin-native, verify the error surfaces honestly);
- cancel pending invitation; resend invitation **via `createInvitation`
  with `resend: true` — no dedicated endpoint exists (verified, see addendum)**;
- permission-gated UI — controls render only for permitted roles, never dead.
  Role checks use list-parsing (`parseRoleList` semantics), never equality —
  roles are comma-separated in 1.7.x (verified, see addendum).

### 2.2 Workspace

- rename workspace; change slug (reserved-slug denylist applies; warn that
  old links break honestly);
- danger zone: leave workspace (non-owner), delete workspace (owner,
  typed-confirm). Verify plugin deletion semantics/cascade before wiring.

### 2.3 Teams

- rename team; edit key (read-time identifiers make this safe — D1 payoff);
- archive/delete with the existing issue-count guard. Archive is a
  deactivation lifecycle, not a legal freeze: archived teams leave active
  navigation/pickers and cannot receive new issues or cycles, while existing
  work and configuration remain accessible for cleanup and unarchive;
- manage team membership (add/remove — plugin endpoints, verify in dist).

### 2.4 Labels

- create/edit/delete workspace labels and team labels (name + color);
- deletion detaches from issues (verify `issue_label` FK cascade);
- case-insensitive uniqueness conflicts surface as form errors, not crashes.

### 2.5 Workflow states

- rename, recolor, reorder existing states; add states within a category
  (the "In Review" case — a `started`-category state);
- delete a state only when it has no issues AND is not the last state in
  its category — the pipeline must stay truthful;
- exactly one default per team — changing default is one batched write;
- **categories themselves stay fixed forever (D2 — locked, not re-opened).**

### 2.6 Account settings

- profile (name, avatar); change password; active sessions list + revoke
  others. better-auth provides the APIs — verify shapes in dist.
- 2FA/passkeys stay out — enterprise lane, post-release.

---

## Movement 3 — Workspace home: the real dashboard (LAST — S6)

A mirror of finished things, in four honest sections:

```text
┌──────────────────────────────────────────────────────────────┐
│ YOUR WORK           │ assigned to me, priority-ordered:      │
│                     │ overdue first, due-today, in-progress  │
│                     │ — capped window, links into My Work    │
├─────────────────────┬────────────────────────────────────────┤
│ CYCLES              │ active cycle per team: progress bar,   │
│                     │ days remaining, overdue-completion     │
│                     │ nudge when end date passed             │
├─────────────────────┼────────────────────────────────────────┤
│ PROJECTS            │ health dot from latest update +        │
│                     │ computed progress bar, target date     │
├─────────────────────┴────────────────────────────────────────┤
│ RECENT ACTIVITY     │ exists today — reuse, don't rebuild    │
└──────────────────────────────────────────────────────────────┘
```

- every number is real or absent — no decorative stats;
- empty states teach: new workspace → create-first-issue guidance;
- scale honesty: every section windowed (top N), links to the full surface.

---

## Movement 4 — Release gate (S8 — not optional)

Product scope is done before this starts; release waits for it.

1. **Test infrastructure lands** — recommendation from verification: **`bun test`**.
   Evidence: bun 1.4.5 is the package manager and runtime already; zero new
   dependencies; native TypeScript + tsconfig path-alias resolution; the
   critical-invariant suite below is DB/logic tests (tenancy, numbering,
   permissions, rollover) — no React component rendering required anywhere
   in it. Vitest earns its place only if component testing later enters
   scope. Verify the runner handles the Neon/drizzle async patterns on first
   test, fall back to vitest only on evidence. Then the critical invariant suite:
   - tenancy isolation: cross-workspace reads return nothing, writes rejected;
   - issue numbering: concurrent creates yield exactly 1…N, no dups, no gaps;
   - permission matrix: member/admin/owner against every action;
   - cycle rollover correctness; workflow-delete guards; label scope.
2. **Scale mitigation ships** — owner decision required, evidence in
   004 §A.2 (degradation point 500–1000 rows): windowing vs virtualization
   vs consolidation. Fractional keys are windowing-compatible by design —
   the probe finding. Pick, implement, re-measure against the same probe.
3. **Known-debt sweep** (each small, all recorded):
   - `sort` URL param: implement meaningfully or remove — nothing fake survives;
   - role-comma parsing standardized (some checks split, some use equality);
   - README accuracy pass (search-filter claim, verification claims);
   - spec status cleanup: 002/003/004 headers currently contradict commit history;
   - due-date input write behavior on the detail page.
   - **`notFound()` swallowed by the streamed-tree error boundary** (open since
     002): bad URLs and cross-tenant probes render the crash screen instead of
     the workspace not-found boundary. User-facing on a release candidate —
     diagnose against this Next.js version's streaming behavior, fix properly.
4. **CI extended**: tests join lint/typecheck/build in `.github/workflows/ci.yml`.
5. **Final manual pass**: keyboard-only core flows, no dead UI anywhere,
   empty/error states honest on every new screen.

---

## Verification gates

- [ ] `bunx biome check`, `tsc --noEmit`, `next build` green at every commit boundary
- [ ] Cycles: create → assign → filter → complete-with-rollover verified in browser AND in test
- [ ] One-active-cycle invariant probe (concurrent activation attempts)
- [ ] Rollover correctness probe — unfinished issues move exactly once, audit events correct
- [ ] Projects: progress computation correct against fixture data; health renders on home
- [ ] Members: role change, removal, cancel/resend verified in a two-user browser flow; last-owner removal blocked honestly
- [ ] Team key rename: old issues render new key immediately, no corruption (D1 payoff probe)
- [ ] Workflow: state deletion blocked with issues / as last-in-category; default swap atomic
- [ ] Home: every number traceable to source data; empty states honest
- [ ] Test suite green in CI; ordering probe re-run post-scale-mitigation
- [ ] No dead UI — every visible control works or honestly explains
- [ ] **Scope-guard check: nothing from the DECIDED-NOT-TO-BUILD table exists in the diff**

---

## Risks

- **Cycle rollover correctness** — batched write or nothing; a partial
  rollover corrupts planning truth. Test before ship, not after.
- **better-auth member endpoints** — verify in dist first (the discipline).
- **Scope creep in "completely"** — the checklists above ARE the definition
  of complete. Anything not listed is out; additions go through the owner.
- **Settings surface count** — five surfaces is a lot of small forms.
  Mitigation: shared form molecules already exist (004 refactor); compose,
  don't rebuild.

## Sources

- Internal: specs 001–004 and their audit logs; `docs/blueprint.md` §14;
  AGENTS.md architecture lock; 004 §A.2 scale probe evidence; the earlier
  005 scaffold's cycle/timezone research (preserved in Movement 0)
- better-auth organization plugin behavior — as verified in dist for 002/003,
  re-verified at implementation time per discipline
- Owner brainstorm (2026-12-09): sidebar simplification, view cuts,
  backlog/triage-as-states model, milestone cut, build order, release-shape goal

---

## Appendix — UI target sketch (⚠️ ESTIMATION ONLY)

**These are rough shape sketches, not final designs. Layout, wording, and
details WILL change during implementation when real components and honest
constraints win. They exist to communicate direction — never to be copied
pixel-for-pixel.**

### 1. The app shell at end of 005 — sidebar is minimal by design (S1)

```text

┌──────────────────────────────────────────────────────────────────────┐
│ ◇ Acme Inc ▾        │  Acme Inc / …            ⌘K Search   + New  ○AR│
│ 📥 My Work          ├──────────────────────────────────────────────────┤
│                     │                                                  │
│ TEAMS               │                                                  │
│ ⚙ Engineering ▾     │                MAIN CONTENT                      │
│   ├ Issues          │                                                  │
│   └ Cycles          │         (exactly TWO items per team —            │
│ 🎨 Design ▾         │          never more, S1)                         │
│   ├ Issues          │                                                  │
│   └ Cycles          │                                                  │
│                     │                                                  │
│ PROJECTS            │                                                  │
│ ▸ Mobile rewrite 🟡 │                                                  │
│ ▸ Q1 launch     🟢  │                                                  │
│                     │                                                  │
│ VIEWS               │                                                  │
│ ▸ Urgent this week  │                                                  │
│                     │                                                  │
│ Settings            │                                                  │
│ ○ Alex Rivera     ▾ │                                                  │
└──────────────────────────────────────────────────────────────────────┘

```

### 2. Team · Cycles screen (Movement 0)

```text

┌──────────────────────────────────────────────────────────────────────┐
│ Engineering · Cycles                          [+ New cycle]          │
├──────────────────────────────────────────────────────────────────────┤
│ ● Sprint 14 — ACTIVE   Dec 9 – Dec 20          ▓▓▓▓▓▓░░░░ 62%  3d left│
│   18 issues · 12 done · 4 in progress · 2 todo   [Open board] [List] │
│   ── ends soon: unfinished issues roll into Sprint 15 on completion  │
│   [Complete cycle]                                                   │
│                                                                      │
│ ○ Sprint 15 — upcoming Dec 23 – Jan 3          6 issues planned      │
│ ✓ Sprint 13 — completed                      ▓▓▓▓▓▓▓▓▓▓ 100%         │
├──────────────────────────────────────────────────────────────────────┤
│ OVERDUE VARIANT (honest nudge, no silent automation):                │
│ ● Sprint 14 — ACTIVE   ended 2 days ago        ▓▓▓▓▓░░░░░ 48%        │
│   ⚠ This cycle has ended. Complete it to roll 9 unfinished issues    │
│   into Sprint 15.                          [Complete cycle]          │
└──────────────────────────────────────────────────────────────────────┘

```

### 3. Issue detail gains exactly one new property (Movement 0)

```text

│ State      ◐ In Progress ▾  │
│ Priority   ▲ Urgent ▾       │
│ Assignee   👤 Alex Rivera ▾ │
│ Cycle      Sprint 14 ▾      │  ← the ONLY new field (S4: joins filters too)
│ Estimate   3 points ▾       │
│ Due date   Dec 15 ▾         │

```

### 4. Project page, complete (Movement 1)

```text

┌──────────────────────────────────────────────────────────────────────┐
│ Mobile rewrite                        ◐ In progress ▾   [Edit] [⋯]   │
│ Lead: 👤 Maria    Dec 1 → Jan 30                                     │
│ ▓▓▓▓▓▓▓▓▓░░░░░░░░░ 45% — computed live from 18/40 issues             │
├──────────────────────────────────────────────────────────────────────┤
│ LATEST UPDATE                                  🟡 At risk · Dec 8    │
│ 👤 Maria: "Auth done, payments slipped a week — watching scope"      │
│ [Post update]                            history (4 updates) ▸       │
├──────────────────────────────────────────────────────────────────────┤
│ ISSUES  [same list/board as everywhere, filtered to this project]    │
│ ◐ ENG-131 API rate limiting      👤AR  █ orange                      │
│ ○ ENG-144 Onboarding perf        👤—   █ red                         │
└──────────────────────────────────────────────────────────────────────┘

```

### 5. Settings (Movement 2) — one settings home, five honest surfaces

```text

┌──────────────────────────────────────────────────────────────────────┐
│ Settings                                                             │
│ ┌───────────────┬──────────────────────────────────────────────────┐ │
│ │ Workspace     │  (selected surface renders here)                 │ │
│ │ Members       │                                                  │ │
│ │ Teams         │  MEMBERS example:                                │ │
│ │ Labels        │  ┌────────────────────────────────────────────┐  │ │
│ │ Workflow      │  │ 👤 Maria K    <maria@acme.com>   [Admin ▾][⋮]│  │ │
│ │               │  │ 👤 John D     <john@acme.com>    [Member ▾][⋮]│  │ │
│ │ Account       │  │ ⋯ = remove member (confirm, owner-protected)│  │ │
│ │ (you)         │  │ Pending: <sam@acme.com> [Resend] [Cancel]    │  │ │
│ └───────────────┴──────────────────────────────────────────────────┘ │
│                                                                      │
│  LABELS:        🏷 Bug [edit]  🏷 Feature [edit]  [+ New label]       │
│  WORKFLOW:      Backlog·Todo·In Progress·[+ In Review]·Done·Canceled │
│                 each: rename, recolor, reorder — categories fixed    │
│  WORKSPACE:     name, slug (⚠ breaks old links), danger zone         │
│  ACCOUNT:       profile, change password, active sessions            │
└──────────────────────────────────────────────────────────────────────┘

```

### 6. Workspace home — the finished dashboard (Movement 3, built LAST)

```text

┌──────────────────────────────────────────────────────────────────────┐
│ Good morning, Alex                                                   │
├───────────────────────────┬──────────────────────────────────────────┤
│ YOUR WORK                 │ CYCLES                                   │
│ ⚠ 1 overdue               │ ● Sprint 14  ▓▓▓▓▓▓░░░░ 62%   3d left    │
│   ENG-142 Fix login loop  │   6 unfinished — rolls to Sprint 15      │
│ ● due today               │                                          │
│   ENG-138 Kanban polish   ├──────────────────────────────────────────┤
│ ◐ in progress (3) ▸       │ PROJECTS                                 │
│                           │ 🟡 Mobile rewrite  ▓▓▓░░ 45%  Jan 30      │
│ all of these are real,    │ 🟢 Q1 launch       ▓▓▓▓░ 70%  Feb 15      │
│ capped windows — links    │                                          │
│ into the full surfaces    │                                          │
├───────────────────────────┴──────────────────────────────────────────┤
│ RECENT ACTIVITY                                                      │
│ 👤 Maria completed ENG-131 · 2h    ⚙ ENG-138 → In Review · 4h        │
└──────────────────────────────────────────────────────────────────────┘

```

### What this sketch deliberately does NOT show

No triage menu, no backlog menu, no inbox bell, no calendar/timeline/table
tabs, no milestones UI, no reports section — consistent with the
DECIDED-NOT-TO-BUILD table. If a future revision adds any of them, the
owner approved it explicitly, in writing, first.
