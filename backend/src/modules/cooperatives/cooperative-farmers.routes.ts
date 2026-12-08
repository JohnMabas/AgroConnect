import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  registerFarmerHandler,
  listFarmersHandler,
  farmerStatsHandler,
  getFarmerHandler,
  updateFarmerHandler,
  updateFarmerStatusHandler,
  recordConsentHandler,
  listConsentsHandler,
  withdrawConsentHandler,
  farmerAuditLogsHandler,
} from "./cooperative-farmers.controller.js";

/**
 * Cooperative Upgrade Phase 3 — Cooperative Farmer Management routes.
 *
 * All routes require authentication. The service layer enforces that the
 * authenticated user owns an approved cooperative before any operation is
 * allowed; frontend role checks are supplementary, not authoritative.
 *
 * Base path: /api/cooperatives/farmers  (mounted in cooperatives.routes.ts)
 */
export function createCooperativeFarmersRouter(): Router {
  const router = Router();

  // All cooperative farmer management routes require authentication
  router.use(authenticate);

  // ── Farmer listing and registration ────────────────────────────────────────
  router.get("/", listFarmersHandler);
  router.post("/", registerFarmerHandler);
  router.get("/stats", farmerStatsHandler);

  // ── Individual farmer ──────────────────────────────────────────────────────
  router.get("/:farmerId", getFarmerHandler);
  router.patch("/:farmerId", updateFarmerHandler);
  router.patch("/:farmerId/status", updateFarmerStatusHandler);

  // ── Consent management ─────────────────────────────────────────────────────
  router.get("/:farmerId/consent", listConsentsHandler);
  router.post("/:farmerId/consent", recordConsentHandler);
  router.post(
    "/:farmerId/consent/:consentId/withdraw",
    withdrawConsentHandler,
  );

  // ── Audit log ──────────────────────────────────────────────────────────────
  router.get("/:farmerId/audit-logs", farmerAuditLogsHandler);

  return router;
}
