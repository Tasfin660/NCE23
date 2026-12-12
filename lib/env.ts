/**
 * Server-only environment access. Importing this module from a Client
 * Component throws at build time, which keeps database and auth secrets out
 * of the browser bundle.
 */
import "server-only";

function required(name: string, fallback?: string): string {
	const value = process.env[name] || fallback;
	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}
	return value;
}

export const env = {
	get DATABASE_URL() {
		return required("DATABASE_URL");
	},
	get AUTH_SECRET() {
		// Accept either conventional name: AUTH_SECRET (app) or NEXTAUTH_SECRET
		// (NextAuth v4 default), so one secret works across environments.
		return required("AUTH_SECRET", process.env.NEXTAUTH_SECRET);
	},
	get ADMIN_EMAIL() {
		return required("ADMIN_EMAIL").trim().toLowerCase();
	},
	get ADMIN_PASSWORD_HASH() {
		return required("ADMIN_PASSWORD_HASH");
	},
	get NEXTAUTH_URL() {
		return process.env.NEXTAUTH_URL;
	},
};

export { required as requiredEnv };
