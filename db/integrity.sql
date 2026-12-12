-- Integrity rules that cannot be expressed by Drizzle's table builder.
-- This is the source template appended to 0000_init.sql for brand-new
-- databases. Databases that already ran the original 0000 get the revised
-- cycle function from 0001_acyclic_no_depth_limit.sql instead.

-- Reject any parent that leads back to the folder being written.
--
-- There is no depth limit. The walk is bounded by the tree itself: it starts
-- at the proposed parent and follows parent_id upward, stopping when it runs
-- out of ancestors. UNION (not UNION ALL) keeps the walk finite even if the
-- table somehow contained a cycle already, so this can never loop forever.
create or replace function nce_assert_folder_acyclic() returns trigger
language plpgsql
as $$
begin
	if new.parent_id is null then
		return new;
	end if;
	if new.parent_id = new.id then
		raise exception 'A folder cannot be its own parent' using errcode = '23514';
	end if;

	if exists (
		with recursive ancestors as (
			select f.id, f.parent_id
			from folders f
			where f.id = new.parent_id
			union
			select f.id, f.parent_id
			from folders f
			join ancestors a on f.id = a.parent_id
		)
		select 1 from ancestors where id = new.id
	) then
		raise exception 'Folder moves must not create a cycle' using errcode = '23514';
	end if;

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
	-- Resources have no folder foreign key, so remove them explicitly.
	delete from resources where folder_id = old.id;
	-- Deleting children re-enters this trigger for each subtree; recursion ends
	-- at leaves. Safe as an AFTER trigger because the deleted row is already
	-- gone, so it cannot conflict with the statement that deleted it.
	delete from folders where parent_id = old.id;

	return null;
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
after delete on folders
for each row
execute function nce_folder_subtree_delete();

create trigger resources_guard
before insert or update of folder_id, course_id on resources
for each row execute function nce_resources_guard();

-- Intentionally no separate resources trigger: `nce_folder_subtree_delete`
-- already removes the folder's own resources and every descendant's.
