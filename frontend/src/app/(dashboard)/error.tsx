"use client";

import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the failure for diagnostics without crashing the dashboard.
    console.error("Dashboard error boundary:", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm"
    >
      <h2 className="font-heading text-lg font-bold text-deep-navy">
        Something went wrong
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-deep-navy/60">
        We could not load this part of your dashboard. Please try again.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-5 inline-flex items-center justify-center rounded-full bg-agro-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agro-green/40 focus-visible:ring-offset-2"
      >
        Try again
      </button>
    </div>
  );
}
