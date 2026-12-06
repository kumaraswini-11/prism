<div align="center">

# Prism

**Turn unstructured ideas into shipping software.**

An AI-native issue tracker and sprint workspace built for speed—refract messy product specs into clear, executable workflows.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-1.4.5-FBF0DF?style=for-the-badge&logo=bun&logoColor=000000)](https://bun.sh/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-19-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=for-the-badge&logo=drizzle&logoColor=000000)](https://orm.drizzle.team/)
[![License: MIT](https://img.shields.io/badge/License-MIT-F97066?style=for-the-badge)](LICENSE)

![Prism Preview](./public/preview.png)

</div>

---

## Why Prism? (The Thought Process)

In optics, a **prism** takes a single beam of unstructured white light and splits it into an ordered, visible spectrum.

Modern software teams face the exact opposite problem with legacy tools: project trackers like Jira create heavy administrative overhead—forcing engineers to manually write tickets, groom backlogs, and drag cards across boards—while lightweight tools lack the hierarchy needed for real product delivery.

**Prism bridges that gap:**

- **Opinionated Speed over Endless Config:** Inspired by Linear's keyboard-first UX, zero-clutter layout, and structured hierarchy (`Projects → Issues → Sub-issues`).
- **AI as a First-Class Engine, Not a Bolt-On:** Instead of treating AI as a sidebar chatbot, Prism embeds AI directly into planning and execution—turning raw specs into structured issues and eliminating repetitive status busywork.
- **Eye-First Interface:** Built with low-glare dark/light surfaces and warm accents designed for multi-hour daily focus without visual fatigue.

---

## Core Features (v1 MVP)

> _Focused on shipping a rock-solid core first, with advanced Agile cycles, GitHub PR automation, and AI sprint planning rolling out incrementally._

### 1. Workspace & Hierarchical Issue Tracking

- **Multi-Tenant Workspaces & RBAC:** Create workspaces, invite teammates, and manage role-based access (`Owner`, `Admin`, `Member`, `Viewer`).
- **Structured Work Modeling:** Organize deliverables across **Projects → Issues → Sub-issues** with priorities (`Urgent`, `High`, `Medium`, `Low`), status workflows, labels, assignees, and due dates.
- **Dual-Lens Execution Views:** Seamlessly switch between an interactive **Drag-and-Drop Kanban Board** (backed by fractional indexing for O(1) reordering) and a **High-Density List View** with instant filtering.
- **Keyboard-First Command Palette (`Cmd + K`):** Create issues, switch views, assign owners, and update statuses without leaving the keyboard.

### 2. AI Spec-to-Tasks Engine

- **PRD & Idea Refraction:** Paste rough feature notes, bug descriptions, or meeting takeaways—Prism streams a structured breakdown of actionable tasks, acceptance criteria, and effort estimates directly into your project.
- **Instant Context Summaries:** Condense long issue descriptions and activity threads into crisp, scannable bullet points for fast onboarding.

---

## Roadmap

- [x] Core Auth, Multi-Workspace RBAC & Issue Hierarchy
- [x] Interactive Kanban Board & Filterable List View
- [x] Streaming AI Spec-to-Tasks Generator
- [ ] **Sprints / Cycles & Triage Inbox** (auto-rolling unfinished tasks & incoming bug triage)
- [ ] **Semantic Duplicate Detection** (`pgvector` similarity checks while creating issues)
- [ ] **Two-Way GitHub Integration** (auto-move issues to _In Review_ / _Done_ on PR events)

---

## Architecture & Tech Stack

| Layer                 | Technology                                     | Rationale                                                                                                             |
| :-------------------- | :--------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **Framework**         | **Next.js 16 (App Router)**                    | Unified full-stack TypeScript codebase with Server Components, Server Actions, and native streaming for AI responses. |
| **Runtime & Tooling** | **Bun**                                        | Ultra-fast dependency resolution, script execution, and built-in test runner.                                         |
| **UI & Styling**      | **React 19, Tailwind CSS, shadcn/ui, dnd-kit** | Accessible, composable primitives paired with smooth, accessible drag-and-drop interactions.                          |
| **Validation & API**  | **Zod + Server Actions / Route Handlers**      | End-to-end type safety and strict schema validation across client and server boundaries.                              |
| **Database & ORM**    | **PostgreSQL + Drizzle / Prisma ORM**          | Relational integrity for workspaces, hierarchies, permissions, and future `pgvector` embeddings.                      |
| **AI Layer**          | **Vercel AI SDK**                              | Real-time token streaming and structured JSON output generation for task decomposition.                               |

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

4. **Push the database schema**

   ```bash
   bun run db:push
   ```

5. **Start the development server**

   ```bash
   bun run dev
   ```

---

## License

Distributed under the MIT License. See `LICENSE` for more information.
