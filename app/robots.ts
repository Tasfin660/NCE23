import type { MetadataRoute } from 'next'

// Must match the deployment-aware origin used by `app/layout.tsx` metadata.
const siteUrl = new URL(
	process.env.NEXTAUTH_URL ??
		(process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: 'https://nce23.vercel.app')
)

export default function robots(): MetadataRoute.Robots {
	return {
		rules: {
			userAgent: '*',
			allow: '/',
			disallow: ['/admin', '/api/']
		},
		sitemap: new URL('/sitemap.xml', siteUrl).toString()
	}
}
