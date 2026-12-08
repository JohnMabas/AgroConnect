import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export class CooperativeFarmerAuditLog extends Model<
  InferAttributes<CooperativeFarmerAuditLog>,
  InferCreationAttributes<CooperativeFarmerAuditLog>
> {
  declare id: CreationOptional<string>;
  declare cooperative_farmer_id: string;
  declare cooperative_id: string;
  declare actor_user_id: CreationOptional<string | null>;
  declare action: string;
  declare previous_values: CreationOptional<Record<string, unknown> | null>;
  declare new_values: CreationOptional<Record<string, unknown> | null>;
  declare description: CreationOptional<string | null>;
  declare ip_address: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
}

CooperativeFarmerAuditLog.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    cooperative_farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    action: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    previous_values: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    new_values: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ip_address: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: "cooperative_farmer_audit_logs",
    modelName: "CooperativeFarmerAuditLog",
    underscored: true,
    timestamps: false,
    createdAt: "created_at",
  },
);
