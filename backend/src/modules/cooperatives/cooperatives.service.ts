import { createHash } from "node:crypto";
import path from "node:path";
import { Op, Transaction } from "sequelize";
import {
  CooperativeProfile,
  CooperativeMembership,
  CooperativeAgentAssignment,
  CooperativeReviewHistory,
  Verification,
  VerificationDocument,
  UserRole,
  Role,
  User,
} from "../../database/models/index.js";
import { privateDocumentStorage } from "../../integrations/storage/index.js";
import { dispatchNotification } from "../notifications/notifications.service.js";
import { detectVerificationDocument } from "../verifications/verification-document-validation.js";
import type {
  CreateCooperativeInput,
  UpdateCooperativeInput,
  AssignAgentInput,
} from "./cooperatives.validation.js";
import type {
  CooperativeData,
  CooperativeReviewHistoryData,
  CooperativeDocumentData,
  MembershipData,
  AgentAssignmentData,
  CooperativeVerificationStatus,
  MembershipStatus,
  MembershipRole,
  AgentAssignmentStatus,
} from "./cooperatives.types.js";

// ─── Builders ─────────────────────────────────────────────────────────────────

export function buildCooperativeData(coop: CooperativeProfile): CooperativeData {
  return {
    id: coop.id,
    registered_by_user_id: coop.registered_by_user_id,
    cooperative_name: coop.cooperative_name,
    trading_name: coop.trading_name ?? null,
    registration_number: coop.registration_number ?? null,
    cooperative_type: coop.cooperative_type ?? null,
    description: coop.description ?? null,
    member_count: coop.member_count ?? null,
    main_activities: coop.main_activities ?? null,
    main_produce: coop.main_produce ?? null,
    country: coop.country ?? null,
    state_or_region: coop.state_or_region ?? null,
    local_government_area: coop.local_government_area ?? null,
    community: coop.community ?? null,
    address: coop.address ?? null,
    postal_address: coop.postal_address ?? null,
    contact_person_name: coop.contact_person_name ?? null,
    contact_phone: coop.contact_phone ?? null,
    contact_email: coop.contact_email ?? null,
    alt_contact_phone: coop.alt_contact_phone ?? null,
    website: coop.website ?? null,
    representative_name: coop.representative_name ?? null,
    representative_position: coop.representative_position ?? null,
    representative_phone: coop.representative_phone ?? null,
    representative_email: coop.representative_email ?? null,
    logo_url: coop.logo_url ?? null,
    date_of_registration: coop.date_of_registration ?? null,
    application_reference: coop.application_reference ?? null,
    submitted_at: coop.submitted_at ?? null,
    verification_status: (coop.verification_status ?? "pending") as CooperativeVerificationStatus,
    approval_notes: coop.approval_notes ?? null,
    approved_by_user_id: coop.approved_by_user_id ?? null,
    approved_at: coop.approved_at ?? null,
    additional_info_request: coop.additional_info_request ?? null,
    additional_info_requested_at: coop.additional_info_requested_at ?? null,
    additional_info_requested_by: coop.additional_info_requested_by ?? null,
    resubmitted_at: coop.resubmitted_at ?? null,
    suspension_reason: coop.suspension_reason ?? null,
    suspended_at: coop.suspended_at ?? null,
    suspended_by_user_id: coop.suspended_by_user_id ?? null,
    reactivated_at: coop.reactivated_at ?? null,
    reactivated_by_user_id: coop.reactivated_by_user_id ?? null,
    reactivation_reason: coop.reactivation_reason ?? null,
    created_at: coop.created_at!,
    updated_at: coop.updated_at!,
  };
}

export function buildReviewHistoryData(h: CooperativeReviewHistory): CooperativeReviewHistoryData {
  return {
    id: h.id,
    cooperative_id: h.cooperative_id,
    actor_user_id: h.actor_user_id ?? null,
    action: h.action,
    previous_status: h.previous_status ?? null,
    new_status: h.new_status,
    notes: h.notes ?? null,
    created_at: h.created_at!,
  };
}

export function buildMembershipData(m: CooperativeMembership): MembershipData {
  return {
    id: m.id,
    cooperative_id: m.cooperative_id,
    farmer_user_id: m.farmer_user_id,
    membership_number: m.membership_number ?? null,
    membership_role: (m.membership_role ?? "member") as MembershipRole,
    status: (m.status ?? "pending") as MembershipStatus,
    joined_at: m.joined_at ?? null,
    approved_by_user_id: m.approved_by_user_id ?? null,
    created_at: m.created_at!,
    updated_at: m.updated_at!,
  };
}

export function buildAgentAssignmentData(a: CooperativeAgentAssignment): AgentAssignmentData {
  return {
    id: a.id,
    cooperative_id: a.cooperative_id,
    agent_user_id: a.agent_user_id,
    assigned_by_user_id: a.assigned_by_user_id,
    status: (a.status ?? "active") as AgentAssignmentStatus,
    assigned_at: a.assigned_at!,
    created_at: a.created_at!,
    updated_at: a.updated_at!,
  };
}

// ─── Application reference ────────────────────────────────────────────────────

export async function generateApplicationReference(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 20; attempt++) {
    const n = Math.floor(100000 + Math.random() * 900000);
    const ref = `COOP-${year}-${n}`;
    const existing = await CooperativeProfile.findOne({
      where: { application_reference: ref },
      attributes: ["id"],
    });
    if (!existing) return ref;
  }
  // Fallback using timestamp
  return `COOP-${year}-${Date.now().toString().slice(-6)}`;
}

// ─── Review history ───────────────────────────────────────────────────────────

export async function writeReviewHistory(
  cooperativeId: string,
  actorUserId: string | null,
  action: string,
  previousStatus: string | null,
  newStatus: string,
  notes?: string | null,
  t?: Transaction,
): Promise<void> {
  await CooperativeReviewHistory.create(
    {
      cooperative_id: cooperativeId,
      actor_user_id: actorUserId,
      action,
      previous_status: previousStatus ?? null,
      new_status: newStatus,
      notes: notes ?? null,
    },
    { transaction: t },
  );
}

// ─── Cooperative CRUD ─────────────────────────────────────────────────────────

export async function createCooperative(
  userId: string,
  data: CreateCooperativeInput,
): Promise<CooperativeData> {
  const application_reference = await generateApplicationReference();
  const coop = await CooperativeProfile.create({
    registered_by_user_id: userId,
    verification_status: "pending",
    application_reference,
    submitted_at: new Date(),
    ...data,
  });
  await writeReviewHistory(coop.id, userId, "submitted", null, "pending");
  // Notify admins — best effort
  await notifyAdmins(
    "New cooperative application",
    `A new cooperative application has been submitted: ${coop.cooperative_name} (${application_reference}).`,
    coop.id,
  ).catch(() => {});
  return buildCooperativeData(coop);
}

export async function getMyCooperative(userId: string): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findOne({
    where: { registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  return buildCooperativeData(coop);
}

export async function updateMyCooperative(
  userId: string,
  coopId: string,
  data: UpdateCooperativeInput,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), {
      code: "NOT_FOUND",
    });
  }
  await coop.update(data);
  return buildCooperativeData(coop);
}

export async function getCooperativeById(id: string): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(id);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  return buildCooperativeData(coop);
}

export async function listApprovedCooperatives(
  page: number,
  limit: number,
): Promise<{ cooperatives: CooperativeData[]; total: number }> {
  const offset = (page - 1) * limit;
  const { count, rows } = await CooperativeProfile.findAndCountAll({
    where: { verification_status: "approved" },
    limit,
    offset,
    order: [["cooperative_name", "ASC"]],
  });
  return {
    cooperatives: rows.map(buildCooperativeData),
    total: count,
  };
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export async function adminListCooperatives(
  status: string | undefined,
  page: number,
  limit: number,
  search?: string,
  state?: string,
): Promise<{ cooperatives: CooperativeData[]; total: number; counts: Record<string, number> }> {
  const offset = (page - 1) * limit;
  const where: Record<string, unknown> = {};
  if (status) where["verification_status"] = status;
  if (state) where["state_or_region"] = state;
  if (search) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (where as any)[Op.or] = [
      { cooperative_name: { [Op.iLike]: `%${search}%` } },
      { application_reference: { [Op.iLike]: `%${search}%` } },
      { registration_number: { [Op.iLike]: `%${search}%` } },
      { representative_name: { [Op.iLike]: `%${search}%` } },
    ];
  }

  const { count, rows } = await CooperativeProfile.findAndCountAll({
    where,
    limit,
    offset,
    order: [["created_at", "DESC"]],
  });

  // Status counts for filter tabs
  const allStatuses = [
    "pending", "under_review", "more_info_required", "resubmitted",
    "approved", "rejected", "suspended", "deactivated",
  ];
  const countResults = await Promise.all(
    allStatuses.map(async (s) => {
      const n = await CooperativeProfile.count({ where: { verification_status: s } });
      return [s, n] as [string, number];
    }),
  );
  const counts = Object.fromEntries(countResults);
  counts["all"] = await CooperativeProfile.count();

  return {
    cooperatives: rows.map(buildCooperativeData),
    total: count,
    counts,
  };
}

export async function adminApproveCooperative(
  adminUserId: string,
  coopId: string,
  notes?: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  const previousStatus = coop.verification_status ?? "pending";
  await coop.update({
    verification_status: "approved",
    approved_by_user_id: adminUserId,
    approved_at: new Date(),
    approval_notes: notes ?? null,
  });
  await writeReviewHistory(coop.id, adminUserId, "approved", previousStatus, "approved", notes);
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Cooperative application approved", message: `Congratulations! Your cooperative application for "${coop.cooperative_name}" has been approved.${notes ? ` Note: ${notes}` : ""}`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/dashboard",
    dedupe_key: `coop_approved:${coop.id}:${adminUserId}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

export async function adminRejectCooperative(
  adminUserId: string,
  coopId: string,
  notes: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  const previousStatus = coop.verification_status ?? "pending";
  await coop.update({
    verification_status: "rejected",
    approved_by_user_id: adminUserId,
    approval_notes: notes,
  });
  await writeReviewHistory(coop.id, adminUserId, "rejected", previousStatus, "rejected", notes);
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Cooperative application rejected", message: `Your cooperative application for "${coop.cooperative_name}" was not approved. Reason: ${notes}`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/register",
    dedupe_key: `coop_rejected:${coop.id}:${adminUserId}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

export async function adminSuspendCooperative(
  adminUserId: string,
  coopId: string,
  notes: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  if (coop.verification_status !== "approved") {
    throw Object.assign(
      new Error("Only approved cooperatives can be suspended."),
      { code: "INVALID_STATUS" },
    );
  }
  const previousStatus = coop.verification_status ?? "approved";
  await coop.update({
    verification_status: "suspended",
    suspension_reason: notes,
    suspended_at: new Date(),
    suspended_by_user_id: adminUserId,
    approval_notes: notes,
  });
  await writeReviewHistory(coop.id, adminUserId, "suspended", previousStatus, "suspended", notes);
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Cooperative suspended", message: `Your cooperative "${coop.cooperative_name}" has been suspended. Reason: ${notes}`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/dashboard",
    dedupe_key: `coop_suspended:${coop.id}:${adminUserId}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

export async function adminRequestMoreInfo(
  adminUserId: string,
  coopId: string,
  request: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  const disallowedStatuses: CooperativeVerificationStatus[] = ["approved", "rejected", "deactivated"];
  if (disallowedStatuses.includes((coop.verification_status ?? "pending") as CooperativeVerificationStatus)) {
    throw Object.assign(
      new Error("Cannot request more information for a cooperative in this status."),
      { code: "INVALID_STATUS" },
    );
  }
  const previousStatus = coop.verification_status ?? "pending";
  await coop.update({
    verification_status: "more_info_required",
    additional_info_request: request,
    additional_info_requested_at: new Date(),
    additional_info_requested_by: adminUserId,
  });
  await writeReviewHistory(
    coop.id, adminUserId, "more_info_required",
    previousStatus, "more_info_required", request,
  );
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Additional information required", message: `Your cooperative application for "${coop.cooperative_name}" requires additional information: ${request.slice(0, 200)}${request.length > 200 ? "…" : ""}`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/register",
    dedupe_key: `coop_more_info:${coop.id}:${Date.now()}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

export async function cooperativeResubmit(
  userId: string,
  coopId: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), { code: "NOT_FOUND" });
  }
  if (coop.verification_status !== "more_info_required") {
    throw Object.assign(
      new Error("You can only resubmit an application that has been marked as requiring more information."),
      { code: "INVALID_STATUS" },
    );
  }
  await coop.update({
    verification_status: "resubmitted",
    resubmitted_at: new Date(),
  });
  await writeReviewHistory(coop.id, userId, "resubmitted", "more_info_required", "resubmitted");
  // Notify admins — best effort
  await notifyAdmins(
    "Cooperative application resubmitted",
    `${coop.cooperative_name} (${coop.application_reference ?? coop.id}) has resubmitted their application.`,
    coop.id,
  ).catch(() => {});
  return buildCooperativeData(coop);
}

export async function adminReactivateCooperative(
  adminUserId: string,
  coopId: string,
  reason: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  if (coop.verification_status !== "suspended") {
    throw Object.assign(
      new Error("Only suspended cooperatives can be reactivated."),
      { code: "INVALID_STATUS" },
    );
  }
  await coop.update({
    verification_status: "approved",
    reactivated_at: new Date(),
    reactivated_by_user_id: adminUserId,
    reactivation_reason: reason,
    suspension_reason: null,
  });
  await writeReviewHistory(coop.id, adminUserId, "reactivated", "suspended", "approved", reason);
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Cooperative reactivated", message: `Your cooperative "${coop.cooperative_name}" has been reactivated. ${reason}`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/dashboard",
    dedupe_key: `coop_reactivated:${coop.id}:${adminUserId}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

export async function getCooperativeHistory(
  coopId: string,
  requesterId: string,
  requesterRoles: string[],
): Promise<CooperativeReviewHistoryData[]> {
  const isAdmin = requesterRoles.includes("admin");
  if (!isAdmin) {
    const coop = await CooperativeProfile.findByPk(coopId);
    if (!coop || coop.registered_by_user_id !== requesterId) {
      throw Object.assign(
        new Error("You do not have permission to view the history for this cooperative."),
        { code: "FORBIDDEN" },
      );
    }
  }
  const rows = await CooperativeReviewHistory.findAll({
    where: { cooperative_id: coopId },
    order: [["created_at", "DESC"]],
    limit: 50,
  });
  return rows.map(buildReviewHistoryData);
}

export async function adminMarkUnderReview(
  adminUserId: string,
  coopId: string,
  notes?: string,
): Promise<CooperativeData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  const allowedFrom: CooperativeVerificationStatus[] = ["pending", "resubmitted"];
  if (!allowedFrom.includes((coop.verification_status ?? "pending") as CooperativeVerificationStatus)) {
    throw Object.assign(
      new Error("Cooperative must be in 'pending' or 'resubmitted' status to be moved under review."),
      { code: "INVALID_STATUS" },
    );
  }
  const previousStatus = coop.verification_status ?? "pending";
  await coop.update({ verification_status: "under_review" });
  await writeReviewHistory(coop.id, adminUserId, "under_review", previousStatus, "under_review", notes);
  await dispatchNotification({
    user_id: coop.registered_by_user_id,
    notification_type: "system_announcement",
    variables: { title: "Application under review", message: `Your cooperative application for "${coop.cooperative_name}" is now being reviewed by our team.`, },
    related_entity_type: "cooperative",
    related_entity_id: coop.id,
    action_url: "/cooperatives/application",
    dedupe_key: `coop_under_review:${coop.id}:${adminUserId}:${Date.now()}`,
  }).catch(() => {});
  return buildCooperativeData(coop);
}

// ─── Cooperative documents ────────────────────────────────────────────────────

const MAX_COOPERATIVE_DOCUMENTS = 10;

export function buildCooperativeDocumentData(doc: VerificationDocument): CooperativeDocumentData {
  return {
    id: doc.id,
    verification_id: doc.verification_id,
    document_type: doc.document_type,
    original_file_name: doc.original_file_name,
    mime_type: doc.mime_type,
    file_size_bytes: Number(doc.file_size_bytes),
    checksum_sha256: doc.checksum_sha256 ?? null,
    created_at: doc.created_at!,
  };
}

/**
 * Ensure a 'cooperative' Verification record exists for this user.
 * Returns the verification record ID.
 */
async function getOrCreateCooperativeVerification(userId: string, _coopId: string): Promise<string> {
  let ver = await Verification.findOne({
    where: { user_id: userId, verification_type: "cooperative" },
  });
  if (!ver) {
    ver = await Verification.create({
      user_id: userId,
      verification_type: "cooperative",
      status: "pending",
      submitted_at: new Date(),
    });
  }
  return ver.id;
}

export async function uploadCooperativeDocument(
  userId: string,
  coopId: string,
  file: Express.Multer.File,
  documentType: string,
): Promise<CooperativeDocumentData> {
  // Confirm cooperative ownership
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), { code: "NOT_FOUND" });
  }

  // Cannot upload to approved/rejected/suspended cooperatives
  const blockedStatuses: CooperativeVerificationStatus[] = ["rejected", "deactivated"];
  if (blockedStatuses.includes((coop.verification_status ?? "pending") as CooperativeVerificationStatus)) {
    throw Object.assign(
      new Error("Documents cannot be added to a cooperative in this status."),
      { code: "INVALID_STATUS" },
    );
  }

  const detected = detectVerificationDocument(file.buffer);
  if (!detected) {
    throw Object.assign(
      new Error("Unsupported document type. Upload a PDF, JPEG, PNG or WebP file."),
      { code: "INVALID_DOCUMENT" },
    );
  }

  const verificationId = await getOrCreateCooperativeVerification(userId, coopId);

  const existingCount = await VerificationDocument.count({ where: { verification_id: verificationId } });
  if (existingCount >= MAX_COOPERATIVE_DOCUMENTS) {
    throw Object.assign(
      new Error(`A cooperative can have at most ${MAX_COOPERATIVE_DOCUMENTS} documents.`),
      { code: "LIMIT_EXCEEDED" },
    );
  }

  const originalFileName = path
    .basename(file.originalname)
    .replace(/[^\w.-]/g, "_")
    .slice(0, 255) || `document.${detected.extension}`;

  const checksum = createHash("sha256").update(file.buffer).digest("hex");

  const stored = await privateDocumentStorage.saveDocument({
    verificationId,
    buffer: file.buffer,
    extension: detected.extension,
  });

  const doc = await VerificationDocument.create({
    verification_id: verificationId,
    uploaded_by_user_id: userId,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    document_type: documentType as any,
    original_file_name: originalFileName,
    storage_key: stored.storageKey,
    mime_type: detected.mimeType,
    file_size_bytes: file.size,
    checksum_sha256: checksum,
  });

  return buildCooperativeDocumentData(doc);
}

export async function listCooperativeDocuments(
  userId: string,
  coopId: string,
  requesterRoles: string[],
): Promise<CooperativeDocumentData[]> {
  const isAdmin = requesterRoles.includes("admin");
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  if (!isAdmin && coop.registered_by_user_id !== userId) {
    throw Object.assign(new Error("You do not have access to this cooperative's documents."), { code: "FORBIDDEN" });
  }
  const ver = await Verification.findOne({
    where: { user_id: coop.registered_by_user_id, verification_type: "cooperative" },
  });
  if (!ver) return [];
  const docs = await VerificationDocument.findAll({
    where: { verification_id: ver.id },
    order: [["created_at", "ASC"]],
  });
  return docs.map(buildCooperativeDocumentData);
}

export async function deleteCooperativeDocument(
  userId: string,
  coopId: string,
  documentId: string,
): Promise<void> {
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), { code: "NOT_FOUND" });
  }
  const ver = await Verification.findOne({
    where: { user_id: userId, verification_type: "cooperative" },
  });
  if (!ver) {
    throw Object.assign(new Error("Document not found."), { code: "NOT_FOUND" });
  }
  const doc = await VerificationDocument.findOne({
    where: { id: documentId, verification_id: ver.id },
  });
  if (!doc) {
    throw Object.assign(new Error("Document not found."), { code: "NOT_FOUND" });
  }
  await privateDocumentStorage.deleteDocument(doc.storage_key).catch(() => {});
  await doc.destroy();
}

export async function downloadCooperativeDocument(
  userId: string,
  coopId: string,
  documentId: string,
  requesterRoles: string[],
): Promise<{ buffer: Buffer; mimeType: string; originalFileName: string }> {
  const isAdmin = requesterRoles.includes("admin");
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  if (!isAdmin && coop.registered_by_user_id !== userId) {
    throw Object.assign(new Error("You do not have access to this document."), { code: "FORBIDDEN" });
  }
  const ver = await Verification.findOne({
    where: { user_id: coop.registered_by_user_id, verification_type: "cooperative" },
  });
  if (!ver) {
    throw Object.assign(new Error("Document not found."), { code: "NOT_FOUND" });
  }
  const doc = await VerificationDocument.findOne({
    where: { id: documentId, verification_id: ver.id },
  });
  if (!doc) {
    throw Object.assign(new Error("Document not found."), { code: "NOT_FOUND" });
  }
  const buffer = await privateDocumentStorage.readDocument(doc.storage_key);
  return { buffer, mimeType: doc.mime_type, originalFileName: doc.original_file_name };
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

async function notifyAdmins(title: string, message: string, coopId: string): Promise<void> {
  // Find all admin users and notify them
  const adminRole = await Role.findOne({ where: { name: "admin" } });
  if (!adminRole) return;
  const adminUserRoles = await UserRole.findAll({
    where: { role_id: adminRole.id },
    attributes: ["user_id"],
    limit: 20,
  });
  for (const ur of adminUserRoles) {
    await dispatchNotification({
      user_id: ur.user_id,
      notification_type: "system_announcement",
      variables: { title, message },
      related_entity_type: "cooperative",
      related_entity_id: coopId,
      action_url: "/admin/cooperatives",
      dedupe_key: `admin_coop_notify:${coopId}:${title.slice(0, 20)}:${ur.user_id}:${Date.now()}`,
    });
  }
}

// ─── Membership ───────────────────────────────────────────────────────────────

export async function requestMembership(
  farmerUserId: string,
  coopId: string,
): Promise<MembershipData> {
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found."), { code: "NOT_FOUND" });
  }
  if (coop.verification_status !== "approved") {
    throw Object.assign(
      new Error("Membership requests can only be made to approved cooperatives."),
      { code: "COOP_NOT_APPROVED" },
    );
  }

  const existing = await CooperativeMembership.findOne({
    where: {
      cooperative_id: coopId,
      farmer_user_id: farmerUserId,
      status: { [Op.in]: ["pending", "active"] },
    },
  });
  if (existing) {
    throw Object.assign(
      new Error("You already have an active or pending membership in this cooperative."),
      { code: "DUPLICATE_MEMBERSHIP" },
    );
  }

  const membership = await CooperativeMembership.create({
    cooperative_id: coopId,
    farmer_user_id: farmerUserId,
    status: "pending",
    membership_role: "member",
  });

  return buildMembershipData(membership);
}

export async function listMemberships(
  coopId: string,
  requesterId: string,
  requesterRoles: string[],
  q?: string,
  status?: string,
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any[]> {
  const isAdmin = requesterRoles.includes("admin");
  if (!isAdmin) {
    const coop = await CooperativeProfile.findByPk(coopId);
    if (!coop || coop.registered_by_user_id !== requesterId) {
      throw Object.assign(
        new Error("You do not have permission to view memberships for this cooperative."),
        { code: "FORBIDDEN" },
      );
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { cooperative_id: coopId };
  if (status) where.status = status;
  const memberships = await CooperativeMembership.findAll({
    where,
    include: [{ model: User, as: "farmer", attributes: ["id", "display_name", "phone_number", "email"] }],
    order: [["created_at", "DESC"]],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = memberships.map((m: any) => ({
    ...buildMembershipData(m),
    farmer: m.farmer
      ? { id: m.farmer.id, display_name: m.farmer.display_name, phone_number: m.farmer.phone_number, email: m.farmer.email }
      : null,
  }));
  if (!q) return rows;
  const needle = q.toLowerCase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.filter((r: any) =>
    [r.farmer?.display_name, r.farmer?.email, r.farmer?.phone_number, r.farmer_user_id].some(
      (v) => String(v || "").toLowerCase().includes(needle),
    ),
  );
}

export async function getMyMemberships(userId: string): Promise<MembershipData[]> {
  const memberships = await CooperativeMembership.findAll({
    where: { farmer_user_id: userId },
    order: [["created_at", "DESC"]],
  });
  return memberships.map(buildMembershipData);
}

export async function updateMembershipStatus(
  coopId: string,
  membershipId: string,
  requesterId: string,
  newStatus: string,
  requesterRoles: string[],
): Promise<MembershipData> {
  const membership = await CooperativeMembership.findOne({
    where: { id: membershipId, cooperative_id: coopId },
  });
  if (!membership) {
    throw Object.assign(new Error("Membership not found."), { code: "NOT_FOUND" });
  }

  const isAdmin = requesterRoles.includes("admin");
  const isFarmer = membership.farmer_user_id === requesterId;
  const coop = await CooperativeProfile.findByPk(coopId);
  const isCoopRep = coop?.registered_by_user_id === requesterId;

  if (isFarmer) {
    if (newStatus !== "left") {
      throw Object.assign(new Error("Farmers can only set membership status to 'left'."), {
        code: "FORBIDDEN",
      });
    }
  } else if (isCoopRep || isAdmin) {
    if (!["active", "rejected", "suspended"].includes(newStatus)) {
      throw Object.assign(
        new Error(
          "Cooperative representatives can set status to 'active', 'rejected', or 'suspended'.",
        ),
        { code: "FORBIDDEN" },
      );
    }
  } else {
    throw Object.assign(
      new Error("You do not have permission to update this membership."),
      { code: "FORBIDDEN" },
    );
  }

  const updateData: Partial<{ status: MembershipStatus; joined_at: Date; approved_by_user_id: string }> = {
    status: newStatus as MembershipStatus,
  };
  if (newStatus === "active" && !membership.joined_at) {
    updateData.joined_at = new Date();
    updateData.approved_by_user_id = requesterId;
  }

  await membership.update(updateData);
  return buildMembershipData(membership);
}

// ─── Agents ───────────────────────────────────────────────────────────────────

async function hasRole(userId: string, roleName: string): Promise<boolean> {
  const count = await UserRole.count({
    where: { user_id: userId },
    include: [{ model: Role, as: "role", where: { name: roleName } }],
  });
  return count > 0;
}

export async function assignAgent(
  coopId: string,
  data: AssignAgentInput,
  assignedByUserId: string,
): Promise<AgentAssignmentData> {
  const { agent_user_id: agentUserId } = data;

  if (agentUserId === assignedByUserId) {
    throw Object.assign(new Error("You cannot assign yourself as an agent."), {
      code: "INVALID_AGENT",
    });
  }

  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: assignedByUserId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), {
      code: "NOT_FOUND",
    });
  }
  if (coop.verification_status !== "approved") {
    throw Object.assign(
      new Error("Agents can only be assigned to approved cooperatives."),
      { code: "COOP_NOT_APPROVED" },
    );
  }

  const agentHasRole = await hasRole(agentUserId, "cooperative_agent");
  if (!agentHasRole) {
    throw Object.assign(
      new Error("The specified user does not have the cooperative_agent role."),
      { code: "INVALID_AGENT" },
    );
  }

  const existing = await CooperativeAgentAssignment.findOne({
    where: { cooperative_id: coopId, agent_user_id: agentUserId, status: "active" },
  });
  if (existing) {
    throw Object.assign(
      new Error("This agent is already actively assigned to this cooperative."),
      { code: "DUPLICATE_ASSIGNMENT" },
    );
  }

  const assignment = await CooperativeAgentAssignment.create({
    cooperative_id: coopId,
    agent_user_id: agentUserId,
    assigned_by_user_id: assignedByUserId,
    status: "active",
    assigned_at: new Date(),
  });

  return buildAgentAssignmentData(assignment);
}

export async function listAgents(
  coopId: string,
  requesterId: string,
  requesterRoles: string[],
): Promise<AgentAssignmentData[]> {
  const isAdmin = requesterRoles.includes("admin");
  if (!isAdmin) {
    const coop = await CooperativeProfile.findByPk(coopId);
    if (!coop || coop.registered_by_user_id !== requesterId) {
      throw Object.assign(
        new Error("You do not have permission to view agents for this cooperative."),
        { code: "FORBIDDEN" },
      );
    }
  }

  const assignments = await CooperativeAgentAssignment.findAll({
    where: { cooperative_id: coopId },
    order: [["assigned_at", "DESC"]],
  });

  return assignments.map(buildAgentAssignmentData);
}

export async function deactivateAgent(
  coopId: string,
  agentId: string,
  requesterId: string,
): Promise<AgentAssignmentData> {
  const coop = await CooperativeProfile.findOne({
    where: { id: coopId, registered_by_user_id: requesterId },
  });
  if (!coop) {
    throw Object.assign(new Error("Cooperative not found or you do not own it."), {
      code: "NOT_FOUND",
    });
  }

  const assignment = await CooperativeAgentAssignment.findOne({
    where: { id: agentId, cooperative_id: coopId },
  });
  if (!assignment) {
    throw Object.assign(new Error("Agent assignment not found."), { code: "NOT_FOUND" });
  }

  await assignment.update({ status: "deactivated" });
  return buildAgentAssignmentData(assignment);
}
