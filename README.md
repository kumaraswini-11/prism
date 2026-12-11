<div align="center">

# Prism

**Turn unstructured ideas into shipping software.**

An AI-native issue tracker and execution workspace built for speed — keyboard-first, low-clutter, and honest about what it does. The long-term ambition: refract messy product specs into clear, executable workflows with an AI-native engine.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-1.4.5-FBF0DF?style=for-the-badge&logo=bun&logoColor=000000)](https://bun.sh/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-19-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=for-the-badge&logo=drizzle&logoColor=000000)](https://orm.drizzle.team/)
[![better-auth](https://img.shields.io/badge/better--auth-1.7-4F46E5?style=for-the-badge)](https://better-auth.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-components-000000?style=for-the-badge&logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)
[![nuqs](https://img.shields.io/badge/nuqs-2.10-E05338?style=for-the-badge)](https://nuqs.dev/)
[![Zod](https://img.shields.io/badge/Zod-4.6-3E67B1?style=for-the-badge&logo=zod&logoColor=white)](https://zod.dev/)
[![t3-env](https://img.shields.io/badge/t3--env-0.13-7D4CC8?style=for-the-badge)](https://env.t3.gg/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F97066?style=for-the-badge)](LICENSE)

![Prism Preview](./public/preview.png)

</div>

---

## Why Prism? (The Thought Process)

In optics, a **prism** takes a single beam of unstructured white light and splits it into an ordered, visible spectrum.

Modern software teams face the exact opposite problem with legacy tools: project trackers like Jira create heavy administrative overhead—forcing engineers to manually write tickets, groom backlogs, and drag cards across boards—while lightweight tools lack the hierarchy needed for real product delivery.

**Prism bridges that gap:**

- **Opinionated Speed over Endless Config:** Inspired by Linear's keyboard-first UX, zero-clutter layout, and structured hierarchy (`Projects → Issues → Sub-issues`).
- **AI as the North Star:** The founding ambition is an AI-native engine — turning raw specs into structured issues and eliminating repetitive status busywork, embedded in the workflow rather than bolted on as a sidebar chatbot. **This engine is not built yet** — the execution foundation below is what it will stand on, and it is being built first, properly.
- **Eye-First Interface:** Built with low-glare dark/light surfaces and warm accents designed for multi-hour daily focus without visual fatigue.

---

## Core Features (what exists today)

### 1. Workspace & Hierarchical Issue Tracking

- **Multi-Tenant Workspaces & RBAC:** Create workspaces, invite teammates, and manage role-based access (`Owner`, `Admin`, `Member`).
- **Structured Work Modeling:** Organize deliverables across **Projects → Issues → Sub-issues** with priorities (`Urgent`, `High`, `Medium`, `Low`), per-team status workflows, labels, assignees, and due dates.
- **Dual-Lens Execution Views:** Switch between an interactive **drag-and-drop Kanban board** (fractional indexing — O(1) reorders, no position renumbering) and a **high-density list view**.
- **URL-Native Filtering:** Filter by state, assignee, priority, label, project, and cycle — the URL _is_ the state, so every filtered view is shareable by copying the link.
- **Saved Views:** Name and keep a team's filtered lens (display mode included) — workspace-shared, one click to reapply.
- **My Work:** A personal execution surface across all teams — everything assigned to you grouped by execution state, everything you created, one click from anywhere.

### 2. Keyboard-First, Honestly

- **Command Palette (`Cmd/Ctrl + K`):** Jump anywhere, search every issue by key or title, create projects and teams — with a visible header trigger so the feature is discoverable, not tribal knowledge.
- **Navigation Chords:** `g h` Home, `g m` My Work, `g p` Projects; `c` creates an issue; `?` opens the shortcut reference sheet. Chords never fire while typing.
- **Full keyboard operability:** creation dialogs autofocus, Enter submits, Escape closes — verified as a release gate, not assumed.

### 3. Engineering Integrity

- **Honest UI as a hard rule:** no dead controls — if a control renders, it works; if a permission forbids it, it doesn't render.
- **Scale-tested, not scale-assumed:** seeded probes (500+ issues in one team) measure degradation points empirically; concurrency probes hammer ordering writes to prove correctness.
- **Cross-tenant isolation enforced in the data layer** and verified by probe — not by carefulness.

---

## Roadmap

- [x] Core Auth, Multi-Workspace RBAC & Issue Hierarchy
- [x] Interactive Kanban Board & Filterable List View
- [x] Command palette, navigation chords & keyboard-first operability
- [x] My Work surface & saved views
- [ ] **AI Spec-to-Tasks Engine** (the north star — streams structured task breakdowns from raw specs; not started)
- [x] **Sprints / Cycles** (explicit activation/completion with rollover of unfinished issues)
- [ ] **Intake / Triage workflows** (post-release forms/intake lane, not part of v1)
- [ ] **Semantic Duplicate Detection** (`pgvector` similarity checks while creating issues)
- [ ] **Two-Way GitHub Integration** (auto-move issues to _In Review_ / _Done_ on PR events)

---

## Architecture & Tech Stack

| Layer                 | Technology                                     | Rationale                                                                                                             |
| :-------------------- | :--------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **Framework**         | **Next.js 16 (App Router)**                    | Unified full-stack TypeScript codebase with Server Components, Server Actions, and native streaming for AI responses. |
| **Runtime & Tooling** | **Bun**                                        | Ultra-fast dependency resolution and script execution.                                                                |
| **UI & Styling**      | **React 19, Tailwind CSS, shadcn/ui, base-ui** | Accessible, composable primitives with honest interaction semantics.                                                  |
| **Validation & API**  | **Zod + Server Actions**                       | End-to-end type safety and strict schema validation across client and server boundaries.                              |
| **Database & ORM**    | **PostgreSQL + Drizzle ORM**                   | Relational integrity for workspaces, hierarchies, permissions, and future `pgvector` embeddings.                      |
| **Auth**              | **better-auth**                                | Session management, multi-tenant organizations, and enforced permissions in the data layer.                           |

Internal invariants (data-access layering, audit discipline, caching rules) are documented in `AGENTS.md`; product evolution is specced in `docs/spec/`.

---

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) `>= 1.4` installed
- A PostgreSQL database instance (local or hosted via Neon / Supabase)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/<your-username>/prism.git
   cd prism
   ```

2. **Install dependencies**

   ```bash
   bun i
   ```

3. **Configure environment variables**

   ```bash
   cp .env.example .env
   ```

4. **Generate and apply the database migrations**

   ```bash
   bun run db:generate
   bun run db:migrate
   ```

5. **Start the development server**

   ```bash
   bun run dev
   ```

---

## License

Distributed under the MIT License. See `LICENSE` for more information.
