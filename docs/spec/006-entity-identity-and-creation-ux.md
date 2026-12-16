# 006 — Entity Identity & Creation UX: Icon System, Sidebar Rail, Quick-Add

**Status:** implementation-complete — verification gates green (tsc, biome), browser-verified with frame-accurate measurement 2026-12-15.
**Predecessor:** `005-release-shape.md` (implementation-complete — release gate closed)
**Origin:** competitive/product evaluation of the category (Linear, Notion, Trello, GitHub Projects, plus two audited tutorial clones). Six candidate directions were evaluated against production-standard product criteria; two survived and are implemented here, one was reshaped and deferred, three are rejected below as binding non-goals. The evaluation documents themselves are retired — this spec is the durable record of both the work and the decisions.

> Discipline inherited from 001–005: verify against official docs before
> building, no commits without owner review, no dead UI, honest states
> everywhere, measure scale rather than assume it.

## Objective

Make entity recognition instant and creation frictionless — the two cheap,
high-compounding wins the evaluation surfaced. Teams and projects carry a
curated icon+color identity everywhere they appear; the sidebar rail renders
that identity faithfully in both modes with zero motion artifacts on toggle;
and creating an issue from a board column is a one-click gesture with the
destination already correct.

---

## ⛔ DECIDED NOT TO BUILD — evaluated and rejected, binding

**Same force as the 005 table: these are deliberate decisions with documented
reasoning, not oversights. Do not re-add them without owner sign-off.**

| Rejected item                             | Why it was rejected                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Calendar view for issues                  | Deliberate non-goal, matching Linear's documented positioning — the cycle IS the time-organizing primitive in execution tracking; a due-date calendar is a redundant second lens. Decisive alone: honest usage means most issues never carry a due date, so the calendar would be mostly empty weeks training users to ignore it. If deadline-driven demand ever appears in numbers, the correct shape is calendar _integration_ (ICS/feed export), never a calendar view |
| KPI strip with trend-delta arrows on home | Decorative truth — week-over-week deltas on small-team numbers are noise wearing a confidence costume, violating the "honest execution data" thesis. The legitimate kernel underneath (pace) is reshaped and deferred — see Deferred below                                                                                                                                                                                                                                |
| Invite links                              | Trades away exactly what Prism invests in: auditable, verified membership. The B2B-standard answer to invitation friction is approved-domain auto-join, not open links. (The acceptance interstitial itself already exists and ships since earlier specs)                                                                                                                                                                                                                 |
| Workspace-centric overview/dashboard home | Decorative duplication — every element is already answered honestly by existing surfaces (projects index, activity feed). Cost is not the build; it is a permanent second home that must stay consistent with the real one. If users ever land at the root lost, the fix is empty-state/onboarding craft on existing surfaces                                                                                                                                             |

---

## Deferred — reshaped kernel, post-v1

**Cycle pace visualization.** The honest question underneath the rejected KPI
strip is pace: "are we on track in this cycle" — the question cycles exist to
answer. Correct form (Linear-validated): a progress visualization on the
cycle page with scope/started/completed over time and a target-pace line —
not a home KPI strip. Data is derivable from the existing audit stream (cycle
assignment + completion events), so no new write pipeline — but it is real
charting work and a new visual surface. Revisit only with evidence that pace
blindness is causing real pain; current cycle progress honesty (counts +
progress bar) serves v1 correctly.

---

## Movement 1 — identity vocabulary and schema

- [x] Curated icon+color vocabulary in `src/lib/entity-icon.ts` — the single
      source of truth: ~45 lucide glyphs chosen for legibility at 16px, 11
      fixed mid-tone hexes readable in both themes. Database stores plain
      names; only the vocabulary maps names to components/hexes
- [x] Nullable `icon`/`color` text columns on `team_settings` and `project` —
      one additive migration (`0011`), no backfill; unset rows render the
      initial-letter fallback tile
- [x] Closed-world validation: zod schemas derive from the vocabulary, and
      server actions re-validate — a crafted payload can never store an
      off-vocabulary name
- [x] `updateTeamVisualIdentity` in the DAL — domain-owned, no-op when
      unchanged, audit event batched atomically (`team.identity_updated`)
- [x] Deterministic name-derived suggestion for creation flows — reopening a
      draft shows the same identity; a manual pick always wins and freezes
      both halves

**Design decision recorded:** curated-icon-set-plus-color (Linear-style
consistent visual language) chosen over free emoji (Notion-style personality,
inconsistent platform rendering). The icon+color system carries more product
value; free emoji can be added later as a vocabulary extension without schema
or API change.

## Movement 2 — identity surfaces

- [x] `EntityIcon` — the one visual-identity tile rendered on every surface
      (sidebar, projects list, settings headers, picker previews); unknown or
      legacy stored names degrade to the letter fallback instead of breaking
- [x] `IconColorPicker` — domain-blind controlled picker; the trigger is the
      live preview tile; icon and color pick independently (one choice never
      clobbers the other); full listbox/option ARIA semantics
- [x] Create/edit project dialogs, create-team dialog — picker inline with
      the name field, live preview tracking the typed name
- [x] `TeamIdentityControl` in team settings — immediate-save editing, no
      dialog. Race-safe by construction: optimistic selection + serialized
      write chain coalescing to latest intent; external server changes adopt
      only when no own writes are in flight
- [x] Seed data uses the vocabulary; seed self-validates identity values
      BEFORE the wipe — a typo fails loudly while old demo data still exists

## Movement 3 — sidebar rail: identity integration and toggle physics

The rail is where identity earns its cost — glyph+color recognition is
measurably faster than text scanning in a multi-team sidebar. This movement
also fixed the toggle transition to the Linear/Notion firmness standard,
verified frame-accurately (rAF-sampled pixel measurement, not eyeballing):

- [x] Team rows restructured tile-first with trailing chevron — the tile sits
      at identical x in both modes, so it never translates on toggle
      (measured: 0.00px horizontal range across all frames, both directions)
- [x] Collapsed rail: team glyph tiles open flyout menus (Issues / Cycles /
      New issue / Team settings); bare indistinguishable chevrons eliminated
- [x] Projects section in the sidebar — workspace-level, flat by design;
      capped list with `limit+1` probe and honest "View all" tail (label
      adapts to whether truncation actually happened)
- [x] Shared `SidebarIdentityTrigger` — workspace switcher and user menu are
      the same composition: fixed 32px centering slot in both modes, so the
      identity visual never moves (measured 0.00px); constant 24px token and
      avatar; symmetric 4px hover-pill insets
- [x] Collapsed-rail tooltips on both identity triggers, matching every other
      rail row
- [x] Group-label collapse instant instead of margin-animated — the entire
      layout rearranges in one frame at toggle time; content is rigid while
      only container width animates
- [x] Shape language held: square tiles = workspaces/teams/projects, circles
      = people (Slack/Linear convention)

## Movement 4 — column-header quick-add

- [x] Per-column `+` on the board — one click, destination status already
      correct; the custom event carries only `stateId` (the state implies the
      team — minimal payload by design)
- [x] Create dialog prefill: state implies team; picker offers only the
      chosen team's workflow states; unset means the team's default — the
      displayed value never lies about the outcome
- [x] One workspace-scoped cached read for all workflow states — no per-team
      fan-out at any team count
- [x] Same prefill contract serves the collapsed-rail flyout "New issue"
      (carries `teamId`) — one creation path, two entry points

## Movement 5 — verification gates

- [x] `tsc --noEmit` clean, biome clean (234 files)
- [x] Browser-verified live: collapsed flyout opens without errors; both
      identity dropdowns function through the tooltip composition chain;
      tooltips correct in the rail
- [x] Frame-accurate toggle measurement: zero horizontal motion for every
      rail element; single-frame simultaneous rearrangement; rigid content
      during the width animation
- [x] Audit pass over the full diff: server-only boundaries intact, thin
      actions/fat DAL held, typedRoutes narrowing everywhere, no `any`, no
      sideways feature imports

## Open follow-ups

- None blocking. Free-emoji vocabulary extension is a future option (see
  Movement 1 decision). If a third feature ever consumes `NEW_ISSUE_EVENT`,
  consider hoisting the event contract to `src/lib` (currently imported
  across the issue/workspace boundary — acceptable, documented).
