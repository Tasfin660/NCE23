import { AppSidebar } from "@/components/app-sidebar";
import { getCourses } from "@/lib/queries";

// Public shell: a contained, centered workspace rather than a full-bleed page.
// Only on desktop does the shell float with breathing room, rounded corners and
// a border; it owns the viewport height and both columns scroll internally.
export default async function PublicLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const courses = await getCourses();

	return (
		<div className="mx-auto flex h-dvh w-full max-w-[1600px] flex-col overflow-hidden bg-surface md:h-[calc(100dvh-2rem)] md:rounded-3xl md:border md:border-border lg:h-[calc(100dvh-4rem)] lg:max-w-[calc(1600px-3rem)] lg:flex-row">
			<AppSidebar courses={courses} />
			<main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
				<div className="scrollbar-none size-full overflow-y-auto">
					{children}
				</div>
			</main>
		</div>
	);
}
