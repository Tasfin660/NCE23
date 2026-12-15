import { Skeleton } from '@heroui/react'

/**
 * Course page skeleton, shown while the course tree loads. Mirrors the real
 * layout (header + a grid of cards) so the transition is not jarring.
 */
export default function CourseLoading() {
	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-10 lg:px-10 lg:py-12">
			<div className="flex flex-col gap-2">
				<Skeleton className="h-3 w-24 rounded-full" />
				<Skeleton className="h-7 w-40 rounded-full" />
				<Skeleton className="h-4 w-56 rounded-full" />
			</div>
			<div className="flex items-center justify-between">
				<Skeleton className="h-5 w-28 rounded-full" />
				<Skeleton className="h-8 w-16 rounded-full" />
			</div>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{Array.from({ length: 6 }).map((_, index) => (
					<div
						key={index}
						className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
						<Skeleton className="h-11 w-11 rounded-xl" />
						<Skeleton className="h-4 w-3/4 rounded-full" />
						<Skeleton className="h-3 w-1/2 rounded-full" />
					</div>
				))}
			</div>
		</div>
	)
}
