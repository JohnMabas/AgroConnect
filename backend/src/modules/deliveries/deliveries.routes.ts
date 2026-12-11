import { Router } from "express";
import { authenticate, requireRoles } from "../../middleware/authenticate.js";
import { createFixedWindowLimiter } from "../messaging/messaging.rate-limit.js";
import {
  acceptDeliveryHandler,
  assignTransporterHandler,
  createDeliveryHandler,
  declineDeliveryHandler,
  getDeliveryHandler,
  getDeliveryHistoryHandler,
  getDeliveryLocationHandler,
  getDeliveryLocationHistoryHandler,
  getDeliverySummaryHandler,
  getOrderDeliveryHandler,
  listAvailableTransportersForOrderHandler,
  listDeliveriesHandler,
  reassignTransporterHandler,
  reportDeliveryProblemHandler,
  updateDeliveryLocationHandler,
  updateDeliveryStatusHandler,
} from "./deliveries.controller.js";

const deliveryCreateLimiter = createFixedWindowLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 120,
  message: "Too many delivery requests. Please try again later.",
});

const deliveryActionLimiter = createFixedWindowLimiter({
  windowMs: 60 * 1000,
  limit: 60,
  message: "Too many delivery updates. Please slow down and try again shortly.",
});

const deliveryLocationLimiter = createFixedWindowLimiter({
  windowMs: 60 * 1000,
  limit: 30,
  message: "Too many location updates. Please slow down and try again shortly.",
});

export function createDeliveriesRouter(): Router {
  const router = Router();

  router.use(authenticate);

  router.post("/", deliveryCreateLimiter, createDeliveryHandler);
  router.get("/", listDeliveriesHandler);
  router.get("/summary", requireRoles("admin"), getDeliverySummaryHandler);
  router.get("/order/:orderId", getOrderDeliveryHandler);
  router.get("/order/:orderId/available-transporters", listAvailableTransportersForOrderHandler);

  router.post("/:id/problem", deliveryActionLimiter, reportDeliveryProblemHandler);
  router.get("/:id/history", getDeliveryHistoryHandler);
  router.get("/:id/location/history", getDeliveryLocationHistoryHandler);
  router.get("/:id/location", getDeliveryLocationHandler);
  router.get("/:id", getDeliveryHandler);

  router.patch(
    "/:id/assign",
    requireRoles("admin", "farmer", "cooperative"),
    deliveryActionLimiter,
    assignTransporterHandler,
  );
  router.patch(
    "/:id/reassign",
    requireRoles("admin", "farmer", "cooperative"),
    deliveryActionLimiter,
    reassignTransporterHandler,
  );
  router.patch("/:id/accept", deliveryActionLimiter, acceptDeliveryHandler);
  router.patch("/:id/decline", deliveryActionLimiter, declineDeliveryHandler);
  router.patch(
    "/:id/status",
    deliveryActionLimiter,
    updateDeliveryStatusHandler,
  );
  router.patch(
    "/:id/location",
    deliveryLocationLimiter,
    updateDeliveryLocationHandler,
  );

  return router;
}
