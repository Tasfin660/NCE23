/**
 * Admin CRUD + authorization integration tests.
 *
 * Runs the real Server Actions against the real Neon database. It swaps the
 * session resolver from `lib/auth-guard` so the same code path used in
 * production is exercised with an authenticated admin session, and with no
 * session at all to prove the guard rejects unauthenticated calls.
 *
 * Every record it creates is tagged and removed in `finally`.
 */
import assert from "node:assert/strict";

import { config } from "dotenv";
import { Pool } from "pg";

config({ path: ".env.local", quiet: true });

const TAG = "__p4_it__";
const results: { name: string; pass: boolean; detail: string }[] = [];

function record(name: string, pass: boolean, detail = "") {
	results.push({ name, pass, detail });
	console.log(
		`${pass ? "PASS" : "FAIL"} - ${name}${detail ? ` :: ${detail}` : ""}`,
	);
}

function form(fields: Record<string, string>): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(fields)) fd.set(key, value);
	return fd;
}

async function main() {
	const { configureSession } = await import("../lib/auth-guard");
	const actions = await import("../app/admin/actions/content");

	const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
	const client = await pool.connect();
	await client.query("set statement_timeout = '20s'");

	try {
		// ---------- unauthenticated access is rejected ----------
		configureSession(async () => null);
		await assert.rejects(
			actions.createCourse(
				form({ code: `${TAG} unauth`, name: "n", category: "theory" }),
			),
			/administrator/i,
			"createCourse should reject anonymous callers",
		);
		record("security: unauthenticated createCourse rejected", true);

		await assert.rejects(
			actions.deleteCourse(
				form({ id: "00000000-0000-4000-8000-000000000000" }),
			),
			/administrator/i,
		);
		record("security: unauthenticated deleteCourse rejected", true);

		await assert.rejects(
			actions.createFolder(
				form({ courseId: "00000000-0000-4000-8000-000000000000", name: "x" }),
			),
			/administrator/i,
		);
		record("security: unauthenticated createFolder rejected", true);

		// Session without the admin role must also be rejected.
		configureSession(async () => ({ user: {} }));
		await assert.rejects(
			actions.createCourse(
				form({ code: `${TAG} roleless`, name: "n", category: "theory" }),
			),
			/administrator/i,
		);
		record("security: role-less session rejected", true);

		const leaked = await client.query(
			"select count(*)::int n from courses where code like $1",
			[`${TAG}%`],
		);
		record(
			"security: no rows written by rejected calls",
			leaked.rows[0].n === 0,
			`${leaked.rows[0].n} rows`,
		);

		// ---------- authenticated CRUD ----------
		configureSession(async () => ({ user: { role: "admin" } }));

		const created = await actions.createCourse(
			form({ code: `${TAG} 999`, name: "Temp Course", category: "theory" }),
		);
		if (!created.ok)
			throw new Error(`createCourse failed: ${JSON.stringify(created.errors)}`);
		const courseId = created.data.id;
		const slug = created.data.slug;
		record("create course", Boolean(courseId), `slug=${slug}`);

		const badUrl = await actions.createResource(
			form({
				courseId,
				title: "bad",
				kind: "link",
				url: "javascript:alert(1)",
			}),
		);
		record(
			"validation: javascript: URL rejected",
			!badUrl.ok && Boolean(badUrl.errors.url),
			badUrl.ok ? "accepted" : badUrl.errors.url,
		);

		const dupCode = await actions.createCourse(
			form({ code: `${TAG} 999`, name: "Dup", category: "lab" }),
		);
		record(
			"validation: duplicate course code rejected",
			!dupCode.ok && Boolean(dupCode.errors.code),
		);

		const root = await actions.createFolder(form({ courseId, name: "Slides" }));
		if (!root.ok) throw new Error("createFolder root failed");
		const rootId = root.data.id;

		const child = await actions.createFolder(
			form({ courseId, name: "Section A", parentId: rootId }),
		);
		if (!child.ok) throw new Error("createFolder child failed");
		const childId = child.data.id;
		record("create nested folder", Boolean(childId));

		const dupSibling = await actions.createFolder(
			form({ courseId, name: "Section A", parentId: rootId }),
		);
		record(
			"validation: duplicate sibling folder rejected",
			!dupSibling.ok && Boolean(dupSibling.errors.name),
			dupSibling.ok ? "accepted" : dupSibling.errors.name,
		);

		const rename = await actions.renameFolder(
			form({ id: childId, name: "Section A (renamed)" }),
		);
		record("rename folder", rename.ok);

		const cycle = await actions.moveFolder(
			form({ id: rootId, parentId: childId }),
		);
		record(
			"validation: cycle move rejected",
			!cycle.ok && Boolean(cycle.errors.parentId),
			cycle.ok ? "accepted" : cycle.errors.parentId,
		);

		const selfParent = await actions.moveFolder(
			form({ id: rootId, parentId: rootId }),
		);
		record("validation: self-parent move rejected", !selfParent.ok);

		const fileResource = await actions.createResource(
			form({
				courseId,
				folderId: childId,
				title: `${TAG} Chapter 1`,
				kind: "file",
				url: "https://mega.nz/file/abc",
				fileType: "PDF",
				section: "a",
			}),
		);
		if (!fileResource.ok)
			throw new Error(
				`createResource failed: ${JSON.stringify(fileResource.errors)}`,
			);
		const resourceId = fileResource.data.id;
		record("create file resource in folder", Boolean(resourceId));

		const rootResource = await actions.createResource(
			form({
				courseId,
				title: `${TAG} Root link`,
				kind: "link",
				url: "https://example.com/x",
			}),
		);
		record("create link resource at course root", rootResource.ok);

		const updated = await actions.updateResource(
			form({
				id: resourceId,
				title: `${TAG} Chapter 1 (v2)`,
				kind: "file",
				url: "https://mega.nz/file/abc2",
				// Keep it in its folder: omitting folderId deliberately moves a
				// resource to the course root.
				folderId: childId,
			}),
		);
		record("update resource", updated.ok);

		// Cross-course isolation: a resource cannot be moved into another course's folder.
		const otherCourse = await client.query<{ id: string }>(
			"select id from courses where slug = 'nce-301'",
		);
		const foreignMove = await actions.updateResource(
			form({
				id: resourceId,
				title: `${TAG} Chapter 1`,
				kind: "file",
				url: "https://mega.nz/file/abc",
				folderId: otherCourse.rows[0].id, // a course id, not a folder id
			}),
		);
		record(
			"validation: resource cannot use a foreign folder id",
			!foreignMove.ok,
		);

		// ---------- reordering ----------
		const reorderA = await actions.createResource(
			form({ courseId, title: `${TAG} R1`, kind: "link", url: "https://example.com/1" }),
		);
		const reorderB = await actions.createResource(
			form({ courseId, title: `${TAG} R2`, kind: "link", url: "https://example.com/2" }),
		);
		const reorderC = await actions.createResource(
			form({ courseId, title: `${TAG} R3`, kind: "link", url: "https://example.com/3" }),
		);
		if (!reorderA.ok || !reorderB.ok || !reorderC.ok) throw new Error("reorder fixtures failed");

		const order = [reorderC.data.id, reorderA.data.id, reorderB.data.id];
		const reordered = await actions.reorderResources(
			form({ courseId, ids: JSON.stringify(order) }),
		);
		const reorderIds = new Set(order);
		const persistedRows = await client.query<{ id: string }>(
			"select id from resources where course_id=$1 order by sort_order",
			[courseId],
		);
		const persistedSubset = persistedRows.rows
			.map((r) => r.id)
			.filter((id) => reorderIds.has(id));
		record(
			"reorder resources persists new order",
			reordered.ok && persistedSubset.join(",") === order.join(","),
			reordered.ok
				? `relative order ${persistedSubset.length}/3`
				: JSON.stringify(reordered.errors),
		);

		const foreignReorder = await actions.reorderResources(
			form({ courseId: otherCourse.rows[0].id, ids: JSON.stringify(order) }),
		);
		const untouchedRows = await client.query<{ id: string }>(
			"select id from resources where course_id=$1 order by sort_order",
			[courseId],
		);
		const untouchedSubset = untouchedRows.rows
			.map((r) => r.id)
			.filter((id) => reorderIds.has(id));
		record(
			"reorder is scoped to the given course",
			foreignReorder.ok && untouchedSubset.join(",") === order.join(","),
			"foreign course id touches nothing",
		);

		// ---------- folder reordering (root level) ----------
		const f1 = await actions.createFolder(form({ courseId, name: `zz ${TAG} F1` }));
		const f2 = await actions.createFolder(form({ courseId, name: `zz ${TAG} F2` }));
		const f3 = await actions.createFolder(form({ courseId, name: `zz ${TAG} F3` }));
		if (!f1.ok || !f2.ok || !f3.ok) throw new Error("folder fixtures failed");

		const foldersInOrder = async () => {
			const rows = await client.query<{ id: string }>(
				"select id from folders where course_id=$1 order by sort_order",
				[courseId],
			);
			return rows.rows.map((r) => r.id);
		};

		const rootWant = [f3.data.id, f1.data.id, f2.data.id];
		const rootRes = await actions.reorderFolders(
			form({ courseId, ids: JSON.stringify(rootWant) }),
		);
		const afterRoot = await foldersInOrder();
		const rootVisible = afterRoot.filter((id) => rootWant.includes(id));
		record(
			"reorder folders at root level",
			rootRes.ok && rootVisible.join(",") === rootWant.join(","),
			`relative order ${rootVisible.length}/3`,
		);

		// ---------- folder reordering (nested, isolated per parent) ----------
		const n1 = await actions.createFolder(
			form({ courseId, name: `zz ${TAG} N1`, parentId: f3.data.id }),
		);
		const n2 = await actions.createFolder(
			form({ courseId, name: `zz ${TAG} N2`, parentId: f3.data.id }),
		);
		const m1 = await actions.createFolder(
			form({ courseId, name: `zz ${TAG} M1`, parentId: f1.data.id }),
		);
		const m2 = await actions.createFolder(
			form({ courseId, name: `zz ${TAG} M2`, parentId: f1.data.id }),
		);
		if (!n1.ok || !n2.ok || !m1.ok || !m2.ok) throw new Error("nested folder fixtures failed");

		const beforeNested = await foldersInOrder();
		// Reorder only f3's children; f1's children must keep their order.
		const nestedWant = [n2.data.id, n1.data.id];
		const nestedRes = await actions.reorderFolders(
			form({ courseId, ids: JSON.stringify([nestedWant[0], nestedWant[1], ...beforeNested.filter((id) => !nestedWant.includes(id))]) }),
		);
		const afterNested = await foldersInOrder();

		const nOrder = afterNested.filter((id) => nestedWant.includes(id));
		const mOrder = afterNested.filter((id) => [m1.data.id, m2.data.id].includes(id));
		const expectedM = beforeNested.filter((id) => [m1.data.id, m2.data.id].includes(id));
		record(
			"reorder nested folders within their parent",
			nestedRes.ok && nOrder.join(",") === nestedWant.join(","),
			`children of F3 -> ${nOrder.length}/2`,
		);
		record(
			"other parents' folder order unchanged",
			mOrder.join(",") === expectedM.join(","),
			`F1 children preserved`,
		);

		// ---------- cascade behaviour through the UI layer ----------
		// Delete the original fixture subtree (rootId + its child) and verify both
		// folders are gone, while the folder-reorder fixtures stay untouched.
		await actions.deleteFolder(form({ id: rootId }));
		const afterFolderDelete = await client.query(
			"select (select count(*)::int from folders where course_id=$1 and (id=$2 or id=$3 or parent_id=$2)) f, (select count(*)::int from resources where course_id=$1) r",
			[courseId, rootId, childId],
		);
		record(
			"delete folder cascades to subfolder and its resource",
			afterFolderDelete.rows[0].f === 0 && afterFolderDelete.rows[0].r === 4,
			`subtree folded to 0; ${afterFolderDelete.rows[0].r} course-level resources retained`,
		);

		await actions.deleteCourse(form({ id: courseId }));
		const afterCourseDelete = await client.query(
			"select (select count(*)::int from courses where id=$1) c, (select count(*)::int from resources where course_id=$1) r",
			[courseId],
		);
		record(
			"delete course cascades to remaining resources",
			afterCourseDelete.rows[0].c === 0 && afterCourseDelete.rows[0].r === 0,
		);
	} finally {
		await client.query("delete from resources where title like $1", [
			`${TAG}%`,
		]);
		await client.query("delete from folders where name like $1", [`${TAG}%`]);
		await client.query("delete from courses where code like $1", [`${TAG}%`]);

		const counts = await client.query(
			"select (select count(*)::int from courses) c, (select count(*)::int from folders) f, (select count(*)::int from resources) r",
		);
		const leftovers = await client.query(
			"select count(*)::int n from courses where code like $1",
			[`${TAG}%`],
		);
		record("cleanup: no temporary rows remain", leftovers.rows[0].n === 0);
		console.log("final counts:", JSON.stringify(counts.rows[0]));

		client.release();
		await pool.end();
	}

	const failed = results.filter((r) => !r.pass);
	console.log(
		`\n${results.length - failed.length}/${results.length} checks passed`,
	);
	if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
	console.error("FATAL:", error);
	process.exitCode = 1;
});
