import { Router } from "express";
import { authenticate, requireRoles } from "../../middleware/authenticate.js";
import { createFixedWindowLimiter } from "../messaging/messaging.rate-limit.js";
import * as c from "./ai.controller.js";
import { env } from "../../config/env.js";
export function createAIRouter(): Router { const r = Router(); r.use(authenticate, createFixedWindowLimiter({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MINUTE, message: "Too many AI requests. Please try again shortly." })); r.post("/chat", c.createChat); r.post("/chat/:conversationId/message", c.sendChatMessage); r.get("/chat/conversations", c.listChats); r.get("/chat/conversations/:id", c.getChat); r.get("/chat/conversations/:id/messages", c.listChatMessages); r.delete("/chat/conversations/:id", c.deleteChat); r.get("/recommendations/farmers", c.recommendations); r.get("/recommendations/buyers", c.recommendations); r.get("/recommendations/produce", c.recommendations); r.get("/recommendations/buyer-requests", c.recommendations); r.get("/recommendations/:id", c.recommendation); r.patch("/recommendations/:id/view", c.completeRecommendation); r.patch("/recommendations/:id/dismiss", c.dismissRecommendation); r.get("/integrity/my-status", c.myIntegrity); r.get("/knowledge", c.knowledge); r.get("/knowledge/:id", c.knowledgeById); return r; }
export function createAdminAIRouter(): Router { const r = Router(); r.use(authenticate, requireRoles("admin")); r.get("/integrity", c.listIntegrity); r.post("/integrity/assess/:userId", c.assessIntegrity); r.get("/integrity/:id", c.integrity); r.patch("/integrity/:id/review", c.reviewIntegrity); r.patch("/integrity/:id/resolve", c.resolveIntegrity); r.patch("/integrity/:id/false-positive", c.falsePositiveIntegrity); r.post("/knowledge", c.createKnowledge); r.get("/knowledge", c.adminKnowledge); r.get("/knowledge/:id", c.knowledgeById); r.patch("/knowledge/:id", c.updateKnowledge); r.patch("/knowledge/:id/approve", c.approveKnowledge); r.patch("/knowledge/:id/reject", c.rejectKnowledge); r.patch("/knowledge/:id/archive", c.archiveKnowledge); r.get("/config", c.getConfig); r.patch("/config", c.updateConfig); r.get("/usage", c.usage); r.get("/health", c.health); return r; }

export function createPublicAIRouter(): Router {
  const r = Router();
  r.use(createFixedWindowLimiter({ windowMs: 60_000, limit: 10, message: "Too many public AI requests. Please try again shortly." }));
  r.post("/chat", c.publicChat);
  return r;
}
