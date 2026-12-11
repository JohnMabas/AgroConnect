import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { listCooperativeOrdersHandler } from "./orders.cooperative.controller.js";

export const cooperativeOrdersRouter = Router({ mergeParams: true });
cooperativeOrdersRouter.use(authenticate);
cooperativeOrdersRouter.get("/", listCooperativeOrdersHandler);
