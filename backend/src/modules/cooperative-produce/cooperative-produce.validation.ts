import { z } from "zod";
import { ALL_PERMISSIONS } from "../cooperative-staff/cooperative-staff.permissions.js";

// ─── Units and enums ───────────────────────────────────────────────────────────

export const PRODUCE_UNITS = [
  "kg",
  "tonnes",
  "bags",
  "crates",
  "litres",
  "baskets",
  "pieces",
  "other",
] as const;

const INTAKE_STATUSES = [
  "draft",
  "awaiting_confirmation",
  "awaiting_verification",
  "verified",
  "rejected",
  "disputed",
] as const;

// ─── Create intake ─────────────────────────────────────────────────────────────

export const createIntakeSchema = z.object({
  farmer_id: z
    .string({ required_error: "farmer_id is required." })
    .uuid("farmer_id must be a valid UUID."),
  produce_name: z
    .string({ required_error: "produce_name is required." })
    .min(2, "produce_name must be at least 2 characters.")
    .max(200),
  produce_category: z.string().max(100).optional().nullable(),
  variety: z.string().max(100).optional().nullable(),
  grade: z.string().max(50).optional().nullable(),
  declared_quantity: z
    .number({ required_error: "declared_quantity is required." })
    .positive("declared_quantity must be positive."),
  received_quantity: z
    .number({ required_error: "received_quantity is required." })
    .positive("received_quantity must be positive."),
  unit: z.enum(PRODUCE_UNITS, {
    errorMap: () => ({ message: "unit must be one of: kg, tonnes, bags, crates, litres, baskets, pieces, other." }),
  }),
  harvest_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "harvest_date must be YYYY-MM-DD.")
    .optional()
    .nullable(),
  intake_date: z
    .string({ required_error: "intake_date is required." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "intake_date must be YYYY-MM-DD.")
    .refine((d) => new Date(d) <= new Date(new Date().getTime() + 24 * 60 * 60 * 1000), {
      message: "intake_date cannot be more than a day in the future.",
    }),
  collection_location: z.string().max(300).optional().nullable(),
  storage_location: z.string().max(300).optional().nullable(),
  storage_arrangement: z.enum(["farm_based", "cooperative_warehouse"]).default("cooperative_warehouse"),
  produce_condition: z.string().max(100).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  // Farmer confirmation (optional at creation; can be recorded separately)
  farmer_confirmation: z
    .object({
      method: z.enum(["signature", "verbal", "thumbprint", "witnessed", "other"]),
      confirmed_at: z.string().optional().nullable(),
      notes: z.string().max(2000).optional().nullable(),
    })
    .optional()
    .nullable(),
  discrepancy_explanation: z.string().max(2000).optional().nullable(),
});

export type CreateIntakeInput = z.infer<typeof createIntakeSchema>;

// ─── Confirm intake (farmer confirmation) ──────────────────────────────────────

export const confirmIntakeSchema = z.object({
  confirmation_method: z.enum(["signature", "verbal", "thumbprint", "witnessed", "other"], {
    errorMap: () => ({ message: "confirmation_method must be one of: signature, verbal, thumbprint, witnessed, other." }),
  }),
  notes: z.string().max(2000).optional().nullable(),
});

export type ConfirmIntakeInput = z.infer<typeof confirmIntakeSchema>;

// ─── Verify / reject intake ───────────────────────────────────────────────────

export const verifyIntakeSchema = z.object({
  verification_notes: z.string().max(2000).optional().nullable(),
});

export const rejectIntakeSchema = z.object({
  reason: z
    .string({ required_error: "reason is required when rejecting an intake." })
    .min(10, "Rejection reason must be at least 10 characters.")
    .max(2000),
});

// ─── Quality inspection ────────────────────────────────────────────────────────

export const createInspectionSchema = z.object({
  intake_id: z.string().uuid("intake_id must be a valid UUID."),
  inspection_date: z
    .string({ required_error: "inspection_date is required." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "inspection_date must be YYYY-MM-DD."),
  grade: z.string().max(50).optional().nullable(),
  quality_description: z.string().max(2000).optional().nullable(),
  condition: z.string().max(100).optional().nullable(),
  moisture_level: z.string().max(50).optional().nullable(),
  visible_damage: z.string().max(2000).optional().nullable(),
  contamination_concerns: z.string().max(2000).optional().nullable(),
  inspection_notes: z.string().max(2000).optional().nullable(),
  result: z.enum(["passed", "failed", "conditional"], {
    errorMap: () => ({ message: "result must be passed, failed, or conditional." }),
  }),
});

export type CreateInspectionInput = z.infer<typeof createInspectionSchema>;

// ─── Inventory adjustment ────────────────────────────────────────────────────

export const adjustInventorySchema = z
  .object({
    adjustment_type: z.enum(
      ["adjustment_add", "adjustment_remove", "mark_damaged", "mark_rejected", "return"],
      {
        errorMap: () => ({
          message: "adjustment_type must be one of: adjustment_add, adjustment_remove, mark_damaged, mark_rejected, return.",
        }),
      },
    ),
    quantity: z
      .number({ required_error: "quantity is required." })
      .positive("quantity must be positive."),
    reason: z
      .string({ required_error: "reason is required for inventory adjustments." })
      .min(5, "Reason must be at least 5 characters.")
      .max(1000),
  })
  .refine(
    (d) => d.adjustment_type !== "adjustment_add" || d.quantity > 0,
    { message: "Add adjustment quantity must be positive." },
  );

export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;

// ─── List query schemas ───────────────────────────────────────────────────────

export const listIntakesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  status: z.enum(INTAKE_STATUSES).optional(),
  farmer_id: z.string().uuid().optional(),
  produce_name: z.string().max(200).optional(),
  grade: z.string().max(50).optional(),
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export type ListIntakesQuery = z.infer<typeof listIntakesSchema>;

export const listBatchesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  farmer_id: z.string().uuid().optional(),
  produce_name: z.string().max(200).optional(),
  status: z.enum(["active", "depleted", "closed"]).optional(),
  storage_arrangement: z.enum(["farm_based", "cooperative_warehouse"]).optional(),
});

export type ListBatchesQuery = z.infer<typeof listBatchesSchema>;

export const listMovementsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  batch_id: z.string().uuid().optional(),
});

export type ListMovementsQuery = z.infer<typeof listMovementsSchema>;

export const listInspectionsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  intake_id: z.string().uuid().optional(),
  batch_id: z.string().uuid().optional(),
});

export type ListInspectionsQuery = z.infer<typeof listInspectionsSchema>;
