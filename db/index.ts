import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import { requireDatabaseUrl } from "@/lib/env";
import * as schema from "./schema";

// Neon's HTTP driver works from any Node/Vercel runtime and avoids holding a
// pool open between serverless invocations, which suits this read-heavy site.
// Only DATABASE_URL is required here (not the auth/admin vars), so data access
// and its tests do not depend on administrator credentials.
const sql = neon(requireDatabaseUrl());

export const db = drizzle(sql, { schema });

export { schema };
