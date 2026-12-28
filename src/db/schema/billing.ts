import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { organization } from "./auth";

// Workspace-level SaaS billing & AI entitlements (Spec 008).
// Kept separate from auth.ts (better-auth generated) and from AI chat tables
// so payment adapters can evolve independently.

export const workspaceSubscription = pgTable("workspace_subscription", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  // "free" | "pro" (validated against src/lib/billing/plans.ts)
  plan: text("plan").notNull().default("free"),
  // "active" | "trialing" | "past_due" | "paused" | "canceled" | "unpaid"
  status: text("status").notNull().default("active"),
  // "manual" | "razorpay" | "stripe"
  provider: text("provider").notNull().default("manual"),
  providerCustomerId: text("provider_customer_id"),
  providerSubscriptionId: text("provider_subscription_id").unique(),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  lastProviderEventAt: timestamp("last_provider_event_at"),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Inbound webhook idempotency ledger (ADR 002).
export const billingWebhookEvent = pgTable(
  "billing_webhook_event",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    eventType: text("event_type").notNull(),
    organizationId: text("organization_id").references(() => organization.id, {
      onDelete: "set null",
    }),
    payloadHash: text("payload_hash").notNull(),
    // "processed" | "ignored" | "failed"
    status: text("status").notNull(),
    errorMessage: text("error_message"),
    receivedAt: timestamp("received_at").defaultNow().notNull(),
    processedAt: timestamp("processed_at"),
  },
  (table) => [
    uniqueIndex("billing_webhook_event_provider_event_uq").on(
      table.provider,
      table.providerEventId,
    ),
    index("billing_webhook_event_org_idx").on(
      table.organizationId,
      table.receivedAt,
    ),
  ],
);

// Atomic monthly AI command counter per workspace (Spec 008).
// Complements append-only token/cost analytics in ai_usage_ledger.
export const workspaceQuotaUsage = pgTable(
  "workspace_quota_usage",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // UTC month key, e.g. "2026-12"
    periodKey: text("period_key").notNull(),
    usedCount: integer("used_count").notNull().default(0),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.organizationId, table.periodKey],
    }),
  ],
);
