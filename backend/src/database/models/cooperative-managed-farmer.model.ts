import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type CooperativeManagedFarmerStatus =
  | "pending_consent"
  | "active"
  | "inactive"
  | "suspended"
  | "withdrawn";

export class CooperativeManagedFarmer extends Model<
  InferAttributes<CooperativeManagedFarmer>,
  InferCreationAttributes<CooperativeManagedFarmer>
> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare farmer_id: string;
  declare full_name: string;
  declare photo_url: CreationOptional<string | null>;
  declare photo_public_id: CreationOptional<string | null>;
  declare gender: CreationOptional<string | null>;
  declare date_of_birth: CreationOptional<string | null>;
  declare approx_age: CreationOptional<number | null>;
  declare phone_number: CreationOptional<string | null>;
  declare email: CreationOptional<string | null>;
  declare preferred_language: CreationOptional<string>;
  declare country: CreationOptional<string | null>;
  declare state_or_region: CreationOptional<string | null>;
  declare local_government_area: CreationOptional<string | null>;
  declare village: CreationOptional<string | null>;
  declare ward: CreationOptional<string | null>;
  declare address: CreationOptional<string | null>;
  declare farm_name: CreationOptional<string | null>;
  declare farm_location: CreationOptional<string | null>;
  declare farm_size: CreationOptional<number | null>;
  declare farm_size_unit: CreationOptional<string | null>;
  declare primary_produce: CreationOptional<string[] | null>;
  declare farming_experience_years: CreationOptional<number | null>;
  declare farming_description: CreationOptional<string | null>;
  declare main_activities: CreationOptional<string[] | null>;
  declare status: CreationOptional<CooperativeManagedFarmerStatus>;
  declare registered_by_user_id: CreationOptional<string | null>;
  declare internal_notes: CreationOptional<string | null>;
  declare account_link_user_id: CreationOptional<string | null>;
  declare account_linked_at: CreationOptional<Date | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

CooperativeManagedFarmer.init(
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
    farmer_id: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    full_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    photo_url: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    photo_public_id: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    gender: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    date_of_birth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    approx_age: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    phone_number: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    preferred_language: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "en",
    },
    country: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    state_or_region: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    local_government_area: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    village: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    ward: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    farm_name: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    farm_location: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    farm_size: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    farm_size_unit: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    primary_produce: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    farming_experience_years: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    farming_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    main_activities: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        "pending_consent",
        "active",
        "inactive",
        "suspended",
        "withdrawn",
      ),
      allowNull: false,
      defaultValue: "pending_consent",
    },
    registered_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    internal_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    account_link_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    account_linked_at: {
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
    tableName: "cooperative_managed_farmers",
    modelName: "CooperativeManagedFarmer",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
