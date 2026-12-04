"use client";

/**
 * Phase 14: LocationSelector
 *
 * Cascading searchable dropdowns: Country → State/Region → LGA
 *
 * - Country always shown by default (Nigeria pre-selected)
 * - States load immediately after country resolves
 * - LGAs load after a state is selected
 * - Each dropdown is searchable with keyboard navigation
 * - Never disabled while loading — shows spinner instead
 */

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useId,
  type KeyboardEvent,
} from "react";
import {
  locationsApi,
  NIGERIA_ISO2,
  type CountryData,
  type RegionData,
  type LGAData,
} from "@/lib/locations-api";

// ─── Public types ──────────────────────────────────────────────────────────

export interface LocationValue {
  country_id: string;
  country_name: string;
  region_id: string;
  region_name: string;
  lga_id: string;
  lga_name: string;
}

export const EMPTY_LOCATION: LocationValue = {
  country_id: "",
  country_name: "",
  region_id: "",
  region_name: "",
  lga_id: "",
  lga_name: "",
};

export interface LocationSelectorProps {
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  /** Which fields to render. Default: all three. */
  fields?: Array<"country" | "region" | "lga">;
  errors?: { country?: string; region?: string; lga?: string };
  required?: { country?: boolean; region?: boolean; lga?: boolean };
  labels?: { country?: string; region?: string; lga?: string };
  disabled?: boolean;
  /** Pre-select Nigeria on mount (default: true) */
  defaultToNigeria?: boolean;
}

// ─── SearchableSelect ──────────────────────────────────────────────────────

interface SelectOption { id: string; name: string }

function SearchableSelect({
  uid,
  label,
  options,
  selectedId,
  onSelect,
  placeholder,
  loading,
  disabled,
  error,
  required,
  optionDisabled,
  disabledOptionNote,
}: {
  uid: string;
  label: string;
  options: SelectOption[];
  selectedId: string;
  onSelect: (option: SelectOption) => void;
  placeholder: string;
  loading: boolean;
  disabled: boolean;
  error?: string;
  required?: boolean;
  /** Per-option disabled predicate (e.g. countries without location data) */
  optionDisabled?: (option: SelectOption) => boolean;
  /** Suffix shown next to disabled options */
  disabledOptionNote?: string;
}) {
  const [search, setSearch]           = useState("");
  const [open, setOpen]               = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef     = useRef<HTMLInputElement>(null);
  const triggerRef   = useRef<HTMLButtonElement>(null);

  const selected = options.find((o) => o.id === selectedId);
  const filtered = search.trim()
    ? options.filter((o) => o.name.toLowerCase().includes(search.toLowerCase()))
    : options;

  /* ── close on outside click ── */
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  /* ── reset search when options refresh ── */
  useEffect(() => { setSearch(""); setHighlighted(-1); }, [options]);

  function openList() {
    if (disabled || loading) return;
    setOpen(true);
    setHighlighted(-1);
    setTimeout(() => inputRef.current?.focus(), 20);
  }

  function pick(item: SelectOption) {
    onSelect(item);
    setOpen(false);
    setSearch("");
    setTimeout(() => triggerRef.current?.focus(), 10);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setHighlighted((h) => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHighlighted((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter" && highlighted >= 0 && filtered[highlighted]) { e.preventDefault(); pick(filtered[highlighted]); }
    else if (e.key === "Escape") { setOpen(false); setTimeout(() => triggerRef.current?.focus(), 10); }
  }

  const triggerCls = [
    "w-full rounded-xl border px-4 py-3 text-sm text-left",
    "outline-none transition-colors focus:ring-2 focus:ring-agro-green/30",
    "flex items-center justify-between gap-2",
    disabled
      ? "cursor-not-allowed bg-gray-100 border-deep-navy/10 text-deep-navy/35"
      : error
        ? "border-red-400 bg-red-50 cursor-pointer hover:border-red-400"
        : "border-deep-navy/20 bg-white cursor-pointer hover:border-agro-green/60 focus:border-agro-green",
  ].join(" ");

  return (
    <div ref={containerRef} className="space-y-1.5">
      <label htmlFor={uid} className="block text-sm font-semibold text-deep-navy">
        {label}
        {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
      </label>

      <div className="relative">
        <button
          ref={triggerRef}
          id={uid}
          type="button"
          className={triggerCls}
          onClick={openList}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={error ? `${uid}-err` : undefined}
        >
          {loading ? (
            /* spinner — button stays clickable but shows loading */
            <span className="flex items-center gap-2 text-deep-navy/50">
              <svg className="h-4 w-4 animate-spin text-agro-green" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Loading…
            </span>
          ) : (
            <span className={selected ? "text-deep-navy" : "text-deep-navy/40"}>
              {selected?.name ?? placeholder}
            </span>
          )}
          <svg
            className={`h-4 w-4 shrink-0 text-deep-navy/35 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div
            className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-deep-navy/15 bg-white shadow-xl"
            style={{ maxHeight: "17rem" }}
          >
            {/* search */}
            <div className="border-b border-deep-navy/8 p-2">
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setHighlighted(-1); }}
                onKeyDown={onKey}
                placeholder={`Search ${label.toLowerCase()}…`}
                aria-label={`Search ${label}`}
                className="w-full rounded-lg border border-deep-navy/15 bg-gray-50 px-3 py-2 text-sm text-deep-navy placeholder:text-deep-navy/35 outline-none focus:border-agro-green focus:ring-1 focus:ring-agro-green/30"
              />
            </div>

            {/* list */}
            <ul role="listbox" aria-label={label} className="overflow-y-auto" style={{ maxHeight: "13rem" }}>
              {filtered.length === 0 ? (
                <li className="px-4 py-3 text-sm text-deep-navy/45">
                  {search ? `No results for "${search}"` : "No options available"}
                </li>
              ) : (
                filtered.map((item, idx) => {
                  const isDisabled = optionDisabled?.(item) ?? false;
                  return (
                    <li
                      key={item.id}
                      role="option"
                      aria-selected={item.id === selectedId}
                      aria-disabled={isDisabled || undefined}
                      className={[
                        "select-none px-4 py-2.5 text-sm transition-colors",
                        isDisabled
                          ? "cursor-not-allowed text-deep-navy/35"
                          : "cursor-pointer",
                        !isDisabled && idx === highlighted ? "bg-agro-green/10 text-agro-green" : "",
                        !isDisabled && item.id === selectedId
                          ? "font-semibold text-agro-green bg-agro-green/8"
                          : "",
                        !isDisabled && item.id !== selectedId ? "text-deep-navy hover:bg-gray-50" : "",
                      ].filter(Boolean).join(" ")}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { if (!isDisabled) pick(item); }}
                      onMouseEnter={() => { if (!isDisabled) setHighlighted(idx); }}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex-1 truncate">{item.name}</span>
                        {isDisabled && (
                          <span className="shrink-0 rounded-full bg-harvest-gold/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            {disabledOptionNote ?? "Coming soon"}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {error && (
        <p id={`${uid}-err`} role="alert" className="text-xs font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}

// ─── LocationSelector ──────────────────────────────────────────────────────

export function LocationSelector({
  value,
  onChange,
  fields = ["country", "region", "lga"],
  errors = {},
  required = {},
  labels = {},
  disabled = false,
  defaultToNigeria = true,
}: LocationSelectorProps) {
  const uid = useId();

  const [countries, setCountries]           = useState<CountryData[]>([]);
  const [regions, setRegions]               = useState<RegionData[]>([]);
  const [lgas, setLgas]                     = useState<LGAData[]>([]);
  const [loadingCountries, setLdCountries]  = useState(false);
  const [loadingRegions, setLdRegions]      = useState(false);
  const [loadingLGAs, setLdLGAs]            = useState(false);

  const showCountry = fields.includes("country");
  const showRegion  = fields.includes("region");
  const showLGA     = fields.includes("lga");

  /* ── 1. Load countries on mount, auto-select Nigeria ── */
  useEffect(() => {
    setLdCountries(true);
    // Fetch ALL active African countries — is_selectable (from location data
    // coverage) determines whether location selection is fully available.
    locationsApi.listCountries(false)
      .then((data) => {
        // Only African countries (the countries table contains only Africa after the seed)
        setCountries(data);
        // Pre-select Nigeria if nothing is chosen yet
        if (defaultToNigeria && !value.country_id) {
          const ng = data.find((c) => c.iso2 === NIGERIA_ISO2);
          if (ng) onChange({ ...value, country_id: ng.id, country_name: ng.name, region_id: "", region_name: "", lga_id: "", lga_name: "" });
        }
      })
      .catch(console.error)
      .finally(() => setLdCountries(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 2. Load regions whenever country_id changes ── */
  useEffect(() => {
    if (!showRegion || !value.country_id) { setRegions([]); return; }
    setLdRegions(true);
    locationsApi.listRegions(value.country_id)
      .then(setRegions)
      .catch(console.error)
      .finally(() => setLdRegions(false));
  }, [value.country_id, showRegion]);

  /* ── 3. Load LGAs whenever region_id changes ── */
  useEffect(() => {
    if (!showLGA || !value.region_id) { setLgas([]); return; }
    setLdLGAs(true);
    locationsApi.listLGAs(value.region_id)
      .then(setLgas)
      .catch(console.error)
      .finally(() => setLdLGAs(false));
  }, [value.region_id, showLGA]);

  /* ── handlers ── */
  const onCountry = useCallback((c: SelectOption) => {
    onChange({ country_id: c.id, country_name: c.name, region_id: "", region_name: "", lga_id: "", lga_name: "" });
  }, [onChange]);

  const onRegion = useCallback((r: SelectOption) => {
    onChange({ ...value, region_id: r.id, region_name: r.name, lga_id: "", lga_name: "" });
  }, [onChange, value]);

  const onLGA = useCallback((l: SelectOption) => {
    onChange({ ...value, lga_id: l.id, lga_name: l.name });
  }, [onChange, value]);

  const countrySelected = !!value.country_id;
  const regionSelected  = !!value.region_id;

  return (
    <div className="space-y-4">
      {/* ── Country ── */}
      {showCountry && (
        <SearchableSelect
          uid={`${uid}-country`}
          label={labels.country ?? "Country"}
          options={countries}
          selectedId={value.country_id}
          onSelect={onCountry}
          placeholder={loadingCountries ? "Loading countries…" : "Select country"}
          loading={loadingCountries}
          disabled={disabled}
          error={errors.country}
          required={required.country}
          optionDisabled={(o) => {
            const c = countries.find((x) => x.id === o.id);
            return c ? c.is_selectable === false : false;
          }}
          disabledOptionNote="Location data pending"
        />
      )}

      {/* ── State / Region ── */}
      {showRegion && (
        <SearchableSelect
          uid={`${uid}-region`}
          label={labels.region ?? "State / Region"}
          options={regions}
          selectedId={value.region_id}
          onSelect={onRegion}
          placeholder={
            !countrySelected
              ? "Select a country first"
              : loadingRegions
                ? "Loading states…"
                : "Select state"
          }
          loading={loadingRegions}
          /* only disabled when no country chosen yet */
          disabled={disabled || !countrySelected}
          error={errors.region}
          required={required.region}
        />
      )}

      {/* ── LGA ── */}
      {showLGA && (
        <SearchableSelect
          uid={`${uid}-lga`}
          label={labels.lga ?? "Local Government Area"}
          options={lgas}
          selectedId={value.lga_id}
          onSelect={onLGA}
          placeholder={
            !regionSelected
              ? "Select a state first"
              : loadingLGAs
                ? "Loading LGAs…"
                : "Select LGA"
          }
          loading={loadingLGAs}
          /* only disabled when no state chosen yet */
          disabled={disabled || !regionSelected}
          error={errors.lga}
          required={required.lga}
        />
      )}
    </div>
  );
}
