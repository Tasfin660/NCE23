import { buttonVariants } from '@heroui/react'
import NextLink from 'next/link'

export default function NotFound() {
	return (
		<div className="mx-auto flex w-full max-w-md flex-col items-center justify-center gap-4 px-6 py-24 text-center">
			<p className="text-muted text-xs font-medium tracking-wide uppercase">
				404
			</p>
			<h1 className="text-xl font-semibold">Page not found</h1>
			<p className="text-muted text-sm">
				That course or page doesn&apos;t exist. It may have been renamed or
				removed.
			</p>
			<NextLink
				href="/"
				className={buttonVariants({ variant: 'tertiary', size: 'md' })}>
				Back to all courses
			</NextLink>
		</div>
	)
}
