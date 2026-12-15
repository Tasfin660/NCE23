'use client'

import { useEffect } from 'react'

/**
 * Catches errors thrown in the root layout itself. Because it replaces the root
 * layout, it must render its own <html>/<body>. Kept dependency-free (no HeroUI
 * providers) so it can render even when the rest of the app has failed.
 */
export default function GlobalError({
	error,
	reset
}: {
	error: Error & { digest?: string }
	reset: () => void
}) {
	useEffect(() => {
		console.error('Global error:', error)
	}, [error])

	return (
		<html lang="en">
			<body style={{ margin: 0, fontFamily: 'system-ui, sans-serif' }}>
				<main
					style={{
						display: 'flex',
						minHeight: '100dvh',
						alignItems: 'center',
						justifyContent: 'center',
						padding: '4rem 1.5rem',
						textAlign: 'center',
						background: '#f7f7f7',
						color: '#18181b'
					}}>
					<div style={{ maxWidth: 420 }}>
						<h1 style={{ fontSize: '1.25rem', fontWeight: 600, margin: 0 }}>
							Something went wrong
						</h1>
						<p
							style={{
								color: '#52525b',
								fontSize: '0.875rem',
								marginTop: '0.75rem'
							}}>
							The application failed to load. Please refresh the page.
						</p>
						{error.digest ? (
							<p
								style={{
									color: '#71717a',
									fontSize: '0.75rem',
									marginTop: '0.5rem'
								}}>
								Reference: {error.digest}
							</p>
						) : null}
						<button
							style={{
								marginTop: '1.5rem',
								padding: '0.5rem 1rem',
								borderRadius: 8,
								border: '1px solid #e4e4e7',
								background: '#fff',
								cursor: 'pointer',
								fontSize: '0.875rem'
							}}
							type="button"
							onClick={reset}>
							Try again
						</button>
					</div>
				</main>
			</body>
		</html>
	)
}
