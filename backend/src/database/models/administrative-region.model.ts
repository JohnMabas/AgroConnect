import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type RegionType = "state" | "province" | "territory" | "region" | "federal_capital_territory";

export class AdministrativeRegion extends Model<
  InferAttributes<AdministrativeRegion>,
  InferCreationAttributes<AdministrativeRegion>
> {
  declare id: CreationOptional<string>;
  declare country_id: string;
  declare name: string;
  declare code: CreationOptional<string | null>;   // e.g. "PL" for Plateau
  declare region_type: CreationOptional<RegionType>;
  declare is_active: CreationOptional<boolean>;
  declare sort_order: CreationOptional<number>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

AdministrativeRegion.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    country_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    code: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    region_type: {
      type: DataTypes.ENUM(
        "state",
        "province",
        "territory",
        "region",
        "federal_capital_territory",
      ),
      allowNull: false,
      defaultValue: "state",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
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
    tableName: "administrative_regions",
    modelName: "AdministrativeRegion",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
