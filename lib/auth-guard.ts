import {
	assertAdminSession,
	isAdminSession,
	type AdminSession,
	type SessionResolver,
} from "@/lib/auth-policy";

export {
	UnauthorizedError,
	assertAdminSession,
	isAdminSession,
	type AdminSession,
} from "@/lib/auth-policy";

let resolveSession: SessionResolver | null = null;

/**
 * Provides the session resolver. `lib/auth-guard.server.ts` wires in
 * `getServerSession`; tests wire in their own resolver.
 */
export function configureSession(resolver: SessionResolver) {
	resolveSession = resolver;
}

function requireResolver(): SessionResolver {
	if (!resolveSession) {
		throw new Error(
			"Auth session resolver is not configured. Import from " +
				"`lib/auth-guard.server.ts` in application code.",
		);
	}
	return resolveSession;
}

export async function getAdminSession(): Promise<AdminSession> {
	return requireResolver()();
}

/**
 * Server-side authorization gate. Every admin mutation and every `/admin`
 * render must call this. Hiding UI in the browser is never sufficient because
 * Server Actions and route handlers can be invoked directly.
 */
export async function requireAdmin() {
	return assertAdminSession(await requireResolver()());
}

export async function isAdmin() {
	return isAdminSession(await requireResolver()());
}
