/**
 * Pure authorization predicates with no framework imports, so they can be
 * unit-tested directly and reused from Server Actions and route handlers.
 */

export class UnauthorizedError extends Error {
	constructor(message = "You must be signed in as the administrator.") {
		super(message);
		this.name = "UnauthorizedError";
	}
}

export type AdminSession = { user?: { role?: "admin" | undefined } } | null;

export type SessionResolver = () => Promise<AdminSession>;

export function isAdminSession(session: AdminSession): boolean {
	return session?.user?.role === "admin";
}

export function assertAdminSession(session: AdminSession) {
	if (!isAdminSession(session)) {
		throw new UnauthorizedError();
	}
	return session!.user!;
}
