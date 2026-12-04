/**
 * Phase 14: Nigerian Location Seed
 *
 * Inserts Nigeria as the default supported country, all 36 states + FCT,
 * and all 774 LGAs / area councils.
 *
 * Safe to re-run: uses INSERT … ON CONFLICT DO NOTHING on iso2/name combos.
 * Never deletes or modifies existing user data.
 */

import { randomUUID } from "crypto";
import type { QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";
import { NIGERIAN_STATES } from "./nigeria-locations.data.js";

const NOW = new Date();

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  // ── 1. Insert Nigeria ────────────────────────────────────────────────────
  const nigeriaId = randomUUID();

  await qi.sequelize.query(
    `INSERT INTO countries (id, name, iso2, iso3, phone_code, default_currency, default_language, is_active, is_supported, sort_order, created_at, updated_at)
     VALUES (:id, 'Nigeria', 'NG', 'NGA', '234', 'NGN', 'en', true, true, 1, :now, :now)
     ON CONFLICT (iso2) DO NOTHING`,
    { replacements: { id: nigeriaId, now: NOW } },
  );

  // Retrieve the actual ID (may differ if row already existed)
  const countryRows = await qi.sequelize.query<{ id: string }>(
    `SELECT id FROM countries WHERE iso2 = 'NG' LIMIT 1`,
    { type: "SELECT" as unknown as never },
  ) as Array<{ id: string }>;

  const countryId = countryRows[0]?.id;
  if (!countryId) throw new Error("Nigeria country row not found after insert.");

  // ── 2. Insert all 37 states / FCT ────────────────────────────────────────
  for (let si = 0; si < NIGERIAN_STATES.length; si++) {
    const state = NIGERIAN_STATES[si];
    if (!state) continue;

    const regionId = randomUUID();

    await qi.sequelize.query(
      `INSERT INTO administrative_regions (id, country_id, name, code, region_type, is_active, sort_order, created_at, updated_at)
       VALUES (:id, :countryId, :name, :code, :type, true, :sort, :now, :now)
       ON CONFLICT (country_id, name) DO NOTHING`,
      {
        replacements: {
          id: regionId,
          countryId,
          name: state.name,
          code: state.code,
          type: state.region_type,
          sort: si + 1,
          now: NOW,
        },
      },
    );

    // Retrieve actual region ID (may differ if row already existed)
    const regionRows = await qi.sequelize.query<{ id: string }>(
      `SELECT id FROM administrative_regions WHERE country_id = :cid AND name = :name LIMIT 1`,
      {
        replacements: { cid: countryId, name: state.name },
        type: "SELECT" as unknown as never,
      },
    ) as Array<{ id: string }>;

    const regionId2 = regionRows[0]?.id;
    if (!regionId2) continue;

    // ── 3. Insert LGAs for this state ──────────────────────────────────────
    const lgaType = state.region_type === "federal_capital_territory"
      ? "area_council"
      : "lga";

    for (let li = 0; li < state.lgas.length; li++) {
      const lgaName = state.lgas[li];
      if (!lgaName) continue;

      await qi.sequelize.query(
        `INSERT INTO local_administrative_areas (id, region_id, name, lga_type, is_active, sort_order, created_at, updated_at)
         VALUES (:id, :regionId, :name, :lgaType, true, :sort, :now, :now)
         ON CONFLICT (region_id, name) DO NOTHING`,
        {
          replacements: {
            id: randomUUID(),
            regionId: regionId2,
            name: lgaName,
            lgaType,
            sort: li + 1,
            now: NOW,
          },
        },
      );
    }
  }

  // ── 4. Verification log ───────────────────────────────────────────────────
  const [stateCount] = await qi.sequelize.query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM administrative_regions WHERE country_id = :cid`,
    { replacements: { cid: countryId }, type: "SELECT" as unknown as never },
  ) as Array<{ count: string }>;

  const [lgaCount] = await qi.sequelize.query<{ count: string }>(
    `SELECT COUNT(l.*) AS count
     FROM local_administrative_areas l
     INNER JOIN administrative_regions r ON r.id = l.region_id
     WHERE r.country_id = :cid`,
    { replacements: { cid: countryId }, type: "SELECT" as unknown as never },
  ) as Array<{ count: string }>;

  console.log(`[location-seed] Nigeria inserted: ${stateCount?.count} states/FCT, ${lgaCount?.count} LGAs/area councils`);
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  // Cascading deletes from countries → administrative_regions → local_administrative_areas
  await qi.sequelize.query(`DELETE FROM countries WHERE iso2 = 'NG'`);
}
