<div align="center">

<img src="./docs/assets/prism-mark.svg" width="72" alt="Prism logo" />

# Prism

**The execution workspace for teams that ship.**

Plan cycles, track project health, and move issues through a fast, keyboard-first workflow — free of legacy tracker clutter.

[Why Prism](#why-prism) · [Features](#features) · [Quickstart](#quickstart) · [Documentation](#documentation)

[![CI](https://img.shields.io/github/actions/workflow/status/kumaraswini-11/prism/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/kumaraswini-11/prism/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-F97066?style=flat-square)](LICENSE)

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-FBF0DF?style=flat-square&logo=bun&logoColor=000000)](https://bun.sh/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=000000)](https://orm.drizzle.team/)
[![Better Auth](https://img.shields.io/badge/Better_Auth-18181B?style=flat-square)](https://www.better-auth.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

<!-- Product interface screenshots use illustrative demo data. -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/board-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/board-light.png" />
  <img alt="Prism Kanban board showing filtered engineering work across backlog, todo, in progress, done, and canceled states" src="./docs/assets/board-dark.png" />
</picture>

</div>

---

## Why Prism?

In optics, a **prism** turns scattered white light into an ordered spectrum. Prism does the same for product execution — refracting scattered ideas, ownership, dates, priorities, and status into one clear operating picture.

Legacy trackers often bog teams down in configuration and manual ticket grooming, while lightweight tools can lack the structure required for real delivery. **Prism is built for both speed and structure:**

- **Keyboard-first velocity:** Navigate boards, filter views, and update issues with `Cmd/Ctrl + K`, navigation chords, and keyboard-operable dialogs — all documented in the `?` shortcuts sheet, from sidebar toggle (`Cmd/Ctrl + B`) to theme switch (`Cmd/Ctrl + Shift + L`).
- **Structured without friction:** Workspaces contain teams; teams run cycles and execute issues, while workspace-level projects group delivery across teams.
- **Honest execution data:** Computed progress, explicit cycle state, enforced permissions, and rendered-of-total scale counts — no decorative product truth.
- **AI-native by design, not by buzzword:** The long-term vision is spec-to-execution automation. That AI engine is deliberately roadmap scope, not shipped v1 functionality; today's release builds the reliable work graph it will stand on.

---

## Features

### Plan & execute

- **Issues & sub-issues:** Parent/child issue hierarchy with priorities, estimates, assignees, labels, due dates, comments, and activity timelines.
- **Unified Kanban & list views:** A drag-and-drop board backed by fractional indexing, plus a high-density list sharing the same manual order.
- **URL-native filters & saved views:** Filter by state, assignee, priority, label, project, or cycle — then bookmark or share the exact lens.
- **My Work:** Focus on open work assigned to you, then jump back into recently created issues across teams.
- **Instant capture:** Create issues from board columns, the sidebar rail, or the `c` key — the destination team and status are already correct before you type.

### Run cycles & track projects

- **Deliberate cycle management:** Explicit upcoming, active, and completed cycles; one active cycle per team; cadence continuity; lossless rollover of unfinished work.
- **Honest project health:** Progress computed from non-canceled issues alongside `On track`, `At risk`, and `Off track` project updates.
- **Workspace Home:** A consolidated operational dashboard for assigned work, active cycles, project health, and recent activity.
- **Visual identity:** Curated icon-and-color identity for teams and projects — glyphs scan faster than text in the sidebar, and every creation flow previews the choice live.

### Administer securely & scale honestly

- **Workspaces & RBAC:** Multi-tenant organizations with teams, email invitations, and fixed `Owner` / `Admin` / `Member` access control.
- **Team operations:** Configure workflow states, workspace/team labels, cadence, team keys, and archive behavior without leaving settings.
- **Account protection:** Email/password authentication, Google OAuth support, TOTP multi-factor authentication with backup codes, and active-session management.
- **Bounded scale performance:** Per-state SQL windowing keeps large team boards bounded, with rendered-of-total counts and explicit hidden-row disclosure.

---

## Quickstart

**Prerequisites:** Node.js `>= 20.9`, [Bun](https://bun.sh/) `>= 1.4`, and a [Neon](https://neon.com/) PostgreSQL database.

```bash
# 1. Clone and install dependencies
git clone https://github.com/kumaraswini-11/prism.git
cd prism
bun install

# 2. Create your environment file
cp .env.example .env
# Edit .env and set BETTER_AUTH_SECRET + DATABASE_URL (BETTER_AUTH_URL defaults to http://localhost:3000)

# 3. Apply the committed migrations, then start the dev server
bun run db:migrate
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

Configure Resend and Google OAuth variables for real email delivery and social sign-in; production validation expects them. See [`.env.example`](.env.example) for the full contract.

### Demo data

For a populated workspace — realistic issues, cycles in flight, project history, and two workspaces to switch between — seed the fictional demo dataset:

```bash
NODE_ENV=development bun scripts/seed-demo.ts --reset
```

On Windows PowerShell:

```powershell
$env:NODE_ENV="development"; bun scripts/seed-demo.ts --reset
```

**This wipes the entire database** and replaces it with demo content; `--reset` is the confirmation. Sign in with the seeded account:

| Email              | Password   |
| ------------------ | ---------- |
| `maya@beaconhq.io` | `demo1234` |

Maya is a member of both seeded workspaces — **Beacon** (the main demo) and **Tandem** (an early-stage startup) — so the workspace switcher is fully exercisable.

### Verify changes

```bash
bun run lint
bun run typecheck
bun run build
```

Lefthook runs Biome automatically on staged files during pre-commit. Other useful scripts: `bun run db:generate` (generate Drizzle migrations after schema changes), `bun run db:studio` (inspect database tables), and `bun run email:dev` (preview React Email templates).

Manual domain probes live in [`scripts/`](scripts/) and are intentionally explicit operator utilities, not part of application startup.

<!-- ---

## Documentation

- [`docs/adr/`](docs/adr/README.md) — Architecture Decision Records (project structure, feature roofs, DAL, and engineering standards).
- [`docs/blueprint.md`](docs/blueprint.md) — Product blueprint and domain model.
- [`docs/spec/`](docs/spec/) — Feature specifications.
- [`AGENTS.md`](AGENTS.md) — Binding conventions for contributors and coding agents. -->

---

## License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.
