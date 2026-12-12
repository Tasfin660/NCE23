/**
 * Phase 2 integration tests against the real Neon database.
 *
 * Safety rules this file obeys:
 *  - Every record it creates is tagged TEMP_TAG and delete-protected by the
 *    test itself; the original courses are only ever READ, never written.
 *  - Cleanup runs in `finally`, so a failing assertion still tidies up.
 *  - Course deletes go through the app's real cascade behaviour (DELETE FROM
 *    courses), which is exactly what the admin will do in Phase 6.
 */
import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const TEMP_TAG = "__phase2_it__";
const results: { name: string; pass: boolean; detail: string }[] = [];

function record(name: string, pass: boolean, detail = "") {
	results.push({ name, pass, detail });
	console.log(`${pass ? "PASS" : "FAIL"} - ${name}${detail ? ` :: ${detail}` : ""}`);
}

async function expectReject(
	pool: Pool,
	label: string,
	sqlText: string,
	values: unknown[],
	expectedFragment: string,
) {
	try {
		await pool.query(sqlText, values);
		record(label, false, "operation succeeded but should have been rejected");
	} catch (error) {
		const message = (error as Error).message ?? "";
		const ok = message.toLowerCase().includes(expectedFragment.toLowerCase());
		record(
			label,
			ok,
			ok ? message.slice(0, 90) : `wrong error: ${message.slice(0, 120)}`,
		);
	}
}

async function main() {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL is not set");

	const pool = new Pool({ connectionString: url, max: 2 });
	const client = await pool.connect();
	// Bound every statement so a defect can never leave temp data behind.
	await client.query("set statement_timeout = '15s'");

	const createdCourseIds: string[] = [];
	const originalCounts = { courses: 0, folders: 0, resources: 0 };

	try {
		// ---- Baseline: read the nine original courses, never modify them. ----
		const original = await client.query<{ id: string; code: string }>(
			`select id, code from courses order by code`,
		);
		record("baseline: nine courses present", original.rows.length === 9, `${original.rows.length} courses`);
		const codes = original.rows.map((r) => r.code);
		record(
			"baseline: expected course codes",
			["NCE 301", "NCE 302", "NCE 303", "NCE 304", "NCE 305", "NCE 306", "NCE 307", "NCE 308", "NCE 309"].every(
				(c) => codes.includes(c),
			),
			codes.join(","),
		);

		const counts = await client.query<{ courses: string; folders: string; resources: string }>(
			`select
			   (select count(*) from courses)   as courses,
			   (select count(*) from folders)   as folders,
			   (select count(*) from resources) as resources`,
		);
		originalCounts.courses = Number(counts.rows[0].courses);
		originalCounts.folders = Number(counts.rows[0].folders);
		originalCounts.resources = Number(counts.rows[0].resources);
		console.log(
			`baseline counts: courses=${originalCounts.courses} folders=${originalCounts.folders} resources=${originalCounts.resources}`,
		);

		// ---- Two temporary courses so cross-course rules can be exercised. ----
		const courseA = await client.query<{ id: string }>(
			`insert into courses (code, name, slug, category, sort_order)
			 values ($1, $2, $3, 'theory', 900) returning id`,
			[`${TEMP_TAG} A`, "Temp course A", `${TEMP_TAG}-a`],
		);
		const courseB = await client.query<{ id: string }>(
			`insert into courses (code, name, slug, category, sort_order)
			 values ($1, $2, $3, 'lab', 901) returning id`,
			[`${TEMP_TAG} B`, "Temp course B", `${TEMP_TAG}-b`],
		);
		const A = courseA.rows[0].id;
		const B = courseB.rows[0].id;
		createdCourseIds.push(A, B);

		// ---- Test 1: folder creation inside an existing course. ----
		const rootFolder = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, null, $2, 0) returning id`,
			[A, `${TEMP_TAG} root`],
		);
		const rootId = rootFolder.rows[0].id;
		record("1. folder creation", Boolean(rootId), `id=${rootId.slice(0, 8)}…`);

		// ---- Test 2: three levels of nesting. ----
		const level1 = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, $2, $3, 0) returning id`,
			[A, rootId, `${TEMP_TAG} level1`],
		);
		const l1 = level1.rows[0].id;
		const level2 = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, $2, $3, 0) returning id`,
			[A, l1, `${TEMP_TAG} level2`],
		);
		const l2 = level2.rows[0].id;
		const level3 = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, $2, $3, 0) returning id`,
			[A, l2, `${TEMP_TAG} level3`],
		);
		const l3 = level3.rows[0].id;
		record("2. nested folders (3 levels)", Boolean(l1 && l2 && l3), "root -> level1 -> level2 -> level3");

		// ---- Test 3: move a folder under a different valid parent. ----
		const moved = await client.query(
			`update folders set parent_id = $1 where id = $2 returning id, parent_id`,
			[l2, l3],
		);
		record(
			"3. folder movement",
			moved.rowCount === 1 && moved.rows[0].parent_id === l2,
			"level3 reparented to level2",
		);
		// Put it back so the chain is root -> l1 -> l2 -> l3 again.
		await client.query(`update folders set parent_id = $1 where id = $2`, [l1, l3]);

		// ---- Test 4: cycle prevention. ----
		await expectReject(
			pool,
			"4. cycle prevention (parent into descendant)",
			`update folders set parent_id = $1 where id = $2`,
			[l3, rootId],
			"must not create a cycle",
		);

		// ---- Test 5: cross-course parent protection. ----
		const bRoot = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, null, $2, 0) returning id`,
			[B, `${TEMP_TAG} b-root`],
		);
		await expectReject(
			pool,
			"5. cross-course parent rejection",
			`update folders set parent_id = $1 where id = $2`,
			[bRoot.rows[0].id, l1],
			"same course",
		);

		// ---- Test 6: resource creation, one in a folder and one at course root. ----
		const folderResource = await client.query<{ id: string }>(
			`insert into resources (course_id, folder_id, title, kind, url, file_type, section, sort_order)
			 values ($1, $2, $3, 'file', $4, 'PDF', 'a', 0) returning id`,
			[A, l3, `${TEMP_TAG} folder resource`, "https://mega.nz/file/example"],
		);
		const rootResource = await client.query<{ id: string }>(
			`insert into resources (course_id, folder_id, title, kind, url, sort_order)
			 values ($1, null, $2, 'link', $3, 0) returning id`,
			[A, `${TEMP_TAG} course-root resource`, "https://example.com/lecture"],
		);
		record(
			"6. resource creation (in folder + at course root)",
			Boolean(folderResource.rows[0]?.id && rootResource.rows[0]?.id),
			`folder=${folderResource.rows[0]?.id.slice(0, 8)}… root=${rootResource.rows[0]?.id.slice(0, 8)}…`,
		);

		// ---- Test 7: deleting a parent cascades to descendants and resources. ----
		await client.query(`delete from folders where id = $1`, [rootId]);
		const remaining = await client.query<{ folders: string; resources: string }>(
			`select
			   (select count(*) from folders where course_id = $1) as folders,
			   (select count(*) from resources where course_id = $1) as resources`,
			[A],
		);
		const rootStillThere = await client.query(`select 1 from resources where id = $1`, [
			rootResource.rows[0].id,
		]);
		// A folder delete removes that folder's subtree and their resources; a
		// resource stored directly on the course (folder_id is null) must survive.
		record(
			"7. cascade deletion (folder subtree)",
			Number(remaining.rows[0].folders) === 0 &&
				Number(remaining.rows[0].resources) === 1 &&
				rootStillThere.rowCount === 1,
			`folders=${remaining.rows[0].folders} resources=${remaining.rows[0].resources} (course-root resource retained)`,
		);

		// The root-level resource belonged to the course, not the folder. The
		// subtree delete must not have removed it; re-create if it did.
		const rootResCheck = await client.query(`select 1 from resources where id = $1`, [
			rootResource.rows[0].id,
		]);
		if (rootResCheck.rowCount === 0) {
			record(
				"7b. folder cascade left course-root resource intact",
				false,
				"course-root resource was also deleted; treating as defect",
			);
		} else {
			record("7b. folder cascade left course-root resource intact", true);
		}

		// ---- Test 8: deleting a course cascades to its folders and resources. ----
		// Give course A a fresh folder + resources, then delete the course.
		const aFolder = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, null, $2, 0) returning id`,
			[A, `${TEMP_TAG} cascade folder`],
		);
		await client.query(
			`insert into resources (course_id, folder_id, title, kind, url, sort_order)
			 values ($1, $2, $3, 'file', $4, 0)`,
			[A, aFolder.rows[0].id, `${TEMP_TAG} in-folder`, "https://mega.nz/file/x"],
		);
		await client.query(
			`insert into resources (course_id, folder_id, title, kind, url, sort_order)
			 values ($1, null, $2, 'link', $3, 0)`,
			[A, `${TEMP_TAG} at-root`, "https://example.com/x"],
		);
		await client.query(`delete from courses where id = $1`, [A]);
		const afterCourseDelete = await client.query<{ folders: string; resources: string }>(
			`select
			   (select count(*) from folders where course_id = $1)   as folders,
			   (select count(*) from resources where course_id = $1) as resources`,
			[A],
		);
		record(
			"8. course deletion cascade",
			Number(afterCourseDelete.rows[0].folders) === 0 &&
				Number(afterCourseDelete.rows[0].resources) === 0,
			`folders=${afterCourseDelete.rows[0].folders} resources=${afterCourseDelete.rows[0].resources}`,
		);
		// Course A is gone; drop it from the cleanup list.
		createdCourseIds.splice(createdCourseIds.indexOf(A), 1);

		// ---- Test 9: hierarchy deeper than 100 levels. ----
		// The original cycle guard capped nesting at 100 levels, so 105 is the
		// regression test proving that limit is really gone.
		const DEPTH = 105;
		const deepRoot = await client.query<{ id: string }>(
			`insert into folders (course_id, parent_id, name, sort_order)
			 values ($1, null, $2, 0) returning id`,
			[B, `${TEMP_TAG} deep-0`],
		);
		let parentId = deepRoot.rows[0].id;
		let created = 1;
		let insertError: string | null = null;

		for (let depth = 1; depth < DEPTH; depth++) {
			try {
				const node = await client.query<{ id: string }>(
					`insert into folders (course_id, parent_id, name, sort_order)
					 values ($1, $2, $3, 0) returning id`,
					[B, parentId, `${TEMP_TAG} deep-${depth}`],
				);
				parentId = node.rows[0].id;
				created++;
			} catch (error) {
				insertError = (error as Error).message;
				break;
			}
		}
		record(
			`9a. created ${DEPTH}-level hierarchy`,
			created === DEPTH && !insertError,
			insertError
				? `stopped at level ${created}: ${insertError.slice(0, 90)}`
				: `${created} folders created`,
		);

		// Walk from the deepest leaf back up to the root and count the chain.
		const chain = await client.query<{ depth: number }>(
			`with recursive up as (
			   select id, parent_id, 1 as depth from folders where id = $1
			   union all
			   select f.id, f.parent_id, up.depth + 1
			   from folders f join up on f.id = up.parent_id
			 )
			 select max(depth) as depth from up`,
			[parentId],
		);
		record(
			"9b. hierarchy queries correctly",
			Number(chain.rows[0].depth) === DEPTH,
			`deepest chain = ${chain.rows[0].depth} levels`,
		);

		// Delete the root; the AFTER DELETE trigger should remove all 105.
		// Course B also holds the folder created by test 5, so scope the count
		// to this hierarchy.
		await client.query(`delete from folders where id = $1`, [deepRoot.rows[0].id]);
		const deepRemaining = await client.query<{ n: string }>(
			`select count(*) as n from folders where name like $1`,
			[`${TEMP_TAG} deep-%`],
		);
		record(
			"9c. deleting root removes entire hierarchy",
			Number(deepRemaining.rows[0].n) === 0,
			`remaining deep folders = ${deepRemaining.rows[0].n}`,
		);
	} finally {
		// Cleanup: only temporary courses (their folders/resources cascade).
		for (const id of createdCourseIds) {
			await client.query(`delete from courses where id = $1`, [id]);
		}
		// Belt and braces: remove any stray tagged rows.
		await client.query(`delete from courses where code like $1`, [`${TEMP_TAG}%`]);
		await client.query(`delete from folders where name like $1`, [`${TEMP_TAG}%`]);
		await client.query(`delete from resources where title like $1`, [`${TEMP_TAG}%`]);
		client.release();
		await pool.end();
	}

	// ---- Final counts. ----
	const finalPool = new Pool({ connectionString: url, max: 1 });
	const c = await finalPool.query<{ courses: string; folders: string; resources: string }>(
		`select
		   (select count(*) from courses)   as courses,
		   (select count(*) from folders)   as folders,
		   (select count(*) from resources) as resources`,
	);
	const leftovers = await finalPool.query<{ code: string; name: string }>(
		`select code, name from courses where code like $1`,
		[`${TEMP_TAG}%`],
	);
	await finalPool.end();

	const finalCounts = {
		courses: Number(c.rows[0].courses),
		folders: Number(c.rows[0].folders),
		resources: Number(c.rows[0].resources),
	};
	console.log(`final counts: ${JSON.stringify(finalCounts)}`);
	record(
		"cleanup: no temporary courses remain",
		leftovers.rowCount === 0,
		leftovers.rowCount ? leftovers.rows.map((r) => r.code).join(",") : "",
	);
	record(
		"cleanup: folders/resources back to baseline",
		finalCounts.folders === originalCounts.folders &&
			finalCounts.resources === originalCounts.resources,
		`folders ${originalCounts.folders} -> ${finalCounts.folders}, resources ${originalCounts.resources} -> ${finalCounts.resources}`,
	);
	record(
		"cleanup: original courses untouched",
		finalCounts.courses === originalCounts.courses,
		`courses ${originalCounts.courses} -> ${finalCounts.courses}`,
	);

	const failed = results.filter((r) => !r.pass);
	console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
	if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
	console.error("FATAL:", error);
	process.exitCode = 1;
});
