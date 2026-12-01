import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.createTable("agent_invitations", {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: qi.sequelize.literal("gen_random_uuid()") },
    cooperative_id: { type: DataTypes.UUID, allowNull: false, references: { model: "cooperative_profiles", key: "id" }, onDelete: "CASCADE" },
    invited_by_user_id: { type: DataTypes.UUID, allowNull: false, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
    invited_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
    full_name: { type: DataTypes.STRING(200), allowNull: true },
    phone_number: { type: DataTypes.STRING(32), allowNull: true },
    email: { type: DataTypes.STRING(254), allowNull: true },
    message: { type: DataTypes.TEXT, allowNull: true },
    responsibilities: { type: DataTypes.TEXT, allowNull: true },
    token_hash: { type: DataTypes.STRING(128), allowNull: true },
    status: {
      type: DataTypes.ENUM("INVITED", "ACCEPTED_PENDING_APPROVAL", "ACTIVE", "REJECTED", "SUSPENDED", "REMOVED", "EXPIRED", "DECLINED"),
      allowNull: false,
      defaultValue: "INVITED",
    },
    expires_at: { type: DataTypes.DATE, allowNull: true },
    accepted_at: { type: DataTypes.DATE, allowNull: true },
    declined_at: { type: DataTypes.DATE, allowNull: true },
    approved_at: { type: DataTypes.DATE, allowNull: true },
    approved_by_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
    rejected_reason: { type: DataTypes.TEXT, allowNull: true },
    metadata: { type: DataTypes.JSONB, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });
  await qi.addIndex("agent_invitations", ["cooperative_id", "status"], { name: "agent_invitations_coop_status_idx" });
  await qi.sequelize.query(`CREATE UNIQUE INDEX IF NOT EXISTS agent_invitations_token_hash_uq ON agent_invitations(token_hash) WHERE token_hash IS NOT NULL;`);
  await qi.addIndex("agent_invitations", ["invited_user_id"], { name: "agent_invitations_invited_user_idx" });
  await qi.addIndex("agent_invitations", ["email"], { name: "agent_invitations_email_idx" });

  await qi.createTable("agent_applications", {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: qi.sequelize.literal("gen_random_uuid()") },
    cooperative_id: { type: DataTypes.UUID, allowNull: false, references: { model: "cooperative_profiles", key: "id" }, onDelete: "CASCADE" },
    agent_user_id: { type: DataTypes.UUID, allowNull: false, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
    status: { type: DataTypes.ENUM("PENDING", "APPROVED", "REJECTED"), allowNull: false, defaultValue: "PENDING" },
    message: { type: DataTypes.TEXT, allowNull: true },
    reviewed_by_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    rejection_reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });
  await qi.addIndex("agent_applications", ["cooperative_id", "status"], { name: "agent_applications_coop_status_idx" });
  await qi.addIndex("agent_applications", ["agent_user_id", "cooperative_id"], { name: "agent_applications_agent_coop_idx" });

  await qi.createTable("assisted_farmer_registrations", {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: qi.sequelize.literal("gen_random_uuid()") },
    cooperative_id: { type: DataTypes.UUID, allowNull: false, references: { model: "cooperative_profiles", key: "id" }, onDelete: "CASCADE" },
    agent_user_id: { type: DataTypes.UUID, allowNull: false, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
    farmer_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
    farmer_profile_id: { type: DataTypes.UUID, allowNull: true, references: { model: "farmer_profiles", key: "id" }, onDelete: "SET NULL" },
    status: { type: DataTypes.ENUM("PENDING_REVIEW", "APPROVED", "REJECTED"), allowNull: false, defaultValue: "PENDING_REVIEW" },
    registration_data: { type: DataTypes.JSONB, allowNull: false },
    duplicate_flags: { type: DataTypes.JSONB, allowNull: true },
    reviewed_by_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    review_notes: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  });
  await qi.addIndex("assisted_farmer_registrations", ["cooperative_id", "status"], { name: "assisted_farmer_regs_coop_status_idx" });
  await qi.addIndex("assisted_farmer_registrations", ["agent_user_id"], { name: "assisted_farmer_regs_agent_idx" });

  await qi.addColumn("farmer_agent_relationships", "assigned_by_user_id", { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" });
  await qi.addColumn("farmer_agent_relationships", "assignment_note", { type: DataTypes.TEXT, allowNull: true });
  await qi.addColumn("farmer_agent_relationships", "responsibilities", { type: DataTypes.JSONB, allowNull: true });
  await qi.addColumn("farmer_agent_relationships", "consent_required", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true });
  await qi.addColumn("farmer_agent_relationships", "consent_verified_at", { type: DataTypes.DATE, allowNull: true });
  await qi.addColumn("farmer_agent_relationships", "consent_verified_by_user_id", { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" });

  await qi.addColumn("farmer_consent_records", "recorded_by_user_id", { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" });
  await qi.addColumn("farmer_consent_records", "witness_name", { type: DataTypes.STRING(200), allowNull: true });
  await qi.addColumn("farmer_consent_records", "witness_contact", { type: DataTypes.STRING(100), allowNull: true });
  await qi.addColumn("farmer_consent_records", "witness_relationship", { type: DataTypes.STRING(100), allowNull: true });
  await qi.addColumn("farmer_consent_records", "evidence_reference", { type: DataTypes.STRING(512), allowNull: true });
  await qi.addColumn("farmer_consent_records", "language_used", { type: DataTypes.STRING(50), allowNull: true });
  await qi.addColumn("farmer_consent_records", "farmer_statement", { type: DataTypes.TEXT, allowNull: true });
  await qi.addColumn("farmer_consent_records", "verification_status", { type: DataTypes.ENUM("PENDING", "VERIFIED", "REJECTED"), allowNull: false, defaultValue: "VERIFIED" });

  await qi.addIndex("farmer_profiles", ["registered_by_cooperative_id"], { name: "farmer_profiles_registered_by_coop_idx" });
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.removeIndex("farmer_profiles", "farmer_profiles_registered_by_coop_idx").catch(() => {});
  for (const col of ["verification_status", "farmer_statement", "language_used", "evidence_reference", "witness_relationship", "witness_contact", "witness_name", "recorded_by_user_id"]) {
    await qi.removeColumn("farmer_consent_records", col).catch(() => {});
  }
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_farmer_consent_records_verification_status";').catch(() => {});
  for (const col of ["consent_verified_by_user_id", "consent_verified_at", "consent_required", "responsibilities", "assignment_note", "assigned_by_user_id"]) {
    await qi.removeColumn("farmer_agent_relationships", col).catch(() => {});
  }
  await qi.dropTable("assisted_farmer_registrations").catch(() => {});
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_assisted_farmer_registrations_status";').catch(() => {});
  await qi.dropTable("agent_applications").catch(() => {});
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_agent_applications_status";').catch(() => {});
  await qi.dropTable("agent_invitations").catch(() => {});
  await qi.sequelize.query('DROP TYPE IF EXISTS "enum_agent_invitations_status";').catch(() => {});
}
