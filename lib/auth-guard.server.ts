// Application entry point for server-side auth checks. Imports the `server-only`
// guarded environment and wires the real session resolver into the guard.
import "server-only";

import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { configureSession } from "@/lib/auth-guard";

configureSession(async () => getServerSession(authOptions));

export {
	getAdminSession, isAdmin,
	requireAdmin, UnauthorizedError
} from "@/lib/auth-guard";

