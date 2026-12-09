"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeProduceApi,
  type InventoryBatchData,
  type ProducePagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  depleted: "Depleted",
  closed: "Closed",
};
const STATUS_STYLE: Record<string, string> = {
  active: "bg-green-100 text-green-700",
  depleted: "bg-gray-100 text-gray-500",
  closed: "bg-gray-200 text-gray-600",
};

const ADJ_TYPES = [
  { value: "adjustment_add", label: "Add Stock (correction)" },
  { value: "adjustment_remove", label: "Remove Stock (correction)" },
  { value: "mark_damaged", label: "Mark Damaged" },
  { value: "mark_rejected", label: "Mark Rejected" },
  { value: "return", label: "Record Return" },
];

export default function InventoryPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [batches, setBatches] = useState<InventoryBatchData[]>([]);
  const [pagination, setPagination] = useState<ProducePagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Adjust dialog
  const [adjusting, setAdjusting] = useState<InventoryBatchData | null>(null);
  const [adjType, setAdjType] = useState("mark_damaged");
  const [adjQty, setAdjQty] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjustingBusy, setAdjustingBusy] = useState(false);
  const [adjustError, setAdjustError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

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
    setError("");
    cooperativeProduceApi.listBatches(
      coopId,
      { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined },
      token,
    ).then((res) => {
      setBatches(res.data.batches);
      setPagination(res.data.pagination);
    }).catch((err: { message?: string }) => {
      setError(err.message ?? "Failed to load inventory.");
    }).finally(() => setLoading(false));
  }, [token, coopId, currentPage, debouncedSearch, statusFilter]);

  async function submitAdjust() {
    if (!adjusting || !token || !coopId) return;
    const qty = parseFloat(adjQty);
    if (!qty || qty <= 0) { setAdjustError("Quantity must be positive."); return; }
    if (!adjReason.trim() || adjReason.trim().length < 5) { setAdjustError("A reason of at least 5 characters is required."); return; }

    setAdjustingBusy(true);
    setAdjustError("");
    try {
      await cooperativeProduceApi.adjustInventory(coopId, adjusting.id, {
        adjustment_type: adjType,
        quantity: qty,
        reason: adjReason.trim(),
      }, token);
      const res = await cooperativeProduceApi.listBatches(coopId, { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined }, token);
      setBatches(res.data.batches);
      setAdjusting(null);
      setAdjQty("");
      setAdjReason("");
    } catch (err: unknown) {
      const e = err as { message?: string };
      setAdjustError(e.message ?? "Adjustment failed.");
    } finally {
      setAdjustingBusy(false);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-deep-navy">Inventory</h1>
        <p className="mt-1 text-sm text-deep-navy/60">All verified produce batches. Each batch traces back to its source farmer.</p>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="flex-1 rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          placeholder="Search by produce or batch reference…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
        />
        <select
          className="rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="depleted">Depleted</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error && !loading && <div className="mb-4 rounded-xl bg-red-50 px-5 py-4 text-sm text-red-700">{error}</div>}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-soft-bg animate-pulse" />)}
        </div>
      )}

      {!loading && !error && batches.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
          <p className="text-sm text-deep-navy/50">No inventory batches yet. Verify an intake to create the first batch.</p>
        </div>
      )}

      {!loading && !error && batches.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-deep-navy/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Farmer</th>
                  <th className="px-4 py-3">Produce</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Allocated</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-deep-navy/5 bg-white">
                {batches.map((b) => {
                  const allocated = Number(b.reserved_quantity) + Number(b.sold_quantity) + Number(b.damaged_quantity) + Number(b.rejected_quantity);
                  return (
                    <tr key={b.id} className="hover:bg-soft-bg/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-deep-navy/70">{b.batch_reference}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-deep-navy">{b.farmer?.full_name ?? "—"}</div>
                        <div className="text-xs text-deep-navy/50">{b.farmer?.farmer_id}</div>
                      </td>
                      <td className="px-4 py-3 text-deep-navy/70">
                        {b.produce_name}
                        {b.grade && <span className="ml-1 text-xs text-deep-navy/40">({b.grade})</span>}
                      </td>
                      <td className="px-4 py-3 font-semibold text-agro-green">{b.available_quantity} {b.unit}</td>
                      <td className="px-4 py-3 text-deep-navy/60">
                        <span title={`Reserved ${b.reserved_quantity} · Sold ${b.sold_quantity} · Damaged ${b.damaged_quantity} · Rejected ${b.rejected_quantity}`}>
                          {allocated} {b.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[b.status]}`}>
                          {STATUS_LABEL[b.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => { setAdjusting(b); setAdjType("mark_damaged"); setAdjQty(""); setAdjReason(""); setAdjustError(""); }}
                          className="text-xs font-medium text-agro-green hover:underline"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {batches.map((b) => {
              const allocated = Number(b.reserved_quantity) + Number(b.sold_quantity) + Number(b.damaged_quantity) + Number(b.rejected_quantity);
              return (
                <div key={b.id} className="rounded-xl border border-deep-navy/10 bg-white p-4">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-deep-navy">{b.produce_name}</p>
                      <p className="text-xs text-deep-navy/50">{b.farmer?.full_name} · {b.batch_reference}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[b.status]}`}>
                      {STATUS_LABEL[b.status]}
                    </span>
                  </div>
                  <p className="text-sm"><span className="font-semibold text-agro-green">{b.available_quantity} {b.unit}</span> available of {b.total_quantity} {b.unit} total</p>
                  <p className="mt-1 text-xs text-deep-navy/50">{allocated} {b.unit} allocated (reserved/sold/damaged/rejected)</p>
                  <button
                    onClick={() => { setAdjusting(b); setAdjType("mark_damaged"); setAdjQty(""); setAdjReason(""); setAdjustError(""); }}
                    className="mt-3 text-xs font-medium text-agro-green hover:underline"
                  >
                    Adjust
                  </button>
                </div>
              );
            })}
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

      {/* Adjust dialog */}
      {adjusting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-1 font-heading text-lg font-semibold text-deep-navy">Adjust Inventory</h3>
            <p className="mb-4 text-sm text-deep-navy/60">
              {adjusting.produce_name} · {adjusting.batch_reference} · {adjusting.available_quantity} {adjusting.unit} available
            </p>
            {adjustError && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{adjustError}</div>}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-deep-navy/80">Adjustment Type</label>
                <select
                  className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value)}
                >
                  {ADJ_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-deep-navy/80">Quantity ({adjusting.unit}) *</label>
                <input
                  type="number" min="0" step="any"
                  className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-deep-navy/80">Reason *</label>
                <textarea
                  className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
                  rows={2}
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g. 5 bags spoiled from moisture exposure"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-3">
              <Button variant="outline" size="sm" onClick={() => setAdjusting(null)} disabled={adjustingBusy}>Cancel</Button>
              <Button variant="primary" size="sm" onClick={submitAdjust} loading={adjustingBusy}>Submit Adjustment</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
