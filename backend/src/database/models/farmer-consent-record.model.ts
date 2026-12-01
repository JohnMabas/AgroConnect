import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export class FarmerConsentRecord extends Model<
  InferAttributes<FarmerConsentRecord>,
  InferCreationAttributes<FarmerConsentRecord>
> {
  declare id: CreationOptional<string>;
  declare relationship_id: string;
  declare farmer_user_id: string;
  declare agent_user_id: string;
  declare cooperative_id: string;
  declare action: string;
  declare method: string;
  declare ip_address: CreationOptional<string | null>;
  declare user_agent: CreationOptional<string | null>;
  declare metadata: CreationOptional<Record<string, unknown> | null>;
  declare recorded_by_user_id: CreationOptional<string | null>;
  declare witness_name: CreationOptional<string | null>;
  declare witness_contact: CreationOptional<string | null>;
  declare witness_relationship: CreationOptional<string | null>;
  declare evidence_reference: CreationOptional<string | null>;
  declare language_used: CreationOptional<string | null>;
  declare farmer_statement: CreationOptional<string | null>;
  declare verification_status: CreationOptional<"PENDING" | "VERIFIED" | "REJECTED">;
  declare created_at: CreationOptional<Date>;
}

FarmerConsentRecord.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    relationship_id: { type: DataTypes.UUID, allowNull: false },
    farmer_user_id: { type: DataTypes.UUID, allowNull: false },
    agent_user_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    action: { type: DataTypes.STRING(60), allowNull: false },
    method: { type: DataTypes.STRING(40), allowNull: false },
    ip_address: { type: DataTypes.STRING(64), allowNull: true },
    user_agent: { type: DataTypes.TEXT, allowNull: true },
    metadata: { type: DataTypes.JSONB, allowNull: true },
    recorded_by_user_id: { type: DataTypes.UUID, allowNull: true },
    witness_name: { type: DataTypes.STRING(200), allowNull: true },
    witness_contact: { type: DataTypes.STRING(100), allowNull: true },
    witness_relationship: { type: DataTypes.STRING(100), allowNull: true },
    evidence_reference: { type: DataTypes.STRING(512), allowNull: true },
    language_used: { type: DataTypes.STRING(50), allowNull: true },
    farmer_statement: { type: DataTypes.TEXT, allowNull: true },
    verification_status: { type: DataTypes.ENUM("PENDING", "VERIFIED", "REJECTED"), allowNull: false, defaultValue: "VERIFIED" },
    created_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "farmer_consent_records",
    modelName: "FarmerConsentRecord",
    underscored: true,
    timestamps: false,
  },
);
