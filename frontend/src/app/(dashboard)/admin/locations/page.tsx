"use client";

/**
 * Phase 14: Admin — African Location Data Management
 *
 * Shows all 54 African countries with their location data coverage status,
 * administrative levels, dataset sources and verification dates.
 * Nigeria is fully verified; other countries await dataset imports.
 */

import { useEffect, useMemo, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  locationsApi,
  type CountryData,
  type RegionData,
  type LGAData,
} from "@/lib/locations-api";

const COVERAGE_LABELS: Record<string, string> = {
  not_imported: "Not Imported",
  importing: "Importing",
  first_level_complete: "First Level Complete",
  second_level_complete: "Second Level Complete",
  fully_verified: "Fully Verified",
  incomplete: "Incomplete",
  needs_review: "Needs Review",
};

const COVERAGE_STYLES: Record<string, string> = {
  not_imported: "bg-gray-100 text-deep-navy/50",
  importing: "bg-blue-50 text-blue-700",
  first_level_complete: "bg-harvest-gold/10 text-amber-700",
  second_level_complete: "bg-fresh-green/15 text-agro-green",
  fully_verified: "bg-agro-green/10 text-agro-green",
  incomplete: "bg-red-50 text-red-600",
  needs_review: "bg-harvest-gold/15 text-amber-700",
};

export default function AdminLocationsPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth("admin");

  const [countries, setCountries] = useState<CountryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Selected country drill-down
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const [regions, setRegions] = useState<RegionData[]>([]);
  const [lgas, setLgas] = useState<LGAData[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<RegionData | null>(null);

  useEffect(() => {
    setLoading(true);
    locationsApi
      .listCountries(false)
      .then(setCountries)
      .catch((e: Error) => setFetchError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  // Load regions when a selectable country is selected
  useEffect(() => {
    if (!selectedCountry || !selectedCountry.is_selectable) { setRegions([]); return; }
    locationsApi
      .listRegions(selectedCountry.id)
      .then(setRegions)
      .catch(console.error);
  }, [selectedCountry]);

  // Load LGAs when a region is picked
  useEffect(() => {
    if (!selectedRegion) { setLgas([]); return; }
    locationsApi
      .listLGAs(selectedRegion.id)
      .then(setLgas)
      .catch(console.error);
  }, [selectedRegion]);

  const filtered = useMemo(() => {
    let list = countries;
    if (statusFilter !== "all") {
      list = list.filter((c) => (c.coverage_status ?? "not_imported") === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) => c.name.toLowerCase().includes(q) || c.iso2.toLowerCase().includes(q),
      );
    }
    return list;
  }, [countries, search, statusFilter]);

  const stats = useMemo(() => {
    const selectable = countries.filter((c) => c.is_selectable).length;
    const verified = countries.filter((c) => c.coverage_status === "fully_verified" || c.coverage_status === "second_level_complete").length;
    const pending = countries.filter((c) => (c.coverage_status ?? "not_imported") === "not_imported").length;
    return { total: countries.length, selectable, verified, pending };
  }, [countries]);

  if (authLoading) {
    return <div className="p-6 text-center text-sm text-deep-navy/50">Loading…</div>;
  }
  if (authError) {
    return <div className="p-6 text-sm text-red-600">{authError}</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="African Location Data Management"
        description="Monitor location data coverage across all 54 African countries. Countries activate for registration only when their administrative datasets are imported and verified."
      />

      {fetchError && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {fetchError}
        </div>
      )}

      {/* Summary stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="African Countries" value={stats.total} tone="navy" />
        <StatCard label="Selectable (registration-ready)" value={stats.selectable} tone="green" />
        <StatCard label="Verified Datasets" value={stats.verified} tone="green" />
        <StatCard label="Awaiting Data Import" value={stats.pending} tone="amber" />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search country or code…"
          className="w-full rounded-xl border border-deep-navy/15 bg-white px-4 py-2.5 text-sm text-deep-navy placeholder:text-deep-navy/35 outline-none focus:border-agro-green sm:max-w-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-deep-navy/15 bg-white px-4 py-2.5 text-sm text-deep-navy outline-none focus:border-agro-green"
          aria-label="Filter by coverage status"
        >
          <option value="all">All statuses</option>
          {Object.entries(COVERAGE_LABELS).map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </div>

      {/* Country table */}
      <section className="overflow-hidden rounded-2xl border border-deep-navy/10 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-deep-navy/50">Loading countries…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-deep-navy/10 bg-gray-50/60">
                  <th className="px-4 py-3 font-semibold text-deep-navy">Country</th>
                  <th className="px-4 py-3 font-semibold text-deep-navy">ISO</th>
                  <th className="px-4 py-3 font-semibold text-deep-navy">Coverage Status</th>
                  <th className="px-4 py-3 font-semibold text-deep-navy">Registration</th>
                  <th className="px-4 py-3 font-semibold text-deep-navy">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const status = c.coverage_status ?? "not_imported";
                  return (
                    <tr key={c.id} className="border-b border-deep-navy/5 last:border-0 hover:bg-gray-50/40">
                      <td className="px-4 py-3 font-medium text-deep-navy">{c.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-deep-navy/60">
                        {c.iso2} / {c.iso3}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${COVERAGE_STYLES[status] ?? COVERAGE_STYLES.not_imported}`}>
                          {COVERAGE_LABELS[status] ?? "Not Imported"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {c.is_selectable ? (
                          <span className="rounded-full bg-agro-green/10 px-2.5 py-1 text-xs font-semibold text-agro-green">Selectable</span>
                        ) : (
                          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-deep-navy/45">Not selectable</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c.is_selectable ? (
                          <button
                            type="button"
                            onClick={() => { setSelectedCountry(c); setSelectedRegion(null); }}
                            className="font-semibold text-agro-green hover:underline"
                          >
                            Browse divisions
                          </button>
                        ) : (
                          <span className="text-xs text-deep-navy/40">Import dataset to enable</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-deep-navy/45">
                      No countries match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Drill-down panel for a selectable country */}
      {selectedCountry?.is_selectable && (
        <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-deep-navy">
              {selectedCountry.name} — Divisions
            </h2>
            <button
              type="button"
              onClick={() => { setSelectedCountry(null); setSelectedRegion(null); }}
              className="text-sm font-semibold text-agro-green hover:underline"
            >
              Close
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {/* Regions */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
                States / Regions ({regions.length})
              </h3>
              <ul className="max-h-72 space-y-0.5 overflow-y-auto rounded-xl border border-deep-navy/10 p-1">
                {regions.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedRegion(r)}
                      className={[
                        "w-full rounded-lg px-3 py-2 text-left text-sm transition-colors",
                        selectedRegion?.id === r.id
                          ? "bg-agro-green/10 font-semibold text-agro-green"
                          : "text-deep-navy hover:bg-gray-50",
                      ].join(" ")}
                    >
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* LGAs */}
            <div className="sm:col-span-2">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
                {selectedRegion ? `${selectedRegion.name} — LGAs / Districts (${lgas.length})` : "Select a state to view LGAs"}
              </h3>
              {selectedRegion ? (
                <ul className="max-h-72 space-y-0.5 overflow-y-auto rounded-xl border border-deep-navy/10 p-1">
                  {lgas.map((l) => (
                    <li key={l.id} className="rounded-lg px-3 py-2 text-sm text-deep-navy hover:bg-gray-50">
                      <span className="flex items-center justify-between gap-2">
                        <span>{l.name}</span>
                        {l.lga_type !== "lga" && (
                          <span className="rounded bg-harvest-gold/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                            {l.lga_type.replace("_", " ")}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-deep-navy/15 p-6 text-center text-sm text-deep-navy/40">
                  Choose a state on the left to list its LGAs.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      <p className="text-xs text-deep-navy/45">
        Location datasets are imported through verified seed scripts. To enable another country,
        import its first-level divisions and update its coverage record before marking it selectable.
        Never mark incomplete data as verified.
      </p>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: "navy" | "green" | "amber" }) {
  const toneCls =
    tone === "green"
      ? "text-agro-green"
      : tone === "amber"
        ? "text-amber-600"
        : "text-deep-navy";
  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white p-5 shadow-sm">
      <p className={`font-heading text-3xl font-extrabold ${toneCls}`}>{value}</p>
      <p className="mt-1 text-xs font-medium text-deep-navy/55">{label}</p>
    </div>
  );
}
