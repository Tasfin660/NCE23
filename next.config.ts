import type { NextConfig } from "next";

/**
 * Conservative, dependency-free security headers applied to every route.
 * No Content-Security-Policy is set because HeroUI / React Aria rely on inline
 * styles and Next injects inline scripts; a strict CSP would need nonces and is
 * intentionally left out to avoid breaking the UI in this release.
 */
const securityHeaders = [
	// Prevent MIME-type sniffing.
	{ key: "X-Content-Type-Options", value: "nosniff" },
	// The app is not meant to be framed.
	{ key: "X-Frame-Options", value: "DENY" },
	// Limit referrer leakage to other origins.
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	// Disable powerful features the site does not use.
	{
		key: "Permissions-Policy",
		value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
	},
	// Enforce HTTPS for a year (ignored on http, so harmless for local dev).
	{
		key: "Strict-Transport-Security",
		value: "max-age=31536000; includeSubDomains",
	},
];

const nextConfig: NextConfig = {
	async headers() {
		return [{ source: "/:path*", headers: securityHeaders }];
	},
};

export default nextConfig;
