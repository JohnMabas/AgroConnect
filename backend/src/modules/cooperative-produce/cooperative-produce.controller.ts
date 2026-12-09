import type { Request, Response } from "express";
import {
  createIntakeSchema,
  confirmIntakeSchema,
  verifyIntakeSchema,
  rejectIntakeSchema,
  createInspectionSchema,
  adjustInventorySchema,
  listIntakesSchema,
  listBatchesSchema,
  listMovementsSchema,
  listInspectionsSchema,
} from "./cooperative-produce.validation.js";
import {
  createIntake,
  confirmIntake,
  verifyIntake,
  rejectIntake,
  listIntakes,
  getIntake,
  createInspection,
  listInspections,
  adjustInventory,
  listBatches,
  getBatch,
  listMovements,
  getInventoryStats,
  getFarmerContributions,
} from "./cooperative-produce.service.js";

function sendError(res: Response, status: number, message: string, errors?: Array<{ field: string; message: string }>): void {
  res.status(status).json({ success: false, error: { message }, errors });
}

function p(req: Request, key: string): string {
  return req.params[key] as string;
}

function zodErrors(error: { errors: Array<{ path: Array<string | number | symbol>; message: string }> }) {
  return error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }));
}

function handleErr(res: Response, err: unknown): void {
  const e = err as { code?: string; message?: string; status?: number };
  const statusMap: Record<string, number> = {
    NOT_FOUND: 404,
    FORBIDDEN: 403,
    COOP_NOT_APPROVED: 422,
    FARMER_NOT_IN_COOP: 422,
    DISCREPANCY_EXPLANATION_REQUIRED: 422,
    ALREADY_CONFIRMED: 422,
    CONFIRMATION_REQUIRED: 422,
    INVALID_STATUS: 422,
    INSUFFICIENT_STOCK: 422,
    NEGATIVE_STOCK: 422,
  };
  sendError(res, e.status ?? statusMap[e.code ?? ""] ?? 500, e.message ?? "Internal server error.");
}

function intakeData(i: Record<string, unknown>) {
  return {
    id: i.id,
    intake_reference: i.intake_reference,
    cooperative_id: i.cooperative_id,
    farmer_id: i.farmer_id,
    farmer: i.farmer ?? null,
    recorded_by_user_id: i.recorded_by_user_id,
    produce_name: i.produce_name,
    produce_category: i.produce_category,
    variety: i.variety,
    grade: i.grade,
    declared_quantity: i.declared_quantity,
    received_quantity: i.received_quantity,
    unit: i.unit,
    quantity_discrepancy: i.quantity_discrepancy,
    discrepancy_explanation: i.discrepancy_explanation,
    harvest_date: i.harvest_date,
    intake_date: i.intake_date,
    collection_location: i.collection_location,
    storage_location: i.storage_location,
    storage_arrangement: i.storage_arrangement,
    produce_condition: i.produce_condition,
    notes: i.notes,
    photo_url: i.photo_url,
    status: i.status,
    farmer_confirmation_status: i.farmer_confirmation_status,
    farmer_confirmation_method: i.farmer_confirmation_method,
    farmer_confirmed_at: i.farmer_confirmed_at,
    verified_by_user_id: i.verified_by_user_id,
    verified_at: i.verified_at,
    verification_notes: i.verification_notes,
    rejection_reason: i.rejection_reason,
    quality_inspections: i.quality_inspections ?? null,
    created_at: i.created_at,
    updated_at: i.updated_at,
  };
}

function batchData(b: Record<string, unknown>) {
  return {
    id: b.id,
    batch_reference: b.batch_reference,
    cooperative_id: b.cooperative_id,
    farmer_id: b.farmer_id,
    farmer: b.farmer ?? null,
    intake_id: b.intake_id,
    produce_name: b.produce_name,
    produce_category: b.produce_category,
    variety: b.variety,
    grade: b.grade,
    unit: b.unit,
    total_quantity: b.total_quantity,
    available_quantity: b.available_quantity,
    reserved_quantity: b.reserved_quantity,
    sold_quantity: b.sold_quantity,
    damaged_quantity: b.damaged_quantity,
    rejected_quantity: b.rejected_quantity,
    status: b.status,
    storage_location: b.storage_location,
    storage_arrangement: b.storage_arrangement,
    harvest_date: b.harvest_date,
    intake_date: b.intake_date,
    notes: b.notes,
    created_at: b.created_at,
    updated_at: b.updated_at,
  };
}

// ─── Intake handlers ──────────────────────────────────────────────────────────

export async function createIntakeHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = createIntakeSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const intake = await createIntake(userId, coopId, parsed.data);
    res.status(201).json({
      success: true,
      message: "Produce intake recorded.",
      data: { intake: intakeData(intake as unknown as Record<string, unknown>) },
    });
  } catch (err) { handleErr(res, err); }
}

export async function confirmIntakeHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, intakeId } = req.params as { id: string; intakeId: string };
    const parsed = confirmIntakeSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const intake = await confirmIntake(userId, coopId, intakeId, parsed.data);
    res.json({ success: true, message: "Farmer confirmation recorded.", data: { intake: intakeData(intake as unknown as Record<string, unknown>) } });
  } catch (err) { handleErr(res, err); }
}

export async function verifyIntakeHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, intakeId } = req.params as { id: string; intakeId: string };
    const parsed = verifyIntakeSchema.safeParse(req.body ?? {});
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { intake, batch } = await verifyIntake(userId, coopId, intakeId, parsed.data.verification_notes);
    res.json({
      success: true,
      message: "Intake verified. Inventory batch created.",
      data: {
        intake: intakeData(intake as unknown as Record<string, unknown>),
        batch: batchData(batch as unknown as Record<string, unknown>),
      },
    });
  } catch (err) { handleErr(res, err); }
}

export async function rejectIntakeHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, intakeId } = req.params as { id: string; intakeId: string };
    const parsed = rejectIntakeSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const intake = await rejectIntake(userId, coopId, intakeId, parsed.data.reason);
    res.json({ success: true, message: "Intake rejected.", data: { intake: intakeData(intake as unknown as Record<string, unknown>) } });
  } catch (err) { handleErr(res, err); }
}

export async function listIntakesHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = listIntakesSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { rows, count } = await listIntakes(userId, coopId, parsed.data);
    res.json({
      success: true,
      message: "Intakes retrieved.",
      data: {
        intakes: rows.map((i) => intakeData(i as unknown as Record<string, unknown>)),
        pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) },
      },
    });
  } catch (err) { handleErr(res, err); }
}

export async function getIntakeHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, intakeId } = req.params as { id: string; intakeId: string };
    const intake = await getIntake(userId, coopId, intakeId);
    res.json({ success: true, message: "Intake retrieved.", data: { intake: intakeData(intake as unknown as Record<string, unknown>) } });
  } catch (err) { handleErr(res, err); }
}

// ─── Inspection handlers ─────────────────────────────────────────────────────

export async function createInspectionHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = createInspectionSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const inspection = await createInspection(userId, coopId, parsed.data);
    res.status(201).json({ success: true, message: "Quality inspection recorded.", data: { inspection } });
  } catch (err) { handleErr(res, err); }
}

export async function listInspectionsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = listInspectionsSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { rows, count } = await listInspections(userId, coopId, parsed.data);
    res.json({
      success: true,
      message: "Inspections retrieved.",
      data: {
        inspections: rows,
        pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) },
      },
    });
  } catch (err) { handleErr(res, err); }
}

// ─── Inventory handlers ───────────────────────────────────────────────────────

export async function adjustInventoryHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, batchId } = req.params as { id: string; batchId: string };
    const parsed = adjustInventorySchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const batch = await adjustInventory(userId, coopId, batchId, parsed.data);
    res.json({ success: true, message: "Inventory adjusted.", data: { batch: batchData(batch as unknown as Record<string, unknown>) } });
  } catch (err) { handleErr(res, err); }
}

export async function listBatchesHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = listBatchesSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { rows, count } = await listBatches(userId, coopId, parsed.data);
    res.json({
      success: true,
      message: "Inventory batches retrieved.",
      data: {
        batches: rows.map((b) => batchData(b as unknown as Record<string, unknown>)),
        pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) },
      },
    });
  } catch (err) { handleErr(res, err); }
}

export async function getBatchHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, batchId } = req.params as { id: string; batchId: string };
    const batch = await getBatch(userId, coopId, batchId);
    res.json({ success: true, message: "Inventory batch retrieved.", data: { batch: batchData(batch as unknown as Record<string, unknown>) } });
  } catch (err) { handleErr(res, err); }
}

export async function listMovementsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = listMovementsSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { rows, count } = await listMovements(userId, coopId, parsed.data);
    res.json({
      success: true,
      message: "Inventory movements retrieved.",
      data: {
        movements: rows,
        pagination: { page: parsed.data.page, limit: parsed.data.limit, total: count, total_pages: Math.ceil(count / parsed.data.limit) },
      },
    });
  } catch (err) { handleErr(res, err); }
}

export async function inventoryStatsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const stats = await getInventoryStats(userId, coopId);
    res.json({ success: true, message: "Inventory stats retrieved.", data: { stats } });
  } catch (err) { handleErr(res, err); }
}

export async function farmerContributionsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, farmerUuid } = req.params as { id: string; farmerUuid: string };
    const result = await getFarmerContributions(userId, coopId, farmerUuid);
    res.json({
      success: true,
      message: "Farmer contributions retrieved.",
      data: {
        farmer: {
          id: result.farmer.id,
          farmer_id: result.farmer.farmer_id,
          full_name: result.farmer.full_name,
          village: result.farmer.village,
          state_or_region: result.farmer.state_or_region,
        },
        intakes: result.intakes.map((i) => intakeData(i as unknown as Record<string, unknown>)),
        batches: result.batches.map((b) => batchData(b as unknown as Record<string, unknown>)),
        totals: result.totals,
      },
    });
  } catch (err) { handleErr(res, err); }
}
