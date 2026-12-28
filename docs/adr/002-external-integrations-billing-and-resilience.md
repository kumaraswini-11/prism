# ADR 002: External Integrations, Billing Isolation, Cryptography, and Resilience Standards

- **Status:** Accepted
- **Date:** 2026-12-28
- **Applies to:** All external integrations in Prism — payment gateways (Razorpay, future Stripe), AI providers (Google Gemini), webhooks (billing, GitHub), and remote MCP endpoints.
- **Related:** [ADR 001](./001-project-structure-and-architecture.md), [`docs/spec/007-ai-agentic-platform.md`](../spec/007-ai-agentic-platform.md), [`docs/spec/008-billing-and-entitlements.md`](../spec/008-billing-and-entitlements.md)

## Context

Payment gateways, AI inference providers, and third-party webhooks fail unpredictably: requests time out, networks drop mid-flight, webhooks arrive duplicated or out of order, and malicious clients spoof payloads or race quota checks.

Additionally, Prism currently plans to start with **Razorpay Subscriptions** (India-ready, RBI e-mandate native, instant entity onboarding) with a clean path to swap or add **Stripe** later (currently invite-only for new live Indian accounts).

This ADR establishes the **non-negotiable, senior/enterprise engineering standards** every external integration — billing, AI, email, webhooks — must satisfy. Product specifics (plans, prices, UI copy, tables) live in the feature specs; binding engineering invariants live here.

---

## Decisions & Rationale

### 1. Ports-and-Adapters Isolation (`BillingProvider`)

- Business logic, AI routes, Server Actions, and UI **never** import Razorpay, Stripe, or any provider SDK directly.
- Define one minimal internal port in `src/lib/billing/provider.ts`:
  - `createCheckoutSession(input)`
  - `createPortalSession(input)` (or provider-native subscription management link)
  - `verifyAndParseWebhook(rawBody, headers)`
  - `fetchSubscription(providerSubscriptionId)`
  - `cancelSubscription(providerSubscriptionId, options)`
- Concrete adapters live under `src/lib/billing/adapters/`:
  - `razorpay.ts` (initial primary adapter)
  - `stripe.ts` (future drop-in adapter)
- All feature code checks **only** `getWorkspaceEntitlements(organizationId)` in `src/data/billing.ts`. Swapping Razorpay → Stripe changes **one adapter file + env vars**, never AI or UI code.

### 2. Cryptographic Webhook Verification (Zero Trust on Inbound HTTP)

Every inbound webhook route (`POST /api/webhooks/*`) must enforce:

1. **Raw body verification:** Read the raw text bytes (`await request.text()`) _before_ any JSON parsing. Re-serializing parsed JSON alters whitespace/key order and breaks signatures.
2. **Algorithm:** Verify provider HMAC-SHA256 (Razorpay `X-Razorpay-Signature`, GitHub `X-Hub-Signature-256`) or signed timestamp scheme (Stripe `Stripe-Signature`) using the webhook secret from `src/env.ts`.
3. **Constant-time comparison:** Always compare digests with `crypto.timingSafeEqual(expectedBuf, actualBuf)` after verifying equal byte lengths — never `===` (prevents timing side-channel leaks).
4. **Replay protection:** Where the provider includes a timestamp header (e.g., Stripe), reject events outside a strict tolerance window (e.g., ±5 minutes).
5. **Fail closed:** Missing, malformed, or invalid signatures immediately return `401 Unauthorized` (or `400`) without touching business tables or logging secret material.

### 3. Bidirectional Idempotency

Every state-changing external interaction must be safe to retry:

- **Outbound mutations** (create checkout/subscription/refund, send email): pass a deterministic `idempotencyKey` derived from `(organizationId, operation, stableBucket)` so double-clicks, serverless retries, and network timeouts cannot double-charge or duplicate resources.
- **Inbound webhooks:** Persist every `providerEventId` in a dedicated ledger table (`billing_webhook_event`) with a **`UNIQUE (provider, provider_event_id)`** constraint _in the same transaction/batch_ as the state change. Duplicate deliveries return `200 OK` immediately as a safe no-op.

### 4. Out-of-Order Events, Monotonic State & Reconciliation

- **Never assume webhook order:** Retries mean `updated` can arrive before `created`, or an old `active` retry can arrive after `canceled`.
- **Canonical state rule:** When applying a webhook event, either:
  1. Reject events older than `providerEventCreatedAt` stored on the subscription row, **and/or**
  2. Re-fetch the canonical subscription state directly from the provider API on conflicting transitions.
- **Explicit state machine:** Model legal transitions explicitly (`trialing`, `active`, `past_due`, `paused`, `canceled`, `unpaid`); reject impossible jumps and log them for investigation.
- **Never grant access on client redirect:** Returning to `/settings/billing?success=true` is only a UI hint. Only a **verified webhook** or **server-side provider fetch** activates `Pro`.
- **Reconciliation:** A scheduled job (Phase 4 durable workflows) compares local `workspace_subscription` rows against the provider API to catch silently dropped webhooks.

### 5. Timeouts, Bounded Retries & Circuit Breakers (Short-Circuiting)

Every outbound network call (Razorpay, Stripe, Gemini, Resend, MCP external hosts) must follow these rules:

- **Explicit timeout:** Always pass `signal: AbortSignal.timeout(ms)` (e.g., `8_000ms` for billing APIs, `15_000ms`–`30_000ms` for LLM calls). Never allow unbounded hanging sockets in serverless functions.
- **Bounded retries with jitter:** Retry at most 2–3 times with exponential backoff + jitter **only** on transient errors (`429`, `502`, `503`, `504`, network reset). **Never** retry `4xx` client/validation errors (`400`, `401`, `403`, `404`, `422`).
- **Circuit breaker (short-circuiting):** Track consecutive failures per downstream dependency (windowed counter in shared store / Postgres or Redis once scaled; per-isolate fallback in serverless). When failure threshold trips:
  - Transition `CLOSED → OPEN` for a cooldown period (e.g., 30–60s).
  - Fail fast immediately without hammering the degraded vendor.
  - Probe with a single request in `HALF_OPEN` before closing again.
- **Asymmetric degradation policy:**
  - **Entitlement reads (non-destructive access checks):** Fail safe to the **last-known DB subscription state** so a brief billing-vendor outage never locks paying customers out of Prism.
  - **Checkout / upgrade / cancel / destructive writes:** **Fail closed** with an honest, retryable error message (`"Billing provider is temporarily unavailable. Please try again shortly."`).

### 6. Atomic Quota Reservation (Prevent TOCTOU Race Conditions)

- Never implement `SELECT used` → call LLM → `UPDATE used = used + 1`. Concurrent requests bypass the cap completely.
- Enforce limits with a **single atomic conditional SQL statement**:
  - Reserve 1 unit with `WHERE organization_id = $1 AND period = $2 AND used < $limit RETURNING used`.
  - Zero rows returned ⇒ quota exhausted (`429` / structured `rate_limited` error).
  - If the downstream AI call fails _before_ producing a valid response, release the reservation atomically (`used = GREATEST(used - 1, 0)`).

### 7. Zero Card/PCI Scope, Server-Derived Trust & Auditability

- **Zero raw card data:** Always use hosted checkout / provider SDK modal. Raw PAN/CVV data never touches Prism servers, logs, or databases (minimizes PCI-DSS scope to SAQ-A).
- **Never trust client pricing or tenancy:** Client sends only a symbolic plan key (e.g., `"pro_monthly"`). Server resolves the authoritative provider `planId`/amount from config and `organizationId` from the URL + verified session (`requireWorkspacePermission(slug, { organization: ["update"] })`).
- **Synchronous audit trail:** Every subscription state change, plan upgrade/downgrade, cancellation, and refund writes a synchronous `audit_event` (e.g., `billing.plan_changed`, `billing.subscription_canceled`, `billing.webhook_failed`).
- **Secret & PII hygiene:** Webhook secrets and API keys live exclusively in `src/env.ts` (never logged, never sent to client). Redact customer emails and tokens from structured logs.
- **Data minimization & error honesty:** Never echo stack traces, provider secrets, or raw SQL errors to callers; return structured `ActionResult` / HTTP status codes.

### 8. Operational & Financial Safety Standards (Production / Launch)

- Separate **test/sandbox** vs. **live** keys and webhook secrets per environment (Vercel Preview vs. Production).
- Alert on webhook signature failures, stuck `pending` events, repeated circuit-breaker trips, and reconciliation drift (Phase 4 observability).
- Document tax/invoice ownership explicitly: Razorpay direct merchant means you manage GST/tax compliance; moving to an MoR (e.g., Paddle/Lemon Squeezy) or Stripe Tax shifts that boundary later.

---

## Rejected Alternatives

- **Hardcoding Razorpay/Stripe SDK calls directly inside Server Actions or AI routes:** High rewrite cost when switching providers and impossible to unit-test with a fake adapter.
- **Activating `Pro` immediately on the checkout success redirect URL:** Exploitable — any user could visit `?success=true` without paying.
- **Read-then-write quota checks in JavaScript:** Classic TOCTOU race condition under concurrent requests.
- **Unbounded retries or missing timeouts on serverless functions:** Amplifies vendor outages and burns Vercel execution limits.
- **Storing credit-card fields in Prism's database:** Unacceptable PCI-DSS scope and security risk.

## Consequences

- Adding or swapping a payment gateway (Razorpay ↔ Stripe ↔ Polar) requires implementing one adapter matching `BillingProvider` plus env config — zero changes to AI, quotas, or UI components.
- All future webhook endpoints (GitHub App PR sync, email bounce webhooks) inherit the exact same raw-body cryptographic verification + `timingSafeEqual` + `UNIQUE` event-ledger standard.
- All AI calls and outbound API calls share the same timeout + bounded retry + circuit-breaker discipline.

## Deferred Items

- Distributed Redis-backed circuit breaker (in-memory/DB-light suffices until multi-region concurrency warrants Upstash Redis).
- Automated reconciliation cron & alerting dashboards (ships with Phase 4 durable workflows & observability).
- Multi-currency tax/GST/VAT invoicing automation (decided at live commercial launch).
