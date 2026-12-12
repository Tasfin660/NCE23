import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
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
