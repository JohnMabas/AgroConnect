import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

/**
 * Cooperative Upgrade Phase 6 — Listing Allocation & Farmer Traceability Tables
 *
 * cooperative_listing_allocations
 *   One row per inventory batch allocated to a cooperative produce_listing.
 *   Tracks how much of a batch is committed to the listing.
 *
 * listing_farmer_contributions
 *   One row per farmer contribution within a listing allocation.
 *   Preserves the per-farmer share of the listed quantity and the
 *   farmer's agreed selling terms.
 *
 * farmer_selling_authorizations
 *   Records the farmer's consent to allow the cooperative to sell
 *   their produce at agreed terms.  One row per farmer per listing.
 */
export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {

  // ── cooperative_listing_allocations ─────────────────────────────────────────
  await queryInterface.createTable("cooperative_listing_allocations", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    listing_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "produce_listings", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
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
    // The farmer who owns this batch (denormalised for fast traceability queries)
    farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    // How much of the batch is allocated to this listing
    allocated_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    // Running sold quantity within this allocation (updated as orders are fulfilled)
    sold_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM("active", "released", "exhausted"),
      allowNull: false,
      defaultValue: "active",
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

  await queryInterface.addIndex("cooperative_listing_allocations", ["listing_id"], {
    name: "idx_cla_listing_id",
  });
  await queryInterface.addIndex("cooperative_listing_allocations", ["batch_id"], {
    name: "idx_cla_batch_id",
  });
  await queryInterface.addIndex("cooperative_listing_allocations", ["cooperative_id"], {
    name: "idx_cla_coop_id",
  });
  await queryInterface.addIndex("cooperative_listing_allocations", ["farmer_id"], {
    name: "idx_cla_farmer_id",
  });
  // Unique: a batch can only be allocated once per listing
  await queryInterface.addIndex(
    "cooperative_listing_allocations",
    ["listing_id", "batch_id"],
    { name: "idx_cla_listing_batch_unique", unique: true },
  );

  // ── listing_farmer_contributions ─────────────────────────────────────────────
  await queryInterface.createTable("listing_farmer_contributions", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    listing_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "produce_listings", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    allocation_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_listing_allocations", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    batch_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    // Human-readable farmer reference for audit display
    farmer_display_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    farmer_internal_id: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    // Farmer's contributed quantity and agreed terms
    contributed_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    // Farmer-agreed minimum proceeds per unit
    agreed_price_per_unit: {
      type: DataTypes.DECIMAL(18, 2),
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "NGN",
    },
    // Pricing model for transparency
    pricing_model: {
      type: DataTypes.ENUM("commission", "agreed_margin", "fixed"),
      allowNull: false,
      defaultValue: "fixed",
    },
    cooperative_commission_per_unit: {
      type: DataTypes.DECIMAL(18, 2),
      allowNull: true,
    },
    // Running sold quantity attributable to this farmer
    sold_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
      defaultValue: 0,
    },
    authorization_id: {
      type: DataTypes.UUID,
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

  await queryInterface.addIndex("listing_farmer_contributions", ["listing_id"], {
    name: "idx_lfc_listing_id",
  });
  await queryInterface.addIndex("listing_farmer_contributions", ["farmer_id"], {
    name: "idx_lfc_farmer_id",
  });
  await queryInterface.addIndex("listing_farmer_contributions", ["allocation_id"], {
    name: "idx_lfc_allocation_id",
  });
  await queryInterface.addIndex("listing_farmer_contributions", ["cooperative_id"], {
    name: "idx_lfc_coop_id",
  });

  // ── farmer_selling_authorizations ─────────────────────────────────────────────
  await queryInterface.createTable("farmer_selling_authorizations", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    listing_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "produce_listings", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_managed_farmers", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    // Who captured the authorization
    captured_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    // Quantity the farmer authorized to sell
    authorized_quantity: {
      type: DataTypes.DECIMAL(14, 3),
      allowNull: false,
    },
    unit: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    // Agreed minimum price the farmer consents to
    agreed_min_price_per_unit: {
      type: DataTypes.DECIMAL(18, 2),
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "NGN",
    },
    authorization_method: {
      type: DataTypes.ENUM("verbal", "signature", "thumbprint", "witnessed", "other"),
      allowNull: false,
      defaultValue: "verbal",
    },
    authorized_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    // Authorizations can be revoked
    status: {
      type: DataTypes.ENUM("active", "revoked", "expired"),
      allowNull: false,
      defaultValue: "active",
    },
    expiry_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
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

  // A farmer can only have one active authorization per listing
  await queryInterface.addIndex(
    "farmer_selling_authorizations",
    ["listing_id", "farmer_id"],
    { name: "idx_fsa_listing_farmer_unique", unique: true },
  );
  await queryInterface.addIndex("farmer_selling_authorizations", ["farmer_id"], {
    name: "idx_fsa_farmer_id",
  });
  await queryInterface.addIndex("farmer_selling_authorizations", ["cooperative_id"], {
    name: "idx_fsa_coop_id",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("farmer_selling_authorizations");
  await queryInterface.dropTable("listing_farmer_contributions");
  await queryInterface.dropTable("cooperative_listing_allocations");
}
