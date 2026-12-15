import type { NextConfig } from 'next'

/**
 * Conservative, dependency-free security headers applied to every route.
 * No Content-Security-Policy is set because HeroUI / React Aria rely on inline
 * styles and Next injects inline scripts; a strict CSP would need nonces and is
 * intentionally left out to avoid breaking the UI in this release.
 */
const securityHeaders = [
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'X-Frame-Options', value: 'DENY' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{
		key: 'Permissions-Policy',
		value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()'
	},
	// Ignored on http, so this is harmless for local development.
	{
		key: 'Strict-Transport-Security',
		value: 'max-age=31536000; includeSubDomains'
	}
]

const nextConfig: NextConfig = {
	async headers() {
		return [{ source: '/:path*', headers: securityHeaders }]
	}
}

export default nextConfig
