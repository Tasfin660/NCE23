// Allows running server modules outside Next.js during tests.
const Module = require('node:module')
const originalLoad = Module._load

Module._load = function (request, parent, isMain) {
	if (request === 'server-only' || request === 'client-only') {
		return {}
	}

	// `next/cache` needs a live request context; outside Next there is nothing
	// to revalidate, so the calls are recorded and discarded. `unstable_cache`
	// is a pass-through so queries run directly against the database.
	if (request === 'next/cache') {
		const calls = []
		globalThis.__revalidateCalls = calls
		return {
			revalidatePath: (path, type) => calls.push({ path, type }),
			revalidateTag: (tag, profile) => calls.push({ tag, profile }),
			updateTag: (tag) => calls.push({ tag, update: true }),
			unstable_cache: (fn) => fn
		}
	}

	return originalLoad.call(this, request, parent, isMain)
}
