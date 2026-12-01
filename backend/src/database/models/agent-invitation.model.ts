import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../sequelize.js";

export type AgentInvitationStatus = "INVITED" | "ACCEPTED_PENDING_APPROVAL" | "ACTIVE" | "REJECTED" | "SUSPENDED" | "REMOVED" | "EXPIRED" | "DECLINED";

export class AgentInvitation extends Model<InferAttributes<AgentInvitation>, InferCreationAttributes<AgentInvitation>> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare invited_by_user_id: string;
  declare invited_user_id: CreationOptional<string | null>;
  declare full_name: CreationOptional<string | null>;
  declare phone_number: CreationOptional<string | null>;
  declare email: CreationOptional<string | null>;
  declare message: CreationOptional<string | null>;
  declare responsibilities: CreationOptional<string | null>;
  declare token_hash: CreationOptional<string | null>;
  declare status: CreationOptional<AgentInvitationStatus>;
  declare expires_at: CreationOptional<Date | null>;
  declare accepted_at: CreationOptional<Date | null>;
  declare declined_at: CreationOptional<Date | null>;
  declare approved_at: CreationOptional<Date | null>;
  declare approved_by_user_id: CreationOptional<string | null>;
  declare rejected_reason: CreationOptional<string | null>;
  declare metadata: CreationOptional<Record<string, unknown> | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

AgentInvitation.init({
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  cooperative_id: { type: DataTypes.UUID, allowNull: false },
  invited_by_user_id: { type: DataTypes.UUID, allowNull: false },
  invited_user_id: { type: DataTypes.UUID, allowNull: true },
  full_name: { type: DataTypes.STRING(200), allowNull: true },
  phone_number: { type: DataTypes.STRING(32), allowNull: true },
  email: { type: DataTypes.STRING(254), allowNull: true },
  message: { type: DataTypes.TEXT, allowNull: true },
  responsibilities: { type: DataTypes.TEXT, allowNull: true },
  token_hash: { type: DataTypes.STRING(128), allowNull: true },
  status: { type: DataTypes.ENUM("INVITED", "ACCEPTED_PENDING_APPROVAL", "ACTIVE", "REJECTED", "SUSPENDED", "REMOVED", "EXPIRED", "DECLINED"), allowNull: false, defaultValue: "INVITED" },
  expires_at: { type: DataTypes.DATE, allowNull: true },
  accepted_at: { type: DataTypes.DATE, allowNull: true },
  declined_at: { type: DataTypes.DATE, allowNull: true },
  approved_at: { type: DataTypes.DATE, allowNull: true },
  approved_by_user_id: { type: DataTypes.UUID, allowNull: true },
  rejected_reason: { type: DataTypes.TEXT, allowNull: true },
  metadata: { type: DataTypes.JSONB, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "agent_invitations", modelName: "AgentInvitation", underscored: true, timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });
