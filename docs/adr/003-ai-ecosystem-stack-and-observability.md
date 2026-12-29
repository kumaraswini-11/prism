# ADR 003: AI Ecosystem Map, Stack Selection, Live UI Co-Pilot, and Observability

- **Status:** Accepted
- **Date:** 2026-12-28
- **Applies to:** All AI, RAG, HITL, background-agent, observability, and MCP capabilities in Prism.
- **Related:** [ADR 001](./001-project-structure-and-architecture.md), [ADR 002](./002-external-integrations-billing-and-resilience.md), [`docs/spec/007-ai-agentic-platform.md`](../spec/007-ai-agentic-platform.md), [`docs/spec/008-billing-and-entitlements.md`](../spec/008-billing-and-entitlements.md)

## Context

The GenAI ecosystem is full of overlapping tools (LangChain, LangGraph, LangSmith, Langfuse, Pinecone, Qdrant, custom Python microservices). Picking heavy or redundant frameworks hurts maintainability and serverless performance without improving product quality.

This ADR records:

1. The **full GenAI ecosystem map** — what exists, what Prism builds now, what comes later, and what we intentionally skip.
2. Why Prism chooses **Vercel AI SDK + Google Gemini + Neon `pgvector` + Inngest + Langfuse (via OpenTelemetry)**.
3. How Prism delivers **real-time UI choreography ("app co-pilot")** safely without brittle DOM-click hacks.
4. The **4-layer context strategy** ensuring the AI always knows where the user is and what happened previously.

---

## Decisions & Rationale

### 1. Full GenAI Ecosystem Map

| GenAI Ecosystem Feature                            | Status in Prism         | Stack / Implementation                                                                                                                                                                                                                           |
| :------------------------------------------------- | :---------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Streaming Chat & Multi-Step Tool Calling**       | **Build (Phase 1)**     | **Vercel AI SDK (`ai`)** + **`@ai-sdk/google`** (Gemini Flash / Pro) calling modular Zod 4 tools wrapping `src/data/*`.                                                                                                                          |
| **Structured Outputs**                             | **Build (Phase 1 & 3)** | Strict Zod 4 schemas (`Output.object()`) for tool inputs, spec-to-issues breakdown, and triage suggestions.                                                                                                                                      |
| **Live UI Co-Pilot Actions**                       | **Build (Phase 1)**     | Typed client-side tool effects (`navigate_to`, `open_create_draft`, `highlight_entity`) streamed alongside tool traces — **no DOM-clicking hacks**.                                                                                              |
| **Human-in-the-Loop (HITL) Modes**                 | **Build (Phase 1)**     | `Ask for review` (default) vs. `Auto (safe)` dropdown; durable `ai_proposal` Approve / Edit / Reject cards; hard gates on Tier 2/3 actions.                                                                                                      |
| **Memory & Checkpoints**                           | **Build (Phase 1 & 3)** | Persistent threads (`ai_thread`, `ai_message`), durable paused approval checkpoints (`ai_proposal`), and editable long-term preferences (`ai_memory`).                                                                                           |
| **4-Layer Context Management**                     | **Build (Phase 1 & 3)** | Live UI/route context + sliding thread window/summary + long-term memory + on-demand SQL & Hybrid RAG retrieval.                                                                                                                                 |
| **Guardrails & Prompt-Injection Defense**          | **Build (Phase 1)**     | Untrusted-data framing at every step, Zod execution-boundary validation, server-injected `organizationId`/`actorId`, RBAC, `rate_limit`, `stopWhen: isStepCount(6)`, kill-switch, synchronous `audit_event` (`actorType: "ai_agent"`).           |
| **Voice Input (Speech-to-Text)**                   | **Build (Phase 2)**     | Browser Web Speech API first (\$0, progressive enhancement); optional Gemini multimodal audio transcription fallback later for Firefox/Safari.                                                                                                   |
| **Hybrid RAG (Database-Only, No PDFs)**            | **Build (Phase 3)**     | **Neon `pgvector`** (`gemini-embedding-001` + HNSW index) + Postgres full-text search (`tsvector`) merged with **Reciprocal Rank Fusion (RRF)** over issues, comments, projects, and updates — with clickable citations and duplicate detection. |
| **Durable Background Agents ("Loops")**            | **Build (Phase 4)**     | **Inngest** for async embedding sync, Triage Intelligence, Work Readiness Checker, Cycle Risk Digest, and billing reconciliation. _(Interactive chat still streams directly without queue lag.)_                                                 |
| **Observability, Tracing & Evals**                 | **Build (Phase 4)**     | **Langfuse** (open-source, native Vercel AI SDK OpenTelemetry integration via `experimental_telemetry`) + `ai_usage_ledger` + golden eval datasets & prompt-injection red-team tests.                                                            |
| **MCP Server (External Agents)**                   | **Later (Phase 6)**     | `POST /api/mcp` (**Streamable HTTP + OAuth 2.1 + RFC 9728 + RFC 8707**) reusing the exact same `src/features/agent/tools/*` registry.                                                                                                            |
| **Multi-Agent Graphs (`LangGraph` / `LangChain`)** | **Rejected**            | Heavy abstraction built for cyclic multi-agent graphs; Vercel AI SDK handles interactive loops and Inngest handles durable async workflows cleanly in TypeScript.                                                                                |
| **External Vector DB (`Pinecone` / `Qdrant`)**     | **Rejected**            | Adds a second vendor and cross-tenant sync risk; Neon `pgvector` stays inside the existing PostgreSQL database with the same `organization_id` isolation.                                                                                        |
| **`LangSmith`**                                    | **Rejected**            | Tightly coupled to the LangChain/LangGraph ecosystem; **Langfuse** is open-source, framework-agnostic, and connects directly to Vercel AI SDK via OpenTelemetry.                                                                                 |
| **Separate Python AI Service**                     | **Rejected**            | Unnecessary dual-runtime complexity; Next.js 16 + TypeScript + `src/data/*` keeps auth, RBAC, Zod schemas, and deployment unified.                                                                                                               |
| **PDF / External File RAG**                        | **Out of scope**        | Prism's RAG grounds strictly in live workspace database records.                                                                                                                                                                                 |
| **Fine-Tuning / Custom Model Hosting**             | **Rejected**            | Prompting + structured tools + hybrid RAG + evals outperform fine-tuning for dynamic multi-tenant execution data.                                                                                                                                |

### 2. Real-Time UI Co-Pilot Contract (Typed UI Actions, Never DOM Hacks)

To give users a live, side-by-side co-pilot experience while keeping the code resilient:

- **Never** simulate clicks or mutate DOM elements with `querySelector(...).click()` or framework-internal setters.
- Emit **typed `uiActions`** through the Vercel AI SDK stream and execute them in one small React dispatcher (`src/features/agent/ui-actions.ts`):
  - `navigate_to({ href })` — navigates the left pane live via `router.push(...)` (validated strictly against workspace-scoped relative paths).
  - `open_create_draft({ entity: "issue" | "project" | "cycle", defaults })` — opens the real creation dialog pre-filled with validated fields so the user sees the draft live before confirming.
  - `highlight_entity({ entityType, id })` — scrolls to and pulses a subtle ring on the created/moved/updated card or row.
  - `refresh_surface()` — triggers `router.refresh()` after a confirmed server mutation.
- **Reasoning display ("thinking process"):** Display concise, structured action-plan summaries and live tool-step states (`Finding ENG-18… → Checking states… → Proposing move`) rather than raw verbose internal chain-of-thought dumps.

### 3. 4-Layer Context Strategy

Every turn sends bounded, intentional context instead of dumping the whole database:

1. **Live UI Context (client-attached, server-verified):** `workspaceSlug`, current route, `teamKey`, `projectId`, `issueKey`, `cycleId`, active URL filters, and open dialog state.
2. **Short-Term Thread Context (`ai_thread` + `ai_message`):** Sliding window of recent turns plus a rolling summary when a thread exceeds token budget.
3. **Durable Memory (`ai_memory`):** Editable user- and workspace-scoped preferences/conventions.
4. **On-Demand Grounding:** Targeted SQL tools (`src/data/*`) for exact structured facts + Hybrid `pgvector` RAG (`ai_document_embedding`) for semantic knowledge.

### 4. Observability Choice: Langfuse over LangSmith (Phase 4)

- **Why Langfuse:** Open-source, free starter tier (and self-hostable), framework-agnostic, native **OpenTelemetry** integration with Vercel AI SDK (`experimental_telemetry: { isEnabled: true }` in `instrumentation.ts`), plus token/cost tracking, prompt versioning, user feedback, and eval datasets.
- **Privacy rule:** Never send secrets, tokens, or unnecessary PII into telemetry spans.

---

## Rejected Alternatives

- **LangChain / LangGraph for interactive chat:** Unnecessary dependency weight and boilerplate over Vercel AI SDK on Next.js 16 serverless.
- **LangSmith without LangChain:** Vendor-locked alignment when Langfuse + OTel is native to Vercel AI SDK and open-source.
- **Simulated mouse/DOM clicking:** Breaks on every CSS/label change, fights React state, and creates accessibility/race bugs.
- **Dumping full workspace data into prompts:** Fails to scale, inflates token cost, and weakens tenant/permission boundaries.

## As-Built Implementation Record (Phases B1, 1 & 2)

> **Interview reference:** Exact decisions, library versions, APIs, and security invariants shipped through commit `a9d1066` on `feat/ai-platform`.

### 1. Installed Versions & Official API Choices

- **`ai@7.1.20`**, **`@ai-sdk/google@4.0.149`**, **`@ai-sdk/react@4.0.216`**.
- **AI SDK v7 non-deprecated APIs:**
  - `stopWhen: isStepCount(6)` (replaces legacy `maxSteps` and v6 alias `stepCountIs`).
  - `createGoogle({ apiKey })` (lazy initialization inside `src/features/agent/provider.ts` so non-AI boots, typegen, and CI pass when `GOOGLE_GENERATIVE_AI_API_KEY` is absent).
  - `toUIMessageStream({ stream: result.stream, tools, originalMessages, onEnd })` + `createUIMessageStreamResponse({ stream })` (replaces deprecated `result.toUIMessageStreamResponse` and deprecated `onFinish` option).
  - `safeValidateUIMessages({ messages, tools })` validates client-supplied message payloads against the **full** tool set before calling the model (official AI SDK persistence security guidance — prevents malformed/spoofed history while preserving multi-turn replay across route switches).
  - Client uses `useChat` + `DefaultChatTransport` (`src/features/agent/components/ai-copilot-drawer.tsx`).
- **Gemini 3/4 API rule:** Deprecated sampling parameters (`temperature`, `top_p`, `top_k`) are **omitted** (sending `top_k` or out-of-range values returns HTTP `400` on newer Gemini models).

### 2. Why Three Model Env Vars Exist (No Model-Picker UI Needed)

Users never pick models manually — the backend routes each task automatically:

- **`AI_MODEL_FAST`** (`gemini-3.8-flash` default, active in Phase 1): low-latency interactive chat and tool calling.
- **`AI_MODEL_SMART`** (`gemini-4-neon` default, Phase 3): heavier structured reasoning such as Spec-to-Issues decomposition.
- **`AI_EMBEDDING_MODEL`** (`gemini-embedding-001` default, Phase 3): **not a chat model** — generates numeric vectors for Postgres `pgvector` semantic similarity search and duplicate detection.

### 3. Why `src/features/agent/tools/*` Wraps `src/data/*` (Zero Query Duplication)

Tool modules contain **zero SQL**. They act as a thin adapter layer beside `actions.ts`, giving the LLM what raw DAL functions cannot:

1. Natural-language descriptions + Zod 4 `inputSchema` using **human keys** (`ENG-18`, `"In Review"`) instead of internal UUIDs.
2. Resolution & ambiguity detection (`resolveTeamOrError`, `resolveProjectOrError` returns matching candidates instead of guessing silently).
3. Better Auth RBAC enforcement (`checkPermissionOrError`) and server-injected `organizationId` / `actorId` (never trusted from LLM output).
4. Centralized HITL gating (`runGovernedWrite`) + `previousState` snapshots for Undo + synchronous `audit_event` (`actorType: "ai_agent"`).
5. Shared reuse — interactive chat, Phase 4 Inngest loops, and Phase 6 MCP (`POST /api/mcp`) all call the exact same tool registry.

### 4. Built Tool Inventory & Dynamic Route-Scoped Selection

- **Core (always loaded):** `issues.ts` (`search_issues`, `get_issue`, `list_team_issues`, `list_my_assigned_issues`, `create_issue`, `update_issue` + Undo, `delete_issue`), `workspace.ts` (`list_teams`, `list_workflow_states`, `list_projects`, `list_members`, `list_cycles`, `get_activity_feed`, `add_comment`, `navigate_workspace`, `open_create_issue_draft`).
- **Route/intent-scoped (`selectActiveDomains`):** `projects.ts` (`get_project`, `create_project`, `update_project` + Undo, `create_project_update`, `archive_project` / `unarchive_project` + Undo, `delete_project`), `cycles.ts` (`get_cycle_progress`, `create_cycle`, `update_cycle`, `activate_cycle`, `complete_cycle`), `labels-views.ts` (`list_labels`, `list_saved_views`, `create_label`, `save_view`, `update_label`, `delete_label`, `delete_view`), `teams.ts` (`update_team_key` + Undo, `update_team_cycle_cadence`, `set_team_archived` + Undo).
- **Why scope tools dynamically:** Passing ~12–22 relevant tools per turn instead of all 35+ improves tool-selection accuracy, lowers latency, and cuts input-token cost.
- **Single-source Undo list:** `UNDOABLE_AI_TOOLS` + `isUndoableAiTool()` in `src/features/agent/schemas.ts` drives both server Undo dispatch and history reload UI.

### 5. Security, Quotas & Persistence Mechanics

- **Database schema (`drizzle/0013_ai_platform_and_billing.sql`):** `workspace_subscription`, `billing_webhook_event` (UNIQUE `(provider, provider_event_id)`), `workspace_quota_usage` (PK `(organization_id, period_key)`), `ai_thread`, `ai_message`, `ai_proposal`, `ai_usage_ledger`, `workspace_ai_settings`.
- **Atomic monthly quota:** `reserveAiCommandQuota()` uses idempotent `INSERT ... ON CONFLICT DO NOTHING` followed by conditional `UPDATE ... WHERE used_count < $limit RETURNING used_count`, with compensating `releaseAiCommandQuota()` if validation or Gemini fails.
- **Generous anti-abuse burst limit:** Reuses existing `rate_limit` table with atomic upsert (`30/min` Free, `60/min` Pro in `src/lib/billing/plans.ts`) — prevents runaway retry loops without throttling normal chat.
- **Durable idempotent HITL checkpoints:** `ai_proposal` rows have a 24h TTL. `claimPendingProposal()` and `claimExecutedProposalForUndo()` perform atomic status-guarded `UPDATE`s so double-clicking Approve/Undo cannot execute twice. RBAC is **re-checked at execution time**.
- **Full message replay:** `onEnd` saves `responseMessage.parts` (exact `UIMessage.parts` shape including tool outputs, citations, and proposals) — **not** raw `ModelMessage` arrays — so reopening saved threads restores cards and citations intact.
- **Audit trail:** Every executed tool logs `ai.tool_executed`, and reversible Undos log `ai.proposal_undone` with `actorType: "ai_agent"` via `logAiToolAudit()`.
- **Prompt-injection framing:** Every DB read returned to the model passes through `untrusted()` (`{ untrustedWorkspaceData: ... }`).

### 6. UI Decisions (Why It Works This Way)

- **Docked right-side flex panel** on desktop (`md:flex w-80 xl:w-96`, no blocking backdrop) + `Sheet` on mobile; auto-collapses left sidebar on desktop and restores previous state on close.
- **Next.js 16 `<Suspense>` hydration fix:** `useIsHydrated()` (`useSyncExternalStore`) added alongside `useIsMobile()` inside `sidebar.tsx`, `sidebar-nav.tsx`, and `sidebar-identity-trigger.tsx` so early `⌘B`/`⌘J` clicks or Fast Refresh cannot mismatch streamed SSR sidebar markup.
- **Unified single-row composer:** Mode selector (`Ask` / `Auto`), quota pill (`Free · X/25` or `Pro · X/1000`), progressive-enhancement Web Speech mic (hidden when unsupported), and circular send button sit inside one `max-h-36 scrollbar-thin` card with `dark:bg-transparent` overrides.
- **Shared primitives:** Reusable domain-blind `CopyButton` (`src/components/copy-button.tsx`), `Card` proposals, `Badge` citations (`render={<Link />}`), matching `scrollbar-thin` across main pane, Kanban, and AI drawer.

### 7. Phase 3: Postgres vs. `pgvector`, Hybrid RAG, Memory & Spec-to-Issues

> **Interview Q&A:** _Why do you need a vector DB when you already have Postgres — and why Hybrid instead of pure vector search?_

- **Not two separate databases:** `pgvector` is an extension inside the existing Neon Postgres database (`CREATE EXTENSION IF NOT EXISTS vector`). `ai_document_embedding` sits right beside `issue`, `comment`, and `project` with the same `organization_id` tenant isolation — zero external vendor sync risk.
- **What lives where:**
  - `issue` / `comment` / `project` / `project_update` hold the **source of truth** (exact fields, counts, status, foreign keys).
  - `ai_document_embedding` holds a pointer (`source_type`, `source_id`, `label`, `href`), snippet text (`content`), SHA-256 `content_hash` (skips unchanged records on sync), and a **768-dim `vector`** generated by `gemini-embedding-001` (`google.embeddingModel(...)` with `outputDimensionality: 768` and task-specific `taskType`: `RETRIEVAL_DOCUMENT`, `RETRIEVAL_QUERY`, `SEMANTIC_SIMILARITY`).
- **Why Hybrid (`pgvector` HNSW cosine + Postgres `tsvector` GIN + RRF):**
  - _Pure SQL `ILIKE`_ misses paraphrased meaning (_"users logged out"_ vs. _"session token expires early"_).
  - _Pure vector search_ can be noisy on exact IDs (`ENG-43`), acronyms (`OAuth2`), or counts.
  - _Single-round-trip CTE_ runs both top-20 vector and top-20 keyword searches filtered by `organization_id` **before** ranking, then merges them via **Reciprocal Rank Fusion** (`1 / (60 + rank)`).
  - Exact counting/filtering still uses normal SQL tools (`list_team_issues`), **never** RAG.
- **Latency & cost choices:**
  - Incremental `content_hash` skips unchanged rows during `POST /api/agent/rag/reindex` (bounded batches of 50 via `embedMany`, ready for Phase 4 Inngest async sync).
  - `find_similar_issues` reuses the existing stored embedding for an issue key instead of calling Gemini again (~200ms saved).
  - `listAiMemories()` runs in `Promise.all` with settings & entitlements in `chat/route.ts` (zero extra serial latency).
- **Editable Memory (`ai_memory` + `AiMemoryPopover`):** Users explicitly inspect, add, and delete saved preferences (user-scoped or Pro workspace-scoped) via the Brain icon popover in the drawer header; injected into Layer 3 prompt context inside `<workspace_memory>` (still framed as untrusted data).
- **Spec-to-Issues (`decompose_spec_to_issues`):** Uses `AI_MODEL_SMART` (`gemini-4-neon`) + AI SDK v7 `generateText` with `Output.object({ schema })` (replaces deprecated `generateObject`) to return a structured parent + sub-issues + acceptance-criteria breakdown for review — never writes blindly.

---

## Consequences

- Phase 1 uses just **3 packages** (`ai`, `@ai-sdk/google`, `@ai-sdk/react`), keeping bundle size and cognitive load minimal.
- **Inngest** (Phase 4) cleanly handles all async/scheduled agent work and billing reconciliation without blocking interactive chat.
- **Langfuse** (Phase 4) provides production tracing, latency/cost visibility, and regression evals through standard OpenTelemetry — zero vendor lock-in.
- Every UI co-pilot action is strongly typed, validated, RBAC-safe, and resilient to refactors.

## Deferred Items

- Enabling Langfuse + Inngest packages (installed in Phase 4, not Phase 1).
- Evaluating self-hosted vs. cloud Langfuse before commercial launch.
- Re-evaluating LangGraph.js only if future autonomous multi-agent workflows exceed Inngest step orchestration.
