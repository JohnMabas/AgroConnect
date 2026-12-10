import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

/**
 * Cooperative Upgrade Phase 6 — Unified Marketplace Integration
 *
 * Extends produce_listings with two columns so the same table serves
 * both individual-farmer and cooperative-managed listings:
 *
 *   seller_type   ENUM('INDIVIDUAL_FARMER', 'COOPERATIVE')  default 'INDIVIDUAL_FARMER'
 *   cooperative_id  UUID  nullable FK → cooperative_profiles.id
 *
 * Individual farmer listings keep seller_type = 'INDIVIDUAL_FARMER' and
 * cooperative_id = NULL.  Cooperative listings set seller_type = 'COOPERATIVE'
 * and populate cooperative_id.  The existing farmer_user_id column is reused
 * for cooperative listings as the user account of the cooperative owner/rep
 * who created the listing (required for the existing uniqueness / ownership
 * checks in the listings service).
 */
export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  // seller_type distinguishes individual vs cooperative listings
  await queryInterface.addColumn("produce_listings", "seller_type", {
    type: DataTypes.ENUM("INDIVIDUAL_FARMER", "COOPERATIVE"),
    allowNull: false,
    defaultValue: "INDIVIDUAL_FARMER",
  });

  // cooperative_id — only set when seller_type = 'COOPERATIVE'
  await queryInterface.addColumn("produce_listings", "cooperative_id", {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: "cooperative_profiles", key: "id" },
    onDelete: "RESTRICT",
    onUpdate: "CASCADE",
  });

  // Index to filter cooperative listings efficiently
  await queryInterface.addIndex("produce_listings", ["cooperative_id"], {
    name: "idx_produce_listings_cooperative_id",
    where: { cooperative_id: { [Symbol.for("ne")]: null } } as never,
  });

  await queryInterface.addIndex("produce_listings", ["seller_type"], {
    name: "idx_produce_listings_seller_type",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.removeIndex("produce_listings", "idx_produce_listings_seller_type");
  await queryInterface.removeIndex("produce_listings", "idx_produce_listings_cooperative_id");
  await queryInterface.removeColumn("produce_listings", "cooperative_id");
  await queryInterface.removeColumn("produce_listings", "seller_type");
  // Drop the ENUM type added by addColumn
  await queryInterface.sequelize.query(
    `DROP TYPE IF EXISTS "enum_produce_listings_seller_type"`,
  );
}
