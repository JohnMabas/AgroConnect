import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type AuthorizationStatus = "active" | "revoked" | "expired";
export type AuthorizationMethod = "verbal" | "signature" | "thumbprint" | "witnessed" | "other";

export class FarmerSellingAuthorization extends Model<
  InferAttributes<FarmerSellingAuthorization>,
  InferCreationAttributes<FarmerSellingAuthorization>
> {
  declare id: CreationOptional<string>;
  declare listing_id: string;
  declare farmer_id: string;
  declare cooperative_id: string;
  declare captured_by_user_id: CreationOptional<string | null>;
  declare authorized_quantity: number;
  declare unit: string;
  declare agreed_min_price_per_unit: CreationOptional<number | null>;
  declare currency: CreationOptional<string>;
  declare authorization_method: CreationOptional<AuthorizationMethod>;
  declare authorized_at: Date;
  declare status: CreationOptional<AuthorizationStatus>;
  declare expiry_date: CreationOptional<string | null>;
  declare notes: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

FarmerSellingAuthorization.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    listing_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    captured_by_user_id: { type: DataTypes.UUID, allowNull: true },
    authorized_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    agreed_min_price_per_unit: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "NGN" },
    authorization_method: {
      type: DataTypes.ENUM("verbal", "signature", "thumbprint", "witnessed", "other"),
      allowNull: false,
      defaultValue: "verbal",
    },
    authorized_at: { type: DataTypes.DATE, allowNull: false },
    status: {
      type: DataTypes.ENUM("active", "revoked", "expired"),
      allowNull: false,
      defaultValue: "active",
    },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "farmer_selling_authorizations",
    modelName: "FarmerSellingAuthorization",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
