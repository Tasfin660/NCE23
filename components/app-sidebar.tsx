"use client";

import { Button } from "@heroui/react";
import {
	BookOpen,
	ChevronRight,
	Folder,
	Menu,
	PanelLeftClose,
	PanelLeftOpen,
	Wrench,
	X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type { PublicCourse } from "@/lib/queries";
import { ThemeToggle } from "./theme-toggle";

const STORAGE_KEY = "nce:sidebar-collapsed";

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
	if (typeof document === "undefined") return false;
	return document.documentElement.dataset.sidebar === "collapsed";
}

function writeCollapsed(collapsed: boolean) {
	document.documentElement.dataset.sidebar = collapsed
		? "collapsed"
		: "expanded";
	try {
		window.localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
	} catch {
		// ignore
	}
}

export function AppSidebar({ courses }: { courses: PublicCourse[] }) {
	const pathname = usePathname();
	const [drawerOpenFor, setDrawerOpenFor] = useState<string | null>(null);

	const groups = useMemo(
		() => ({
			theory: courses.filter((course) => course.category === "theory"),
			lab: courses.filter((course) => course.category === "lab"),
		}),
		[courses],
	);

	const activeSlug = pathname.startsWith("/courses/")
		? pathname.slice("/courses/".length)
		: null;

	const mobileOpen = drawerOpenFor === pathname;

	useEffect(() => {
		if (!mobileOpen) return;
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") setDrawerOpenFor(null);
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [mobileOpen]);

	return (
		<>
			<header className="flex items-center justify-between gap-3 border-border border-b bg-surface-secondary px-4 py-3 lg:hidden">
				<div className="flex items-center gap-2">
					<Button
						isIconOnly
						aria-label="Open courses menu"
						size="sm"
						variant="ghost"
						onPress={() => setDrawerOpenFor(pathname)}
					>
						<Menu size={18} />
					</Button>
					<Link className="font-semibold text-sm" href="/">
						NCE Resource Hub
					</Link>
				</div>
				<ThemeToggle />
			</header>

			{mobileOpen ? (
				<div className="fixed inset-0 z-50 lg:hidden">
					<button
						aria-label="Close menu"
						className="nce-drawer-backdrop absolute inset-0 bg-backdrop"
						type="button"
						onClick={() => setDrawerOpenFor(null)}
					/>
					<aside className="nce-drawer-panel absolute top-0 left-0 flex h-full w-72 flex-col overflow-hidden border-border border-r bg-surface-secondary">
						<div className="flex h-14 items-center justify-between px-4">
							<span className="font-semibold text-sm">NCE Resource Hub</span>
							<Button
								isIconOnly
								aria-label="Close menu"
								size="sm"
								variant="ghost"
								onPress={() => setDrawerOpenFor(null)}
							>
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
				className="hidden h-full basis-[var(--sidebar-width)] flex-col overflow-hidden border-border border-r bg-surface-secondary transition-[flex-basis,width] duration-200 ease-out motion-reduce:transition-none lg:flex lg:shrink-0"
				style={{ width: "var(--sidebar-width)" }}
			>
				<div
					className="flex h-14 items-center justify-between gap-2 border-border border-b px-3"
					data-sidebar-header
				>
					<Link
						className="min-w-0 overflow-hidden whitespace-nowrap px-1 font-semibold text-sm"
						data-sidebar-label=""
						href="/"
					>
						NCE Resource Hub
					</Link>
					<Button
						isIconOnly
						aria-label="Toggle course sidebar"
						size="sm"
						variant="ghost"
						onPress={() => writeCollapsed(!readCollapsed())}
					>
						{/* Both icons render so SSR and hydration match; CSS shows the
						    correct one based on the pre-paint data-sidebar attribute. */}
						<PanelLeftClose
							aria-hidden
							data-sidebar-icon="expanded"
							size={16}
						/>
						<PanelLeftOpen
							aria-hidden
							data-sidebar-icon="collapsed"
							size={16}
						/>
					</Button>
				</div>
				<SidebarNav activeSlug={activeSlug} groups={groups} />
				<div
					className="flex h-12 items-center justify-between gap-2 overflow-hidden border-border border-t px-3"
					data-sidebar-footer
				>
					<span
						className="overflow-hidden whitespace-nowrap text-muted text-xs"
						data-sidebar-label=""
					>
						Theme
					</span>
					<ThemeToggle />
				</div>
			</aside>
		</>
	);
}

function SidebarNav({
	groups,
	activeSlug,
	mobile = false,
}: {
	groups: { theory: PublicCourse[]; lab: PublicCourse[] };
	activeSlug: string | null;
	mobile?: boolean;
}) {
	return (
		<nav
			className="scrollbar-none min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-4"
			aria-label="Courses"
		>
			<CourseSection
				activeSlug={activeSlug}
				courses={groups.theory}
				icon={<BookOpen aria-hidden size={13} />}
				mobile={mobile}
				title="Theory Courses"
			/>
			<div className="mx-2 my-3 border-border border-t" />
			<CourseSection
				activeSlug={activeSlug}
				courses={groups.lab}
				icon={<Wrench aria-hidden size={13} />}
				mobile={mobile}
				title="Lab Courses"
			/>
		</nav>
	);
}

/* Muted, theme-aware course tints. Low saturation keeps the list calm in both
   modes, and the colour is derived from the course code so it never reshuffles
   between renders or reloads. */
const COURSE_TINTS = [
	"text-sky-600 dark:text-sky-400",
	"text-amber-600 dark:text-amber-400",
	"text-emerald-600 dark:text-emerald-400",
	"text-violet-600 dark:text-violet-400",
] as const;

function tintFor(course: PublicCourse, index: number) {
	const seed = course.code
		.split("")
		.reduce((sum, char) => sum + char.charCodeAt(0), 0);
	return COURSE_TINTS[(seed + index) % COURSE_TINTS.length];
}

function CourseSection({
	title,
	icon,
	courses,
	activeSlug,
	mobile,
}: {
	title: string;
	icon: React.ReactNode;
	courses: PublicCourse[];
	activeSlug: string | null;
	mobile: boolean;
}) {
	if (courses.length === 0) return null;

	// In the mobile drawer the sidebar is always full width, so labels are always
	// visible; the desktop sidebar uses `data-sidebar-label` to collapse them.
	const labelAttr = mobile ? undefined : "";

	return (
		<div className="min-w-0 pt-2">
			<div
				className="mb-1 flex h-6 items-center gap-2 px-2 text-muted"
				data-sidebar-section-heading
			>
				<span className="flex shrink-0 items-center justify-center">
					{icon}
				</span>
				<span
					className="overflow-hidden font-medium text-xs uppercase tracking-wide"
					data-sidebar-label={labelAttr}
				>
					{title}
				</span>
			</div>
			<div className="flex flex-col gap-0.5">
				{courses.map((course, index) => {
					const active = course.slug === activeSlug;

					return (
						<Link
							key={course.id}
							aria-current={active ? "page" : undefined}
							className={`flex h-8 min-w-0 items-center gap-2 rounded-lg px-2 text-sm transition-colors ${
								active
									? "border border-border bg-surface font-medium text-foreground"
									: "text-muted hover:bg-surface hover:text-foreground"
							}`}
							data-sidebar-row
							href={`/courses/${course.slug}`}
							title={mobile ? course.code : `${course.code} — ${course.name}`}
						>
							<Folder
								aria-hidden
								className={`${tintFor(course, index)} shrink-0`}
								size={14}
								strokeWidth={1.75}
							/>
							<span className="overflow-hidden" data-sidebar-label={labelAttr}>
								{course.code}
							</span>
							{active ? (
								<ChevronRight
									aria-hidden
									className="shrink-0 text-muted"
									data-sidebar-label={labelAttr}
									size={14}
								/>
							) : null}
						</Link>
					);
				})}
			</div>
		</div>
	);
}
