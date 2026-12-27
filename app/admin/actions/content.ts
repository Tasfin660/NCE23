'use server'

import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath, updateTag } from 'next/cache'

import { db } from '@/db'
import { courses, folders, resources } from '@/db/schema'
import { getDescendantFolderIds } from '@/lib/admin-queries'
import { requireAdmin } from '@/lib/auth-guard.server'
import { CACHE_TAGS } from '@/lib/queries'
import { buildSortOrderUpdate } from '@/lib/sort-order'
import {
	fieldError,
	isUuid,
	readIdList,
	readOptionalText,
	readText,
	requireHttpUrl,
	requireText,
	slugify,
	type FieldErrors,
	type Result
} from '@/lib/validation'

/*
 * Every action begins with `await requireAdmin()`. Server Actions are public
 * HTTP endpoints, so UI-level hiding is irrelevant: an unauthenticated caller
 * reaching these functions is rejected here, before any database access.
 *
 * `updateTag` (not `revalidateTag`) is used because these run inside Server
 * Actions: it expires the tagged cache immediately (no stale read-through) so
 * admin edits show on the next public request. `revalidatePath` keeps the
 * already-visited admin/public routes fresh for the mutating admin.
 */

function revalidateCoursePaths(slug: string) {
	revalidatePath('/')
	revalidatePath(`/courses/${slug}`)
	revalidatePath('/admin')
	revalidatePath(`/admin/courses/${slug}`)
}

function invalidateCourseList() {
	updateTag(CACHE_TAGS.courses)
}

// Invalidate every cache entry tied to one course. `slugs` covers the old and
// new slug on rename; `courseId` covers the course tree.
function invalidateCourse(
	courseId: string,
	slugs: (string | null | undefined)[] = []
) {
	updateTag(CACHE_TAGS.courseTree(courseId))
	for (const slug of slugs) {
		if (slug) updateTag(CACHE_TAGS.courseBySlug(slug))
	}
}

async function nextSortOrder(
	table: typeof folders | typeof resources,
	courseId: string
) {
	const rows = await db
		.select({ max: sql<number>`coalesce(max(${table.sortOrder}), -1)` })
		.from(table)
		.where(eq(table.courseId, courseId))
	return Number(rows[0]?.max ?? -1) + 1
}

// ---------------------------------------------------------------- courses ----

export async function createCourse(
	form: FormData
): Promise<Result<{ id: string; slug: string }>> {
	await requireAdmin()

	const code = requireText(form, 'code', 'Course code', 40)
	if ('error' in code) return { ok: false, errors: code.error }
	const name = requireText(form, 'name', 'Course name', 200)
	if ('error' in name) return { ok: false, errors: name.error }

	const category = readText(form, 'category')
	if (category !== 'theory' && category !== 'lab') {
		return fieldError('category', 'Choose Theory or Lab.')
	}

	const slug = slugify(code.value)
	if (!slug)
		return fieldError('code', 'Course code must contain letters or digits.')

	const errors: FieldErrors = {}
	const [codeTaken] = await db
		.select({ id: courses.id })
		.from(courses)
		.where(eq(courses.code, code.value))
		.limit(1)
	if (codeTaken) errors.code = 'That course code is already in use.'
	const [slugTaken] = await db
		.select({ id: courses.id })
		.from(courses)
		.where(eq(courses.slug, slug))
		.limit(1)
	if (slugTaken) errors.slug = 'That slug is already in use.'
	if (Object.keys(errors).length > 0) return { ok: false, errors }

	const [{ max }] = await db
		.select({ max: sql<number>`coalesce(max(${courses.sortOrder}), -1)` })
		.from(courses)

	const [created] = await db
		.insert(courses)
		.values({
			code: code.value,
			name: name.value,
			slug,
			category,
			sortOrder: Number(max) + 1
		})
		.returning({ id: courses.id, slug: courses.slug })

	revalidatePath('/')
	revalidatePath('/admin')
	invalidateCourseList()
	invalidateCourse(created.id, [created.slug])
	return { ok: true, data: created }
}

export async function updateCourse(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown course.')

	const [existing] = await db
		.select()
		.from(courses)
		.where(eq(courses.id, id))
		.limit(1)
	if (!existing) return fieldError('id', 'That course no longer exists.')

	const code = requireText(form, 'code', 'Course code', 40)
	if ('error' in code) return { ok: false, errors: code.error }
	const name = requireText(form, 'name', 'Course name', 200)
	if ('error' in name) return { ok: false, errors: name.error }

	const category = readText(form, 'category')
	if (category !== 'theory' && category !== 'lab') {
		return fieldError('category', 'Choose Theory or Lab.')
	}

	const slug = slugify(code.value)
	if (!slug)
		return fieldError('code', 'Course code must contain letters or digits.')

	const errors: FieldErrors = {}
	const [codeTaken] = await db
		.select({ id: courses.id })
		.from(courses)
		.where(and(eq(courses.code, code.value)))
		.limit(1)
	if (codeTaken && codeTaken.id !== id)
		errors.code = 'That course code is already in use.'
	const [slugTaken] = await db
		.select({ id: courses.id })
		.from(courses)
		.where(eq(courses.slug, slug))
		.limit(1)
	if (slugTaken && slugTaken.id !== id)
		errors.slug = 'That slug is already in use.'
	if (Object.keys(errors).length > 0) return { ok: false, errors }

	await db
		.update(courses)
		.set({ code: code.value, name: name.value, slug, category })
		.where(eq(courses.id, id))

	// The list (code/name/category/order) and the course itself changed. A slug
	// change must invalidate both the old and new slug caches.
	revalidatePath('/')
	revalidatePath('/admin')
	revalidatePath(`/courses/${existing.slug}`)
	invalidateCourseList()
	invalidateCourse(id, [existing.slug, slug])
	return { ok: true, data: undefined }
}

export async function deleteCourse(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown course.')

	// Read the slug before deleting so the (now-removed) course's cached page
	// and slug tag can be invalidated.
	const [existing] = await db
		.select({ slug: courses.slug })
		.from(courses)
		.where(eq(courses.id, id))
		.limit(1)
	if (!existing) return fieldError('id', 'That course no longer exists.')

	// Deleting cascades to every folder and resource in the course.
	await db.delete(courses).where(eq(courses.id, id))

	revalidatePath('/')
	revalidatePath('/admin')
	revalidatePath(`/courses/${existing.slug}`)
	invalidateCourseList()
	invalidateCourse(id, [existing.slug])
	return { ok: true, data: undefined }
}

export async function reorderCourses(form: FormData): Promise<Result> {
	await requireAdmin()

	const ids = readIdList(form, 'ids')
	if (ids.length === 0) return fieldError('ids', 'Nothing to reorder.')

	await db.execute(buildSortOrderUpdate('courses', ids, null))

	revalidatePath('/')
	revalidatePath('/admin')
	invalidateCourseList()
	return { ok: true, data: undefined }
}

// ---------------------------------------------------------------- folders ----

const SIBLING_CONFLICT = '23505'

function errorCode(error: unknown): string | undefined {
	let current: unknown = error
	// The Neon HTTP driver wraps the database error in `cause`, so walk the chain.
	for (let depth = 0; current && depth < 5; depth += 1) {
		if (typeof current === 'object' && 'code' in current) {
			const code = (current as { code?: unknown }).code
			if (typeof code === 'string') return code
		}
		current = (current as { cause?: unknown }).cause
	}
	return undefined
}

function siblingNameError(error: unknown): FieldErrors | null {
	if (errorCode(error) === SIBLING_CONFLICT) {
		return { name: 'A folder with this name already exists here.' }
	}
	return null
}

export async function createFolder(
	form: FormData
): Promise<Result<{ id: string }>> {
	await requireAdmin()

	const courseId = readText(form, 'courseId')
	if (!isUuid(courseId)) return fieldError('courseId', 'Unknown course.')

	const name = requireText(form, 'name', 'Folder name', 120)
	if ('error' in name) return { ok: false, errors: name.error }

	const parentRaw = readText(form, 'parentId')
	const parentId = parentRaw && isUuid(parentRaw) ? parentRaw : null

	const [course] = await db
		.select({ slug: courses.slug })
		.from(courses)
		.where(eq(courses.id, courseId))
		.limit(1)
	if (!course) return fieldError('courseId', 'That course no longer exists.')

	if (parentId) {
		const [parent] = await db
			.select({ id: folders.id })
			.from(folders)
			.where(and(eq(folders.id, parentId), eq(folders.courseId, courseId)))
			.limit(1)
		if (!parent)
			return fieldError('parentId', 'Parent folder not found in this course.')
	}

	try {
		const [created] = await db
			.insert(folders)
			.values({
				courseId,
				parentId,
				name: name.value,
				sortOrder: await nextSortOrder(folders, courseId)
			})
			.returning({ id: folders.id })

		revalidateCoursePaths(course.slug)
		invalidateCourse(courseId, [course.slug])
		return { ok: true, data: created }
	} catch (error) {
		const conflict = siblingNameError(error)
		if (conflict) return { ok: false, errors: conflict }
		throw error
	}
}

export async function renameFolder(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown folder.')

	const name = requireText(form, 'name', 'Folder name', 120)
	if ('error' in name) return { ok: false, errors: name.error }

	const [folder] = await db
		.select({ courseId: folders.courseId, courseSlug: courses.slug })
		.from(folders)
		.innerJoin(courses, eq(courses.id, folders.courseId))
		.where(eq(folders.id, id))
		.limit(1)
	if (!folder) return fieldError('id', 'That folder no longer exists.')

	try {
		await db.update(folders).set({ name: name.value }).where(eq(folders.id, id))
		revalidateCoursePaths(folder.courseSlug)
		invalidateCourse(folder.courseId, [folder.courseSlug])
		return { ok: true, data: undefined }
	} catch (error) {
		const conflict = siblingNameError(error)
		if (conflict) return { ok: false, errors: conflict }
		throw error
	}
}

export async function moveFolder(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown folder.')
	const parentRaw = readText(form, 'parentId')
	const parentId = parentRaw && isUuid(parentRaw) ? parentRaw : null

	if (parentId === id)
		return fieldError('parentId', 'A folder cannot contain itself.')

	const [folder] = await db
		.select({ courseId: folders.courseId, courseSlug: courses.slug })
		.from(folders)
		.innerJoin(courses, eq(courses.id, folders.courseId))
		.where(eq(folders.id, id))
		.limit(1)
	if (!folder) return fieldError('id', 'That folder no longer exists.')

	if (parentId) {
		const [parent] = await db
			.select({ id: folders.id })
			.from(folders)
			.where(
				and(eq(folders.id, parentId), eq(folders.courseId, folder.courseId))
			)
			.limit(1)
		if (!parent)
			return fieldError('parentId', 'Choose a folder from the same course.')

		// Block moves into the folder's own subtree. The database trigger also
		// rejects this, but checking here gives a usable message.
		const descendants = await getDescendantFolderIds(folder.courseId, id)
		if (descendants.has(parentId)) {
			return fieldError(
				'parentId',
				'A folder cannot be moved inside itself or its subfolders.'
			)
		}
	}

	try {
		await db.update(folders).set({ parentId }).where(eq(folders.id, id))
		revalidateCoursePaths(folder.courseSlug)
		invalidateCourse(folder.courseId, [folder.courseSlug])
		return { ok: true, data: undefined }
	} catch (error) {
		const conflict = siblingNameError(error)
		if (conflict) return { ok: false, errors: conflict }
		throw error
	}
}

export async function deleteFolder(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown folder.')

	const [folder] = await db
		.select({ courseId: folders.courseId, courseSlug: courses.slug })
		.from(folders)
		.innerJoin(courses, eq(courses.id, folders.courseId))
		.where(eq(folders.id, id))
		.limit(1)
	if (!folder) return fieldError('id', 'That folder no longer exists.')

	// Removes the folder, its subfolders and their resources (DB trigger).
	await db.delete(folders).where(eq(folders.id, id))

	revalidateCoursePaths(folder.courseSlug)
	invalidateCourse(folder.courseId, [folder.courseSlug])
	return { ok: true, data: undefined }
}

export async function reorderFolders(form: FormData): Promise<Result> {
	await requireAdmin()

	const courseId = readText(form, 'courseId')
	if (!isUuid(courseId)) return fieldError('courseId', 'Unknown course.')
	const ids = readIdList(form, 'ids')
	if (ids.length === 0) return fieldError('ids', 'Nothing to reorder.')

	const [course] = await db
		.select({ slug: courses.slug })
		.from(courses)
		.where(eq(courses.id, courseId))
		.limit(1)
	if (!course) return fieldError('courseId', 'That course no longer exists.')

	await db.execute(
		buildSortOrderUpdate('folders', ids, {
			column: 'course_id',
			value: courseId
		})
	)

	revalidateCoursePaths(course.slug)
	invalidateCourse(courseId, [course.slug])
	return { ok: true, data: undefined }
}

// -------------------------------------------------------------- resources ----

function readSection(form: FormData): 'a' | 'b' | null {
	const value = readText(form, 'section')
	return value === 'a' || value === 'b' ? value : null
}

export async function createResource(
	form: FormData
): Promise<Result<{ id: string }>> {
	await requireAdmin()

	const courseId = readText(form, 'courseId')
	if (!isUuid(courseId)) return fieldError('courseId', 'Unknown course.')

	const title = requireText(form, 'title', 'Title', 200)
	if ('error' in title) return { ok: false, errors: title.error }

	const kind = readText(form, 'kind')
	if (kind !== 'file' && kind !== 'link')
		return fieldError('kind', 'Choose a file or a link.')

	const url = requireHttpUrl(form, 'url', kind === 'file' ? 'MEGA URL' : 'URL')
	if ('error' in url) return { ok: false, errors: url.error }

	const [course] = await db
		.select({ slug: courses.slug })
		.from(courses)
		.where(eq(courses.id, courseId))
		.limit(1)
	if (!course) return fieldError('courseId', 'That course no longer exists.')

	const folderRaw = readText(form, 'folderId')
	const folderId = folderRaw && isUuid(folderRaw) ? folderRaw : null
	if (folderId) {
		const [folder] = await db
			.select({ id: folders.id })
			.from(folders)
			.where(and(eq(folders.id, folderId), eq(folders.courseId, courseId)))
			.limit(1)
		if (!folder)
			return fieldError('folderId', 'Folder not found in this course.')
	}

	const [created] = await db
		.insert(resources)
		.values({
			courseId,
			folderId,
			title: title.value,
			kind,
			url: url.value,
			fileType: readOptionalText(form, 'fileType'),
			description: readOptionalText(form, 'description'),
			section: readSection(form),
			sortOrder: await nextSortOrder(resources, courseId)
		})
		.returning({ id: resources.id })

	revalidateCoursePaths(course.slug)
	invalidateCourse(courseId, [course.slug])
	return { ok: true, data: created }
}

export async function updateResource(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown resource.')

	const [existing] = await db
		.select({ courseId: resources.courseId, courseSlug: courses.slug })
		.from(resources)
		.innerJoin(courses, eq(courses.id, resources.courseId))
		.where(eq(resources.id, id))
		.limit(1)
	if (!existing) return fieldError('id', 'That resource no longer exists.')

	const title = requireText(form, 'title', 'Title', 200)
	if ('error' in title) return { ok: false, errors: title.error }

	const kind = readText(form, 'kind')
	if (kind !== 'file' && kind !== 'link')
		return fieldError('kind', 'Choose a file or a link.')

	const url = requireHttpUrl(form, 'url', kind === 'file' ? 'MEGA URL' : 'URL')
	if ('error' in url) return { ok: false, errors: url.error }

	const folderRaw = readText(form, 'folderId')
	const folderId = folderRaw && isUuid(folderRaw) ? folderRaw : null
	if (folderId) {
		const [folder] = await db
			.select({ id: folders.id })
			.from(folders)
			.where(
				and(eq(folders.id, folderId), eq(folders.courseId, existing.courseId))
			)
			.limit(1)
		if (!folder)
			return fieldError('folderId', 'Folder not found in this course.')
	}

	await db
		.update(resources)
		.set({
			title: title.value,
			kind,
			url: url.value,
			folderId,
			fileType: readOptionalText(form, 'fileType'),
			description: readOptionalText(form, 'description'),
			section: readSection(form)
		})
		.where(eq(resources.id, id))

	revalidateCoursePaths(existing.courseSlug)
	invalidateCourse(existing.courseId, [existing.courseSlug])
	return { ok: true, data: undefined }
}

export async function deleteResource(form: FormData): Promise<Result> {
	await requireAdmin()

	const id = readText(form, 'id')
	if (!isUuid(id)) return fieldError('id', 'Unknown resource.')

	const [existing] = await db
		.select({ courseId: resources.courseId, courseSlug: courses.slug })
		.from(resources)
		.innerJoin(courses, eq(courses.id, resources.courseId))
		.where(eq(resources.id, id))
		.limit(1)
	if (!existing) return fieldError('id', 'That resource no longer exists.')

	await db.delete(resources).where(eq(resources.id, id))
	revalidateCoursePaths(existing.courseSlug)
	invalidateCourse(existing.courseId, [existing.courseSlug])
	return { ok: true, data: undefined }
}

export async function reorderResources(form: FormData): Promise<Result> {
	await requireAdmin()

	const courseId = readText(form, 'courseId')
	if (!isUuid(courseId)) return fieldError('courseId', 'Unknown course.')
	const ids = readIdList(form, 'ids')
	if (ids.length === 0) return fieldError('ids', 'Nothing to reorder.')

	const [course] = await db
		.select({ slug: courses.slug })
		.from(courses)
		.where(eq(courses.id, courseId))
		.limit(1)
	if (!course) return fieldError('courseId', 'That course no longer exists.')

	await db.execute(
		buildSortOrderUpdate('resources', ids, {
			column: 'course_id',
			value: courseId
		})
	)

	revalidateCoursePaths(course.slug)
	invalidateCourse(courseId, [course.slug])
	return { ok: true, data: undefined }
}
