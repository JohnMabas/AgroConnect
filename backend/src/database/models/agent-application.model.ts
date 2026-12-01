import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../sequelize.js";

export type AgentApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export class AgentApplication extends Model<InferAttributes<AgentApplication>, InferCreationAttributes<AgentApplication>> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare agent_user_id: string;
  declare status: CreationOptional<AgentApplicationStatus>;
  declare message: CreationOptional<string | null>;
  declare reviewed_by_user_id: CreationOptional<string | null>;
  declare reviewed_at: CreationOptional<Date | null>;
  declare rejection_reason: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

AgentApplication.init({
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  cooperative_id: { type: DataTypes.UUID, allowNull: false },
  agent_user_id: { type: DataTypes.UUID, allowNull: false },
  status: { type: DataTypes.ENUM("PENDING", "APPROVED", "REJECTED"), allowNull: false, defaultValue: "PENDING" },
  message: { type: DataTypes.TEXT, allowNull: true },
  reviewed_by_user_id: { type: DataTypes.UUID, allowNull: true },
  reviewed_at: { type: DataTypes.DATE, allowNull: true },
  rejection_reason: { type: DataTypes.TEXT, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "agent_applications", modelName: "AgentApplication", underscored: true, timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });
