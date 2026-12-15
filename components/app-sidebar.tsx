'use client'

import { Button } from '@heroui/react'
import { ChevronRight, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

import type { PublicCourse } from '@/lib/queries'
import { BookOpen, Flask, LayoutSideContent } from '@gravity-ui/icons'
import Logo from './logo'
import { ThemeToggle } from './theme-toggle'

const STORAGE_KEY = 'nce:sidebar-collapsed'

/*
 * Collapse state lives on <html data-sidebar="…">, which an inline script in
 * the root layout sets before the first paint. Crucially, the sidebar markup
 * itself does NOT branch on that attribute: the server and the client render
 * identical markup, and the attribute only drives CSS (width and label
 * visibility). That rules out hydration mismatches and post-mount flashes.
 * No React state mirrors the attribute; `readCollapsed` only reads the current
 * value when the toggle is pressed.
 */
function readCollapsed(): boolean {
	if (typeof document === 'undefined') return false
	return document.documentElement.dataset.sidebar === 'collapsed'
}

function writeCollapsed(collapsed: boolean) {
	document.documentElement.dataset.sidebar = collapsed
		? 'collapsed'
		: 'expanded'
	try {
		window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
	} catch {
		// ignore
	}
}

export function AppSidebar({ courses }: { courses: PublicCourse[] }) {
	const pathname = usePathname()
	const [drawerOpenFor, setDrawerOpenFor] = useState<string | null>(null)

	const groups = useMemo(
		() => ({
			theory: courses.filter((course) => course.category === 'theory'),
			lab: courses.filter((course) => course.category === 'lab')
		}),
		[courses]
	)

	const activeSlug = pathname.startsWith('/courses/')
		? pathname.slice('/courses/'.length)
		: null

	const mobileOpen = drawerOpenFor === pathname

	useEffect(() => {
		if (!mobileOpen) return
		function onKey(event: KeyboardEvent) {
			if (event.key === 'Escape') setDrawerOpenFor(null)
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [mobileOpen])

	return (
		<>
			<header className="border-border bg-surface-secondary flex items-center justify-between gap-3 border-b px-4 py-3 lg:hidden">
				<div className="flex items-center gap-2">
					<Button
						isIconOnly
						aria-label="Open courses menu"
						size="sm"
						variant="ghost"
						onPress={() => setDrawerOpenFor(pathname)}>
						<Menu size={18} />
					</Button>
					<Link
						className="flex items-center gap-x-1.5 text-sm font-semibold"
						href="/">
						<Logo className="size-4" />
						NCE Resource Hub
					</Link>
				</div>
				<ThemeToggle />
			</header>

			{mobileOpen ? (
				<div className="fixed inset-0 z-50 lg:hidden">
					<button
						aria-label="Close menu"
						className="nce-drawer-backdrop bg-backdrop absolute inset-0 backdrop-blur-xs"
						type="button"
						onClick={() => setDrawerOpenFor(null)}
					/>
					<aside className="nce-drawer-panel bg-surface absolute top-0 left-0 flex h-full w-72 flex-col overflow-hidden">
						<div className="flex h-14 items-center justify-between px-4">
							<div className="flex items-center gap-x-1.5 text-sm font-semibold">
								<Logo className="size-4" />
								NCE Resource Hub
							</div>
							<Button
								isIconOnly
								aria-label="Close menu"
								size="sm"
								variant="ghost"
								onPress={() => setDrawerOpenFor(null)}>
								<X size={16} />
							</Button>
						</div>
						{/* The drawer is always full width, so it opts out of the
						    collapsed-label hiding by rendering expanded labels. */}
						<SidebarNav activeSlug={activeSlug} groups={groups} mobile />
					</aside>
				</div>
			) : null}

			<aside
				aria-label="Course navigation"
				className="bg-surface basis-(sidebar-width) hidden h-full flex-col overflow-hidden transition-[flex-basis,width] duration-200 ease-out motion-reduce:transition-none lg:flex lg:shrink-0"
				style={{ width: 'var(--sidebar-width)' }}>
				<div
					className="border-border flex h-14 items-center justify-between gap-2 border-b px-4"
					data-sidebar-header>
					<Link
						className="flex min-w-0 items-center gap-x-1.5 overflow-hidden px-1 text-sm font-semibold whitespace-nowrap"
						data-sidebar-label=""
						href="/">
						<Logo className="size-4" />
						NCE Resource Hub
					</Link>
					<Button
						isIconOnly
						aria-label="Toggle course sidebar"
						size="sm"
						variant="ghost"
						onPress={() => writeCollapsed(!readCollapsed())}>
						<LayoutSideContent aria-hidden />
					</Button>
				</div>
				<SidebarNav activeSlug={activeSlug} groups={groups} />
				<div
					className="border-border flex h-12 items-center justify-between gap-2 overflow-hidden border-t px-3"
					data-sidebar-footer>
					<span
						className="text-muted overflow-hidden text-xs font-medium whitespace-nowrap"
						data-sidebar-label="">
						Theme
					</span>
					<ThemeToggle />
				</div>
			</aside>
		</>
	)
}

function SidebarNav({
	groups,
	activeSlug,
	mobile = false
}: {
	groups: { theory: PublicCourse[]; lab: PublicCourse[] }
	activeSlug: string | null
	mobile?: boolean
}) {
	return (
		<nav
			className="min-h-0 flex-1 scrollbar-none overflow-x-hidden overflow-y-auto px-4 pb-4"
			aria-label="Courses">
			<CourseSection
				activeSlug={activeSlug}
				courses={groups.theory}
				icon={<BookOpen aria-hidden className="size-3.5" />}
				mobile={mobile}
				title="Theory Courses"
			/>
			<div className="border-border mx-2 mt-3 mb-1 border-t" />
			<CourseSection
				activeSlug={activeSlug}
				courses={groups.lab}
				icon={<Flask aria-hidden className="size-3.5" />}
				mobile={mobile}
				title="Lab Courses"
			/>
		</nav>
	)
}

function CourseSection({
	title,
	icon,
	courses,
	activeSlug,
	mobile
}: {
	title: string
	icon: React.ReactNode
	courses: PublicCourse[]
	activeSlug: string | null
	mobile: boolean
}) {
	if (courses.length === 0) return null

	// In the mobile drawer the sidebar is always full width, so labels are always
	// visible; the desktop sidebar uses `data-sidebar-label` to collapse them.
	const labelAttr = mobile ? undefined : ''

	return (
		<div className="min-w-0 pt-3">
			<div
				className="text-muted mb-1 flex h-6 items-center gap-2 px-2 font-medium"
				data-sidebar-section-heading>
				<span className="flex shrink-0 items-center justify-center">
					{icon}
				</span>
				<span
					className="overflow-hidden text-xs font-medium tracking-wide uppercase"
					data-sidebar-label={labelAttr}>
					{title}
				</span>
			</div>
			<div className="flex flex-col gap-0.5">
				{courses.map((course) => {
					const active = course.slug === activeSlug

					return (
						<Link
							key={course.id}
							aria-current={active ? 'page' : undefined}
							className={`flex h-9 min-w-0 items-center gap-2 rounded-full px-3 text-sm transition-colors ${
								active
									? 'bg-surface-hover text-foreground font-medium'
									: 'hover:bg-surface-hover hover:text-foreground'
							}`}
							data-sidebar-row
							href={`/courses/${course.slug}`}
							title={mobile ? course.code : `${course.code} — ${course.name}`}>
							<div
								className="font-mono text-xs font-medium"
								data-sidebar-short="">
								{course.code.split(' ')[1]}
							</div>
							<span
								className="overflow-hidden font-medium"
								data-sidebar-label={labelAttr}>
								{course.code}
							</span>
							{active ? (
								<ChevronRight
									aria-hidden
									className="text-muted shrink-0"
									data-sidebar-label={labelAttr}
									size={14}
								/>
							) : null}
						</Link>
					)
				})}
			</div>
		</div>
	)
}
