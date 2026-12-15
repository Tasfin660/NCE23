'use client'

import { useSyncExternalStore } from 'react'

import { useHydrated } from '@/lib/use-hydrated'

function subscribeDisplayMode(callback: () => void) {
	const query = window.matchMedia('(display-mode: standalone)')
	query.addEventListener('change', callback)
	return () => query.removeEventListener('change', callback)
}

/**
 * Lightweight install affordance following the Next.js PWA guide: iOS (and
 * iPadOS) cannot surface the automatic install prompt, so those users get a
 * short "Add to Home Screen" hint. The hint is hidden once the app is already
 * running standalone. Rendering is fixed-position so it never affects the
 * shell's layout or introduces page-level scrolling.
 */
export function InstallPrompt() {
	const hydrated = useHydrated()
	// Read from the media query, not from state set in an effect.
	const isStandalone = useSyncExternalStore(
		subscribeDisplayMode,
		() => window.matchMedia('(display-mode: standalone)').matches,
		() => false
	)

	if (!hydrated || isStandalone) return null
	if (!/iPad|iPhone|iPod/.test(navigator.userAgent)) return null

	return (
		<div
			className="bg-surface text-muted border-border fixed inset-x-0 bottom-4 z-40 mx-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border px-4 py-3 text-sm shadow-none"
			role="note">
			Install NCE23: tap the share button, then choose{' '}
			<span className="text-foreground font-medium">Add to Home Screen</span>.
		</div>
	)
}
