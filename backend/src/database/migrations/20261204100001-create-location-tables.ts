import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  // ── countries ─────────────────────────────────────────────────────────────
  await qi.createTable("countries", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    iso2: {
      type: DataTypes.STRING(2),
      allowNull: false,
      unique: true,
    },
    iso3: {
      type: DataTypes.STRING(3),
      allowNull: false,
      unique: true,
    },
    phone_code: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    default_currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: "NGN",
    },
    default_language: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "en",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    is_supported: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 999,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await qi.addIndex("countries", ["iso2"], { unique: true, name: "countries_iso2_unique" });
  await qi.addIndex("countries", ["is_supported"], { name: "countries_is_supported" });
  await qi.addIndex("countries", ["is_active"], { name: "countries_is_active" });

  // ── administrative_regions (states / FCT) ─────────────────────────────────
  await qi.createTable("administrative_regions", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
    },
    country_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "countries", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    code: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    region_type: {
      type: DataTypes.ENUM(
        "state",
        "province",
        "territory",
        "region",
        "federal_capital_territory",
      ),
      allowNull: false,
      defaultValue: "state",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 999,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await qi.addIndex("administrative_regions", ["country_id"], { name: "admin_regions_country_id" });
  await qi.addIndex("administrative_regions", ["country_id", "name"], {
    unique: true,
    name: "admin_regions_country_name_unique",
  });
  await qi.addIndex("administrative_regions", ["is_active"], { name: "admin_regions_is_active" });

  // ── local_administrative_areas (LGAs / area councils) ─────────────────────
  await qi.createTable("local_administrative_areas", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      allowNull: false,
    },
    region_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "administrative_regions", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    lga_type: {
      type: DataTypes.ENUM("lga", "area_council", "district", "municipality"),
      allowNull: false,
      defaultValue: "lga",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 999,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await qi.addIndex("local_administrative_areas", ["region_id"], { name: "lgas_region_id" });
  await qi.addIndex("local_administrative_areas", ["region_id", "name"], {
    unique: true,
    name: "lgas_region_name_unique",
  });
  await qi.addIndex("local_administrative_areas", ["is_active"], { name: "lgas_is_active" });
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.dropTable("local_administrative_areas");
  await qi.dropTable("administrative_regions");
  await qi.dropTable("countries");
  // Drop enums created by Sequelize
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_administrative_regions_region_type";`);
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_local_administrative_areas_lga_type";`);
}
