import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

/**
 * Cooperative Upgrade Phase 5 — Produce Intake
 *
 * Records a produce intake event from a cooperative-managed farmer.
 * Every intake is traceable to its source farmer and cooperative.
 */
export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_produce_intakes", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    // Unique human-readable reference e.g. INT-2026-000001
    intake_reference: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    // The cooperative-managed farmer who supplied the produce
    farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    // Staff member who recorded the intake
    recorded_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    // Produce identification
    produce_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    produce_category: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    variety: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    grade: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    // Quantities — NUMERIC(14,3) for decimal precision
    declared_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    received_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    // Discrepancy tracking
    quantity_discrepancy: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: true,
    },
    discrepancy_explanation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Dates
    harvest_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    intake_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    // Location and storage
    collection_location: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    storage_location: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    // Farm-based vs warehouse
    storage_arrangement: {
      type: DataTypes.ENUM("farm_based", "cooperative_warehouse"),
      allowNull: false,
      defaultValue: "cooperative_warehouse",
    },
    // Condition and notes
    produce_condition: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Photo stored in Cloudinary
    photo_url: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    photo_public_id: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    // Intake status
    status: {
      type: DataTypes.ENUM(
        "draft",
        "awaiting_confirmation",
        "awaiting_verification",
        "verified",
        "rejected",
        "disputed",
      ),
      allowNull: false,
      defaultValue: "draft",
    },
    // Farmer confirmation
    farmer_confirmation_status: {
      type: DataTypes.ENUM("pending", "confirmed", "disputed"),
      allowNull: false,
      defaultValue: "pending",
    },
    farmer_confirmation_method: {
      type: DataTypes.ENUM("signature", "verbal", "thumbprint", "witnessed", "other"),
      allowNull: true,
    },
    farmer_confirmed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    farmer_confirmation_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Verification
    verified_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    verified_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    verification_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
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

  await queryInterface.addIndex("cooperative_produce_intakes", ["cooperative_id"], {
    name: "idx_coop_intakes_coop_id",
  });
  await queryInterface.addIndex("cooperative_produce_intakes", ["farmer_id"], {
    name: "idx_coop_intakes_farmer_id",
  });
  await queryInterface.addIndex("cooperative_produce_intakes", ["cooperative_id", "status"], {
    name: "idx_coop_intakes_coop_status",
  });
  await queryInterface.addIndex("cooperative_produce_intakes", ["intake_date"], {
    name: "idx_coop_intakes_date",
  });
  await queryInterface.addIndex("cooperative_produce_intakes", ["cooperative_id", "intake_date"], {
    name: "idx_coop_intakes_coop_date",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_produce_intakes");
}
