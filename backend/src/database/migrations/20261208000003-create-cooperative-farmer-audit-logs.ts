import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_farmer_audit_logs", {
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
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    action: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    previous_values: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    new_values: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ip_address: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await queryInterface.addIndex(
    "cooperative_farmer_audit_logs",
    ["cooperative_farmer_id", "created_at"],
    { name: "cooperative_farmer_audit_logs_farmer_created" },
  );
  await queryInterface.addIndex("cooperative_farmer_audit_logs", ["cooperative_id"], {
    name: "cooperative_farmer_audit_logs_coop",
  });
  await queryInterface.addIndex("cooperative_farmer_audit_logs", ["actor_user_id"], {
    name: "cooperative_farmer_audit_logs_actor",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_farmer_audit_logs");
}
