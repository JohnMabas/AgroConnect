import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.sequelize.transaction(async (transaction) => {
    // Offers: link to cooperative seller (nullable, preserves farmer flow)
    await qi.addColumn("offers", "cooperative_id", {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "RESTRICT",
    }, { transaction });
    await qi.addIndex("offers", ["cooperative_id"], { name: "offers_cooperative_idx", transaction });

    // Orders: link to cooperative seller + allocation snapshot metadata
    await qi.addColumn("orders", "cooperative_id", {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "RESTRICT",
    }, { transaction });
    await qi.addColumn("orders", "seller_type", {
      type: DataTypes.ENUM("INDIVIDUAL_FARMER", "COOPERATIVE"),
      allowNull: false,
      defaultValue: "INDIVIDUAL_FARMER",
    }, { transaction });
    await qi.addColumn("orders", "pricing_snapshot", {
      type: DataTypes.JSONB,
      allowNull: true,
    }, { transaction });
    await qi.addIndex("orders", ["cooperative_id"], { name: "orders_cooperative_idx", transaction });
    await qi.addIndex("orders", ["seller_type"], { name: "orders_seller_type_idx", transaction });

    // Per-farmer allocation for cooperative orders (also usable for audit)
    await qi.createTable("order_farmer_allocations", {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        allowNull: false,
        defaultValue: qi.sequelize.literal("gen_random_uuid()"),
      },
      order_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "orders", key: "id" },
        onDelete: "CASCADE",
      },
      order_item_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: "order_items", key: "id" },
        onDelete: "CASCADE",
      },
      cooperative_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "cooperative_profiles", key: "id" },
        onDelete: "RESTRICT",
      },
      listing_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "produce_listings", key: "id" },
        onDelete: "RESTRICT",
      },
      contribution_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "listing_farmer_contributions", key: "id" },
        onDelete: "RESTRICT",
      },
      allocation_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "cooperative_listing_allocations", key: "id" },
        onDelete: "RESTRICT",
      },
      batch_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "cooperative_inventory_batches", key: "id" },
        onDelete: "RESTRICT",
      },
      farmer_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: "cooperative_managed_farmers", key: "id" },
        onDelete: "RESTRICT",
      },
      farmer_display_name: {
        type: DataTypes.STRING(200),
        allowNull: false,
      },
      farmer_internal_id: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      quantity: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
      },
      unit: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      unit_price: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
      },
      line_total: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: false,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "NGN",
      },
      agreed_farmer_price_per_unit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: true,
      },
      pricing_model: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      cooperative_commission_per_unit: {
        type: DataTypes.DECIMAL(18, 2),
        allowNull: true,
      },
      authorization_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: "farmer_selling_authorizations", key: "id" },
        onDelete: "SET NULL",
      },
      status: {
        type: DataTypes.ENUM("reserved", "released", "fulfilled", "cancelled"),
        allowNull: false,
        defaultValue: "reserved",
      },
      released_at: { type: DataTypes.DATE, allowNull: true },
      release_reason: { type: DataTypes.TEXT, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { transaction });

    await qi.addIndex("order_farmer_allocations", ["order_id"], { name: "ofa_order_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["cooperative_id"], { name: "ofa_coop_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["listing_id"], { name: "ofa_listing_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["contribution_id"], { name: "ofa_contribution_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["batch_id"], { name: "ofa_batch_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["farmer_id"], { name: "ofa_farmer_idx", transaction });
    await qi.addIndex("order_farmer_allocations", ["order_id", "contribution_id"], { name: "ofa_order_contribution_idx", transaction });
    await qi.addConstraint("order_farmer_allocations", {
      fields: ["quantity"],
      type: "check",
      name: "ofa_quantity_positive",
      where: qi.sequelize.literal("quantity > 0"),
      transaction,
    });
  });
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.dropTable("order_farmer_allocations", { transaction });
    await qi.removeIndex("orders", "orders_seller_type_idx", { transaction }).catch(() => undefined);
    await qi.removeIndex("orders", "orders_cooperative_idx", { transaction }).catch(() => undefined);
    await qi.removeColumn("orders", "pricing_snapshot", { transaction });
    await qi.removeColumn("orders", "seller_type", { transaction });
    await qi.removeColumn("orders", "cooperative_id", { transaction });
    await qi.sequelize.query('DROP TYPE IF EXISTS "enum_orders_seller_type";', { transaction });
    await qi.sequelize.query('DROP TYPE IF EXISTS "enum_order_farmer_allocations_status";', { transaction });
    await qi.removeIndex("offers", "offers_cooperative_idx", { transaction }).catch(() => undefined);
    await qi.removeColumn("offers", "cooperative_id", { transaction });
  });
}
