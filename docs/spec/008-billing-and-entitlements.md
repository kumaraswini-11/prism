# 008 — Billing, Plans & AI Entitlements: Free vs. Pro, Razorpay (Stripe-Ready)

**Status:** proposed — planning specification (no implementation yet)
**Predecessor:** `007-ai-agentic-platform.md` (companion spec — defines the AI capabilities gated here)
**Binding standards:** [ADR 002 — External Integrations, Billing Isolation, Cryptography, and Resilience Standards](../adr/002-external-integrations-billing-and-resilience.md)
**Primary provider:** **Razorpay Subscriptions** (isolated behind `BillingProvider` so **Stripe** can replace or sit alongside it later with one adapter file)

> **Architectural separation:** This spec owns _plans, quotas, database tables, endpoints, and billing UX_. Cryptographic verification, bidirectional idempotency, state-machine safety, circuit breakers, timeouts, and PCI rules are defined once in **ADR 002** and apply in full here.

---

## Objective

Introduce clean, multi-tenant **workspace-level SaaS billing and entitlement gating** for Prism's AI features:

1. Keep the core work-graph (issues, boards, lists, projects, cycles, teams, RBAC) **100% free and fast**.
2. Gate AI capabilities behind two clear plans — **`Free`** (starter pooled allowance) and **`Pro`** (full AI suite) — enforced strictly server-side via one helper: `getWorkspaceEntitlements(organizationId)`.
3. Ship **Razorpay Subscriptions** behind a clean `BillingProvider` port so switching to **Stripe** (once eligible/desired) requires zero changes to AI, quotas, or UI code.
4. Design production-grade reliability from day one: webhook deduplication, raw-body HMAC verification, atomic quota reservation, monotonic event handling, timeouts, and circuit breaking.

---

## Plans & Entitlement Matrix (Single Source of Truth)

Defined once in `src/lib/billing/plans.ts`. Every UI badge, pricing table, API gate, and quota check derives from this config — never duplicated literals.

| Capability                                                                 | `Free` Plan                          | `Pro` Plan                                        |
| :------------------------------------------------------------------------- | :----------------------------------- | :------------------------------------------------ |
| **Core Prism** (workspaces, teams, issues, boards, cycles, projects, RBAC) | Included                             | Included                                          |
| **Billing scope**                                                          | Per Workspace (`organizationId`)     | Per Workspace (`organizationId`)                  |
| **Monthly AI commands (pooled across workspace)**                          | **25 / month**                       | **1,000 / month** _(configurable or seat-scaled)_ |
| **Per-user burst limit**                                                   | 5 requests / minute                  | 20 requests / minute                              |
| **HITL execution modes**                                                   | `Ask for review` only                | `Ask for review` + `Auto (safe)`                  |
| **AI tool tiers**                                                          | Tier 0 (read) + Tier 1 (safe writes) | Tier 0–3 (full modular registry)                  |
| **Voice input**                                                            | Disabled _(upgrade preview)_         | Enabled                                           |
| **Hybrid RAG (`pgvector`), duplicate detection, citations**                | Disabled _(upgrade preview)_         | Enabled                                           |
| **Persistent chat threads & memories**                                     | Last 5 threads                       | Unlimited + workspace memory                      |
| **Background agents ("Loops")**                                            | Disabled                             | Enabled                                           |
| **Remote MCP server (`POST /api/mcp`)**                                    | Disabled                             | Enabled (read/write scopes)                       |

> **Why per-workspace (not per-user) quota?** Billing lives on the organization. A per-user Free quota lets one workspace invite 50 dummy accounts to bypass the cap. Pooling per workspace with a small per-user burst limit prevents both Sybil abuse and one teammate draining the team's pool.

> **Portfolio / Demo note:** Seed the demo workspace (`Beacon` / `maya@beaconhq.io`) on `Pro` with a tight daily cap so reviewers and recruiters can test the full AI experience without hitting a paywall.

---

## UX & Gating Design (No Dead UI)

- **Never silently disable the `[✨ AI]` button.** Keeping it clickable with a subtle **`Pro`** badge matches Prism's honest-UI rule and drives upgrades cleanly.
- **States inside the right-side AI drawer:**
  - **Free with quota left (e.g., `18 / 25 left`):** Full Tier 1 chat experience with a quiet usage pill in the drawer header (`Ask for review` mode; `Auto (safe)`, Voice, and RAG controls show crisp upgrade tooltips).
  - **Free with quota exhausted (`0 / 25 left`):** Clean **Upgrade panel** inside the drawer showing 3 example Pro workflows, Free vs. Pro highlights, reset date (`Resets on 1st UTC`), and:
    - For **`Owner` / `Admin`:** **`Upgrade to Pro`** button.
    - For **`Member`:** honest note — _"Ask a workspace owner or admin to upgrade to Pro."_
  - **Workspace billing page (`/[workspaceSlug]/settings/billing`):**
    - Current plan badge, billing status (`Active`, `Past due`, `Cancels on …`), monthly AI usage progress bar (`used / limit`), upgrade button, manage/cancel subscription button, and invoice/payment status history.
    - Never activates `Pro` based on `?success=true` query param alone — displays _"Confirming your payment…"_ until the verified webhook commits `active`.
- **RBAC:** Only `Owner` / `Admin` (`organization: ["update"]`) may initiate checkout, manage, or cancel a workspace subscription.

---

## Data Model (Drizzle Schema Plan)

New module: **`src/db/schema/billing.ts`** (exported through `src/db/schema/index.ts`). Zero hand-edits to `src/db/schema/auth.ts`.

| Table                    | Purpose & Key Columns                                                                                                                                                                                                                                                                                                                                                                                                  |
| :----------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workspace_subscription` | Canonical tenant entitlement row (`organizationId` PK FK → `organization.id`, `plan`: `"free" \| "pro"`, `status`: `"active" \| "trialing" \| "past_due" \| "paused" \| "canceled" \| "unpaid"`, `provider`: `"razorpay" \| "stripe" \| "manual"`, `providerCustomerId`, `providerSubscriptionId` UNIQUE nullable, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `lastProviderEventAt`, `updatedAt`). |
| `billing_webhook_event`  | Inbound webhook idempotency ledger (`id` PK, `provider`, `providerEventId`, `eventType`, `organizationId` nullable, `payloadHash`, `status`: `"processed" \| "ignored" \| "failed"`, `errorMessage` nullable, `receivedAt`, `processedAt`). **UNIQUE `(provider, provider_event_id)`**.                                                                                                                                |
| `workspace_quota_usage`  | Atomic monthly AI command quota counter (`organizationId`, `periodKey` e.g. `"2026-12"`, `usedCount`, `updatedAt`). **PK `(organizationId, periodKey)`**. _(Complements append-only token/cost log `ai_usage_ledger` in Spec `007`.)_                                                                                                                                                                                  |

### Atomic Quota Reservation SQL (Zero Race Conditions)

```sql
-- 1. Ensure period row exists (safe idempotent upsert)
INSERT INTO workspace_quota_usage (organization_id, period_key, used_count)
VALUES ($orgId, $periodKey, 0)
ON CONFLICT (organization_id, period_key) DO NOTHING;

-- 2. Atomically reserve 1 command if under plan limit
UPDATE workspace_quota_usage
SET used_count = used_count + 1, updated_at = now()
WHERE organization_id = $orgId
  AND period_key = $periodKey
  AND used_count < $monthlyLimit
RETURNING used_count;

-- 3. Compensate (release) if downstream Gemini call fails before response
UPDATE workspace_quota_usage
SET used_count = GREATEST(used_count - 1, 0), updated_at = now()
WHERE organization_id = $orgId
  AND period_key = $periodKey;
```

---

## Subscription State Machine

```mermaid
stateDiagram-v2
    [*] --> free
    free --> trialing : verified checkout / trial started
    free --> active : verified payment captured
    trialing --> active : verified first payment
    trialing --> canceled : canceled before conversion
    active --> past_due : renewal payment failed
    past_due --> active : retry payment succeeded
    past_due --> paused : retries exhausted (grace ended)
    past_due --> unpaid : hard failure
    active --> canceled : canceled at period end / immediately
    paused --> active : payment method updated & paid
    canceled --> active : resubscribed (new verified sub)
```

- **Entitlement rule:** Workspace gets `Pro` features only when `plan === "pro"` **and** `status` is `"active"`, `"trialing"`, or `"past_due"` (short grace period, e.g., 3 days, so paying teams aren't abruptly cut off by a card retry!). Once `"paused"`, `"unpaid"`, or `"canceled"` past `currentPeriodEnd`, entitlements fall back cleanly to **`Free`**.
- **Out-of-order guard:** Ignore events where `event.occurredAt < workspace_subscription.lastProviderEventAt`, or re-fetch canonical state via `provider.fetchSubscription()`.

---

## Provider Abstraction (`src/lib/billing/`)

```text
src/lib/billing/
├── plans.ts                 # Single source of truth: FREE & PRO entitlement limits
├── provider.ts              # BillingProvider interface + normalized event types
├── circuit-breaker.ts       # Timeout + bounded retry + CLOSED/OPEN/HALF_OPEN breaker
└── adapters/
    ├── razorpay.ts          # Initial adapter (Subscriptions + HMAC-SHA256 webhook)
    └── stripe.ts            # Future swap-in adapter (Checkout + Billing Portal + Stripe-Signature)
```

### Razorpay Event Mapping (Initial Adapter)

| Razorpay Webhook Event                                  | Normalized Internal Event | State Effect                                                  |
| :------------------------------------------------------ | :------------------------ | :------------------------------------------------------------ |
| `subscription.authenticated` / `subscription.activated` | `subscription.active`     | Promote to `pro` / `active`, set period bounds                |
| `subscription.charged`                                  | `subscription.renewed`    | Keep `pro` / `active`, advance `currentPeriodEnd`             |
| `subscription.pending`                                  | `subscription.past_due`   | Mark `past_due` (grace window)                                |
| `subscription.halted`                                   | `subscription.paused`     | Downgrade effective entitlements to `free`                    |
| `subscription.cancelled` / `subscription.completed`     | `subscription.canceled`   | Set `cancelAtPeriodEnd` / downgrade after period ends         |
| `payment.failed`                                        | `payment.failed`          | Audit event + optional user notification (no instant lockout) |

_(Note: When switching to **Stripe**, map `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, and `customer.subscription.deleted` to the exact same normalized events.)_

---

## API & Server Action Surface

| Route / Action                               | Auth & Safeguards                                                                                                                                                                                                                                      |
| :------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createBillingCheckoutAction(slug, planKey)` | Thin action via `runWorkspaceAction` (`organization: ["update"]`). Resolves `planId` server-side from `plans.ts`, passes deterministic `idempotencyKey`, runs through timeout/retry/circuit breaker. Returns checkout URL/subscription ID.             |
| `cancelSubscriptionAction(slug)`             | `organization: ["update"]`. Calls `provider.cancelSubscription(..., { atPeriodEnd: true })`. Writes synchronous `audit_event`.                                                                                                                         |
| `POST /api/webhooks/billing/[provider]`      | **Unauthenticated public route** protected strictly by **ADR 002 cryptography**: raw `request.text()`, HMAC-SHA256 + `crypto.timingSafeEqual`, `billing_webhook_event` UNIQUE dedup, monotonic check, state-machine update, synchronous `audit_event`. |
| `getWorkspaceEntitlements(organizationId)`   | `server-only`, `React.cache()`-wrapped helper in `src/data/billing.ts`. Single choke point called by AI drawer, `/api/agent/*`, `/api/mcp`, and settings UI.                                                                                           |

---

## Environment Variables (`src/env.ts` — Optional Until Billing Enabled)

```env
BILLING_PROVIDER=razorpay            # "razorpay" | "stripe" | "none"
RAZORPAY_KEY_ID=                     # rzp_test_... in dev/preview, rzp_live_... in prod
RAZORPAY_KEY_SECRET=                 # server-only
RAZORPAY_WEBHOOK_SECRET=             # server-only (separate per environment)
RAZORPAY_PRO_PLAN_ID=                # provider plan ID for Pro monthly

# Future Stripe swap (unused until BILLING_PROVIDER=stripe):
# STRIPE_SECRET_KEY=
# STRIPE_WEBHOOK_SECRET=
# STRIPE_PRO_PRICE_ID=
```

---

## File & Folder Impact Map (Follows ADR 001 Pure DAG)

```text
src/
├── app/
│   ├── api/webhooks/billing/[provider]/route.ts   # Verified webhook entrypoint
│   └── (workspace)/[workspaceSlug]/settings/
│       └── billing/
│           ├── page.tsx                           # Plan, usage bar, upgrade/cancel UI
│           └── actions.ts                         # Thin billing Server Actions
├── db/schema/billing.ts                           # workspace_subscription, billing_webhook_event, workspace_quota_usage
├── data/billing.ts                                # server-only entitlements, atomic quota SQL, webhook processor
├── lib/billing/                                   # plans.ts, provider.ts, circuit-breaker.ts, adapters/razorpay.ts
└── features/billing/                              # Billing settings card, usage bar, upgrade drawer panel, schemas.ts
```

---

## Phased Build Plan

| Phase                                                     | Deliverable                                                                                                                                                                                                    | Value                                                                                    |
| :-------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **Phase B1 — Entitlements & Quotas (Zero Payments Yet)**  | `src/db/schema/billing.ts`, `plans.ts`, `getWorkspaceEntitlements()`, atomic quota SQL, usage bar & Upgrade drawer state (with `manual` provider toggle for demo/testing).                                     | Full server-enforced Free vs. Pro gating working immediately alongside Spec 007 Phase 1! |
| **Phase B2 — Razorpay Test-Mode Checkout & Webhooks**     | `BillingProvider` port, `adapters/razorpay.ts`, circuit breaker/timeouts/retries, `POST /api/webhooks/billing/razorpay` (raw HMAC + `timingSafeEqual` + `billing_webhook_event` dedup), billing settings page. | Complete end-to-end payment + webhook flow in sandbox!                                   |
| **Phase B3 — Hardening, Reconciliation & Stripe Adapter** | Scheduled reconciliation job (Phase 4 workflow engine), past-due email reminders (Resend), live Razorpay KYC/keys **or** drop-in `adapters/stripe.ts`.                                                         | Enterprise-grade commercial launch readiness!                                            |

---

## Open Decisions to Lock Before Implementing Phase B2

1. **Exact pricing & seat model:** Flat per-workspace price (e.g., ₹999/mo or \$15/mo for Pro) vs. per-seat pricing.
2. **Grace period duration:** Confirm 3 days (or 7 days) on `past_due` before downgrading effective entitlements to `Free`.
3. **Final live gateway at launch:** Go live on **Razorpay** (India + RBI e-mandates) vs. enable **`adapters/stripe.ts`** (when eligible).
