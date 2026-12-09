import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type InspectionResult = "passed" | "failed" | "conditional";

export class ProduceQualityInspection extends Model<
  InferAttributes<ProduceQualityInspection>,
  InferCreationAttributes<ProduceQualityInspection>
> {
  declare id: CreationOptional<string>;
  declare intake_id: string;
  declare batch_id: CreationOptional<string | null>;
  declare cooperative_id: string;
  declare inspector_user_id: CreationOptional<string | null>;
  declare inspection_date: string;
  declare grade: CreationOptional<string | null>;
  declare quality_description: CreationOptional<string | null>;
  declare condition: CreationOptional<string | null>;
  declare moisture_level: CreationOptional<string | null>;
  declare visible_damage: CreationOptional<string | null>;
  declare contamination_concerns: CreationOptional<string | null>;
  declare inspection_notes: CreationOptional<string | null>;
  declare result: CreationOptional<InspectionResult>;
  declare photo_url: CreationOptional<string | null>;
  declare photo_public_id: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

ProduceQualityInspection.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    intake_id: { type: DataTypes.UUID, allowNull: false },
    batch_id: { type: DataTypes.UUID, allowNull: true },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    inspector_user_id: { type: DataTypes.UUID, allowNull: true },
    inspection_date: { type: DataTypes.DATEONLY, allowNull: false },
    grade: { type: DataTypes.STRING(50), allowNull: true },
    quality_description: { type: DataTypes.TEXT, allowNull: true },
    condition: { type: DataTypes.STRING(100), allowNull: true },
    moisture_level: { type: DataTypes.STRING(50), allowNull: true },
    visible_damage: { type: DataTypes.TEXT, allowNull: true },
    contamination_concerns: { type: DataTypes.TEXT, allowNull: true },
    inspection_notes: { type: DataTypes.TEXT, allowNull: true },
    result: {
      type: DataTypes.ENUM("passed", "failed", "conditional"),
      allowNull: false,
      defaultValue: "passed",
    },
    photo_url: { type: DataTypes.STRING(512), allowNull: true },
    photo_public_id: { type: DataTypes.STRING(512), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "produce_quality_inspections",
    modelName: "ProduceQualityInspection",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
