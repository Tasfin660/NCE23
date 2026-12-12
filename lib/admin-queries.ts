import { asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { courses, folders, resources } from "@/db/schema";

export type AdminCourse = {
	id: string;
	code: string;
	name: string;
	slug: string;
	category: "theory" | "lab";
	sortOrder: number;
	folderCount: number;
	resourceCount: number;
};

export async function listCoursesForAdmin(): Promise<AdminCourse[]> {
	const rows = await db
		.select({
			id: courses.id,
			code: courses.code,
			name: courses.name,
			slug: courses.slug,
			category: courses.category,
			sortOrder: courses.sortOrder,
		})
		.from(courses)
		.orderBy(asc(courses.category), asc(courses.sortOrder), asc(courses.code));

	const [folderRows, resourceRows] = await Promise.all([
		db.select({ courseId: folders.courseId }).from(folders),
		db.select({ courseId: resources.courseId }).from(resources),
	]);

	const folderCounts = new Map<string, number>();
	for (const row of folderRows) {
		folderCounts.set(row.courseId, (folderCounts.get(row.courseId) ?? 0) + 1);
	}
	const resourceCounts = new Map<string, number>();
	for (const row of resourceRows) {
		resourceCounts.set(
			row.courseId,
			(resourceCounts.get(row.courseId) ?? 0) + 1,
		);
	}

	return rows.map((row) => ({
		...row,
		folderCount: folderCounts.get(row.id) ?? 0,
		resourceCount: resourceCounts.get(row.id) ?? 0,
	}));
}

export type AdminFolder = {
	id: string;
	parentId: string | null;
	name: string;
	sortOrder: number;
};

export type AdminResource = {
	id: string;
	folderId: string | null;
	title: string;
	kind: "file" | "link";
	url: string;
	fileType: string | null;
	description: string | null;
	section: "a" | "b" | null;
	sortOrder: number;
};

export async function getCourseForAdmin(courseId: string) {
	const [course] = await db
		.select()
		.from(courses)
		.where(eq(courses.id, courseId))
		.limit(1);
	return course ?? null;
}

export async function getCourseForAdminBySlug(slug: string) {
	const [course] = await db
		.select()
		.from(courses)
		.where(eq(courses.slug, slug))
		.limit(1);
	return course ?? null;
}

export async function getCourseTreeForAdmin(courseId: string) {
	const [folderRows, resourceRows] = await Promise.all([
		db
			.select({
				id: folders.id,
				parentId: folders.parentId,
				name: folders.name,
				sortOrder: folders.sortOrder,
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
				section: resources.section,
				sortOrder: resources.sortOrder,
			})
			.from(resources)
			.where(eq(resources.courseId, courseId))
			.orderBy(asc(resources.sortOrder), asc(resources.title)),
	]);

	return { folders: folderRows, resources: resourceRows };
}

/** Every folder id that lives at or below `folderId`, used to block bad moves. */
export async function getDescendantFolderIds(
	courseId: string,
	folderId: string,
) {
	const rows = await db
		.select({ id: folders.id, parentId: folders.parentId })
		.from(folders)
		.where(eq(folders.courseId, courseId));

	const byParent = new Map<string | null, string[]>();
	for (const row of rows) {
		const key = row.parentId;
		const list = byParent.get(key) ?? [];
		list.push(row.id);
		byParent.set(key, list);
	}

	const result = new Set<string>();
	const stack = [folderId];
	while (stack.length > 0) {
		const current = stack.pop()!;
		for (const child of byParent.get(current) ?? []) {
			if (!result.has(child)) {
				result.add(child);
				stack.push(child);
			}
		}
	}
	return result;
}

export async function getRecentResources(courseId: string, limit = 5) {
	return db
		.select({
			id: resources.id,
			title: resources.title,
			kind: resources.kind,
			createdAt: resources.createdAt,
		})
		.from(resources)
		.where(eq(resources.courseId, courseId))
		.orderBy(desc(resources.createdAt))
		.limit(limit);
}
