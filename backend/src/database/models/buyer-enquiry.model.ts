import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type BuyerEnquiryStatus =
  | "new"
  | "open"
  | "responded"
  | "negotiating"
  | "converted_to_offer"
  | "converted_to_order"
  | "closed";

export class BuyerEnquiry extends Model<
  InferAttributes<BuyerEnquiry>,
  InferCreationAttributes<BuyerEnquiry>
> {
  declare id: CreationOptional<string>;
  declare enquiry_reference: string;
  declare buyer_user_id: string;
  declare cooperative_id: string;
  declare listing_id: string;
  declare conversation_id: CreationOptional<string | null>;
  declare offer_id: CreationOptional<string | null>;
  declare order_id: CreationOptional<string | null>;
  declare subject: CreationOptional<string | null>;
  declare message: string;
  declare requested_quantity: CreationOptional<number | null>;
  declare unit: CreationOptional<string | null>;
  declare preferred_price: CreationOptional<number | null>;
  declare currency: CreationOptional<string | null>;
  declare status: CreationOptional<BuyerEnquiryStatus>;
  declare responded_at: CreationOptional<Date | null>;
  declare closed_at: CreationOptional<Date | null>;
  declare closed_by_user_id: CreationOptional<string | null>;
  declare close_reason: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

BuyerEnquiry.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    enquiry_reference: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    buyer_user_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    listing_id: { type: DataTypes.UUID, allowNull: false },
    conversation_id: { type: DataTypes.UUID, allowNull: true },
    offer_id: { type: DataTypes.UUID, allowNull: true },
    order_id: { type: DataTypes.UUID, allowNull: true },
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
    closed_by_user_id: { type: DataTypes.UUID, allowNull: true },
    close_reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "buyer_enquiries",
    modelName: "BuyerEnquiry",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
