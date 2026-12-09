"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeProduceApi,
  type ProduceIntakeData,
  type InventoryStatsData,
  type ProducePagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  awaiting_confirmation: "Awaiting Farmer Confirmation",
  awaiting_verification: "Awaiting Verification",
  verified: "Verified",
  rejected: "Rejected",
  disputed: "Disputed",
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  awaiting_confirmation: "bg-amber-100 text-amber-700",
  awaiting_verification: "bg-blue-100 text-blue-700",
  verified: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-600",
  disputed: "bg-orange-100 text-orange-700",
};

export default function ProduceIntakePage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [intakes, setIntakes] = useState<ProduceIntakeData[]>([]);
  const [stats, setStats] = useState<InventoryStatsData | null>(null);
  const [pagination, setPagination] = useState<ProducePagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Actions
  const [busyIntake, setBusyIntake] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const data = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(data?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load your cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setLoading(true);
    setError("");
    Promise.all([
      cooperativeProduceApi.listIntakes(
        coopId,
        { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined },
        token,
      ),
      cooperativeProduceApi.inventoryStats(coopId, token),
    ]).then(([intakeRes, statsRes]) => {
      setIntakes(intakeRes.data.intakes);
      setPagination(intakeRes.data.pagination);
      setStats(statsRes.data.stats);
    }).catch((err: { message?: string; status?: number }) => {
      if (err.status === 403 || err.status === 404) setError("Your cooperative must be approved to manage produce.");
      else setError(err.message ?? "Failed to load produce intakes.");
    }).finally(() => setLoading(false));
  }, [token, coopId, currentPage, debouncedSearch, statusFilter]);

  async function verifyIntake(intake: ProduceIntakeData) {
    if (!token || !coopId) return;
    setBusyIntake(intake.id);
    setActionError("");
    try {
      await cooperativeProduceApi.verifyIntake(coopId, intake.id, token);
      // Reload
      const [intakeRes, statsRes] = await Promise.all([
        cooperativeProduceApi.listIntakes(coopId, { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined }, token),
        cooperativeProduceApi.inventoryStats(coopId, token),
      ]);
      setIntakes(intakeRes.data.intakes);
      setPagination(intakeRes.data.pagination);
      setStats(statsRes.data.stats);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setActionError(e.message ?? "Verification failed.");
    } finally {
      setBusyIntake(null);
    }
  }

  async function confirmIntake(intake: ProduceIntakeData, method: string) {
    if (!token || !coopId) return;
    setBusyIntake(intake.id);
    setActionError("");
    try {
      await cooperativeProduceApi.confirmIntake(coopId, intake.id, { confirmation_method: method }, token);
      const intakeRes = await cooperativeProduceApi.listIntakes(coopId, { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined }, token);
      setIntakes(intakeRes.data.intakes);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setActionError(e.message ?? "Confirmation failed.");
    } finally {
      setBusyIntake(null);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-deep-navy">Produce Intake</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Record and verify produce received from your farmer members.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/cooperatives/produce/inventory"><Button variant="outline" size="sm">Inventory</Button></Link>
          <Link href="/cooperatives/produce/movements"><Button variant="outline" size="sm">Movements</Button></Link>
          <Link href="/cooperatives/produce/intakes/new">
            <Button variant="primary" size="sm">+ Record Intake</Button>
          </Link>
        </div>
      </div>

      {/* Stats row — real backend data only */}
      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatBox label="Total Received" value={stats.total_received} unit="" />
          <StatBox label="Available" value={stats.total_available} unit="" />
          <StatBox label="Reserved" value={stats.total_reserved} unit="" />
          <StatBox label="Sold" value={stats.total_sold} unit="" />
          <StatBox label="Damaged/Rejected" value={stats.total_damaged + stats.total_rejected} unit="" />
          <StatBox label="Farmers Supplying" value={stats.farmers_supplying} unit="" />
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="flex-1 rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          placeholder="Search by produce or reference…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
        />
        <select
          className="rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
        >
          <option value="">All statuses</option>
          <option value="awaiting_confirmation">Awaiting Confirmation</option>
          <option value="awaiting_verification">Awaiting Verification</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {actionError && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>}
      {error && !loading && <div className="rounded-xl bg-red-50 px-5 py-4 text-sm text-red-700">{error}</div>}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-soft-bg animate-pulse" />)}
        </div>
      )}

      {!loading && !error && (
        <>
          {intakes.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
              <p className="text-sm text-deep-navy/50">No produce intakes recorded yet.</p>
              <Link href="/cooperatives/produce/intakes/new" className="mt-2 inline-block text-sm text-agro-green hover:underline">
                Record your first intake
              </Link>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-hidden rounded-xl border border-deep-navy/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Farmer</th>
                      <th className="px-4 py-3">Produce</th>
                      <th className="px-4 py-3">Quantity</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-navy/5 bg-white">
                    {intakes.map((i) => (
                      <tr key={i.id} className="hover:bg-soft-bg/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-deep-navy/70">{i.intake_reference}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-deep-navy">{i.farmer?.full_name ?? "—"}</div>
                          <div className="text-xs text-deep-navy/50">{i.farmer?.farmer_id}</div>
                        </td>
                        <td className="px-4 py-3 text-deep-navy/70">{i.produce_name}{i.grade ? ` (${i.grade})` : ""}</td>
                        <td className="px-4 py-3 text-deep-navy/70">
                          {i.received_quantity} {i.unit}
                          {i.quantity_discrepancy !== null && i.quantity_discrepancy !== undefined && Number(i.quantity_discrepancy) !== 0 && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-700" title="Discrepancy flagged">
                              ⚠ {Number(i.quantity_discrepancy) > 0 ? "+" : ""}{i.quantity_discrepancy}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[i.status] ?? "bg-gray-100"}`}>
                            {STATUS_LABEL[i.status] ?? i.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <IntakeActions
                            intake={i}
                            busy={busyIntake === i.id}
                            onConfirm={confirmIntake}
                            onVerify={verifyIntake}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {intakes.map((i) => (
                  <div key={i.id} className="rounded-xl border border-deep-navy/10 bg-white p-4">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-deep-navy">{i.produce_name}</p>
                        <p className="text-xs text-deep-navy/50">{i.farmer?.full_name} · {i.intake_reference}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[i.status] ?? "bg-gray-100"}`}>
                        {STATUS_LABEL[i.status] ?? i.status}
                      </span>
                    </div>
                    <p className="text-sm text-deep-navy/70 mb-3">{i.received_quantity} {i.unit}</p>
                    <IntakeActions intake={i} busy={busyIntake === i.id} onConfirm={confirmIntake} onVerify={verifyIntake} />
                  </div>
                ))}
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
        </>
      )}
    </div>
  );
}

function StatBox({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="rounded-xl border border-deep-navy/10 bg-white px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-deep-navy/50">{label}</p>
      <p className="mt-1 font-heading text-lg font-bold text-deep-navy">{Number(value).toLocaleString()} {unit}</p>
    </div>
  );
}

function IntakeActions({
  intake,
  busy,
  onConfirm,
  onVerify,
}: {
  intake: ProduceIntakeData;
  busy: boolean;
  onConfirm: (i: ProduceIntakeData, m: string) => void;
  onVerify: (i: ProduceIntakeData) => void;
}) {
  if (intake.status === "awaiting_confirmation" && intake.farmer_confirmation_status === "pending") {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onConfirm(intake, "verbal")}
          disabled={busy}
          className="text-xs font-medium text-agro-green hover:underline disabled:opacity-50"
        >
          Record Verbal Confirm
        </button>
        <button
          onClick={() => onConfirm(intake, "signature")}
          disabled={busy}
          className="text-xs font-medium text-agro-green hover:underline disabled:opacity-50"
        >
          Record Signature
        </button>
      </div>
    );
  }
  if (intake.status === "awaiting_verification") {
    return (
      <button
        onClick={() => onVerify(intake)}
        disabled={busy}
        className="rounded-full bg-agro-green px-3 py-1 text-xs font-semibold text-white hover:bg-deep-navy disabled:opacity-50"
      >
        {busy ? "Verifying…" : "Verify & Create Batch"}
      </button>
    );
  }
  return <span className="text-xs text-deep-navy/40">—</span>;
}
