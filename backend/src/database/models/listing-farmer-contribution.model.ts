import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type PricingModel = "commission" | "agreed_margin" | "fixed";

export class ListingFarmerContribution extends Model<
  InferAttributes<ListingFarmerContribution>,
  InferCreationAttributes<ListingFarmerContribution>
> {
  declare id: CreationOptional<string>;
  declare listing_id: string;
  declare allocation_id: string;
  declare batch_id: string;
  declare cooperative_id: string;
  declare farmer_id: string;
  declare farmer_display_name: string;
  declare farmer_internal_id: string;
  declare contributed_quantity: number;
  declare unit: string;
  declare agreed_price_per_unit: CreationOptional<number | null>;
  declare currency: CreationOptional<string>;
  declare pricing_model: CreationOptional<PricingModel>;
  declare cooperative_commission_per_unit: CreationOptional<number | null>;
  declare sold_quantity: CreationOptional<number>;
  declare authorization_id: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

ListingFarmerContribution.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    listing_id: { type: DataTypes.UUID, allowNull: false },
    allocation_id: { type: DataTypes.UUID, allowNull: false },
    batch_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    farmer_display_name: { type: DataTypes.STRING(200), allowNull: false },
    farmer_internal_id: { type: DataTypes.STRING(20), allowNull: false },
    contributed_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    agreed_price_per_unit: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "NGN" },
    pricing_model: {
      type: DataTypes.ENUM("commission", "agreed_margin", "fixed"),
      allowNull: false,
      defaultValue: "fixed",
    },
    cooperative_commission_per_unit: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    sold_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    authorization_id: { type: DataTypes.UUID, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "listing_farmer_contributions",
    modelName: "ListingFarmerContribution",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
