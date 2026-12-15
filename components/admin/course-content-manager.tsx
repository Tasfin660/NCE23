'use client'

import { Button, Dropdown } from '@heroui/react'
import {
	ChevronRight,
	EllipsisVertical,
	FileText,
	GripVertical,
	Link2,
	Pencil,
	Plus,
	Trash2
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import {
	deleteFolder,
	deleteResource,
	moveFolder,
	reorderFolders as reorderFoldersAction,
	reorderResources as reorderResourcesAction
} from '@/app/admin/actions/content'
import type { AdminFolder, AdminResource } from '@/lib/admin-queries'

import { ConfirmDialog } from './confirm-dialog'
import { FolderFormDialog, ResourceFormDialog } from './content-form-dialogs'
import { useAction } from './feedback'
import { SortableList } from './sortable-list'

type PendingDelete =
	| {
			kind: 'folder'
			id: string
			name: string
			descendantFolders: number
			resources: number
	  }
	| { kind: 'resource'; id: string; name: string }
	| null

export function CourseContentManager({
	courseId,
	courseCode,
	folders,
	resources
}: {
	courseId: string
	courseCode: string
	folders: AdminFolder[]
	resources: AdminResource[]
}) {
	const router = useRouter()
	const { run, pending } = useAction()

	const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
	const [folderDialog, setFolderDialog] = useState<{
		id?: string
		name?: string
	} | null>(null)
	const [resourceDialog, setResourceDialog] = useState<{
		id?: string
		values?: AdminResource
	} | null>(null)
	const [confirming, setConfirming] = useState<PendingDelete>(null)

	const byId = useMemo(
		() => new Map(folders.map((folder) => [folder.id, folder])),
		[folders]
	)
	const effectiveId =
		currentFolderId && byId.has(currentFolderId) ? currentFolderId : null

	const childFolders = useMemo(
		() => folders.filter((folder) => folder.parentId === effectiveId),
		[folders, effectiveId]
	)
	const folderResources = useMemo(
		() => resources.filter((resource) => resource.folderId === effectiveId),
		[resources, effectiveId]
	)

	const trail = useMemo(() => {
		const path: AdminFolder[] = []
		let cursor = effectiveId ? byId.get(effectiveId) : undefined
		let guard = 0
		while (cursor && guard < 500) {
			path.unshift(cursor)
			cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
			guard += 1
		}
		return path
	}, [byId, effectiveId])

	function descendantsOf(folderId: string) {
		const ids = new Set<string>()
		const stack = [folderId]
		while (stack.length) {
			const current = stack.pop()!
			for (const folder of folders) {
				if (folder.parentId === current && !ids.has(folder.id)) {
					ids.add(folder.id)
					stack.push(folder.id)
				}
			}
		}
		return ids
	}

	function requestFolderDelete(folder: AdminFolder) {
		const descendants = descendantsOf(folder.id)
		const affectedResources = resources.filter(
			(resource) =>
				resource.folderId === folder.id ||
				(resource.folderId !== null && descendants.has(resource.folderId))
		).length

		setConfirming({
			kind: 'folder',
			id: folder.id,
			name: folder.name,
			descendantFolders: descendants.size,
			resources: affectedResources
		})
	}

	async function confirmDelete() {
		if (!confirming) return
		const form = new FormData()
		form.set('id', confirming.id)

		const ok =
			confirming.kind === 'folder'
				? await run(deleteFolder, form, { successMessage: 'Folder deleted' })
				: await run(deleteResource, form, {
						successMessage: 'Resource deleted'
					})

		if (ok) {
			setConfirming(null)
			router.refresh()
		}
	}

	async function move(folderId: string, parentId: string | null) {
		const form = new FormData()
		form.set('id', folderId)
		if (parentId) form.set('parentId', parentId)
		const ok = await run(moveFolder, form, { successMessage: 'Folder moved' })
		if (ok) router.refresh()
	}

	/**
	 * Persists the order of the resources visible in the current folder without
	 * disturbing other folders. The visible ids are merged back into their
	 * original positions in the full course-wide sequence, because sort order is
	 * stored per course and the public page lists resources in that order.
	 */
	async function reorderResources(visibleIds: string[]) {
		const visible = new Set(visibleIds)
		const queue = [...visibleIds]
		const merged = resources.map((resource) =>
			visible.has(resource.id) ? queue.shift()! : resource.id
		)

		const form = new FormData()
		form.set('courseId', courseId)
		form.set('ids', JSON.stringify(merged))
		const ok = await run(reorderResourcesAction, form, {
			successMessage: 'Order saved'
		})
		if (ok) router.refresh()
		return ok
	}

	/**
	 * Persists the order of the folders visible at this level. `folders.sort_order`
	 * is stored per course, so the visible ids are merged back into their original
	 * slots in the full course-wide sequence. That keeps folders belonging to
	 * other parents (and other nesting levels) in their existing relative order.
	 */
	async function reorderFolders(visibleIds: string[]) {
		const visible = new Set(visibleIds)
		const queue = [...visibleIds]
		const merged = folders.map((folder) =>
			visible.has(folder.id) ? queue.shift()! : folder.id
		)

		const form = new FormData()
		form.set('courseId', courseId)
		form.set('ids', JSON.stringify(merged))
		const ok = await run(reorderFoldersAction, form, {
			successMessage: 'Folder order saved'
		})
		if (ok) router.refresh()
		return ok
	}

	const moveTargets = childFolders.length === 0 && effectiveId === null

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<nav
					className="flex min-w-0 flex-wrap items-center gap-1 text-sm"
					aria-label="Folder path">
					<button
						className={
							effectiveId ? 'text-muted hover:text-foreground' : 'font-medium'
						}
						type="button"
						onClick={() => setCurrentFolderId(null)}>
						{courseCode}
					</button>
					{trail.map((folder) => (
						<span className="flex min-w-0 items-center gap-1" key={folder.id}>
							<ChevronRight
								aria-hidden
								className="text-muted shrink-0"
								size={14}
							/>
							<button
								className={
									folder.id === effectiveId
										? 'truncate font-medium'
										: 'text-muted hover:text-foreground truncate'
								}
								type="button"
								onClick={() => setCurrentFolderId(folder.id)}>
								{folder.name}
							</button>
						</span>
					))}
				</nav>

				<div className="flex flex-wrap gap-2">
					<Button
						size="sm"
						variant="secondary"
						onPress={() => setFolderDialog({})}>
						New folder
					</Button>
					<Button size="sm" onPress={() => setResourceDialog({})}>
						<Plus aria-hidden size={15} />
						Add resource
					</Button>
				</div>
			</div>

			{childFolders.length === 0 && folderResources.length === 0 ? (
				<p className="border-border bg-surface text-muted rounded-2xl border border-dashed px-4 py-10 text-center text-sm">
					This {effectiveId ? 'folder' : 'course'} is empty. Add a folder or a
					resource to get started.
				</p>
			) : null}

			{childFolders.length > 0 ? (
				<section className="flex flex-col gap-2">
					<h2 className="text-muted text-xs font-medium tracking-wide uppercase">
						Folders
					</h2>
					<SortableList
						key={`${effectiveId ?? 'root'}:${childFolders.map((folder) => folder.id).join(',')}`}
						items={childFolders.map((folder) => ({ id: folder.id }))}
						onReorder={reorderFolders}
						itemLabel={(item) =>
							childFolders.find((folder) => folder.id === item.id)?.name ??
							'Folder'
						}
						renderItem={(item, handle) => {
							const folder = childFolders.find((f) => f.id === item.id)!

							return (
								<div className="bg-surface flex items-center gap-2 rounded-2xl px-3 py-2">
									<button
										{...handle.attributes}
										{...handle.listeners}
										aria-label={`Reorder ${folder.name}`}
										className="text-muted hover:bg-surface-secondary hover:text-foreground shrink-0 cursor-grab touch-none rounded p-0.5 transition-colors active:cursor-grabbing"
										type="button">
										<GripVertical aria-hidden size={16} />
									</button>
									<button
										className="min-w-0 flex-1 truncate text-left text-sm font-medium hover:underline"
										type="button"
										onClick={() => setCurrentFolderId(folder.id)}>
										{folder.name}
									</button>
									<Dropdown>
										<Button
											isIconOnly
											aria-label="Menu"
											variant="ghost"
											size="sm">
											<EllipsisVertical className="outline-none" />
										</Button>
										<Dropdown.Popover>
											<Dropdown.Menu
												onAction={(key) => {
													if (key === 'rename')
														setFolderDialog({
															id: folder.id,
															name: folder.name
														})
													if (key === 'delete') requestFolderDelete(folder)
													if (
														typeof key === 'string' &&
														key.startsWith('move:')
													) {
														const target = key.slice(5)
														void move(
															folder.id,
															target === 'root' ? null : target
														)
													}
												}}>
												<Dropdown.Item id="rename" textValue="Rename">
													<Pencil aria-hidden size={14} />
													Rename
												</Dropdown.Item>
												<Dropdown.Item id="delete" textValue="Delete">
													<Trash2 aria-hidden size={14} />
													Delete
												</Dropdown.Item>
												{effectiveId ? (
													<Dropdown.Item
														id="move:root"
														textValue="Move to course root">
														Move to {courseCode}
													</Dropdown.Item>
												) : null}
												{trail.map((ancestor) => (
													<Dropdown.Item
														id={`move:${ancestor.id}`}
														key={ancestor.id}
														textValue={`Move to ${ancestor.name}`}>
														Move to {ancestor.name}
													</Dropdown.Item>
												))}
											</Dropdown.Menu>
										</Dropdown.Popover>
									</Dropdown>
								</div>
							)
						}}
					/>
				</section>
			) : null}

			{folderResources.length > 0 ? (
				<section className="flex flex-col gap-2">
					<h2 className="text-muted text-xs font-medium tracking-wide uppercase">
						Resources
					</h2>
					<SortableList
						key={folderResources.map((resource) => resource.id).join(',')}
						items={folderResources.map((resource) => ({ id: resource.id }))}
						onReorder={reorderResources}
						itemLabel={(item) =>
							folderResources.find((resource) => resource.id === item.id)
								?.title ?? 'Resource'
						}
						renderItem={(item, handle) => {
							const resource = folderResources.find((r) => r.id === item.id)!

							return (
								<div className="bg-surface flex items-center gap-2 rounded-2xl px-3 py-2">
									<button
										{...handle.attributes}
										{...handle.listeners}
										aria-label={`Reorder ${resource.title}`}
										className="text-muted hover:bg-surface-secondary hover:text-foreground shrink-0 cursor-grab touch-none rounded p-0.5 transition-colors active:cursor-grabbing"
										type="button">
										<GripVertical aria-hidden size={16} />
									</button>
									<span className="text-muted">
										{resource.kind === 'file' ? (
											<FileText aria-hidden size={15} />
										) : (
											<Link2 aria-hidden size={15} />
										)}
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate text-sm font-medium">
											{resource.title}
										</span>
										<span className="text-muted block truncate text-xs">
											{resource.kind === 'file'
												? (resource.fileType ?? 'File')
												: 'Link'}
											{resource.section
												? ` · Section ${resource.section.toUpperCase()}`
												: ''}
										</span>
									</span>
									<Dropdown>
										<Dropdown.Trigger
											aria-label={`Actions for ${resource.title}`}
											className="text-muted hover:bg-surface-secondary hover:text-foreground flex size-8 items-center justify-center rounded-md">
											<EllipsisVertical aria-hidden size={16} />
										</Dropdown.Trigger>
										<Dropdown.Popover className="border">
											<Dropdown.Menu
												onAction={(key) => {
													if (key === 'edit')
														setResourceDialog({
															id: resource.id,
															values: resource
														})
													if (key === 'delete') {
														setConfirming({
															kind: 'resource',
															id: resource.id,
															name: resource.title
														})
													}
												}}>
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
							)
						}}
					/>
				</section>
			) : null}

			<FolderFormDialog
				courseId={courseId}
				folder={folderDialog}
				isOpen={folderDialog !== null}
				parentId={effectiveId}
				onOpenChange={(open) => {
					if (!open) setFolderDialog(null)
				}}
			/>

			<ResourceFormDialog
				courseId={courseId}
				folderId={effectiveId}
				isOpen={resourceDialog !== null}
				resource={resourceDialog?.values}
				onOpenChange={(open) => {
					if (!open) setResourceDialog(null)
				}}
			/>

			<ConfirmDialog
				consequences={
					confirming?.kind === 'folder'
						? `Deleting "${confirming.name}" also deletes ${confirming.descendantFolders} subfolder(s) and ${confirming.resources} resource(s). This cannot be undone.`
						: confirming?.kind === 'resource'
							? `"${confirming.name}" will be removed from this course. The file on MEGA is not affected.`
							: ''
				}
				confirmLabel={
					confirming?.kind === 'folder' ? 'Delete folder' : 'Delete resource'
				}
				isOpen={confirming !== null}
				onConfirm={confirmDelete}
				onOpenChange={(open) => {
					if (!open) setConfirming(null)
				}}
				pending={pending}
				title={
					confirming?.kind === 'folder' ? 'Delete folder?' : 'Delete resource?'
				}
			/>

			{moveTargets ? null : null}
		</div>
	)
}
