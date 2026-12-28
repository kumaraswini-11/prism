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
| **Guardrails & Prompt-Injection Defense**          | **Build (Phase 1)**     | Untrusted-data framing at every step, Zod execution-boundary validation, server-injected `organizationId`/`actorId`, RBAC, `rate_limit`, `stopWhen: stepCountIs(N)`, kill-switch, synchronous `audit_event` (`actorType: "ai_agent"`).           |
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

## Consequences

- Phase 1 starts with just **2 packages** (`ai`, `@ai-sdk/google`), keeping bundle size and cognitive load minimal.
- **Inngest** (Phase 4) cleanly handles all async/scheduled agent work and billing reconciliation without blocking interactive chat.
- **Langfuse** (Phase 4) provides production tracing, latency/cost visibility, and regression evals through standard OpenTelemetry — zero vendor lock-in.
- Every UI co-pilot action is strongly typed, validated, RBAC-safe, and resilient to refactors.

## Deferred Items

- Enabling Langfuse + Inngest packages (installed in Phase 4, not Phase 1).
- Evaluating self-hosted vs. cloud Langfuse before commercial launch.
- Re-evaluating LangGraph.js only if future autonomous multi-agent workflows exceed Inngest step orchestration.
