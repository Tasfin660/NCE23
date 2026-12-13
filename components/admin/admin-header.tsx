"use client";

import { Button } from "@heroui/react";
import { LayoutList, LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminHeader() {
	const pathname = usePathname();

	return (
		<header className="flex items-center justify-between gap-4 border-border border-b bg-surface px-4 py-3 sm:px-6">
			<div className="flex min-w-0 items-center gap-4">
				<Link className="shrink-0 font-semibold text-sm" href="/admin">
					NCE Admin
				</Link>
				<Link
					aria-current={pathname === "/admin" ? "page" : undefined}
					className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm transition-colors ${
						pathname === "/admin"
							? "bg-default font-medium text-foreground"
							: "text-muted hover:bg-surface-secondary hover:text-foreground"
					}`}
					href="/admin"
				>
					<LayoutList aria-hidden size={14} />
					Courses
				</Link>
				<Link
					className="text-muted text-sm transition-colors hover:text-foreground"
					href="/"
				>
					View site
				</Link>
			</div>
			<Button
				size="sm"
				variant="ghost"
				onPress={() => void signOut({ callbackUrl: "/admin/login" })}
			>
				<LogOut aria-hidden size={14} />
				Sign out
			</Button>
		</header>
	);
}
