import { sql, type SQL } from "drizzle-orm";

/**
 * Builds one atomic `UPDATE … SET sort_order = CASE id … END` statement.
 *
 * The Neon HTTP driver has no interactive transactions
 * (`session.transaction()` throws "No transactions support in neon-http
 * driver"), so a loop of individual updates could apply partially. A single
 * CASE statement is atomic by itself and costs one round trip.
 */
export function buildSortOrderUpdate(
	table: "courses" | "folders" | "resources",
	orderedIds: string[],
	scope: { column: "course_id"; value: string } | null,
): SQL {
	const cases = orderedIds.map((id, index) => sql`when ${id}::uuid then ${index}::int`);
	const ids = sql.join(
		orderedIds.map((id) => sql`${id}::uuid`),
		sql`, `,
	);

	const scopeClause = scope
		? sql` and ${sql.identifier(scope.column)} = ${scope.value}::uuid`
		: sql``;

	return sql`update ${sql.identifier(table)} set sort_order = case id ${sql.join(
		cases,
		sql` `,
	)} end where id in (${ids})${scopeClause}`;
}
