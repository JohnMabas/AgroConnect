import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export class CooperativeReviewHistory extends Model<
  InferAttributes<CooperativeReviewHistory>,
  InferCreationAttributes<CooperativeReviewHistory>
> {
  declare id: CreationOptional<string>;
  declare cooperative_id: string;
  declare actor_user_id: CreationOptional<string | null>;
  declare action: string;
  declare previous_status: CreationOptional<string | null>;
  declare new_status: string;
  declare notes: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
}

CooperativeReviewHistory.init(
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
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    action: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    previous_status: {
      type: DataTypes.STRING(60),
      allowNull: true,
    },
    new_status: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: "cooperative_review_history",
    modelName: "CooperativeReviewHistory",
    underscored: true,
    timestamps: false,
    createdAt: "created_at",
  },
);
