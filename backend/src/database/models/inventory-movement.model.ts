import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type MovementType =
  | "intake"
  | "adjustment_add"
  | "adjustment_remove"
  | "mark_damaged"
  | "mark_rejected"
  | "reserve"
  | "release_reserve"
  | "sell"
  | "return";

export class InventoryMovement extends Model<
  InferAttributes<InventoryMovement>,
  InferCreationAttributes<InventoryMovement>
> {
  declare id: CreationOptional<string>;
  declare batch_id: string;
  declare cooperative_id: string;
  declare actor_user_id: CreationOptional<string | null>;
  declare movement_type: MovementType;
  declare quantity_change: number;
  declare previous_available: number;
  declare new_available: number;
  declare reason: CreationOptional<string | null>;
  declare reference_id: CreationOptional<string | null>;
  declare reference_type: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
}

InventoryMovement.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    batch_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    actor_user_id: { type: DataTypes.UUID, allowNull: true },
    movement_type: {
      type: DataTypes.ENUM(
        "intake",
        "adjustment_add",
        "adjustment_remove",
        "mark_damaged",
        "mark_rejected",
        "reserve",
        "release_reserve",
        "sell",
        "return",
      ),
      allowNull: false,
    },
    quantity_change: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    previous_available: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    new_available: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    reason: { type: DataTypes.TEXT, allowNull: true },
    reference_id: { type: DataTypes.UUID, allowNull: true },
    reference_type: { type: DataTypes.STRING(40), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    sequelize,
    tableName: "inventory_movements",
    modelName: "InventoryMovement",
    underscored: true,
    timestamps: false,
  },
);
