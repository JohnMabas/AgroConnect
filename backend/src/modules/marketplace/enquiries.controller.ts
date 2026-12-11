import type { Request, Response } from "express";
import { z } from "zod";
import * as svc from "./enquiries.service.js";

const createSchema = z.object({
  listing_id: z.string().uuid(),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(1).max(5000),
  quantity: z.coerce.number().positive().optional(),
  unit: z.string().trim().max(30).optional(),
  preferred_price: z.coerce.number().positive().optional(),
  currency: z.string().trim().max(10).optional(),
});

export async function createEnquiry(req: Request, res: Response) {
  const userId = req.user!.sub;
  const input = createSchema.parse(req.body);
  const result = await svc.createEnquiry(userId, input);
  res.status(201).json({ success: true, data: result });
}

export async function listMyEnquiries(req: Request, res: Response) {
  const rows = await svc.listMyEnquiries(req.user!.sub);
  res.json({ success: true, data: { enquiries: rows } });
}

export async function listCooperativeEnquiries(req: Request, res: Response) {
  const rows = await svc.listCooperativeEnquiries(req.user!.sub, String(req.params.cooperativeId));
  res.json({ success: true, data: { enquiries: rows } });
}

export async function getCooperativeEnquiry(req: Request, res: Response) {
  const row = await svc.getCooperativeEnquiry(req.user!.sub, String(req.params.cooperativeId), String(req.params.enquiryId));
  res.json({ success: true, data: { enquiry: row } });
}

export async function updateCooperativeEnquiryStatus(req: Request, res: Response) {
  const body = z.object({
    status: z.enum(["open", "responded", "negotiating", "converted_to_offer", "converted_to_order", "closed"]),
    close_reason: z.string().trim().max(2000).optional(),
  }).parse(req.body);
  const row = await svc.updateCooperativeEnquiryStatus(
    req.user!.sub,
    String(req.params.cooperativeId),
    String(req.params.enquiryId),
    body.status,
    body.close_reason,
  );
  res.json({ success: true, data: { enquiry: row } });
}
