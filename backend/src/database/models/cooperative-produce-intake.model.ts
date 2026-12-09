import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type IntakeStatus =
  | "draft"
  | "awaiting_confirmation"
  | "awaiting_verification"
  | "verified"
  | "rejected"
  | "disputed";

export type FarmerConfirmationStatus = "pending" | "confirmed" | "disputed";

export type ConfirmationMethod =
  | "signature"
  | "verbal"
  | "thumbprint"
  | "witnessed"
  | "other";

export type StorageArrangement = "farm_based" | "cooperative_warehouse";

export class CooperativeProduceIntake extends Model<
  InferAttributes<CooperativeProduceIntake>,
  InferCreationAttributes<CooperativeProduceIntake>
> {
  declare id: CreationOptional<string>;
  declare intake_reference: string;
  declare cooperative_id: string;
  declare farmer_id: string;
  declare recorded_by_user_id: CreationOptional<string | null>;
  declare produce_name: string;
  declare produce_category: CreationOptional<string | null>;
  declare variety: CreationOptional<string | null>;
  declare grade: CreationOptional<string | null>;
  declare declared_quantity: number;
  declare received_quantity: number;
  declare unit: string;
  declare quantity_discrepancy: CreationOptional<number | null>;
  declare discrepancy_explanation: CreationOptional<string | null>;
  declare harvest_date: CreationOptional<string | null>;
  declare intake_date: string;
  declare collection_location: CreationOptional<string | null>;
  declare storage_location: CreationOptional<string | null>;
  declare storage_arrangement: CreationOptional<StorageArrangement>;
  declare produce_condition: CreationOptional<string | null>;
  declare notes: CreationOptional<string | null>;
  declare photo_url: CreationOptional<string | null>;
  declare photo_public_id: CreationOptional<string | null>;
  declare status: CreationOptional<IntakeStatus>;
  declare farmer_confirmation_status: CreationOptional<FarmerConfirmationStatus>;
  declare farmer_confirmation_method: CreationOptional<ConfirmationMethod | null>;
  declare farmer_confirmed_at: CreationOptional<Date | null>;
  declare farmer_confirmation_notes: CreationOptional<string | null>;
  declare verified_by_user_id: CreationOptional<string | null>;
  declare verified_at: CreationOptional<Date | null>;
  declare verification_notes: CreationOptional<string | null>;
  declare rejection_reason: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

CooperativeProduceIntake.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    intake_reference: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    recorded_by_user_id: { type: DataTypes.UUID, allowNull: true },
    produce_name: { type: DataTypes.STRING(200), allowNull: false },
    produce_category: { type: DataTypes.STRING(100), allowNull: true },
    variety: { type: DataTypes.STRING(100), allowNull: true },
    grade: { type: DataTypes.STRING(50), allowNull: true },
    declared_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    received_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    quantity_discrepancy: { type: DataTypes.DECIMAL(14, 3), allowNull: true },
    discrepancy_explanation: { type: DataTypes.TEXT, allowNull: true },
    harvest_date: { type: DataTypes.DATEONLY, allowNull: true },
    intake_date: { type: DataTypes.DATEONLY, allowNull: false },
    collection_location: { type: DataTypes.STRING(300), allowNull: true },
    storage_location: { type: DataTypes.STRING(300), allowNull: true },
    storage_arrangement: {
      type: DataTypes.ENUM("farm_based", "cooperative_warehouse"),
      allowNull: false,
      defaultValue: "cooperative_warehouse",
    },
    produce_condition: { type: DataTypes.STRING(100), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    photo_url: { type: DataTypes.STRING(512), allowNull: true },
    photo_public_id: { type: DataTypes.STRING(512), allowNull: true },
    status: {
      type: DataTypes.ENUM(
        "draft",
        "awaiting_confirmation",
        "awaiting_verification",
        "verified",
        "rejected",
        "disputed",
      ),
      allowNull: false,
      defaultValue: "draft",
    },
    farmer_confirmation_status: {
      type: DataTypes.ENUM("pending", "confirmed", "disputed"),
      allowNull: false,
      defaultValue: "pending",
    },
    farmer_confirmation_method: {
      type: DataTypes.ENUM("signature", "verbal", "thumbprint", "witnessed", "other"),
      allowNull: true,
    },
    farmer_confirmed_at: { type: DataTypes.DATE, allowNull: true },
    farmer_confirmation_notes: { type: DataTypes.TEXT, allowNull: true },
    verified_by_user_id: { type: DataTypes.UUID, allowNull: true },
    verified_at: { type: DataTypes.DATE, allowNull: true },
    verification_notes: { type: DataTypes.TEXT, allowNull: true },
    rejection_reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "cooperative_produce_intakes",
    modelName: "CooperativeProduceIntake",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
