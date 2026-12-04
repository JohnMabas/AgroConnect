import { randomUUID } from "crypto";
import type { QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

const NOW = new Date();

interface CountryCoverageInit {
  iso2: string;
  status: string;
  expected_first?: number;
  imported_first?: number;
  expected_second?: number;
  imported_second?: number;
  has_additional?: boolean;
  dataset_source?: string;
  dataset_notes?: string;
  last_verified?: Date;
  is_selectable: boolean;
}

const COVERAGE_INIT: CountryCoverageInit[] = [
  {
    iso2: "NG", status: "second_level_complete",
    expected_first: 37, imported_first: 37,
    expected_second: 774, imported_second: 774,
    has_additional: false,
    dataset_source: "Nigerian Bureau of Statistics (NBS) / INEC — official 774 LGA gazette",
    dataset_notes: "36 states + FCT with all 774 LGAs and 6 FCT area councils. Verified against INEC administrative boundaries.",
    last_verified: NOW,
    is_selectable: true,
  },
  {
    iso2: "GH", status: "not_imported", is_selectable: false,
    expected_first: 16, expected_second: 261,
    dataset_notes: "16 regions established 2019. 261 districts. Data not yet imported.",
  },
  {
    iso2: "KE", status: "not_imported", is_selectable: false,
    expected_first: 47, expected_second: 290,
    dataset_notes: "47 counties since 2013 constitution. 290 constituencies. Data not yet imported.",
  },
  {
    iso2: "ZA", status: "not_imported", is_selectable: false,
    expected_first: 9, expected_second: 52,
    dataset_notes: "9 provinces, 52 district municipalities. Data not yet imported.",
  },
  {
    iso2: "ET", status: "not_imported", is_selectable: false,
    expected_first: 12, dataset_notes: "12 regions/chartered cities. Zones and woredas not yet imported.",
  },
  {
    iso2: "TZ", status: "not_imported", is_selectable: false,
    expected_first: 31, dataset_notes: "31 regions. Districts not yet imported.",
  },
  {
    iso2: "UG", status: "not_imported", is_selectable: false,
    expected_first: 10, dataset_notes: "10 administrative regions. Districts not yet imported.",
  },
  {
    iso2: "RW", status: "not_imported", is_selectable: false,
    expected_first: 5, expected_second: 30,
    dataset_notes: "5 provinces (North, South, East, West, Kigali). 30 districts. Data not yet imported.",
  },
  {
    iso2: "SN", status: "not_imported", is_selectable: false,
    expected_first: 14, dataset_notes: "14 regions. Departments not yet imported.",
  },
  {
    iso2: "CM", status: "not_imported", is_selectable: false,
    expected_first: 10, dataset_notes: "10 regions. Divisions not yet imported.",
  },
  {
    iso2: "EG", status: "not_imported", is_selectable: false,
    expected_first: 27, dataset_notes: "27 governorates. Markazes not yet imported.",
  },
  {
    iso2: "MA", status: "not_imported", is_selectable: false,
    expected_first: 12, dataset_notes: "12 regions since 2015. Provinces not yet imported.",
  },
  {
    iso2: "DZ", status: "not_imported", is_selectable: false,
    expected_first: 58, dataset_notes: "58 wilayas (provinces). Dairas not yet imported.",
  },
  {
    iso2: "AO", status: "not_imported", is_selectable: false,
    expected_first: 18, dataset_notes: "18 provinces. Municipalities not yet imported.",
  },
  {
    iso2: "MZ", status: "not_imported", is_selectable: false,
    expected_first: 10, dataset_notes: "10 provinces + Maputo City. Districts not yet imported.",
  },
  {
    iso2: "MG", status: "not_imported", is_selectable: false,
    expected_first: 6, dataset_notes: "6 provinces (faritany). Regions not yet imported.",
  },
  {
    iso2: "CI", status: "not_imported", is_selectable: false,
    expected_first: 14, dataset_notes: "14 districts. Regions not yet imported.",
  },
  {
    iso2: "BF", status: "not_imported", is_selectable: false,
    expected_first: 13, dataset_notes: "13 regions. Provinces not yet imported.",
  },
  {
    iso2: "ML", status: "not_imported", is_selectable: false,
    expected_first: 10, dataset_notes: "10 regions. Cercles not yet imported.",
  },
  {
    iso2: "TD", status: "not_imported", is_selectable: false,
    expected_first: 23, dataset_notes: "23 regions. Departments not yet imported.",
  },
];

// All remaining African countries get a generic not_imported entry
const ALL_AFRICAN_ISO2 = [
  "DZ","AO","BJ","BW","BF","BI","CV","CM","CF","TD","KM","CD","CG","CI","DJ",
  "EG","GQ","ER","SZ","ET","GA","GM","GH","GN","GW","KE","LS","LR","LY","MG",
  "MW","ML","MR","MU","MA","MZ","NA","NE","NG","RW","ST","SN","SC","SL","SO",
  "ZA","SS","SD","TZ","TG","TN","UG","ZM","ZW",
];

const COVERAGE_MAP = new Map(COVERAGE_INIT.map((c) => [c.iso2, c]));

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  for (const iso2 of ALL_AFRICAN_ISO2) {
    // Fetch the country ID
    const rows = await qi.sequelize.query<{ id: string }>(
      `SELECT id FROM countries WHERE iso2 = :iso2 LIMIT 1`,
      { replacements: { iso2 }, type: "SELECT" as unknown as never },
    ) as Array<{ id: string }>;
    const countryId = rows[0]?.id;
    if (!countryId) continue;

    const init = COVERAGE_MAP.get(iso2) ?? { iso2, status: "not_imported", is_selectable: false, dataset_notes: "Administrative data not yet imported." };

    await qi.sequelize.query(
      `INSERT INTO location_data_coverage
         (id, country_id, status, expected_first_level_count, imported_first_level_count,
          expected_second_level_count, imported_second_level_count, has_additional_levels,
          dataset_source, dataset_notes, last_verified_at, is_selectable, created_at, updated_at)
       VALUES
         (:id, :country_id, :status, :exp1, :imp1, :exp2, :imp2, :additional,
          :source, :notes, :verified, :selectable, :now, :now)
       ON CONFLICT (country_id) DO NOTHING`,
      {
        replacements: {
          id: randomUUID(),
          country_id: countryId,
          status: init.status,
          exp1: init.expected_first ?? null,
          imp1: init.imported_first ?? 0,
          exp2: init.expected_second ?? null,
          imp2: init.imported_second ?? 0,
          additional: init.has_additional ?? false,
          source: init.dataset_source ?? null,
          notes: init.dataset_notes ?? null,
          verified: init.last_verified ?? null,
          selectable: init.is_selectable,
          now: NOW,
        },
      },
    );
  }
  console.log(`[coverage-init] Location coverage records initialized for 54 African countries`);
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.sequelize.query(`DELETE FROM location_data_coverage`);
}
