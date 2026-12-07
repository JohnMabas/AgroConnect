import type { QueryInterface, DataTypes as DataTypesType } from "sequelize";
import { DataTypes } from "sequelize";

export async function up({
  context: queryInterface,
}: {
  context: QueryInterface;
}): Promise<void> {
  const tableDescription = await queryInterface.describeTable("cooperative_profiles");

  // Helper to add a column only if it doesn't exist
  async function addColumnIfMissing(
    column: string,
    definition: Parameters<QueryInterface["addColumn"]>[2],
  ): Promise<void> {
    if (!(column in tableDescription)) {
      await queryInterface.addColumn("cooperative_profiles", column, definition);
    }
  }

  // Add new ENUM values before altering the column
  // ALTER TYPE ... ADD VALUE IF NOT EXISTS is safe to run multiple times
  await queryInterface.sequelize.query(
    `ALTER TYPE "enum_cooperative_profiles_verification_status" ADD VALUE IF NOT EXISTS 'more_info_required'`,
  );
  await queryInterface.sequelize.query(
    `ALTER TYPE "enum_cooperative_profiles_verification_status" ADD VALUE IF NOT EXISTS 'resubmitted'`,
  );

  await addColumnIfMissing("application_reference", {
    type: DataTypes.STRING(40),
    allowNull: true,
    unique: true,
  });

  await addColumnIfMissing("trading_name", {
    type: DataTypes.STRING(200),
    allowNull: true,
  });

  await addColumnIfMissing("cooperative_type", {
    type: DataTypes.STRING(100),
    allowNull: true,
  });

  await addColumnIfMissing("member_count", {
    type: DataTypes.INTEGER,
    allowNull: true,
  });

  await addColumnIfMissing("main_activities", {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: true,
  });

  await addColumnIfMissing("main_produce", {
    type: DataTypes.ARRAY(DataTypes.TEXT),
    allowNull: true,
  });

  await addColumnIfMissing("representative_name", {
    type: DataTypes.STRING(200),
    allowNull: true,
  });

  await addColumnIfMissing("representative_position", {
    type: DataTypes.STRING(200),
    allowNull: true,
  });

  await addColumnIfMissing("representative_phone", {
    type: DataTypes.STRING(32),
    allowNull: true,
  });

  await addColumnIfMissing("representative_email", {
    type: DataTypes.STRING(254),
    allowNull: true,
  });

  await addColumnIfMissing("alt_contact_phone", {
    type: DataTypes.STRING(32),
    allowNull: true,
  });

  await addColumnIfMissing("website", {
    type: DataTypes.STRING(512),
    allowNull: true,
  });

  await addColumnIfMissing("postal_address", {
    type: DataTypes.TEXT,
    allowNull: true,
  });

  await addColumnIfMissing("additional_info_request", {
    type: DataTypes.TEXT,
    allowNull: true,
  });

  await addColumnIfMissing("additional_info_requested_at", {
    type: DataTypes.DATE,
    allowNull: true,
  });

  await addColumnIfMissing("additional_info_requested_by", {
    type: DataTypes.UUID,
    allowNull: true,
  });

  await addColumnIfMissing("resubmitted_at", {
    type: DataTypes.DATE,
    allowNull: true,
  });

  await addColumnIfMissing("suspension_reason", {
    type: DataTypes.TEXT,
    allowNull: true,
  });

  await addColumnIfMissing("suspended_at", {
    type: DataTypes.DATE,
    allowNull: true,
  });

  await addColumnIfMissing("suspended_by_user_id", {
    type: DataTypes.UUID,
    allowNull: true,
  });

  await addColumnIfMissing("reactivated_at", {
    type: DataTypes.DATE,
    allowNull: true,
  });

  await addColumnIfMissing("reactivated_by_user_id", {
    type: DataTypes.UUID,
    allowNull: true,
  });

  await addColumnIfMissing("reactivation_reason", {
    type: DataTypes.TEXT,
    allowNull: true,
  });

  await addColumnIfMissing("submitted_at", {
    type: DataTypes.DATE,
    allowNull: true,
  });

  // Add indexes (ignore errors if they already exist)
  try {
    await queryInterface.addIndex("cooperative_profiles", ["verification_status"], {
      name: "idx_cooperative_profiles_verification_status",
    });
  } catch {
    // index may already exist
  }

  try {
    await queryInterface.addIndex("cooperative_profiles", ["application_reference"], {
      name: "idx_cooperative_profiles_application_reference",
      unique: true,
      where: { application_reference: { [Symbol.for("ne")]: null } } as never,
    });
  } catch {
    // index may already exist
  }
}

export async function down({
  context: queryInterface,
}: {
  context: QueryInterface;
}): Promise<void> {
  const columnsToDrop = [
    "submitted_at",
    "reactivation_reason",
    "reactivated_by_user_id",
    "reactivated_at",
    "suspended_by_user_id",
    "suspended_at",
    "suspension_reason",
    "resubmitted_at",
    "additional_info_requested_by",
    "additional_info_requested_at",
    "additional_info_request",
    "postal_address",
    "website",
    "alt_contact_phone",
    "representative_email",
    "representative_phone",
    "representative_position",
    "representative_name",
    "main_produce",
    "main_activities",
    "member_count",
    "cooperative_type",
    "trading_name",
    "application_reference",
  ];

  const tableDescription = await queryInterface.describeTable("cooperative_profiles");
  for (const column of columnsToDrop) {
    if (column in tableDescription) {
      await queryInterface.removeColumn("cooperative_profiles", column);
    }
  }

  // Note: PostgreSQL does not support DROP VALUE from ENUM types.
  // The 'more_info_required' and 'resubmitted' values remain in the ENUM.
}
