import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  createIntakeHandler,
  confirmIntakeHandler,
  verifyIntakeHandler,
  rejectIntakeHandler,
  listIntakesHandler,
  getIntakeHandler,
  createInspectionHandler,
  listInspectionsHandler,
  adjustInventoryHandler,
  listBatchesHandler,
  getBatchHandler,
  listMovementsHandler,
  inventoryStatsHandler,
  farmerContributionsHandler,
} from "./cooperative-produce.controller.js";
import {
  createCoopListingHandler,
  publishCoopListingHandler,
  pauseCoopListingHandler,
  archiveCoopListingHandler,
  listCoopListingsHandler,
  getCoopListingDetailHandler,
} from "./cooperative-listings.controller.js";

/**
 * Cooperative Upgrade Phase 5 — Produce Intake & Inventory routes.
 *
 * Mounted at: /api/cooperatives/:id/produce (mergeParams: true)
 * The service layer enforces:
 *   - Cooperative ownership or active staff membership
 *   - Approved cooperative status
 *   - Granular produce.* permissions per role
 *   - Cross-cooperative isolation (404 on foreign IDs)
 */
export function createCooperativeProduceRouter(): Router {
  const router = Router({ mergeParams: true });

  router.use(authenticate);

  // ── Intake workflow ────────────────────────────────────────────────────────
  router.get("/intakes", listIntakesHandler);
  router.post("/intakes", createIntakeHandler);
  router.get("/intakes/stats", inventoryStatsHandler);
  router.get("/intakes/:intakeId", getIntakeHandler);
  router.post("/intakes/:intakeId/confirm", confirmIntakeHandler);
  router.post("/intakes/:intakeId/verify", verifyIntakeHandler);
  router.post("/intakes/:intakeId/reject", rejectIntakeHandler);

  // ── Quality inspections ───────────────────────────────────────────────────
  router.get("/inspections", listInspectionsHandler);
  router.post("/inspections", createInspectionHandler);

  // ── Inventory ──────────────────────────────────────────────────────────────
  router.get("/batches", listBatchesHandler);
  router.get("/batches/:batchId", getBatchHandler);
  router.post("/batches/:batchId/adjust", adjustInventoryHandler);
  router.get("/movements", listMovementsHandler);

  // ── Farmer contribution records ──────────────────────────────────────────
  router.get("/farmers/:farmerUuid/contributions", farmerContributionsHandler);

  // ── Phase 6: Marketplace listings ─────────────────────────────────────────
  router.get("/listings", listCoopListingsHandler);
  router.post("/listings", createCoopListingHandler);
  router.get("/listings/:listingId", getCoopListingDetailHandler);
  router.post("/listings/:listingId/publish", publishCoopListingHandler);
  router.post("/listings/:listingId/pause", pauseCoopListingHandler);
  router.post("/listings/:listingId/archive", archiveCoopListingHandler);

  return router;
}
