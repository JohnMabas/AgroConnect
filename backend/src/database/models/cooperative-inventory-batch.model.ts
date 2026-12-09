import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type BatchStatus = "active" | "depleted" | "closed";

export class CooperativeInventoryBatch extends Model<
  InferAttributes<CooperativeInventoryBatch>,
  InferCreationAttributes<CooperativeInventoryBatch>
> {
  declare id: CreationOptional<string>;
  declare batch_reference: string;
  declare cooperative_id: string;
  declare farmer_id: string;
  declare intake_id: string;
  declare produce_name: string;
  declare produce_category: CreationOptional<string | null>;
  declare variety: CreationOptional<string | null>;
  declare grade: CreationOptional<string | null>;
  declare unit: string;
  declare total_quantity: number;
  declare available_quantity: CreationOptional<number>;
  declare reserved_quantity: CreationOptional<number>;
  declare sold_quantity: CreationOptional<number>;
  declare damaged_quantity: CreationOptional<number>;
  declare rejected_quantity: CreationOptional<number>;
  declare status: CreationOptional<BatchStatus>;
  declare storage_location: CreationOptional<string | null>;
  declare storage_arrangement: CreationOptional<"farm_based" | "cooperative_warehouse">;
  declare harvest_date: CreationOptional<string | null>;
  declare intake_date: string;
  declare notes: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

CooperativeInventoryBatch.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    batch_reference: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    intake_id: { type: DataTypes.UUID, allowNull: false },
    produce_name: { type: DataTypes.STRING(200), allowNull: false },
    produce_category: { type: DataTypes.STRING(100), allowNull: true },
    variety: { type: DataTypes.STRING(100), allowNull: true },
    grade: { type: DataTypes.STRING(50), allowNull: true },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    total_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    available_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    reserved_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    sold_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    damaged_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    rejected_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    status: {
      type: DataTypes.ENUM("active", "depleted", "closed"),
      allowNull: false,
      defaultValue: "active",
    },
    storage_location: { type: DataTypes.STRING(300), allowNull: true },
    storage_arrangement: {
      type: DataTypes.ENUM("farm_based", "cooperative_warehouse"),
      allowNull: false,
      defaultValue: "cooperative_warehouse",
    },
    harvest_date: { type: DataTypes.DATEONLY, allowNull: true },
    intake_date: { type: DataTypes.DATEONLY, allowNull: false },
    notes: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "cooperative_inventory_batches",
    modelName: "CooperativeInventoryBatch",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
