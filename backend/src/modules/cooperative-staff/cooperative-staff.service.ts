import crypto from "node:crypto";
import { Op } from "sequelize";
import {
  CooperativeProfile,
  CooperativeStaff,
  CooperativeStaffAuditLog,
  RefreshToken,
  User,
} from "../../database/models/index.js";
import type { CooperativeStaffRole } from "../../database/models/cooperative-staff.model.js";
import {
  ADMIN_ONLY_PERMISSIONS,
  getEffectivePermissions,
  type Permission,
} from "./cooperative-staff.permissions.js";
import type {
  InviteStaffInput,
  UpdateStaffInput,
  ListStaffInput,
  ListAuditLogsInput,
} from "./cooperative-staff.validation.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function err(message: string, code: string, status = 400): Error {
  return Object.assign(new Error(message), { code, status });
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function makeToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

async function revokeStaffTokens(userId: string): Promise<void> {
  try {
    await RefreshToken.update(
      { revoked: true },
      { where: { user_id: userId, revoked: false } },
    );
  } catch (e) {
    console.error("[revokeStaffTokens] Failed to revoke tokens:", e);
  }
}

// ─── Authorization helpers ────────────────────────────────────────────────────

/**
 * Load and verify the cooperative exists and is owned by ownerUserId.
 * Throws 404 if not found, 422 if not approved.
 */
export async function getOwnedApprovedCoop(
  coopId: string,
  ownerUserId: string,
): Promise<CooperativeProfile> {
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: ownerUserId },
  });
  if (!coop) {
    throw err("Cooperative not found or not owned by you.", "NOT_FOUND", 404);
  }
  if (coop.verification_status !== "approved") {
    throw err(
      "Cooperative must be approved to manage staff.",
      "INVALID_OPERATION",
      422,
    );
  }
  return coop;
}

/**
 * Returns the active staff record for a user in a cooperative, or null.
 */
export async function getAuthenticatedStaff(
  coopId: string,
  userId: string,
): Promise<CooperativeStaff | null> {
  return CooperativeStaff.findOne({
    where: { cooperative_id: coopId, user_id: userId, status: "active" },
  });
}

/**
 * Checks whether the caller is authorised to manage staff for a cooperative.
 * The cooperative owner (registered_by_user_id) always has full authority.
 * An active cooperative_admin staff member also has authority.
 */
export async function requireManagementAuthority(
  coopId: string,
  callerUserId: string,
  coop: CooperativeProfile,
): Promise<void> {
  if (coop.registered_by_user_id === callerUserId) return; // owner

  const staff = await CooperativeStaff.findOne({
    where: {
      cooperative_id: coopId,
      user_id: callerUserId,
      status: "active",
      staff_role: "cooperative_admin",
    },
  });
  if (!staff) {
    throw err(
      "Only the cooperative owner or an active cooperative admin can manage staff.",
      "FORBIDDEN",
      403,
    );
  }
}

// ─── Staff operations ─────────────────────────────────────────────────────────

export async function getStaffMember(
  coopId: string,
  staffId: string,
): Promise<CooperativeStaff> {
  const staff = await CooperativeStaff.findOne({
    where: { id: staffId, cooperative_id: coopId },
    include: [{ model: User, as: "user", attributes: ["id", "display_name"] }],
  });
  if (!staff) throw err("Staff member not found.", "NOT_FOUND", 404);
  return staff;
}

export async function listStaff(
  coopId: string,
  filters: ListStaffInput,
): Promise<{ rows: CooperativeStaff[]; count: number }> {
  const where: Record<string, unknown> = { cooperative_id: coopId };

  if (filters.status) where["status"] = filters.status;

  if (filters.search) {
    const like = `%${filters.search}%`;
    Object.assign(where, {
      [Op.or]: [
        { full_name: { [Op.iLike]: like } },
        { email: { [Op.iLike]: like } },
        { phone_number: { [Op.iLike]: like } },
      ],
    });
  }

  const offset = (filters.page - 1) * filters.limit;

  const { count, rows } = await CooperativeStaff.findAndCountAll({
    where,
    include: [
      { model: User, as: "user", attributes: ["id", "display_name"] },
    ],
    order: [["created_at", "DESC"]],
    limit: filters.limit,
    offset,
  });

  return { rows, count };
}

export async function inviteStaff(
  coopId: string,
  invitedByUserId: string,
  params: InviteStaffInput,
): Promise<{ staff: CooperativeStaff; rawToken: string }> {
  // Check no active/pending duplicate for same email or phone
  if (params.email) {
    const existing = await CooperativeStaff.findOne({
      where: {
        cooperative_id: coopId,
        email: params.email,
        status: { [Op.in]: ["pending_invitation", "active", "suspended"] },
      },
    });
    if (existing) {
      throw err(
        "A staff member with this email already exists in this cooperative.",
        "DUPLICATE",
        409,
      );
    }
  }

  if (params.phone_number) {
    const existing = await CooperativeStaff.findOne({
      where: {
        cooperative_id: coopId,
        phone_number: params.phone_number,
        status: { [Op.in]: ["pending_invitation", "active", "suspended"] },
      },
    });
    if (existing) {
      throw err(
        "A staff member with this phone number already exists in this cooperative.",
        "DUPLICATE",
        409,
      );
    }
  }

  const rawToken = makeToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

  const staff = await CooperativeStaff.create({
    cooperative_id: coopId,
    invited_by_user_id: invitedByUserId,
    full_name: params.full_name,
    email: params.email ?? null,
    phone_number: params.phone_number ?? null,
    staff_role: params.staff_role,
    status: "pending_invitation",
    invitation_token_hash: tokenHash,
    invitation_expires_at: expiresAt,
    invitation_sent_at: new Date(),
  });

  return { staff, rawToken };
}

export async function acceptInvitation(
  rawToken: string,
  userId: string,
): Promise<CooperativeStaff> {
  const tokenHash = hashToken(rawToken);

  const staff = await CooperativeStaff.findOne({
    where: {
      invitation_token_hash: tokenHash,
      status: "pending_invitation",
    },
  });

  if (!staff) {
    throw err(
      "Invitation not found or already used.",
      "NOT_FOUND",
      404,
    );
  }

  if (staff.invitation_expires_at && staff.invitation_expires_at < new Date()) {
    throw err("This invitation has expired.", "EXPIRED", 410);
  }

  // Check this user isn't already an active member of this cooperative
  const existing = await CooperativeStaff.findOne({
    where: {
      cooperative_id: staff.cooperative_id,
      user_id: userId,
      status: { [Op.in]: ["active", "suspended"] },
    },
  });
  if (existing) {
    throw err(
      "You already have a staff account in this cooperative.",
      "DUPLICATE",
      409,
    );
  }

  await staff.update({
    user_id: userId,
    status: "active",
    invitation_accepted_at: new Date(),
    invitation_token_hash: null, // single-use: clear the token
    invitation_expires_at: null,
  });

  return staff;
}

export async function updateStaff(
  coopId: string,
  staffId: string,
  actorUserId: string,
  coop: CooperativeProfile,
  params: UpdateStaffInput,
): Promise<CooperativeStaff> {
  const staff = await getStaffMember(coopId, staffId);

  // Staff cannot modify their own role or permissions
  if (staff.user_id === actorUserId) {
    throw err(
      "You cannot change your own role or permissions.",
      "FORBIDDEN",
      403,
    );
  }

  // If the actor is not the cooperative owner, verify they don't grant
  // admin-only permissions that they don't themselves possess
  if (coop.registered_by_user_id !== actorUserId) {
    const actorStaff = await CooperativeStaff.findOne({
      where: { cooperative_id: coopId, user_id: actorUserId, status: "active" },
    });

    if (params.custom_permissions) {
      const actorPerms = actorStaff
        ? getEffectivePermissions(
            actorStaff.staff_role!,
            actorStaff.custom_permissions,
          )
        : [];
      for (const p of params.custom_permissions) {
        if (
          ADMIN_ONLY_PERMISSIONS.includes(p as Permission) &&
          !actorPerms.includes(p as Permission)
        ) {
          throw err(
            `You do not have permission to grant '${p}'.`,
            "FORBIDDEN",
            403,
          );
        }
      }
    }
  }

  if (params.staff_role !== undefined) {
    staff.staff_role = params.staff_role;
  }
  if (params.custom_permissions !== undefined) {
    // null means "reset to role defaults"
    staff.custom_permissions = params.custom_permissions ?? null;
  }

  await staff.save();

  return staff;
}

export async function suspendStaff(
  coopId: string,
  staffId: string,
  actorUserId: string,
  reason: string,
): Promise<CooperativeStaff> {
  const staff = await getStaffMember(coopId, staffId);

  if (staff.status !== "active") {
    throw err(
      "Only active staff can be suspended.",
      "INVALID_OPERATION",
      422,
    );
  }

  // Cannot suspend self
  if (staff.user_id === actorUserId) {
    throw err("You cannot suspend yourself.", "FORBIDDEN", 403);
  }

  // Guard: cannot remove last active cooperative_admin
  await checkNotLastAdmin(coopId, staffId, staff.staff_role!);

  await staff.update({
    status: "suspended",
    suspension_reason: reason,
    suspended_at: new Date(),
  });

  // Immediately revoke sessions
  if (staff.user_id) {
    await revokeStaffTokens(staff.user_id);
  }

  return staff;
}

export async function reactivateStaff(
  coopId: string,
  staffId: string,
): Promise<CooperativeStaff> {
  const staff = await getStaffMember(coopId, staffId);

  if (staff.status !== "suspended") {
    throw err(
      "Only suspended staff can be reactivated.",
      "INVALID_OPERATION",
      422,
    );
  }

  await staff.update({
    status: "active",
    suspension_reason: null,
    suspended_at: null,
  });

  return staff;
}

export async function deactivateStaff(
  coopId: string,
  staffId: string,
  actorUserId: string,
  reason?: string | null,
): Promise<CooperativeStaff> {
  const staff = await getStaffMember(coopId, staffId);

  if (staff.status === "deactivated") {
    throw err("Staff member is already deactivated.", "INVALID_OPERATION", 422);
  }

  // Cannot deactivate self
  if (staff.user_id === actorUserId) {
    throw err("You cannot deactivate yourself.", "FORBIDDEN", 403);
  }

  // Guard: cannot remove last active cooperative_admin
  if (staff.status === "active") {
    await checkNotLastAdmin(coopId, staffId, staff.staff_role!);
  }

  await staff.update({
    status: "deactivated",
    deactivated_at: new Date(),
    deactivated_reason: reason ?? null,
  });

  if (staff.user_id) {
    await revokeStaffTokens(staff.user_id);
  }

  return staff;
}

export async function cancelInvitation(
  coopId: string,
  staffId: string,
): Promise<CooperativeStaff> {
  const staff = await getStaffMember(coopId, staffId);

  if (staff.status !== "pending_invitation") {
    throw err(
      "Only pending invitations can be cancelled.",
      "INVALID_OPERATION",
      422,
    );
  }

  await staff.update({
    status: "deactivated",
    deactivated_at: new Date(),
    deactivated_reason: "Invitation cancelled by administrator.",
    invitation_token_hash: null,
    invitation_expires_at: null,
  });

  return staff;
}

// ─── Audit log ────────────────────────────────────────────────────────────────

export async function listAuditLogs(
  coopId: string,
  filters: ListAuditLogsInput,
): Promise<{ rows: CooperativeStaffAuditLog[]; count: number }> {
  const where: Record<string, unknown> = { cooperative_id: coopId };
  if (filters.staff_id) where["staff_id"] = filters.staff_id;

  const offset = (filters.page - 1) * filters.limit;
  const { count, rows } = await CooperativeStaffAuditLog.findAndCountAll({
    where,
    order: [["created_at", "DESC"]],
    limit: filters.limit,
    offset,
  });
  return { count, rows };
}

export async function writeAuditLog(params: {
  cooperative_id: string;
  staff_id?: string | null;
  actor_user_id?: string | null;
  action: string;
  previous_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  reason?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
}): Promise<void> {
  try {
    await CooperativeStaffAuditLog.create({
      cooperative_id: params.cooperative_id,
      staff_id: params.staff_id ?? null,
      actor_user_id: params.actor_user_id ?? null,
      action: params.action,
      previous_value: params.previous_value ?? null,
      new_value: params.new_value ?? null,
      reason: params.reason ?? null,
      ip_address: params.ip_address ?? null,
      user_agent: params.user_agent ?? null,
    });
  } catch (e) {
    console.error("[writeAuditLog] Failed to write cooperative staff audit:", e);
  }
}

// ─── Internal guards ──────────────────────────────────────────────────────────

async function checkNotLastAdmin(
  coopId: string,
  staffId: string,
  role: CooperativeStaffRole,
): Promise<void> {
  if (role !== "cooperative_admin") return;

  const activeAdminCount = await CooperativeStaff.count({
    where: {
      cooperative_id: coopId,
      staff_role: "cooperative_admin",
      status: "active",
      id: { [Op.ne]: staffId },
    },
  });

  if (activeAdminCount === 0) {
    throw err(
      "Cannot remove the last active cooperative administrator. Assign a replacement administrator first.",
      "LAST_ADMIN",
      422,
    );
  }
}
