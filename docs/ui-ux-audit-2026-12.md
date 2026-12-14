# Prism — Comprehensive UI/UX, Accessibility & Code-Quality Audit

**Date:** 2026-12-14 · **Scope:** entire `src/` tree (~200 files), config, emails
**Standards applied:** Web Interface Guidelines (vercel-labs), WCAG 2.2 AA, Vercel React Best Practices (70 rules), React Composition Patterns, shadcn/ui `base-nova` idioms, Next.js 16.5 docs (`node_modules/next/dist/docs`), AGENTS.md Architecture Lock.

**Baseline hygiene:** `tsc --noEmit` clean · `biome check` clean (223 files).

**Status:** point-in-time baseline, not a live issue tracker. Many findings are remediated in the change that introduced this document; verify against current code before treating a section as still open.

**Severity scale:** CRITICAL = broken behavior / hard accessibility failure · HIGH = real user harm or clear violation of project rules · MEDIUM = inconsistency / maintainability debt · LOW = polish.

---

## 0. Executive summary

This is an unusually disciplined codebase. The architecture lock is genuinely honored: server-only DAL with `cache()` dedup, thin validated actions with proper authorization, cacheComponents Suspense discipline everywhere, honest scale answers (measured windowing at 50–250 rows/state instead of fake infinity), one-source-of-truth vocabularies (priority, workflow categories, roles, shortcuts), and copy that is consistently plain, specific, and consequence-honest. The role-permissions matrix, destructive typed confirmation, keyboard shortcut registry, and the kanban primitive's documented a11y contract are exemplar work.

The findings concentrate in **six systemic themes**:

| #   | Theme                                                                                                                    | Count                           | Worst severity |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------- | -------------- |
| 1   | Broken/ inconsistent async pending states — double-submit exposure                                                       | 2 confirmed bugs + pattern risk | **CRITICAL**   |
| 2   | Destructive-action handling — 4 different patterns, one path has **no confirmation at all**                              | 5 sites                         | **HIGH**       |
| 3   | shadcn primitive priority violations (Button / Item / Badge / Select bypassed) — exactly the drift AGENTS.md warns about | 10+ sites                       | **HIGH**       |
| 4   | Hardcoded hex colors bypassing the token system — no dark-mode adaptation (health, priority, project progress, emails)   | 6 sites                         | **HIGH**       |
| 5   | One form (`edit-project-dialog`) is architecturally alien to the entire app's form system                                | 1 file                          | **HIGH**       |
| 6   | Missing global a11y infrastructure: no skip link, no `color-scheme`, no `prefers-reduced-motion` handling                | global                          | **HIGH**       |

Everything else is local and fixable in isolation.

---

## 1. CRITICAL — functional defects

### 1.1 Comment composer pending state is broken — double-submit exposed

`src/features/issue/components/issue-timeline.tsx:53`

`post()` is a plain async function — it is **never wrapped in `startTransition`**, yet the submit button's label and disabled state depend on `isPending` (line 166: `disabled={isPending || body.trim().length === 0}`, label `{isPending ? "Posting…" : "Comment"}`). `isPending` can never become `true` during a post. Result: no feedback, button stays live, users can double-post comments. The only `startTransition` usage in the file is for delete (line 94).

**Fix:** wrap the await in `startTransition(async () => …)` exactly like the delete path, or use the shared `useSettingsAction` lifecycle.

### 1.2 Issue detail Save button has the same defect

`src/features/issue/components/issue-detail.tsx:146`

`saveText()` awaits `updateIssueAction` directly — no `startTransition` — while the Save/Discard buttons use `disabled={isPending}` (lines 200–215). During a save, nothing disables, nothing spins, double-click double-writes. The property-rail `update()` path (line 135) _is_ wrapped, so the surface is internally inconsistent as well.

**Fix:** same wrap; ideally both paths share one mutation lifecycle.

---

## 2. HIGH — destructive actions & data loss

### 2.1 Comment deletion is immediate — no confirmation, no undo, no error feedback

`src/features/issue/components/issue-timeline.tsx:92-101`

One click on "Delete" and the comment is gone — violating the interface guideline _"destructive actions need confirmation modal or undo window — never immediate"_ — and `deleteCommentAction`'s result is discarded, so failures are silent (the comment appears deleted until the next refresh… or doesn't).

### 2.2 Four inconsistent destructive patterns across the app

| Pattern                   | Site                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Typed confirmation (best) | `workspace-settings.tsx` DeleteWorkspaceControl                                                           |
| Dialog confirmation       | `issue-detail.tsx:340`, `team-lifecycle-controls.tsx`, `delete-project-button.tsx`                        |
| Inline two-step           | `inline-delete-confirmation.tsx` (labels, workflow states)                                                |
| Native `window.confirm`   | `views-strip.tsx:77` — unstyled, blocking, inconsistent with everything                                   |
| **Nothing at all**        | `issue-timeline.tsx:92` comments, `project-updates.tsx:148` updates, `team-membership-manager.tsx` remove |

**Fix:** ratify the documented tier model (the `inline-delete-confirmation` comment already sketches it: reversible-by-recreate → inline two-step; destructive → dialog; high-blast-radius → typed confirmation), then apply it uniformly. `window.confirm` should not exist in the codebase.

### 2.3 Unsaved text is lost silently on navigation

`src/features/issue/components/issue-detail.tsx` — title/description use explicit-save draft state (a good, deliberate choice), but navigating away with unsaved edits warns nothing. Interface guideline: _"warn before navigation with unsaved changes"_. The same applies to closing the new-issue dialog mid-draft (`new-issue-dialog.tsx` — dialog close discards silently).

**Fix:** `beforeunload` guard while `dirty`, plus a discard confirmation in dialogs with non-empty required fields.

### 2.4 Keyboard-inaccessible delete control in the views strip

`src/features/issue/components/views-strip.tsx:74`

`className="… hidden … group-hover:inline-flex"` — `display:none` until hover means the delete button **does not exist for keyboard users** (it can never receive focus) and does not exist on touch devices either. Compare the correct pattern twenty files away: `issue-board-card.tsx:107` uses `opacity-0` + `group-focus-within:opacity-100` + `focus-visible:opacity-100` — always focusable, visually quiet.

**Fix:** adopt the opacity-based pattern; on touch, hover-reveal is unsolvable — consider always-visible at `pointer:coarse`.

---

## 3. HIGH — shadcn primitive priority violations (AGENTS.md rule 3)

The rule: reuse `shadcn-ui/` primitives first; compose; build custom last. These are the violations, worst first:

### 3.1 `edit-project-dialog.tsx` — the alien form

`src/features/project/components/edit-project-dialog.tsx`

- **Native `<select>` elements** (lines 118, 135) instead of the `Select` primitive — the _only_ native selects in the app. They miss dark-mode styling (guideline: native selects need explicit `background-color`/`color` — absent here, broken on Windows dark mode), have no focus-ring parity, and render `h-9` against the app's `h-8` density.
- No react-hook-form, no zod resolver, no `FormField` — manual `FormData` scraping instead. The _only_ form in the app outside the form system: no `aria-invalid` wiring, no inline validation consistency, browser-native validation bubbles (`required` without `noValidate`).
- `STATUSES` array (line 34) **duplicates** the project-status vocabulary that `projects/page.tsx:12` re-declares as `STATUS_LABELS` — two copies of one vocabulary, the exact drift the "one source of truth per vocabulary" rule exists to prevent. The schema layer should own it.

**Fix:** rewrite on `FormField` + zod + `Select` like every sibling dialog; extract project-status vocabulary to one module.

### 3.2 Project detail progress bar hand-rolled over the existing component

`src/app/(workspace)/[workspaceSlug]/projects/[projectId]/page.tsx:104-117`

A hand-built `role="progressbar"` div with hardcoded `#10b981` fill and `transition-all` — while `src/components/progress-bar.tsx` exists precisely for this and is used in the home dashboard and cycle list. Violates reuse _and_ tokens _and_ the no-`transition-all` rule simultaneously.

### 3.3 Hand-rolled buttons where `Button` composes cleanly

- `issue-board-card.tsx:107` — card menu trigger: hand-rolled `size-6` button with all chrome rewritten. `Button variant="ghost" size="icon-xs"` + the opacity classes expresses the same thing through the primitive.
- `issue-filter-bar.tsx` — Filter trigger (line ~168): hand-rolled `h-7 … border` chip-button; and the applied-filter chips (lines ~230–260) hand-roll two `<button>`s each. `Button variant="outline" size="sm"` / `Badge` composition is the registry answer.
- `project-updates.tsx:77` — health-picker toggle buttons: raw `<button>`, **no `aria-pressed`** (compare `label-chip.tsx` which does it correctly), **no `focus-visible` ring at all** — keyboard users get zero focus visibility, AT users get no state. This is the worst of the raw buttons.
- `mfa-controls.tsx:1176,1191` — large action tiles as raw `<button>` (defensible as composition, but no `focus-visible` parity with Button).
- `command-palette.tsx:111` — the search trigger is a raw `<button>` imitating an input. Acceptable as a search affordance, but it re-implements button chrome by hand; document it or compose.

### 3.4 `Item` composition missed where rows scream for it

- `settings/teams/page.tsx` — team index rows are hand-built `Link` rows with manual layout; `Item render={<Link>}` is the primitive built for exactly this.
- `cycle-list.tsx` — cycle rows hand-roll their card chrome, and the status pills (`rounded-full border px-2 py-0.5 text-xs`, lines ~150–165) re-implement `Badge` twice with slight variations. Same for the "Archived" pills in `projects/[projectId]/page.tsx:56` and `settings/teams/page.tsx`.

### 3.5 `buttonVariants()` applied to raw `<Link>` vs the `render` prop — both patterns coexist

Correct base-nova idiom (used in `app/not-found.tsx:23`, `workspace-switcher.tsx:113`):

```tsx
<Button render={<Link href="/" />} nativeButton={false}>
```
Deprecated-style idiom still present in:

- `accept-invitation-card.tsx:67` — `className={buttonVariants({ variant: "outline" })}` on a `<Link>`
- `account-settings-shell.tsx:45` — same, on the back link

The class-application version loses base-ui's behavior merging (focus ring is in the cva so it _mostly_ works — but it's the pre-`render` pattern and the codebase has already chosen).

---

## 4. HIGH — token system bypass & theming

### 4.1 Hardcoded hex colors with no dark-mode adaptation

- `src/lib/project-health.ts:4-6` — `#10b981 / #f59e0b / #ef4444`. The theme defines `--chart-2` (emerald/on-track), `--chart-3` (amber/at-risk) **explicitly documented as the "Cycle & Health Series"** in `globals.css` — the vocabulary exists twice, and the hex copy does not adapt to dark mode while the token copy does.
- `src/features/issue/priority.ts:32` — Urgent `#FC7840`, same problem.
- `projects/[projectId]/page.tsx:112` — `#10b981` again (see 3.2).

**Fix:** health/priority colors become `var(--chart-N)` references (or color-mix derivatives) in the single vocabulary definitions; inline `style` usage keeps working because CSS variables resolve at the element.

### 4.2 Transactional emails are off-brand

`src/emails/components/email-layout.tsx:16-21` — zinc/blue palette (`primary: #2563eb`) while the product is warm-neutral/salmon. `invitation-email.tsx:43` repeats the blue. Line 62 renders the wordmark as **"▲ Prism"** — a triangle glyph that reads as Vercel's mark, not Prism's prism glyph (`prism-mark.tsx` exists but is SVG; for email, a small PNG asset or plain wordmark is the honest answer).

### 4.3 PWA/manifest colors don't match the product

`src/app/manifest.ts:12-13` — `background_color: #ffffff` (actual canvas is warm paper `#F8F7F4`) and `theme_color: #F97066` (a fourth salmon variant: tokens are `oklch(0.5685 0.1716 27.351)` ≈ `#D95545`-ish, `layout.tsx` viewport uses `#F8F7F3`/`#0E1114`, and the css comment says `#F8F7F4`). Four sources, four answers.

---

## 5. HIGH — missing global accessibility infrastructure

### 5.1 No skip link (WCAG 2.4.1 Bypass Blocks)

The workspace shell renders sidebar → header → `<main>` (`SidebarInset` is a proper `<main>` landmark — good), but keyboard users must tab through the entire sidebar on every navigation. Guideline: _"include skip link for main content"_.

**Fix:** visually-until-focused skip link as the first element of the workspace layout targeting the `SidebarInset` main.

### 5.2 No `color-scheme` declaration

`globals.css` never sets `color-scheme: dark` (or `light dark`). Scrollbars, the native date-input chrome (`type="date"` is used in several forms), and form controls render in light-scheme UA styles inside dark mode. Guideline: _"`color-scheme: dark` on `<html>` for dark themes"_.

### 5.3 No `prefers-reduced-motion` handling anywhere

Zero occurrences in `src/`. Spinner rotation, tw-animate-css enter/exit animations, sidebar collapse transitions, toast physics — all run at full motion for users who request reduced motion (WCAG 2.3.3 / 2.2.2 territory).

**Fix:** one global block — `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }` — is the accepted baseline.

### 5.4 Focus/press semantics on custom toggle buttons

- `project-updates.tsx:77` — no `aria-pressed`, no focus ring (see 3.3).
- `priority-icon.tsx` — `aria-label` is set on a bare `<svg>` without `role="img"`; most screen readers won't expose it. In dense rows the priority glyph is the _only_ priority carrier, so this is the difference between the information existing and not existing for AT users. `StateIcon` is always `aria-hidden`, including in command-palette results where it carries meaning.

### 5.5 Touch targets below WCAG 2.5.8's 24px minimum

Density is a deliberate product choice, but: filter-chip remove buttons (an 12px `size-3` icon in a ~16–18px hit area), `icon-xs` (24px — exactly at minimum), board card menu trigger (`size-6` = 24px, ok). The chip-remove is the clear violator. No density exception exists in 2.2 — only spacing/inline/essential exceptions.

---

## 6. UX & interaction findings

### 6.1 Single-select filters wear checkbox costumes

`issue-filter-bar.tsx` — the Project and Cycle dimensions are single-select (toggle replaces, never accumulates), yet render `DropdownMenuCheckboxItem` — the multi-select affordance, same as the genuinely multi-select State/Assignee/Label dimensions. Users can't predict behavior from the control. **Fix:** `DropdownMenuRadioGroup`/`RadioItem` for single-select dimensions.

### 6.2 Breadcrumb middle segments are dead text

`header-breadcrumb.tsx:85` — non-final crumbs render as plain `<span>` (not links), so the breadcrumb is decorative for every segment except the workspace root. Either link them (they're real routes) or simplify the trail. Bonus smell: `humanize()` title-cases URL slugs, which can diverge from the entity's real name (team key `BVI` vs team name); the crumb row also keys fragments by `segment`, which collides on repeated segments (`/settings/teams/x/settings` impossible today, fragile tomorrow).

### 6.3 My Work tabs aren't deep-linkable

`my-work-tabs.tsx` — `defaultValue="assigned"` local state. The app otherwise holds the URL-as-state contract beautifully (nuqs filters, display modes, saved views). Guideline: _"deep-link all stateful UI"_. A `?tab=` nuqs param is one line.

### 6.4 Mobile reachability gaps

- `command-palette.tsx` — trigger is `hidden md:flex`; keyboard shortcuts are desktop-only by nature. Net effect: **no search and no jump-to on mobile at all**. A search icon in the header for small screens is the standard answer.
- `projects/page.tsx` rows — avatar stack + issue count + status + date all `shrink-0` at `text-xs`: on phones this row overflows or truncates the title to nothing. Compare the responsive discipline of `issue-list.tsx` (`hidden md:flex` for labels) — inconsistent.

### 6.5 Error placement and announcement inconsistency

- `issue-detail.tsx` — one shared `error` state for the whole surface renders at the bottom of the _left_ column; a failed rail Select (right column) surfaces its error nowhere near the control that failed.
- Missing `role="alert"` on error text in `cycle-list.tsx:94`, `new-cycle-dialog.tsx` root error, `edit-project-dialog.tsx`, `archive-project-button.tsx`, `delete-project-button.tsx` — while `FieldError` (with `role="alert"`) is used correctly elsewhere. Screen readers simply never hear these.

### 6.6 Latency-perceived feedback gaps

- `oauth-buttons.tsx` — "Continue with Google" has no pending state; double-clickable during the OAuth redirect dance.
- `user-menu.tsx` — sign-out errors leave the menu in "Signing out…" forever (no catch).
- Workflow state reorder (`workflow-management.tsx`) — every arrow click is a full server round trip with no optimistic move; on slow connections the list visibly lags behind clicks.

---

## 7. Responsive design

**Strengths:** `h-svh` shell sizing, `SidebarProvider` mobile Sheet, kanban horizontal scroll with thin scrollbars, `text-base md:text-sm` inputs preventing iOS zoom, `@container` queries in the invite form, icon-only segmented control below `sm` with `sr-only` labels preserved.

**Gaps:**

1. `projects/page.tsx` metadata columns — no small-screen collapse (6.4).
2. `issue-detail.tsx` — the properties rail stacks below content on mobile (`lg:` breakpoint); acceptable, but the rail's controls (State!) are the most-used — consider order reversal or collapsible rail on small screens.
3. Role permissions table (`role-permissions-dialog.tsx`) — `sm:max-w-2xl` table in a scrollable dialog; works, but verify small-phone horizontal squeeze — `whitespace-normal` is set on capability cells, so likely fine.
4. Kanban columns fixed `w-64` — fine on desktop, cramped-but-scrollable on mobile; acceptable deliberate pattern.

---

## 8. HTML semantics & structure

**Strengths:** `<main>` via `SidebarInset`, `aria-labelledby` sections on the home dashboard, `aria-current` in settings navs, proper `<time dateTime>` everywhere, correct checkbox-in-Label hit-target sharing, the role-matrix table is a model of accessible table craft (caption, scope, sr-only values).

**Violations:**

1. **The `CardTitle` heading workaround is systemic.** `CardTitle` renders a `<div>`, so settings pages use `role="heading" aria-level={2}` (10+ sites), auth forms nest `<h1>` inside it (`sign-in-form.tsx` etc.), and other surfaces skip headings in cards entirely. Three patterns for one problem; the guideline says semantic elements before ARIA. **Fix:** give `CardTitle` a base-ui `render` prop once in the primitive (it currently doesn't accept one — it's a plain div), then `<CardTitle render={<h2/>}>` everywhere. This is exactly the kind of fix that should land in the primitive, not the call sites.
2. Duplicate-key risk: `header-breadcrumb.tsx` keys `Fragment` by `segment` string.
3. `<div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6">{children}</div>` in the workspace layout — page content scroll region is anonymous; `<main>` is the SidebarInset itself, fine — but the scroll container _inside_ main is correct as-is. No action.
4. `role="group"` overload on Field is registry stock — fine.

---

## 9. Design tokens & visual consistency

**Strengths:** the token architecture itself is excellent — documented custom type scale (`--text-10/11/13` with the "never arbitrary `text-[Npx]`" rule), radius scale derivation, warm-neutral light + dark palettes, sidebar token namespace, deliberate chart series. `text-11!` important-usage in GenericAvatar is principled.

**Violations:** hardcoded hex set (section 4) — plus two cosmetic ones:

1. `seed.ts` state/label colors are data, fine — but they share no vocabulary with anything; acceptable (user data).
2. `label-management.tsx` / `workflow-management.tsx` default swatch `#6b7280` — gray-500, off-palette but a user-overridable default; LOW.

**Inconsistency — page-heading hierarchy:** operational pages use `h1` at `text-base font-semibold` (team issues, projects, my-work) while settings + workspace home use `text-2xl font-semibold tracking-tight`. If this is the deliberate Linear-style operational/settings distinction, document it in the spec; right now it reads as drift.

---

## 10. Forms & input experience

**Strengths — genuinely exemplary:** the `FormField` bridge (aria-describedby swaps hint→error, exactly one message announced), `inputMode`/`autoComplete`/`autoCapitalize`/`spellCheck` discipline across auth, paste never blocked, `noValidate` + zod inline validation, password visibility toggle through InputGroup composition (the documented pattern), `isDirty` gating on settings saves, server `fieldErrors` mapped back onto fields in `actionSubmit`.

**Violations:**

1. `create-workspace-form.tsx` — the `name` field hand-wires a raw `Controller` _inside the same form_ where `slug` uses `FormField`; the hand-wired copy loses the `aria-describedby`/error-id wiring (inconsistent AT experience field-to-field). The custom onBlur slug-derivation can live inside the `FormField` children render prop — the duplication is unnecessary.
2. `new-issue-dialog.tsx` — `labelIds` exists in the schema/defaults but selection actually lives in a parallel `useState` (line 68) and is injected at submit. Two sources for one value; the form state is a lie.
3. `invite-member-form.tsx` — sr-only labels + placeholder-only visible labeling in a _settings surface_ (not a creation dialog); once filled, sighted users lose the field meaning. The documented chromeless pattern was scoped to creation dialogs — this is outside that scope.
4. `autoFocus` count: 9 — mostly justified single-primary-input dialog cases, though redundant where base-ui Dialog already focuses the first control (`save-view-button.tsx`, `rename-team`, `label-form` etc.). LOW.

---

## 11. Content & copy

**This is the strongest dimension — keep it.** Active voice, numerals for counts, specific button labels ("Save API key"-grade: "Complete cycle", "Delete permanently"), error copy with next steps, honest consequence copy in every destructive dialog ("the number is never reused", "team memberships are not preserved"), correct `…` throughout (zero `...` violations found), correct pluralization care, empty states that coach rather than dead-end.

Minor: `⌘K` glyph shown to Windows users in the palette trigger (the shortcuts sheet does explain "Ctrl+K on Windows/Linux" — partial credit); platform-aware `⌘`/`Ctrl` rendering is the polished answer. `Nothing found.` in the palette could suggest query revision. Non-breaking spaces in `⌘ K` sequences — trivial.

---

## 12. Performance (Vercel React Best Practices / Web Vitals)

**Strengths:** narrow DTOs across the server/client boundary everywhere; `cache()` per-request dedup; parallel `Promise.all` data loading as the house style; streaming Suspense shells with honest, shape-matched skeletons (`aria-hidden` on skeleton wrappers in several places); windowing with a _measured_ degradation answer; optimistic board moves with no-op detection preventing audit noise; React Compiler enabled; route-level server composition means client JS is already minimal.

**Violations / opportunities:**

1. **Bundle — the drag-and-drop stack ships to list-view users.** `issue-board.tsx` statically imports `@atlaskit/pragmatic-drag-and-drop` (+ auto-scroll + hitbox, ~40–60 kB gzip territory) inside the team-issues client bundle; users who never open board view pay it. `next/dynamic` the board behind `display === "board"` (`bundle-dynamic-imports`, `bundle-conditional`).
2. `issue-board.tsx:38` — `useEffect(() => setItems(sortByOrder(issues)), [issues])` violates `rerender-derived-state-no-effect`: double render on every server refresh. React-idiomatic fix is prev-props comparison during render (or key the board by a content hash).
3. `sidebar` — `requireWorkspaceAccess` awaited before the `Promise.all` even though `requireSession()`/`getUserWorkspaces()` are slug-independent; start them first. LOW — cache() makes this cheap.
4. Timestamps: `formatDistanceToNow` in client components (`issue-timeline.tsx`, `issue-detail.tsx` `relativeTime`) — server renders at T, client hydrates at T+δ: minor hydration-mismatch roulette at minute boundaries, values freeze post-mount, and it's `date-fns` English-only rather than `Intl.RelativeTimeFormat` — ironic given `lib/date.ts`'s own carefully documented deterministic-formatting philosophy. LOW-MEDIUM.
5. `my-work` and detail pages — no virtualization, but windowing is the honest documented answer; fine.
6. `opengraph-image.tsx`/`twitter-image.tsx` exist — verify they're not generated twice per deploy (trivial).
7. No `<link rel="preconnect">` needs identified (self-contained asset-wise); fonts are `next/font` — correct.

---

## 13. Architecture & code quality (DRY/SOLID/architecture-lock)

**Lock compliance — verified excellent:**

- `server-only` at the top of every data module ✓; pages never touch drizzle directly ✓
- Actions validate → delegate → `refresh()`; authorization in the DAL via `requireWorkspacePermission` ✓ (verified `cycles/actions.ts` et al.)
- cacheComponents discipline — `params` awaited inside Suspense boundaries everywhere ✓
- typedRoutes casts through `as Route`/`Parameters<>` — no `any` ✓
- Audit events synchronous ✓; schema ownership respected ✓
- URL is workspace context ✓

**DRY violations:**

1. `getInitials` (`lib/utils.ts:5`) vs `initialsFor` (`account-settings.tsx:55`) — two implementations with _different behavior_ (one splits on handle separators, the other uppercases). Merge into the shared one — and note the shared one doesn't actually uppercase despite its doc comment; it relies on the consumer's `uppercase` CSS class.
2. Project-status vocabulary × 2 (3.1).
3. Sign-out logic duplicated in `user-menu.tsx` / `sign-out-button.tsx` — documented as intentional, acceptable.
4. InputOTP 6-slot rendering duplicated verbatim in `two-factor-form.tsx` and `mfa-controls.tsx` (`[0,1,2,3,4,5].map` + size-10 slots) — extract one `Otp6Input` in `components/`.
5. `issue-filter-bar.tsx` chip-remove dead ternary: `dim.key === "project" ? setFilters({project:null}) : setFilters({[dim.key]:null})` — both branches are the same statement.
6. `empty-state.tsx`, `progress-bar.tsx`, `form-field.tsx`, `settings-action-row.tsx`, `use-settings-action.ts` — the good kind of extraction; more of the codebase should lean on them (see section 3).

**Composition-pattern health:** no boolean-prop proliferation found; `Kanban` shell/compound layering is textbook; controlled/uncontrolled dialog pairing (`CreateProjectDialog`/`CreateTeamDialog`) is clean; the `canManage` prop on `CycleList` is vestigial — always `true` because the fixed role model grants cycle:create/update to every member. Either gate it honestly or delete the prop.

**Scale honesty:** exemplary — measured 500-row degradation band, clamped window param, honest "hidden for performance" UI with an escape hatch. This is the standard other surfaces should document against.

---

## 14. Prioritized fix plan

**P0 — correctness (do first):**

1. `startTransition`-wrap `post()` in issue-timeline and `saveText()` in issue-detail (§1)
2. Confirmation + error feedback for comment/update delete (§2.1); delete `window.confirm` from views-strip (§2.2)
3. Keyboard-accessible delete in views-strip: opacity pattern, not `hidden` (§2.4)
4. Rewrite `edit-project-dialog` on the form system (§3.1)

**P1 — system-level, high leverage:**
5. Token-ize health/priority/progress colors through `--chart-*` (§4.1)
6. Global a11y infrastructure: skip link, `color-scheme`, `prefers-reduced-motion` (§5)
7. `focus-visible` + `aria-pressed` on project-update health picker; `role="img"` on PriorityIcon (§5.4)
8. `CardTitle` render-prop in the primitive; migrate headings off `role/aria-level` (§8.1)
9. Extract project-status vocabulary; extract `Otp6Input`; merge initials implementations (§13)

**P2 — UX polish:**
10. Radio items for single-select filters (§6.1); link or simplify breadcrumb middles (§6.2); `?tab=` for My Work (§6.3)
11. Mobile search path; projects-row responsive collapse (§6.4)
12. Unsaved-changes guards (§2.3)
13. `role="alert"` consistency on all error text (§6.5)
14. Dynamic-import the board's drag stack (§12.1); derive board state without effect (§12.2)

**P3 — cosmetic/brand:**
15. Email palette + wordmark alignment (§4.2); manifest/viewport color unification (§4.3)
16. `buttonVariants`-on-Link → `render` prop migration in the two remaining sites (§3.5)
17. Platform-aware ⌘/Ctrl rendering; document the page-heading hierarchy decision

---

## Appendix — files with zero findings (audit-clean)

`empty-state.tsx`, `form-field.tsx`, `progress-bar.tsx`, `kanban.tsx`, `segmented-control.tsx`, `workspace-keymap.tsx`, `shortcuts-sheet.ts(x)`, `describe-event.ts`, `use-settings-action.ts`, `action-submit.ts`, `role-permissions-dialog.tsx`, `settings-action-row.tsx`, all auth forms except noted minors, `lib/date.ts` philosophy, `data/*` layer, actions layer, `filter-params.ts`, `views.ts`, `workflow-categories.ts`, `permissions.ts`.
