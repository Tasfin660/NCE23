/**
 * Centralised, server-only environment access.
 *
 * Importing this module from a Client Component throws at build time, which
 * keeps database and auth secrets out of the browser bundle.
 *
 * `validateEnv()` is the single source of truth for runtime configuration. It
 * fails fast with a clear, actionable message (naming the variable and what is
 * wrong) instead of letting a misconfigured deployment produce opaque 500s.
 * `requireDatabaseUrl()` is a narrower check used by the DB client so data
 * access does not depend on administrator/AuthJS configuration.
 */
import "server-only";

export class EnvError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "EnvError";
	}
}

function read(name: string, fallback?: string): string {
	const value = process.env[name] || fallback;
	if (!value) {
		throw new EnvError(
			`Missing required environment variable: ${name}. ` +
				"Set it in your hosting provider's environment settings.",
		);
	}
	return value;
}

/** Validates the shape of a Postgres connection URL and returns it. */
function parseDatabaseUrl(): string {
	const databaseUrl = read("DATABASE_URL");
	let parsed: URL;
	try {
		parsed = new URL(databaseUrl);
	} catch {
		throw new EnvError(
			"DATABASE_URL is not a valid URL. It should look like " +
				"postgresql://USER:PASSWORD@HOST/DB?sslmode=require",
		);
	}
	if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
		throw new EnvError(
			`DATABASE_URL must use the postgres:// or postgresql:// scheme (got "${parsed.protocol}").`,
		);
	}
	return databaseUrl;
}

/**
 * Validates and returns just the database URL. Used by the DB client and its
 * integration tests, which must not require admin/auth secrets to be present.
 */
export function requireDatabaseUrl(): string {
	return parseDatabaseUrl();
}

/** A bcrypt hash is `$2a$`/`$2b$`/`$2y$` + cost + 22-char salt + 31-char digest. */
function isBcryptHash(value: string): boolean {
	return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
}

export type ValidatedEnv = {
	databaseUrl: string;
	authSecret: string;
	adminEmail: string;
	adminPasswordHash: string;
	nextAuthUrl: string | undefined;
	isProduction: boolean;
};

let cached: ValidatedEnv | null = null;

/**
 * Validates every production-critical variable and returns a typed snapshot.
 * Safe to call from any server code path; the result is cached per process.
 * Throws `EnvError` with a specific message on the first problem found.
 */
export function validateEnv(): ValidatedEnv {
	if (cached) return cached;

	const databaseUrl = parseDatabaseUrl();

	const authSecret = read("AUTH_SECRET", process.env.NEXTAUTH_SECRET);
	if (authSecret.length < 32) {
		throw new EnvError(
			"AUTH_SECRET (or NEXTAUTH_SECRET) is too short; use at least 32 " +
				"characters. Generate one with: openssl rand -base64 32",
		);
	}

	const adminEmail = read("ADMIN_EMAIL").trim().toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
		throw new EnvError(
			`ADMIN_EMAIL is not a valid email address: "${adminEmail}".`,
		);
	}

	const adminPasswordHash = read("ADMIN_PASSWORD_HASH");
	if (!isBcryptHash(adminPasswordHash)) {
		throw new EnvError(
			"ADMIN_PASSWORD_HASH is not a valid bcrypt hash. It must start with " +
				"$2b$12$ and be 60 characters. The common cause is an unescaped `$` " +
				"in a .env file (escape each as `\\$`) or a truncated value.",
		);
	}

	cached = {
		databaseUrl,
		authSecret,
		adminEmail,
		adminPasswordHash,
		nextAuthUrl: process.env.NEXTAUTH_URL,
		isProduction: process.env.NODE_ENV === "production",
	};
	return cached;
}

/** Lazy accessors backed by `validateEnv()`, for call sites that want one value. */
export const env = {
	get DATABASE_URL() {
		return validateEnv().databaseUrl;
	},
	get AUTH_SECRET() {
		return validateEnv().authSecret;
	},
	get ADMIN_EMAIL() {
		return validateEnv().adminEmail;
	},
	get ADMIN_PASSWORD_HASH() {
		return validateEnv().adminPasswordHash;
	},
	get NEXTAUTH_URL() {
		return validateEnv().nextAuthUrl;
	},
};
