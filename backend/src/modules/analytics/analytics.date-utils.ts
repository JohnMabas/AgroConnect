/**
 * Phase 13: Analytics Date Utilities
 * Date range calculation and filtering utilities
 */

import type { DateRange, DateRangeFilter, DateRangePreset } from "./analytics.types.js";

/**
 * Calculate date range from preset
 */
export function calculateDateRange(preset: DateRangePreset): DateRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today);
  const end = new Date(today);
  end.setHours(23, 59, 59, 999);

  switch (preset) {
    case "today":
      return { start, end, preset };

    case "last_7_days":
      start.setDate(start.getDate() - 6);
      return { start, end, preset };

    case "last_30_days":
      start.setDate(start.getDate() - 29);
      return { start, end, preset };

    case "last_90_days":
      start.setDate(start.getDate() - 89);
      return { start, end, preset };

    case "this_year":
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      return { start, end, preset };

    case "last_year": {
      const lastYearStart = new Date(start);
      lastYearStart.setFullYear(lastYearStart.getFullYear() - 1);
      lastYearStart.setMonth(0, 1);
      lastYearStart.setHours(0, 0, 0, 0);

      const lastYearEnd = new Date(lastYearStart);
      lastYearEnd.setMonth(11, 31);
      lastYearEnd.setHours(23, 59, 59, 999);

      return { start: lastYearStart, end: lastYearEnd, preset };
    }

    case "all_time":
      // Start from AgroConnect launch (adjust as needed)
      return {
        start: new Date(2024, 0, 1),
        end,
        preset,
      };

    default:
      return { start, end };
  }
}

/**
 * Parse and validate date range filter
 */
export function parseDateRangeFilter(filter: DateRangeFilter): DateRange {
  if (filter.preset) {
    return calculateDateRange(filter.preset);
  }

  if (filter.start_date && filter.end_date) {
    const start = new Date(filter.start_date);
    const end = new Date(filter.end_date);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new Error("Invalid date format. Use ISO 8601 format (YYYY-MM-DD).");
    }

    if (start > end) {
      throw new Error("Start date must be before or equal to end date.");
    }

    // Set time boundaries
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  // Default to last 30 days
  return calculateDateRange("last_30_days");
}

/**
 * Calculate previous period for comparison
 */
export function getPreviousPeriod(range: DateRange): DateRange {
  const duration = range.end.getTime() - range.start.getTime();

  const previousEnd = new Date(range.start.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - duration);

  return { start: previousStart, end: previousEnd };
}

/**
 * Generate date labels for trends (YYYY-MM-DD)
 */
export function generateDateLabels(
  start: Date,
  end: Date,
  granularity: "day" | "week" | "month" = "day",
): string[] {
  const labels: string[] = [];
  const current = new Date(start);

  while (current <= end) {
    labels.push(formatDateLabel(current));

    switch (granularity) {
      case "day":
        current.setDate(current.getDate() + 1);
        break;
      case "week":
        current.setDate(current.getDate() + 7);
        break;
      case "month":
        current.setMonth(current.getMonth() + 1);
        break;
    }
  }

  return labels;
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDateLabel(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Determine appropriate granularity based on date range
 */
export function determineGranularity(
  range: DateRange,
): "day" | "week" | "month" {
  const days = Math.ceil(
    (range.end.getTime() - range.start.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (days <= 31) return "day";
  if (days <= 90) return "week";
  return "month";
}

/**
 * SQL date truncation based on granularity
 */
export function getSQLDateTrunc(granularity: "day" | "week" | "month"): string {
  switch (granularity) {
    case "day":
      return "DATE(created_at)";
    case "week":
      return "DATE_TRUNC('week', created_at)::date";
    case "month":
      return "DATE_TRUNC('month', created_at)::date";
  }
}

/**
 * Calculate trend comparison
 */
export function calculateTrendComparison(
  current: number,
  previous: number,
): {
  change_absolute: number;
  change_percentage: number;
  trend: "up" | "down" | "stable";
} {
  const change_absolute = current - previous;
  const change_percentage =
    previous === 0 ? (current > 0 ? 100 : 0) : (change_absolute / previous) * 100;

  let trend: "up" | "down" | "stable" = "stable";
  if (Math.abs(change_percentage) >= 1) {
    trend = change_absolute > 0 ? "up" : "down";
  }

  return {
    change_absolute,
    change_percentage: Math.round(change_percentage * 100) / 100,
    trend,
  };
}

/**
 * Validate date range is not too large (performance protection)
 */
export function validateDateRange(range: DateRange): void {
  const days = Math.ceil(
    (range.end.getTime() - range.start.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (days > 365 * 2) {
    throw new Error("Date range cannot exceed 2 years for performance reasons.");
  }

  const futureLimit = new Date();
  futureLimit.setDate(futureLimit.getDate() + 1);

  if (range.end > futureLimit) {
    throw new Error("End date cannot be in the future.");
  }
}
