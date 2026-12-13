import { compare } from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

import { validateEnv } from "@/lib/env";

// Single-administrator deployment: credentials come from the environment and
// there is no users table. Sessions are JWTs so no database is needed for auth.
//
// The secret is used to sign session JWTs. Read it directly (may be undefined
// during build); NextAuth v4 only asserts it in production at request time. The
// full configuration is validated inside `authorize()` so misconfiguration
// surfaces as a clear EnvError instead of NextAuth's generic MissingSecretError.
export const authOptions: NextAuthOptions = {
	secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
	session: {
		strategy: "jwt",
		maxAge: 60 * 60 * 12,
	},
	pages: {
		signIn: "/admin/login",
	},
	providers: [
		CredentialsProvider({
			name: "Administrator",
			credentials: {
				email: { label: "Email", type: "email" },
				password: { label: "Password", type: "password" },
			},
			async authorize(credentials) {
				const { adminEmail, adminPasswordHash } = validateEnv();

				const email = credentials?.email?.trim().toLowerCase();
				const password = credentials?.password;

				if (!email || !password) {
					await slowFailure();
					return null;
				}

				// Throttle before doing the (expensive) bcrypt comparison so a
				// flood cannot force CPU-bound hashing on every request.
				const gate = loginThrottle.check(email);
				if (!gate.allowed) {
					await slowFailure();
					return null;
				}

				// Compare even when the email is wrong so the response time does
				// not reveal whether the address or the password was incorrect.
				const matches = await compare(password, adminPasswordHash);
				if (email !== adminEmail || !matches) {
					loginThrottle.fail(email);
					await slowFailure();
					return null;
				}

				loginThrottle.success(email);
				return { id: "admin", email, name: "Administrator", role: "admin" };
			},
		}),
	],
	callbacks: {
		async jwt({ token, user }) {
			if (user) {
				token.role = "admin";
			}
			return token;
		},
		async session({ session, token }) {
			if (session.user) {
				session.user.role = token.role === "admin" ? "admin" : undefined;
			}
			return session;
		},
	},
};

/**
 * Minimal in-memory login throttling.
 *
 * LIMITATIONS (important): this state lives in a single Node process. On a
 * serverless platform such as Vercel each instance/region keeps its own counter,
 * and counters reset on cold start or redeploy, so it is a best-effort speed
 * bump rather than a hard guarantee. For defence in depth on Vercel, add
 * platform rate limiting (e.g. Vercel Firewall / Edge Config) or a shared store.
 * It does still stop a single client from hammering one warm instance.
 */
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const FAILURE_DELAY_MS = 350;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export const loginThrottle = {
	check(key: string): { allowed: boolean } {
		const now = Date.now();
		const bucket = buckets.get(key);
		if (!bucket || now >= bucket.resetAt) {
			return { allowed: true };
		}
		return { allowed: bucket.count < MAX_ATTEMPTS };
	},
	fail(key: string) {
		const now = Date.now();
		const bucket = buckets.get(key);
		if (!bucket || now >= bucket.resetAt) {
			buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
			return;
		}
		bucket.count += 1;
	},
	success(key: string) {
		buckets.delete(key);
	},
};

async function slowFailure() {
	await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
}
