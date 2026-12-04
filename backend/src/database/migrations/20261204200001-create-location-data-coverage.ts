import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.createTable("location_data_coverage", {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    country_id: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      references: { model: "countries", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    status: {
      type: DataTypes.ENUM(
        "not_imported", "importing", "first_level_complete",
        "second_level_complete", "fully_verified", "incomplete", "needs_review"
      ),
      allowNull: false,
      defaultValue: "not_imported",
    },
    expected_first_level_count: { type: DataTypes.INTEGER, allowNull: true },
    imported_first_level_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    expected_second_level_count: { type: DataTypes.INTEGER, allowNull: true },
    imported_second_level_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    has_additional_levels: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    dataset_source: { type: DataTypes.STRING(500), allowNull: true },
    dataset_notes: { type: DataTypes.TEXT, allowNull: true },
    last_updated_at: { type: DataTypes.DATE, allowNull: true },
    last_verified_at: { type: DataTypes.DATE, allowNull: true },
    is_selectable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  });
  await qi.addIndex("location_data_coverage", ["country_id"], { unique: true, name: "loc_coverage_country_unique" });
  await qi.addIndex("location_data_coverage", ["status"], { name: "loc_coverage_status" });
  await qi.addIndex("location_data_coverage", ["is_selectable"], { name: "loc_coverage_selectable" });
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.dropTable("location_data_coverage");
  await qi.sequelize.query(`DROP TYPE IF EXISTS "enum_location_data_coverage_status";`);
}
