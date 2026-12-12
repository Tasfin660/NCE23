import { compare } from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

import { env } from "@/lib/env";

// Single-administrator deployment: credentials come from the environment and
// there is no users table. Sessions are JWTs so no database is needed for auth.
export const authOptions: NextAuthOptions = {
	// NextAuth v4 reads NEXTAUTH_SECRET by default; wire the app's AUTH_SECRET in
	// explicitly so one variable drives sessions everywhere. Use `||` (not `??`)
	// so a present-but-empty value (e.g. a blank `AUTH_SECRET=` line) falls back
	// to NEXTAUTH_SECRET. Resolved at runtime so builds without it still work.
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
				const email = credentials?.email?.trim().toLowerCase();
				const password = credentials?.password;

				if (!email || !password) {
					return null;
				}
				if (email !== env.ADMIN_EMAIL) {
					return null;
				}

				const matches = await compare(password, env.ADMIN_PASSWORD_HASH);
				if (!matches) {
					return null;
				}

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
