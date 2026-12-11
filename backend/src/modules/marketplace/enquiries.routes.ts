import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
const requireAuth = authenticate;
import type { NextFunction, Request, Response, RequestHandler } from "express";
const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>): RequestHandler =>
  (req, res, next) => { void Promise.resolve(fn(req, res, next)).catch(next); };
import * as c from "./enquiries.controller.js";

export const enquiriesRouter = Router();
enquiriesRouter.use(requireAuth);
enquiriesRouter.post("/", asyncHandler(c.createEnquiry));
enquiriesRouter.get("/mine", asyncHandler(c.listMyEnquiries));

export const cooperativeEnquiriesRouter = Router({ mergeParams: true });
cooperativeEnquiriesRouter.use(requireAuth);
cooperativeEnquiriesRouter.get("/", asyncHandler(c.listCooperativeEnquiries));
cooperativeEnquiriesRouter.get("/:enquiryId", asyncHandler(c.getCooperativeEnquiry));
cooperativeEnquiriesRouter.patch("/:enquiryId/status", asyncHandler(c.updateCooperativeEnquiryStatus));
