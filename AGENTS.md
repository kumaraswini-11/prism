# Prism Agent Guidelines

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Rules

1. **Conventional Commits & Git Hygiene:**
   - Commit messages feed semantic versioning and changelogs (`feat(...)`, `fix(...)`, `chore(...)`, `docs(...)`).
   - **Never commit, push, or create a new branch unless the owner explicitly asks** — stage nothing preemptively; present the diff for review first.
   - Commit messages must be plain Conventional Commit text — **no AI/agent attribution** (no "Generated with", `Co-Authored-By` bot trailers, or tool mentions) anywhere in the message.
2. **Code Quality & UI/UX Bar:**
   - All code follows **DRY + SOLID** — extract shared logic, keep components/modules single-responsibility, and depend on abstractions rather than concretes.
   - Design for reuse and scale (an enterprise-grade codebase, not demo code).
   - Apply UI/UX best practices by default: semantic HTML, accessibility (ARIA, keyboard navigation, contrast), responsive-first layout, and honest UI (no dead controls).
   - Use correct domain terminology and user-friendly copy. When unsure of the idiomatic pattern for a library/framework, check its official docs before implementing.
   - **Official documentation takes priority.** When official docs, official examples, or a framework's own guidance describe a pattern, structure, or naming, follow them by default — community alternatives, personal preference, and even repo-local habit yield to official guidance. Deviations are allowed only with a documented, concrete reason (recorded in the unit's spec), never silently. When unsure of the idiomatic pattern, check the official docs before implementing — and prefer the newest applicable official source.

3. **UI Component Lookup Order (`src/components/`):**
   - **First, reuse what exists in `src/components/`:** check CLI-generated primitives in `src/components/shadcn-ui/` and shared composed components directly in `src/components/` before building anything.
   - **If nothing fits, use the shadcn/ui registry:** find a component that suits the requirement and add it with the shadcn CLI into `src/components/shadcn-ui/` — never hand-copy a component that exists in the registry.
   - **Build custom only as the last resort.** Custom composed components live directly in `src/components/` (or a domain subfolder inside it), compose `src/components/shadcn-ui/` primitives, and merge classes through the shared `cn` utility — never fork a primitive to create a composition.
   - **Atomic design is a mental model, not a folder structure.** Think in atoms → molecules when composing, but never create `atoms/`, `molecules/`, or `organisms/` directories — the only structural boundary is generated primitives (`shadcn-ui/`) versus handwritten compositions (`components/`).

## Architecture Lock (established in spec 002 — binding for all future work)

1. **Server-only data access lives in `src/data/`** — domain-organized modules, each starting with `import "server-only"`. Pages and actions never query the database or auth API directly; they go through these helpers. `requireSession` is `React.cache()`-wrapped — read it, never pass sessions through client props.
2. **Thin actions, fat DAL.** Server Actions colocate with their routes in `app/` and only validate/delegate via `runWorkspaceAction` (`src/data/workspace.ts`) using structured `ActionResult` helpers (`src/lib/action-helpers.ts`); authorization, error-code mapping, and logic live in `src/data/`. Plugin-owned operations (org creation, invitations) may go through `authClient` directly in forms, matching the auth-forms precedent.
3. **cacheComponents pattern — non-negotiable:** request-time reads (`headers()`, `cookies()`, `params`, `searchParams`) never sit in the prerendered shell. On dynamic routes, `params` is awaited _inside_ the `<Suspense>` boundary, not before it. Layout session gates push the await into a boundaried child component.
4. **typedRoutes dynamic hrefs:** cast through `as Route` (or `Parameters<typeof router.push>[0]`) — documented narrowing, never `any`. If generated types and tsc disagree, delete `tsconfig.tsbuildinfo` before suspecting anything else.
5. **Schema ownership:** `src/db/schema/auth.ts` is better-auth generated — never hand-edit (the CLI overwrites). Domain tables get their own modules in `src/db/schema/`, exported through the barrel. Regenerate with `bun run auth:generate` after auth config changes, then `db:generate` + inspect the SQL + `db:migrate`.
6. **Audit events are written synchronously** through `data/audit.ts` — never fire-and-forget in serverless. New membership/security/domain events hook in at the better-auth `organizationHooks` layer or the domain write path.
7. **URL is workspace context.** `/[workspaceSlug]` carries tenancy; switching means navigating. Reserved slugs live in `src/lib/reserved-slugs.ts` — extend the denylist whenever a root-level static route is added.
8. **Schema & vocabulary placement.** All Server Action input schemas live in `src/features/<domain>/schemas.ts` (never inline in `actions.ts`) and build on shared primitives in `src/lib/validation.ts`. Pure vocabularies imported by `src/db/schema/` stay in `src/lib/` (never `src/features/`, avoiding layer inversion).
9. **Feature roofs & acyclic dependencies.** Domain components, schemas, and helpers live under one feature roof (`src/features/<domain>/`); `src/features/settings/` holds only the settings shell, account, and workspace-general surfaces. Cross-feature constants/events live in `src/lib/` and reusable non-form mutation hooks live in `src/hooks/` — zero circular imports between features.

## Design Mental Models

1. Composition over one-off construction. Build domain-blind reusable primitives; keep domain knowledge in thin adapters. If a second consumer would force changes inside the primitive, the boundary is wrong. DRY deduplicates knowledge, not lines — a shared component bundling two concerns is coupling, not reuse. Extract early — when heavy reuse is foreseeable, not after repetition lands: repeated lines compound into drift and inconsistency, and one-line usage is what keeps the codebase clean, consistent, and scalable. Discuss the shape before building.
2. One source of truth per vocabulary. Every fixed value-set is defined once, completely; consumers derive everything from it. Duplicated or re-assembled copies are violations — refactor on sight.
3. Scale honesty. Every surface has a stated, measured scale answer. Find the real degradation point first; optimize only on evidence. Never pretend infinity, never pre-optimize.
