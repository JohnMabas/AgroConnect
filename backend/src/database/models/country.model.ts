import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export class Country extends Model<
  InferAttributes<Country>,
  InferCreationAttributes<Country>
> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare iso2: string;        // ISO 3166-1 alpha-2  e.g. "NG"
  declare iso3: string;        // ISO 3166-1 alpha-3  e.g. "NGA"
  declare phone_code: CreationOptional<string | null>;   // e.g. "234"
  declare default_currency: CreationOptional<string>;    // ISO 4217 e.g. "NGN"
  declare default_language: CreationOptional<string>;    // BCP-47 e.g. "en"
  declare is_active: CreationOptional<boolean>;
  declare is_supported: CreationOptional<boolean>;       // Platform ships here
  declare sort_order: CreationOptional<number>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

Country.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    iso2: {
      type: DataTypes.STRING(2),
      allowNull: false,
      unique: true,
    },
    iso3: {
      type: DataTypes.STRING(3),
      allowNull: false,
      unique: true,
    },
    phone_code: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    default_currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: "NGN",
    },
    default_language: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "en",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    is_supported: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    sort_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 999,
    },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "countries",
    modelName: "Country",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
