import { ArrowLeft, ArrowUpRight } from '@gravity-ui/icons'
import { notFound } from 'next/navigation'
import Link from 'next/link'

import { AdminHeader } from '@/components/admin/admin-header'
import { CourseContentManager } from '@/components/admin/course-content-manager'
import {
	getCourseForAdminBySlug,
	getCourseTreeForAdmin
} from '@/lib/admin-queries'

export async function generateMetadata({
	params
}: {
	params: Promise<{ slug: string }>
}) {
	const { slug } = await params
	return { title: `Manage ${slug.toUpperCase()} · NCE Admin` }
}

export default async function AdminCoursePage({
	params
}: {
	params: Promise<{ slug: string }>
}) {
	const { slug } = await params

	const course = await getCourseForAdminBySlug(slug)
	if (!course) notFound()

	const { folders, resources } = await getCourseTreeForAdmin(course.id)

	return (
		<div className="bg-background flex min-h-0 flex-1 flex-col">
			<AdminHeader />
			<main className="w-full flex-1 scrollbar-none overflow-y-auto">
				<div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
					<div className="mb-6 flex flex-col gap-2">
						<Link
							className="text-muted hover:text-foreground inline-flex items-center gap-1 text-sm"
							href="/admin">
							<ArrowLeft aria-hidden className="size-3.5" />
							All courses
						</Link>
						<div className="flex flex-wrap items-baseline gap-2">
							<h1 className="text-xl font-semibold">{course.code}</h1>
							<span className="text-muted text-sm">{course.name}</span>
							<Link
								className="text-muted hover:text-foreground ml-auto inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
								href={`/courses/${course.slug}`}>
								View public page
								<ArrowUpRight aria-hidden className="size-3.5" />
							</Link>
						</div>
					</div>

					<CourseContentManager
						courseCode={course.code}
						courseId={course.id}
						folders={folders}
						resources={resources}
					/>
				</div>
			</main>
		</div>
	)
}
