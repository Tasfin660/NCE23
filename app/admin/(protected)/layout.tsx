import { redirect } from "next/navigation";

import { AdminFeedbackProvider } from "@/components/admin/feedback";
import { isAdmin } from "@/lib/auth-guard.server";

/**
 * Guards every admin page below /admin except /admin/login. The check runs on
 * the server for each request; the redirect is a convenience, not the boundary.
 * Server Actions enforce the same rule independently.
 */
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
	if (!(await isAdmin())) {
		redirect("/admin/login");
	}

	return <AdminFeedbackProvider>{children}</AdminFeedbackProvider>;
}
