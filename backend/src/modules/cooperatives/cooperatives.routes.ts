import { Router } from "express";
import { authenticate, requireRoles } from "../../middleware/authenticate.js";
import {
  createCooperativeHandler,
  getMyCooperativeHandler,
  updateMyCooperativeHandler,
  listApprovedCooperativesHandler,
  getCooperativeByIdHandler,
  adminListCooperativesHandler,
  adminApproveCooperativeHandler,
  adminRejectCooperativeHandler,
  adminSuspendCooperativeHandler,
  adminRequestMoreInfoHandler,
  adminMarkUnderReviewHandler,
  adminReactivateCooperativeHandler,
  cooperativeResubmitHandler,
  getCooperativeHistoryHandler,
  requestMembershipHandler,
  listMembershipsHandler,
  getMyMembershipsHandler,
  updateMembershipHandler,
  leaveMembershipHandler,
  assignAgentHandler,
  listAgentsHandler,
  deactivateAgentHandler,
  getMyCooperativeStatsHandler,
  uploadCooperativeDocumentHandler,
  listCooperativeDocumentsByIdHandler,
  downloadCooperativeDocumentHandler,
} from "./cooperatives.controller.js";
import { uploadVerificationDocument } from "../verifications/verification-document.upload.js";
import {
  listAgentVerificationsHandler,
  listCooperativeAgentsHandler,
  listCooperativeAuditHandler,
  listCooperativeRelationshipsHandler,
} from "../farmer-protection/farmer-protection.controller.js";
import * as am from "./agent-management.controller.js";
import { createAgentManagementRouter } from "./agent-management.routes.js";
import { createCooperativeFarmersRouter } from "./cooperative-farmers.routes.js";

export function createCooperativesRouter(): Router {
  const router = Router();

  // ─── Admin sub-routes (must come before /:id routes to avoid conflict) ──────
  router.get("/admin/review", authenticate, requireRoles("admin"), adminListCooperativesHandler);
  router.patch("/admin/:id/approve", authenticate, requireRoles("admin"), adminApproveCooperativeHandler);
  router.patch("/admin/:id/reject", authenticate, requireRoles("admin"), adminRejectCooperativeHandler);
  router.patch("/admin/:id/suspend", authenticate, requireRoles("admin"), adminSuspendCooperativeHandler);
  // Phase 2 — new admin actions
  router.patch("/admin/:id/request-info", authenticate, requireRoles("admin"), adminRequestMoreInfoHandler);
  router.patch("/admin/:id/reactivate", authenticate, requireRoles("admin"), adminReactivateCooperativeHandler);
  router.patch("/admin/:id/under-review", authenticate, requireRoles("admin"), adminMarkUnderReviewHandler);

  // ─── My memberships (must come before /:id routes) ────────────────────────
  router.get("/memberships/me", authenticate, getMyMembershipsHandler);

  // ─── My cooperative dashboard stats (before /:id routes) ──────────────────
  router.get(
    "/me/stats",
    authenticate,
    requireRoles("cooperative", "admin"),
    getMyCooperativeStatsHandler,
  );

  // ─── Phase 2 — cooperative resubmit and document upload ──────────────────
  router.post("/me/resubmit", authenticate, cooperativeResubmitHandler);
  router.post(
    "/me/documents",
    authenticate,
    uploadVerificationDocument,
    uploadCooperativeDocumentHandler,
  );

  // ─── Cooperative CRUD ──────────────────────────────────────────────────────
  router.post("/", authenticate, createCooperativeHandler);
  router.get("/me", authenticate, getMyCooperativeHandler);
  router.put("/me/:id", authenticate, updateMyCooperativeHandler);
  router.get("/approved", listApprovedCooperativesHandler);
  router.get("/:id", getCooperativeByIdHandler);

  // ─── Documents by cooperative ID (owner or admin) ─────────────────────────
  router.get("/:id/documents", authenticate, listCooperativeDocumentsByIdHandler);
  router.get(
    "/:id/documents/:documentId/download",
    authenticate,
    downloadCooperativeDocumentHandler,
  );

  // ─── Memberships ──────────────────────────────────────────────────────────
  router.post("/:id/memberships", authenticate, requestMembershipHandler);
  router.get("/:id/memberships", authenticate, listMembershipsHandler);
  router.patch("/:id/memberships/:membershipId", authenticate, updateMembershipHandler);
  router.post("/:id/memberships/:membershipId/leave", authenticate, leaveMembershipHandler);

  // ─── Agents ───────────────────────────────────────────────────────────────
  router.post("/:id/agents", authenticate, requireRoles("cooperative"), assignAgentHandler);
  router.get("/:id/agents", authenticate, listAgentsHandler);
  router.patch("/:id/agents/:agentId", authenticate, requireRoles("cooperative"), deactivateAgentHandler);

  // Phase 16 — cooperative-only agent invitations, consent visibility and audit.
  router.post(
    "/:id/agents/invite",
    authenticate,
    requireRoles("cooperative"),
    am.inviteCoopAgent,
  );
  router.get(
    "/:id/agents/profiles",
    authenticate,
    requireRoles("cooperative"),
    listCooperativeAgentsHandler,
  );
  router.get(
    "/:id/agents/:agentProfileId/verifications",
    authenticate,
    requireRoles("cooperative", "admin"),
    listAgentVerificationsHandler,
  );
  router.get(
    "/:id/relationships",
    authenticate,
    requireRoles("cooperative"),
    listCooperativeRelationshipsHandler,
  );
  router.get(
    "/:id/audit",
    authenticate,
    requireRoles("cooperative"),
    listCooperativeAuditHandler,
  );

  // Agent management extensions
  router.post("/:id/agent-applications", authenticate, requireRoles("cooperative_agent"), am.applyToCoop);
  router.use("/:id/agent-management", createAgentManagementRouter());
  // legacy-compatible endpoints
  router.get("/:id/agent-invitations", authenticate, requireRoles("cooperative"), am.listCoopInvitations);
  router.post("/:id/agent-invitations/:invitationId/approve", authenticate, requireRoles("cooperative"), am.approveInvite);
  router.post("/:id/agent-invitations/:invitationId/reject", authenticate, requireRoles("cooperative"), am.rejectInvite);
  router.get("/:id/agent-applications", authenticate, requireRoles("cooperative"), am.listCoopApplications);
  router.post("/:id/agent-applications/:applicationId/approve", authenticate, requireRoles("cooperative"), am.reviewApplication);
  router.post("/:id/agent-applications/:applicationId/reject", authenticate, requireRoles("cooperative"), am.reviewApplication);
  router.post("/:id/agents/:agentUserId/suspend", authenticate, requireRoles("cooperative"), am.suspendAgent);
  router.post("/:id/agents/:agentUserId/remove", authenticate, requireRoles("cooperative"), am.removeAgent);
  router.post("/:id/assignments", authenticate, requireRoles("cooperative"), am.assignFarmers);
  router.get("/:id/assignments", authenticate, requireRoles("cooperative"), am.listAssignments);
  router.get("/:id/assisted-registrations", authenticate, requireRoles("cooperative"), am.listAssistedRegistrations);
  router.post("/:id/assisted-registrations/:registrationId/approve", authenticate, requireRoles("cooperative"), am.reviewAssistedRegistration);
  router.post("/:id/assisted-registrations/:registrationId/reject", authenticate, requireRoles("cooperative"), am.reviewAssistedRegistration);

  // ─── Phase 2 — review history ─────────────────────────────────────────────
  router.get("/:id/history", authenticate, getCooperativeHistoryHandler);

  // ─── Cooperative Upgrade Phase 3 — cooperative-managed farmer management ──
  // These routes are self-authorizing: the service derives the cooperative from
  // the authenticated user and enforces approved status.
  router.use("/farmers", createCooperativeFarmersRouter());

  return router;
}
