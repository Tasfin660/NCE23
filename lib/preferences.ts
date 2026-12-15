import { cookies } from 'next/headers'

/**
 * Grid/list preference for the public course explorer.
 *
 * Stored in a cookie (not localStorage) so the server can render the correct
 * toolbar state on the first paint. The value is read by the server and handed
 * to the client component as a prop, which keeps SSR and hydration in sync and
 * avoids any flash.
 */
export type ViewMode = 'grid' | 'list'

// Server-only module (imports `next/headers`); the client explorer cannot import
// from here. It keeps its own copy of the cookie name below.
export const VIEW_COOKIE = 'nce_resource_view'

export async function getViewPreference(): Promise<ViewMode> {
	const store = await cookies()
	return store.get(VIEW_COOKIE)?.value === 'list' ? 'list' : 'grid'
}
