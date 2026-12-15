import { AppSidebar } from '@/components/app-sidebar'
import { InstallPrompt } from '@/components/install-prompt'
import { getCourses } from '@/lib/queries'

// Public shell: a contained, centered workspace rather than a full-bleed page.
// Only on desktop does the shell float with breathing room, rounded corners and
// a border; it owns the viewport height and both columns scroll internally.
export default async function PublicLayout({
	children
}: {
	children: React.ReactNode
}) {
	const courses = await getCourses()

	return (
		<div className="w-full md:p-6 lg:p-12">
			<div className="bg-surface md:border-border mx-auto flex h-dvh w-full max-w-7xl flex-col overflow-hidden md:h-[calc(100dvh-3rem)] md:rounded-3xl md:border-2 lg:h-[calc(100dvh-8rem)] lg:flex-row">
				<AppSidebar courses={courses} />
				<main className="bg-background flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
					<div className="size-full scrollbar-none overflow-y-auto">
						{children}
					</div>
				</main>
			</div>
			<InstallPrompt />
		</div>
	)
}
