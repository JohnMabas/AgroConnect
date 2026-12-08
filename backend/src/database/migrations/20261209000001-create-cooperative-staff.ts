import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_staff", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    invited_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    full_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(254),
      allowNull: true,
    },
    phone_number: {
      type: DataTypes.STRING(32),
      allowNull: true,
    },
    staff_role: {
      type: DataTypes.ENUM(
        "cooperative_admin",
        "farmer_registration_officer",
        "produce_inventory_officer",
        "sales_marketplace_officer",
        "finance_officer",
        "delivery_officer",
      ),
      allowNull: false,
      defaultValue: "farmer_registration_officer",
    },
    custom_permissions: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        "pending_invitation",
        "active",
        "suspended",
        "deactivated",
      ),
      allowNull: false,
      defaultValue: "pending_invitation",
    },
    invitation_token_hash: {
      type: DataTypes.STRING(128),
      allowNull: true,
    },
    invitation_expires_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    invitation_accepted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    invitation_sent_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    suspension_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    suspended_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deactivated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deactivated_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    last_login_at: {
      type: DataTypes.DATE,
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

  // Basic indexes
  await queryInterface.addIndex("cooperative_staff", ["cooperative_id"], {
    name: "idx_cooperative_staff_coop_id",
  });
  await queryInterface.addIndex("cooperative_staff", ["user_id"], {
    name: "idx_cooperative_staff_user_id",
  });
  await queryInterface.addIndex(
    "cooperative_staff",
    ["cooperative_id", "status"],
    { name: "idx_cooperative_staff_coop_status" },
  );
  await queryInterface.addIndex(
    "cooperative_staff",
    ["invitation_token_hash"],
    { name: "idx_cooperative_staff_token_hash" },
  );

  // Partial unique index: one active/pending membership per user per coop
  await queryInterface.sequelize.query(`
    CREATE UNIQUE INDEX idx_cooperative_staff_unique_user_coop
    ON cooperative_staff (cooperative_id, user_id)
    WHERE user_id IS NOT NULL
  `);
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_staff");
}
