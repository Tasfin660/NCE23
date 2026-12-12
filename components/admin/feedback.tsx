"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { toast } from "@heroui/react";

import type { FieldErrors, Result } from "@/lib/validation";

type ToastKind = "success" | "error";

const FeedbackContext = createContext<{
	notify: (kind: ToastKind, title: string) => void;
}>({ notify: () => {} });

export function AdminFeedbackProvider({ children }: { children: ReactNode }) {
	const notify = useCallback((kind: ToastKind, title: string) => {
		if (kind === "success") {
			toast.success(title);
			return;
		}
		toast.danger(title, { description: "Please review the highlighted fields." });
	}, []);

	const value = useMemo(() => ({ notify }), [notify]);
	return <FeedbackContext.Provider value={value}>{children}</FeedbackContext.Provider>;
}

export function useAdminFeedback() {
	return useContext(FeedbackContext);
}

/**
 * Runs a Server Action and normalises the outcome for the UI: success toasts
 * and field errors are handled here so each form stays small.
 */
export function useAction() {
	const { notify } = useAdminFeedback();
	const [pending, setPending] = useState(false);
	const [errors, setErrors] = useState<FieldErrors>({});

	const run = useCallback(
		async <T,>(
			action: (form: FormData) => Promise<Result<T>>,
			form: FormData,
			options?: { successMessage?: string },
		): Promise<boolean> => {
			setPending(true);
			setErrors({});
			try {
				const result = await action(form);
				if (result.ok) {
					if (options?.successMessage) notify("success", options.successMessage);
					return true;
				}
				setErrors(result.errors);
				notify("error", "That didn't work");
				return false;
			} catch {
				notify("error", "Something went wrong. Please try again.");
				return false;
			} finally {
				setPending(false);
			}
		},
		[notify],
	);

	return { run, pending, errors, clearErrors: () => setErrors({}) };
}
