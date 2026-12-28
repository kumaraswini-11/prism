import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Type-safe, boot-validated environment variables.
 *
 * Never read `process.env` directly in application code — import `env` from
 * this module instead. Misconfiguration crashes the app at boot time with a
 * precise error instead of failing silently in production.
 *
 * Adding a variable:
 * 1. Server-only secrets go in `server` (never shipped to the browser).
 * 2. Browser-exposed vars go in `client` and MUST be prefixed `NEXT_PUBLIC_`.
 * 3. Add each variable to `runtimeEnv` as well — client variables are inlined
 *    at build time and must be destructured for Next.js to substitute them.
 * 4. Importing this module once (e.g. in `next.config.ts` or
 *    `instrumentation.ts`) makes validation run at boot.
 *
 * Examples:
 *   server: { DATABASE_URL: z.url(), API_SECRET: z.string().min(32) },
 *   client: { NEXT_PUBLIC_APP_URL: z.url() },
 */
/**
 * Server credentials that the app cannot operate without in production but
 * that may legitimately be absent during local UI development.
 */
function requiredInProduction<T extends z.ZodType>(schema: T) {
  return process.env.NODE_ENV === "production" ? schema : schema.optional();
}

const localAppUrl = "http://localhost:3000";

export const env = createEnv({
  server: {
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    // Required in production; optional in development so the app can boot
    // for UI work before credentials are provisioned. Auth itself simply
    // cannot function until they exist.
    DATABASE_URL: requiredInProduction(z.url()),
    RESEND_API_KEY: requiredInProduction(z.string().min(1)),
    EMAIL_FROM: z.string().min(1).default("Prism <onboarding@resend.dev>"),
    GOOGLE_CLIENT_ID: requiredInProduction(z.string().min(1)),
    GOOGLE_CLIENT_SECRET: requiredInProduction(z.string().min(1)),
    // AI platform (Spec 007) — optional so non-AI deployments and CI boots
    // stay green until a Google AI Studio / Vertex key is configured.
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
    AI_MODEL_FAST: z.string().min(1).default("gemini-3.8-flash"),
    AI_MODEL_SMART: z.string().min(1).default("gemini-4-neon"),
    AI_EMBEDDING_MODEL: z.string().min(1).default("gemini-embedding-001"),
  },
  client: {},
  shared: {
    NODE_ENV: z.enum(["development", "test", "production"]),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    // Validation-skipped analysis/build contexts still need a syntactically
    // valid metadata base. Real runtime boots do not get this fallback —
    // a missing canonical URL must fail validation instead of silently
    // becoming localhost in production.
    BETTER_AUTH_URL:
      process.env.BETTER_AUTH_URL ??
      (process.env.SKIP_ENV_VALIDATION === "true" ? localAppUrl : undefined),
    DATABASE_URL: process.env.DATABASE_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    AI_MODEL_FAST: process.env.AI_MODEL_FAST,
    AI_MODEL_SMART: process.env.AI_MODEL_SMART,
    AI_EMBEDDING_MODEL: process.env.AI_EMBEDDING_MODEL,
  },
  /**
   * By default, this library will feed the environment variables directly to
   * the Zod validator.
   *
   * This means that if you have an empty string for a value that is supposed
   * to be a number (e.g. `PORT=` in a ".env" file), Zod will incorrectly flag
   * it as a type mismatch violation. Additionally, if you have an empty string
   * for a value that is supposed to be a string with a default value (e.g.
   * `DOMAIN=` in an ".env" file), the default value will never be applied.
   *
   * In order to solve these issues, we recommend that all new projects
   * explicitly specify this option as true.
   */
  emptyStringAsUndefined: true,
  // Static-analysis contexts (next typegen, CI typecheck) evaluate this
  // module without any real environment — validation is meaningless there
  // because nothing executes. Runtime boots (dev server, production) never
  // set this, so misconfiguration still crashes them at boot as designed.
  skipValidation: process.env.SKIP_ENV_VALIDATION === "true",
});
