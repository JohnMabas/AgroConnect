import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  listStaffHandler,
  inviteStaffHandler,
  acceptInvitationHandler,
  getStaffMemberHandler,
  updateStaffMemberHandler,
  suspendStaffMemberHandler,
  reactivateStaffMemberHandler,
  deactivateStaffMemberHandler,
  cancelInvitationHandler,
  listStaffAuditLogsHandler,
} from "./cooperative-staff.controller.js";

/**
 * Cooperative Upgrade Phase 4 — Staff Management routes.
 *
 * Mounted as:
 *   /api/cooperatives/:id/staff  (staff management, requires coop ownership/admin)
 *   /api/staff                   (invitation acceptance — any authenticated user)
 */

export function createCooperativeStaffRouter(): Router {
  // mergeParams: true lets us read :id from the parent router (cooperatives/:id)
  const router = Router({ mergeParams: true });

  // All staff-management routes require authentication. The service layer
  // further verifies cooperative ownership and approved status.
  router.use(authenticate);

  // ── Staff list and audit ────────────────────────────────────────────────────
  router.get("/", listStaffHandler);
  router.get("/audit-logs", listStaffAuditLogsHandler);

  // ── Invite a new staff member ───────────────────────────────────────────────
  router.post("/invite", inviteStaffHandler);

  // ── Individual staff operations ────────────────────────────────────────────
  router.get("/:staffId", getStaffMemberHandler);
  router.patch("/:staffId", updateStaffMemberHandler);
  router.post("/:staffId/suspend", suspendStaffMemberHandler);
  router.post("/:staffId/reactivate", reactivateStaffMemberHandler);
  router.post("/:staffId/deactivate", deactivateStaffMemberHandler);
  router.post("/:staffId/cancel-invitation", cancelInvitationHandler);

  return router;
}

export function createStaffAcceptRouter(): Router {
  const router = Router();
  // Any authenticated user can accept an invitation addressed to them.
  router.post("/accept-invitation", authenticate, acceptInvitationHandler);
  return router;
}
