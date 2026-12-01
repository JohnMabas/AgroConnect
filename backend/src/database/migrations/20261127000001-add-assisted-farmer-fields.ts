import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.addColumn("farmer_profiles", "farmer_id", {
    type: DataTypes.STRING(32),
    allowNull: true,
    unique: true,
  });
  await queryInterface.addColumn("farmer_profiles", "phone_ownership", {
    type: DataTypes.STRING(30),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "preferred_language", {
    type: DataTypes.STRING(30),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "requires_assisted_support", {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  });
  await queryInterface.addColumn("farmer_profiles", "registration_method", {
    type: DataTypes.STRING(40),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "registered_by_agent_user_id", {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: "users", key: "id" },
    onDelete: "SET NULL",
  });
  await queryInterface.addColumn("farmer_profiles", "registered_by_cooperative_id", {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: "cooperative_profiles", key: "id" },
    onDelete: "SET NULL",
  });
  await queryInterface.addColumn("farmer_profiles", "assisted_registration_notes", {
    type: DataTypes.TEXT,
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "village", {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "ward", {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "lga", {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "state_or_region", {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "country", {
    type: DataTypes.STRING(100),
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "approx_age", {
    type: DataTypes.INTEGER,
    allowNull: true,
  });
  await queryInterface.addColumn("farmer_profiles", "gender", {
    type: DataTypes.STRING(20),
    allowNull: true,
  });

  await queryInterface.addIndex("farmer_profiles", ["farmer_id"], {
    name: "farmer_profiles_farmer_id_unique",
    unique: true,
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.removeIndex("farmer_profiles", "farmer_profiles_farmer_id_unique");
  for (const col of [
    "gender",
    "approx_age",
    "country",
    "state_or_region",
    "lga",
    "ward",
    "village",
    "assisted_registration_notes",
    "registered_by_cooperative_id",
    "registered_by_agent_user_id",
    "registration_method",
    "requires_assisted_support",
    "preferred_language",
    "phone_ownership",
    "farmer_id",
  ]) {
    await queryInterface.removeColumn("farmer_profiles", col);
  }
}
