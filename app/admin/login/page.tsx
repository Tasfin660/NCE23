import { redirect } from "next/navigation";
import { Suspense } from "react";

import { isAdmin } from "@/lib/auth-guard.server";

import { LoginForm } from "./login-form";

export const metadata = {
	title: "Admin sign in · NCE Resource Hub",
};

export default async function LoginPage() {
	if (await isAdmin()) {
		redirect("/admin");
	}

	return (
		<main className="flex h-dvh w-full items-center justify-center overflow-y-auto bg-background px-4 py-12 md:h-auto md:min-h-0 md:flex-1">
			<div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
				<div className="mb-6 flex flex-col gap-1">
					<h1 className="text-lg font-semibold text-foreground">
						Administrator sign in
					</h1>
					<p className="text-sm text-muted">NCE Resource Hub</p>
				</div>
				<Suspense fallback={<div className="h-[248px]" />}>
					<LoginForm />
				</Suspense>
			</div>
		</main>
	);
}
