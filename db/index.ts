import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import { env } from "@/lib/env";
import * as schema from "./schema";

// Neon's HTTP driver works from any Node/Vercel runtime and avoids holding a
// pool open between serverless invocations, which suits this read-heavy site.
const sql = neon(env.DATABASE_URL);

export const db = drizzle(sql, { schema });

export { schema };

