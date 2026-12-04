/**
 * Phase 13: Analytics Controller
 * HTTP handlers for analytics endpoints
 */

import type { Request, Response, NextFunction } from "express";
import type { ZodError } from "zod";
import {
  getBuyerAnalytics,
  getBuyerDashboardAnalytics,
  getCooperativeAnalytics,
  getCooperativeDashboardAnalytics,
  getDeliveryAnalytics,
  getDisputeAnalytics,
  getFarmerAnalytics,
  getFarmerDashboardAnalytics,
  getFinancialAnalytics,
  getGeographicAnalytics,
  getMarketplaceAnalytics,
  getPlatformOverview,
  getReviewAnalytics,
  getTransactionAnalytics,
  getTransporterDashboardAnalytics,
} from "./analytics.service.js";
import { DateRangeFilterSchema, ExportRequestSchema } from "./analytics.validation.js";
import { parseDateRangeFilter, validateDateRange } from "./analytics.date-utils.js";
import { generateCSVReport, generateGeographicCSV } from "./analytics.export.service.js";
import { z } from "zod";

function zodErrorToFields(error: ZodError) {
  return error.errors.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}

function handleError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  const e = error as Error & { code?: string };
  if (e.code === "NOT_FOUND") {
    res.status(404).json({ success: false, error: { message: e.message } });
    return;
  }
  if (e.code === "FORBIDDEN" || e.code === "UNAUTHORIZED") {
    res.status(403).json({ success: false, error: { message: e.message } });
    return;
  }
  if (e.code === "VALIDATION") {
    res.status(422).json({ success: false, error: { message: e.message } });
    return;
  }
  next(error);
}

function validationFailed(res: Response, error: ZodError): void {
  res.status(422).json({
    success: false,
    message: "Validation failed.",
    errors: zodErrorToFields(error),
  });
}

function requireUserId(req: Request): string {
  if (!req.user) {
    throw Object.assign(new Error("Authentication required."), {
      code: "UNAUTHORIZED",
    });
  }
  return req.user.sub;
}

// ─── Platform Overview ───────────────────────────────────────────────────────

export async function getPlatformOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getPlatformOverview(parsed.data, parsed.data.compare ?? false);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Farmer Analytics ────────────────────────────────────────────────────────

export async function getFarmerAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getFarmerAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Buyer Analytics ─────────────────────────────────────────────────────────

export async function getBuyerAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getBuyerAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Marketplace Analytics ───────────────────────────────────────────────────

export async function getMarketplaceAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getMarketplaceAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Transaction Analytics ───────────────────────────────────────────────────

export async function getTransactionAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getTransactionAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Financial Analytics ─────────────────────────────────────────────────────

export async function getFinancialAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getFinancialAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Delivery Analytics ──────────────────────────────────────────────────────

export async function getDeliveryAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getDeliveryAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Cooperative Analytics ───────────────────────────────────────────────────

export async function getCooperativeAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getCooperativeAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Review Analytics ────────────────────────────────────────────────────────

export async function getReviewAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getReviewAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Dispute Analytics ───────────────────────────────────────────────────────

export async function getDisputeAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getDisputeAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Geographic Analytics ────────────────────────────────────────────────────

export async function getGeographicAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getGeographicAnalytics(parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Farmer Dashboard Analytics ──────────────────────────────────────────────

export async function getFarmerDashboardAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);

    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getFarmerDashboardAnalytics(userId, parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Buyer Dashboard Analytics ───────────────────────────────────────────────

export async function getBuyerDashboardAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);

    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getBuyerDashboardAnalytics(userId, parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Cooperative Dashboard Analytics ─────────────────────────────────────────

export async function getCooperativeDashboardAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const cooperativeId = Array.isArray(req.params.cooperativeId)
      ? req.params.cooperativeId[0]
      : req.params.cooperativeId;

    if (!cooperativeId) {
      res.status(400).json({
        success: false,
        error: { message: "Cooperative ID is required." },
      });
      return;
    }

    // Authorization: user must be cooperative rep
    // A full check would verify the user has cooperative role
    const { CooperativeProfile } = await import("../../database/models/index.js");
    const cooperative = await CooperativeProfile.findByPk(cooperativeId);
    if (!cooperative) {
      res.status(404).json({
        success: false,
        error: { message: "Cooperative not found." },
      });
      return;
    }

    const userRoles: string[] = req.user?.roles ?? [];
    if (
      cooperative.registered_by_user_id !== userId &&
      !userRoles.includes("admin")
    ) {
      res.status(403).json({
        success: false,
        error: { message: "Access denied." },
      });
      return;
    }

    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getCooperativeDashboardAnalytics(cooperativeId, parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── Transporter Dashboard Analytics ─────────────────────────────────────────

export async function getTransporterDashboardAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);

    const parsed = DateRangeFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const range = parseDateRangeFilter(parsed.data);
    validateDateRange(range);

    const data = await getTransporterDashboardAnalytics(userId, parsed.data);
    res.json({ success: true, data });
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── CSV Export ───────────────────────────────────────────────────────────────

export async function exportCSVReportHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = ExportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const { report_type, format, date_range } = parsed.data;

    if (format !== "csv") {
      res.status(422).json({
        success: false,
        error: { message: "Only CSV export is currently supported." },
      });
      return;
    }

    const rangeFilter = date_range ?? {};
    const range = parseDateRangeFilter(rangeFilter);
    validateDateRange(range);

    // Financial report restricted to admin — guard applied in routes, double-check here
    if (report_type === "financial_report") {
      const roles: string[] = req.user?.roles ?? [];
      if (!roles.includes("admin")) {
        res.status(403).json({
          success: false,
          error: { message: "Financial reports are restricted to administrators." },
        });
        return;
      }
    }

    const { csv, filename } = await generateCSVReport(report_type, rangeFilter);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (error) {
    handleError(error, res, next);
  }
}

// ─── AI Analytics Assistant ───────────────────────────────────────────────────

const AnalyticsQuerySchema = z.object({
  question: z.string().min(3).max(500),
  date_range: DateRangeFilterSchema.optional(),
});

export async function analyticsAssistantHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = AnalyticsQuerySchema.safeParse(req.body);
    if (!parsed.success) {
      validationFailed(res, parsed.error);
      return;
    }

    const { question, date_range = {} } = parsed.data;
    const range = parseDateRangeFilter(date_range);
    validateDateRange(range);

    // Fetch relevant analytics context based on the question
    const lq = question.toLowerCase();

    type Snapshot = Record<string, unknown>;
    const context: Snapshot = {};

    // Always include platform overview for context
    const overview = await getPlatformOverview(date_range);
    context.overview = {
      total_users: overview.total_users,
      total_farmers: overview.total_farmers,
      total_buyers: overview.total_buyers,
      total_cooperatives: overview.total_cooperatives,
      total_transporters: overview.total_transporters,
      total_orders: overview.total_orders,
      completed_orders: overview.completed_orders,
      cancelled_orders: overview.cancelled_orders,
      platform_revenue: overview.platform_revenue,
      currency: overview.currency,
      total_deliveries: overview.total_deliveries,
      pending_complaints: overview.pending_complaints,
    };

    // Pull in additional data relevant to the question
    if (/farmer|listing|produce|farm/.test(lq)) {
      const d = await getFarmerAnalytics(date_range);
      context.farmers = {
        total_farmers: d.total_farmers,
        new_farmers: d.new_farmers,
        active_farmers: d.active_farmers,
        verified_farmers: d.verified_farmers,
        farmers_with_sales: d.farmers_with_sales,
        total_sales_value: d.total_sales_value,
        top_regions: d.top_regions.slice(0, 5),
      };
    }

    if (/buyer|purchase|demand|order/.test(lq)) {
      const d = await getBuyerAnalytics(date_range);
      context.buyers = {
        total_buyers: d.total_buyers,
        new_buyers: d.new_buyers,
        active_buyers: d.active_buyers,
        buyers_with_orders: d.buyers_with_orders,
        repeat_buyers: d.repeat_buyers,
        total_purchase_value: d.total_purchase_value,
        average_order_value: d.average_order_value,
      };
    }

    if (/revenue|payment|financial|commission|refund/.test(lq)) {
      const d = await getFinancialAnalytics(date_range);
      context.financial = {
        successful_payments: d.successful_payments,
        payment_success_rate: d.payment_success_rate,
        gross_transaction_value: d.gross_transaction_value,
        total_refunds: d.total_refunds,
        net_transaction_value: d.net_transaction_value,
        platform_commission: d.platform_commission,
        currency: d.currency,
      };
    }

    if (/deliver|transport/.test(lq)) {
      const d = await getDeliveryAnalytics(date_range);
      context.deliveries = {
        total_deliveries: d.total_deliveries,
        completed_deliveries: d.completed_deliveries,
        delivery_success_rate: d.delivery_success_rate,
        average_delivery_time: d.average_delivery_time,
      };
    }

    if (/cooperativ|member/.test(lq)) {
      const d = await getCooperativeAnalytics(date_range);
      context.cooperatives = {
        total_cooperatives: d.total_cooperatives,
        approved_cooperatives: d.approved_cooperatives,
        total_members: d.total_members,
        active_members: d.active_members,
        total_transaction_value: d.total_transaction_value,
      };
    }

    if (/dispute|complaint|issue/.test(lq)) {
      const d = await getDisputeAnalytics(date_range);
      context.disputes = {
        total_disputes: d.total_disputes,
        open_disputes: d.open_disputes,
        resolved_disputes: d.resolved_disputes,
        resolution_rate: d.resolution_rate,
        average_resolution_time: d.average_resolution_time,
        top_categories: d.dispute_categories.slice(0, 3),
      };
    }

    if (/review|rating|star/.test(lq)) {
      const d = await getReviewAnalytics(date_range);
      context.reviews = {
        total_reviews: d.total_reviews,
        average_rating: d.average_rating,
        average_farmer_rating: d.average_farmer_rating,
        average_buyer_rating: d.average_buyer_rating,
        average_transporter_rating: d.average_transporter_rating,
      };
    }

    // Generate a structured natural-language answer from the context
    const answer = buildAnalyticsAnswer(question, context, date_range);

    res.json({
      success: true,
      data: {
        question,
        answer,
        data_snapshot: context,
        date_range_applied: date_range.preset ?? "custom",
        generated_at: new Date().toISOString(),
        disclaimer:
          "All figures are from real database records. No estimates or predictions are included.",
      },
    });
  } catch (error) {
    handleError(error, res, next);
  }
}

/**
 * Build a simple, deterministic natural-language answer from analytics context.
 * This does NOT call an external AI — it structures real data into readable sentences.
 * Connect to the AI module's assistant.service for LLM-enhanced answers.
 */
function buildAnalyticsAnswer(
  question: string,
  ctx: Record<string, unknown>,
  dateRange: { preset?: string },
): string {
  const period = dateRange.preset
    ? dateRange.preset.replace(/_/g, " ")
    : "the selected period";

  const ov = ctx.overview as Record<string, unknown> | undefined;
  const f = ctx.farmers as Record<string, unknown> | undefined;
  const b = ctx.buyers as Record<string, unknown> | undefined;
  const fin = ctx.financial as Record<string, unknown> | undefined;
  const d = ctx.deliveries as Record<string, unknown> | undefined;
  const co = ctx.cooperatives as Record<string, unknown> | undefined;
  const dis = ctx.disputes as Record<string, unknown> | undefined;
  const rev = ctx.reviews as Record<string, unknown> | undefined;

  const lines: string[] = [`Analytics summary for: **${period}**`];

  if (ov) {
    lines.push(
      `\nPlatform: ${ov.total_users?.toLocaleString()} total users (${ov.total_farmers} farmers, ${ov.total_buyers} buyers).`,
    );
    lines.push(
      `Orders: ${ov.total_orders?.toLocaleString()} total — ${ov.completed_orders} completed, ${ov.cancelled_orders} cancelled.`,
    );
    if (ov.platform_revenue) {
      lines.push(
        `Platform revenue: ${Number(ov.platform_revenue).toLocaleString("en-NG", { style: "currency", currency: String(ov.currency ?? "NGN") })}.`,
      );
    }
  }

  if (f) {
    lines.push(
      `\nFarmers: ${f.new_farmers} new, ${f.active_farmers} active. ${f.farmers_with_sales} had completed sales worth ${Number(f.total_sales_value ?? 0).toLocaleString()} NGN.`,
    );
  }

  if (b) {
    lines.push(
      `\nBuyers: ${b.new_buyers} new, ${b.active_buyers} active. ${b.repeat_buyers} made more than one purchase. Average order value: ${Number(b.average_order_value ?? 0).toLocaleString()} NGN.`,
    );
  }

  if (fin) {
    lines.push(
      `\nFinancial: ${fin.successful_payments} successful payments (${fin.payment_success_rate}% success rate). Platform commission: ${Number(fin.platform_commission ?? 0).toLocaleString()} NGN. Total refunds: ${Number(fin.total_refunds ?? 0).toLocaleString()} NGN.`,
    );
  }

  if (d) {
    lines.push(
      `\nDeliveries: ${d.completed_deliveries} of ${d.total_deliveries} completed (${Number(d.delivery_success_rate ?? 0).toFixed(1)}% success). Average delivery time: ${Number(d.average_delivery_time ?? 0).toFixed(1)} hours.`,
    );
  }

  if (co) {
    lines.push(
      `\nCooperatives: ${co.approved_cooperatives} approved with ${co.active_members} active members.`,
    );
  }

  if (dis) {
    lines.push(
      `\nDisputes: ${dis.open_disputes} open, ${dis.resolved_disputes} resolved (${Number(dis.resolution_rate ?? 0).toFixed(1)}% resolution rate). Average resolution time: ${Number(dis.average_resolution_time ?? 0).toFixed(1)} hours.`,
    );
  }

  if (rev) {
    lines.push(
      `\nReviews: ${rev.total_reviews} reviews, average rating ${Number(rev.average_rating ?? 0).toFixed(1)}/5.`,
    );
  }

  lines.push(
    "\n---\nAll figures are sourced from verified database records. Use the detailed analytics endpoints for breakdowns and trend data.",
  );

  return lines.join("\n");
}
