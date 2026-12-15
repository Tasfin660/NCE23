'use client'

import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}

/**
 * `true` only after hydration. `useSyncExternalStore` gives a stable server
 * snapshot without calling setState inside an effect, so it does not cause an
 * extra render pass or a hydration mismatch.
 */
export function useHydrated() {
	return useSyncExternalStore(
		emptySubscribe,
		() => true,
		() => false
	)
}
