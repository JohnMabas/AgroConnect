import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

/**
 * Cooperative Upgrade Phase 5 — Inventory Movements & Quality Inspections
 *
 * inventory_movements: append-only ledger of every quantity change on a batch.
 * produce_quality_inspections: quality/condition records linked to an intake or batch.
 */
export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  // ── Inventory movements ledger ──────────────────────────────────────────────
  await queryInterface.createTable("inventory_movements", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    batch_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_inventory_batches", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    movement_type: {
      type: DataTypes.ENUM(
        "intake",
        "adjustment_add",
        "adjustment_remove",
        "mark_damaged",
        "mark_rejected",
        "reserve",
        "release_reserve",
        "sell",
        "return",
      ),
      allowNull: false,
    },
    quantity_change: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    previous_available: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    new_available: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reference_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    reference_type: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await queryInterface.addIndex("inventory_movements", ["batch_id"], {
    name: "idx_inv_mov_batch_id",
  });
  await queryInterface.addIndex("inventory_movements", ["cooperative_id"], {
    name: "idx_inv_mov_coop_id",
  });
  await queryInterface.addIndex("inventory_movements", ["batch_id", "created_at"], {
    name: "idx_inv_mov_batch_time",
  });

  // ── Produce quality inspections ─────────────────────────────────────────────
  await queryInterface.createTable("produce_quality_inspections", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    intake_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_produce_intakes", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    batch_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "cooperative_inventory_batches", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    inspector_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    inspection_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    grade: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    quality_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    condition: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    moisture_level: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    visible_damage: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    contamination_concerns: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    inspection_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    result: {
      type: DataTypes.ENUM("passed", "failed", "conditional"),
      allowNull: false,
      defaultValue: "passed",
    },
    photo_url: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    photo_public_id: {
      type: DataTypes.STRING(512),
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

  await queryInterface.addIndex("produce_quality_inspections", ["intake_id"], {
    name: "idx_pqi_intake_id",
  });
  await queryInterface.addIndex("produce_quality_inspections", ["batch_id"], {
    name: "idx_pqi_batch_id",
  });
  await queryInterface.addIndex("produce_quality_inspections", ["cooperative_id"], {
    name: "idx_pqi_coop_id",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("produce_quality_inspections");
  await queryInterface.dropTable("inventory_movements");
}
