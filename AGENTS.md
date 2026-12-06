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
