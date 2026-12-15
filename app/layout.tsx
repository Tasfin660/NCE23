import type { Metadata } from 'next'
import { Inter } from 'next/font/google'

import './globals.css'
import { Providers } from './providers'

const inter = Inter({
	variable: '--font-inter',
	subsets: ['latin'],
	display: 'swap'
})

// Deployment-aware origin so preview deployments emit their own canonical and
// manifest URLs. Prefer the explicit public origin when configured, then the
// platform-provided deployment URL, and only fall back to production last.
const siteUrl = new URL(
	process.env.NEXTAUTH_URL ??
		(process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: 'https://nce23.vercel.app')
)

export const metadata: Metadata = {
	applicationName: 'NCE23',
	metadataBase: siteUrl,
	authors: [{ name: 'NCE23', url: siteUrl }],
	creator: 'NCE23',
	title: 'NCE Resource Hub',
	description:
		'Course materials for the Department of Nanomaterials and Ceramic Engineering, BUET.',
	robots: 'index, follow',
	appleWebApp: {
		capable: true,
		title: 'NCE23',
		statusBarStyle: 'black-translucent'
	},
	icons: {
		apple: '/app-icons/apple-touch-icon.png'
	},
	manifest: '/manifest.webmanifest'
}

// Applied before first paint so the sidebar never flashes its expanded state.
// This must run in the <head> and only reads localStorage; failures are ignored.
const sidebarPreferenceScript = `
try {
  if (localStorage.getItem("nce:sidebar-collapsed") === "1") {
    document.documentElement.dataset.sidebar = "collapsed";
  }
} catch (e) {}
`

export default function RootLayout({
	children
}: {
	children: React.ReactNode
}) {
	return (
		<html
			className={inter.variable}
			data-sidebar="expanded"
			lang="en"
			suppressHydrationWarning>
			<head>
				<script
					// Inline so it executes before the first paint.
					dangerouslySetInnerHTML={{ __html: sidebarPreferenceScript }}
				/>
			</head>
			<body className="bg-background text-foreground flex h-dvh items-center justify-center overflow-hidden font-sans antialiased">
				<Providers>{children}</Providers>
			</body>
		</html>
	)
}
