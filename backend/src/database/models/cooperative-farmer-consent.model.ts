import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from "sequelize";
import { sequelize } from "../sequelize.js";

export type CooperativeFarmerConsentMethod =
  | "signature"
  | "verbal"
  | "thumbprint"
  | "witnessed"
  | "other";

export class CooperativeFarmerConsent extends Model<
  InferAttributes<CooperativeFarmerConsent>,
  InferCreationAttributes<CooperativeFarmerConsent>
> {
  declare id: CreationOptional<string>;
  declare cooperative_farmer_id: string;
  declare cooperative_id: string;
  declare recorded_by_user_id: CreationOptional<string | null>;
  declare consent_given: boolean;
  declare consent_method: CooperativeFarmerConsentMethod;
  declare consent_date: string;
  declare language_used: CreationOptional<string>;
  declare consent_terms_version: CreationOptional<string | null>;
  declare witness_name: CreationOptional<string | null>;
  declare witness_contact: CreationOptional<string | null>;
  declare evidence_notes: CreationOptional<string | null>;
  declare consent_withdrawn: CreationOptional<boolean>;
  declare withdrawn_at: CreationOptional<Date | null>;
  declare withdrawn_by_user_id: CreationOptional<string | null>;
  declare withdrawal_reason: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
}

CooperativeFarmerConsent.init(
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    cooperative_farmer_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    cooperative_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    recorded_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    consent_given: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    consent_method: {
      type: DataTypes.ENUM("signature", "verbal", "thumbprint", "witnessed", "other"),
      allowNull: false,
    },
    consent_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    language_used: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "en",
    },
    consent_terms_version: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    witness_name: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    witness_contact: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    evidence_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    consent_withdrawn: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    withdrawn_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    withdrawn_by_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    withdrawal_reason: {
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
    tableName: "cooperative_farmer_consents",
    modelName: "CooperativeFarmerConsent",
    underscored: true,
    timestamps: false,
    createdAt: "created_at",
  },
);
