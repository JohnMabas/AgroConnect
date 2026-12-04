/**
 * Phase 13: Analytics Export Service
 * CSV export functionality (no external dependencies)
 */

import type {
  BuyerAnalyticsData,
  CooperativeAnalyticsData,
  DateRangeFilter,
  DeliveryAnalyticsData,
  DisputeAnalyticsData,
  FarmerAnalyticsData,
  FinancialAnalyticsData,
  GeographicAnalyticsData,
  MarketplaceAnalyticsData,
  PlatformOverviewData,
  ReportType,
  ReviewAnalyticsData,
  TransactionAnalyticsData,
} from "./analytics.types.js";
import {
  getBuyerAnalytics,
  getCooperativeAnalytics,
  getDeliveryAnalytics,
  getDisputeAnalytics,
  getFarmerAnalytics,
  getFinancialAnalytics,
  getGeographicAnalytics,
  getMarketplaceAnalytics,
  getPlatformOverview,
  getReviewAnalytics,
  getTransactionAnalytics,
} from "./analytics.service.js";
import { parseDateRangeFilter } from "./analytics.date-utils.js";

// ─── CSV Utilities ───────────────────────────────────────────────────────────

function escapeCSV(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes('"') || str.includes(",") || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function arrayToCSV(headers: string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.map(escapeCSV).join(",");
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCSV(row[h])).join(",")
  );
  return [headerLine, ...dataLines].join("\n");
}

// ─── Platform Performance Report ─────────────────────────────────────────────

function exportPlatformPerformanceCSV(data: PlatformOverviewData, range: string): string {
  const headers = ["Metric", "Value", "Currency"];
  const rows = [
    { Metric: "Report Type", Value: "Platform Performance", Currency: "" },
    { Metric: "Date Range", Value: range, Currency: "" },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Total Users", Value: data.total_users, Currency: "" },
    { Metric: "Total Farmers", Value: data.total_farmers, Currency: "" },
    { Metric: "Total Buyers", Value: data.total_buyers, Currency: "" },
    { Metric: "Total Cooperatives", Value: data.total_cooperatives, Currency: "" },
    { Metric: "Total Transporters", Value: data.total_transporters, Currency: "" },
    { Metric: "Verified Farmers", Value: data.verified_farmers, Currency: "" },
    { Metric: "Active Users", Value: data.active_users, Currency: "" },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Total Listings", Value: data.total_listings, Currency: "" },
    { Metric: "Active Listings", Value: data.active_listings, Currency: "" },
    { Metric: "Active Buyer Requests", Value: data.active_buyer_requests, Currency: "" },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Total Orders", Value: data.total_orders, Currency: "" },
    { Metric: "Completed Orders", Value: data.completed_orders, Currency: "" },
    { Metric: "Cancelled Orders", Value: data.cancelled_orders, Currency: "" },
    { Metric: "Pending Orders", Value: data.pending_orders, Currency: "" },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Total Transaction Value", Value: data.total_transaction_value, Currency: data.currency },
    { Metric: "Platform Revenue", Value: data.platform_revenue, Currency: data.currency },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Total Deliveries", Value: data.total_deliveries, Currency: "" },
    { Metric: "Completed Deliveries", Value: data.completed_deliveries, Currency: "" },
    { Metric: "Active Deliveries", Value: data.active_deliveries, Currency: "" },
    { Metric: "", Value: "", Currency: "" },
    { Metric: "Pending Complaints", Value: data.pending_complaints, Currency: "" },
    { Metric: "Pending Review Moderation", Value: data.pending_reviews_moderation, Currency: "" },
  ];

  return arrayToCSV(headers, rows);
}

// ─── Farmer Growth Report ────────────────────────────────────────────────────

function exportFarmerGrowthCSV(data: FarmerAnalyticsData, range: string): string {
  let csv = `Farmer Growth Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Farmers", Value: data.total_farmers },
      { Metric: "New Farmers", Value: data.new_farmers },
      { Metric: "Active Farmers", Value: data.active_farmers },
      { Metric: "Verified Farmers", Value: data.verified_farmers },
      { Metric: "Farmers with Listings", Value: data.farmers_with_listings },
      { Metric: "Farmers with Sales", Value: data.farmers_with_sales },
      { Metric: "Average Listings per Farmer", Value: data.average_listings_per_farmer },
      { Metric: "Average Sales per Farmer", Value: data.average_sales_per_farmer },
      { Metric: "Total Produce Sold", Value: data.total_produce_sold },
      { Metric: "Total Sales Value", Value: data.total_sales_value },
    ]
  );

  csv += "\n\nTop Regions\n";
  csv += arrayToCSV(
    ["Region", "Farmer Count"],
    data.top_regions.map((r) => ({ Region: r.region, "Farmer Count": r.count }))
  );

  csv += "\n\nRegistration Trend\n";
  csv += arrayToCSV(
    ["Date", "New Farmers"],
    data.registration_trend.map((t) => ({ Date: t.date, "New Farmers": t.value }))
  );

  return csv;
}

// ─── Buyer Growth Report ─────────────────────────────────────────────────────

function exportBuyerGrowthCSV(data: BuyerAnalyticsData, range: string): string {
  let csv = `Buyer Growth Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Buyers", Value: data.total_buyers },
      { Metric: "New Buyers", Value: data.new_buyers },
      { Metric: "Active Buyers", Value: data.active_buyers },
      { Metric: "Buyers with Orders", Value: data.buyers_with_orders },
      { Metric: "Repeat Buyers", Value: data.repeat_buyers },
      { Metric: "Total Purchases", Value: data.total_purchases },
      { Metric: "Average Order Value", Value: data.average_order_value },
      { Metric: "Total Purchase Value", Value: data.total_purchase_value },
    ]
  );

  csv += "\n\nTop Regions\n";
  csv += arrayToCSV(
    ["Region", "Buyer Count"],
    data.top_regions.map((r) => ({ Region: r.region, "Buyer Count": r.count }))
  );

  csv += "\n\nRegistration Trend\n";
  csv += arrayToCSV(
    ["Date", "New Buyers"],
    data.registration_trend.map((t) => ({ Date: t.date, "New Buyers": t.value }))
  );

  return csv;
}

// ─── Marketplace Performance Report ──────────────────────────────────────────

function exportMarketplacePerformanceCSV(data: MarketplaceAnalyticsData, range: string): string {
  let csv = `Marketplace Performance Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Listings", Value: data.total_listings },
      { Metric: "Active Listings", Value: data.active_listings },
      { Metric: "Sold Listings", Value: data.sold_listings },
      { Metric: "Expired Listings", Value: data.expired_listings },
      { Metric: "Conversion Rate (%)", Value: data.listing_conversion_rate },
      { Metric: "Average Time to Sale (days)", Value: data.average_time_to_sale },
    ]
  );

  csv += "\n\nTop Categories\n";
  csv += arrayToCSV(
    ["Category", "Listing Count", "Order Count"],
    data.top_categories.map((c) => ({
      Category: c.category_name,
      "Listing Count": c.listing_count,
      "Order Count": c.order_count,
    }))
  );

  csv += "\n\nTop Produce Types\n";
  csv += arrayToCSV(
    ["Produce Type", "Listing Count", "Order Count", "Total Value"],
    data.top_produce_types.map((p) => ({
      "Produce Type": p.produce_type_name,
      "Listing Count": p.listing_count,
      "Order Count": p.order_count,
      "Total Value": p.total_value,
    }))
  );

  return csv;
}

// ─── Transaction Report ──────────────────────────────────────────────────────

function exportTransactionReportCSV(data: TransactionAnalyticsData, range: string): string {
  let csv = `Transaction Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Orders", Value: data.total_orders },
      { Metric: "Completed Orders", Value: data.completed_orders },
      { Metric: "Pending Orders", Value: data.pending_orders },
      { Metric: "Cancelled Orders", Value: data.cancelled_orders },
      { Metric: "Failed Orders", Value: data.failed_orders },
      { Metric: "Total Order Value", Value: data.total_order_value },
      { Metric: "Average Order Value", Value: data.average_order_value },
      { Metric: "Median Order Value", Value: data.median_order_value },
      { Metric: "Average Completion Time (hours)", Value: data.average_completion_time },
      { Metric: "Order Success Rate (%)", Value: data.order_success_rate },
      { Metric: "Repeat Transaction Rate (%)", Value: data.repeat_transaction_rate },
    ]
  );

  csv += "\n\nOrder Status Distribution\n";
  csv += arrayToCSV(
    ["Status", "Count", "Percentage"],
    data.status_distribution.map((s) => ({
      Status: s.status,
      Count: s.count,
      Percentage: s.percentage,
    }))
  );

  return csv;
}

// ─── Financial Report ────────────────────────────────────────────────────────

function exportFinancialReportCSV(data: FinancialAnalyticsData, range: string): string {
  let csv = `Financial Report\nDate Range,${range}\nCurrency,${data.currency}\n\n`;

  csv += "Payment Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Successful Payments", Value: data.successful_payments },
      { Metric: "Failed Payments", Value: data.failed_payments },
      { Metric: "Pending Payments", Value: data.pending_payments },
      { Metric: "Payment Success Rate (%)", Value: data.payment_success_rate },
    ]
  );

  csv += "\n\nFinancial Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Gross Transaction Value", Value: data.gross_transaction_value },
      { Metric: "Total Refunds", Value: data.total_refunds },
      { Metric: "Net Transaction Value", Value: data.net_transaction_value },
      { Metric: "Platform Commission", Value: data.platform_commission },
      { Metric: "Cooperative Fees", Value: data.cooperative_fees },
      { Metric: "Agent Fees", Value: data.agent_fees },
      { Metric: "Total Platform Revenue", Value: data.total_platform_revenue },
    ]
  );

  return csv;
}

// ─── Delivery Performance Report ─────────────────────────────────────────────

function exportDeliveryPerformanceCSV(data: DeliveryAnalyticsData, range: string): string {
  let csv = `Delivery Performance Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Deliveries", Value: data.total_deliveries },
      { Metric: "Completed Deliveries", Value: data.completed_deliveries },
      { Metric: "Pending Deliveries", Value: data.pending_deliveries },
      { Metric: "Failed Deliveries", Value: data.failed_deliveries },
      { Metric: "Cancelled Deliveries", Value: data.cancelled_deliveries },
      { Metric: "Delivery Success Rate (%)", Value: data.delivery_success_rate },
      { Metric: "Average Delivery Time (hours)", Value: data.average_delivery_time },
      { Metric: "Total Transporters", Value: data.total_transporters },
      { Metric: "Active Transporters", Value: data.active_transporters },
    ]
  );

  csv += "\n\nTop Transporters\n";
  csv += arrayToCSV(
    ["Business Name", "Completed Deliveries", "Success Rate (%)"],
    data.top_transporters.map((t) => ({
      "Business Name": t.business_name,
      "Completed Deliveries": t.completed_deliveries,
      "Success Rate (%)": t.success_rate,
    }))
  );

  return csv;
}

// ─── Cooperative Performance Report ──────────────────────────────────────────

function exportCooperativePerformanceCSV(data: CooperativeAnalyticsData, range: string): string {
  let csv = `Cooperative Performance Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Cooperatives", Value: data.total_cooperatives },
      { Metric: "Approved Cooperatives", Value: data.approved_cooperatives },
      { Metric: "Pending Cooperatives", Value: data.pending_cooperatives },
      { Metric: "Active Cooperatives", Value: data.active_cooperatives },
      { Metric: "Total Members", Value: data.total_members },
      { Metric: "Active Members", Value: data.active_members },
      { Metric: "Average Members per Cooperative", Value: data.average_members_per_cooperative },
      { Metric: "Member Listings", Value: data.member_listings },
      { Metric: "Member Orders", Value: data.member_orders },
      { Metric: "Total Transaction Value", Value: data.total_transaction_value },
    ]
  );

  csv += "\n\nTop Cooperatives\n";
  csv += arrayToCSV(
    ["Cooperative Name", "Members", "Listings", "Orders", "Total Value"],
    data.top_cooperatives.map((c) => ({
      "Cooperative Name": c.cooperative_name,
      Members: c.member_count,
      Listings: c.listing_count,
      Orders: c.order_count,
      "Total Value": c.total_value,
    }))
  );

  return csv;
}

// ─── Review Report ───────────────────────────────────────────────────────────

function exportReviewReportCSV(data: ReviewAnalyticsData, range: string): string {
  let csv = `Review Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Reviews", Value: data.total_reviews },
      { Metric: "Average Rating", Value: data.average_rating },
      { Metric: "Average Farmer Rating", Value: data.average_farmer_rating },
      { Metric: "Average Buyer Rating", Value: data.average_buyer_rating },
      { Metric: "Average Transporter Rating", Value: data.average_transporter_rating },
      { Metric: "Reported Reviews", Value: data.reported_reviews },
      { Metric: "Moderated Reviews", Value: data.moderated_reviews },
    ]
  );

  csv += "\n\nRating Distribution\n";
  csv += arrayToCSV(
    ["Rating", "Count", "Percentage"],
    data.rating_distribution.map((r) => ({
      Rating: r.rating,
      Count: r.count,
      Percentage: r.percentage,
    }))
  );

  return csv;
}

// ─── Dispute Report ──────────────────────────────────────────────────────────

function exportDisputeReportCSV(data: DisputeAnalyticsData, range: string): string {
  let csv = `Dispute Report\nDate Range,${range}\n\n`;

  csv += "Summary Metrics\n";
  csv += arrayToCSV(
    ["Metric", "Value"],
    [
      { Metric: "Total Disputes", Value: data.total_disputes },
      { Metric: "Open Disputes", Value: data.open_disputes },
      { Metric: "Resolved Disputes", Value: data.resolved_disputes },
      { Metric: "Rejected Disputes", Value: data.rejected_disputes },
      { Metric: "Average Resolution Time (hours)", Value: data.average_resolution_time },
      { Metric: "Resolution Rate (%)", Value: data.resolution_rate },
    ]
  );

  csv += "\n\nDispute Categories\n";
  csv += arrayToCSV(
    ["Category", "Count", "Percentage"],
    data.dispute_categories.map((c) => ({
      Category: c.category,
      Count: c.count,
      Percentage: c.percentage,
    }))
  );

  return csv;
}

// ─── Geographic Report ───────────────────────────────────────────────────────

function exportGeographicReportCSV(data: GeographicAnalyticsData, range: string): string {
  let csv = `Geographic Distribution Report\nDate Range,${range}\n\n`;

  csv += `Total Regions,${data.total_regions}\nTop Region,${data.top_region ?? "N/A"}\n\n`;

  csv += "Regional Distribution\n";
  csv += arrayToCSV(
    ["Region", "Farmers", "Buyers", "Cooperatives", "Transporters", "Listings", "Orders", "Total Value"],
    data.distribution.map((d) => ({
      Region: d.region,
      Farmers: d.farmers,
      Buyers: d.buyers,
      Cooperatives: d.cooperatives,
      Transporters: d.transporters,
      Listings: d.listings,
      Orders: d.orders,
      "Total Value": d.total_value,
    }))
  );

  return csv;
}

// ─── Main Export Function ────────────────────────────────────────────────────

export async function generateCSVReport(
  reportType: ReportType,
  dateRange: DateRangeFilter,
): Promise<{ csv: string; filename: string }> {
  const range = parseDateRangeFilter(dateRange);
  const rangeStr = dateRange.preset ?? `${range.start.toISOString().split("T")[0]} to ${range.end.toISOString().split("T")[0]}`;

  let csv: string;
  let filename: string;

  switch (reportType) {
    case "platform_performance": {
      const data = await getPlatformOverview(dateRange);
      csv = exportPlatformPerformanceCSV(data, rangeStr);
      filename = `platform-performance-${Date.now()}.csv`;
      break;
    }

    case "farmer_growth": {
      const data = await getFarmerAnalytics(dateRange);
      csv = exportFarmerGrowthCSV(data, rangeStr);
      filename = `farmer-growth-${Date.now()}.csv`;
      break;
    }

    case "buyer_growth": {
      const data = await getBuyerAnalytics(dateRange);
      csv = exportBuyerGrowthCSV(data, rangeStr);
      filename = `buyer-growth-${Date.now()}.csv`;
      break;
    }

    case "marketplace_performance": {
      const data = await getMarketplaceAnalytics(dateRange);
      csv = exportMarketplacePerformanceCSV(data, rangeStr);
      filename = `marketplace-performance-${Date.now()}.csv`;
      break;
    }

    case "transaction_report": {
      const data = await getTransactionAnalytics(dateRange);
      csv = exportTransactionReportCSV(data, rangeStr);
      filename = `transaction-report-${Date.now()}.csv`;
      break;
    }

    case "financial_report": {
      const data = await getFinancialAnalytics(dateRange);
      csv = exportFinancialReportCSV(data, rangeStr);
      filename = `financial-report-${Date.now()}.csv`;
      break;
    }

    case "delivery_performance": {
      const data = await getDeliveryAnalytics(dateRange);
      csv = exportDeliveryPerformanceCSV(data, rangeStr);
      filename = `delivery-performance-${Date.now()}.csv`;
      break;
    }

    case "cooperative_performance": {
      const data = await getCooperativeAnalytics(dateRange);
      csv = exportCooperativePerformanceCSV(data, rangeStr);
      filename = `cooperative-performance-${Date.now()}.csv`;
      break;
    }

    case "review_report": {
      const data = await getReviewAnalytics(dateRange);
      csv = exportReviewReportCSV(data, rangeStr);
      filename = `review-report-${Date.now()}.csv`;
      break;
    }

    case "dispute_report": {
      const data = await getDisputeAnalytics(dateRange);
      csv = exportDisputeReportCSV(data, rangeStr);
      filename = `dispute-report-${Date.now()}.csv`;
      break;
    }

    case "produce_demand": {
      // Use marketplace analytics as proxy for demand
      const data = await getMarketplaceAnalytics(dateRange);
      csv = exportMarketplacePerformanceCSV(data, rangeStr);
      filename = `produce-demand-${Date.now()}.csv`;
      break;
    }

    default:
      throw new Error(`Unsupported report type: ${reportType}`);
  }

  return { csv, filename };
}

export async function generateGeographicCSV(dateRange: DateRangeFilter): Promise<{ csv: string; filename: string }> {
  const data = await getGeographicAnalytics(dateRange);
  const range = parseDateRangeFilter(dateRange);
  const rangeStr = dateRange.preset ?? `${range.start.toISOString().split("T")[0]} to ${range.end.toISOString().split("T")[0]}`;
  
  const csv = exportGeographicReportCSV(data, rangeStr);
  const filename = `geographic-distribution-${Date.now()}.csv`;
  
  return { csv, filename };
}
