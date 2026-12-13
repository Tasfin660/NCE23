/**
 * Applies pending Drizzle migrations to the database in DATABASE_URL.
 *
 * IMPORTANT — this is an operational script, NOT application code. It must be
 * run as a separate step (locally or in CI) against the target database. It is
 * never imported by the Next.js app, so migrations can never execute inside a
 * serverless request.
 *
 * Production usage:
 *   DATABASE_URL="postgresql://…prod…" npm run db:migrate
 *
 * Use Neon's *direct/unpooled* connection string here when possible; DDL runs
 * more predictably over a direct connection than a pooled one.
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

function assertNotInServerRuntime() {
	// `next start`/`next dev` set NEXT_RUNTIME inside the request runtime. This
	// script should only ever be invoked from a shell, so refuse otherwise.
	if (
		process.env.NEXT_RUNTIME ||
		process.env.NEXT_PHASE === "phase-production-build"
	) {
		throw new Error(
			"Refusing to run migrations inside the Next.js runtime. Run `npm run db:migrate` from a shell or CI step instead.",
		);
	}
}

async function main() {
	assertNotInServerRuntime();

	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error("DATABASE_URL is not set; cannot run migrations.");
	}

	const pool = new Pool({ connectionString: url, max: 1 });
	const db = drizzle(pool);

	try {
		await migrate(db, { migrationsFolder: "./db/migrations" });
		console.log("Migrations applied.");
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
