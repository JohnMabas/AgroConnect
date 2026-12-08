import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  // Append-only audit table — no foreign keys so records survive cooperative/staff/user deletion.
  await queryInterface.createTable("cooperative_staff_audit_log", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      comment:
        "No FK — keep audit records even if the cooperative is deleted.",
    },
    staff_id: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: "No FK — keep audit records even if the staff row is deleted.",
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: "No FK — keep audit records even if the user is deleted.",
    },
    action: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    previous_value: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    new_value: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await queryInterface.addIndex(
    "cooperative_staff_audit_log",
    ["cooperative_id"],
    { name: "idx_coop_staff_audit_coop_id" },
  );
  await queryInterface.addIndex(
    "cooperative_staff_audit_log",
    ["staff_id"],
    { name: "idx_coop_staff_audit_staff_id" },
  );
  await queryInterface.addIndex(
    "cooperative_staff_audit_log",
    ["actor_user_id"],
    { name: "idx_coop_staff_audit_actor" },
  );
  await queryInterface.addIndex(
    "cooperative_staff_audit_log",
    ["cooperative_id", "created_at"],
    { name: "idx_coop_staff_audit_coop_time" },
  );
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_staff_audit_log");
}
