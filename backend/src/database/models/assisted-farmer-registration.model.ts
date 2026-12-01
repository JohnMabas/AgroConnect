import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../sequelize.js";

export type AssistedFarmerRegistrationStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export class AssistedFarmerRegistration extends Model<InferAttributes<AssistedFarmerRegistration>, InferCreationAttributes<AssistedFarmerRegistration>> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare agent_user_id: string;
  declare farmer_user_id: CreationOptional<string | null>;
  declare farmer_profile_id: CreationOptional<string | null>;
  declare status: CreationOptional<AssistedFarmerRegistrationStatus>;
  declare registration_data: Record<string, unknown>;
  declare duplicate_flags: CreationOptional<Record<string, unknown> | null>;
  declare reviewed_by_user_id: CreationOptional<string | null>;
  declare reviewed_at: CreationOptional<Date | null>;
  declare review_notes: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

AssistedFarmerRegistration.init({
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  cooperative_id: { type: DataTypes.UUID, allowNull: false },
  agent_user_id: { type: DataTypes.UUID, allowNull: false },
  farmer_user_id: { type: DataTypes.UUID, allowNull: true },
  farmer_profile_id: { type: DataTypes.UUID, allowNull: true },
  status: { type: DataTypes.ENUM("PENDING_REVIEW", "APPROVED", "REJECTED"), allowNull: false, defaultValue: "PENDING_REVIEW" },
  registration_data: { type: DataTypes.JSONB, allowNull: false },
  duplicate_flags: { type: DataTypes.JSONB, allowNull: true },
  reviewed_by_user_id: { type: DataTypes.UUID, allowNull: true },
  reviewed_at: { type: DataTypes.DATE, allowNull: true },
  review_notes: { type: DataTypes.TEXT, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "assisted_farmer_registrations", modelName: "AssistedFarmerRegistration", underscored: true, timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });
