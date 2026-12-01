import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export class FarmerProfile extends Model<
  InferAttributes<FarmerProfile>,
  InferCreationAttributes<FarmerProfile>
> {
  declare id: CreationOptional<string>;
  declare user_id: string;
  declare farmer_id: CreationOptional<string | null>;
  declare farm_name: CreationOptional<string | null>;
  declare farm_image_url: CreationOptional<string | null>;
  declare farm_image_public_id: CreationOptional<string | null>;
  declare farming_experience_years: CreationOptional<number | null>;
  declare farm_location: CreationOptional<string | null>;
  declare farm_size: CreationOptional<number | null>;
  declare farm_size_unit: CreationOptional<string | null>;
  declare primary_produce_interests: CreationOptional<string[] | null>;
  declare farming_description: CreationOptional<string | null>;
  declare verification_status: CreationOptional<
    "unverified" | "pending" | "verified" | "rejected"
  >;
  declare phone_ownership: CreationOptional<string | null>;
  declare preferred_language: CreationOptional<string | null>;
  declare requires_assisted_support: CreationOptional<boolean>;
  declare registration_method: CreationOptional<string | null>;
  declare registered_by_agent_user_id: CreationOptional<string | null>;
  declare registered_by_cooperative_id: CreationOptional<string | null>;
  declare assisted_registration_notes: CreationOptional<string | null>;
  declare village: CreationOptional<string | null>;
  declare ward: CreationOptional<string | null>;
  declare lga: CreationOptional<string | null>;
  declare state_or_region: CreationOptional<string | null>;
  declare country: CreationOptional<string | null>;
  declare approx_age: CreationOptional<number | null>;
  declare gender: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

FarmerProfile.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    farmer_id: {
      type: DataTypes.STRING(32),
      allowNull: true,
    },
    farm_name: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    farm_image_url: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    farm_image_public_id: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    farming_experience_years: {
      type: DataTypes.INTEGER,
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
      defaultValue: "hectares",
    },
    primary_produce_interests: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    farming_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    verification_status: {
      type: DataTypes.ENUM("unverified", "pending", "verified", "rejected"),
      allowNull: false,
      defaultValue: "unverified",
    },
    phone_ownership: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    preferred_language: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    requires_assisted_support: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    registration_method: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    registered_by_agent_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    registered_by_cooperative_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    assisted_registration_notes: {
      type: DataTypes.TEXT,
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
    lga: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    state_or_region: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    country: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    approx_age: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    gender: {
      type: DataTypes.STRING(20),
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
    tableName: "farmer_profiles",
    modelName: "FarmerProfile",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
