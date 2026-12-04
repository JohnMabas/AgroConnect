/**
 * Phase 13: Analytics Validation
 * Zod schemas for analytics query parameters
 */

import { z } from "zod";

// ─── Date Range Validation ───────────────────────────────────────────────────

export const DateRangePresetSchema = z.enum([
  "today",
  "last_7_days",
  "last_30_days",
  "last_90_days",
  "this_year",
  "last_year",
  "all_time",
]);

export const DateRangeFilterSchema = z.object({
  preset: DateRangePresetSchema.optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  compare: z
    .string()
    .transform((v) => v === "true")
    .pipe(z.boolean())
    .optional(),
});

export type DateRangeFilterInput = z.infer<typeof DateRangeFilterSchema>;

// ─── Export Validation ───────────────────────────────────────────────────────

export const ReportTypeSchema = z.enum([
  "platform_performance",
  "farmer_growth",
  "buyer_growth",
  "marketplace_performance",
  "produce_demand",
  "transaction_report",
  "financial_report",
  "delivery_performance",
  "cooperative_performance",
  "review_report",
  "dispute_report",
]);

export const ExportFormatSchema = z.enum(["pdf", "csv", "xlsx"]);

export const ExportRequestSchema = z.object({
  report_type: ReportTypeSchema,
  format: ExportFormatSchema,
  date_range: DateRangeFilterSchema.optional(),
  include_charts: z.boolean().optional(),
});

export type ExportRequestInput = z.infer<typeof ExportRequestSchema>;
