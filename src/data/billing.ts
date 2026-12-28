import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import {
  rateLimit,
  workspaceQuotaUsage,
  workspaceSubscription,
} from "@/db/schema";
import {
  getNextUtcResetDate,
  getUtcPeriodKey,
  PLAN_DEFINITIONS,
  type PlanDefinition,
  type PlanKey,
  resolveEffectivePlanKey,
  type SubscriptionStatus,
} from "@/lib/billing/plans";

export type WorkspaceEntitlements = {
  organizationId: string;
  planKey: PlanKey;
  rawPlan: PlanKey;
  status: SubscriptionStatus;
  provider: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  limits: PlanDefinition;
  usage: {
    periodKey: string;
    usedCount: number;
    monthlyLimit: number;
    remaining: number;
    resetsAt: string;
  };
};

// Single server-side choke point for workspace plan & quota enforcement
// (Spec 008). Every AI route, settings page, and future MCP endpoint reads
// entitlements through here — never trusts client-reported plan state.
export const getWorkspaceEntitlements = cache(
  async (organizationId: string): Promise<WorkspaceEntitlements> => {
    const periodKey = getUtcPeriodKey();
    const [subRows, usageRows] = await Promise.all([
      db
        .select()
        .from(workspaceSubscription)
        .where(eq(workspaceSubscription.organizationId, organizationId))
        .limit(1),
      db
        .select({ usedCount: workspaceQuotaUsage.usedCount })
        .from(workspaceQuotaUsage)
        .where(
          and(
            eq(workspaceQuotaUsage.organizationId, organizationId),
            eq(workspaceQuotaUsage.periodKey, periodKey),
          ),
        )
        .limit(1),
    ]);

    const sub = subRows[0];
    const rawPlan: PlanKey = sub?.plan === "pro" ? "pro" : "free";
    const status: SubscriptionStatus = (sub?.status ??
      "active") as SubscriptionStatus;
    const planKey = resolveEffectivePlanKey({
      plan: rawPlan,
      status,
      currentPeriodEnd: sub?.currentPeriodEnd ?? null,
      lastProviderEventAt: sub?.lastProviderEventAt ?? null,
    });
    const limits = PLAN_DEFINITIONS[planKey];
    const usedCount = usageRows[0]?.usedCount ?? 0;

    return {
      organizationId,
      planKey,
      rawPlan,
      status,
      provider: sub?.provider ?? "manual",
      currentPeriodEnd: sub?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
      limits,
      usage: {
        periodKey,
        usedCount,
        monthlyLimit: limits.monthlyAiCommands,
        remaining: Math.max(0, limits.monthlyAiCommands - usedCount),
        resetsAt: getNextUtcResetDate(),
      },
    };
  },
);

// Atomic monthly quota reservation (Spec 008 — zero race conditions):
// 1. Idempotent period row insert
// 2. Conditional UPDATE guarded by used_count < monthlyLimit
export async function reserveAiCommandQuota(
  organizationId: string,
  monthlyLimit: number,
  periodKey = getUtcPeriodKey(),
): Promise<{ allowed: boolean; usedCount: number; periodKey: string }> {
  await db
    .insert(workspaceQuotaUsage)
    .values({
      organizationId,
      periodKey,
      usedCount: 0,
    })
    .onConflictDoNothing();

  const updated = await db
    .update(workspaceQuotaUsage)
    .set({
      usedCount: sql`${workspaceQuotaUsage.usedCount} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(workspaceQuotaUsage.organizationId, organizationId),
        eq(workspaceQuotaUsage.periodKey, periodKey),
        sql`${workspaceQuotaUsage.usedCount} < ${monthlyLimit}`,
      ),
    )
    .returning({ usedCount: workspaceQuotaUsage.usedCount });

  if (updated[0]) {
    return {
      allowed: true,
      usedCount: updated[0].usedCount,
      periodKey,
    };
  }

  const current = await db
    .select({ usedCount: workspaceQuotaUsage.usedCount })
    .from(workspaceQuotaUsage)
    .where(
      and(
        eq(workspaceQuotaUsage.organizationId, organizationId),
        eq(workspaceQuotaUsage.periodKey, periodKey),
      ),
    )
    .limit(1);

  return {
    allowed: false,
    usedCount: current[0]?.usedCount ?? monthlyLimit,
    periodKey,
  };
}

// Compensating release when the downstream LLM call fails before streaming.
export async function releaseAiCommandQuota(
  organizationId: string,
  periodKey = getUtcPeriodKey(),
): Promise<void> {
  await db
    .update(workspaceQuotaUsage)
    .set({
      usedCount: sql`GREATEST(${workspaceQuotaUsage.usedCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(workspaceQuotaUsage.organizationId, organizationId),
        eq(workspaceQuotaUsage.periodKey, periodKey),
      ),
    );
}

// Per-user burst rate limit reusing the existing rate_limit table (1-minute
// fixed window, atomic upsert so concurrent requests cannot bypass the cap).
export async function checkAiBurstRateLimit(
  organizationId: string,
  userId: string,
  maxPerMinute: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const windowMs = 60_000;
  const now = Date.now();
  const windowStart = now - windowMs;
  const key = `ai:${organizationId}:${userId}`;

  const rows = await db
    .insert(rateLimit)
    .values({
      id: key,
      key,
      count: 1,
      lastRequest: now,
    })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${rateLimit.lastRequest} < ${windowStart} THEN 1 ELSE ${rateLimit.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${rateLimit.lastRequest} < ${windowStart} THEN ${now} ELSE ${rateLimit.lastRequest} END`,
      },
    })
    .returning({
      count: rateLimit.count,
      lastRequest: rateLimit.lastRequest,
    });

  const row = rows[0];
  if (!row || row.count <= maxPerMinute) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const resetAt = row.lastRequest + windowMs;
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}
