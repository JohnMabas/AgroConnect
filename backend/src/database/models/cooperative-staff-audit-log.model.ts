import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

// Append-only audit log — no updated_at column.
// Entries must never be modified or deleted from the application layer.
export class CooperativeStaffAuditLog extends Model<
  InferAttributes<CooperativeStaffAuditLog>,
  InferCreationAttributes<CooperativeStaffAuditLog>
> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare staff_id: string | null;
  declare actor_user_id: string | null;
  declare action: string;
  declare previous_value: CreationOptional<Record<string, unknown> | null>;
  declare new_value: CreationOptional<Record<string, unknown> | null>;
  declare reason: CreationOptional<string | null>;
  declare ip_address: CreationOptional<string | null>;
  declare user_agent: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
}

CooperativeStaffAuditLog.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    staff_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    action: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    previous_value: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    new_value: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: "cooperative_staff_audit_log",
    modelName: "CooperativeStaffAuditLog",
    underscored: true,
    timestamps: false,
  },
);
