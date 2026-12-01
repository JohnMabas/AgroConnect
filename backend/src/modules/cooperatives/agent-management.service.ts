import crypto from "node:crypto";
import { Op } from "sequelize";
import {
  AgentApplication,
  AgentInvitation,
  AgentProfile,
  AssistedFarmerRegistration,
  CooperativeMembership,
  CooperativeProfile,
  FarmerProfile,
  Role,
  User,
  UserRole,
  sequelize,
} from "../../database/models/index.js";
import { dispatchNotification } from "../notifications/notifications.service.js";
import { writeAgentActivity } from "../farmer-protection/farmer-protection.audit.js";
import { createRelationship } from "../farmer-protection/farmer-protection.service.js";

function err(message: string, code: string, status = 400): Error {
  return Object.assign(new Error(message), { code, status });
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function makeToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function makeFarmerId(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `AGC-FRM-${n}`;
}

async function generateUniqueFarmerId(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const id = makeFarmerId();
    const exists = await FarmerProfile.findOne({ where: { farmer_id: id } as any });
    if (!exists) return id;
  }
  return `AGC-FRM-${Date.now().toString().slice(-6)}`;
}

async function getOwnedApprovedCoop(coopId: string, ownerId: string) {
  const coop = await CooperativeProfile.findOne({ where: { id: coopId, registered_by_user_id: ownerId } });
  if (!coop) throw err("Cooperative not found or not owned by you.", "NOT_FOUND", 404);
  if (coop.verification_status !== "approved") throw err("Cooperative must be approved.", "INVALID_OPERATION", 422);
  return coop;
}

async function ensureAgentRole(userId: string, tx?: any) {
  const role = await Role.findOne({ where: { name: "cooperative_agent" }, transaction: tx });
  if (!role) throw err("cooperative_agent role missing.", "CONFIG_ERROR", 500);
  await UserRole.findOrCreate({ where: { user_id: userId, role_id: role.id }, defaults: { user_id: userId, role_id: role.id }, transaction: tx });
}

async function upsertAgentProfile(params: { userId: string; cooperativeId: string; invitedByUserId: string; fullName?: string | null; phone?: string | null; email?: string | null; status: any; verificationStatus: any; }, tx?: any) {
  const [profile] = await AgentProfile.findOrCreate({
    where: { user_id: params.userId, cooperative_id: params.cooperativeId } as any,
    defaults: {
      user_id: params.userId,
      cooperative_id: params.cooperativeId,
      full_name: params.fullName || "Agent",
      phone_number: params.phone || "unknown",
      email: params.email ?? null,
      status: params.status,
      verification_status: params.verificationStatus,
      invited_by_user_id: params.invitedByUserId,
    } as any,
    transaction: tx,
  });
  await profile.update({
    full_name: params.fullName || profile.full_name,
    phone_number: params.phone || profile.phone_number,
    email: params.email ?? profile.email,
    status: params.status,
    verification_status: params.verificationStatus,
  } as any, { transaction: tx });
  return profile;
}

export async function inviteAgentToCooperative(ownerId: string, coopId: string, data: any) {
  const coop = await getOwnedApprovedCoop(coopId, ownerId);
  const normalizedEmail = data.email?.trim().toLowerCase() || null;
  const normalizedPhone = data.phone_number?.trim() || null;
  const existingUser = await User.findOne({
    where: normalizedEmail ? { email: normalizedEmail } : normalizedPhone ? { phone_number: normalizedPhone } : undefined as any,
  });
  if (existingUser && existingUser.id === ownerId) throw err("You cannot invite yourself.", "INVALID_OPERATION", 422);

  const expiresAt = new Date(Date.now() + (data.expires_in_days || 7) * 24 * 60 * 60 * 1000);
  const rawToken = existingUser ? null : makeToken();
  const tokenHash = rawToken ? hashToken(rawToken) : null;

  const invite = await AgentInvitation.create({
    cooperative_id: coop.id,
    invited_by_user_id: ownerId,
    invited_user_id: existingUser?.id ?? null,
    full_name: data.full_name ?? existingUser?.display_name ?? null,
    phone_number: normalizedPhone ?? existingUser?.phone_number ?? null,
    email: normalizedEmail ?? existingUser?.email ?? null,
    message: data.message ?? null,
    responsibilities: data.responsibilities ?? null,
    token_hash: tokenHash,
    status: "INVITED",
    expires_at: expiresAt,
    metadata: { invited_existing_user: !!existingUser },
  } as any);

  if (existingUser) {
    await ensureAgentRole(existingUser.id);
    await upsertAgentProfile({
      userId: existingUser.id, cooperativeId: coop.id, invitedByUserId: ownerId,
      fullName: data.full_name ?? existingUser.display_name, phone: normalizedPhone ?? existingUser.phone_number, email: normalizedEmail ?? existingUser.email,
      status: "invited", verificationStatus: "pending",
    });
    await dispatchNotification({
      user_id: existingUser.id,
      notification_type: "agent_invited",
      title: "Cooperative agent invitation",
      message: `${coop.cooperative_name} invited you to join as an agent.`,
      related_entity_type: "agent_invitation",
      related_entity_id: invite.id,
      action_url: "/agent/invitations",
      dedupe_key: `agent_invite:${invite.id}:${existingUser.id}`,
    } as any).catch(() => {});
  } else {
    // best-effort external notification through notification service channels when configured
    if (normalizedEmail || normalizedPhone) {
      await dispatchNotification({
        user_id: ownerId,
        notification_type: "system_announcement",
        title: "Agent invitation created",
        message: `Invitation link created for ${normalizedEmail || normalizedPhone}. Share it securely with the agent.`,
        related_entity_type: "agent_invitation",
        related_entity_id: invite.id,
        action_url: "/cooperatives/agents",
        dedupe_key: `agent_invite_owner:${invite.id}`,
      } as any).catch(() => {});
    }
  }

  await writeAgentActivity({
    agent_user_id: existingUser?.id ?? null,
    cooperative_id: coop.id,
    action: "agent_invitation_created",
    description: `Invitation created for ${normalizedEmail || normalizedPhone || data.full_name || "agent"}`,
    metadata: { invitation_id: invite.id, existing_user: !!existingUser },
  } as any).catch(() => {});

  return { invitation: invite.toJSON(), invite_token: rawToken, invite_link: rawToken ? `/register?invite=${rawToken}` : null };
}

export async function listCooperativeInvitations(ownerId: string, coopId: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  return AgentInvitation.findAll({ where: { cooperative_id: coopId } as any, order: [["created_at", "DESC"]] });
}

export async function acceptAgentInvitation(userId: string, invitationId: string) {
  const user = await User.findByPk(userId);
  if (!user) throw err("User not found.", "NOT_FOUND", 404);
  const invite = await AgentInvitation.findByPk(invitationId);
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  if (invite.invited_user_id && invite.invited_user_id !== userId) throw err("Invitation is not for this user.", "FORBIDDEN", 403);
  if (invite.email && user.email && invite.email.toLowerCase() !== user.email.toLowerCase()) throw err("Invitation email mismatch.", "FORBIDDEN", 403);
  if (invite.status !== "INVITED") throw err("Invitation cannot be accepted in current status.", "INVALID_OPERATION", 422);
  if (invite.expires_at && invite.expires_at.getTime() < Date.now()) {
    await invite.update({ status: "EXPIRED" } as any);
    throw err("Invitation expired.", "INVALID_OPERATION", 422);
  }
  await sequelize.transaction(async (tx) => {
    await ensureAgentRole(userId, tx);
    await upsertAgentProfile({ userId, cooperativeId: invite.cooperative_id, invitedByUserId: invite.invited_by_user_id, fullName: invite.full_name || user.display_name, phone: invite.phone_number || user.phone_number, email: invite.email || user.email, status: "invited", verificationStatus: "pending" }, tx);
    await invite.update({ invited_user_id: userId, status: "ACCEPTED_PENDING_APPROVAL", accepted_at: new Date() } as any, { transaction: tx });
  });
  await writeAgentActivity({ agent_user_id: userId, cooperative_id: invite.cooperative_id, action: "agent_invitation_accepted", resource_type: "agent_invitation", resource_id: invite.id } as any).catch(() => {});
  return invite;
}

export async function declineAgentInvitation(userId: string, invitationId: string) {
  const invite = await AgentInvitation.findByPk(invitationId);
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  if (invite.invited_user_id && invite.invited_user_id !== userId) throw err("Not allowed.", "FORBIDDEN", 403);
  if (invite.status !== "INVITED") throw err("Invitation cannot be declined.", "INVALID_OPERATION", 422);
  await invite.update({ status: "DECLINED", declined_at: new Date(), invited_user_id: invite.invited_user_id ?? userId } as any);
  return invite;
}

export async function approveAgentInvitation(ownerId: string, coopId: string, invitationId: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const invite = await AgentInvitation.findOne({ where: { id: invitationId, cooperative_id: coopId } as any });
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  if (!invite.invited_user_id) throw err("Invite has no user account yet.", "INVALID_OPERATION", 422);
  if (!["ACCEPTED_PENDING_APPROVAL", "INVITED"].includes(invite.status)) throw err("Invalid invitation status.", "INVALID_OPERATION", 422);
  await sequelize.transaction(async (tx) => {
    await ensureAgentRole(invite.invited_user_id!, tx);
    await upsertAgentProfile({ userId: invite.invited_user_id!, cooperativeId: coopId, invitedByUserId: invite.invited_by_user_id, fullName: invite.full_name, phone: invite.phone_number, email: invite.email, status: "active", verificationStatus: "approved" }, tx);
    await invite.update({ status: "ACTIVE", approved_at: new Date(), approved_by_user_id: ownerId } as any, { transaction: tx });
  });
  await dispatchNotification({ user_id: invite.invited_user_id, notification_type: "agent_verification_approved", title: "Agent membership approved", message: "Your cooperative agent membership has been approved.", action_url: "/agent/dashboard" } as any).catch(() => {});
  return invite;
}

export async function rejectAgentInvitation(ownerId: string, coopId: string, invitationId: string, reason?: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const invite = await AgentInvitation.findOne({ where: { id: invitationId, cooperative_id: coopId } as any });
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  await invite.update({ status: "REJECTED", rejected_reason: reason ?? null } as any);
  if (invite.invited_user_id) {
    await AgentProfile.update({ status: "removed", verification_status: "rejected" } as any, { where: { user_id: invite.invited_user_id, cooperative_id: coopId } as any });
  }
  return invite;
}

export async function applyToCooperative(agentUserId: string, coopId: string, message?: string) {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop || coop.verification_status !== "approved") throw err("Approved cooperative not found.", "NOT_FOUND", 404);
  const user = await User.findByPk(agentUserId);
  if (!user) throw err("User not found.", "NOT_FOUND", 404);
  await ensureAgentRole(agentUserId);
  const existing = await AgentApplication.findOne({ where: { agent_user_id: agentUserId, cooperative_id: coopId, status: "PENDING" } as any });
  if (existing) throw err("Application already pending.", "CONFLICT", 409);
  const app = await AgentApplication.create({ cooperative_id: coopId, agent_user_id: agentUserId, status: "PENDING", message: message ?? null } as any);
  await writeAgentActivity({ agent_user_id: agentUserId, cooperative_id: coopId, action: "agent_application_submitted", resource_type: "agent_application", resource_id: app.id } as any).catch(() => {});
  return app;
}

export async function listAgentApplications(ownerId: string, coopId: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  return AgentApplication.findAll({ where: { cooperative_id: coopId } as any, order: [["created_at", "DESC"]] });
}

export async function listMyAgentApplications(agentUserId: string) {
  return AgentApplication.findAll({ where: { agent_user_id: agentUserId } as any, order: [["created_at", "DESC"]] });
}

export async function reviewAgentApplication(ownerId: string, coopId: string, applicationId: string, approve: boolean, reason?: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const app = await AgentApplication.findOne({ where: { id: applicationId, cooperative_id: coopId } as any });
  if (!app) throw err("Application not found.", "NOT_FOUND", 404);
  if (app.status !== "PENDING") throw err("Application already reviewed.", "INVALID_OPERATION", 422);
  await sequelize.transaction(async (tx) => {
    await app.update({ status: approve ? "APPROVED" : "REJECTED", reviewed_by_user_id: ownerId, reviewed_at: new Date(), rejection_reason: approve ? null : (reason ?? null) } as any, { transaction: tx });
    await ensureAgentRole(app.agent_user_id, tx);
    await upsertAgentProfile({ userId: app.agent_user_id, cooperativeId: coopId, invitedByUserId: ownerId, status: approve ? "active" : "removed", verificationStatus: approve ? "approved" : "rejected" }, tx);
  });
  await dispatchNotification({ user_id: app.agent_user_id, notification_type: approve ? "agent_verification_approved" : "agent_verification_rejected", title: approve ? "Application approved" : "Application rejected", message: approve ? "Your cooperative application was approved." : (reason || "Your cooperative application was rejected."), action_url: "/agent/dashboard" } as any).catch(() => {});
  return app;
}

async function revokeAgentRelationships(coopId: string, agentUserId: string, reason: string) {
  const { FarmerAgentRelationship, FarmerAgentPermission, FarmerConsentRecord } = await import("../../database/models/index.js");
  const rels = await FarmerAgentRelationship.findAll({ where: { cooperative_id: coopId, agent_user_id: agentUserId, status: { [Op.in]: ["pending","active","suspended"] } } as any });
  for (const r of rels) {
    const nextStatus = r.status === "pending" ? "rejected" : "revoked";
    await r.update({ status: nextStatus, consent_revoked_at: new Date(), rejection_reason: reason } as any);
    await FarmerAgentPermission.update({ is_granted: false, revoked_at: new Date() } as any, { where: { relationship_id: r.id } as any });
    await FarmerConsentRecord.create({ relationship_id: r.id, farmer_user_id: r.farmer_user_id, agent_user_id: r.agent_user_id, cooperative_id: r.cooperative_id, action: nextStatus === "rejected" ? "consent_rejected" : "consent_revoked", method: "in_app", metadata: { reason, by: "cooperative" }, verification_status: "VERIFIED", created_at: new Date() } as any).catch(()=>{});
  }
  try { const { logoutAllSessions } = await import("../auth/auth.service.js"); await logoutAllSessions(agentUserId); } catch {}
}

export async function suspendAgentMembership(ownerId: string, coopId: string, agentUserId: string, reason?: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  await AgentProfile.update({ status: "suspended", verification_status: "suspended", suspended_at: new Date() } as any, { where: { user_id: agentUserId, cooperative_id: coopId } as any });
  await AgentInvitation.update({ status: "SUSPENDED" } as any, { where: { invited_user_id: agentUserId, cooperative_id: coopId, status: "ACTIVE" } as any });
  await revokeAgentRelationships(coopId, agentUserId, reason || "Agent suspended by cooperative");
  await writeAgentActivity({ agent_user_id: agentUserId, cooperative_id: coopId, action: "agent_suspended_by_cooperative", description: reason ?? null } as any).catch(() => {});
  return { ok: true };
}

export async function removeAgentMembership(ownerId: string, coopId: string, agentUserId: string, reason?: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  await AgentProfile.update({ status: "removed", removed_at: new Date() } as any, { where: { user_id: agentUserId, cooperative_id: coopId } as any });
  await AgentInvitation.update({ status: "REMOVED", rejected_reason: reason ?? null } as any, { where: { invited_user_id: agentUserId, cooperative_id: coopId } as any });
  await revokeAgentRelationships(coopId, agentUserId, reason || "Agent removed by cooperative");
  await writeAgentActivity({ agent_user_id: agentUserId, cooperative_id: coopId, action: "agent_removed_by_cooperative", description: reason ?? null } as any).catch(() => {});
  return { ok: true };
}

export async function assignFarmersToAgent(ownerId: string, coopId: string, data: any) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const agentProfile = await AgentProfile.findOne({ where: { user_id: data.agent_user_id, cooperative_id: coopId, status: "active" } as any });
  if (!agentProfile) throw err("Active cooperative agent required.", "INVALID_OPERATION", 422);

  const results: any[] = [];
  for (const farmerUserId of data.farmer_user_ids as string[]) {
    const membership = await CooperativeMembership.findOne({ where: { cooperative_id: coopId, farmer_user_id: farmerUserId, status: "active" } as any });
    if (!membership) {
      results.push({ farmer_user_id: farmerUserId, status: "skipped", reason: "Farmer not active in cooperative" });
      continue;
    }
    const rel = await createRelationship(ownerId, "cooperative", {
      farmer_user_id: farmerUserId,
      agent_user_id: data.agent_user_id,
      cooperative_id: coopId,
      permissions: data.permissions,
      responsibilities: data.responsibilities,
      assignment_note: data.assignment_note,
      expires_at: data.expires_at,
    } as any);
    results.push({ farmer_user_id: farmerUserId, status: "pending_consent", relationship_id: rel.id });
  }
  return { assignments: results };
}

export async function listCooperativeAssignments(ownerId: string, coopId: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const { FarmerAgentRelationship, FarmerAgentPermission } = await import("../../database/models/index.js");
  return FarmerAgentRelationship.findAll({
    where: { cooperative_id: coopId } as any,
    include: [{ model: FarmerAgentPermission, as: "permissions", required: false }],
    order: [["created_at", "DESC"]],
  });
}

export async function createAssistedFarmerRegistration(agentUserId: string, coopId: string, data: any) {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop || coop.verification_status !== "approved") throw err("Approved cooperative not found.", "NOT_FOUND", 404);
  const agentProfile = await AgentProfile.findOne({ where: { user_id: agentUserId, cooperative_id: coopId, status: "active", verification_status: "approved" } as any });
  if (!agentProfile) throw err("Active approved agent membership required.", "FORBIDDEN", 403);

  const dupWhere: any[] = [];
  if (data.phone_number) dupWhere.push({ phone_number: data.phone_number });
  if (data.email) dupWhere.push({ email: data.email.toLowerCase() });
  const possibleUsers = dupWhere.length ? await User.findAll({ where: { [Op.or]: dupWhere } as any, limit: 5 }) : [];
  const duplicateFlags = { possible_users: possibleUsers.map(u => ({ id: u.id, display_name: u.display_name, phone_number: u.phone_number, email: u.email })) };

  const reg = await AssistedFarmerRegistration.create({
    cooperative_id: coopId,
    agent_user_id: agentUserId,
    status: "PENDING_REVIEW",
    registration_data: data,
    duplicate_flags: duplicateFlags,
  } as any);

  await writeAgentActivity({ agent_user_id: agentUserId, cooperative_id: coopId, action: "assisted_farmer_registration_submitted", resource_type: "assisted_farmer_registration", resource_id: reg.id, metadata: { duplicate_count: possibleUsers.length } } as any).catch(() => {});
  return reg;
}

export async function listAssistedFarmerRegistrations(ownerId: string, coopId: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  return AssistedFarmerRegistration.findAll({ where: { cooperative_id: coopId } as any, order: [["created_at", "DESC"]] });
}

export async function listMyAssistedFarmerRegistrations(agentUserId: string) {
  return AssistedFarmerRegistration.findAll({ where: { agent_user_id: agentUserId } as any, order: [["created_at", "DESC"]] });
}

export async function reviewAssistedFarmerRegistration(ownerId: string, coopId: string, regId: string, approve: boolean, notes?: string) {
  await getOwnedApprovedCoop(coopId, ownerId);
  const reg = await AssistedFarmerRegistration.findOne({ where: { id: regId, cooperative_id: coopId } as any });
  if (!reg) throw err("Registration not found.", "NOT_FOUND", 404);
  if (reg.status !== "PENDING_REVIEW") throw err("Registration already reviewed.", "INVALID_OPERATION", 422);

  let farmerUserId = reg.farmer_user_id;
  let farmerProfileId = reg.farmer_profile_id;

  if (approve) {
    const data: any = reg.registration_data || {};
    await sequelize.transaction(async (tx) => {
      const farmerId = await generateUniqueFarmerId();
      const isContactless = !data.phone_number && !data.email;
      const user = await User.create({
        display_name: data.full_name,
        phone_number: data.phone_number || null,
        email: data.email ? String(data.email).toLowerCase() : null,
        status: "active",
        is_contactless: isContactless,
      } as any, { transaction: tx });
      const farmerRole = await Role.findOne({ where: { name: "farmer" }, transaction: tx });
      if (farmerRole) await UserRole.findOrCreate({ where: { user_id: user.id, role_id: farmerRole.id }, defaults: { user_id: user.id, role_id: farmerRole.id } as any, transaction: tx });
      const profile = await FarmerProfile.create({
        user_id: user.id,
        farmer_id: farmerId,
        farm_name: data.full_name ? `${data.full_name} Farm` : null,
        farm_location: data.farming_location || [data.village, data.community, data.local_government_area, data.state_or_region].filter(Boolean).join(", ") || null,
        farm_size: data.farm_size ?? null,
        farm_size_unit: data.farm_size_unit || "hectares",
        primary_produce_interests: data.main_crops || data.produce_categories || [],
        farming_description: data.accessibility_notes || null,
        verification_status: "unverified",
        phone_ownership: data.phone_ownership || (data.phone_number ? "personal" : "none"),
        preferred_language: data.preferred_language || null,
        requires_assisted_support: data.requires_assisted_support ?? true,
        registration_method: data.registration_method || "agent_assisted",
        registered_by_agent_user_id: reg.agent_user_id,
        registered_by_cooperative_id: coopId,
        assisted_registration_notes: data.consent_statement || null,
        village: data.village || null,
        ward: data.ward || null,
        lga: data.local_government_area || null,
        state_or_region: data.state_or_region || null,
        country: data.country || "Nigeria",
        approx_age: data.approx_age ?? null,
        gender: data.gender || null,
      } as any, { transaction: tx });
      await CooperativeMembership.findOrCreate({
        where: { cooperative_id: coopId, farmer_user_id: user.id } as any,
        defaults: { cooperative_id: coopId, farmer_user_id: user.id, status: "active", membership_role: "member", joined_at: new Date(), approved_by_user_id: ownerId } as any,
        transaction: tx,
      });
      farmerUserId = user.id;
      farmerProfileId = profile.id;
      await reg.update({ status: "APPROVED", reviewed_by_user_id: ownerId, reviewed_at: new Date(), review_notes: notes ?? null, farmer_user_id: user.id, farmer_profile_id: profile.id } as any, { transaction: tx });
    });
  } else {
    await reg.update({ status: "REJECTED", reviewed_by_user_id: ownerId, reviewed_at: new Date(), review_notes: notes ?? null } as any);
  }

  await writeAgentActivity({ agent_user_id: reg.agent_user_id, farmer_user_id: farmerUserId, cooperative_id: coopId, action: approve ? "assisted_farmer_registration_approved" : "assisted_farmer_registration_rejected", resource_type: "assisted_farmer_registration", resource_id: reg.id, description: notes ?? null } as any).catch(() => {});
  return reg;
}

export async function listMyAgentInvitations(userId: string) {
  const user = await User.findByPk(userId);
  if (!user) throw err("User not found.", "NOT_FOUND", 404);
  const where: any = { [Op.or]: [{ invited_user_id: userId }] };
  if (user.email) where[Op.or].push({ email: user.email.toLowerCase() });
  if (user.phone_number) where[Op.or].push({ phone_number: user.phone_number });
  return AgentInvitation.findAll({ where, order: [["created_at", "DESC"]], limit: 100 });
}

export async function getInvitationByToken(token: string) {
  const tokenHash = hashToken(token);
  const invite = await AgentInvitation.findOne({ where: { token_hash: tokenHash } as any });
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  if (invite.expires_at && invite.expires_at.getTime() < Date.now() && invite.status === "INVITED") {
    await invite.update({ status: "EXPIRED" } as any);
  }
  const coop = await CooperativeProfile.findByPk(invite.cooperative_id);
  return { invitation: invite, cooperative: coop };
}

export async function attachInviteTokenToUser(userId: string, token: string) {
  const tokenHash = hashToken(token);
  const invite = await AgentInvitation.findOne({ where: { token_hash: tokenHash } as any });
  if (!invite) throw err("Invitation not found.", "NOT_FOUND", 404);
  if (invite.status !== "INVITED") throw err("Invitation no longer active.", "INVALID_OPERATION", 422);
  if (invite.expires_at && invite.expires_at.getTime() < Date.now()) throw err("Invitation expired.", "INVALID_OPERATION", 422);
  await invite.update({ invited_user_id: userId } as any);
  await ensureAgentRole(userId);
  await upsertAgentProfile({ userId, cooperativeId: invite.cooperative_id, invitedByUserId: invite.invited_by_user_id, fullName: invite.full_name, phone: invite.phone_number, email: invite.email, status: "invited", verificationStatus: "pending" });
  return invite;
}
