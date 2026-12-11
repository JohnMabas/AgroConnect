import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.createTable("buyer_enquiries", {
      id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: qi.sequelize.literal("gen_random_uuid()") },
      enquiry_reference: { type: DataTypes.STRING(40), allowNull: false, unique: true },
      buyer_user_id: { type: DataTypes.UUID, allowNull: false, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
      cooperative_id: { type: DataTypes.UUID, allowNull: false, references: { model: "cooperative_profiles", key: "id" }, onDelete: "RESTRICT" },
      listing_id: { type: DataTypes.UUID, allowNull: false, references: { model: "produce_listings", key: "id" }, onDelete: "RESTRICT" },
      conversation_id: { type: DataTypes.UUID, allowNull: true, references: { model: "conversations", key: "id" }, onDelete: "SET NULL" },
      offer_id: { type: DataTypes.UUID, allowNull: true, references: { model: "offers", key: "id" }, onDelete: "SET NULL" },
      order_id: { type: DataTypes.UUID, allowNull: true, references: { model: "orders", key: "id" }, onDelete: "SET NULL" },
      subject: { type: DataTypes.STRING(200), allowNull: true },
      message: { type: DataTypes.TEXT, allowNull: false },
      requested_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: true },
      unit: { type: DataTypes.STRING(30), allowNull: true },
      preferred_price: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
      currency: { type: DataTypes.STRING(10), allowNull: true },
      status: {
        type: DataTypes.ENUM("new", "open", "responded", "negotiating", "converted_to_offer", "converted_to_order", "closed"),
        allowNull: false,
        defaultValue: "new",
      },
      responded_at: { type: DataTypes.DATE, allowNull: true },
      closed_at: { type: DataTypes.DATE, allowNull: true },
      closed_by_user_id: { type: DataTypes.UUID, allowNull: true, references: { model: "users", key: "id" }, onDelete: "SET NULL" },
      close_reason: { type: DataTypes.TEXT, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    }, { transaction });
    await qi.addIndex("buyer_enquiries", ["buyer_user_id"], { name: "buyer_enquiries_buyer_idx", transaction });
    await qi.addIndex("buyer_enquiries", ["cooperative_id"], { name: "buyer_enquiries_coop_idx", transaction });
    await qi.addIndex("buyer_enquiries", ["listing_id"], { name: "buyer_enquiries_listing_idx", transaction });
    await qi.addIndex("buyer_enquiries", ["conversation_id"], { name: "buyer_enquiries_conversation_idx", transaction });
    await qi.addIndex("buyer_enquiries", ["status"], { name: "buyer_enquiries_status_idx", transaction });
    await qi.addIndex("buyer_enquiries", ["created_at"], { name: "buyer_enquiries_created_idx", transaction });
  });
}

export async function down({ context: qi }: MigrationParams<QueryInterface>): Promise<void> {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.dropTable("buyer_enquiries", { transaction });
    await qi.sequelize.query('DROP TYPE IF EXISTS "enum_buyer_enquiries_status";', { transaction });
  });
}
