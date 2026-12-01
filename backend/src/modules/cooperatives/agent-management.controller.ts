import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { InviteCoopAgentSchema, AgentApplicationSchema, ReviewApplicationSchema, AssignFarmerSchema, AssistedRegistrationSchema, ReviewAssistedRegistrationSchema } from "./agent-management.validation.js";
import * as svc from "./agent-management.service.js";

const err = (res: Response, e: any) => res.status(e.status || 400).json({ success: false, message: e.message || "Request failed", code: e.code });
const ok = (res: Response, data: any, message?: string) => res.json({ success: true, ...(message ? { message } : {}), data });

export async function inviteCoopAgent(req: Request, res: Response) { try {
  const parsed = InviteCoopAgentSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json({ success: false, message: "Validation failed", errors: parsed.error.issues });
  return ok(res, await svc.inviteAgentToCooperative(req.user!.sub, String(req.params.id), parsed.data), "Invitation created.");
} catch (e: any) { return err(res, e); } }

export async function listCoopInvitations(req: Request, res: Response) { try { return ok(res, { invitations: await svc.listCooperativeInvitations(req.user!.sub, String(req.params.id)) }); } catch (e: any) { return err(res, e); } }
export async function acceptInvite(req: Request, res: Response) { try { return ok(res, { invitation: await svc.acceptAgentInvitation(req.user!.sub, String(req.params.invitationId)) }, "Invitation accepted. Pending cooperative approval."); } catch (e: any) { return err(res, e); } }
export async function declineInvite(req: Request, res: Response) { try { return ok(res, { invitation: await svc.declineAgentInvitation(req.user!.sub, String(req.params.invitationId)) }, "Invitation declined."); } catch (e: any) { return err(res, e); } }
export async function approveInvite(req: Request, res: Response) { try { return ok(res, { invitation: await svc.approveAgentInvitation(req.user!.sub, String(req.params.id), String(req.params.invitationId)) }, "Agent approved."); } catch (e: any) { return err(res, e); } }
export async function rejectInvite(req: Request, res: Response) { try { const reason = z.object({ reason: z.string().trim().max(2000).optional() }).safeParse(req.body); return ok(res, { invitation: await svc.rejectAgentInvitation(req.user!.sub, String(req.params.id), String(req.params.invitationId), reason.success ? reason.data.reason : undefined) }, "Invitation rejected."); } catch (e: any) { return err(res, e); } }

export async function applyToCoop(req: Request, res: Response) { try { const parsed = AgentApplicationSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json({ success: false, message: "Validation failed", errors: parsed.error.issues }); return ok(res, { application: await svc.applyToCooperative(req.user!.sub, String(req.params.id), parsed.data.message) }, "Application submitted."); } catch (e: any) { return err(res, e); } }
export async function listCoopApplications(req: Request, res: Response) { try { return ok(res, { applications: await svc.listAgentApplications(req.user!.sub, String(req.params.id)) }); } catch (e: any) { return err(res, e); } }
export async function listMyApplications(req: Request, res: Response) { try { return ok(res, { applications: await svc.listMyAgentApplications(req.user!.sub) }); } catch (e: any) { return err(res, e); } }
export async function reviewApplication(req: Request, res: Response) { try { const body = ReviewApplicationSchema.safeParse(req.body); if (!body.success) return res.status(422).json({ success: false, message: "Validation failed", errors: body.error.issues }); const approve = req.path.endsWith("/approve"); return ok(res, { application: await svc.reviewAgentApplication(req.user!.sub, String(req.params.id), String(req.params.applicationId), approve, body.data.reason) }, approve ? "Application approved." : "Application rejected."); } catch (e: any) { return err(res, e); } }

export async function suspendAgent(req: Request, res: Response) { try { const body = ReviewApplicationSchema.safeParse(req.body); return ok(res, await svc.suspendAgentMembership(req.user!.sub, String(req.params.id), String(req.params.agentUserId), body.success ? body.data.reason : undefined), "Agent suspended."); } catch (e: any) { return err(res, e); } }
export async function removeAgent(req: Request, res: Response) { try { const body = ReviewApplicationSchema.safeParse(req.body); return ok(res, await svc.removeAgentMembership(req.user!.sub, String(req.params.id), String(req.params.agentUserId), body.success ? body.data.reason : undefined), "Agent removed."); } catch (e: any) { return err(res, e); } }

export async function assignFarmers(req: Request, res: Response) { try { const parsed = AssignFarmerSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json({ success: false, message: "Validation failed", errors: parsed.error.issues }); return ok(res, await svc.assignFarmersToAgent(req.user!.sub, String(req.params.id), parsed.data), "Assignments submitted. Farmer consent required."); } catch (e: any) { return err(res, e); } }
export async function listAssignments(req: Request, res: Response) { try { return ok(res, { assignments: await svc.listCooperativeAssignments(req.user!.sub, String(req.params.id)) }); } catch (e: any) { return err(res, e); } }

export async function createAssistedRegistration(req: Request, res: Response) { try { const parsed = AssistedRegistrationSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json({ success: false, message: "Validation failed", errors: parsed.error.issues }); return ok(res, { registration: await svc.createAssistedFarmerRegistration(req.user!.sub, String(req.params.id), parsed.data) }, "Assisted registration submitted for review."); } catch (e: any) { return err(res, e); } }
export async function listAssistedRegistrations(req: Request, res: Response) { try { return ok(res, { registrations: await svc.listAssistedFarmerRegistrations(req.user!.sub, String(req.params.id)) }); } catch (e: any) { return err(res, e); } }
export async function listMyAssistedRegistrations(req: Request, res: Response) { try { return ok(res, { registrations: await svc.listMyAssistedFarmerRegistrations(req.user!.sub) }); } catch (e: any) { return err(res, e); } }
export async function reviewAssistedRegistration(req: Request, res: Response) { try { const body = ReviewAssistedRegistrationSchema.safeParse(req.body); const approve = req.path.endsWith("/approve"); return ok(res, { registration: await svc.reviewAssistedFarmerRegistration(req.user!.sub, String(req.params.id), String(req.params.registrationId), approve, body.success ? body.data.notes : undefined) }, approve ? "Registration approved." : "Registration rejected."); } catch (e: any) { return err(res, e); } }

export async function listMyInvitations(req: Request, res: Response) { try { return ok(res, { invitations: await svc.listMyAgentInvitations(req.user!.sub) }); } catch (e: any) { return err(res, e); } }

export async function getInviteByToken(req: Request, res: Response) { try { return ok(res, await svc.getInvitationByToken(String(req.query.token || ""))); } catch (e: any) { return err(res, e); } }
export async function claimInvite(req: Request, res: Response) { try { const token = String(req.body.token || ""); return ok(res, { invitation: await svc.attachInviteTokenToUser(req.user!.sub, token) }, "Invitation linked to account."); } catch (e: any) { return err(res, e); } }
