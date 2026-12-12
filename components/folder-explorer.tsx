"use client";

import { useMemo, useState } from "react";
import { Breadcrumbs, Button } from "@heroui/react";
import { ChevronRight, Folder, LayoutGrid, List } from "lucide-react";

import type { FolderNode, ResourceRow } from "@/lib/queries";
import type { ViewMode } from "@/lib/preferences";
import {
	FolderGridCard,
	FolderListRow,
	ResourceGridCard,
	ResourceListRow,
} from "./resource-cards";

const VIEW_COOKIE = "nce_resource_view";

export function FolderExplorer({
	folders,
	resources,
	initialView = "grid",
}: {
	folders: FolderNode[];
	resources: ResourceRow[];
	initialView?: ViewMode;
}) {
	const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
	// Seeded from the server (cookie), so SSR and the first client render agree.
	// Clicking a toggle updates state and persists the cookie for next reload.
	const [view, setView] = useState<ViewMode>(initialView);

	function changeView(next: ViewMode) {
		if (next === view) return;
		setView(next);
		// Persist outside render; a one-year cookie keeps it across reloads.
		document.cookie = `${VIEW_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
	}

	// Folder navigation is client state only; the URL keeps the course slug.
	const byId = useMemo(() => new Map(folders.map((folder) => [folder.id, folder])), [folders]);

	// A stale id (for example after an admin deletes a folder) falls back to
	// the course root during render rather than resetting state in an effect.
	const effectiveFolderId =
		currentFolderId && byId.has(currentFolderId) ? currentFolderId : null;

	const childFolders = useMemo(
		() => folders.filter((folder) => folder.parentId === effectiveFolderId),
		[folders, effectiveFolderId],
	);

	const folderResources = useMemo(
		() => resources.filter((resource) => resource.folderId === effectiveFolderId),
		[resources, effectiveFolderId],
	);

	const trail = useMemo(() => {
		const path: FolderNode[] = [];
		let cursor = effectiveFolderId ? byId.get(effectiveFolderId) : undefined;
		let guard = 0;
		while (cursor && guard < 1000) {
			path.unshift(cursor);
			cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
			guard += 1;
		}
		return path;
	}, [byId, effectiveFolderId]);

	const resourceCountByFolder = useMemo(() => {
		const counts = new Map<string, number>();
		for (const resource of resources) {
			if (resource.folderId) {
				counts.set(resource.folderId, (counts.get(resource.folderId) ?? 0) + 1);
			}
		}
		return counts;
	}, [resources]);

	const subfolderCountByFolder = useMemo(() => {
		const counts = new Map<string, number>();
		for (const folder of folders) {
			if (folder.parentId) {
				counts.set(folder.parentId, (counts.get(folder.parentId) ?? 0) + 1);
			}
		}
		return counts;
	}, [folders]);

	function itemCount(folderId: string) {
		return (resourceCountByFolder.get(folderId) ?? 0) + (subfolderCountByFolder.get(folderId) ?? 0);
	}

	const isEmpty = childFolders.length === 0 && folderResources.length === 0;

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<Breadcrumbs aria-label="Folder path" className="text-sm">
					<Breadcrumbs.Item onPress={() => setCurrentFolderId(null)}>
						<span className="inline-flex items-center gap-1.5">
							<Folder aria-hidden size={14} />
							Home
						</span>
					</Breadcrumbs.Item>
					{trail.map((folder) => {
						const isLast = folder.id === effectiveFolderId;
						return (
							<Breadcrumbs.Item
								key={folder.id}
								onPress={isLast ? undefined : () => setCurrentFolderId(folder.id)}
							>
								{folder.name}
							</Breadcrumbs.Item>
						);
					})}
				</Breadcrumbs>

				<div aria-label="View mode" className="flex items-center gap-1" role="group">
					<Button
						isIconOnly
						aria-label="Grid view"
						aria-pressed={view === "grid"}
						size="sm"
						variant={view === "grid" ? "secondary" : "ghost"}
						onPress={() => changeView("grid")}
					>
						<LayoutGrid size={16} />
					</Button>
					<Button
						isIconOnly
						aria-label="List view"
						aria-pressed={view === "list"}
						size="sm"
						variant={view === "list" ? "secondary" : "ghost"}
						onPress={() => changeView("list")}
					>
						<List size={16} />
					</Button>
				</div>
			</div>

			{isEmpty ? (
				<div className="flex flex-col items-center gap-3 rounded-xl border border-border border-dashed bg-surface px-6 py-14 text-center">
					<span className="flex size-11 items-center justify-center rounded-lg border border-border bg-surface-secondary text-muted">
						<Folder aria-hidden size={20} strokeWidth={1.75} />
					</span>
					<div className="flex flex-col gap-1">
						<p className="font-medium text-sm">
							{effectiveFolderId ? "This folder is empty" : "No resources yet"}
						</p>
						<p className="max-w-sm text-muted text-sm">
							{effectiveFolderId
								? "No files, links or subfolders have been added to this folder yet."
								: "Materials for this course have not been added yet. Lecture slides, books, lab manuals and other resources will appear here once they are published."}
						</p>
					</div>
				</div>
			) : null}

			{childFolders.length > 0 ? (
				<section className="flex flex-col gap-3">
					<h2 className="font-medium text-muted text-xs uppercase tracking-wide">Folders</h2>
					{view === "grid" ? (
						<div className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
							{childFolders.map((folder) => (
								<FolderGridCard
									key={folder.id}
									childCount={itemCount(folder.id)}
									name={folder.name}
									onOpen={() => setCurrentFolderId(folder.id)}
								/>
							))}
						</div>
					) : (
						<div className="flex flex-col gap-2">
							{childFolders.map((folder) => (
								<FolderListRow
									key={folder.id}
									childCount={itemCount(folder.id)}
									name={folder.name}
									onOpen={() => setCurrentFolderId(folder.id)}
								/>
							))}
						</div>
					)}
				</section>
			) : null}

			{folderResources.length > 0 ? (
				<section className="flex flex-col gap-3">
					<h2 className="font-medium text-muted text-xs uppercase tracking-wide">Resources</h2>
					{view === "grid" ? (
						<div className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
							{folderResources.map((resource) => (
								<ResourceGridCard key={resource.id} resource={resource} />
							))}
						</div>
					) : (
						<div className="flex flex-col gap-2">
							{folderResources.map((resource) => (
								<ResourceListRow key={resource.id} resource={resource} />
							))}
						</div>
					)}
				</section>
			) : null}

			{effectiveFolderId ? (
				<div>
					<Button size="sm" variant="ghost" onPress={() => setCurrentFolderId(trail.at(-2)?.id ?? null)}>
						<ChevronRight aria-hidden className="rotate-180" size={14} />
						Up one level
					</Button>
				</div>
			) : null}
		</div>
	);
}
