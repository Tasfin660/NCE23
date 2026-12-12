import { AdminHeader } from "@/components/admin/admin-header";
import { CourseManager } from "@/components/admin/course-manager";
import { listCoursesForAdmin } from "@/lib/admin-queries";

export const metadata = { title: "Courses · NCE Admin" };

export default async function AdminCoursesPage() {
	const courses = await listCoursesForAdmin();

	return (
		<div className="flex min-h-dvh flex-col bg-background">
			<AdminHeader />
			<main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
				<CourseManager courses={courses} />
			</main>
		</div>
	);
}
