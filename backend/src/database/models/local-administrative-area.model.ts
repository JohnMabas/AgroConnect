import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type LGAType = "lga" | "area_council" | "district" | "municipality";

export class LocalAdministrativeArea extends Model<
  InferAttributes<LocalAdministrativeArea>,
  InferCreationAttributes<LocalAdministrativeArea>
> {
  declare id: CreationOptional<string>;
  declare region_id: string;    // FK → administrative_regions.id
  declare name: string;
  declare lga_type: CreationOptional<LGAType>;
  declare is_active: CreationOptional<boolean>;
  declare sort_order: CreationOptional<number>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

LocalAdministrativeArea.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    region_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    lga_type: {
      type: DataTypes.ENUM("lga", "area_council", "district", "municipality"),
      allowNull: false,
      defaultValue: "lga",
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
    tableName: "local_administrative_areas",
    modelName: "LocalAdministrativeArea",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
