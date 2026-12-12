import { AppSidebar } from "@/components/app-sidebar";
import { getCourses } from "@/lib/queries";

// Public shell: persistent sidebar plus the main content area.
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
	const courses = await getCourses();

	return (
		<div className="flex min-h-dvh flex-col overflow-x-hidden lg:flex-row">
			<AppSidebar courses={courses} />
			<main className="flex min-h-dvh min-w-0 flex-1 flex-col">{children}</main>
		</div>
	);
}
