import { Router } from "express";
import { authenticate, requireRoles } from "../../middleware/authenticate.js";
import * as am from "./agent-management.controller.js";

export function createAgentManagementRouter(): Router {
  const router = Router({ mergeParams: true });
  router.get("/invitations", authenticate, requireRoles("cooperative"), am.listCoopInvitations);
  router.post("/invitations", authenticate, requireRoles("cooperative"), am.inviteCoopAgent);
  router.post("/invitations/:invitationId/approve", authenticate, requireRoles("cooperative"), am.approveInvite);
  router.post("/invitations/:invitationId/reject", authenticate, requireRoles("cooperative"), am.rejectInvite);
  router.get("/applications", authenticate, requireRoles("cooperative"), am.listCoopApplications);
  router.post("/applications/:applicationId/approve", authenticate, requireRoles("cooperative"), am.reviewApplication);
  router.post("/applications/:applicationId/reject", authenticate, requireRoles("cooperative"), am.reviewApplication);
  router.post("/assignments", authenticate, requireRoles("cooperative"), am.assignFarmers);
  router.get("/assignments", authenticate, requireRoles("cooperative"), am.listAssignments);
  router.post("/agents/:agentUserId/suspend", authenticate, requireRoles("cooperative"), am.suspendAgent);
  router.post("/agents/:agentUserId/remove", authenticate, requireRoles("cooperative"), am.removeAgent);
  router.get("/assisted-registrations", authenticate, requireRoles("cooperative"), am.listAssistedRegistrations);
  router.post("/assisted-registrations/:registrationId/approve", authenticate, requireRoles("cooperative"), am.reviewAssistedRegistration);
  router.post("/assisted-registrations/:registrationId/reject", authenticate, requireRoles("cooperative"), am.reviewAssistedRegistration);
  return router;
}
