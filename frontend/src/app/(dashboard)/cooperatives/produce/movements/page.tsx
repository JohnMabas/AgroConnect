"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeProduceApi,
  type InventoryMovementData,
  type ProducePagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

const MOVEMENT_LABEL: Record<string, string> = {
  intake: "Intake (opening stock)",
  adjustment_add: "Stock Added",
  adjustment_remove: "Stock Removed",
  mark_damaged: "Marked Damaged",
  mark_rejected: "Marked Rejected",
  reserve: "Reserved",
  release_reserve: "Reservation Released",
  sell: "Sold",
  return: "Returned",
};

export default function MovementsPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [movements, setMovements] = useState<InventoryMovementData[]>([]);
  const [pagination, setPagination] = useState<ProducePagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const data = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(data?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setLoading(true);
    cooperativeProduceApi.listMovements(coopId, { page: currentPage, limit: 20 }, token)
      .then((res) => {
        setMovements(res.data.movements);
        setPagination(res.data.pagination);
      })
      .catch((err: { message?: string }) => setError(err.message ?? "Failed to load movements."))
      .finally(() => setLoading(false));
  }, [token, coopId, currentPage]);

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-deep-navy">Inventory Movements</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Append-only ledger of every quantity change. Entries are never edited or deleted.</p>
        </div>
        <Link href="/cooperatives/produce/inventory">
          <Button variant="outline" size="sm">← Inventory</Button>
        </Link>
      </div>

      {error && !loading && <div className="mb-4 rounded-xl bg-red-50 px-5 py-4 text-sm text-red-700">{error}</div>}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-12 rounded-xl bg-soft-bg animate-pulse" />)}
        </div>
      )}

      {!loading && !error && movements.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
          <p className="text-sm text-deep-navy/50">No inventory movements recorded yet.</p>
        </div>
      )}

      {!loading && !error && movements.length > 0 && (
        <>
          <div className="overflow-hidden rounded-xl border border-deep-navy/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Change</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-deep-navy/5 bg-white">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-soft-bg/50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-deep-navy/70">
                      {new Date(m.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium text-deep-navy">
                      {MOVEMENT_LABEL[m.movement_type] ?? m.movement_type}
                    </td>
                    <td className={`px-4 py-3 font-semibold ${Number(m.quantity_change) >= 0 ? "text-agro-green" : "text-red-600"}`}>
                      {Number(m.quantity_change) >= 0 ? "+" : ""}{m.quantity_change}
                    </td>
                    <td className="px-4 py-3 text-deep-navy/60">
                      {m.previous_available} → {m.new_available}
                    </td>
                    <td className="px-4 py-3 text-deep-navy/60">{m.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.total_pages > 1 && (
            <div className="mt-6 flex items-center justify-between text-sm text-deep-navy/60">
              <span>Page {pagination.page} of {pagination.total_pages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => setCurrentPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={pagination.page >= pagination.total_pages} onClick={() => setCurrentPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
