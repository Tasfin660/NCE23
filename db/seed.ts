/**
 * Seeds the nine initial courses. Idempotent: courses whose code already exists
 * are left untouched, so re-running never duplicates or overwrites edits made in
 * the admin UI.
 *
 * IMPORTANT — this is an operational script, not application code. Run it once
 * against a fresh database (locally or in CI). It is never imported by the
 * Next.js app, so it cannot execute inside a serverless request.
 *
 *   DATABASE_URL="postgresql://…" npm run db:seed
 */
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { courses } from "./schema";

config({ path: ".env.local" });
config({ path: ".env" });

const seedCourses = [
	{
		code: "NCE 301",
		name: "Theory Course NCE 301",
		slug: "nce-301",
		category: "theory",
	},
	{
		code: "NCE 303",
		name: "Theory Course NCE 303",
		slug: "nce-303",
		category: "theory",
	},
	{
		code: "NCE 305",
		name: "Theory Course NCE 305",
		slug: "nce-305",
		category: "theory",
	},
	{
		code: "NCE 307",
		name: "Theory Course NCE 307",
		slug: "nce-307",
		category: "theory",
	},
	{
		code: "NCE 309",
		name: "Theory Course NCE 309",
		slug: "nce-309",
		category: "theory",
	},
	{
		code: "NCE 302",
		name: "Lab Course NCE 302",
		slug: "nce-302",
		category: "lab",
	},
	{
		code: "NCE 304",
		name: "Lab Course NCE 304",
		slug: "nce-304",
		category: "lab",
	},
	{
		code: "NCE 306",
		name: "Lab Course NCE 306",
		slug: "nce-306",
		category: "lab",
	},
	{
		code: "NCE 308",
		name: "Lab Course NCE 308",
		slug: "nce-308",
		category: "lab",
	},
] as const;

function assertNotInServerRuntime() {
	if (
		process.env.NEXT_RUNTIME ||
		process.env.NEXT_PHASE === "phase-production-build"
	) {
		throw new Error(
			"Refusing to seed inside the Next.js runtime. Run `npm run db:seed` from a shell or CI step instead.",
		);
	}
}

async function main() {
	assertNotInServerRuntime();

	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error("DATABASE_URL is not set; cannot seed.");
	}

	const pool = new Pool({ connectionString: url, max: 1 });
	const db = drizzle(pool);

	try {
		const rows = seedCourses.map((course, index) => ({
			...course,
			category: course.category as "theory" | "lab",
			sortOrder: index,
		}));

		// Idempotent: re-running the seed leaves existing courses untouched so
		// edits, reorders and deletions made in the admin UI survive.
		await db
			.insert(courses)
			.values(rows)
			.onConflictDoNothing({ target: courses.code });

		const existing = await db.select().from(courses);
		console.log(`Seed complete. ${existing.length} course(s) present.`);
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
