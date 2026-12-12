"use client";

import {
	DndContext,
	KeyboardSensor,
	PointerSensor,
	closestCenter,
	useSensor,
	useSensors,
	type Announcements,
	type DragEndEvent,
	type DragStartEvent,
	type ScreenReaderInstructions,
} from "@dnd-kit/core";
import {
	SortableContext,
	arrayMove,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, useSyncExternalStore, type ReactNode } from "react";

const emptySubscribe = () => () => {};

/**
 * dnd-kit adds `aria-describedby` and `role` to the handle, but only once
 * mounted. Rendering those attributes during SSR produces a hydration
 * attribute mismatch, so the extra attributes are withheld until hydration.
 */
function useHydrated() {
	return useSyncExternalStore(
		emptySubscribe,
		() => true,
		() => false,
	);
}

type HandleProps = {
	attributes: Partial<ReturnType<typeof useSortable>["attributes"]>;
	listeners: ReturnType<typeof useSortable>["listeners"];
};

function SortableRow({
	id,
	children,
}: {
	id: string;
	children: (handle: HandleProps) => ReactNode;
}) {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
		id,
	});
	const hydrated = useHydrated();

	return (
		<div
			ref={setNodeRef}
			// A lifted row is dimmed and slightly raised without shadows; the
			// dashed outline carries the "picked up" state.
			className={
				isDragging
					? "relative z-10 rounded-lg opacity-70 outline-2 outline-border-secondary outline-dashed outline-offset-2"
					: undefined
			}
			style={{ transform: CSS.Transform.toString(transform), transition }}
		>
			{children({ attributes: hydrated ? attributes : {}, listeners })}
		</div>
	);
}

function positionOf(id: string | number, ids: (string | number)[]) {
	const index = ids.indexOf(id);
	return index < 0 ? { index: 0, total: ids.length } : { index: index + 1, total: ids.length };
}

/**
 * Reorderable list.
 *
 * The parent persists the new order and resolves `true` on success. A `false`
 * result (server rejection or network failure) restores the previous order so
 * the UI never drifts from the database.
 *
 * It is given a `key` derived from the server data by its parent, so a fresh
 * list from the server remounts it instead of mirroring props into state; that
 * is what keeps `router.refresh()` from flashing or fighting local state.
 */
export function SortableList<T extends { id: string }>({
	items,
	onReorder,
	renderItem,
	itemLabel,
}: {
	items: T[];
	onReorder: (ids: string[]) => Promise<boolean>;
	renderItem: (item: T, handle: HandleProps) => ReactNode;
	itemLabel?: (item: T) => string;
}) {
	const [order, setOrder] = useState(items);
	const [pending, setPending] = useState(false);
	const ids = order.map((item) => item.id);

	function labelFor(id: string | number) {
		const item = order.find((entry) => entry.id === id);
		return item && itemLabel ? itemLabel(item) : "Item";
	}

	// Single-item lists have nothing to move; skip the drag machinery entirely.
	const isSingle = order.length <= 1;

	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	async function handleDragEnd(event: DragEndEvent) {
		const { active, over } = event;
		if (!over || active.id === over.id) return;

		const oldIndex = order.findIndex((item) => item.id === active.id);
		const newIndex = order.findIndex((item) => item.id === over.id);
		if (oldIndex < 0 || newIndex < 0) return;

		const previous = order;
		const next = arrayMove(order, oldIndex, newIndex);
		setOrder(next);
		setPending(true);

		let ok = false;
		try {
			ok = await onReorder(next.map((item) => item.id));
		} catch {
			ok = false;
		} finally {
			setPending(false);
		}

		if (!ok) setOrder(previous);
	}

	const announcements: Announcements = {
		onDragStart({ active }) {
			const { index, total } = positionOf(active.id, ids);
			return `Picked up ${labelFor(active.id)}. Position ${index} of ${total}.`;
		},
		onDragOver({ active, over }) {
			if (!over) return `${labelFor(active.id)} is no longer over a drop target.`;
			const { index, total } = positionOf(over.id, ids);
			return `${labelFor(active.id)} moved to position ${index} of ${total}.`;
		},
		onDragEnd({ active, over }) {
			if (!over) return `${labelFor(active.id)} dropped. Order unchanged.`;
			const { index, total } = positionOf(over.id, ids);
			return `${labelFor(active.id)} dropped at position ${index} of ${total}.`;
		},
		onDragCancel({ active }) {
			return `Reordering cancelled. ${labelFor(active.id)} returned to its original position.`;
		},
	};

	const screenReaderInstructions: ScreenReaderInstructions = {
		draggable: "Press Space or Enter to pick up. Use the arrow keys to move. Press Space or Enter to drop, or Escape to cancel.",
	};

	return (
		<DndContext
			accessibility={{ announcements, screenReaderInstructions }}
			collisionDetection={closestCenter}
			onDragEnd={handleDragEnd}
			sensors={sensors}
		>
			<SortableContext items={ids} strategy={verticalListSortingStrategy}>
				<div
					aria-busy={pending || undefined}
					className="flex flex-col gap-2 transition-opacity data-[pending=true]:opacity-60"
				>
					{order.map((item) => (
						<SortableRow id={item.id} key={item.id}>
							{(handle) =>
								renderItem(
									item,
									isSingle ? { attributes: {}, listeners: undefined } : handle,
								)
							}
						</SortableRow>
					))}
				</div>
			</SortableContext>
		</DndContext>
	);
}

// `DragStartEvent` is imported for the announcement signatures above.
export type { DragStartEvent };
