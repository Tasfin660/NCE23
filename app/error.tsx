'use client'

import { useEffect } from 'react'

import { Button } from '@heroui/react'

/**
 * Route-level error boundary. A failure in a Server Component render or a data
 * fetch shows this calm fallback instead of an opaque 500, with a retry that
 * re-renders the segment. Errors are logged to the console for diagnostics but
 * never surface stack traces or secrets to the visitor.
 */
export default function Error({
	error,
	reset
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	useEffect(() => {
		console.error('Route error:', error)
	}, [error])

	return (
		<main className="flex h-dvh w-full items-center justify-center px-6 py-16">
			<div className="flex w-full max-w-md flex-col items-center gap-4 text-center">
				<p className="text-muted text-xs font-medium tracking-wide uppercase">
					Something went wrong
				</p>
				<h1 className="text-xl font-semibold">This page could not be loaded</h1>
				<p className="text-muted text-sm">
					A temporary problem prevented this page from loading. Please try again
					in a moment.
				</p>
				{error.digest ? (
					<p className="text-muted/70 text-xs">Reference: {error.digest}</p>
				) : null}
				<Button variant="secondary" onPress={reset}>
					Try again
				</Button>
			</div>
		</main>
	)
}
