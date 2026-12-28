// Single source of truth for workspace plans and AI entitlements (Spec 008).
// Imported by server DAL, API routes, and client UI — never put server-only
// imports or secrets here.

export const PLAN_KEYS = ["free", "pro"] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export const SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "paused",
  "canceled",
  "unpaid",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const BILLING_PROVIDERS = ["manual", "razorpay", "stripe"] as const;
export type BillingProviderKey = (typeof BILLING_PROVIDERS)[number];

export const AI_TOOL_TIER_VALUES = [
  "read",
  "write_safe",
  "write_confirm",
  "write_destructive",
] as const;
export type AiToolTierKey = (typeof AI_TOOL_TIER_VALUES)[number];

export const PAST_DUE_GRACE_DAYS = 3;

export type PlanDefinition = {
  key: PlanKey;
  label: string;
  monthlyAiCommands: number;
  burstLimitPerMinute: number;
  allowAutoSafeMode: boolean;
  allowedToolTiers: readonly AiToolTierKey[];
  allowVoice: boolean;
  allowRag: boolean;
  maxThreads: number | null;
  allowWorkspaceMemory: boolean;
  allowBackgroundLoops: boolean;
  allowMcp: boolean;
};

export const PLAN_DEFINITIONS: Record<PlanKey, PlanDefinition> = {
  free: {
    key: "free",
    label: "Free",
    monthlyAiCommands: 25,
    burstLimitPerMinute: 30,
    allowAutoSafeMode: false,
    allowedToolTiers: ["read", "write_safe"],
    allowVoice: false,
    allowRag: false,
    maxThreads: 5,
    allowWorkspaceMemory: false,
    allowBackgroundLoops: false,
    allowMcp: false,
  },
  pro: {
    key: "pro",
    label: "Pro",
    monthlyAiCommands: 1000,
    burstLimitPerMinute: 60,
    allowAutoSafeMode: true,
    allowedToolTiers: [
      "read",
      "write_safe",
      "write_confirm",
      "write_destructive",
    ],
    allowVoice: true,
    allowRag: true,
    maxThreads: null,
    allowWorkspaceMemory: true,
    allowBackgroundLoops: true,
    allowMcp: true,
  },
};

export function resolveEffectivePlanKey({
  plan,
  status,
  currentPeriodEnd,
  lastProviderEventAt,
  now = new Date(),
}: {
  plan: PlanKey;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  lastProviderEventAt: Date | null;
  now?: Date;
}): PlanKey {
  if (plan !== "pro") {
    return "free";
  }
  if (status === "active" || status === "trialing") {
    return "pro";
  }
  if (status === "past_due") {
    // Allow a short grace period from the last provider event or period end
    // so transient renewal retries do not abruptly cut off paying teams.
    const anchor = currentPeriodEnd ?? lastProviderEventAt;
    if (!anchor) {
      return "free";
    }
    const graceUntil =
      anchor.getTime() + PAST_DUE_GRACE_DAYS * 24 * 60 * 60 * 1000;
    return now.getTime() <= graceUntil ? "pro" : "free";
  }
  if (status === "canceled" && currentPeriodEnd && now < currentPeriodEnd) {
    return "pro";
  }
  return "free";
}

export function getUtcPeriodKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function getNextUtcResetDate(date = new Date()): string {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1),
  );
  return next.toISOString();
}
