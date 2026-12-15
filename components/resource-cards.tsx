import {
	ArrowUpRight,
	ArrowUpRightFromSquare,
	FileText,
	Picture,
	SquareArticle
} from '@gravity-ui/icons'
import { createElement, type ComponentType } from 'react'

import type { ResourceRow } from '@/lib/queries'
import FolderIcon from './icons/folder-icon'
import NotebookIcon from './icons/notebook-icon'
import PDFIcon from './icons/pdf-icon'
import VideoIcon from './icons/video-icon'

/*
 * Icon components are module-level constants. `createElement` renders them
 * without rebinding a component variable inside render, which the lint rules
 * treat as creating a component during render.
 */
const RESOURCE_ICONS = {
	external: ArrowUpRightFromSquare,
	pdf: PDFIcon,
	slides: SquareArticle,
	classnotes: NotebookIcon,
	video: VideoIcon,
	image: Picture,
	file: FileText
} satisfies Record<
	string,
	ComponentType<{ 'aria-hidden'?: boolean; 'className'?: string }>
>

type IconKey = keyof typeof RESOURCE_ICONS

function iconKey(resource: ResourceRow): IconKey {
	if (resource.kind === 'link') return 'external'
	const key = (resource.fileType ?? '').trim().toLowerCase()
	if (
		key === 'pdf' ||
		key === 'slides' ||
		key === 'classnotes' ||
		key === 'video' ||
		key === 'image'
	) {
		return key
	}
	return 'file'
}

function resourceIcon(resource: ResourceRow, size: string) {
	return createElement(RESOURCE_ICONS[iconKey(resource)], {
		'aria-hidden': true,
		'className': size
	})
}

/**
 * Normalised metadata so every card reads the same way:
 *   "<type> · Section A"
 * The type always falls back to something meaningful, and the section is only
 * shown when the resource actually has one (General means "no section").
 */
function metaParts(resource: ResourceRow): string[] {
	const type = resource.fileType?.trim()

	if (resource.kind === 'link') {
		return resource.section
			? [type || 'Link', `Section ${resource.section.toUpperCase()}`]
			: [type || 'Link']
	}

	const parts = [type || 'File']
	if (resource.section) parts.push(`Section ${resource.section.toUpperCase()}`)
	return parts
}

function MetaText({
	resource,
	className
}: {
	resource: ResourceRow
	className?: string
}) {
	const parts = metaParts(resource)

	return (
		<span
			className={`text-muted flex min-w-0 items-baseline gap-1.5 overflow-hidden text-xs ${className ?? ''}`}>
			<span className="truncate">{parts[0]}</span>
			{parts.length > 1 ? (
				<>
					<span aria-hidden className="text-muted/50 shrink-0">
						·
					</span>
					<span className="truncate">{parts[1]}</span>
				</>
			) : null}
		</span>
	)
}

function itemCountLabel(count: number) {
	return count === 1 ? '1 item' : `${count} items`
}

/*
 * Shared card chrome. Grid cards use a fixed row height via the grid's
 * `auto-rows-fr` plus `h-full`, so every card in a row matches regardless of
 * whether it has a description.
 */
const gridCardClass =
	'group flex h-full flex-col gap-3 rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-surface-hover'

const listRowClass =
	'group flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-hover'

const iconButtonClass =
	'flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-surface-secondary text-muted transition-colors group-hover:border-border-secondary'

const listIconClass =
	'flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-border bg-surface-secondary text-muted transition-colors group-hover:border-border-secondary'

type FolderCardProps = {
	name: string
	childCount: number
	onOpen: () => void
}

export function ResourceGridCard({ resource }: { resource: ResourceRow }) {
	return (
		<a
			className={gridCardClass}
			href={resource.url}
			rel="noopener noreferrer"
			target="_blank">
			<div className="flex items-start justify-between gap-2">
				<span className={iconButtonClass}>
					{resourceIcon(resource, 'size-5')}
				</span>
				<ArrowUpRight
					aria-hidden
					className="text-muted mt-1 size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
				/>
			</div>
			<div className="flex min-w-0 flex-col gap-1">
				<span className="text-foreground line-clamp-2 text-sm leading-snug font-medium">
					{resource.title}
				</span>
				<MetaText resource={resource} />
			</div>
			{resource.description ? (
				<span className="text-muted line-clamp-2 text-xs leading-relaxed">
					{resource.description}
				</span>
			) : null}
		</a>
	)
}

export function ResourceListRow({ resource }: { resource: ResourceRow }) {
	return (
		<a
			className={listRowClass}
			href={resource.url}
			rel="noopener noreferrer"
			target="_blank">
			<span className={listIconClass}>{resourceIcon(resource, 'size-4')}</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-foreground truncate text-sm font-medium">
					{resource.title}
				</span>
				<MetaText resource={resource} />
			</span>
			<ArrowUpRight
				aria-hidden
				className="text-muted size-[15px] shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
			/>
		</a>
	)
}

export function FolderGridCard({ name, childCount, onOpen }: FolderCardProps) {
	return (
		<button className={gridCardClass} type="button" onClick={onOpen}>
			<div className="flex items-start justify-between gap-2">
				<span className={`${iconButtonClass} text-accent`}>
					<FolderIcon aria-hidden className="size-4.5" />
				</span>
			</div>
			<div className="flex min-w-0 flex-col gap-1">
				<span className="text-foreground line-clamp-2 text-sm leading-snug font-medium">
					{name}
				</span>
				<span className="text-muted text-xs">{itemCountLabel(childCount)}</span>
			</div>
		</button>
	)
}

export function FolderListRow({ name, childCount, onOpen }: FolderCardProps) {
	return (
		<button className={`${listRowClass} w-full`} type="button" onClick={onOpen}>
			<span className={`${listIconClass} text-accent`}>
				<FolderIcon aria-hidden className="size-4.5" />
			</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-foreground truncate text-sm font-medium">
					{name}
				</span>
				<span className="text-muted truncate text-xs">
					{itemCountLabel(childCount)}
				</span>
			</span>
		</button>
	)
}
