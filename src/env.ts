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
export const env = createEnv({
  server: {},
  client: {},
  shared: {
    NODE_ENV: z.enum(["development", "test", "production"]),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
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
});
