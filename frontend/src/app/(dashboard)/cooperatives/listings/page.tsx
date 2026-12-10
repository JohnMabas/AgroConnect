"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeListingsApi,
  type CoopListingItem,
  type CoopListingPagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  paused: "Paused",
  sold_out: "Sold Out",
  closed: "Archived",
  expired: "Expired",
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  published: "bg-green-100 text-green-700",
  paused: "bg-amber-100 text-amber-700",
  sold_out: "bg-blue-100 text-blue-700",
  closed: "bg-gray-200 text-gray-500",
  expired: "bg-red-100 text-red-500",
};

export default function CooperativeListingsPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [listings, setListings] = useState<CoopListingItem[]>([]);
  const [pagination, setPagination] = useState<CoopListingPagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const d = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(d?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setLoading(true);
    setError("");
    cooperativeListingsApi.list(coopId, {
      page: currentPage, limit: 20,
      status: statusFilter || undefined,
      search: debouncedSearch || undefined,
    }, token).then((res) => {
      setListings(res.data.listings);
      setPagination(res.data.pagination);
    }).catch((e: { message?: string }) => setError(e.message ?? "Failed to load listings."))
      .finally(() => setLoading(false));
  }, [token, coopId, currentPage, statusFilter, debouncedSearch]);

  async function handleAction(action: "publish" | "pause" | "archive", listingId: string) {
    if (!token || !coopId) return;
    setBusyId(listingId);
    setActionError("");
    try {
      if (action === "publish") await cooperativeListingsApi.publish(coopId, listingId, token);
      else if (action === "pause") await cooperativeListingsApi.pause(coopId, listingId, token);
      else await cooperativeListingsApi.archive(coopId, listingId, token);
      // Refresh
      const res = await cooperativeListingsApi.list(coopId, { page: currentPage, limit: 20, status: statusFilter || undefined, search: debouncedSearch || undefined }, token);
      setListings(res.data.listings);
      setPagination(res.data.pagination);
    } catch (e: unknown) {
      setActionError((e as { message?: string }).message ?? "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-deep-navy">Marketplace Listings</h1>
          <p className="mt-1 text-sm text-deep-navy/60">
            Cooperative listings in the unified AgroConnect marketplace.
          </p>
        </div>
        <Link href="/cooperatives/listings/new">
          <Button variant="primary" size="sm">+ Create Listing</Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="flex-1 rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          placeholder="Search listings…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
        />
        <select
          className="rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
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
          {listings.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
              <p className="text-sm text-deep-navy/50">No listings yet.</p>
              <Link href="/cooperatives/listings/new" className="mt-2 inline-block text-sm text-agro-green hover:underline">
                Create your first listing
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-hidden rounded-xl border border-deep-navy/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Available</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-navy/5 bg-white">
                    {listings.map((l) => (
                      <tr key={l.id} className="hover:bg-soft-bg/50 transition-colors">
                        <td className="px-4 py-3 font-medium text-deep-navy">{l.title}</td>
                        <td className="px-4 py-3 text-deep-navy/70">
                          {l.currency === "NGN" ? "₦" : l.currency}{Number(l.price_per_unit).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-deep-navy/70">
                          {l.available_quantity} {l.unit}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[l.status] ?? "bg-gray-100"}`}>
                            {STATUS_LABEL[l.status] ?? l.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-deep-navy/60">
                          {new Date(l.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <ListingActions listing={l} onAction={handleAction} busy={busyId === l.id} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {listings.map((l) => (
                  <div key={l.id} className="rounded-xl border border-deep-navy/10 bg-white p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="font-semibold text-deep-navy">{l.title}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[l.status] ?? ""}`}>
                        {STATUS_LABEL[l.status] ?? l.status}
                      </span>
                    </div>
                    <p className="text-sm text-deep-navy/70 mb-3">
                      {l.currency === "NGN" ? "₦" : l.currency}{Number(l.price_per_unit).toLocaleString()} · {l.available_quantity} {l.unit} available
                    </p>
                    <ListingActions listing={l} onAction={handleAction} busy={busyId === l.id} />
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

function ListingActions({
  listing,
  onAction,
  busy,
}: {
  listing: CoopListingItem;
  onAction: (action: "publish" | "pause" | "archive", id: string) => void;
  busy: boolean;
}) {
  if (listing.status === "draft" || listing.status === "paused") {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onAction("publish", listing.id)}
          disabled={busy}
          className="rounded-full bg-agro-green px-3 py-1 text-xs font-semibold text-white hover:bg-deep-navy disabled:opacity-50"
        >
          {busy ? "…" : "Publish"}
        </button>
        <button
          onClick={() => onAction("archive", listing.id)}
          disabled={busy}
          className="text-xs font-medium text-deep-navy/50 hover:text-red-600 hover:underline disabled:opacity-50"
        >
          Archive
        </button>
      </div>
    );
  }
  if (listing.status === "published") {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onAction("pause", listing.id)}
          disabled={busy}
          className="text-xs font-medium text-amber-600 hover:underline disabled:opacity-50"
        >
          Pause
        </button>
        <button
          onClick={() => onAction("archive", listing.id)}
          disabled={busy}
          className="text-xs font-medium text-deep-navy/50 hover:text-red-600 hover:underline disabled:opacity-50"
        >
          Archive
        </button>
      </div>
    );
  }
  return <span className="text-xs text-deep-navy/40">—</span>;
}
