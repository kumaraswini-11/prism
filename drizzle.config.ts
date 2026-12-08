import { defineConfig } from "drizzle-kit";

// Tooling config, not application code — drizzle-kit loads .env itself and
// runs outside the Next.js boot validation in src/env.ts.
export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
