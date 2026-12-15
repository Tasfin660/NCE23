import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { isAdmin } from '@/lib/auth-guard.server'

import { Metadata } from 'next'
import { LoginForm } from './login-form'

export const metadata: Metadata = {
	title: 'Admin sign in · NCE Resource Hub'
}

export default async function LoginPage() {
	if (await isAdmin()) {
		redirect('/admin')
	}

	return (
		<main className="bg-background flex h-dvh w-full items-center justify-center overflow-y-auto px-4 py-12 md:h-auto md:min-h-0 md:flex-1">
			<div className="bg-surface w-full max-w-sm rounded-3xl p-8">
				<div className="mb-6 flex flex-col gap-1">
					<h1 className="text-foreground font-semibold">
						Administrator sign in
					</h1>
					<p className="text-muted text-sm font-medium">NCE Resource Hub</p>
				</div>
				<Suspense fallback={<div className="h-62" />}>
					<LoginForm />
				</Suspense>
			</div>
		</main>
	)
}
