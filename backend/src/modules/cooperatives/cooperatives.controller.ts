import type { Request, Response, NextFunction } from "express";
import type { ZodError } from "zod";
import {
  CreateCooperativeSchema,
  UpdateCooperativeSchema,
  UpdateMembershipSchema,
  AssignAgentSchema,
  AdminReviewSchema,
  AdminRejectSchema,
  AdminRequestMoreInfoSchema,
  AdminReactivateSchema,
  AdminMarkUnderReviewSchema,
  UploadCooperativeDocumentSchema,
} from "./cooperatives.validation.js";
import {
  createCooperative,
  getMyCooperative,
  updateMyCooperative,
  getCooperativeById,
  listApprovedCooperatives,
  adminListCooperatives,
  adminApproveCooperative,
  adminRejectCooperative,
  adminSuspendCooperative,
  adminRequestMoreInfo,
  adminMarkUnderReview,
  adminReactivateCooperative,
  cooperativeResubmit,
  getCooperativeHistory,
  requestMembership,
  listMemberships,
  getMyMemberships,
  updateMembershipStatus,
  assignAgent,
  listAgents,
  deactivateAgent,
  uploadCooperativeDocument,
  listCooperativeDocuments,
  deleteCooperativeDocument,
  downloadCooperativeDocument,
} from "./cooperatives.service.js";
import { getMyCooperativeStats } from "./cooperative-stats.service.js";

function zodErrorToFields(err: ZodError) {
  return err.errors.map((e) => ({
    field: e.path.join("."),
    message: e.message,
  }));
}

function parsePagination(query: Record<string, unknown>): { page: number; limit: number } {
  const page = Math.max(1, parseInt(String(query["page"] ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(query["limit"] ?? "20"), 10) || 20));
  return { page, limit };
}

// ─── Cooperative CRUD ─────────────────────────────────────────────────────────

export async function createCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const parsed = CreateCooperativeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await createCooperative(req.user.sub, parsed.data);
    res.status(201).json({ success: true, message: "Cooperative registered. Awaiting admin approval.", data: { cooperative } });
  } catch (err) {
    next(err);
  }
}

export async function getMyCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const cooperative = await getMyCooperative(req.user.sub);
    res.json({ success: true, data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function getMyCooperativeStatsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const stats = await getMyCooperativeStats(req.user.sub);
    res.json({ success: true, data: { stats } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function updateMyCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    if (!coopId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = UpdateCooperativeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await updateMyCooperative(req.user.sub, coopId, parsed.data);
    res.json({ success: true, message: "Cooperative updated.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function listApprovedCooperativesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const result = await listApprovedCooperatives(page, limit);
    res.json({ success: true, data: { ...result, page, limit } });
  } catch (err) {
    next(err);
  }
}

export async function getCooperativeByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const cooperative = await getCooperativeById(id);
    res.json({ success: true, data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export async function adminListCooperativesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const status = req.query["status"] as string | undefined;
    const search = req.query["search"] as string | undefined;
    const state = req.query["state"] as string | undefined;
    const result = await adminListCooperatives(status, page, limit, search, state);
    res.json({ success: true, data: { ...result, page, limit } });
  } catch (err) {
    next(err);
  }
}

export async function adminApproveCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminApproveCooperative(req.user.sub, id, parsed.data.notes);
    res.json({ success: true, message: "Cooperative approved.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function adminRejectCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminRejectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminRejectCooperative(req.user.sub, id, parsed.data.notes);
    res.json({ success: true, message: "Cooperative rejected.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function adminSuspendCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminRejectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminSuspendCooperative(req.user.sub, id, parsed.data.notes);
    res.json({ success: true, message: "Cooperative suspended.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND" || e.code === "INVALID_STATUS") {
      res.status(e.code === "INVALID_STATUS" ? 422 : 404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Phase 2: New admin handlers ─────────────────────────────────────────────

export async function adminRequestMoreInfoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminRequestMoreInfoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminRequestMoreInfo(req.user.sub, id, parsed.data.request);
    res.json({ success: true, message: "Additional information requested.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_STATUS") {
      res.status(422).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function adminReactivateCooperativeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminReactivateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminReactivateCooperative(req.user.sub, id, parsed.data.reason);
    res.json({ success: true, message: "Cooperative reactivated.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_STATUS") {
      res.status(422).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function cooperativeResubmitHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    // coopId must come from the user's own cooperative, not from URL params (prevents IDOR)
    const { CooperativeProfile } = await import("../../database/models/index.js");
    const coop = await CooperativeProfile.findOne({
      where: { registered_by_user_id: req.user.sub },
      attributes: ["id"],
    });
    if (!coop) {
      res.status(404).json({ success: false, error: { message: "No cooperative found for your account." } });
      return;
    }
    const cooperative = await cooperativeResubmit(req.user.sub, coop.id);
    res.json({ success: true, message: "Application resubmitted.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_STATUS") {
      res.status(422).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function getCooperativeHistoryHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const history = await getCooperativeHistory(id, req.user.sub, req.user.roles ?? []);
    res.json({ success: true, data: { history } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Memberships ──────────────────────────────────────────────────────────────

export async function requestMembershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    if (!coopId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const membership = await requestMembership(req.user.sub, coopId);
    res.status(201).json({ success: true, message: "Membership request submitted.", data: { membership } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "DUPLICATE_MEMBERSHIP" || e.code === "COOP_NOT_APPROVED") {
      res.status(409).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function listMembershipsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    if (!coopId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const memberships = await listMemberships(
      coopId,
      req.user.sub,
      req.user.roles ?? [],
      typeof req.query["q"] === "string" ? req.query["q"] : undefined,
      typeof req.query["status"] === "string" ? req.query["status"] : undefined,
    );
    res.json({ success: true, data: { memberships } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function getMyMembershipsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const memberships = await getMyMemberships(req.user.sub);
    res.json({ success: true, data: { memberships } });
  } catch (err) {
    next(err);
  }
}

export async function updateMembershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    const membershipId = req.params["membershipId"] as string | undefined;
    if (!coopId || !membershipId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID and membership ID required." } });
      return;
    }
    const parsed = UpdateMembershipSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const membership = await updateMembershipStatus(
      coopId,
      membershipId,
      req.user.sub,
      parsed.data.status,
      req.user.roles ?? [],
    );
    res.json({ success: true, message: "Membership status updated.", data: { membership } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function leaveMembershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    const membershipId = req.params["membershipId"] as string | undefined;
    if (!coopId || !membershipId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID and membership ID required." } });
      return;
    }
    const membership = await updateMembershipStatus(
      coopId,
      membershipId,
      req.user.sub,
      "left",
      req.user.roles ?? [],
    );
    res.json({ success: true, message: "You have left the cooperative.", data: { membership } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Agents ───────────────────────────────────────────────────────────────────

export async function assignAgentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    if (!coopId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AssignAgentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const assignment = await assignAgent(coopId, parsed.data, req.user.sub);
    res.status(201).json({ success: true, message: "Agent assigned.", data: { assignment } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_AGENT" || e.code === "DUPLICATE_ASSIGNMENT" || e.code === "COOP_NOT_APPROVED") {
      res.status(409).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function listAgentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    if (!coopId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const assignments = await listAgents(coopId, req.user.sub, req.user.roles ?? []);
    res.json({ success: true, data: { assignments } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function deactivateAgentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const coopId = req.params["id"] as string | undefined;
    const agentId = req.params["agentId"] as string | undefined;
    if (!coopId || !agentId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID and agent ID required." } });
      return;
    }
    const assignment = await deactivateAgent(coopId, agentId, req.user.sub);
    res.json({ success: true, message: "Agent deactivated.", data: { assignment } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Phase 2: adminMarkUnderReview ───────────────────────────────────────────

export async function adminMarkUnderReviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const parsed = AdminMarkUnderReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const cooperative = await adminMarkUnderReview(req.user.sub, id, parsed.data.notes);
    res.json({ success: true, message: "Cooperative application marked under review.", data: { cooperative } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_STATUS") {
      res.status(422).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Phase 2: Cooperative document upload ────────────────────────────────────

export async function uploadCooperativeDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    if (!req.file) {
      res.status(422).json({ success: false, error: { message: "No document file uploaded. Use field name 'document'." } });
      return;
    }
    // Get coopId from the authenticated user's cooperative
    const { CooperativeProfile } = await import("../../database/models/index.js");
    const coop = await CooperativeProfile.findOne({
      where: { registered_by_user_id: req.user.sub },
      attributes: ["id"],
    });
    if (!coop) {
      res.status(404).json({ success: false, error: { message: "No cooperative found for your account." } });
      return;
    }
    const parsed = UploadCooperativeDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: zodErrorToFields(parsed.error) });
      return;
    }
    const document = await uploadCooperativeDocument(
      req.user.sub,
      coop.id,
      req.file,
      parsed.data.document_type,
    );
    res.status(201).json({ success: true, message: "Document uploaded.", data: { document } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "INVALID_STATUS" || e.code === "INVALID_DOCUMENT" || e.code === "LIMIT_EXCEEDED") {
      res.status(422).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function listCooperativeDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const documents = await listCooperativeDocuments(req.user.sub, id, req.user.roles ?? []);
    res.json({ success: true, data: { documents } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function deleteCooperativeDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const { CooperativeProfile } = await import("../../database/models/index.js");
    const coop = await CooperativeProfile.findOne({
      where: { registered_by_user_id: req.user.sub },
      attributes: ["id"],
    });
    if (!coop) {
      res.status(404).json({ success: false, error: { message: "No cooperative found for your account." } });
      return;
    }
    const documentId = req.params["documentId"] as string | undefined;
    if (!documentId) {
      res.status(400).json({ success: false, error: { message: "Document ID required." } });
      return;
    }
    await deleteCooperativeDocument(req.user.sub, coop.id, documentId);
    res.json({ success: true, message: "Document deleted." });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

export async function downloadCooperativeDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    const documentId = req.params["documentId"] as string | undefined;
    if (!id || !documentId) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID and document ID required." } });
      return;
    }
    const { buffer, mimeType, originalFileName } = await downloadCooperativeDocument(
      req.user.sub,
      id,
      documentId,
      req.user.roles ?? [],
    );
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(originalFileName)}"`);
    res.setHeader("Content-Length", String(buffer.length));
    res.setHeader("Cache-Control", "no-store");
    res.send(buffer);
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}

// ─── Cooperative document listing by ID (admin/owner) ─────────────────────────

export async function listCooperativeDocumentsByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const id = req.params["id"] as string | undefined;
    if (!id) {
      res.status(400).json({ success: false, error: { message: "Cooperative ID required." } });
      return;
    }
    const documents = await listCooperativeDocuments(req.user.sub, id, req.user.roles ?? []);
    res.json({ success: true, data: { documents } });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "NOT_FOUND") {
      res.status(404).json({ success: false, error: { message: e.message } });
      return;
    }
    if (e.code === "FORBIDDEN") {
      res.status(403).json({ success: false, error: { message: e.message } });
      return;
    }
    next(err);
  }
}
