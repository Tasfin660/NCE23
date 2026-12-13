import { notFound } from "next/navigation";

import { FolderExplorer } from "@/components/folder-explorer";
import { getViewPreference } from "@/lib/preferences";
import { getCourseBySlug, getCourseTree } from "@/lib/queries";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const course = await getCourseBySlug(slug);

	if (!course) return {};

	return {
		title: `${course.code} · NCE Resource Hub`,
		description: course.name,
	};
}

export default async function CoursePage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const course = await getCourseBySlug(slug);

	if (!course) notFound();

	const { folders, resources } = await getCourseTree(course.id);
	const initialView = await getViewPreference();

	return (
		<div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-10 lg:px-10 lg:py-12">
			<header className="flex flex-col gap-1">
				<p className="font-medium text-muted text-xs uppercase tracking-wide">
					{course.category === "theory" ? "Theory course" : "Lab course"}
				</p>
				<h1 className="font-semibold text-2xl tracking-tight">{course.code}</h1>
				<p className="text-muted text-sm">{course.name}</p>
			</header>

			<FolderExplorer
				folders={folders}
				initialView={initialView}
				resources={resources}
			/>
		</div>
	);
}
