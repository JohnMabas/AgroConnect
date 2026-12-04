/**
 * Phase 14: Locations Service
 * Serves country, state/region, LGA and locality data with in-process caching.
 */

import { Op } from "sequelize";
import {
  AdministrativeRegion,
  Country,
  LocalAdministrativeArea,
  LocationDataCoverage,
} from "../../database/models/index.js";

function serviceError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

// ─── In-process cache (location data is static) ───────────────────────────────

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const TTL_MS = 60 * 60 * 1000; // 1 hour — location data rarely changes
const cache = new Map<string, CacheEntry<unknown>>();

function getCache<T>(key: string): T | null {
  const entry = cache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, expiresAt: Date.now() + TTL_MS });
}

export function bustLocationCache(): void {
  cache.clear();
}

// ─── Types ────────────────────────────────────────────────────────────────────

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

// ─── Countries ────────────────────────────────────────────────────────────────

export async function listCountries(onlySupported = false): Promise<CountryData[]> {
  const cacheKey = `countries:${onlySupported}`;
  const cached = getCache<CountryData[]>(cacheKey);
  if (cached) return cached;

  const rows = await Country.findAll({
    where: {
      is_active: true,
      ...(onlySupported ? { is_supported: true } : {}),
    },
    order: [["sort_order", "ASC"], ["name", "ASC"]],
    attributes: [
      "id", "name", "iso2", "iso3", "phone_code",
      "default_currency", "default_language", "is_supported",
    ],
  });

  // Fetch coverage data and merge — fail-safe: if the coverage table does not
  // yet exist (migration pending), countries still load without coverage fields.
  let coverageMap = new Map<string, { status: string; is_selectable: boolean }>();
  try {
    const coverageRows = await LocationDataCoverage.findAll({
      attributes: ["country_id", "status", "is_selectable"],
    });
    coverageMap = new Map(
      coverageRows.map((c) => [
        c.country_id,
        { status: c.status, is_selectable: c.is_selectable ?? false },
      ]),
    );
  } catch {
    // Coverage table may not exist if migration has not yet run. Return
    // countries without coverage metadata — they will still appear in the UI.
  }

  const data: CountryData[] = rows.map((r) => {
    const cov = coverageMap.get(r.id);
    // Nigeria is always selectable even when coverage table is absent
    const isNigeria = r.iso2 === "NG";
    return {
      id: r.id,
      name: r.name,
      iso2: r.iso2,
      iso3: r.iso3,
      phone_code: r.phone_code ?? null,
      default_currency: r.default_currency ?? "NGN",
      default_language: r.default_language ?? "en",
      is_supported: r.is_supported ?? false,
      coverage_status: cov?.status ?? (isNigeria ? "second_level_complete" : "not_imported"),
      is_selectable: cov?.is_selectable ?? isNigeria,
    };
  });

  setCache(cacheKey, data);
  return data;
}

export async function getCountry(countryId: string): Promise<CountryData> {
  const cacheKey = `country:${countryId}`;
  const cached = getCache<CountryData>(cacheKey);
  if (cached) return cached;

  const row = await Country.findOne({
    where: { id: countryId, is_active: true },
  });

  if (!row) throw serviceError("Country not found.", "NOT_FOUND");

  const data: CountryData = {
    id: row.id,
    name: row.name,
    iso2: row.iso2,
    iso3: row.iso3,
    phone_code: row.phone_code ?? null,
    default_currency: row.default_currency ?? "NGN",
    default_language: row.default_language ?? "en",
    is_supported: row.is_supported ?? false,
  };

  setCache(cacheKey, data);
  return data;
}

// ─── Regions (States / Provinces) ────────────────────────────────────────────

export async function listRegions(
  countryId: string,
  search?: string,
): Promise<RegionData[]> {
  const cacheKey = `regions:${countryId}:${search ?? ""}`;
  const cached = getCache<RegionData[]>(cacheKey);
  if (cached) return cached;

  // Verify country exists
  const country = await Country.findOne({
    where: { id: countryId, is_active: true },
  });
  if (!country) throw serviceError("Country not found.", "NOT_FOUND");

  const where: Record<string, unknown> = { country_id: countryId, is_active: true };
  if (search && search.trim()) {
    where.name = { [Op.iLike]: `%${search.trim()}%` };
  }

  const rows = await AdministrativeRegion.findAll({
    where,
    order: [["sort_order", "ASC"], ["name", "ASC"]],
    attributes: ["id", "country_id", "name", "code", "region_type"],
  });

  const data: RegionData[] = rows.map((r) => ({
    id: r.id,
    country_id: r.country_id,
    name: r.name,
    code: r.code ?? null,
    region_type: r.region_type ?? "state",
  }));

  if (!search) setCache(cacheKey, data);
  return data;
}

export async function getRegion(regionId: string): Promise<RegionData> {
  const cacheKey = `region:${regionId}`;
  const cached = getCache<RegionData>(cacheKey);
  if (cached) return cached;

  const row = await AdministrativeRegion.findOne({
    where: { id: regionId, is_active: true },
  });

  if (!row) throw serviceError("Region not found.", "NOT_FOUND");

  const data: RegionData = {
    id: row.id,
    country_id: row.country_id,
    name: row.name,
    code: row.code ?? null,
    region_type: row.region_type ?? "state",
  };

  setCache(cacheKey, data);
  return data;
}

// ─── LGAs ────────────────────────────────────────────────────────────────────

export async function listLGAs(
  regionId: string,
  search?: string,
): Promise<LGAData[]> {
  const cacheKey = `lgas:${regionId}:${search ?? ""}`;
  const cached = getCache<LGAData[]>(cacheKey);
  if (cached) return cached;

  const region = await AdministrativeRegion.findOne({
    where: { id: regionId, is_active: true },
  });
  if (!region) throw serviceError("Region not found.", "NOT_FOUND");

  const where: Record<string, unknown> = { region_id: regionId, is_active: true };
  if (search && search.trim()) {
    where.name = { [Op.iLike]: `%${search.trim()}%` };
  }

  const rows = await LocalAdministrativeArea.findAll({
    where,
    order: [["sort_order", "ASC"], ["name", "ASC"]],
    attributes: ["id", "region_id", "name", "lga_type"],
  });

  const data: LGAData[] = rows.map((r) => ({
    id: r.id,
    region_id: r.region_id,
    name: r.name,
    lga_type: r.lga_type ?? "lga",
  }));

  if (!search) setCache(cacheKey, data);
  return data;
}

export async function getLGA(lgaId: string): Promise<LGAData> {
  const cacheKey = `lga:${lgaId}`;
  const cached = getCache<LGAData>(cacheKey);
  if (cached) return cached;

  const row = await LocalAdministrativeArea.findOne({
    where: { id: lgaId, is_active: true },
  });

  if (!row) throw serviceError("LGA not found.", "NOT_FOUND");

  const data: LGAData = {
    id: row.id,
    region_id: row.region_id,
    name: row.name,
    lga_type: row.lga_type ?? "lga",
  };

  setCache(cacheKey, data);
  return data;
}

/**
 * Validate that a state name belongs to a given country (by iso2).
 * Returns the matched region row or null. Used by backend validators.
 */
export async function validateRegionName(
  countryIso2: string,
  stateName: string,
): Promise<RegionData | null> {
  const country = await Country.findOne({ where: { iso2: countryIso2, is_active: true } });
  if (!country) return null;

  const region = await AdministrativeRegion.findOne({
    where: {
      country_id: country.id,
      name: { [Op.iLike]: stateName.trim() },
      is_active: true,
    },
  });

  if (!region) return null;
  return { id: region.id, country_id: region.country_id, name: region.name, code: region.code ?? null, region_type: region.region_type ?? "state" };
}

/**
 * Validate that an LGA name belongs to a given region.
 */
export async function validateLGAName(
  regionId: string,
  lgaName: string,
): Promise<LGAData | null> {
  const lga = await LocalAdministrativeArea.findOne({
    where: {
      region_id: regionId,
      name: { [Op.iLike]: lgaName.trim() },
      is_active: true,
    },
  });

  if (!lga) return null;
  return { id: lga.id, region_id: lga.region_id, name: lga.name, lga_type: lga.lga_type ?? "lga" };
}
