import { Skeleton } from "@heroui/react";

/**
 * Admin loading skeleton for the course list. Sits inside the admin shell, so
 * it renders only the scrollable content area.
 */
export default function AdminLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-32 rounded-full" />
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
      <div className="mt-6 flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="border-border bg-surface flex items-center gap-3 rounded-2xl border px-3 py-3"
          >
            <Skeleton className="h-4 w-4 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-20 rounded-full" />
              <Skeleton className="h-3 w-40 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
