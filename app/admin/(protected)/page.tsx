import { AdminHeader } from '@/components/admin/admin-header'
import { CourseManager } from '@/components/admin/course-manager'
import { listCoursesForAdmin } from '@/lib/admin-queries'
import { Metadata } from 'next'

export const metadata: Metadata = { title: 'Courses · NCE Admin' }

export default async function AdminCoursesPage() {
	const courses = await listCoursesForAdmin()

	return (
		<div className="bg-background flex min-h-0 flex-1 flex-col">
			<AdminHeader />
			<main className="w-full flex-1 scrollbar-none overflow-y-auto">
				<div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
					<CourseManager courses={courses} />
				</div>
			</main>
		</div>
	)
}
