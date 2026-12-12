import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { courses, folders, resources } from "@/db/schema";

export type PublicCourse = {
	id: string;
	code: string;
	name: string;
	slug: string;
	category: "theory" | "lab";
};

export type FolderNode = {
	id: string;
	parentId: string | null;
	name: string;
};

export type ResourceRow = {
	id: string;
	folderId: string | null;
	title: string;
	kind: "file" | "link";
	url: string;
	fileType: string | null;
	description: string | null;
	section: "a" | "b" | null;
};

export async function getCourses(): Promise<PublicCourse[]> {
	return db
		.select({
			id: courses.id,
			code: courses.code,
			name: courses.name,
			slug: courses.slug,
			category: courses.category,
		})
		.from(courses)
		.orderBy(asc(courses.category), asc(courses.sortOrder), asc(courses.code));
}

export async function getCourseBySlug(slug: string): Promise<PublicCourse | null> {
	const [course] = await db
		.select({
			id: courses.id,
			code: courses.code,
			name: courses.name,
			slug: courses.slug,
			category: courses.category,
		})
		.from(courses)
		.where(eq(courses.slug, slug))
		.limit(1);

	return course ?? null;
}

export async function getCourseTree(courseId: string) {
	const [folderRows, resourceRows] = await Promise.all([
		db
			.select({
				id: folders.id,
				parentId: folders.parentId,
				name: folders.name,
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
			})
			.from(resources)
			.where(eq(resources.courseId, courseId))
			.orderBy(asc(resources.sortOrder), asc(resources.title)),
	]);

	return { folders: folderRows, resources: resourceRows };
}
