import type { MetadataRoute } from 'next'

import { getCourses } from '@/lib/queries'

// Must match the deployment-aware origin used by `app/layout.tsx` metadata.
const siteUrl = new URL(
	process.env.NEXTAUTH_URL ??
		(process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: 'https://nce23.vercel.app')
)

// Course data is admin-editable, so the sitemap is generated per request
// instead of being frozen at build time.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const courses = await getCourses()

	const courseEntries: MetadataRoute.Sitemap = courses.map((course) => ({
		url: new URL(`/courses/${course.slug}`, siteUrl).toString(),
		changeFrequency: 'weekly',
		priority: 0.8
	}))

	return [
		{
			url: new URL('/', siteUrl).toString(),
			changeFrequency: 'daily',
			priority: 1
		},
		...courseEntries
	]
}
