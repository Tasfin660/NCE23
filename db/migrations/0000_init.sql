CREATE TYPE "public"."course_category" AS ENUM('theory', 'lab');--> statement-breakpoint
CREATE TYPE "public"."resource_kind" AS ENUM('file', 'link');--> statement-breakpoint
CREATE TYPE "public"."resource_section" AS ENUM('a', 'b');--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"category" "course_category" NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "courses_code_not_blank" CHECK (length(btrim("courses"."code")) > 0),
	CONSTRAINT "courses_name_not_blank" CHECK (length(btrim("courses"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "folders_name_not_blank" CHECK (length(btrim("folders"."name")) > 0),
	CONSTRAINT "folders_no_self_parent" CHECK ("folders"."parent_id" is distinct from "folders"."id")
);
--> statement-breakpoint
CREATE TABLE "resources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"folder_id" uuid,
	"title" text NOT NULL,
	"kind" "resource_kind" NOT NULL,
	"url" text NOT NULL,
	"file_type" text,
	"description" text,
	"section" "resource_section",
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resources_title_not_blank" CHECK (length(btrim("resources"."title")) > 0),
	CONSTRAINT "resources_url_not_blank" CHECK (length(btrim("resources"."url")) > 0)
);
--> statement-breakpoint
ALTER TABLE "folders" ADD CONSTRAINT "folders_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "courses_slug_unique" ON "courses" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "courses_code_unique" ON "courses" USING btree ("code");--> statement-breakpoint
CREATE INDEX "courses_category_sort_idx" ON "courses" USING btree ("category","sort_order");--> statement-breakpoint
CREATE INDEX "folders_course_parent_sort_idx" ON "folders" USING btree ("course_id","parent_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "folders_sibling_name_unique" ON "folders" USING btree ("course_id","parent_id",lower("name")) WHERE "folders"."parent_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "folders_root_name_unique" ON "folders" USING btree ("course_id",lower("name")) WHERE "folders"."parent_id" is null;--> statement-breakpoint
CREATE INDEX "resources_course_folder_sort_idx" ON "resources" USING btree ("course_id","folder_id","sort_order");--> statement-breakpoint
-- Integrity rules that cannot be expressed by Drizzle's table builder.
-- Applied right after the generated schema migration.

-- Cycle prevention, form 1 (limited to 100 nesting levels).
-- NOTE: this migration is already applied to the live database. It is kept
-- byte-identical to what was executed so a fresh database can be replayed.
-- The depth limit is removed by 0001_acyclic_no_depth_limit.sql.
create or replace function nce_assert_folder_acyclic() returns trigger
language plpgsql
as $$
declare
	next_id uuid;
	depth int := 0;
begin
	if new.parent_id is null then
		return new;
	end if;
	if new.parent_id = new.id then
		raise exception 'A folder cannot be its own parent' using errcode = '23514';
	end if;

	next_id := new.parent_id;
	while next_id is not null loop
		select parent_id into next_id from folders where id = next_id;
		depth := depth + 1;
		if depth > 100 then
			raise exception 'Folder nesting exceeds the 100 level limit' using errcode = '23514';
		end if;
		if next_id = new.id then
			raise exception 'Folder moves must not create a cycle' using errcode = '23514';
		end if;
	end loop;

	return new;
end;
$$;

-- Enforce "parent is in the same course" without a composite foreign key,
-- which would give `folders.course_id` two cascading FK paths.
create or replace function nce_folders_guard() returns trigger
language plpgsql
as $$
begin
	if new.parent_id is not null then
		perform 1
		from folders p
		where p.id = new.parent_id
			and p.course_id = new.course_id;
		if not found then
			raise exception 'Parent folder must belong to the same course'
				using errcode = '23514';
		end if;
	end if;

	return new;
end;
$$;

create or replace function nce_resources_guard() returns trigger
language plpgsql
as $$
begin
	if new.folder_id is not null then
		perform 1
		from folders f
		where f.id = new.folder_id
			and f.course_id = new.course_id;
		if not found then
			raise exception 'Resource folder must belong to the same course'
				using errcode = '23514';
		end if;
	end if;

	return new;
end;
$$;

-- Moving a folder to another course would drag its subtree along. Disallow it
-- outright; admins cannot reparent a folder across courses.
create or replace function nce_folders_no_course_change() returns trigger
language plpgsql
as $$
begin
	if new.course_id <> old.course_id then
		raise exception 'Folders cannot be moved between courses'
			using errcode = '23514';
	end if;
	return new;
end;
$$;

-- Subtree deletion: only runs for the folder the admin actually deletes
-- (non-root parents are removed from inside this trigger, which avoids both
-- recursive re-entry and the dual-foreign-key cascade problem with
-- `folders.course_id`). Descendant resources go first.
create or replace function nce_folder_subtree_delete() returns trigger
language plpgsql
as $$
begin
	delete from resources
	where folder_id = old.id
		or folder_id in (
			with recursive subtree as (
				select id from folders where parent_id = old.id
				union all
				select f.id from folders f join subtree s on f.parent_id = s.id
			)
			select id from subtree
		);

	with recursive subtree as (
		select id from folders where parent_id = old.id
		union all
		select f.id from folders f join subtree s on f.parent_id = s.id
	)
	delete from folders where id in (select id from subtree);

	return old;
end;
$$;

create trigger folders_guard
before insert or update of parent_id, course_id on folders
for each row execute function nce_folders_guard();

create trigger folders_acyclic
before insert or update of parent_id on folders
for each row execute function nce_assert_folder_acyclic();

create trigger folders_no_course_change
before update of course_id on folders
for each row execute function nce_folders_no_course_change();

create trigger folders_subtree_delete
before delete on folders
for each row
execute function nce_folder_subtree_delete();

create trigger resources_guard
before insert or update of folder_id, course_id on resources
for each row execute function nce_resources_guard();

-- Intentionally no separate resources trigger: `nce_folder_subtree_delete`
-- already removes the folder's own resources and every descendant's.
