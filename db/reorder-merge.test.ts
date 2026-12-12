// Checks the merge used by reorderResources(): reordering a folder's visible
// resources must not shift other folders' resources relative to each other.
function merge(all: string[], visibleSet: Set<string>, newVisibleOrder: string[]): string[] {
	const queue = [...newVisibleOrder];
	return all.map((id) => (visibleSet.has(id) ? queue.shift()! : id));
}

function assertEqual(label: string, actual: string[], expected: string[]) {
	const ok = JSON.stringify(actual) === JSON.stringify(expected);
	console.log(`${ok ? "PASS" : "FAIL"} - ${label}`);
	if (!ok) {
		console.log("   actual:  ", JSON.stringify(actual));
		console.log("   expected:", JSON.stringify(expected));
		process.exitCode = 1;
	}
}

// Course order: A B C | D E | F   (A,B,C in folder 1; D,E in folder 2; F root)
const all = ["A", "B", "C", "D", "E", "F"];

assertEqual(
	"swap B and C within folder 1",
	merge(all, new Set(["A", "B", "C"]), ["A", "C", "B"]),
	["A", "C", "B", "D", "E", "F"],
);

assertEqual(
	"reverse folder 1",
	merge(all, new Set(["A", "B", "C"]), ["C", "B", "A"]),
	["C", "B", "A", "D", "E", "F"],
);

assertEqual(
	"reorder folder 2 keeps folder 1 untouched",
	merge(all, new Set(["D", "E"]), ["E", "D"]),
	["A", "B", "C", "E", "D", "F"],
);

assertEqual(
	"no-op reorder is stable",
	merge(all, new Set(["A", "B", "C"]), ["A", "B", "C"]),
	all,
);

// Documented limitation: because sort order is stored per course, moving an
// item across a boundary of another folder cannot be expressed by this merge.
// The visible subset stays within its existing slots by design.
console.log("note: cross-folder interleaving is not expressible; slots preserved by design");
