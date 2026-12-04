import { randomUUID } from "crypto";
import type { QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";
import { AFRICAN_COUNTRIES } from "./african-countries.data.js";

const NOW = new Date();

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  for (const country of AFRICAN_COUNTRIES) {
    const isNigeria = country.iso2 === "NG";
    await qi.sequelize.query(
      `INSERT INTO countries (id, name, iso2, iso3, phone_code, default_currency, default_language, is_active, is_supported, sort_order, created_at, updated_at)
       VALUES (:id, :name, :iso2, :iso3, :phone_code, :currency, :language, true, :supported, :sort, :now, :now)
       ON CONFLICT (iso2) DO NOTHING`,
      {
        replacements: {
          id: randomUUID(),
          name: country.name,
          iso2: country.iso2,
          iso3: country.iso3,
          phone_code: country.phone_code,
          currency: country.default_currency,
          language: country.default_language,
          supported: isNigeria,
          sort: country.sort_order,
          now: NOW,
        },
      },
    );
  }

  const [result] = await qi.sequelize.query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM countries WHERE iso2 = ANY(ARRAY[:codes]::varchar[])`,
    { replacements: { codes: AFRICAN_COUNTRIES.map((c) => c.iso2) }, type: "SELECT" as unknown as never },
  ) as Array<{ count: string }>;
  console.log(`[african-countries-seed] ${result?.count ?? "?"} of 54 African countries present`);
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  // Remove non-Nigeria African countries only (Nigeria has regional data)
  const isoCodes = AFRICAN_COUNTRIES.filter((c) => c.iso2 !== "NG").map((c) => c.iso2);
  await qi.sequelize.query(
    `DELETE FROM countries WHERE iso2 = ANY(ARRAY[:codes]::varchar[])`,
    { replacements: { codes: isoCodes } },
  );
}
