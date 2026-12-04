/**
 * Phase 13: Analytics API Client
 * Type-safe analytics API helpers
 */

import { buildApiUrl } from "./api";

// ─── Types ───────────────────────────────────────────────────────────────────

export type DateRangePreset =
  | "today"
  | "last_7_days"
  | "last_30_days"
  | "last_90_days"
  | "this_year"
  | "last_year"
  | "all_time";

export interface DateRangeFilter {
  preset?: DateRangePreset;
  start_date?: string;
  end_date?: string;
}

export interface TrendDataPoint {
  date: string;
  value: number;
}

export interface PlatformOverview {
  total_users: number;
  total_farmers: number;
  total_buyers: number;
  total_cooperatives: number;
  total_transporters: number;
  verified_farmers: number;
  active_users: number;
  total_listings: number;
  active_listings: number;
  total_buyer_requests: number;
  active_buyer_requests: number;
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  pending_orders: number;
  total_transaction_value: number;
  platform_revenue: number;
  currency: string;
  total_deliveries: number;
  completed_deliveries: number;
  active_deliveries: number;
  pending_complaints: number;
  pending_reviews_moderation: number;
}

export interface FarmerAnalytics {
  total_farmers: number;
  new_farmers: number;
  active_farmers: number;
  verified_farmers: number;
  farmers_with_listings: number;
  farmers_with_sales: number;
  average_listings_per_farmer: number;
  average_sales_per_farmer: number;
  total_produce_sold: number;
  total_sales_value: number;
  registration_trend: TrendDataPoint[];
  top_regions: Array<{ region: string; count: number }>;
}

export interface BuyerAnalytics {
  total_buyers: number;
  new_buyers: number;
  active_buyers: number;
  buyers_with_orders: number;
  repeat_buyers: number;
  total_purchases: number;
  average_order_value: number;
  total_purchase_value: number;
  registration_trend: TrendDataPoint[];
  top_regions: Array<{ region: string; count: number }>;
}

export interface MarketplaceAnalytics {
  total_listings: number;
  active_listings: number;
  sold_listings: number;
  expired_listings: number;
  top_categories: Array<{
    category_name: string;
    listing_count: number;
    order_count: number;
  }>;
  top_produce_types: Array<{
    produce_type_name: string;
    listing_count: number;
    order_count: number;
    total_value: number;
  }>;
  listing_conversion_rate: number;
  average_time_to_sale: number;
  listing_creation_trend: TrendDataPoint[];
}

export interface TransactionAnalytics {
  total_orders: number;
  completed_orders: number;
  pending_orders: number;
  cancelled_orders: number;
  failed_orders: number;
  status_distribution: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;
  total_order_value: number;
  average_order_value: number;
  median_order_value: number;
  average_completion_time: number;
  order_success_rate: number;
  repeat_transaction_rate: number;
  order_trend: TrendDataPoint[];
  value_trend: TrendDataPoint[];
}

export interface FinancialAnalytics {
  successful_payments: number;
  failed_payments: number;
  pending_payments: number;
  payment_success_rate: number;
  gross_transaction_value: number;
  total_refunds: number;
  net_transaction_value: number;
  platform_commission: number;
  cooperative_fees: number;
  agent_fees: number;
  total_platform_revenue: number;
  currency: string;
  revenue_trend: TrendDataPoint[];
  payment_success_trend: TrendDataPoint[];
}

// ─── API Client ──────────────────────────────────────────────────────────────

class AnalyticsApiClient {
  private async fetch<T>(
    endpoint: string,
    token: string,
    params?: Omit<DateRangeFilter, "preset"> & { preset?: DateRangePreset }
  ): Promise<T> {
    const url = new URL(buildApiUrl(endpoint));
    if (params?.preset) {
      url.searchParams.set("preset", params.preset);
    }
    if (params?.start_date) {
      url.searchParams.set("start_date", params.start_date);
    }
    if (params?.end_date) {
      url.searchParams.set("end_date", params.end_date);
    }

    const response = await fetch(url.toString(), {
      credentials: "include",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
      throw new Error(body?.error?.message ?? `HTTP ${response.status}`);
    }

    const result = await response.json() as { success: boolean; data: T; error?: { message: string } };
    if (!result.success) {
      throw new Error(result.error?.message ?? "Request failed");
    }

    return result.data;
  }

  async getPlatformOverview(token: string, params?: DateRangeFilter): Promise<PlatformOverview> {
    return this.fetch("/admin/analytics/overview", token, params);
  }

  async getFarmerAnalytics(token: string, params?: DateRangeFilter): Promise<FarmerAnalytics> {
    return this.fetch("/admin/analytics/farmers", token, params);
  }

  async getBuyerAnalytics(token: string, params?: DateRangeFilter): Promise<BuyerAnalytics> {
    return this.fetch("/admin/analytics/buyers", token, params);
  }

  async getMarketplaceAnalytics(token: string, params?: DateRangeFilter): Promise<MarketplaceAnalytics> {
    return this.fetch("/admin/analytics/marketplace", token, params);
  }

  async getTransactionAnalytics(token: string, params?: DateRangeFilter): Promise<TransactionAnalytics> {
    return this.fetch("/admin/analytics/transactions", token, params);
  }

  async getFinancialAnalytics(token: string, params?: DateRangeFilter): Promise<FinancialAnalytics> {
    return this.fetch("/admin/analytics/financial", token, params);
  }

  async exportCSV(
    token: string,
    reportType: string,
    dateRange?: DateRangeFilter
  ): Promise<Blob> {
    const response = await fetch(buildApiUrl("/admin/analytics/export/csv"), {
      method: "POST",
      credentials: "include",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        report_type: reportType,
        format: "csv",
        date_range: dateRange,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return response.blob();
  }
}

export const analyticsApi = new AnalyticsApiClient();

// ─── Utility Functions ───────────────────────────────────────────────────────

export function formatCurrency(value: number, currency: string = "NGN"): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: currency,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-NG").format(value);
}

export function formatPercentage(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function downloadCSV(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
