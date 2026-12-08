"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeFarmerApi,
  type CooperativeFarmerData,
  type CooperativeFarmerStats,
} from "@/lib/api";

// ─── Status helpers ───────────────────────────────────────────────────────────

type FarmerStatus = CooperativeFarmerData["status"];

const STATUS_LABEL: Record<FarmerStatus, string> = {
  pending_consent: "Pending Consent",
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
  withdrawn: "Withdrawn",
};

const STATUS_STYLE: Record<FarmerStatus, string> = {
  pending_consent: "bg-amber-100 text-amber-700",
  active: "bg-green-100 text-green-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
  withdrawn: "bg-gray-100 text-gray-400",
};

const CONSENT_STYLE: Record<string, string> = {
  yes: "bg-green-100 text-green-700",
  no: "bg-amber-100 text-amber-700",
  withdrawn: "bg-gray-100 text-gray-500",
};

function consentStatus(farmer: CooperativeFarmerData): {
  label: string;
  style: string;
} {
  if (!farmer.latest_consent)
    return { label: "Not recorded", style: CONSENT_STYLE["no"] };
  if (farmer.latest_consent.consent_withdrawn)
    return { label: "Withdrawn", style: CONSENT_STYLE["withdrawn"] };
  if (farmer.latest_consent.consent_given)
    return { label: "Recorded", style: CONSENT_STYLE["yes"] };
  return { label: "Not recorded", style: CONSENT_STYLE["no"] };
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function CooperativeFarmersPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [farmers, setFarmers] = useState<CooperativeFarmerData[]>([]);
  const [stats, setStats] = useState<CooperativeFarmerStats | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Filter state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [stateFilter, setStateFilter] = useState("");

  // Debounced search
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!token) return;
    async function fetchFarmers() {
      setLoading(true);
      setError("");
      try {
        const res = await cooperativeFarmerApi.list(token!, {
          page: currentPage,
          limit: 20,
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          state_or_region: stateFilter || undefined,
        });
        setFarmers(res.data.farmers);
        setStats(res.data.stats);
        setPagination(res.data.pagination);
      } catch (err) {
        const e = err as { message?: string; status?: number };
        if (e.status === 403 || e.status === 404) {
          setError(
            "Your cooperative must be approved before you can manage farmers.",
          );
        } else {
          setError(e.message ?? "Failed to load farmers.");
        }
      } finally {
        setLoading(false);
      }
    }
    void fetchFarmers();
  }, [token, currentPage, debouncedSearch, statusFilter, stateFilter]);

  function load(page: number) {
    setCurrentPage(page);
  }

  if (authLoading) return <PageSkeleton />;
  if (authError) return <ErrorCard message={authError} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
            Farmer Members
          </h1>
          <p className="mt-1 text-sm text-deep-navy/60">
            Cooperative-managed farmer profiles
          </p>
        </div>
        <Link
          href="/cooperatives/farmers/register"
          className="rounded-full bg-agro-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-deep-navy"
        >
          + Register farmer
        </Link>
      </div>

      {/* Stats */}
      {stats && <StatsRow stats={stats} />}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search by name, ID, village, phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-48 rounded-xl border border-deep-navy/20 px-4 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Filter by state…"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none"
        />
        {(search || statusFilter || stateFilter) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatusFilter("");
              setStateFilter("");
            }}
            className="rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy/60 hover:bg-deep-navy/5"
          >
            Clear
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <TableSkeleton />
      ) : farmers.length === 0 ? (
        <EmptyState hasFilters={!!(search || statusFilter || stateFilter)} />
      ) : (
        <FarmersTable farmers={farmers} />
      )}

      {/* Pagination */}
      {!loading && pagination.pages > 1 && (
        <div className="flex items-center justify-between gap-4 text-sm">
          <p className="text-deep-navy/60">
            {pagination.total} farmer{pagination.total !== 1 ? "s" : ""} total
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => void load(pagination.page - 1)}
              className="rounded-lg border border-deep-navy/20 px-3 py-1.5 text-deep-navy disabled:opacity-40"
            >
              Prev
            </button>
            <span className="rounded-lg bg-deep-navy/5 px-3 py-1.5 text-deep-navy">
              {pagination.page} / {pagination.pages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages}
              onClick={() => void load(pagination.page + 1)}
              className="rounded-lg border border-deep-navy/20 px-3 py-1.5 text-deep-navy disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Stats row ────────────────────────────────────────────────────────────────

function StatsRow({ stats }: { stats: CooperativeFarmerStats }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <StatCard label="Total" value={stats.total} color="text-deep-navy" />
      <StatCard label="Active" value={stats.active} color="text-green-600" />
      <StatCard
        label="Pending consent"
        value={stats.pending_consent}
        color="text-amber-600"
      />
      <StatCard label="Inactive" value={stats.inactive} color="text-gray-500" />
      <StatCard label="Suspended" value={stats.suspended} color="text-red-600" />
      <StatCard
        label="Withdrawn"
        value={stats.withdrawn}
        color="text-gray-400"
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white p-4 shadow-sm text-center">
      <p className={`font-heading text-2xl font-extrabold ${color}`}>{value}</p>
      <p className="mt-0.5 text-xs text-deep-navy/60">{label}</p>
    </div>
  );
}

// ─── Farmers table ────────────────────────────────────────────────────────────

function FarmersTable({ farmers }: { farmers: CooperativeFarmerData[] }) {
  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white shadow-sm overflow-hidden">
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-deep-navy/10 text-left">
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Farmer
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                ID
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Location
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Main produce
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Consent
              </th>
              <th className="px-4 py-3 font-semibold text-deep-navy/50 text-xs uppercase tracking-wider">
                Registered
              </th>
              <th className="px-4 py-3" aria-label="Actions" />
            </tr>
          </thead>
          <tbody className="divide-y divide-deep-navy/5">
            {farmers.map((f) => {
              const cs = consentStatus(f);
              return (
                <tr key={f.id} className="hover:bg-deep-navy/[0.02]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-deep-navy">{f.full_name}</p>
                    {f.phone_number && (
                      <p className="text-xs text-deep-navy/50">{f.phone_number}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-deep-navy/70">
                    {f.farmer_id}
                  </td>
                  <td className="px-4 py-3 text-deep-navy/70">
                    {[f.village, f.local_government_area, f.state_or_region]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3 text-deep-navy/70">
                    {f.primary_produce.length > 0
                      ? f.primary_produce.slice(0, 2).join(", ") +
                        (f.primary_produce.length > 2 ? "…" : "")
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[f.status]}`}
                    >
                      {STATUS_LABEL[f.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cs.style}`}
                    >
                      {cs.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-deep-navy/50">
                    {new Date(f.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/cooperatives/farmers/${f.id}`}
                      className="rounded-lg border border-deep-navy/20 px-3 py-1 text-xs font-semibold text-deep-navy hover:bg-deep-navy/5"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden divide-y divide-deep-navy/10">
        {farmers.map((f) => {
          const cs = consentStatus(f);
          return (
            <div key={f.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-deep-navy truncate">
                    {f.full_name}
                  </p>
                  <p className="text-xs font-mono text-deep-navy/50">
                    {f.farmer_id}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[f.status]}`}
                >
                  {STATUS_LABEL[f.status]}
                </span>
              </div>
              <p className="mt-1 text-sm text-deep-navy/60">
                {[f.village, f.local_government_area, f.state_or_region]
                  .filter(Boolean)
                  .join(", ") || "No location"}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cs.style}`}
                >
                  Consent: {cs.label}
                </span>
                <Link
                  href={`/cooperatives/farmers/${f.id}`}
                  className="text-xs font-semibold text-agro-green hover:underline"
                >
                  View profile →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white p-10 text-center shadow-sm">
      <p className="font-heading text-lg font-bold text-deep-navy">
        {hasFilters ? "No farmers match your search" : "No farmers registered yet"}
      </p>
      <p className="mt-2 text-sm text-deep-navy/60">
        {hasFilters
          ? "Try adjusting your filters or search term."
          : "Register the first farmer for this cooperative."}
      </p>
      {!hasFilters && (
        <Link
          href="/cooperatives/farmers/register"
          className="mt-4 inline-block rounded-full bg-agro-green px-5 py-2 text-sm font-semibold text-white hover:bg-deep-navy"
        >
          Register first farmer
        </Link>
      )}
    </div>
  );
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-xl bg-deep-navy/10" />
      <div className="grid grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-white shadow-sm" />
        ))}
      </div>
      <div className="h-10 rounded-xl bg-deep-navy/5" />
      <div className="rounded-2xl bg-white shadow-sm">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="border-b border-deep-navy/5 px-4 py-3">
            <div className="h-5 w-48 rounded bg-deep-navy/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white shadow-sm animate-pulse">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="border-b border-deep-navy/5 px-4 py-4">
          <div className="flex gap-4">
            <div className="h-5 w-40 rounded bg-deep-navy/10" />
            <div className="h-5 w-24 rounded bg-deep-navy/10" />
            <div className="h-5 w-32 rounded bg-deep-navy/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-red-700">{message}</p>
      <a
        href="/login"
        className="mt-4 block text-sm font-semibold text-agro-green hover:underline"
      >
        Return to login
      </a>
    </div>
  );
}
