'use client'

import {
	EllipsisVertical,
	Grip,
	Pencil,
	Plus,
	TrashBin
} from '@gravity-ui/icons'
import { Button, Dropdown } from '@heroui/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { deleteCourse, reorderCourses } from '@/app/admin/actions/content'
import type { AdminCourse } from '@/lib/admin-queries'

import { ConfirmDialog } from './confirm-dialog'
import { CourseFormDialog, type CourseFormValues } from './course-form-dialog'
import { useAction } from './feedback'
import { SortableList } from './sortable-list'

export function CourseManager({ courses }: { courses: AdminCourse[] }) {
	const router = useRouter()
	const { run, pending } = useAction()

	const [formOpen, setFormOpen] = useState(false)
	const [editing, setEditing] = useState<CourseFormValues | undefined>(
		undefined
	)
	const [deleting, setDeleting] = useState<AdminCourse | null>(null)

	const theory = courses.filter((course) => course.category === 'theory')
	const lab = courses.filter((course) => course.category === 'lab')

	function openCreate() {
		setEditing(undefined)
		setFormOpen(true)
	}

	function openEdit(course: AdminCourse) {
		setEditing({
			id: course.id,
			code: course.code,
			name: course.name,
			category: course.category
		})
		setFormOpen(true)
	}

	async function handleReorder(ids: string[]) {
		const form = new FormData()
		form.set('ids', JSON.stringify(ids))
		const ok = await run(reorderCourses, form, {
			successMessage: 'Order saved'
		})
		if (ok) router.refresh()
		return ok
	}

	async function handleDelete() {
		if (!deleting) return
		const form = new FormData()
		form.set('id', deleting.id)
		const ok = await run(deleteCourse, form, {
			successMessage: 'Course deleted'
		})
		if (ok) {
			setDeleting(null)
			router.refresh()
		}
	}

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex flex-col gap-1">
					<h1 className="text-xl font-semibold">Courses</h1>
					<p className="text-muted text-sm">
						Drag to reorder within a category. Open a course to manage its
						folders and resources.
					</p>
				</div>
				<Button onPress={openCreate}>
					<Plus aria-hidden className="size-4" />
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
						: ''
				}
				confirmLabel="Delete course"
				isOpen={Boolean(deleting)}
				onConfirm={handleDelete}
				onOpenChange={(open) => {
					if (!open) setDeleting(null)
				}}
				pending={pending}
				title={deleting ? `Delete ${deleting.code}?` : 'Delete course?'}
			/>
		</div>
	)
}

function CourseSection({
	title,
	courses,
	emptyLabel,
	onReorder,
	onEdit,
	onDelete
}: {
	title: string
	courses: AdminCourse[]
	emptyLabel: string
	onReorder: (ids: string[]) => Promise<boolean>
	onEdit: (course: AdminCourse) => void
	onDelete: (course: AdminCourse) => void
}) {
	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-muted text-xs font-medium tracking-wide uppercase">
				{title}
			</h2>
			{courses.length === 0 ? (
				<p className="bg-surface text-muted rounded-2xl border border-dashed px-4 py-6 text-center text-sm">
					{emptyLabel}
				</p>
			) : (
				<SortableList
					key={courses.map((course) => course.id).join(',')}
					items={courses.map((course) => ({ id: course.id }))}
					itemLabel={(course) =>
						courses.find((entry) => entry.id === course.id)?.code ?? 'Course'
					}
					onReorder={onReorder}
					renderItem={(course, handle) => {
						const full = courses.find((c) => c.id === course.id)!
						return (
							<div className="bg-surface flex items-center gap-3 rounded-2xl px-3 py-2.5">
								<button
									{...handle.attributes}
									{...handle.listeners}
									aria-label={`Reorder ${full.code}`}
									className="text-muted hover:bg-surface-secondary hover:text-foreground shrink-0 cursor-grab touch-none rounded p-0.5 transition-colors active:cursor-grabbing"
									type="button">
									<Grip aria-hidden className="size-4" />
								</button>
								<Link
									className="min-w-0 flex-1"
									href={`/admin/courses/${full.slug}`}>
									<span className="text-foreground block text-sm font-medium">
										{full.code}
									</span>
									<span className="text-muted block truncate text-xs">
										{full.name}
									</span>
								</Link>
								<span className="text-muted hidden text-xs sm:block">
									{full.folderCount} folders · {full.resourceCount} resources
								</span>
								<Dropdown>
									<Button
										isIconOnly
										aria-label="Menu"
										variant="ghost"
										size="sm">
										<EllipsisVertical aria-hidden className="outline-none" />
									</Button>
									<Dropdown.Popover className="border">
										<Dropdown.Menu
											onAction={(key) => {
												if (key === 'edit') onEdit(full)
												if (key === 'delete') onDelete(full)
											}}>
											<Dropdown.Item id="edit" textValue="Edit">
												<Pencil aria-hidden className="size-3.5" />
												Edit
											</Dropdown.Item>
											<Dropdown.Item id="delete" textValue="Delete">
												<TrashBin aria-hidden className="size-3.5" />
												Delete
											</Dropdown.Item>
										</Dropdown.Menu>
									</Dropdown.Popover>
								</Dropdown>
							</div>
						)
					}}
				/>
			)}
		</section>
	)
}
