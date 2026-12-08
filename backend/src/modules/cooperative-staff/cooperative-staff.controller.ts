import type { Request, Response } from "express";
import {
  getOwnedApprovedCoop,
  requireManagementAuthority,
  getStaffMember,
  listStaff,
  inviteStaff,
  acceptInvitation,
  updateStaff,
  suspendStaff,
  reactivateStaff,
  deactivateStaff,
  cancelInvitation,
  listAuditLogs,
  writeAuditLog,
} from "./cooperative-staff.service.js";
import {
  inviteStaffSchema,
  acceptInvitationSchema,
  updateStaffSchema,
  suspendStaffSchema,
  deactivateStaffSchema,
  listStaffSchema,
  listAuditLogsSchema,
} from "./cooperative-staff.validation.js";
import { getEffectivePermissions } from "./cooperative-staff.permissions.js";
import type { CooperativeStaff } from "../../database/models/cooperative-staff.model.js";

function sendError(res: Response, status: number, message: string, errors?: Array<{ field: string; message: string }>): void {
  res.status(status).json({ success: false, error: { message }, errors });
}

function getIp(req: Request): string | null {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string") {
    const first = fwd.split(",")[0];
    return first !== undefined ? first.trim() : null;
  }
  return typeof req.ip === "string" ? req.ip : null;
}

function getUa(req: Request): string | null {
  const ua = req.headers["user-agent"];
  return typeof ua === "string" ? ua : null;
}

function safeStaff(staff: CooperativeStaff) {
  return {
    id: staff.id,
    cooperative_id: staff.cooperative_id,
    user_id: staff.user_id ?? null,
    full_name: staff.full_name,
    email: staff.email ?? null,
    phone_number: staff.phone_number ?? null,
    staff_role: staff.staff_role,
    effective_permissions: getEffectivePermissions(
      (staff.staff_role ?? "farmer_registration_officer"),
      staff.custom_permissions ?? null,
    ),
    custom_permissions: staff.custom_permissions ?? null,
    status: staff.status,
    invitation_expires_at: staff.invitation_expires_at ?? null,
    invitation_accepted_at: staff.invitation_accepted_at ?? null,
    invitation_sent_at: staff.invitation_sent_at ?? null,
    last_login_at: staff.last_login_at ?? null,
    created_at: staff.created_at,
    updated_at: staff.updated_at,
  };
}

function p(req: Request, key: string): string {
  return req.params[key] as string;
}

export async function listStaffHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    if (coop.registered_by_user_id !== userId) await requireManagementAuthority(coopId, userId, coop);
    const parsed = listStaffSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const { rows, count } = await listStaff(coopId, parsed.data);
    res.json({ success: true, message: "Staff list retrieved.", data: { staff: rows.map(safeStaff), pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) } } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function inviteStaffHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const parsed = inviteStaffSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const { staff, rawToken } = await inviteStaff(coopId, userId, parsed.data);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staff.id, actor_user_id: userId, action: "staff_invited", new_value: { full_name: staff.full_name, staff_role: staff.staff_role, email: staff.email ?? null, phone_number: staff.phone_number ?? null }, ip_address: getIp(req), user_agent: getUa(req) });
    res.status(201).json({ success: true, message: "Staff invitation created.", data: { staff: safeStaff(staff), invitation_token: rawToken } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function acceptInvitationHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const parsed = acceptInvitationSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const staff = await acceptInvitation(parsed.data.token, userId);
    await writeAuditLog({ cooperative_id: staff.cooperative_id, staff_id: staff.id, actor_user_id: userId, action: "invitation_accepted", new_value: { status: "active", user_id: userId }, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Invitation accepted. Your staff account is now active.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function getStaffMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    if (coop.registered_by_user_id !== userId) await requireManagementAuthority(coopId, userId, coop);
    const staff = await getStaffMember(coopId, staffId);
    res.json({ success: true, message: "Staff member retrieved.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function updateStaffMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const parsed = updateStaffSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const prevStaff = await getStaffMember(coopId, staffId);
    const prev = { staff_role: prevStaff.staff_role, custom_permissions: prevStaff.custom_permissions ?? null };
    const staff = await updateStaff(coopId, staffId, userId, coop, parsed.data);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staffId, actor_user_id: userId, action: "staff_updated", previous_value: prev, new_value: { staff_role: staff.staff_role, custom_permissions: staff.custom_permissions ?? null }, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Staff member updated.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function suspendStaffMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const parsed = suspendStaffSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const staff = await suspendStaff(coopId, staffId, userId, parsed.data.reason);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staffId, actor_user_id: userId, action: "staff_suspended", previous_value: { status: "active" }, new_value: { status: "suspended" }, reason: parsed.data.reason, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Staff member suspended.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function reactivateStaffMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const staff = await reactivateStaff(coopId, staffId);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staffId, actor_user_id: userId, action: "staff_reactivated", previous_value: { status: "suspended" }, new_value: { status: "active" }, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Staff member reactivated.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function deactivateStaffMemberHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const parsed = deactivateStaffSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const staff = await deactivateStaff(coopId, staffId, userId, parsed.data.reason);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staffId, actor_user_id: userId, action: "staff_deactivated", previous_value: { status: "active" }, new_value: { status: "deactivated" }, reason: parsed.data.reason ?? undefined, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Staff member deactivated.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function cancelInvitationHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const staffId = p(req, "staffId");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const staff = await cancelInvitation(coopId, staffId);
    await writeAuditLog({ cooperative_id: coopId, staff_id: staffId, actor_user_id: userId, action: "invitation_cancelled", previous_value: { status: "pending_invitation" }, new_value: { status: "deactivated" }, ip_address: getIp(req), user_agent: getUa(req) });
    res.json({ success: true, message: "Invitation cancelled.", data: { staff: safeStaff(staff) } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}

export async function listStaffAuditLogsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const coop = await getOwnedApprovedCoop(coopId, userId);
    await requireManagementAuthority(coopId, userId, coop);
    const parsed = listAuditLogsSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", parsed.error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }))); return; }
    const { rows, count } = await listAuditLogs(coopId, parsed.data);
    res.json({ success: true, message: "Audit logs retrieved.", data: { audit_logs: rows, pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) } } });
  } catch (err: unknown) { const e = err as { status?: number; message?: string }; sendError(res, e.status ?? 500, e.message ?? "Internal server error."); }
}
