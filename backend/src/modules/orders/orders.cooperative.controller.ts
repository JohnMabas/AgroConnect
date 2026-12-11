import type { NextFunction, Request, Response } from "express";
import { ListOrdersQuerySchema } from "./orders.validation.js";
import { listOrders } from "./orders.service.js";

export async function listCooperativeOrdersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, error: { message: "Authentication required." } });
      return;
    }
    const parsed = ListOrdersQuerySchema.safeParse({ ...req.query, role: "cooperative", cooperative_id: req.params.cooperativeId });
    if (!parsed.success) {
      res.status(422).json({ success: false, message: "Validation failed.", errors: parsed.error.errors.map(e => ({ field: e.path.join('.'), message: e.message })) });
      return;
    }
    const result = await listOrders(req.user.sub, parsed.data);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
