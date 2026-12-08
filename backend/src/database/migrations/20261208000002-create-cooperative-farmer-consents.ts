import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_farmer_consents", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    cooperative_farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    recorded_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    consent_given: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    consent_method: {
      type: DataTypes.ENUM("signature", "verbal", "thumbprint", "witnessed", "other"),
      allowNull: false,
    },
    consent_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    language_used: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "en",
    },
    consent_terms_version: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    witness_name: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    witness_contact: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    evidence_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    consent_withdrawn: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    withdrawn_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    withdrawn_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    withdrawal_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await queryInterface.addIndex(
    "cooperative_farmer_consents",
    ["cooperative_farmer_id", "consent_given"],
    { name: "cooperative_farmer_consents_farmer_given" },
  );
  await queryInterface.addIndex("cooperative_farmer_consents", ["cooperative_id"], {
    name: "cooperative_farmer_consents_coop",
  });
  await queryInterface.addIndex("cooperative_farmer_consents", ["recorded_by_user_id"], {
    name: "cooperative_farmer_consents_recorded_by",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_farmer_consents");
}
