import assert from "node:assert/strict";

import {
	configureSession,
	isAdmin,
	requireAdmin,
	UnauthorizedError,
	type AdminSession,
} from "./auth-guard";

async function expectBlocked(label: string, session: AdminSession) {
	configureSession(async () => session);
	await assert.rejects(
		requireAdmin,
		UnauthorizedError,
		`${label} must be blocked`,
	);
	assert.equal(await isAdmin(), false, `${label} must not be admin`);
	console.log(`ok - ${label} blocked`);
}

async function main() {
	await expectBlocked("anonymous session", null);
	await expectBlocked("session without user", {});
	await expectBlocked("session without admin role", { user: {} });
	await expectBlocked("session with undefined role", {
		user: { role: undefined },
	});

	configureSession(async () => ({ user: { role: "admin" } }));
	const user = await requireAdmin();
	assert.equal(user.role, "admin");
	assert.equal(await isAdmin(), true);
	console.log("ok - admin session allowed");

	console.log("requireAdmin() tests passed.");
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
