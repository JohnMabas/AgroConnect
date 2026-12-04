/**
 * Phase 13: Analytics Types
 * Comprehensive analytics and business intelligence types
 */

// ─── Date Range Types ────────────────────────────────────────────────────────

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
  start_date?: string; // ISO 8601
  end_date?: string; // ISO 8601
}

export interface DateRange {
  start: Date;
  end: Date;
  preset?: DateRangePreset;
}

// ─── Trend Types ─────────────────────────────────────────────────────────────

export interface TrendDataPoint {
  date: string; // YYYY-MM-DD
  value: number;
}

export interface TrendComparison {
  current_period: number;
  previous_period: number;
  change_absolute: number;
  change_percentage: number;
  trend: "up" | "down" | "stable";
}

// ─── Platform Overview ───────────────────────────────────────────────────────

export interface PlatformOverviewData {
  // User metrics
  total_users: number;
  total_farmers: number;
  total_buyers: number;
  total_cooperatives: number;
  total_transporters: number;
  verified_farmers: number;
  active_users: number;

  // Marketplace metrics
  total_listings: number;
  active_listings: number;
  total_buyer_requests: number;
  active_buyer_requests: number;

  // Transaction metrics
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  pending_orders: number;

  // Financial metrics
  total_transaction_value: number;
  platform_revenue: number;
  currency: string;

  // Delivery metrics
  total_deliveries: number;
  completed_deliveries: number;
  active_deliveries: number;

  // Trust & Safety
  pending_complaints: number;
  pending_reviews_moderation: number;

  // Trend comparisons (optional)
  user_growth?: TrendComparison;
  order_growth?: TrendComparison;
  revenue_growth?: TrendComparison;
}

// ─── Farmer Analytics ────────────────────────────────────────────────────────

export interface FarmerAnalyticsData {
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

// ─── Buyer Analytics ─────────────────────────────────────────────────────────

export interface BuyerAnalyticsData {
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

// ─── Marketplace Analytics ───────────────────────────────────────────────────

export interface MarketplaceAnalyticsData {
  // Listing metrics
  total_listings: number;
  active_listings: number;
  sold_listings: number;
  expired_listings: number;

  // Category metrics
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

  // Conversion metrics
  listing_conversion_rate: number;
  average_time_to_sale: number; // in days

  listing_creation_trend: TrendDataPoint[];
}

// ─── Transaction Analytics ───────────────────────────────────────────────────

export interface TransactionAnalyticsData {
  // Order metrics
  total_orders: number;
  completed_orders: number;
  pending_orders: number;
  cancelled_orders: number;
  failed_orders: number;

  // Order status distribution
  status_distribution: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;

  // Value metrics
  total_order_value: number;
  average_order_value: number;
  median_order_value: number;

  // Performance metrics
  average_completion_time: number; // in hours
  order_success_rate: number;
  repeat_transaction_rate: number;

  order_trend: TrendDataPoint[];
  value_trend: TrendDataPoint[];
}

// ─── Financial Analytics ─────────────────────────────────────────────────────

export interface FinancialAnalyticsData {
  // Payment metrics
  successful_payments: number;
  failed_payments: number;
  pending_payments: number;
  payment_success_rate: number;

  // Value metrics
  gross_transaction_value: number;
  total_refunds: number;
  net_transaction_value: number;

  // Platform revenue
  platform_commission: number;
  cooperative_fees: number;
  agent_fees: number;
  total_platform_revenue: number;

  // Currency
  currency: string;

  // Trends
  revenue_trend: TrendDataPoint[];
  payment_success_trend: TrendDataPoint[];
}

// ─── Delivery Analytics ──────────────────────────────────────────────────────

export interface DeliveryAnalyticsData {
  // Delivery metrics
  total_deliveries: number;
  completed_deliveries: number;
  pending_deliveries: number;
  failed_deliveries: number;
  cancelled_deliveries: number;

  // Status distribution
  status_distribution: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;

  // Performance metrics
  delivery_success_rate: number;
  average_delivery_time: number; // in hours
  on_time_delivery_rate: number;

  // Transporter metrics
  total_transporters: number;
  active_transporters: number;
  top_transporters: Array<{
    transporter_id: string;
    business_name: string;
    completed_deliveries: number;
    success_rate: number;
  }>;

  delivery_trend: TrendDataPoint[];
}

// ─── Cooperative Analytics ───────────────────────────────────────────────────

export interface CooperativeAnalyticsData {
  // Cooperative metrics
  total_cooperatives: number;
  approved_cooperatives: number;
  pending_cooperatives: number;
  active_cooperatives: number;

  // Membership metrics
  total_members: number;
  active_members: number;
  average_members_per_cooperative: number;

  // Activity metrics
  member_listings: number;
  member_orders: number;
  total_transaction_value: number;

  // Top cooperatives
  top_cooperatives: Array<{
    cooperative_id: string;
    cooperative_name: string;
    member_count: number;
    listing_count: number;
    order_count: number;
    total_value: number;
  }>;

  cooperative_registration_trend: TrendDataPoint[];
}

// ─── Review & Dispute Analytics ──────────────────────────────────────────────

export interface ReviewAnalyticsData {
  total_reviews: number;
  average_rating: number;
  average_farmer_rating: number;
  average_buyer_rating: number;
  average_transporter_rating: number;

  rating_distribution: Array<{
    rating: number;
    count: number;
    percentage: number;
  }>;

  reported_reviews: number;
  moderated_reviews: number;

  review_trend: TrendDataPoint[];
}

export interface DisputeAnalyticsData {
  total_disputes: number;
  open_disputes: number;
  resolved_disputes: number;
  rejected_disputes: number;

  dispute_categories: Array<{
    category: string;
    count: number;
    percentage: number;
  }>;

  average_resolution_time: number; // in hours
  resolution_rate: number;

  dispute_trend: TrendDataPoint[];
}

// ─── Geographic Analytics ────────────────────────────────────────────────────

export interface GeographicDistribution {
  region: string;
  farmers: number;
  buyers: number;
  cooperatives: number;
  transporters: number;
  listings: number;
  orders: number;
  total_value: number;
}

export interface GeographicAnalyticsData {
  distribution: GeographicDistribution[];
  total_regions: number;
  top_region: string | null;
}

// ─── Role-Based Analytics ────────────────────────────────────────────────────

export interface FarmerDashboardAnalytics {
  total_listings: number;
  active_listings: number;
  total_orders: number;
  completed_orders: number;
  pending_orders: number;

  total_quantity_sold: number;
  total_sales_value: number;
  average_order_value: number;

  recent_orders_trend: TrendDataPoint[];
  top_produce_types: Array<{
    produce_type_name: string;
    quantity_sold: number;
    value: number;
  }>;

  average_rating: number | null;
  total_reviews: number;
}

export interface BuyerDashboardAnalytics {
  total_orders: number;
  completed_orders: number;
  pending_orders: number;

  total_purchase_value: number;
  average_order_value: number;

  recent_orders_trend: TrendDataPoint[];
  top_produce_types: Array<{
    produce_type_name: string;
    quantity_purchased: number;
    value: number;
  }>;

  average_rating: number | null;
  total_reviews: number;
}

export interface CooperativeDashboardAnalytics {
  total_members: number;
  active_members: number;
  pending_applications: number;

  total_listings: number;
  active_listings: number;

  total_orders: number;
  completed_orders: number;

  total_transaction_value: number;
  average_order_value: number;

  member_activity_trend: TrendDataPoint[];
  top_members: Array<{
    farmer_user_id: string;
    farmer_name: string;
    listings: number;
    sales: number;
    total_value: number;
  }>;
}

export interface TransporterDashboardAnalytics {
  assigned_deliveries: number;
  completed_deliveries: number;
  pending_deliveries: number;
  failed_deliveries: number;

  delivery_success_rate: number;
  average_delivery_time: number; // in hours

  recent_deliveries_trend: TrendDataPoint[];

  average_rating: number | null;
  total_reviews: number;
}

// ─── Export Types ────────────────────────────────────────────────────────────

export type ReportType =
  | "platform_performance"
  | "farmer_growth"
  | "buyer_growth"
  | "marketplace_performance"
  | "produce_demand"
  | "transaction_report"
  | "financial_report"
  | "delivery_performance"
  | "cooperative_performance"
  | "review_report"
  | "dispute_report";

export type ExportFormat = "pdf" | "csv" | "xlsx";

export interface ExportRequest {
  report_type: ReportType;
  format: ExportFormat;
  date_range: DateRangeFilter;
  include_charts?: boolean;
}

export interface ExportResponse {
  download_url: string;
  file_name: string;
  format: ExportFormat;
  generated_at: string;
  expires_at: string;
}
