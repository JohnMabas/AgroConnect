import { DataTypes, type QueryInterface } from "sequelize";
import type { MigrationParams } from "umzug";

export async function up({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.createTable("cooperative_managed_farmers", {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "cooperative_profiles", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    },
    farmer_id: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
    },
    full_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    photo_url: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    photo_public_id: {
      type: DataTypes.STRING(512),
      allowNull: true,
    },
    gender: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    date_of_birth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    approx_age: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    phone_number: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    preferred_language: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "en",
    },
    country: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    state_or_region: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    local_government_area: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    village: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    ward: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    farm_name: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    farm_location: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    farm_size: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    farm_size_unit: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    primary_produce: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    farming_experience_years: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    farming_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    main_activities: {
      type: DataTypes.ARRAY(DataTypes.TEXT),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        "pending_consent",
        "active",
        "inactive",
        "suspended",
        "withdrawn",
      ),
      allowNull: false,
      defaultValue: "pending_consent",
    },
    registered_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    internal_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    account_link_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: "users", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    },
    account_linked_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });

  await queryInterface.addIndex("cooperative_managed_farmers", ["cooperative_id", "status"], {
    name: "cooperative_managed_farmers_coop_status",
  });
  await queryInterface.addIndex("cooperative_managed_farmers", ["registered_by_user_id"], {
    name: "cooperative_managed_farmers_registered_by",
  });
  await queryInterface.addIndex("cooperative_managed_farmers", ["account_link_user_id"], {
    name: "cooperative_managed_farmers_account_link",
  });
  await queryInterface.addIndex("cooperative_managed_farmers", ["cooperative_id", "created_at"], {
    name: "cooperative_managed_farmers_coop_created",
  });
}

export async function down({
  context: queryInterface,
}: MigrationParams<QueryInterface>): Promise<void> {
  await queryInterface.dropTable("cooperative_managed_farmers");
}
