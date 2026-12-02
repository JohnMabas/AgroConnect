export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-8"
    >
      <span className="sr-only">Loading dashboard…</span>

      <div className="motion-safe:animate-pulse space-y-8">
        <div className="space-y-3">
          <div className="h-3 w-28 rounded-full bg-deep-navy/10" />
          <div className="h-8 w-64 rounded-xl bg-deep-navy/10" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-deep-navy/5" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <div
              key={card}
              className="h-24 rounded-2xl border border-deep-navy/8 bg-white shadow-sm"
            />
          ))}
        </div>

        <div className="space-y-3">
          <div className="h-3 w-40 rounded-full bg-deep-navy/10" />
          <div className="rounded-2xl border border-deep-navy/8 bg-white p-5 shadow-sm">
            <div className="space-y-4">
              {[0, 1, 2].map((row) => (
                <div key={row} className="h-12 rounded-lg bg-deep-navy/5" />
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <div
              key={card}
              className="h-28 rounded-2xl border border-deep-navy/8 bg-white shadow-sm"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
