# ADR 001: Project Structure, Feature Roofs, DAL, and Engineering Standards

- **Status:** Accepted
- **Date:** 2026-12-28
- **Applies to:** Prism (`Next.js 16.5.0` App Router, `React 19.3.1`, `Drizzle ORM`, `Better Auth`, `Zod 4`, `Tailwind CSS 4`, `Biome 2.6`)

## Context

During production-readiness auditing and architectural hardening, we evaluated the repository structure, layering, dependency direction, and coding standards against:

- Official Next.js 16 App Router guidance (including `cacheComponents`, Server Actions, and the Data Access Layer security model)
- Official Drizzle Kit conventions
- Official T3 Env (`@t3-oss/env-nextjs`) conventions
- Pragmatic Feature-Based / Bulletproof React architecture (without textbook Feature-Sliced Design bloat)
- Owner mental models: one roof per feature, single source of truth, clean separation of concerns, DRY/SOLID, scalability, and future readiness for REST APIs and MCP tools

This ADR records every agreed decision, the specific questions raised, and the reasoning behind each choice so they are never lost or silently drifted from.

---

## Decisions & Rationale

### 1. Top-Level Repository Structure

| Path       | Responsibility                                                  | Rationale                                                                                                                                                                           |
| :--------- | :-------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.agents/` | Agent skills only (`.agents/skills/*`)                          | Keeps agent capabilities cleanly isolated from application code.                                                                                                                    |
| `.github/` | GitHub automation & CI/CD (`.github/workflows/ci.yml`)          | Standard GitHub repository convention.                                                                                                                                              |
| `docs/`    | Specifications (`spec/`), `blueprint.md`, ADRs (`adr/`), assets | Centralizes living architecture and product documentation.                                                                                                                          |
| `drizzle/` | Generated SQL migrations and `meta/` snapshots                  | Official Drizzle Kit default (`out: "./drizzle"`). Separates generated DB artifacts from TypeScript runtime source code in `src/`. Always commit the full folder including `meta/`. |
| `public/`  | Static public assets (`icons/`)                                 | Next.js convention. Unused starter assets (`next.svg`, `vercel.svg`) were removed.                                                                                                  |
| `scripts/` | One-off CLI tooling (seeds, backfills, probes)                  | Kept outside `src/` so operational scripts are never bundled into the app.                                                                                                          |
| `src/`     | All runtime application source code                             | Clean boundary between tooling/docs/artifacts and runtime code.                                                                                                                     |

### 2. Why `drizzle/` Stays at Root (Not `src/db/migrations/`)

- **Question:** Should `drizzle/` move inside `src/db/` so all DB files live in one folder?
- **Decision:** Keep `drizzle/` at the project root; keep runtime DB code (`index.ts`, `seed.ts`, `schema/`) inside `src/db/`.
- **Why:**
  - `./drizzle` is Drizzle Kit's official default `out` path (`drizzle.config.ts`).
  - Migration SQL files and `meta/_journal.json` snapshots are **generated artifacts**, not authored runtime TypeScript modules.
  - Keeping them outside `src/` keeps `src/` clean for linting, typechecking, and bundler scanning while matching standard Next.js + Drizzle starters.

### 3. Why `src/env.ts` Stays Directly Under `src/` (Not `src/lib/env.ts`)

- **Question:** Should `src/env.ts` move into `src/lib/env.ts`?
- **Decision:** Keep `src/env.ts` directly inside `src/`.
- **Why:**
  - Official T3 Env documentation (`@t3-oss/env-nextjs`) recommends `src/env.ts` when a project uses a `src/` directory.
  - It gives boot-time environment validation a clear top-level identity (`@/env`), distinct from utility helpers, and `next.config.ts` imports `./src/env` directly so misconfiguration crashes fast at startup.

### 4. Why `src/data/` Exists Separately (Not Merged Into `src/features/`)

- **Question:** Why does `src/data/` exist instead of placing DB queries inside each feature folder?
- **Decision:** Keep `src/data/` as a dedicated, top-level **`server-only`** Data Access Layer (DAL).
- **Why:**
  - Matches official **Next.js Data Security / DAL guidance**: centralizing auth, tenant scoping (`organizationId`), validation invariants, and DTO projection behind one choke point prevents accidental data leaks and scattered auth checks.
  - **Hard server/client boundary:** Every file in `src/data/` starts with `import "server-only"`. `src/features/` contains `"use client"` forms and interactive UI; mixing DB queries beside browser code raises the risk of accidental client-bundle imports.
  - **Shared across domains & surfaces:** Modules like `workspace.ts`, `auth.ts`, `audit.ts`, `membership.ts`, `comment.ts`, and `saved-view.ts` serve multiple features, Better Auth hooks (`src/lib/auth.ts`), and scripts.
  - **Future API / MCP readiness:** REST handlers and future MCP tools can call `src/data/*` directly without depending on UI feature folders.

### 5. `src/` Internal Layering

| Path                     | Responsibility                                                                                                                                                                                                                                                                                                                                                       | Dependency Rule                                                                     |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- |
| `src/app/`               | Next.js App Router: route groups (`(auth)`, `(workspace)`), thin `page.tsx`/`layout.tsx`/`error.tsx`, `<Suspense>` boundaries, and colocated `actions.ts`                                                                                                                                                                                                            | May import from `features/`, `data/`, `components/`, `hooks/`, `lib/`.              |
| `src/features/<domain>/` | Vertical feature slices: domain UI components, Zod `schemas.ts`, pure domain helpers                                                                                                                                                                                                                                                                                 | Pure **DAG** — zero circular imports between features.                              |
| `src/data/`              | `server-only` DAL: DB reads/writes (split as `<domain>.ts` / `<domain>-writes.ts`), guards (`_guards.ts`), audit, auth, workspace action wrapper                                                                                                                                                                                                                     | Imports from `db/`, `lib/`, and own siblings. Never imported by Client Components.  |
| `src/db/`                | Drizzle client (`index.ts`), bootstrap seed (`seed.ts`), and table schemas (`schema/`). `schema/auth.ts` is generated — never hand-edit.                                                                                                                                                                                                                             | May import pure DB-safe vocabularies from `lib/` only — **never** from `features/`. |
| `src/components/`        | Domain-blind shared UI: CLI-generated `shadcn-ui/` primitives + handwritten shared compositions (e.g., `generic-avatar.tsx`, `form-field.tsx`, `empty-state.tsx`, `settings-action-row.tsx`, `kanban/`)                                                                                                                                                              | Never imports from `features/` or `data/`.                                          |
| `src/hooks/`             | Cross-feature reusable React hooks (`use-action-mutation.ts`, `use-entity-identity-picker.ts`)                                                                                                                                                                                                                                                                       | Never imports from `features/`.                                                     |
| `src/lib/`               | Cross-domain infrastructure (`auth.ts`, `email.ts`, `permissions.ts`, `validation.ts`, `reserved-slugs.ts`, `action-helpers.ts`, `action-submit.ts`, `date.ts`, `utils.ts`), pure shared vocabularies (`priority.ts`, `project-status.ts`, `project-health.ts`, `team-settings.ts`, `workflow-categories.ts`), and cross-feature event names (`workspace-events.ts`) | Kept domain-UI-free so `db/`, `data/`, and features can depend on it safely.        |
| `src/emails/`            | React Email templates & shared layout (`bun run email:dev --dir src/emails`)                                                                                                                                                                                                                                                                                         | Standalone email rendering surface.                                                 |

### 6. Feature Roofs & Acyclic Dependency Graph (Pure DAG)

Every domain owns its components, schemas, and helpers under one roof:

- **Leaf domains (zero cross-feature imports):** `activity`, `auth`, `label`, `project`, `team`
- `issue` → `activity`, `label` _(Saved Views live here under one roof: UI + `saveViewSchema` + `saveViewAction`/`deleteViewAction`)_
- `settings` → `auth`, `workspace` _(holds only settings shell/nav, account/MFA, and workspace-general surfaces — never domain management CRUD)_
- `workspace` → `activity`, `issue`, `project`, `team` _(shell composing navigation, command palette, dashboard, and workspace member/role management)_

How circular dependencies were eliminated:

- Extracted pure priority data (`PRIORITY_LEVELS`, `PRIORITY_LABELS`, `PRIORITY_OPTIONS`) to `src/lib/priority.ts` so `activity/describe-event.ts` never imports from `features/issue/` (`issue/priority.ts` only attaches Lucide icons).
- Extracted DOM event names (`NEW_ISSUE_EVENT`, `SHORTCUTS_EVENT`) to `src/lib/workspace-events.ts` so `features/issue/` never imports from `features/workspace/`.

### 7. Thin Server Actions & Structured `ActionResult` Contract

- Every workspace Server Action validates input with a schema from `src/features/<domain>/schemas.ts` (never inline in `actions.ts`) built on shared primitives in `src/lib/validation.ts`.
- Execution flows through `runWorkspaceAction` (`src/data/workspace.ts`), which enforces workspace permission against the URL-resolved `organizationId`, maps errors to machine-readable codes, and handles `revalidatePath` (with `{ revalidate: false }` opt-out where appropriate, e.g., optimistic board drags or slug renames).
- Return shape uses the discriminated union `ActionResult<T>` (`src/lib/action-helpers.ts`):
  - Success: `{ ok: true, ...payload }`
  - Failure: `{ ok: false, code: ActionErrorCode, error: string, fieldErrors? }`
- Client mutation lifecycles share two single-source helpers:
  - Forms: `actionSubmit` (`src/lib/action-submit.ts`)
  - Non-form actions: `useActionMutation` (`src/hooks/use-action-mutation.ts`)

### 8. Design & Code Quality Mental Models

1. **Composition over one-off construction:** Domain-blind primitives in `src/components/`; domain knowledge in thin adapters. Reuse `shadcn-ui/` first, add from registry second, write custom last.
2. **One source of truth per vocabulary:** Fixed value-sets (`PROJECT_STATUSES`, `PROJECT_HEALTH`, `WORKFLOW_CATEGORIES`, `PRIORITY_LEVELS`, `TEAM_CADENCE_WEEKS`, `RESERVED_SLUGS`, `roles`/`ac`) are defined once; runtime checks, types, DB enums, and UI pickers derive from them.
3. **Scale honesty:** Unbounded reads use `limit + 1` windowing (`sliceWindow()`) with explicit UI disclosure banners — never silent caps or fake infinite scroll.
4. **Honest UI & accessibility:** Semantic HTML, keyboard-operable alternatives to drag-and-drop, WCAG-aware contrast (e.g., luminance-based `StateIcon` ink), zero dead controls or hidden hover-only traps on touch devices.
5. **Strict static guardrails:** Biome nursery rules enforce sorted/shorthand Tailwind classes, ban raw Tailwind colors, and ban arbitrary values; `typedRoutes`, `reactCompiler`, `cacheComponents`, and Lefthook pre-commit checks remain enabled.
6. **Git hygiene:** Plain Conventional Commits with no AI/agent attribution; never commit, push, migrate, or seed without explicit owner approval.

---

## Rejected Alternatives

- **Full textbook Feature-Sliced Design (`widgets/`, `entities/`, `features/`, `shared/` + mandatory `index.ts` barrels):**
  - Over-engineered for Prism's size and introduces friction in Next.js 16 App Router (barrel `index.ts` files blur Server/Client Component boundaries and hurt tree-shaking/dev speed).
- **Moving `src/data/` into `src/features/`:**
  - Weakens the `server-only` security boundary and complicates cross-domain queries, auth hooks, and future API/MCP reuse.
- **Moving `drizzle/` into `src/db/migrations/`:**
  - Breaks Drizzle Kit's default convention and mixes generated SQL/JSON snapshots into authored runtime source code.
- **Moving `src/env.ts` into `src/lib/env.ts`:**
  - Diverges from official `@t3-oss/env-nextjs` guidance without solving a real problem.
- **Swapping `neon-http` to pooled WebSockets solely for `deleteWorkflowState` serializability:**
  - Premature complexity for serverless Vercel deployment until multi-admin contention is evidenced.

---

## Consequences

- Adding a new feature means: schema/table in `src/db/schema/` (if persisted) + `server-only` reads/writes in `src/data/` + Zod schemas & UI under `src/features/<domain>/` + thin route/action wrappers under `src/app/`.
- Cross-feature sharing goes through `src/lib/` (pure data, validation, events, helpers), `src/hooks/` (reusable React hooks), or `src/components/` (domain-blind UI).
- `src/features/settings/` remains strictly focused on the settings shell, account/security, and workspace-general settings.
- Any future architectural deviation must be recorded in a new ADR rather than made silently.

## Deferred Pre-Launch Items

Tracked intentionally outside this ADR until pre-launch hardening:

- Automated unit, integration, and E2E test suite
- CI import-boundary enforcement (preventing circular or upward imports automatically)
- Observability SDKs (Sentry / OpenTelemetry / structured logging)
- Durable background queue for transactional emails (replacing best-effort `after()`)
- Promoting `Content-Security-Policy-Report-Only` to enforcing `Content-Security-Policy`
- Compliance pages and policies (Terms, Privacy, SOC 2/GDPR evidence)
- AI features and MCP tool adapters (consuming `src/data/*` + feature Zod schemas directly)
