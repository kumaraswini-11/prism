import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import { env } from "@/env";

import * as schema from "./schema";

// Neon serverless over HTTP — no persistent sockets, correct for both
// serverless deployment and local dev. The connection is lazy: nothing
// validates until the first query, so boot never depends on the database.
const sql = neon(env.DATABASE_URL ?? "");
export const db = drizzle(sql, { schema });
