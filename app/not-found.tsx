import Link from "next/link";

export default function NotFound() {
	return (
		<div className="mx-auto flex w-full max-w-md flex-col items-center justify-center gap-4 px-6 py-24 text-center">
			<p className="font-medium text-muted text-xs uppercase tracking-wide">
				404
			</p>
			<h1 className="font-semibold text-xl">Page not found</h1>
			<p className="text-muted text-sm">
				That course or page doesn&apos;t exist. It may have been renamed or
				removed.
			</p>
			<Link
				className="rounded-lg border border-border bg-surface px-4 py-2 font-medium text-sm transition-colors hover:bg-surface-secondary"
				href="/"
			>
				Back to all courses
			</Link>
		</div>
	);
}
