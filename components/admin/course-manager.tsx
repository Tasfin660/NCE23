"use client";

import { Button, Dropdown } from "@heroui/react";
import {
	EllipsisVertical,
	GripVertical,
	Pencil,
	Plus,
	Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { deleteCourse, reorderCourses } from "@/app/admin/actions/content";
import type { AdminCourse } from "@/lib/admin-queries";

import { ConfirmDialog } from "./confirm-dialog";
import { CourseFormDialog, type CourseFormValues } from "./course-form-dialog";
import { useAction } from "./feedback";
import { SortableList } from "./sortable-list";

export function CourseManager({ courses }: { courses: AdminCourse[] }) {
	const router = useRouter();
	const { run, pending } = useAction();

	const [formOpen, setFormOpen] = useState(false);
	const [editing, setEditing] = useState<CourseFormValues | undefined>(
		undefined,
	);
	const [deleting, setDeleting] = useState<AdminCourse | null>(null);

	const theory = courses.filter((course) => course.category === "theory");
	const lab = courses.filter((course) => course.category === "lab");

	function openCreate() {
		setEditing(undefined);
		setFormOpen(true);
	}

	function openEdit(course: AdminCourse) {
		setEditing({
			id: course.id,
			code: course.code,
			name: course.name,
			category: course.category,
		});
		setFormOpen(true);
	}

	async function handleReorder(ids: string[]) {
		const form = new FormData();
		form.set("ids", JSON.stringify(ids));
		const ok = await run(reorderCourses, form, { successMessage: "Order saved" });
		if (ok) router.refresh();
		return ok;
	}

	async function handleDelete() {
		if (!deleting) return;
		const form = new FormData();
		form.set("id", deleting.id);
		const ok = await run(deleteCourse, form, {
			successMessage: "Course deleted",
		});
		if (ok) {
			setDeleting(null);
			router.refresh();
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex flex-col gap-1">
					<h1 className="font-semibold text-xl">Courses</h1>
					<p className="text-muted text-sm">
						Drag to reorder within a category. Open a course to manage its
						folders and resources.
					</p>
				</div>
				<Button onPress={openCreate}>
					<Plus aria-hidden size={16} />
					New course
				</Button>
			</div>

			<CourseSection
				courses={theory}
				emptyLabel="No theory courses yet."
				onDelete={setDeleting}
				onEdit={openEdit}
				onReorder={handleReorder}
				title="Theory courses"
			/>
			<CourseSection
				courses={lab}
				emptyLabel="No lab courses yet."
				onDelete={setDeleting}
				onEdit={openEdit}
				onReorder={handleReorder}
				title="Lab courses"
			/>

			<CourseFormDialog
				initial={editing}
				isOpen={formOpen}
				onOpenChange={setFormOpen}
			/>

			<ConfirmDialog
				consequences={
					deleting
						? `Deleting ${deleting.code} permanently removes the course, its ${deleting.folderCount} folder(s) and ${deleting.resourceCount} resource(s). This cannot be undone.`
						: ""
				}
				confirmLabel="Delete course"
				isOpen={Boolean(deleting)}
				onConfirm={handleDelete}
				onOpenChange={(open) => {
					if (!open) setDeleting(null);
				}}
				pending={pending}
				title={deleting ? `Delete ${deleting.code}?` : "Delete course?"}
			/>
		</div>
	);
}

function CourseSection({
	title,
	courses,
	emptyLabel,
	onReorder,
	onEdit,
	onDelete,
}: {
	title: string;
	courses: AdminCourse[];
	emptyLabel: string;
	onReorder: (ids: string[]) => Promise<boolean>;
	onEdit: (course: AdminCourse) => void;
	onDelete: (course: AdminCourse) => void;
}) {
	return (
		<section className="flex flex-col gap-2">
			<h2 className="font-medium text-muted text-xs uppercase tracking-wide">
				{title}
			</h2>
			{courses.length === 0 ? (
				<p className="rounded-lg border border-border border-dashed bg-surface px-4 py-6 text-center text-muted text-sm">
					{emptyLabel}
				</p>
			) : (
				<SortableList
					key={courses.map((course) => course.id).join(",")}
					items={courses.map((course) => ({ id: course.id }))}
					itemLabel={(course) =>
						courses.find((entry) => entry.id === course.id)?.code ?? "Course"
					}
					onReorder={onReorder}
					renderItem={(course, handle) => {
						const full = courses.find((c) => c.id === course.id)!;
						return (
							<div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5">
								<button
									{...handle.attributes}
									{...handle.listeners}
									aria-label={`Reorder ${full.code}`}
									className="shrink-0 cursor-grab touch-none rounded p-0.5 text-muted transition-colors hover:bg-surface-secondary hover:text-foreground active:cursor-grabbing"
									type="button"
								>
									<GripVertical aria-hidden size={16} />
								</button>
								<Link
									className="min-w-0 flex-1"
									href={`/admin/courses/${full.slug}`}
								>
									<span className="block font-medium text-foreground text-sm">
										{full.code}
									</span>
									<span className="block truncate text-muted text-xs">
										{full.name}
									</span>
								</Link>
								<span className="hidden text-muted text-xs sm:block">
									{full.folderCount} folders · {full.resourceCount} resources
								</span>
								<Dropdown>
									<Dropdown.Trigger
										aria-label={`Actions for ${full.code}`}
										className="flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface-secondary hover:text-foreground"
									>
										<EllipsisVertical aria-hidden size={16} />
									</Dropdown.Trigger>
									<Dropdown.Popover>
										<Dropdown.Menu
											onAction={(key) => {
												if (key === "edit") onEdit(full);
												if (key === "delete") onDelete(full);
											}}
										>
											<Dropdown.Item id="edit" textValue="Edit">
												<Pencil aria-hidden size={14} />
												Edit
											</Dropdown.Item>
											<Dropdown.Item id="delete" textValue="Delete">
												<Trash2 aria-hidden size={14} />
												Delete
											</Dropdown.Item>
										</Dropdown.Menu>
									</Dropdown.Popover>
								</Dropdown>
							</div>
						);
					}}
				/>
			)}
		</section>
	);
}
