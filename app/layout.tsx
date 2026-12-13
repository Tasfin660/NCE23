import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";

const dmSans = DM_Sans({
	variable: "--font-dm-sans",
	subsets: ["latin"],
	display: "swap",
});

export const metadata: Metadata = {
	title: "NCE Resource Hub",
	description:
		"Course materials for the Department of Nanomaterials and Ceramic Engineering, BUET.",
};

// Applied before first paint so the sidebar never flashes its expanded state.
// This must run in the <head> and only reads localStorage; failures are ignored.
const sidebarPreferenceScript = `
try {
  if (localStorage.getItem("nce:sidebar-collapsed") === "1") {
    document.documentElement.dataset.sidebar = "collapsed";
  }
} catch (e) {}
`;

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html
			className={dmSans.variable}
			data-sidebar="expanded"
			lang="en"
			suppressHydrationWarning
		>
			<head>
				<script
					// Inline so it executes before the first paint.
					dangerouslySetInnerHTML={{ __html: sidebarPreferenceScript }}
				/>
			</head>
			<body className="flex h-dvh items-center justify-center overflow-hidden bg-background font-sans text-foreground antialiased">
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
