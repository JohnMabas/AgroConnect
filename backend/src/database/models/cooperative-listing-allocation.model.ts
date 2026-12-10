import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type AllocationStatus = "active" | "released" | "exhausted";

export class CooperativeListingAllocation extends Model<
  InferAttributes<CooperativeListingAllocation>,
  InferCreationAttributes<CooperativeListingAllocation>
> {
  declare id: CreationOptional<string>;
  declare listing_id: string;
  declare batch_id: string;
  declare cooperative_id: string;
  declare farmer_id: string;
  declare allocated_quantity: number;
  declare unit: string;
  declare sold_quantity: CreationOptional<number>;
  declare status: CreationOptional<AllocationStatus>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

CooperativeListingAllocation.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    listing_id: { type: DataTypes.UUID, allowNull: false },
    batch_id: { type: DataTypes.UUID, allowNull: false },
    cooperative_id: { type: DataTypes.UUID, allowNull: false },
    farmer_id: { type: DataTypes.UUID, allowNull: false },
    allocated_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    unit: { type: DataTypes.STRING(30), allowNull: false },
    sold_quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
    status: {
      type: DataTypes.ENUM("active", "released", "exhausted"),
      allowNull: false,
      defaultValue: "active",
    },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    sequelize,
    tableName: "cooperative_listing_allocations",
    modelName: "CooperativeListingAllocation",
    underscored: true,
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
);
