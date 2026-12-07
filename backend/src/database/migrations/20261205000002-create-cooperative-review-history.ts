import type { QueryInterface } from "sequelize";
import { DataTypes } from "sequelize";

export async function up({
  context: queryInterface,
}: {
  context: QueryInterface;
}): Promise<void> {
  await queryInterface.createTable("cooperative_review_history", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "cooperative_profiles",
        key: "id",
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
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
      defaultValue: DataTypes.NOW,
    },
  });

  await queryInterface.addIndex(
    "cooperative_review_history",
    ["cooperative_id", "created_at"],
    { name: "idx_cooperative_review_history_coop_created" },
  );

  await queryInterface.addIndex(
    "cooperative_review_history",
    ["actor_user_id"],
    { name: "idx_cooperative_review_history_actor" },
  );
}

export async function down({
  context: queryInterface,
}: {
  context: QueryInterface;
}): Promise<void> {
  await queryInterface.dropTable("cooperative_review_history");
}
