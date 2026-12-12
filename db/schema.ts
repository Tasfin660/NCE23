import { relations, sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

export const courseCategoryEnum = pgEnum("course_category", ["theory", "lab"]);

export const resourceKindEnum = pgEnum("resource_kind", ["file", "link"]);

export const sectionEnum = pgEnum("resource_section", ["a", "b"]);

export const courses = pgTable(
	"courses",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		code: text("code").notNull(),
		name: text("name").notNull(),
		slug: text("slug").notNull(),
		category: courseCategoryEnum("category").notNull(),
		sortOrder: integer("sort_order").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		uniqueIndex("courses_slug_unique").on(table.slug),
		uniqueIndex("courses_code_unique").on(table.code),
		index("courses_category_sort_idx").on(table.category, table.sortOrder),
		check("courses_code_not_blank", sql`length(btrim(${table.code})) > 0`),
		check("courses_name_not_blank", sql`length(btrim(${table.name})) > 0`),
	],
);

// Cross-course integrity (folder parents, resource folders) and folder-cycle
// prevention are enforced by SQL in `db/integrity.sql`. They cannot be
// expressed as plain column foreign keys without introducing dual cascade
// paths for the same column.
export const folders = pgTable(
	"folders",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		courseId: uuid("course_id")
			.notNull()
			.references(() => courses.id, { onDelete: "cascade" }),
		parentId: uuid("parent_id"),
		name: text("name").notNull(),
		sortOrder: integer("sort_order").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		// Parent folder is indexed with the course so subtree queries are cheap.
		index("folders_course_parent_sort_idx").on(
			table.courseId,
			table.parentId,
			table.sortOrder,
		),
		// Sibling names must be unique. Root folders are covered by a separate
		// partial index because NULL parents compare as distinct values.
		uniqueIndex("folders_sibling_name_unique")
			.using("btree", table.courseId, table.parentId, sql`lower(${table.name})`)
			.where(sql`${table.parentId} is not null`),
		uniqueIndex("folders_root_name_unique")
			.using("btree", table.courseId, sql`lower(${table.name})`)
			.where(sql`${table.parentId} is null`),
		check("folders_name_not_blank", sql`length(btrim(${table.name})) > 0`),
		check(
			"folders_no_self_parent",
			sql`${table.parentId} is distinct from ${table.id}`,
		),
	],
);

export const resources = pgTable(
	"resources",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		courseId: uuid("course_id")
			.notNull()
			.references(() => courses.id, { onDelete: "cascade" }),
		folderId: uuid("folder_id"),
		title: text("title").notNull(),
		kind: resourceKindEnum("kind").notNull(),
		url: text("url").notNull(),
		// Free-form label such as "PDF", "Video" or "Slides".
		fileType: text("file_type"),
		description: text("description"),
		// NULL means the resource applies to the whole course / both sections.
		section: sectionEnum("section"),
		sortOrder: integer("sort_order").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		index("resources_course_folder_sort_idx").on(
			table.courseId,
			table.folderId,
			table.sortOrder,
		),
		check("resources_title_not_blank", sql`length(btrim(${table.title})) > 0`),
		check("resources_url_not_blank", sql`length(btrim(${table.url})) > 0`),
	],
);

export const coursesRelations = relations(courses, ({ many }) => ({
	folders: many(folders),
	resources: many(resources),
}));

export const foldersRelations = relations(folders, ({ one, many }) => ({
	course: one(courses, {
		fields: [folders.courseId],
		references: [courses.id],
	}),
	parent: one(folders, {
		fields: [folders.parentId],
		references: [folders.id],
		relationName: "folder_parent",
	}),
	children: many(folders, { relationName: "folder_parent" }),
	resources: many(resources),
}));

export const resourcesRelations = relations(resources, ({ one }) => ({
	course: one(courses, {
		fields: [resources.courseId],
		references: [courses.id],
	}),
	folder: one(folders, {
		fields: [resources.folderId],
		references: [folders.id],
	}),
}));

export type Course = typeof courses.$inferSelect;
export type NewCourse = typeof courses.$inferInsert;
export type Folder = typeof folders.$inferSelect;
export type NewFolder = typeof folders.$inferInsert;
export type Resource = typeof resources.$inferSelect;
export type NewResource = typeof resources.$inferInsert;
export type CourseCategory = Course["category"];
export type ResourceKind = Resource["kind"];
export type ResourceSection = NonNullable<Resource["section"]>;
