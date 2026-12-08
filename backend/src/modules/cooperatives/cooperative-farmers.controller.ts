import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  registerCooperativeFarmerSchema,
  updateCooperativeFarmerSchema,
  updateFarmerStatusSchema,
  recordConsentSchema,
  withdrawConsentSchema,
  listCooperativeFarmersSchema,
} from "./cooperative-farmers.validation.js";
import {
  registerCooperativeFarmer,
  listCooperativeFarmers,
  getCooperativeFarmer,
  updateCooperativeFarmer,
  updateFarmerMembershipStatus,
  recordConsent,
  withdrawConsent,
  listFarmerConsents,
  listFarmerAuditLogs,
  getCooperativeFarmerStats,
  requireApprovedCooperative,
} from "./cooperative-farmers.service.js";
import type { CooperativeManagedFarmerStatus } from "../../database/models/cooperative-managed-farmer.model.js";

function validationErrors(error: z.ZodError) {
  return error.errors.map((e) => ({
    field: e.path.join("."),
    message: e.message,
  }));
}

function handleServiceError(err: unknown, res: Response): void {
  const e = err as { code?: string; message?: string };
  if (e.code === "NOT_FOUND") {
    res.status(404).json({ success: false, error: { message: e.message ?? "Not found." } });
    return;
  }
  if (e.code === "COOP_NOT_APPROVED") {
    res.status(403).json({
      success: false,
      error: { message: e.message ?? "Cooperative not approved." },
    });
    return;
  }
  if (e.code === "CONSENT_REQUIRED") {
    res.status(422).json({
      success: false,
      error: { message: e.message ?? "Consent required." },
    });
    return;
  }
  if (e.code === "INVALID_STATUS_TRANSITION") {
    res.status(422).json({
      success: false,
      error: { message: e.message ?? "Invalid status transition." },
    });
    return;
  }
  if (e.code === "INVALID_STATUS") {
    res.status(422).json({
      success: false,
      error: { message: e.message ?? "Invalid status." },
    });
    return;
  }
  throw err;
}

// ─── POST /api/cooperatives/farmers ───────────────────────────────────────────

export async function registerFarmerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = registerCooperativeFarmerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const farmer = await registerCooperativeFarmer(req.user!.sub, parsed.data);
    res.status(201).json({
      success: true,
      message: "Farmer registered successfully.",
      data: { farmer },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── GET /api/cooperatives/farmers ────────────────────────────────────────────

export async function listFarmersHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listCooperativeFarmersSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const { farmers, total, stats } = await listCooperativeFarmers(
      req.user!.sub,
      parsed.data,
    );
    const page = parsed.data.page;
    const limit = parsed.data.limit;
    res.json({
      success: true,
      data: {
        farmers,
        stats,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── GET /api/cooperatives/farmers/stats ─────────────────────────────────────

export async function farmerStatsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const coop = await requireApprovedCooperative(req.user!.sub);
    const stats = await getCooperativeFarmerStats(coop.id);
    res.json({ success: true, data: { stats } });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── GET /api/cooperatives/farmers/:farmerId ──────────────────────────────────

export async function getFarmerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const farmer = await getCooperativeFarmer(req.user!.sub, String(req.params["farmerId"]));
    res.json({ success: true, data: { farmer } });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── PATCH /api/cooperatives/farmers/:farmerId ────────────────────────────────

export async function updateFarmerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateCooperativeFarmerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const farmer = await updateCooperativeFarmer(
      req.user!.sub,
      String(req.params["farmerId"]),
      parsed.data,
    );
    res.json({
      success: true,
      message: "Farmer profile updated.",
      data: { farmer },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── PATCH /api/cooperatives/farmers/:farmerId/status ────────────────────────

export async function updateFarmerStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = updateFarmerStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const farmer = await updateFarmerMembershipStatus(
      req.user!.sub,
      String(req.params["farmerId"]),
      parsed.data.status as CooperativeManagedFarmerStatus,
      parsed.data.reason,
    );
    res.json({
      success: true,
      message: `Farmer status updated to '${parsed.data.status}'.`,
      data: { farmer },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── POST /api/cooperatives/farmers/:farmerId/consent ────────────────────────

export async function recordConsentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = recordConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const consent = await recordConsent(
      req.user!.sub,
      String(req.params["farmerId"]),
      parsed.data,
    );
    res.status(201).json({
      success: true,
      message: "Consent recorded successfully.",
      data: { consent },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── GET /api/cooperatives/farmers/:farmerId/consent ─────────────────────────

export async function listConsentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const consents = await listFarmerConsents(req.user!.sub, String(req.params["farmerId"]));
    res.json({ success: true, data: { consents } });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── POST /api/cooperatives/farmers/:farmerId/consent/:consentId/withdraw ────

export async function withdrawConsentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = withdrawConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors: validationErrors(parsed.error),
      });
      return;
    }
    const consent = await withdrawConsent(
      req.user!.sub,
      String(req.params["farmerId"]),
      String(req.params["consentId"]),
      parsed.data.reason,
    );
    res.json({
      success: true,
      message: "Consent withdrawn.",
      data: { consent },
    });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}

// ─── GET /api/cooperatives/farmers/:farmerId/audit-logs ──────────────────────

export async function farmerAuditLogsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const logs = await listFarmerAuditLogs(req.user!.sub, String(req.params["farmerId"]));
    res.json({ success: true, data: { audit_logs: logs } });
  } catch (err) {
    if ((err as { code?: string }).code) {
      handleServiceError(err, res);
      return;
    }
    next(err);
  }
}
