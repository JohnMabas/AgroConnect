import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type CooperativeStaffRole =
  | "cooperative_admin"
  | "farmer_registration_officer"
  | "produce_inventory_officer"
  | "sales_marketplace_officer"
  | "finance_officer"
  | "delivery_officer";

export type CooperativeStaffStatus =
  | "pending_invitation"
  | "active"
  | "suspended"
  | "deactivated";

export class CooperativeStaff extends Model<
  InferAttributes<CooperativeStaff>,
  InferCreationAttributes<CooperativeStaff>
> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare user_id: CreationOptional<string | null>;
  declare invited_by_user_id: CreationOptional<string | null>;
  declare full_name: string;
  declare email: CreationOptional<string | null>;
  declare phone_number: CreationOptional<string | null>;
  declare staff_role: CreationOptional<CooperativeStaffRole>;
  declare custom_permissions: CreationOptional<string[] | null>;
  declare status: CreationOptional<CooperativeStaffStatus>;
  declare invitation_token_hash: CreationOptional<string | null>;
  declare invitation_expires_at: CreationOptional<Date | null>;
  declare invitation_accepted_at: CreationOptional<Date | null>;
  declare invitation_sent_at: CreationOptional<Date | null>;
  declare suspension_reason: CreationOptional<string | null>;
  declare suspended_at: CreationOptional<Date | null>;
  declare deactivated_at: CreationOptional<Date | null>;
  declare deactivated_reason: CreationOptional<string | null>;
  declare last_login_at: CreationOptional<Date | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

CooperativeStaff.init(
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
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    invited_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    full_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(254),
      allowNull: true,
    },
    phone_number: {
      type: DataTypes.STRING(32),
      allowNull: true,
    },
    staff_role: {
      type: DataTypes.ENUM(
        "cooperative_admin",
        "farmer_registration_officer",
        "produce_inventory_officer",
        "sales_marketplace_officer",
        "finance_officer",
        "delivery_officer",
      ),
      allowNull: false,
      defaultValue: "farmer_registration_officer",
    },
    custom_permissions: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        "pending_invitation",
        "active",
        "suspended",
        "deactivated",
      ),
      allowNull: false,
      defaultValue: "pending_invitation",
    },
    invitation_token_hash: {
      type: DataTypes.STRING(128),
      allowNull: true,
    },
    invitation_expires_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    invitation_accepted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    invitation_sent_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    suspension_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    suspended_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deactivated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    deactivated_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    last_login_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: "cooperative_staff",
    modelName: "CooperativeStaff",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
