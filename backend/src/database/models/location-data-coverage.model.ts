import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type CoverageStatus =
  | "not_imported"
  | "importing"
  | "first_level_complete"
  | "second_level_complete"
  | "fully_verified"
  | "incomplete"
  | "needs_review";

export class LocationDataCoverage extends Model<
  InferAttributes<LocationDataCoverage>,
  InferCreationAttributes<LocationDataCoverage>
> {
  declare id: CreationOptional<string>;
  declare country_id: string;
  declare status: CoverageStatus;
  declare expected_first_level_count: CreationOptional<number | null>;
  declare imported_first_level_count: CreationOptional<number>;
  declare expected_second_level_count: CreationOptional<number | null>;
  declare imported_second_level_count: CreationOptional<number>;
  declare has_additional_levels: CreationOptional<boolean>;
  declare dataset_source: CreationOptional<string | null>;
  declare dataset_notes: CreationOptional<string | null>;
  declare last_updated_at: CreationOptional<Date | null>;
  declare last_verified_at: CreationOptional<Date | null>;
  declare is_selectable: CreationOptional<boolean>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

LocationDataCoverage.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    country_id: { type: DataTypes.UUID, allowNull: false, unique: true },
    status: {
      type: DataTypes.ENUM(
        "not_imported", "importing", "first_level_complete",
        "second_level_complete", "fully_verified", "incomplete", "needs_review"
      ),
      allowNull: false,
      defaultValue: "not_imported",
    },
    expected_first_level_count: { type: DataTypes.INTEGER, allowNull: true },
    imported_first_level_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    expected_second_level_count: { type: DataTypes.INTEGER, allowNull: true },
    imported_second_level_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    has_additional_levels: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    dataset_source: { type: DataTypes.STRING(500), allowNull: true },
    dataset_notes: { type: DataTypes.TEXT, allowNull: true },
    last_updated_at: { type: DataTypes.DATE, allowNull: true },
    last_verified_at: { type: DataTypes.DATE, allowNull: true },
    is_selectable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "location_data_coverage",
    modelName: "LocationDataCoverage",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
