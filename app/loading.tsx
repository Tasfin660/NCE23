import { Spinner } from "@heroui/react";

/**
 * Root loading UI. Shown while a route segment streams in. Minimal and calm to
 * match the design language (no shadows, neutral surfaces).
 */
export default function Loading() {
	return (
		<div className="flex h-dvh w-full items-center justify-center">
			<Spinner aria-label="Loading" />
		</div>
	);
}
