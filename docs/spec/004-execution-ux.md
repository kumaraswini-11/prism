# 004 — Execution UX: Board, Ordering, Filters, My Work, Command Palette

**Status:** complete — verification gates passed, commit `06020e6`
**Predecessor:** `003-core-work-graph.md`
**Reference:** `docs/blueprint.md` §14 Phase 3 — reference, not scripture. Official docs and measured practice win conflicts.

> Discipline inherited from 001/002/003: verify against official docs before
> building, research before planning details, no commits without owner
> review, no dead UI, honest states everywhere.

## Objective

Core workflows feel fast and reliable: work is visible in dense lists and a
real board, ordering is correct and persistent, filtering is instant, every
user has a personal work surface, and keyboard access is real — not
decorative. Pages become production-quality rather than demo-quality.

---

## Movement R — research FIRST, revise this spec, then build (mandatory)

- [x] R.1 current state inventoried — what already exists vs blueprint Phase 3
- [x] R.2 practice evaluation written into spec
- [x] R.3 official docs verified, citations added
- [ ] R.4 spec revised — owner reviewed before implementation begins

### R.1 Where we stand — build only the gap

Blueprint Phase 3 items **already delivered ahead of schedule** in 002/003 —
verify, then exclude from scope:

- application shell, workspace/team/project navigation ✓
- polished empty/error/loading states (the audited 002 bar) ✓
- issue detail page with activity timeline ✓ (panel variant unverified)

**The real gap** (proposed scope — validate in R.1):

1. dense list/table upgrade of the issue list
2. board/Kanban per team
3. fractional ordering — drag persistence done correctly
4. filters (state/assignee/label/priority/project)
5. saved views v1
6. My Work (assigned to me, created by me)
7. command palette + keyboard shortcuts
8. contextual issue panel (vs full page — decide relationship)

**R.1 findings (verified against the tree, this session):**

- no ordering/position column exists anywhere in the issue schema — confirmed gap
- no board, filter, view, or palette surface exists — confirmed gap
- the workspace home page is a teams+activity dashboard, not a personal work
  surface — My Work is genuinely absent
- **cmdk 1.1.1 is already installed and `src/components/shadcn-ui/command.tsx`
  already exists — but nothing imports it.** The palette primitive is a
  zero-cost start; the work is composition, not dependency

### R.2 Practice evaluation — how the best do it

- **Fractional ordering**: Linear uses fractional indexing (lexicographic
  keys, not floats — float precision dies after enough inserts-between).
  Evaluate the `fractional-indexing` package vs alternatives; this decision
  is correctness-critical and hard to migrate later
- **Board interactions**: evaluate drag libraries honestly — dnd-kit vs
  pragmatic-drag-and-drop (Atlassian) vs native. Criteria: a11y keyboard
  drag support, maintenance, React 19 compatibility
- **Command palette**: Linear's cmdk-derived pattern is the standard —
  evaluate cmdk (the de facto shadcn-registry-adjacent primitive)
- **Filter model**: Linear's filter composition vs simpler v1 — decide what
  honesty allows: filters that actually compose vs decorative filter UI

### R.3 Official docs verification — before finalizing

- `fractional-indexing` package docs + the correctness literature (the
  original fractional indexing writeup) — insertion-order preservation,
  key growth, rebalancing strategy
- dnd-kit / chosen drag library official docs — React 19 support state,
  keyboard sensor a11y patterns
- cmdk official docs — composition with shadcn Dialog per registry guidance
- Next.js `node_modules/next/dist/docs/` — searchParams-driven filtering
  patterns for this version (URL as filter state is the architectural
  decision — shareable filtered views)
- React docs — `useSyncExternalStore` precedent is ours now; check anything
  keyboard-event related against current React guidance

### R.3b R&D findings — audit amendment (verified against current sources)

Research conducted post-scaffold; these findings supersede the open questions
they answer and sharpen Movement 1:

### Drag library — the landscape shifted [E]

- **dnd-kit stable line is in maintenance limbo**: v6.3.1 stale, React 19
  peer support unresolved (issue with heavy community reaction). Its future
  is the experimental branch (`@dnd-kit/abstract`/`@dnd-kit/dom`) — real but
  pre-stable, and betting production on alpha architecture is a judgment
  call against our stability bar
- **pragmatic-drag-and-drop (Atlassian)**: framework-agnostic CORE works
  with React 19 and is actively maintained — production-proven in Trello/
  Jira. Caveat verified: some React HELPER packages lag React 19 (incl.
  `react-accessibility`), and mobile drag UX is reported finicky
- **Decision sharpening**: prefer pragmatic-dnd core; the React-19-lagging
  accessibility helpers make the move-to-menu keyboard fallback MANDATORY,
  not optional — it is the a11y path, not a fallback nicety. Final call still
  in Movement R with a spike, but the burden of proof is now on dnd-kit

### Fractional indexing — confirmed correct, with implementation guidance [E]

- rocicorp/fractional-indexing v4.0.0 — actively maintained, SLSA-provenanced,
  includes variable-length integers + prepend/append optimization
- Use `generateNKeysBetween` for bulk inserts (evenly spaced keys, shorter)
- v4 breaking change: `intDigits` defaults changed — read the release notes
  when implementing, do not copy v3-era examples
- Keys grow with repeated insert-between — the rebalancing design stays

### SearchParams state — name the candidate [E]

- `nuqs` is the de-facto type-safe searchParams state manager in the Next
  ecosystem — evaluate it in R.3 rather than hand-rolling param parsing;
  hand-rolled is the fallback if dependency weight argues against it

### Dense list at scale — missing decision, now added [J]

- Virtualization (TanStack Virtual or equivalent) is a real decision for
  dense lists: the scale probe must first find the degradation point, then
  virtualization is justified only past it — do not pre-optimize a list that
  honest measurement says is fine. Rule: measure first, virtualize on evidence

### R.3c Verification results — this session, live sources

**Drag library — decided: pragmatic-drag-and-drop core [E-verified]**

- `@atlaskit/pragmatic-drag-and-drop@4.0.0` — modified 2026-11-19, actively
  maintained. Framework-agnostic core; production-proven in Trello/Jira
- `@dnd-kit/core@6.3.1` — last modified **2024-12-05**, over a year stale.
  The maintenance-limbo hypothesis is confirmed by the registry itself
- React 19 truth is narrower than the scaffold feared: the core has no
  React dependency at all (framework-agnostic). The react-accessibility
  helper now **allows react@^19 in peerDeps** (widened 2025-03, issue #181)
  but Atlassian does not test against React 19 — "small risk of issues"
  in their own words. Touch controls on mobile are reported broken/finicky
  (issues #181/#204) — mobile drag is explicitly out of honest v1 scope;
  the move-to menu carries mobile and keyboard both
- **Atlassian's own accessibility guidelines are the design input**: visible
  controls (buttons/menus) are the REQUIRED alternative outcome path — not
  a fallback, the primary a11y mechanism. This validates the move-to-menu
  as a first-class feature, not a nicety
- DECISION: pragmatic-drag-and-drop core + move-to menu as the mandatory
  keyboard/AT path + drag-handle-button pattern from their a11y guidance.
  dnd-kit is eliminated by evidence, not preference

**Fractional indexing — confirmed, with v4 specifics [E-verified]**

- `fractional-indexing@4.0.0` — published 2026-06-25, actively maintained
- v4 breaking change verified in release notes: `intDigits` now defaults
  to `digits` instead of the fixed head alphabet. Only affects callers
  passing custom digits — we use defaults, so v4 is safe. Do not copy
  v3-era examples that pass custom alphabets
- `generateNKeysBetween` exists and is the correct bulk-insert API
  (v4 perf: 2x faster than v3 for N-key generation)
- Keys must be single-byte characters — irrelevant for defaults

**URL state — nuqs confirmed, with a caveat [E-verified]**

- `nuqs@2.10.3` — actively maintained, supports next@>=14.2 explicitly,
  and the maintainer tests against Next.js 16 + cacheComponents (v2.8.9+).
  Our exact stack (next 16.5, React 19.3) is the tested path
- CAVEAT from the maintainer's own tracker: NuqsAdapter needed a Suspense
  wrapper investigation under cacheComponents/Turbopack — flagged as a
  false flag but watch for it in the spike
- Server-side filtering reads searchParams via the page prop (Promise in
  this Next.js version — verified in node_modules/next/dist/docs); nuqs is
  for the CLIENT-side control surface (filter bar), not the server read.
  The two must agree on one param schema — that schema is the lock
- DECISION: nuqs for client filter controls; server reads use the page's
  searchParams prop directly. Hand-rolled parsing stays the fallback if
  the adapter misbehaves under cacheComponents in the spike

**Dense list virtualization — measurement rule stands [E-verified]**

- No library chosen in advance; the scale probe (Movement 4) decides

**cmdk — already present, zero new dependency [E-verified]**

- cmdk 1.1.1 installed, command.tsx primitive exists (unused). Last
  modified 2025-08 — stable, not stale: the library is feature-complete
  for our purpose

### R.3d Implementation-time R&D — board library and composition (owner-reviewed)

Research triggered mid-implementation when the owner correctly flagged that the
board UI was built without presenting the component-layer decision. Verified
against live registries this session; these findings are the reference for any
future drag/drop or board work.

**Drag library landscape — full evaluation [E-verified]**

| Library                           | State at decision time                | Verdict                                           |
| --------------------------------- | ------------------------------------- | ------------------------------------------------- |
| react-beautiful-dnd               | deprecated by Atlassian itself        | dead — official successor is pragmatic            |
| react-dnd                         | v16.0.1, untouched since 2022-06      | museum piece                                      |
| sortablejs                        | actively patched                      | DOM-mutating vanilla — wrong paradigm for React   |
| swapy                             | v1.0.5, 2025-01                       | slot-swap micro-library, no cross-container model |
| @dnd-kit/core                     | v6.3.1 frozen since 2024-12           | stable line frozen — see nuance below             |
| @dnd-kit/abstract + dom           | v0.5.3, actively developed (2026-10)  | the successor — real but 0.x alpha architecture   |
| @atlaskit/pragmatic-drag-and-drop | v4.0.0, actively maintained (2026-11) | CHOSEN                                            |

**Nuance correction to R.3c**: dnd-kit is not dead — it is mid-migration. The
stable line is frozen because the maintainer is rebuilding the architecture in
`@dnd-kit/abstract`. A bet on dnd-kit is a bet on the frozen line staying
adequate or a later migration to the alpha line. Pragmatic is a certainty today.

**Why pragmatic over dnd-kit — the deciding arguments:**

1. Production evidence: pragmatic is the engine inside Trello/Jira boards —
   our exact use case at scale, with an a11y team behind it.
2. Data-model fit (decisive): dnd-kit thinks in sortable arrays and indices;
   our ordering is fractional keys in one team keyspace. Index-event→key
   translation would sit inside the correctness-critical path. Pragmatic is
   deliberately data-model-agnostic: events, edges, targets — we own semantics.
3. React-version exposure: pragmatic core has zero React dependency — no React
   release can ever break it. dnd-kit is React-coupled.
4. Honest counterargument: dnd-kit's keyboard-drag sensor is superior a11y UX
   to menu-driven moves. Accepted cost — the move-to menu is required anyway
   per Atlassian's a11y guidance, and arrow-drag remains a possible future
   additive layer.

**shadcn-ecosystem kanban evaluation [E-verified]**

- kibo-ui kanban — built on @dnd-kit/core+sortable. Adopting it transplants the
  eliminated engine. Also index/arrayMove-based — wrong data model.
- reui kanban — same dnd-kit foundation. Notable good ideas: onValueCommit with
  previousValue for rollback (our snapshot rollback mirrors it), base-ui variant
  exists. Rejected for the same engine reason.
- @nofinite/kanban — pragmatic-based but an opinionated standalone package
  (own card model, WIP limits, add-column chrome) conflicting with our domain.
- react-kanban-kit — beta, pins pragmatic v1.x (two majors old). Not serious.
- CONCLUSION: no ecosystem component fits; hand-build on pragmatic core.

**Composition architecture decision [locked, owner-approved]**

The first implementation violated the AGENTS.md reuse bar: IssueBoardCard knew
teamKeys/labels, the column knew issues — a demo-shaped board on an
enterprise-shaped data layer. Corrected architecture:

- `src/components/kanban/kanban.tsx` — the GENERIC PRIMITIVE. Domain-blind:
  items are `{id}`, columns are `{id}`. Owns drag mechanics only —
  draggable surfaces, edge detection, drop-target chain resolution, drag
  preview portal. Contract: items arrive in display order (never sorts);
  onMove reports POSITIONAL events (neighbor item ids, never keys/indices);
  fully controlled — the primitive reorders nothing itself.
- `src/features/issue/components/issue-board.tsx` — the THIN DOMAIN ADAPTER.
  Owns everything ordering: key generation, optimistic state, no-op detection,
  persistence, rollback, move-to-menu path.
- The positional-event contract is the important design decision: the primitive
  must not know fractional keys exist. This keeps the correctness-critical
  ordering logic in exactly one place (the domain layer) and the primitive
  reusable for any future board regardless of its ordering model.
- A11y contract documented in the primitive itself: drag is a pointer
  enhancement, never the only path — consumers must expose moves through
  visible controls.

**Post-mortem lesson (recorded honestly)**: the component-layer decision was
implementation-skipped once and caught by the owner. Any future UI surface of
this size gets the same R&D treatment as the data layer — options, evidence,
owner sign-off — before the first component is written.

### R.4 Only then — revise this spec

## Movement 1 — architecture locks (decided in R, locked)

- **[O-decided] Fractional ordering**: `fractional-indexing` v4 library,
  never hand-rolled — key correctness is subtle and the library is
  provenanced. One `orderKey` text column on issue, maintained within
  team scope: the board and the list are the same manual order (they are
  two renderings of one ordering — diverging them is incoherent, not
  flexible). Cross-team surfaces (project issue lists) do not offer manual
  ordering in v1 — they sort by the view's sort key, honestly. Rebalancing:
  keys grow monotonically with insert-between; rebalance a team's keys only
  when mean key length exceeds 64 chars (measure, don't schedule) — the
  rebalance rewrite is one batch transaction ordered by current key
- **[O-decided] URL-as-state param schema** — the lock, one namespace:
  `?state=<id,csv>&assignee=<userId,csv>&label=<id,csv>&priority=<0-4,csv>&project=<id>&sort=<field>-<asc|desc>&view=<savedViewId>`.
  Absent param = unfiltered. Server reads parse this schema directly from
  the page searchParams prop; client controls write it through nuqs. The
  schema is the contract — both sides derive from one shared parser module
- **[O-decided] Board data shape**: one team-scoped issue query, client
  grouping by state. Justification: the list already pays for the same
  rows; grouping in JS is trivial at honest scale; the scale probe
  (Movement 4) owns the degradation answer, not speculation. Server-grouped
  queries are the optimization path IF the probe demands it
- **[O-decided] My Work v1**: two sections — **Assigned to me** (primary,
  ordered by state category then orderKey) and **Created by me** (secondary,
  collapsed past 10). Linear-parity for the primary; the secondary is cheap
  and genuinely useful in small teams. No mentions/subscriptions yet —
  they don't exist in the data model
- **[O-decided] Keyboard map** — the v1 contract, every entry must work or
  not ship (Movement 4 gates on it):
  - `c` — new issue (context: current team if on a team surface)
  - `cmd/ctrl+k` — command palette
  - `g` then `h` — go home; `g` then `p` — go projects;
    `g` then `m` — go my work (two-key sequences, Linear-pattern)
  - `?` — shortcut help (inside the palette is acceptable honest v1:
    palette opened with "shortcuts" pre-filled — discoverability without
    a second surface)
  - NOT in v1: issue-level hotkeys (e/x/s assign/state/etc.) — they require
    focus model design that doesn't exist yet; pretending otherwise is how
    half-working shortcuts ship
- **[J-decided] Saved views v1**: personal only — no permissions surface,
  no sharing model, honest scope. Storage: one table, user+workspace scoped

## Movement 2 — data layer extensions

- `orderKey` text column on issue — nullable-first migration is WRONG:
  existing rows need initial keys. Migration shape: add column nullable,
  backfill per team ordered by creation (generateNKeysBetween — the exact
  use it exists for), then NOT NULL. Inspect the SQL before migrate, always
- reorder writes are batch-atomic: key update + audit event in one batch,
  same discipline as numbering in 003. Reorder audit events carry position
  context but NOT full keys (keys are plumbing, not product truth — the
  timeline says "moved X in Backlog", never "set orderKey a0V2")
- ordering column + migration (inspect SQL before migrate, always)
- filtered/ordered issue queries — membership-scoped, `React.cache` where
  read-heavy, narrow DTOs, per-action re-verification unchanged
- saved view + my-work queries; audit events where state changes warrant
  them (view creation is not audit-worthy — decide honestly)

## Movement 3 — UI movements (commit boundaries, splittable)

Order by value — each independently shippable:

1. **Board + fractional ordering** — the heart of this plan. Drag with
   keyboard-accessible alternative (move-to menu is the honest fallback
   every good board has), optimistic ordering with rollback
2. **Dense list upgrade + filters** — list density matching the design
   system's bar; filter composition in the URL
3. **My Work** — the personal surface; honest empty states
4. **Command palette + shortcuts** — navigation first, actions second;
   every shortcut documented in a discoverable way (the palette itself)
5. **Saved views v1** — last, because it depends on filters being real

## Movement 4 — verification gates

- [x] `bunx biome` / tsc / production build green at every commit boundary —
      held at all thirteen commits of this spec
- [x] Ordering correctness probe — 6/6 PASS: 20x same-gap inserts monotonic,
      concurrent same-gap reorders land, post-hammer order strict + total,
      no null keys. NOTE the invocation: `bun --conditions=react-server` —
      the DAL is server-only by design and plain script resolution hits the
      throwing branch of the package
- [x] Keyboard-only walkthrough — verified live: `c` opens creation with
      autofocus in title, Enter submits (trusted-input verification —
      synthetic key events cannot trigger implicit submission, a test
      artifact worth remembering), Escape closes, every chord navigates,
      typing guards confirmed inside inputs
- [x] Filter URLs are shareable — state IS the URL by Movement-1 design;
      verified by cold navigation: `?priority=2&display=board` rendered the
      board with exactly the 54 matching cards
- [x] Board at scale honesty — the scale probe: 500 seeded issues,
      degradation points measured and recorded in §A.2
- [x] Cross-tenant probe extended — org-scoped reads return zero rows across
      the boundary; write paths verify org ownership before mutating
      (deleteSavedView throws on foreign ids by construction)
- [x] No dead UI — every shortcut verified working (⌘K, g+h/m/p, c);
      caught and fixed live: the sidebar's uncontrolled Collapsible warned
      on navigation — now controlled, route-following until toggled

## Movement 5 — account settings (OPTIONAL — not committed)

Nothing here is finalized. If time and energy remain after the movements —
or the mood strikes — an account settings surface may be explored: profile/
avatar, password change, active sessions + sign-out-other-devices (2FA is
explicitly out, its own future moment). better-auth already provides the
APIs; this is mostly a UI surface.

Rules of engagement when and if it starts:

- The owner will provide a UI reference. It is a REFERENCE only — never
  copy it blindly; evaluate how it fits Prism's own UI/UX design language
  and adapt accordingly
- Nothing is pre-decided: when implementation begins, ask the owner what
  is needed — scope, reference, priorities — and shape it together
- If it doesn't happen here, it rolls forward to the next plan without
  ceremony. It is optional, not debt

## Explicitly deferred

- **Contextual issue panel** (decided in R): the full detail page exists and
  is canonical. The panel is a velocity layer whose focus model, keyboard
  navigation, and deep-link relationship with the page are a design problem
  of their own — bolting it onto this spec ships it half-designed. It joins
  the next spec as a first-class item, not an afterthought here
- Cycles, triage, milestones, dependencies, project updates (blueprint Phase 4
  — planning; becomes spec 005)
- Real-time collaboration/presence (Phase 5)
- Bulk operations beyond honest multi-select basics — decide in R
- Board swimlanes/group-by-project — v2 refinement

## Risks

- **Fractional ordering is the correctness-critical piece** — the probe is
  empirical verification, not reasoning. Rebalancing bugs are silent and
  corrupting; treat the ordering migration as irreversible-once-shipped
- **Drag a11y is the usual failure** — keyboard drag is a release gate,
  not a nice-to-have; if the library can't deliver it honestly, the
  move-to menu carries the requirement
- **Scope**: five UI movements — split the spec rather than ship half-verified

## Open follow-ups (owner-flagged)

- **Composition-model audit** — after the kanban primitive refactor, audit the
  whole codebase for the same mistake: domain logic baked into what should be
  generic reusable compositions. Owner reminder requested.

## A.1 Mental-model + best-practice audit — inventory (this session, evidence-backed)

Methodology note: static-analysis sweep across all 149 source files (~15k
loc) against AGENTS.md rules, the three design mental models, DRY/SOLID,
shadcn/base-ui correctness, UI/UX + a11y, and performance/web-vitals. Every
finding carries file evidence. Owner reviews before any refactor begins.

### Verified CLEAN (compliance worth recording)

- server-only on every data module; zero db imports in app/; zero client
  components importing the data layer
- thin actions (336 loc across all action files), fat DAL; zod+useForm in
  all 9 forms; error surfacing consistent — inline for forms, toast only
  for transient rollback
- label loading batched via inArray second query — no N+1
- shared components domain-blind; kanban shells exported; move-to menu
  (keyboard/AT path) intact after refactor
- priority vocabulary canonical; no console.logs; no TODO/FIXME debt;
  fonts optimized; metadata present; no legacy/heavy deps in the tree

### HIGH

1. **Scale: all issue reads unbounded, degradation point never measured.**
   `getTeamIssues`/`getProjectIssues`/`getSubIssues` (data/issue.ts:123,173,198)
   return everything; board and list render all rows. This is the spec'd
   measure-first item — now confirmed concrete. Action: run the scale probe
   (generate ~500 issues, measure), then decide virtualization vs pagination
   per evidence. [mental model 3]
2. **Dead dependency: recharts + chart.tsx** — the only reference to
   recharts is the unused shadcn primitive; nothing imports the primitive.
   ~500kb of dependency weight for zero usage. Action: remove both, re-add
   when a metrics surface actually lands. [bundle hygiene]
3. **data/issue.ts at 1019 lines** — reads, writes, types, key generation,
   audit assembly in one module. Not yet incorrect, but past the size where
   single-responsibility holds; split reads/writes or extract write helpers
   at the next significant change to it. [SOLID/SRP]

### MEDIUM

1. **Estimate vocabulary repeats the pre-refactor priority mistake, locally:**
   ESTIMATE_SCALE exists (schemas.ts) but consumers hand-assemble
   `${e} points` labels twice inside issue-detail.tsx (lines 173, 309).
   Same canonical-definition model — small because single-file, but the
   pattern is the pattern. [mental model 2]
2. **Date formatting duplicated** — issue-list.tsx:19 vs projects/page.tsx:99
   both hand-format "MMM d" with toLocaleDateString. No shared date
   utility. [DRY]
3. **Board height anatomy unresolved** — horizontal scrollbar sits below
   the viewport on tall boards (measured: kanban bottom 848 vs viewport
   766); viewport-fixed anatomy (columns scroll internally) is the pending
   structural decision the owner has not yet ruled on. [UX, open decision]
4. **Filter dimension icon hardcoded** — the State dimension uses
   category="started" as a generic glyph (filter-bar:96); harmless but
   semantically arbitrary. Consider a neutral funnel/state glyph. [cosmetic]

### LOW

1. **workspace-switcher hand-rolls its initials box** instead of sharing
   avatar composition — visually a square token not a round avatar, so
   borderline; the initials derivation at least should share. [DRY, borderline]
2. **Keyboard shortcut layer absent** — F-for-filter, palette shortcuts all
   pending M3.4 as spec'd; recorded here only so the audit is complete.
3. **Pointer drag path unverified by tooling** — menu-path verified
   end-to-end; HTML5 drag could not be driven programmatically. Needs one
   human pass. [verification debt, not a defect]

### Process compliance self-check

- base-ui migration traps: DropdownMenuLabel/MenuGroup invariant violated
  twice, fixed twice, now written into AGENTS.md — the class of issue is
  closed, but other migrated primitives merit the same suspicion when first
  used (Select, Combobox especially)

## A.2 Scale probe — measured degradation evidence (this session)

Methodology: 500 issues seeded into a dedicated "Scale Probe" team
(scripts/seed-scale-probe.ts — idempotent, realistic distribution: weighted
states, priorities, ~70% assigned, sparse labels/estimates/dates). Measured
against the dev server + remote dev database; absolute numbers carry dev
overhead but the SHAPE is the evidence. Reproduce with
scripts/measure-scale-probe.ts.

| Metric                                      | 500 rows                         | Scaling shape                                      |
| ------------------------------------------- | -------------------------------- | -------------------------------------------------- |
| db floor (main query + label batch, serial) | ~500ms warm                      | grows with row count — remote round trips dominate |
| serialized row payload                      | 119kb                            | linear                                             |
| initial content settle (navigation to rows) | ~2.6s+                           | linear+                                            |
| view-switch interaction settle              | ~650ms                           | linear+                                            |
| DOM nodes — list / board                    | 7.6k / 8.3k (~15 nodes per card) | linear                                             |
| heap after hydration                        | ~97MB                            | linear-ish                                         |

Extrapolated at the owner's 1000-card scenario: ~1s db floor, ~16k DOM
nodes, multi-second settle — degraded. Degradation point for interactions
sits in the 500–1000 band on this hardware.

Key design finding: fractional ordering makes positional semantics
windowing-compatible — a drop between two RENDERED neighbors generates a
key between them regardless of unrendered rows in between, so partial
rendering never corrupts order. Mitigation fork (windowing vs
virtualization vs server round-trip consolidation) presented to owner with
this evidence.

**Owner decision / post-mitigation evidence (005 Movement 4):** windowing.
The team issues read now windows inside SQL per workflow state (default 50
rows/state, clamped URL escape hatch 25–250). At the 1000-row Scale Probe:

| Read                     | Rows returned | Hidden | Serialized payload | Remote-dev db timings                     |
| ------------------------ | ------------: | -----: | -----------------: | ----------------------------------------- |
| 50/state release default |      250/1000 |    750 |              128kb | 1129.8ms cold-ish, then 555.6ms / 576.0ms |
| 250/state explicit max   |      925/1000 |     75 |              474kb | 1014.8ms, then 647.6ms / 646.3ms          |

Remote database timings remain noisy and are not the decisive metric. The
decisive UX bound is browser rendering: the 50/state default rendered 250
cards and ~4.0k DOM nodes in list view / ~4.3k in board view at 1000 rows,
instead of allowing the DOM to grow linearly toward the extrapolated ~16k
node unwindowed case. Totals remain honest: the header shows 1000, columns
and groups show rendered-of-total counts such as `50 of 298`, and the page
discloses `750 more are hidden for performance` with an explicit larger
window link.

## A.3 Audit remediation — resolved this session

- recharts + chart.tsx dead dependency removed (~500kb of dep weight)
- estimate vocabulary canonicalized in features/issue/estimates.tsx
  (ESTIMATE_OPTIONS + EstimateSelectItems — the priority contract applied)
- shared formatDateShort in lib/utils (kills duplicated date formatting;
  documents the UTC-midnight timezone trap)
- data/issue.ts split: reads (issue.ts, 301 lines) / writes
  (issue-writes.ts, 736 lines) — zero shared plumbing, one consumer repointed
- workspace-switcher: WorkspaceToken composition extracted (square tile vs
  round avatar shape language preserved)
- filter dimension icons: neutral CircleDashed for the state concept
- board anatomy FIXED (the open decision — owner ruled "fix all"): shell is
  viewport-exact (h-svh chain composes over primitives, no forking), content
  region scrolls instead of the window, header pins, board columns cap at
  the container and scroll internally — measured: document exactly viewport
  height, kanban bottom pinned visible, columns compress 7196px into 539px
  regions. Horizontal scrollbar reachable at last. Column drag auto-scroll
  (autoScrollForElements) activates now that columns actually scroll.
- probe scripts de-linted (strict indexing, no non-null assertions);
  drizzle/meta excluded from biome — generated artifacts the generator owns
