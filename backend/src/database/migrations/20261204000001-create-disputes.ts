import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  // ── disputes ────────────────────────────────────────────────────────────
  await qi.createTable("disputes", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    dispute_number: {
      type: DataTypes.STRING(40),
      allowNull: false,
      unique: true,
    },
    order_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "orders", key: "id" },
      onDelete: "RESTRICT",
    },
    opened_by_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "RESTRICT",
    },
    respondent_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "RESTRICT",
    },
    transporter_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
    },
    category: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    occurred_at: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    requested_resolution: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "opened",
    },
    priority: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "normal",
    },
    assigned_admin_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
    },
    resolution_summary: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    resolved_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    closed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await qi.addIndex("disputes", ["order_id"]);
  await qi.addIndex("disputes", ["opened_by_user_id"]);
  await qi.addIndex("disputes", ["respondent_user_id"]);
  await qi.addIndex("disputes", ["transporter_user_id"]);
  await qi.addIndex("disputes", ["status"]);
  await qi.addIndex("disputes", ["assigned_admin_user_id"]);
  await qi.addIndex("disputes", ["opened_by_user_id", "status"]);
  await qi.addIndex("disputes", ["respondent_user_id", "status"]);

  // ── dispute_evidence ─────────────────────────────────────────────────────
  await qi.createTable("dispute_evidence", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    dispute_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "disputes", key: "id" },
      onDelete: "CASCADE",
    },
    uploaded_by_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "RESTRICT",
    },
    file_reference: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    original_file_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    mime_type: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    file_size_bytes: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    checksum_sha256: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await qi.addIndex("dispute_evidence", ["dispute_id"]);
  await qi.addIndex("dispute_evidence", ["uploaded_by_user_id"]);

  // ── dispute_messages ──────────────────────────────────────────────────────
  await qi.createTable("dispute_messages", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    dispute_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "disputes", key: "id" },
      onDelete: "CASCADE",
    },
    sender_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "RESTRICT",
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    is_internal_note: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await qi.addIndex("dispute_messages", ["dispute_id", "created_at"]);
  await qi.addIndex("dispute_messages", ["sender_user_id"]);

  // ── dispute_status_history ────────────────────────────────────────────────
  await qi.createTable("dispute_status_history", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    dispute_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "disputes", key: "id" },
      onDelete: "CASCADE",
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
    },
    previous_status: {
      type: DataTypes.STRING(40),
      allowNull: false,
    },
    new_status: {
      type: DataTypes.STRING(40),
      allowNull: false,
    },
    note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await qi.addIndex("dispute_status_history", ["dispute_id", "created_at"]);

  // ── dispute_resolutions ───────────────────────────────────────────────────
  await qi.createTable("dispute_resolutions", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    dispute_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "disputes", key: "id" },
      onDelete: "CASCADE",
    },
    proposed_by_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "RESTRICT",
    },
    outcome: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    summary: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    refund_amount_minor: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    refund_currency: {
      type: DataTypes.STRING(3),
      allowNull: true,
    },
    requires_buyer_acceptance: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    accepted_by_buyer_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    rejected_by_buyer_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    rejection_note: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    processed_refund_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "refunds", key: "id" },
      onDelete: "SET NULL",
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  });

  await qi.addIndex("dispute_resolutions", ["dispute_id"]);
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.dropTable("dispute_resolutions");
  await qi.dropTable("dispute_status_history");
  await qi.dropTable("dispute_messages");
  await qi.dropTable("dispute_evidence");
  await qi.dropTable("disputes");
}
