/**
 * Cooperative Upgrade Phase 5 — Produce Intake & Inventory Service
 *
 * Core invariants enforced here:
 * 1. Only approved cooperatives can record produce.
 * 2. Produce must belong to a farmer registered with the same cooperative.
 * 3. Farmer ownership is never transferred — the batch always links back to
 *    its source farmer via farmer_id + intake_id.
 * 4. Quantities are maintained atomically with row locking; negative stock
 *    is impossible.
 * 5. Every quantity change writes an append-only inventory movement.
 * 6. Only verified intakes create available inventory.
 */
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../database/sequelize.js";
import {
  CooperativeProfile,
  CooperativeManagedFarmer,
  CooperativeProduceIntake,
  CooperativeInventoryBatch,
  InventoryMovement,
  ProduceQualityInspection,
  CooperativeFarmerAuditLog,
} from "../../database/models/index.js";
import type { IntakeStatus } from "../../database/models/cooperative-produce-intake.model.js";
import { getEffectivePermissions, hasPermission } from "../cooperative-staff/cooperative-staff.permissions.js";
import type {
  CreateIntakeInput,
  ConfirmIntakeInput,
  CreateInspectionInput,
  AdjustInventoryInput,
  ListIntakesQuery,
  ListBatchesQuery,
  ListMovementsQuery,
  ListInspectionsQuery,
} from "./cooperative-produce.validation.js";

// ─── Error helper ─────────────────────────────────────────────────────────────

function err(message: string, code: string, status = 400): Error {
  return Object.assign(new Error(message), { code, status });
}

// ─── Authorization ────────────────────────────────────────────────────────────

/**
 * Load the cooperative for a user. The user must either be the registered
 * owner or an active staff member. Returns { coop, staffRole, customPerms }.
 * Also enforces the requested permission.
 */
export async function authorizeCoopAction(
  userId: string,
  coopId: string,
  permission: string,
): Promise<{
  coop: CooperativeProfile;
  isOwner: boolean;
}> {
  const { CooperativeStaff } = await import("../../database/models/index.js");

  // Owner path
  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) throw err("Cooperative not found.", "NOT_FOUND", 404);

  const isOwner = coop.registered_by_user_id === userId;

  let actorRole: string | null = null;
  let actorCustomPerms: string[] | null = null;

  if (isOwner) {
    // Owner implicitly has all permissions
    return { coop, isOwner: true };
  }

  // Staff path
  const staff = await CooperativeStaff.findOne({
    where: { cooperative_id: coopId, user_id: userId, status: "active" },
  });
  if (!staff) {
    throw err("You do not have access to this cooperative.", "FORBIDDEN", 403);
  }
  actorRole = staff.staff_role!;
  actorCustomPerms = staff.custom_permissions ?? null;

  if (coop.verification_status !== "approved") {
    throw err(
      "Cooperative must be approved to manage produce.",
      "COOP_NOT_APPROVED",
      422,
    );
  }

  if (!hasPermission(actorRole as never, actorCustomPerms, permission as never)) {
    throw err(
      `You do not have the '${permission}' permission.`,
      "FORBIDDEN",
      403,
    );
  }

  return { coop, isOwner: false };
}

// ─── Reference generators ─────────────────────────────────────────────────────

export async function generateIntakeReference(t?: Transaction): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 50; i++) {
    const n = Math.floor(100000 + Math.random() * 900000);
    const ref = `INT-${year}-${n}`;
    const existing = await CooperativeProduceIntake.findOne({
      where: { intake_reference: ref },
      transaction: t,
    });
    if (!existing) return ref;
  }
  return `INT-${year}-${Date.now().toString().slice(-6)}`;
}

export async function generateBatchReference(t?: Transaction): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 50; i++) {
    const n = Math.floor(100000 + Math.random() * 900000);
    const ref = `BAT-${year}-${n}`;
    const existing = await CooperativeInventoryBatch.findOne({
      where: { batch_reference: ref },
      transaction: t,
    });
    if (!existing) return ref;
  }
  return `BAT-${year}-${Date.now().toString().slice(-6)}`;
}

// ─── Farmer validation ────────────────────────────────────────────────────────

async function requireFarmerInCoop(
  coopId: string,
  farmerUuid: string,
  t?: Transaction,
): Promise<CooperativeManagedFarmer> {
  const farmer = await CooperativeManagedFarmer.findOne({
    where: {
      id: farmerUuid,
      cooperative_id: coopId,
      status: { [Op.ne]: "withdrawn" },
    },
    transaction: t,
  });
  if (!farmer) {
    throw err(
      "Farmer not found in this cooperative. Produce can only be recorded for farmers registered with your cooperative.",
      "FARMER_NOT_IN_COOP",
      422,
    );
  }
  return farmer;
}

// ─── Intake creation ──────────────────────────────────────────────────────────

export async function createIntake(
  userId: string,
  coopId: string,
  input: CreateIntakeInput,
): Promise<CooperativeProduceIntake> {
  const { coop } = await authorizeCoopAction(userId, coopId, "produce.intake.create");

  if (coop.verification_status !== "approved") {
    throw err(
      "Cooperative must be approved to record produce intake.",
      "COOP_NOT_APPROVED",
      422,
    );
  }

  // Farmer must belong to the same cooperative
  const farmer = await requireFarmerInCoop(coopId, input.farmer_id);

  const discrepancy =
    input.received_quantity !== input.declared_quantity
      ? Number(input.received_quantity) - Number(input.declared_quantity)
      : null;

  const hasDiscrepancy = discrepancy !== null && discrepancy !== 0;
  if (hasDiscrepancy && !input.discrepancy_explanation) {
    throw err(
      "An explanation is required when the received quantity differs from the declared quantity.",
      "DISCREPANCY_EXPLANATION_REQUIRED",
      422,
    );
  }

  const farmerConfirmed = !!input.farmer_confirmation;

  return sequelize.transaction(async (t) => {
    const intakeRef = await generateIntakeReference(t);

    // Determine initial status
    let status: IntakeStatus = "draft";
    if (farmerConfirmed) {
      status = hasDiscrepancy ? "awaiting_verification" : "awaiting_verification";
    } else {
      status = "awaiting_confirmation";
    }

    const intake = await CooperativeProduceIntake.create(
      {
        intake_reference: intakeRef,
        cooperative_id: coopId,
        farmer_id: farmer.id,
        recorded_by_user_id: userId,
        produce_name: input.produce_name,
        produce_category: input.produce_category ?? null,
        variety: input.variety ?? null,
        grade: input.grade ?? null,
        declared_quantity: input.declared_quantity,
        received_quantity: input.received_quantity,
        unit: input.unit,
        quantity_discrepancy: discrepancy,
        discrepancy_explanation: input.discrepancy_explanation ?? null,
        harvest_date: input.harvest_date ?? null,
        intake_date: input.intake_date,
        collection_location: input.collection_location ?? null,
        storage_location: input.storage_location ?? null,
        storage_arrangement: input.storage_arrangement,
        produce_condition: input.produce_condition ?? null,
        notes: input.notes ?? null,
        status,
        farmer_confirmation_status: farmerConfirmed ? "confirmed" : "pending",
        farmer_confirmation_method: farmerConfirmed ? input.farmer_confirmation!.method : null,
        farmer_confirmed_at: farmerConfirmed ? new Date() : null,
        farmer_confirmation_notes: farmerConfirmed ? input.farmer_confirmation!.notes ?? null : null,
      },
      { transaction: t },
    );

    // Audit trail
    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: farmer.id,
      actor_user_id: userId,
      action: "produce_intake_recorded",
      new_values: {
        intake_reference: intake.intake_reference,
        produce_name: intake.produce_name,
        declared_quantity: intake.declared_quantity,
        received_quantity: intake.received_quantity,
        unit: intake.unit,
      },
      description: `Produce intake ${intake.intake_reference} recorded for ${farmer.full_name}.`,
    });

    return intake;
  });
}

// ─── Farmer confirmation ──────────────────────────────────────────────────────

export async function confirmIntake(
  userId: string,
  coopId: string,
  intakeId: string,
  input: ConfirmIntakeInput,
): Promise<CooperativeProduceIntake> {
  await authorizeCoopAction(userId, coopId, "produce.intake.update");

  const intake = await requireIntakeInCoop(coopId, intakeId);

  if (intake.farmer_confirmation_status !== "pending") {
    throw err("This intake has already been confirmed or disputed.", "ALREADY_CONFIRMED", 422);
  }

  return sequelize.transaction(async (t) => {
    await intake.update(
      {
        farmer_confirmation_status: "confirmed",
        farmer_confirmation_method: input.confirmation_method,
        farmer_confirmed_at: new Date(),
        farmer_confirmation_notes: input.notes ?? null,
        status: "awaiting_verification",
      },
      { transaction: t },
    );

    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: intake.farmer_id,
      actor_user_id: userId,
      action: "intake_farmer_confirmed",
      new_values: { confirmation_method: input.confirmation_method },
      description: `Farmer confirmation recorded for intake ${intake.intake_reference} via ${input.confirmation_method}.`,
    });

    return intake;
  });
}

// ─── Intake verification (creates the inventory batch) ─────────────────────────

export async function verifyIntake(
  userId: string,
  coopId: string,
  intakeId: string,
  notes?: string | null,
): Promise<{ intake: CooperativeProduceIntake; batch: CooperativeInventoryBatch }> {
  await authorizeCoopAction(userId, coopId, "produce.intake.verify");

  const intake = await requireIntakeInCoop(coopId, intakeId);

  if (intake.status !== "awaiting_verification") {
    throw err(
      "Only intakes awaiting verification can be verified. Current status: " + intake.status,
      "INVALID_STATUS",
      422,
    );
  }

  if (intake.farmer_confirmation_status !== "confirmed") {
    throw err(
      "Farmer must confirm the intake before it can be verified.",
      "CONFIRMATION_REQUIRED",
      422,
    );
  }

  return sequelize.transaction(async (t) => {
    // Lock the intake row
    const locked = await CooperativeProduceIntake.findByPk(intake.id, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!locked) throw err("Intake not found.", "NOT_FOUND", 404);

    const received = Number(locked.received_quantity);

    await locked.update(
      {
        status: "verified",
        verified_by_user_id: userId,
        verified_at: new Date(),
        verification_notes: notes ?? null,
      },
      { transaction: t },
    );

    // Create the inventory batch — the farmer traceability anchor
    const batchRef = await generateBatchReference(t);
    const batch = await CooperativeInventoryBatch.create(
      {
        batch_reference: batchRef,
        cooperative_id: coopId,
        farmer_id: locked.farmer_id,
        intake_id: locked.id,
        produce_name: locked.produce_name,
        produce_category: locked.produce_category,
        variety: locked.variety,
        grade: locked.grade,
        unit: locked.unit,
        total_quantity: received,
        available_quantity: received,
        reserved_quantity: 0,
        sold_quantity: 0,
        damaged_quantity: 0,
        rejected_quantity: 0,
        status: "active",
        storage_location: locked.storage_location,
        storage_arrangement: locked.storage_arrangement,
        harvest_date: locked.harvest_date,
        intake_date: locked.intake_date,
        notes: locked.notes,
      },
      { transaction: t },
    );

    // Opening ledger entry
    await InventoryMovement.create(
      {
        batch_id: batch.id,
        cooperative_id: coopId,
        actor_user_id: userId,
        movement_type: "intake",
        quantity_change: received,
        previous_available: 0,
        new_available: received,
        reason: `Initial stock from verified intake ${locked.intake_reference}`,
        reference_id: locked.id,
        reference_type: "cooperative_produce_intake",
      },
      { transaction: t },
    );

    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: locked.farmer_id,
      actor_user_id: userId,
      action: "intake_verified",
      new_values: {
        intake_reference: locked.intake_reference,
        batch_reference: batch.batch_reference,
        received_quantity: received,
      },
      description: `Intake ${locked.intake_reference} verified; batch ${batch.batch_reference} created with ${received} ${locked.unit}.`,
    });

    return { intake: locked, batch };
  });
}

// ─── Intake rejection ─────────────────────────────────────────────────────────

export async function rejectIntake(
  userId: string,
  coopId: string,
  intakeId: string,
  reason: string,
): Promise<CooperativeProduceIntake> {
  await authorizeCoopAction(userId, coopId, "produce.intake.reject");

  const intake = await requireIntakeInCoop(coopId, intakeId);

  if (intake.status === "verified" || intake.status === "rejected") {
    throw err(
      "A verified or already-rejected intake cannot be rejected.",
      "INVALID_STATUS",
      422,
    );
  }

  return sequelize.transaction(async (t) => {
    await intake.update(
      {
        status: "rejected",
        rejection_reason: reason,
      },
      { transaction: t },
    );

    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: intake.farmer_id,
      actor_user_id: userId,
      action: "intake_rejected",
      new_values: { reason },
      description: `Intake ${intake.intake_reference} rejected: ${reason}`,
    });

    return intake;
  });
}

// ─── Intake listing and retrieval ─────────────────────────────────────────────

async function requireIntakeInCoop(
  coopId: string,
  intakeId: string,
): Promise<CooperativeProduceIntake> {
  const intake = await CooperativeProduceIntake.findOne({
    where: { id: intakeId, cooperative_id: coopId },
  });
  if (!intake) throw err("Intake not found.", "NOT_FOUND", 404);
  return intake;
}

export async function listIntakes(
  userId: string,
  coopId: string,
  query: ListIntakesQuery,
): Promise<{ rows: CooperativeProduceIntake[]; count: number }> {
  await authorizeCoopAction(userId, coopId, "produce.intake.view");

  const where: Record<string, unknown> = { cooperative_id: coopId };

  if (query.status) where["status"] = query.status;
  if (query.farmer_id) where["farmer_id"] = query.farmer_id;
  if (query.produce_name) where["produce_name"] = { [Op.iLike]: `%${query.produce_name}%` };
  if (query.grade) where["grade"] = query.grade;

  if (query.date_from || query.date_to) {
    where["intake_date"] = {
      ...(query.date_from ? { [Op.gte]: new Date(query.date_from) } : {}),
      ...(query.date_to ? { [Op.lte]: new Date(query.date_to + "T23:59:59") } : {}),
    };
  }

  if (query.search) {
    const like = `%${query.search}%`;
    where[Op.or as unknown as string] = [
      { produce_name: { [Op.iLike]: like } },
      { intake_reference: { [Op.iLike]: like } },
    ];
  }

  const offset = (query.page - 1) * query.limit;
  return CooperativeProduceIntake.findAndCountAll({
    where,
    include: [
      {
        model: CooperativeManagedFarmer,
        as: "farmer",
        attributes: ["id", "farmer_id", "full_name", "village", "state_or_region", "phone_number"],
      },
    ],
    order: [["created_at", "DESC"]],
    limit: query.limit,
    offset,
  });
}

export async function getIntake(
  userId: string,
  coopId: string,
  intakeId: string,
): Promise<CooperativeProduceIntake> {
  await authorizeCoopAction(userId, coopId, "produce.intake.view");

  const intake = await CooperativeProduceIntake.findOne({
    where: { id: intakeId, cooperative_id: coopId },
    include: [
      {
        model: CooperativeManagedFarmer,
        as: "farmer",
        attributes: ["id", "farmer_id", "full_name", "village", "state_or_region", "phone_number", "photo_url"],
      },
      { model: ProduceQualityInspection, as: "quality_inspections" },
    ],
  });
  if (!intake) throw err("Intake not found.", "NOT_FOUND", 404);
  return intake;
}

// ─── Quality inspection ────────────────────────────────────────────────────────

export async function createInspection(
  userId: string,
  coopId: string,
  input: CreateInspectionInput,
): Promise<ProduceQualityInspection> {
  await authorizeCoopAction(userId, coopId, "produce.quality.inspect");

  const intake = await requireIntakeInCoop(coopId, input.intake_id);

  return sequelize.transaction(async (t) => {
    // Link to batch if one exists
    const batch = await CooperativeInventoryBatch.findOne({
      where: { intake_id: intake.id },
      transaction: t,
    });

    const inspection = await ProduceQualityInspection.create(
      {
        intake_id: intake.id,
        batch_id: batch?.id ?? null,
        cooperative_id: coopId,
        inspector_user_id: userId,
        inspection_date: input.inspection_date,
        grade: input.grade ?? null,
        quality_description: input.quality_description ?? null,
        condition: input.condition ?? null,
        moisture_level: input.moisture_level ?? null,
        visible_damage: input.visible_damage ?? null,
        contamination_concerns: input.contamination_concerns ?? null,
        inspection_notes: input.inspection_notes ?? null,
        result: input.result,
      },
      { transaction: t },
    );

    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: intake.farmer_id,
      actor_user_id: userId,
      action: "quality_inspection_recorded",
      new_values: { result: input.result, grade: input.grade, inspection_date: input.inspection_date },
      description: `Quality inspection recorded for intake ${intake.intake_reference}: result=${input.result}.`,
    });

    return inspection;
  });
}

export async function listInspections(
  userId: string,
  coopId: string,
  query: ListInspectionsQuery,
): Promise<{ rows: ProduceQualityInspection[]; count: number }> {
  await authorizeCoopAction(userId, coopId, "produce.intake.view");

  const where: Record<string, unknown> = { cooperative_id: coopId };
  if (query.intake_id) where["intake_id"] = query.intake_id;
  if (query.batch_id) where["batch_id"] = query.batch_id;

  const offset = (query.page - 1) * query.limit;
  return ProduceQualityInspection.findAndCountAll({
    where,
    order: [["created_at", "DESC"]],
    limit: query.limit,
    offset,
  });
}

// ─── Inventory operations ────────────────────────────────────────────────────

async function requireBatchInCoop(
  coopId: string,
  batchId: string,
  t?: Transaction,
): Promise<CooperativeInventoryBatch> {
  const batch = await CooperativeInventoryBatch.findOne({
    where: { id: batchId, cooperative_id: coopId },
    ...(t ? { transaction: t, lock: t.LOCK.UPDATE } : {}),
  });
  if (!batch) throw err("Inventory batch not found.", "NOT_FOUND", 404);
  return batch;
}

/**
 * Adjust inventory with full concurrency safety.
 * Uses SELECT ... FOR UPDATE inside a transaction so concurrent adjustments
 * cannot oversubscribe the available quantity.
 */
export async function adjustInventory(
  userId: string,
  coopId: string,
  batchId: string,
  input: AdjustInventoryInput,
): Promise<CooperativeInventoryBatch> {
  await authorizeCoopAction(userId, coopId, "produce.inventory.adjust");

  const qty = Number(input.quantity);

  return sequelize.transaction(async (t) => {
    // Row-level lock
    const batch = await requireBatchInCoop(coopId, batchId, t);

    const available = Number(batch.available_quantity);
    const damaged = Number(batch.damaged_quantity);
    const rejected = Number(batch.rejected_quantity);
    const total = Number(batch.total_quantity);

    let newAvailable = available;
    let newDamaged = damaged;
    let newRejected = rejected;
    let newTotal = total;

    switch (input.adjustment_type) {
      case "adjustment_add":
        newAvailable = available + qty;
        newTotal = total + qty;
        break;
      case "adjustment_remove":
        if (available < qty) {
          throw err(
            `Cannot remove ${qty} ${batch.unit}: only ${available} ${batch.unit} available.`,
            "INSUFFICIENT_STOCK",
            422,
          );
        }
        newAvailable = available - qty;
        newTotal = total - qty;
        break;
      case "mark_damaged":
        if (available < qty) {
          throw err(
            `Cannot mark ${qty} ${batch.unit} damaged: only ${available} ${batch.unit} available.`,
            "INSUFFICIENT_STOCK",
            422,
          );
        }
        newAvailable = available - qty;
        newDamaged = damaged + qty;
        break;
      case "mark_rejected":
        if (available < qty) {
          throw err(
            `Cannot reject ${qty} ${batch.unit}: only ${available} ${batch.unit} available.`,
            "INSUFFICIENT_STOCK",
            422,
          );
        }
        newAvailable = available - qty;
        newRejected = rejected + qty;
        break;
      case "return":
        // Returned produce goes back to available
        newAvailable = available + qty;
        newTotal = total + qty;
        break;
    }

    // Invariant: total must cover all buckets
    if (newAvailable < 0 || newDamaged < 0 || newRejected < 0 || newTotal < 0) {
      throw err("Operation would create negative inventory.", "NEGATIVE_STOCK", 422);
    }

    const update: Record<string, unknown> = {
      available_quantity: newAvailable,
      damaged_quantity: newDamaged,
      rejected_quantity: newRejected,
      total_quantity: newTotal,
    };

    if (newAvailable === 0 && newDamaged + newRejected + Number(batch.reserved_quantity) + Number(batch.sold_quantity) >= newTotal) {
      update["status"] = "depleted";
    }

    await batch.update(update, { transaction: t });

    // Ledger entry
    const signedChange =
      input.adjustment_type === "adjustment_add" || input.adjustment_type === "return"
        ? qty
        : -qty;

    await InventoryMovement.create(
      {
        batch_id: batch.id,
        cooperative_id: coopId,
        actor_user_id: userId,
        movement_type: input.adjustment_type,
        quantity_change: signedChange,
        previous_available: available,
        new_available: newAvailable,
        reason: input.reason,
      },
      { transaction: t },
    );

    await writeAudit({
      cooperative_id: coopId,
      cooperative_farmer_id: batch.farmer_id,
      actor_user_id: userId,
      action: `inventory_${input.adjustment_type}`,
      previous_values: { available_quantity: available },
      new_values: {
        available_quantity: newAvailable,
        damaged_quantity: newDamaged,
        rejected_quantity: newRejected,
        total_quantity: newTotal,
      },
      description: `Inventory ${input.adjustment_type} on batch ${batch.batch_reference}: ${qty} ${batch.unit}. Reason: ${input.reason}`,
    });

    return batch;
  });
}

export async function listBatches(
  userId: string,
  coopId: string,
  query: ListBatchesQuery,
): Promise<{ rows: CooperativeInventoryBatch[]; count: number }> {
  await authorizeCoopAction(userId, coopId, "produce.inventory.view");

  const where: Record<string, unknown> = { cooperative_id: coopId };
  if (query.farmer_id) where["farmer_id"] = query.farmer_id;
  if (query.produce_name) where["produce_name"] = { [Op.iLike]: `%${query.produce_name}%` };
  if (query.status) where["status"] = query.status;
  if (query.storage_arrangement) where["storage_arrangement"] = query.storage_arrangement;

  if (query.search) {
    const like = `%${query.search}%`;
    where[Op.or as unknown as string] = [
      { produce_name: { [Op.iLike]: like } },
      { batch_reference: { [Op.iLike]: like } },
    ];
  }

  const offset = (query.page - 1) * query.limit;
  return CooperativeInventoryBatch.findAndCountAll({
    where,
    include: [
      {
        model: CooperativeManagedFarmer,
        as: "farmer",
        attributes: ["id", "farmer_id", "full_name", "village", "state_or_region"],
      },
    ],
    order: [["created_at", "DESC"]],
    limit: query.limit,
    offset,
  });
}

export async function getBatch(
  userId: string,
  coopId: string,
  batchId: string,
): Promise<CooperativeInventoryBatch> {
  await authorizeCoopAction(userId, coopId, "produce.inventory.view");

  const batch = await CooperativeInventoryBatch.findOne({
    where: { id: batchId, cooperative_id: coopId },
    include: [
      {
        model: CooperativeManagedFarmer,
        as: "farmer",
        attributes: ["id", "farmer_id", "full_name", "village", "state_or_region", "phone_number", "photo_url"],
      },
    ],
  });
  if (!batch) throw err("Inventory batch not found.", "NOT_FOUND", 404);
  return batch;
}

export async function listMovements(
  userId: string,
  coopId: string,
  query: ListMovementsQuery,
): Promise<{ rows: InventoryMovement[]; count: number }> {
  await authorizeCoopAction(userId, coopId, "produce.inventory.view_history");

  const where: Record<string, unknown> = { cooperative_id: coopId };
  if (query.batch_id) where["batch_id"] = query.batch_id;

  const offset = (query.page - 1) * query.limit;
  return InventoryMovement.findAndCountAll({
    where,
    order: [["created_at", "DESC"]],
    limit: query.limit,
    offset,
  });
}

// ─── Dashboard stats ───────────────────────────────────────────────────────────

export async function getInventoryStats(userId: string, coopId: string) {
  await authorizeCoopAction(userId, coopId, "produce.inventory.view");

  const batches = await CooperativeInventoryBatch.findAll({
    where: { cooperative_id: coopId, status: "active" },
    attributes: [
      "total_quantity",
      "available_quantity",
      "reserved_quantity",
      "sold_quantity",
      "damaged_quantity",
      "rejected_quantity",
      "unit",
      "farmer_id",
    ],
  });

  const totals = {
    total_received: 0,
    total_available: 0,
    total_reserved: 0,
    total_sold: 0,
    total_damaged: 0,
    total_rejected: 0,
    farmers_supplying: new Set<string>(),
    active_batches: batches.length,
  };

  for (const b of batches) {
    totals.total_received += Number(b.total_quantity);
    totals.total_available += Number(b.available_quantity);
    totals.total_reserved += Number(b.reserved_quantity);
    totals.total_sold += Number(b.sold_quantity);
    totals.total_damaged += Number(b.damaged_quantity);
    totals.total_rejected += Number(b.rejected_quantity);
    totals.farmers_supplying.add(b.farmer_id);
  }

  return {
    ...totals,
    farmers_supplying: totals.farmers_supplying.size,
  };
}

// ─── Farmer contribution view ─────────────────────────────────────────────────

export async function getFarmerContributions(userId: string, coopId: string, farmerUuid: string) {
  await authorizeCoopAction(userId, coopId, "produce.intake.view");

  const farmer = await requireFarmerInCoop(coopId, farmerUuid);

  const intakes = await CooperativeProduceIntake.findAndCountAll({
    where: { cooperative_id: coopId, farmer_id: farmer.id },
    order: [["created_at", "DESC"]],
    limit: 100,
  });

  const batches = await CooperativeInventoryBatch.findAndCountAll({
    where: { cooperative_id: coopId, farmer_id: farmer.id },
    order: [["created_at", "DESC"]],
    limit: 100,
  });

  const totals = {
    total_supplied: 0,
    total_available: 0,
    total_reserved: 0,
    total_sold: 0,
    total_damaged: 0,
    total_rejected: 0,
  };

  for (const b of batches.rows) {
    totals.total_supplied += Number(b.total_quantity);
    totals.total_available += Number(b.available_quantity);
    totals.total_reserved += Number(b.reserved_quantity);
    totals.total_sold += Number(b.sold_quantity);
    totals.total_damaged += Number(b.damaged_quantity);
    totals.total_rejected += Number(b.rejected_quantity);
  }

  return { farmer, intakes: intakes.rows, batches: batches.rows, totals };
}

// ─── Audit writer (never throws) ──────────────────────────────────────────────

async function writeAudit(params: {
  cooperative_id: string;
  cooperative_farmer_id: string;
  actor_user_id?: string | null;
  action: string;
  previous_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  description?: string | null;
}): Promise<void> {
  try {
    await CooperativeFarmerAuditLog.create({
      cooperative_id: params.cooperative_id,
      cooperative_farmer_id: params.cooperative_farmer_id,
      actor_user_id: params.actor_user_id ?? null,
      action: params.action,
      previous_values: params.previous_values ?? null,
      new_values: params.new_values ?? null,
      description: params.description ?? null,
    });
  } catch (e) {
    console.error("[cooperative-produce] writeAudit failed:", e);
  }
}
