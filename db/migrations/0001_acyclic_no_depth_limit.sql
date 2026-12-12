-- Replaces the cycle-prevention function from 0000_init with a version that
-- has no arbitrary nesting limit.
--
-- The previous implementation walked parents in a WHILE loop and capped the
-- number of steps at 100 to guarantee termination, which accidentally became a
-- 100-level folder-depth limit. The new version uses a recursive CTE that is
-- bounded by the tree itself.
--
-- CREATE OR REPLACE only swaps the function body. No table is dropped or
-- recreated, the existing trigger keeps referencing this function, and no rows
-- are touched, so all existing courses/folders/resources are preserved.
--
-- Intended for databases that already applied 0000_init.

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
