import { BookOpen, Flask } from '@gravity-ui/icons'
import Link from 'next/link'

import { getCourses, type PublicCourse } from '@/lib/queries'

// Course data is admin-editable, so the page must re-read it on every request
// rather than baking a snapshot into the static build.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
	const courses = await getCourses()

	const theory = courses.filter((course) => course.category === 'theory')
	const lab = courses.filter((course) => course.category === 'lab')

	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-6 py-10 lg:px-10 lg:py-12">
			<header className="flex flex-col gap-2">
				<h1 className="text-2xl font-semibold tracking-tight">
					NCE Resource Hub
				</h1>
				<p className="text-muted max-w-2xl text-sm">
					Course materials for the Department of Nanomaterials and Ceramic
					Engineering, BUET. Browse a course to find lecture slides, books, lab
					manuals and more.
				</p>
			</header>

			{theory.length === 0 && lab.length === 0 ? (
				<p className="border-border bg-surface text-muted rounded-2xl border border-dashed px-6 py-12 text-center text-sm">
					No courses have been published yet.
				</p>
			) : null}

			<CourseGroup
				icon={<BookOpen aria-hidden />}
				title="Theory Courses"
				courses={theory}
			/>
			<CourseGroup
				icon={<Flask aria-hidden />}
				title="Lab Courses"
				courses={lab}
			/>
		</div>
	)
}

function CourseGroup({
	title,
	icon,
	courses
}: {
	title: string
	icon: React.ReactNode
	courses: PublicCourse[]
}) {
	if (courses.length === 0) return null

	return (
		<section className="flex flex-col gap-3">
			<h2 className="text-muted flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
				{icon}
				{title}
			</h2>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{courses.map((course) => (
					<Link
						key={course.id}
						className="bg-surface hover:bg-surface-hover flex flex-col gap-1 rounded-2xl p-4 transition-colors"
						href={`/courses/${course.slug}`}>
						<span className="text-foreground text-sm font-medium">
							{course.code}
						</span>
						<span className="text-muted line-clamp-2 text-sm">
							{course.name}
						</span>
					</Link>
				))}
			</div>
		</section>
	)
}
