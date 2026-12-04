/**
 * Phase 13: Analytics Routes
 * Admin analytics and role-based dashboard analytics
 */

import { Router } from "express";
import { authenticate, requireRoles } from "../../middleware/authenticate.js";
import {
  analyticsAssistantHandler,
  exportCSVReportHandler,
  getBuyerAnalyticsHandler,
  getBuyerDashboardAnalyticsHandler,
  getCooperativeAnalyticsHandler,
  getCooperativeDashboardAnalyticsHandler,
  getDeliveryAnalyticsHandler,
  getDisputeAnalyticsHandler,
  getFarmerAnalyticsHandler,
  getFarmerDashboardAnalyticsHandler,
  getFinancialAnalyticsHandler,
  getGeographicAnalyticsHandler,
  getMarketplaceAnalyticsHandler,
  getPlatformOverviewHandler,
  getReviewAnalyticsHandler,
  getTransactionAnalyticsHandler,
  getTransporterDashboardAnalyticsHandler,
} from "./analytics.controller.js";

// ─── Admin Analytics Router ──────────────────────────────────────────────────

export function createAdminAnalyticsRouter(): Router {
  const router = Router();

  // All admin analytics require admin role
  router.use(authenticate, requireRoles("admin"));

  // Platform overview
  router.get("/overview", getPlatformOverviewHandler);

  // Detailed analytics
  router.get("/farmers", getFarmerAnalyticsHandler);
  router.get("/buyers", getBuyerAnalyticsHandler);
  router.get("/marketplace", getMarketplaceAnalyticsHandler);
  router.get("/transactions", getTransactionAnalyticsHandler);
  router.get("/financial", getFinancialAnalyticsHandler);
  router.get("/deliveries", getDeliveryAnalyticsHandler);
  router.get("/cooperatives", getCooperativeAnalyticsHandler);
  router.get("/reviews", getReviewAnalyticsHandler);
  router.get("/disputes", getDisputeAnalyticsHandler);
  router.get("/geographic", getGeographicAnalyticsHandler);

  // Reports & exports
  router.post("/export/csv", exportCSVReportHandler);

  // AI analytics assistant
  router.post("/assistant", analyticsAssistantHandler);

  return router;
}

// ─── Role-Based Analytics Router ─────────────────────────────────────────────

export function createUserAnalyticsRouter(): Router {
  const router = Router();

  // All role-based analytics require authentication
  router.use(authenticate);

  // Farmer dashboard analytics
  router.get("/farmer/dashboard", requireRoles("farmer"), getFarmerDashboardAnalyticsHandler);

  // Buyer dashboard analytics
  router.get("/buyer/dashboard", requireRoles("buyer"), getBuyerDashboardAnalyticsHandler);

  // Cooperative dashboard analytics
  router.get(
    "/cooperative/:cooperativeId/dashboard",
    requireRoles("cooperative", "admin"),
    getCooperativeDashboardAnalyticsHandler,
  );

  // Transporter dashboard analytics
  router.get(
    "/transporter/dashboard",
    requireRoles("transporter"),
    getTransporterDashboardAnalyticsHandler,
  );

  return router;
}
