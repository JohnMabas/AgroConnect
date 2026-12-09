import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

/**
 * Cooperative Upgrade Phase 5 — Inventory Batches
 *
 * One inventory batch is created per verified intake.
 * Each batch maintains running quantity totals and links back to the
 * originating intake and farmer — the primary traceability anchor.
 */
export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_inventory_batches", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    batch_reference: {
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
    // Farmer traceability — never nullable
    farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    intake_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_produce_intakes", key: "id" },
      onDelete: "RESTRICT",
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
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    // Running quantity totals — always: total = available + reserved + sold + damaged + rejected
    total_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    available_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    reserved_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    sold_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    damaged_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    rejected_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    // Status
    status: {
      type: DataTypes.ENUM("active", "depleted", "closed"),
      allowNull: false,
      defaultValue: "active",
    },
    // Storage
    storage_location: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    storage_arrangement: {
      type: DataTypes.ENUM("farm_based", "cooperative_warehouse"),
      allowNull: false,
      defaultValue: "cooperative_warehouse",
    },
    harvest_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    intake_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    notes: {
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

  // Check: quantities must be non-negative and sum correctly
  await queryInterface.sequelize.query(`
    ALTER TABLE cooperative_inventory_batches
      ADD CONSTRAINT chk_cib_quantities_non_negative
        CHECK (
          total_quantity >= 0 AND
          available_quantity >= 0 AND
          reserved_quantity >= 0 AND
          sold_quantity >= 0 AND
          damaged_quantity >= 0 AND
          rejected_quantity >= 0
        ),
      ADD CONSTRAINT chk_cib_quantity_invariant
        CHECK (
          total_quantity >= available_quantity + reserved_quantity + sold_quantity + damaged_quantity + rejected_quantity
        )
  `);

  await queryInterface.addIndex("cooperative_inventory_batches", ["cooperative_id"], {
    name: "idx_cib_coop_id",
  });
  await queryInterface.addIndex("cooperative_inventory_batches", ["farmer_id"], {
    name: "idx_cib_farmer_id",
  });
  await queryInterface.addIndex("cooperative_inventory_batches", ["intake_id"], {
    name: "idx_cib_intake_id",
  });
  await queryInterface.addIndex("cooperative_inventory_batches", ["cooperative_id", "status"], {
    name: "idx_cib_coop_status",
  });
  await queryInterface.addIndex("cooperative_inventory_batches", ["cooperative_id", "produce_name"], {
    name: "idx_cib_coop_produce",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_inventory_batches");
}
