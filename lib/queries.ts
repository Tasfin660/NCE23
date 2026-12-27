import { asc, eq } from 'drizzle-orm'
import { unstable_cache } from 'next/cache'

import { db } from '@/db'
import { courses, folders, resources } from '@/db/schema'

export type PublicCourse = {
	id: string
	code: string
	name: string
	slug: string
	category: 'theory' | 'lab'
}

export type FolderNode = {
	id: string
	parentId: string | null
	name: string
}

export type ResourceRow = {
	id: string
	folderId: string | null
	title: string
	kind: 'file' | 'link'
	url: string
	fileType: string | null
	description: string | null
	section: 'a' | 'b' | null
}

/*
 * Cache tags for public, admin-editable content. Shared with the admin Server
 * Actions so invalidation can never drift from the cache definitions.
 */
export const CACHE_TAGS = {
	courses: 'courses',
	courseBySlug: (slug: string) => `course-slug:${slug}`,
	courseTree: (courseId: string) => `course-tree:${courseId}`
} as const

const REVALIDATE_SECONDS = 60

export async function getCourses(): Promise<PublicCourse[]> {
	const query = unstable_cache(
		async () =>
			db
				.select({
					id: courses.id,
					code: courses.code,
					name: courses.name,
					slug: courses.slug,
					category: courses.category
				})
				.from(courses)
				.orderBy(
					asc(courses.category),
					asc(courses.sortOrder),
					asc(courses.code)
				),
		['public-courses'],
		{ tags: [CACHE_TAGS.courses], revalidate: REVALIDATE_SECONDS }
	)
	return query()
}

export async function getCourseBySlug(
	slug: string
): Promise<PublicCourse | null> {
	const query = unstable_cache(
		async () => {
			const [course] = await db
				.select({
					id: courses.id,
					code: courses.code,
					name: courses.name,
					slug: courses.slug,
					category: courses.category
				})
				.from(courses)
				.where(eq(courses.slug, slug))
				.limit(1)

			return course ?? null
		},
		['public-course-by-slug', slug],
		{ tags: [CACHE_TAGS.courseBySlug(slug)], revalidate: REVALIDATE_SECONDS }
	)
	return query()
}

export async function getCourseTree(courseId: string) {
	const query = unstable_cache(
		async () => {
			const [folderRows, resourceRows] = await Promise.all([
				db
					.select({
						id: folders.id,
						parentId: folders.parentId,
						name: folders.name
					})
					.from(folders)
					.where(eq(folders.courseId, courseId))
					.orderBy(asc(folders.sortOrder), asc(folders.name)),
				db
					.select({
						id: resources.id,
						folderId: resources.folderId,
						title: resources.title,
						kind: resources.kind,
						url: resources.url,
						fileType: resources.fileType,
						description: resources.description,
						section: resources.section
					})
					.from(resources)
					.where(eq(resources.courseId, courseId))
					.orderBy(asc(resources.sortOrder), asc(resources.title))
			])

			return { folders: folderRows, resources: resourceRows }
		},
		['public-course-tree', courseId],
		{ tags: [CACHE_TAGS.courseTree(courseId)], revalidate: REVALIDATE_SECONDS }
	)
	return query()
}
