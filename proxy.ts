import { getToken } from "next-auth/jwt";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Authorization boundary for the admin area (Next 16 "proxy" convention).
 *
 * Runs before any admin page renders, so an unauthenticated or non-admin visitor
 * is redirected to the login page without the protected page ever being
 * streamed. Server Actions and the admin layout still re-check on the server:
 * this is an early gate, not the only one.
 *
 * Only /admin/login stays public. Everything else under /admin requires a valid
 * NextAuth JWT whose `role` claim is "admin".
 */
export async function proxy(req: NextRequest) {
	const { pathname } = req.nextUrl;
	const token = await getToken({
		req,
		secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
	});

	const isAdmin = token?.role === "admin";

	// Signed-in admins skip the login page.
	if (pathname === "/admin/login") {
		if (isAdmin) {
			const url = req.nextUrl.clone();
			url.pathname = "/admin";
			url.search = "";
			return NextResponse.redirect(url);
		}
		return NextResponse.next();
	}

	if (!isAdmin) {
		const url = req.nextUrl.clone();
		url.pathname = "/admin/login";
		// Preserve the intended destination so we could return there after login.
		url.searchParams.set("callbackUrl", pathname);
		return NextResponse.redirect(url);
	}

	return NextResponse.next();
}

export const config = {
	// Guard the admin area, but never the auth API or static assets.
	matcher: ["/admin/:path*"],
};
