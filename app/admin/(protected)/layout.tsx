import { redirect } from 'next/navigation'

import { AdminFeedbackProvider } from '@/components/admin/feedback'
import { isAdmin } from '@/lib/auth-guard.server'

/**
 * Guards every admin page below /admin except /admin/login. The check runs on
 * the server for each request; the redirect is a convenience, not the boundary.
 * Server Actions enforce the same rule independently.
 *
 * The admin area renders inside the same contained workspace shell as the
 * public site so it never stretches edge-to-edge or scrolls at the page level.
 */
export default async function ProtectedAdminLayout({
	children
}: {
	children: React.ReactNode
}) {
	const admin = await isAdmin()
	if (!admin) {
		redirect('/admin/login')
	}

	return (
		<AdminFeedbackProvider>
			<div className="w-full md:p-6 lg:p-12">
				<div className="bg-surface md:border-border mx-auto flex h-dvh w-full max-w-7xl flex-col overflow-hidden md:h-[calc(100dvh-3rem)] md:rounded-3xl md:border-2 lg:h-[calc(100dvh-8rem)]">
					{children}
				</div>
			</div>
		</AdminFeedbackProvider>
	)
}
