-- Fixes a defect in nce_folder_subtree_delete discovered by integration tests.
--
-- Symptoms when the BEFORE DELETE trigger fired:
--   ERROR 27000: tuple to be updated was already modified by an operation
--   triggered by the current command
--
-- Two ways it surfaced:
--   1. Deleting a folder whose subtree contained more than one level.
--   2. Deleting a course: the FK cascade deletes folders in the same statement,
--      so the BEFORE trigger tried to delete rows that statement was scanning.
--
-- Why AFTER DELETE is correct, and BEFORE is not:
--   PostgreSQL forbids a row trigger from modifying rows that the current
--   statement is already operating on. A row being deleted no longer exists
--   once the AFTER trigger runs, so deleting its descendants cannot conflict
--   with the scan. The subtree rows are then removed by a separate statement,
--   each of which fires its own AFTER trigger; that recursion terminates
--   naturally because a leaf has no children.
--
-- Resources are deleted explicitly by the trigger because resources.folder_id
-- has no foreign key (so there is no implicit cascade to rely on).
--
-- Idempotent and additive: the function body is replaced and the trigger is
-- recreated. No table, column or row is touched.

create or replace function nce_folder_subtree_delete() returns trigger
language plpgsql
as $$
begin
	-- Remove the deleted folder's own resources first, then its direct
	-- children (each child's DELETE re-enters this trigger for its subtree).
	delete from resources where folder_id = old.id;
	-- Deleting children only needs to happen before the folders row vanishes,
	-- which in an AFTER trigger it already has. This statement both removes
	-- them and drives the recursion.
	delete from folders where parent_id = old.id;

	return null;
end;
$$;

drop trigger if exists folders_subtree_delete on folders;

create trigger folders_subtree_delete
after delete on folders
for each row
execute function nce_folder_subtree_delete();
