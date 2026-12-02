import { randomBytes } from "node:crypto";
import { Op } from "sequelize";
import { env } from "../config/env.js";
import {
  EmailVerificationToken,
  PhoneOtp,
  Role,
  User,
  UserPassword,
  UserRole,
  sequelize,
} from "../database/models/index.js";
import { recordAdminAudit } from "../modules/admin/admin.audit.js";
import { hashPassword, validatePasswordStrength } from "./password.service.js";
import { normalizeEmail, normalizePhoneNumber } from "../utils/contact.js";

const ADMIN_ROLE = "admin";

export interface CreateInitialAdminInput {
  email: string;
  password: string;
  phone?: string | null;
  name?: string | null;
}

export interface CreatedInitialAdmin {
  id: string;
  email: string;
  phone_number: string | null;
}

function fail(code: string, message: string): never {
  throw Object.assign(new Error(message), { code });
}

export async function createInitialAdmin(
  input: CreateInitialAdminInput,
): Promise<CreatedInitialAdmin> {
  const email = normalizeEmail(input.email);
  if (!email) {
    fail("INVALID_ADMIN_INPUT", "A valid administrator email is required.");
  }

  const passwordError = validatePasswordStrength(input.password);
  if (passwordError) {
    fail("INVALID_ADMIN_INPUT", passwordError);
  }

  const phone =
    input.phone === undefined || input.phone === null || input.phone === ""
      ? null
      : normalizePhoneNumber(input.phone, env.DEFAULT_PHONE_COUNTRY);

  const adminRole = await Role.findOne({ where: { name: ADMIN_ROLE } });
  if (!adminRole) {
    fail(
      "ADMIN_ROLE_MISSING",
      'The "admin" role is missing. Run the database seeders before creating an administrator.',
    );
  }

  const existingAdmin = await UserRole.findOne({
    where: { role_id: adminRole.id },
  });
  if (existingAdmin) {
    fail(
      "ADMIN_EXISTS",
      "An administrator already exists. Initial admin setup can only be run once.",
    );
  }

  const contactConditions: Array<Record<string, string>> = [{ email }];
  if (phone) contactConditions.push({ phone_number: phone });

  const existingUser = await User.findOne({
    where: { [Op.or]: contactConditions },
  });
  if (existingUser) {
    fail(
      "CONTACT_EXISTS",
      "An account with that email or phone number already exists. Initial admin setup will not modify existing users.",
    );
  }

  const displayName =
    input.name?.trim() || email.split("@")[0] || "Platform Administrator";

  const created = await sequelize.transaction(async (transaction) => {
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    const hash = await hashPassword(input.password);

    const user = await User.create(
      {
        display_name: displayName,
        email,
        phone_number: phone,
        status: "active",
      },
      { transaction },
    );

    await UserPassword.create(
      { user_id: user.id, hash },
      { transaction },
    );

    await UserRole.create(
      { user_id: user.id, role_id: adminRole.id },
      { transaction },
    );

    await EmailVerificationToken.create(
      {
        user_id: user.id,
        email,
        token_hash: randomBytes(32).toString("hex"),
        expires_at: expiresAt,
        used: true,
      },
      { transaction },
    );

    if (phone) {
      await PhoneOtp.create(
        {
          user_id: user.id,
          otp_hash: randomBytes(32).toString("hex"),
          expires_at: expiresAt,
          used: true,
        },
        { transaction },
      );
    }

    return user;
  });

  await recordAdminAudit({
    admin_user_id: created.id,
    action: "admin.bootstrap_created",
    entity_type: "admin_user",
    entity_id: created.id,
    result: "success",
    metadata: {
      email,
      role: ADMIN_ROLE,
      source: "admin:create",
    },
  });

  return {
    id: created.id,
    email,
    phone_number: phone,
  };
}
