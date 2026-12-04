/**
 * Phase 14: Location API client
 *
 * Fetches country, state/region and LGA data from the backend location service.
 * Location data is public and cached by the backend (Cache-Control: max-age=3600).
 * This client maintains a simple in-memory cache to avoid redundant network calls
 * within a single page session.
 */

import { buildApiUrl } from "./api";

// ─── Types ─────────────────────────────────────────────────────────────────

export interface CountryData {
  id: string;
  name: string;
  iso2: string;
  iso3: string;
  phone_code: string | null;
  default_currency: string;
  default_language: string;
  is_supported: boolean;
  coverage_status?: string;
  is_selectable?: boolean;
}

export interface RegionData {
  id: string;
  country_id: string;
  name: string;
  code: string | null;
  region_type: string;
}

export interface LGAData {
  id: string;
  region_id: string;
  name: string;
  lga_type: string;
}

// ─── In-process cache ──────────────────────────────────────────────────────

const TTL = 60 * 60 * 1000; // 1 hour
const cache = new Map<string, { data: unknown; expiresAt: number }>();

function getCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { cache.delete(key); return null; }
  return entry.data as T;
}

function setCache(key: string, data: unknown): void {
  cache.set(key, { data, expiresAt: Date.now() + TTL });
}

// ─── Fetch helper ─────────────────────────────────────────────────────────

async function locationFetch<T>(path: string): Promise<T> {
  const cacheKey = path;
  const cached = getCache<T>(cacheKey);
  if (cached !== null) return cached;

  const url = buildApiUrl(path);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Location fetch failed: ${res.status} ${res.statusText}`);
  const json = (await res.json()) as { success: boolean; data: T };
  if (!json.success) throw new Error("Location API returned success=false");
  setCache(cacheKey, json.data);
  return json.data;
}

// ─── API ──────────────────────────────────────────────────────────────────

export const locationsApi = {
  /** List all supported countries (is_supported=true when onlySupported=true) */
  async listCountries(onlySupported = true): Promise<CountryData[]> {
    const qs = onlySupported ? "?supported=true" : "";
    return locationFetch<CountryData[]>(`/locations/countries${qs}`);
  },

  /** List states/regions for a country, optionally filtered by search string */
  async listRegions(countryId: string, search?: string): Promise<RegionData[]> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return locationFetch<RegionData[]>(`/locations/countries/${countryId}/regions${qs}`);
  },

  /** List LGAs for a region, optionally filtered by search string */
  async listLGAs(regionId: string, search?: string): Promise<LGAData[]> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return locationFetch<LGAData[]>(`/locations/regions/${regionId}/lgas${qs}`);
  },

  /** Get a single country by ID */
  async getCountry(countryId: string): Promise<CountryData> {
    return locationFetch<CountryData>(`/locations/countries/${countryId}`);
  },

  /** Get a single region by ID */
  async getRegion(regionId: string): Promise<RegionData> {
    return locationFetch<RegionData>(`/locations/regions/${regionId}`);
  },

  /** Get a single LGA by ID */
  async getLGA(lgaId: string): Promise<LGAData> {
    return locationFetch<LGAData>(`/locations/lgas/${lgaId}`);
  },
};

/** Nigeria ISO-2 code — the default country on this platform. */
export const NIGERIA_ISO2 = "NG";
