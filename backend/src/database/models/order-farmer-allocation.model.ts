import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type OrderFarmerAllocationStatus = "reserved" | "released" | "fulfilled" | "cancelled";

export class OrderFarmerAllocation extends Model<
  InferAttributes<OrderFarmerAllocation>,
  InferCreationAttributes<OrderFarmerAllocation>
> {
  declare id: CreationOptional<string>;
  declare order_id: string;
  declare order_item_id: CreationOptional<string | null>;
  declare cooperative_id: string;
  declare listing_id: string;
  declare contribution_id: string;
  declare allocation_id: string;
  declare batch_id: string;
  declare farmer_id: string;
  declare farmer_display_name: string;
  declare farmer_internal_id: string;
  declare quantity: number;
  declare unit: string;
  declare unit_price: number;
  declare line_total: number;
  declare currency: CreationOptional<string>;
  declare agreed_farmer_price_per_unit: CreationOptional<number | null>;
  declare pricing_model: CreationOptional<string | null>;
  declare cooperative_commission_per_unit: CreationOptional<number | null>;
  declare authorization_id: CreationOptional<string | null>;
  declare status: CreationOptional<OrderFarmerAllocationStatus>;
  declare released_at: CreationOptional<Date | null>;
  declare release_reason: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

OrderFarmerAllocation.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    order_id: { type: DataTypes.UUID, allowNull: false },
    order_item_id: { type: DataTypes.UUID, allowNull: true },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    listing_id: { type: DataTypes.UUID, allowNull: false },
    contribution_id: { type: DataTypes.UUID, allowNull: false },
    allocation_id: { type: DataTypes.UUID, allowNull: false },
    batch_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    farmer_display_name: { type: DataTypes.STRING(200), allowNull: false },
    farmer_internal_id: { type: DataTypes.STRING(20), allowNull: false },
    quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    unit_price: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    line_total: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "NGN" },
    agreed_farmer_price_per_unit: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    pricing_model: { type: DataTypes.STRING(30), allowNull: true },
    cooperative_commission_per_unit: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    authorization_id: { type: DataTypes.UUID, allowNull: true },
    status: {
      type: DataTypes.ENUM("reserved", "released", "fulfilled", "cancelled"),
      allowNull: false,
      defaultValue: "reserved",
    },
    released_at: { type: DataTypes.DATE, allowNull: true },
    release_reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "order_farmer_allocations",
    modelName: "OrderFarmerAllocation",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
