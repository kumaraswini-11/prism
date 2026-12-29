import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

// AI platform tables for Phase 1 (Spec 007): persistent chat threads, ordered
// messages/tool traces, durable HITL checkpoints, append-only usage ledger,
// and per-workspace AI governance settings.

export const aiThread = pgTable(
  "ai_thread",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New conversation"),
    // "ask" | "auto_safe"
    mode: text("mode").notNull().default("ask"),
    contextSnapshot: jsonb("context_snapshot"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("ai_thread_org_user_updated_idx").on(
      table.organizationId,
      table.userId,
      table.updatedAt,
    ),
  ],
);

export const aiMessage = pgTable(
  "ai_message",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => aiThread.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // "user" | "assistant" | "tool"
    role: text("role").notNull(),
    // Serialized UIMessage parts array so tool calls, citations, and text
    // replay cleanly across page reloads.
    parts: jsonb("parts").notNull(),
    model: text("model"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("ai_message_thread_created_idx").on(table.threadId, table.createdAt),
    index("ai_message_org_created_idx").on(
      table.organizationId,
      table.createdAt,
    ),
  ],
);

// Durable Human-in-the-Loop checkpoints. Paused proposals survive refreshes
// and serverless restarts; approving executes directly through src/data/*.
export const aiProposal = pgTable(
  "ai_proposal",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => aiThread.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toolName: text("tool_name").notNull(),
    args: jsonb("args").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    changes: jsonb("changes").notNull().default([]),
    // "read" | "write_safe" | "write_confirm" | "write_destructive"
    tier: text("tier").notNull(),
    // "pending" | "approved" | "rejected" | "executed" | "failed" | "expired" | "undone"
    status: text("status").notNull().default("pending"),
    previousState: jsonb("previous_state"),
    result: jsonb("result"),
    expiresAt: timestamp("expires_at").notNull(),
    resolvedAt: timestamp("resolved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("ai_proposal_org_status_idx").on(
      table.organizationId,
      table.status,
      table.createdAt,
    ),
    index("ai_proposal_thread_created_idx").on(table.threadId, table.createdAt),
  ],
);

// Append-only token/cost analytics log (complements hard quota counter in
// workspace_quota_usage).
export const aiUsageLedger = pgTable(
  "ai_usage_ledger",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    feature: text("feature").notNull().default("copilot_chat"),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    estimatedCostUsd: numeric("estimated_cost_usd", {
      precision: 12,
      scale: 6,
    })
      .notNull()
      .default("0"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("ai_usage_ledger_org_created_idx").on(
      table.organizationId,
      table.createdAt,
    ),
  ],
);

// Per-workspace governance & kill-switch.
export const workspaceAiSettings = pgTable("workspace_ai_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  aiEnabled: boolean("ai_enabled").notNull().default(true),
  // "ask" | "auto_safe"
  maxMode: text("max_mode").notNull().default("auto_safe"),
  monthlyTokenBudget: integer("monthly_token_budget"),
  allowVoice: boolean("allow_voice").notNull().default(true),
  allowMcp: boolean("allow_mcp").notNull().default(false),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Phase 3 — Editable long-term AI memory (user- or workspace-scoped).
export const aiMemory = pgTable(
  "ai_memory",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // Null when scope === "workspace"; set to owner user ID when scope === "user".
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    // "user" | "workspace"
    scope: text("scope").notNull(),
    key: text("key").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("ai_memory_org_scope_user_idx").on(
      table.organizationId,
      table.scope,
      table.userId,
      table.updatedAt,
    ),
  ],
);

// Phase 3 — Hybrid RAG index (pgvector 768-dim cosine HNSW + Postgres FTS GIN).
// Lives inside the same Neon Postgres database so tenant isolation uses the
// exact same organization_id boundary with zero external vector-DB sync risk.
export const aiDocumentEmbedding = pgTable(
  "ai_document_embedding",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // "issue" | "comment" | "project" | "project_update"
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id").notNull(),
    label: text("label").notNull(),
    href: text("href").notNull(),
    content: text("content").notNull(),
    contentHash: text("content_hash").notNull(),
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("ai_doc_embedding_org_source_uq").on(
      table.organizationId,
      table.sourceType,
      table.sourceId,
    ),
    index("ai_doc_embedding_hnsw_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops"),
    ),
    index("ai_doc_embedding_fts_idx").using(
      "gin",
      sql`to_tsvector('english', ${table.content})`,
    ),
  ],
);
