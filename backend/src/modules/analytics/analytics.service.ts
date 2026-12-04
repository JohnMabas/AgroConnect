/**
 * Phase 13: Analytics Service
 * All analytics aggregate queries from real database records
 */

import { fn, col, literal, Op, QueryTypes, where as whereClause, type FindOptions } from "sequelize";
import { sequelize } from "../../database/sequelize.js";
import {
  BuyerRequest,
  CooperativeMembership,
  CooperativeProfile,
  Delivery,
  DeliveryHistory,
  FarmerComplaint,
  FarmerProfile,
  Order,
  OrderFeeDisclosure,
  Payment,
  ProduceCategory,
  ProduceListing,
  ProduceType,
  Refund,
  Review,
  ReviewReport,
  Role,
  TransporterProfile,
  User,
  UserProfile,
  UserRole,
} from "../../database/models/index.js";
import {
  calculateTrendComparison,
  determineGranularity,
  generateDateLabels,
  formatDateLabel,
  getPreviousPeriod,
  parseDateRangeFilter,
} from "./analytics.date-utils.js";
import type {
  BuyerAnalyticsData,
  BuyerDashboardAnalytics,
  CooperativeAnalyticsData,
  CooperativeDashboardAnalytics,
  DateRange,
  DateRangeFilter,
  DeliveryAnalyticsData,
  DisputeAnalyticsData,
  FarmerAnalyticsData,
  FarmerDashboardAnalytics,
  FinancialAnalyticsData,
  GeographicAnalyticsData,
  MarketplaceAnalyticsData,
  PlatformOverviewData,
  ReviewAnalyticsData,
  TransactionAnalyticsData,
  TransporterDashboardAnalytics,
  TrendComparison,
  TrendDataPoint,
} from "./analytics.types.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function minorToMajor(minor: string | number | null): number {
  if (minor === null || minor === undefined) return 0;
  return Number(minor) / 100;
}

function safeNumber(val: unknown): number {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function safePercentage(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((part / total) * 10000) / 100;
}

function buildCreatedAtWhere(range: DateRange): Record<string, unknown> {
  return {
    created_at: {
      [Op.gte]: range.start,
      [Op.lte]: range.end,
    },
  };
}

function buildPaidAtWhere(range: DateRange): Record<string, unknown> {
  return {
    paid_at: {
      [Op.gte]: range.start,
      [Op.lte]: range.end,
    },
  };
}

async function getRoleUserIds(roleName: string): Promise<string[]> {
  const rows = (await sequelize.query(
    `SELECT ur.user_id
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     WHERE r.name = :roleName`,
    {
      replacements: { roleName },
      type: QueryTypes.SELECT,
    },
  )) as Array<{ user_id: string }>;
  return rows.map((r) => r.user_id);
}

async function countByCreatedAt(
  model: { count: (opts: FindOptions) => Promise<number> },
  where: Record<string, unknown>,
  range: DateRange,
): Promise<number> {
  return model.count({
    where: { ...where, ...buildCreatedAtWhere(range) },
  });
}

// ─── Trend Query ─────────────────────────────────────────────────────────────

async function fetchTrend(
  tableName: string,
  range: DateRange,
  extraWhere?: string,
): Promise<TrendDataPoint[]> {
  const granularity = determineGranularity(range);

  let trunc: string;
  switch (granularity) {
    case "day":
      trunc = "DATE(created_at)";
      break;
    case "week":
      trunc = "DATE_TRUNC('week', created_at)::date";
      break;
    case "month":
      trunc = "DATE_TRUNC('month', created_at)::date";
      break;
  }

  const whereClause = extraWhere ? `AND (${extraWhere})` : "";

  const rows = (await sequelize.query(
    `SELECT ${trunc} AS date, COUNT(*) AS value
     FROM "${tableName}"
     WHERE created_at >= :start AND created_at <= :end
     ${whereClause}
     GROUP BY ${trunc}
     ORDER BY ${trunc} ASC`,
    {
      replacements: { start: range.start, end: range.end },
      type: QueryTypes.SELECT,
    },
  )) as Array<{ date: string; value: string }>;

  // Build a filled map so missing dates show zero
  const labels = generateDateLabels(range.start, range.end, granularity);
  const dataMap = new Map<string, number>(
    rows.map((r) => [
      formatDateLabel(new Date(r.date)),
      safeNumber(r.value),
    ]),
  );

  return labels.map((label) => ({
    date: label,
    value: dataMap.get(label) ?? 0,
  }));
}

async function fetchValueTrend(
  tableName: string,
  valueColumn: string,
  range: DateRange,
  extraWhere?: string,
): Promise<TrendDataPoint[]> {
  const granularity = determineGranularity(range);

  let trunc: string;
  switch (granularity) {
    case "day":
      trunc = "DATE(created_at)";
      break;
    case "week":
      trunc = "DATE_TRUNC('week', created_at)::date";
      break;
    case "month":
      trunc = "DATE_TRUNC('month', created_at)::date";
      break;
  }

  const whereClause = extraWhere ? `AND (${extraWhere})` : "";

  const rows = (await sequelize.query(
    `SELECT ${trunc} AS date, COALESCE(SUM(${valueColumn}), 0) AS value
     FROM "${tableName}"
     WHERE created_at >= :start AND created_at <= :end
     ${whereClause}
     GROUP BY ${trunc}
     ORDER BY ${trunc} ASC`,
    {
      replacements: { start: range.start, end: range.end },
      type: QueryTypes.SELECT,
    },
  )) as Array<{ date: string; value: string }>;

  const labels = generateDateLabels(range.start, range.end, granularity);
  const dataMap = new Map<string, number>(
    rows.map((r) => [
      formatDateLabel(new Date(r.date)),
      safeNumber(r.value),
    ]),
  );

  return labels.map((label) => ({
    date: label,
    value: dataMap.get(label) ?? 0,
  }));
}

// ─── Platform Overview ───────────────────────────────────────────────────────

export async function getPlatformOverview(
  filterInput: DateRangeFilter = {},
  compare = false,
): Promise<PlatformOverviewData> {
  const range = parseDateRangeFilter(filterInput);

  const completedOrderWhere = {
    payment_status: { [Op.in]: ["paid", "partially_refunded"] },
    status: { [Op.ne]: "cancelled" },
  };

  const [
    totalUsers,
    totalFarmers,
    totalBuyers,
    totalCooperatives,
    totalTransporters,
    verifiedFarmers,
    totalListings,
    activeListings,
    totalBuyerRequests,
    activeBuyerRequests,
    totalOrders,
    completedOrders,
    cancelledOrders,
    pendingOrders,
    totalDeliveries,
    completedDeliveries,
    activeDeliveries,
    pendingComplaints,
    commissionRows,
    transactionValueRows,
  ] = await Promise.all([
    User.count(),
    User.count({
      include: [{ model: Role, as: "roles", where: { name: "farmer" }, required: true, attributes: [], through: { attributes: [] } }],
    }),
    User.count({
      include: [{ model: Role, as: "roles", where: { name: "buyer" }, required: true, attributes: [], through: { attributes: [] } }],
    }),
    CooperativeProfile.count(),
    TransporterProfile.count({ where: { approval_status: "approved" } }),
    FarmerProfile.count({ where: { verification_status: "verified" } }),
    ProduceListing.count(),
    ProduceListing.count({
      where: {
        status: "published",
        [Op.or]: [
          whereClause(col("expiry_date"), Op.is, null),
          { expiry_date: { [Op.gte]: new Date() } },
        ],
      },
    }),
    BuyerRequest.count(),
    BuyerRequest.count({
      where: {
        status: "open",
        [Op.or]: [
          whereClause(col("expiry_date"), Op.is, null),
          { expiry_date: { [Op.gte]: new Date() } },
        ],
      },
    }),
    Order.count({ where: buildCreatedAtWhere(range) }),
    Order.count({ where: { ...completedOrderWhere, ...buildCreatedAtWhere(range) } }),
    Order.count({ where: { status: "cancelled", ...buildCreatedAtWhere(range) } }),
    Order.count({
      where: {
        status: { [Op.in]: ["pending_payment", "paid", "processing", "ready_for_delivery"] },
        ...buildCreatedAtWhere(range),
      },
    }),
    Delivery.count({ where: buildCreatedAtWhere(range) }),
    Delivery.count({ where: { status: "completed", ...buildCreatedAtWhere(range) } }),
    Delivery.count({
      where: {
        status: { [Op.in]: ["assigned", "accepted", "picked_up", "in_transit"] },
      },
    }),
    FarmerComplaint.count({
      where: { status: { [Op.in]: ["submitted", "acknowledged", "under_review", "awaiting_information"] } },
    }),
    OrderFeeDisclosure.findAll({
      attributes: [[fn("SUM", col("amount_minor")), "total"]],
      where: {
        fee_type: "platform_commission",
        ...buildCreatedAtWhere(range),
      },
      raw: true,
    }),
    Order.findAll({
      attributes: [[fn("SUM", col("total_amount")), "total"]],
      where: {
        ...completedOrderWhere,
        ...buildCreatedAtWhere(range),
      },
      raw: true,
    }),
  ]);

  const platformRevenue = minorToMajor(
    (commissionRows[0] as unknown as Record<string, unknown>)?.total as string,
  );
  const totalTransactionValue = safeNumber(
    (transactionValueRows[0] as unknown as Record<string, unknown>)?.total,
  );

  // Active users: users who placed orders, created listings, or sent messages in the period
  const activeUsers = safeNumber(
    (
      await sequelize.query(
        `SELECT COUNT(DISTINCT user_id) AS count
         FROM (
           SELECT buyer_id AS user_id FROM orders WHERE created_at >= :start AND created_at <= :end
           UNION
           SELECT farmer_id AS user_id FROM orders WHERE created_at >= :start AND created_at <= :end
           UNION
           SELECT farmer_user_id AS user_id FROM produce_listings WHERE created_at >= :start AND created_at <= :end
         ) active_users`,
        {
          replacements: { start: range.start, end: range.end },
          type: QueryTypes.SELECT,
        },
      )
    )[0] as { count: string },
  );

  const data: PlatformOverviewData = {
    total_users: safeNumber(totalUsers),
    total_farmers: safeNumber(totalFarmers),
    total_buyers: safeNumber(totalBuyers),
    total_cooperatives: safeNumber(totalCooperatives),
    total_transporters: safeNumber(totalTransporters),
    verified_farmers: safeNumber(verifiedFarmers),
    active_users: safeNumber(activeUsers),
    total_listings: safeNumber(totalListings),
    active_listings: safeNumber(activeListings),
    total_buyer_requests: safeNumber(totalBuyerRequests),
    active_buyer_requests: safeNumber(activeBuyerRequests),
    total_orders: safeNumber(totalOrders),
    completed_orders: safeNumber(completedOrders),
    cancelled_orders: safeNumber(cancelledOrders),
    pending_orders: safeNumber(pendingOrders),
    total_transaction_value: totalTransactionValue,
    platform_revenue: platformRevenue,
    currency: "NGN",
    total_deliveries: safeNumber(totalDeliveries),
    completed_deliveries: safeNumber(completedDeliveries),
    active_deliveries: safeNumber(activeDeliveries),
    pending_complaints: safeNumber(pendingComplaints),
    pending_reviews_moderation: safeNumber(
      await ReviewReport.count({ where: { status: "pending" } }),
    ),
  };

  if (compare) {
    const prevRange = getPreviousPeriod(range);
    const [prevOrders, prevCompleted, prevCommissionRows, prevTransactionValueRows] = await Promise.all([
      Order.count({ where: buildCreatedAtWhere(prevRange) }),
      Order.count({ where: { ...completedOrderWhere, ...buildCreatedAtWhere(prevRange) } }),
      OrderFeeDisclosure.findAll({
        attributes: [[fn("SUM", col("amount_minor")), "total"]],
        where: { fee_type: "platform_commission", ...buildCreatedAtWhere(prevRange) },
        raw: true,
      }),
      Order.findAll({
        attributes: [[fn("SUM", col("total_amount")), "total"]],
        where: { ...completedOrderWhere, ...buildCreatedAtWhere(prevRange) },
        raw: true,
      }),
    ]);

    const prevRevenue = minorToMajor(
      (prevCommissionRows[0] as unknown as Record<string, unknown>)?.total as string,
    );
    const prevTransactionValue = safeNumber(
      (prevTransactionValueRows[0] as unknown as Record<string, unknown>)?.total,
    );

    const prevNewUsers = await User.count({ where: buildCreatedAtWhere(prevRange) });
    const newUsers = await User.count({ where: buildCreatedAtWhere(range) });

    data.user_growth = {
      current_period: newUsers,
      previous_period: safeNumber(prevNewUsers),
      ...calculateTrendComparison(newUsers, safeNumber(prevNewUsers)),
    };

    data.order_growth = {
      current_period: safeNumber(totalOrders),
      previous_period: safeNumber(prevOrders),
      ...calculateTrendComparison(safeNumber(totalOrders), safeNumber(prevOrders)),
    };

    data.revenue_growth = {
      current_period: platformRevenue,
      previous_period: prevRevenue,
      ...calculateTrendComparison(platformRevenue, prevRevenue),
    };
  }

  return data;
}

// ─── Farmer Analytics ────────────────────────────────────────────────────────

export async function getFarmerAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<FarmerAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const completedOrderWhere = {
    payment_status: { [Op.in]: ["paid", "partially_refunded"] },
    status: { [Op.ne]: "cancelled" },
  };

  const [
    totalFarmers,
    newFarmers,
    verifiedFarmers,
    farmersWithListings,
    farmersWithSales,
    totalSalesResult,
    regionRows,
    registrationTrend,
  ] = await Promise.all([
    User.count({
      include: [{ model: Role, as: "roles", where: { name: "farmer" }, required: true, attributes: [], through: { attributes: [] } }],
    }),
    // New farmers in period: users registered who have farmer role
    sequelize.query(
      `SELECT COUNT(DISTINCT u.id) AS count
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'farmer'
       WHERE u.created_at >= :start AND u.created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    FarmerProfile.count({ where: { verification_status: "verified" } }),
    // Farmers with at least one listing in period
    sequelize.query(
      `SELECT COUNT(DISTINCT farmer_user_id) AS count
       FROM produce_listings
       WHERE created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Farmers with completed orders in period
    sequelize.query(
      `SELECT COUNT(DISTINCT farmer_id) AS count
       FROM orders
       WHERE payment_status IN ('paid', 'partially_refunded')
       AND status != 'cancelled'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Total sales value for farmers in period
    Order.findAll({
      attributes: [
        [fn("SUM", col("total_amount")), "total_value"],
        [fn("SUM", col("quantity")), "total_quantity"],
      ],
      where: { ...completedOrderWhere, ...buildCreatedAtWhere(range) },
      raw: true,
    }),
    // Geographic distribution by state
    sequelize.query(
      `SELECT
         COALESCE(up.state_or_region, 'Unknown') AS region,
         COUNT(DISTINCT u.id) AS count
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'farmer'
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE up.state_or_region IS NOT NULL
       GROUP BY up.state_or_region
       ORDER BY count DESC
       LIMIT 10`,
      { type: QueryTypes.SELECT },
    ),
    fetchTrend("users", range,
      `id IN (
        SELECT ur.user_id FROM user_roles ur
        INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = 'farmer'
      )`
    ),
  ]);

  const totalSalesValue = safeNumber((totalSalesResult[0] as unknown as Record<string, unknown>)?.total_value);
  const totalQuantitySold = safeNumber((totalSalesResult[0] as unknown as Record<string, unknown>)?.total_quantity);
  const newFarmersCount = safeNumber((newFarmers[0] as { count: string })?.count);
  const farmersWithListingsCount = safeNumber((farmersWithListings[0] as { count: string })?.count);
  const farmersWithSalesCount = safeNumber((farmersWithSales[0] as { count: string })?.count);

  const totalFarmersCount = safeNumber(totalFarmers);
  const avgListingsPerFarmer =
    farmersWithListingsCount > 0 && totalFarmersCount > 0
      ? Math.round((farmersWithListingsCount / totalFarmersCount) * 100) / 100
      : 0;
  const avgSalesPerFarmer =
    farmersWithSalesCount > 0 && totalFarmersCount > 0
      ? Math.round((farmersWithSalesCount / totalFarmersCount) * 100) / 100
      : 0;

  // Active farmers: farmers who placed a listing or fulfilled an order in period
  const activeFarmersResult = await sequelize.query(
    `SELECT COUNT(DISTINCT user_id) AS count FROM (
       SELECT farmer_user_id AS user_id FROM produce_listings
       WHERE created_at >= :start AND created_at <= :end
       UNION
       SELECT farmer_id AS user_id FROM orders
       WHERE created_at >= :start AND created_at <= :end
     ) af`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );
  const activeFarmerCount = safeNumber((activeFarmersResult[0] as { count: string })?.count);

  return {
    total_farmers: totalFarmersCount,
    new_farmers: newFarmersCount,
    active_farmers: activeFarmerCount,
    verified_farmers: safeNumber(verifiedFarmers),
    farmers_with_listings: farmersWithListingsCount,
    farmers_with_sales: farmersWithSalesCount,
    average_listings_per_farmer: avgListingsPerFarmer,
    average_sales_per_farmer: avgSalesPerFarmer,
    total_produce_sold: totalQuantitySold,
    total_sales_value: totalSalesValue,
    registration_trend: registrationTrend,
    top_regions: (regionRows as Array<{ region: string; count: string }>).map((r) => ({
      region: r.region,
      count: safeNumber(r.count),
    })),
  };
}

// ─── Buyer Analytics ─────────────────────────────────────────────────────────

export async function getBuyerAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<BuyerAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const completedOrderWhere = {
    payment_status: { [Op.in]: ["paid", "partially_refunded"] },
    status: { [Op.ne]: "cancelled" },
  };

  const [
    totalBuyers,
    newBuyers,
    buyersWithOrders,
    repeatBuyers,
    totalPurchasesResult,
    regionRows,
    registrationTrend,
  ] = await Promise.all([
    User.count({
      include: [{ model: Role, as: "roles", where: { name: "buyer" }, required: true, attributes: [], through: { attributes: [] } }],
    }),
    sequelize.query(
      `SELECT COUNT(DISTINCT u.id) AS count
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'buyer'
       WHERE u.created_at >= :start AND u.created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT COUNT(DISTINCT buyer_id) AS count
       FROM orders
       WHERE payment_status IN ('paid', 'partially_refunded')
       AND status != 'cancelled'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Repeat buyers: buyers with more than 1 completed order in period
    sequelize.query(
      `SELECT COUNT(*) AS count FROM (
         SELECT buyer_id
         FROM orders
         WHERE payment_status IN ('paid', 'partially_refunded')
         AND status != 'cancelled'
         AND created_at >= :start AND created_at <= :end
         GROUP BY buyer_id
         HAVING COUNT(*) > 1
       ) repeated`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    Order.findAll({
      attributes: [
        [fn("COUNT", col("id")), "total_purchases"],
        [fn("SUM", col("total_amount")), "total_value"],
        [fn("AVG", col("total_amount")), "avg_value"],
      ],
      where: { ...completedOrderWhere, ...buildCreatedAtWhere(range) },
      raw: true,
    }),
    sequelize.query(
      `SELECT
         COALESCE(up.state_or_region, 'Unknown') AS region,
         COUNT(DISTINCT u.id) AS count
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'buyer'
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE up.state_or_region IS NOT NULL
       GROUP BY up.state_or_region
       ORDER BY count DESC
       LIMIT 10`,
      { type: QueryTypes.SELECT },
    ),
    fetchTrend("users", range,
      `id IN (
        SELECT ur.user_id FROM user_roles ur
        INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = 'buyer'
      )`
    ),
  ]);

  const purchaseData = totalPurchasesResult[0] as unknown as Record<string, unknown>;
  const totalPurchases = safeNumber(purchaseData?.total_purchases);
  const totalPurchaseValue = safeNumber(purchaseData?.total_value);
  const avgOrderValue = safeNumber(purchaseData?.avg_value);

  // Active buyers: buyers who placed an order in period
  const activeBuyersResult = await sequelize.query(
    `SELECT COUNT(DISTINCT buyer_id) AS count FROM orders
     WHERE created_at >= :start AND created_at <= :end`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );

  return {
    total_buyers: safeNumber(totalBuyers),
    new_buyers: safeNumber((newBuyers[0] as { count: string })?.count),
    active_buyers: safeNumber((activeBuyersResult[0] as { count: string })?.count),
    buyers_with_orders: safeNumber((buyersWithOrders[0] as { count: string })?.count),
    repeat_buyers: safeNumber((repeatBuyers[0] as { count: string })?.count),
    total_purchases: totalPurchases,
    average_order_value: Math.round(avgOrderValue * 100) / 100,
    total_purchase_value: totalPurchaseValue,
    registration_trend: registrationTrend,
    top_regions: (regionRows as Array<{ region: string; count: string }>).map((r) => ({
      region: r.region,
      count: safeNumber(r.count),
    })),
  };
}

// ─── Marketplace Analytics ───────────────────────────────────────────────────

export async function getMarketplaceAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<MarketplaceAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    totalListings,
    activeListings,
    soldListings,
    expiredListings,
    topCategoriesRows,
    topProduceRows,
    listingCreationTrend,
  ] = await Promise.all([
    ProduceListing.count({ where: buildCreatedAtWhere(range) }),
    ProduceListing.count({
      where: {
        status: "published",
        [Op.or]: [
          whereClause(col("expiry_date"), Op.is, null),
          { expiry_date: { [Op.gte]: new Date() } },
        ],
      },
    }),
    ProduceListing.count({ where: { status: "sold_out" } }),
    ProduceListing.count({ where: { status: "expired" } }),
    sequelize.query(
      `SELECT
         pc.name AS category_name,
         COUNT(DISTINCT pl.id) AS listing_count,
         COUNT(DISTINCT o.id) AS order_count
       FROM produce_listings pl
       INNER JOIN produce_types pt ON pt.id = pl.produce_type_id
       INNER JOIN produce_categories pc ON pc.id = pt.category_id
       LEFT JOIN orders o ON o.listing_id = pl.id
         AND o.payment_status IN ('paid', 'partially_refunded')
         AND o.status != 'cancelled'
       WHERE pl.created_at >= :start AND pl.created_at <= :end
       GROUP BY pc.name
       ORDER BY listing_count DESC
       LIMIT 10`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT
         pt.name AS produce_type_name,
         COUNT(DISTINCT pl.id) AS listing_count,
         COUNT(DISTINCT o.id) AS order_count,
         COALESCE(SUM(CASE WHEN o.id IS NOT NULL THEN o.total_amount ELSE 0 END), 0) AS total_value
       FROM produce_listings pl
       INNER JOIN produce_types pt ON pt.id = pl.produce_type_id
       LEFT JOIN orders o ON o.listing_id = pl.id
         AND o.payment_status IN ('paid', 'partially_refunded')
         AND o.status != 'cancelled'
       WHERE pl.created_at >= :start AND pl.created_at <= :end
       GROUP BY pt.name
       ORDER BY order_count DESC, total_value DESC
       LIMIT 10`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    fetchTrend("produce_listings", range),
  ]);

  // Conversion rate: listings with at least 1 paid order / total listings
  const listingsWithSalesResult = await sequelize.query(
    `SELECT COUNT(DISTINCT pl.id) AS count
     FROM produce_listings pl
     INNER JOIN orders o ON o.listing_id = pl.id
       AND o.payment_status IN ('paid', 'partially_refunded')
       AND o.status != 'cancelled'
     WHERE pl.created_at >= :start AND pl.created_at <= :end`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );
  const listingsWithSales = safeNumber((listingsWithSalesResult[0] as { count: string })?.count);
  const totalListingsCount = safeNumber(totalListings);
  const conversionRate = safePercentage(listingsWithSales, totalListingsCount);

  // Average time to sale in days
  const avgTimeToSaleResult = await sequelize.query(
    `SELECT AVG(EXTRACT(EPOCH FROM (o.paid_at - pl.created_at)) / 86400) AS avg_days
     FROM orders o
     INNER JOIN produce_listings pl ON pl.id = o.listing_id
     WHERE o.payment_status IN ('paid', 'partially_refunded')
     AND o.paid_at IS NOT NULL
     AND pl.created_at >= :start AND pl.created_at <= :end`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );
  const avgTimeToSale = Math.round(
    safeNumber((avgTimeToSaleResult[0] as { avg_days: string })?.avg_days) * 10,
  ) / 10;

  return {
    total_listings: totalListingsCount,
    active_listings: safeNumber(activeListings),
    sold_listings: safeNumber(soldListings),
    expired_listings: safeNumber(expiredListings),
    top_categories: (topCategoriesRows as Array<{
      category_name: string;
      listing_count: string;
      order_count: string;
    }>).map((r) => ({
      category_name: r.category_name,
      listing_count: safeNumber(r.listing_count),
      order_count: safeNumber(r.order_count),
    })),
    top_produce_types: (topProduceRows as Array<{
      produce_type_name: string;
      listing_count: string;
      order_count: string;
      total_value: string;
    }>).map((r) => ({
      produce_type_name: r.produce_type_name,
      listing_count: safeNumber(r.listing_count),
      order_count: safeNumber(r.order_count),
      total_value: safeNumber(r.total_value),
    })),
    listing_conversion_rate: conversionRate,
    average_time_to_sale: avgTimeToSale,
    listing_creation_trend: listingCreationTrend,
  };
}

// ─── Transaction Analytics ───────────────────────────────────────────────────

export async function getTransactionAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<TransactionAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const completedOrderWhere = {
    payment_status: { [Op.in]: ["paid", "partially_refunded"] },
    status: { [Op.ne]: "cancelled" },
  };

  const [
    statusDistRows,
    orderMetricsRows,
    orderTrend,
    valueTrend,
    completionTimeResult,
    repeatTransactionResult,
  ] = await Promise.all([
    // Status distribution
    sequelize.query(
      `SELECT status, COUNT(*) AS count
       FROM orders
       WHERE created_at >= :start AND created_at <= :end
       GROUP BY status
       ORDER BY count DESC`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Order metrics
    sequelize.query(
      `SELECT
         COUNT(*) AS total_orders,
         COUNT(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN 1 END) AS completed_orders,
         COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled_orders,
         COUNT(CASE WHEN payment_status = 'failed' OR status = 'payment_failed' THEN 1 END) AS failed_orders,
         COUNT(CASE WHEN status IN ('pending_payment', 'paid', 'processing', 'ready_for_delivery') THEN 1 END) AS pending_orders,
         COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_order_value,
         COALESCE(AVG(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount END), 0) AS avg_order_value
       FROM orders
       WHERE created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    fetchTrend("orders", range),
    fetchValueTrend("orders", "total_amount", range,
      `payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled'`,
    ),
    // Average completion time (pending_payment → completed)
    sequelize.query(
      `SELECT AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600) AS avg_hours
       FROM orders
       WHERE status = 'completed'
       AND completed_at IS NOT NULL
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Repeat transaction rate: buyers with 2+ orders
    sequelize.query(
      `SELECT
         COUNT(DISTINCT CASE WHEN order_count > 1 THEN buyer_id END)::float
         / NULLIF(COUNT(DISTINCT buyer_id), 0) * 100 AS rate
       FROM (
         SELECT buyer_id, COUNT(*) AS order_count
         FROM orders
         WHERE payment_status IN ('paid', 'partially_refunded')
         AND status != 'cancelled'
         AND created_at >= :start AND created_at <= :end
         GROUP BY buyer_id
       ) buyer_counts`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
  ]);

  const metrics = orderMetricsRows[0] as Record<string, string>;
  const totalOrders = safeNumber(metrics?.total_orders);
  const completedOrders = safeNumber(metrics?.completed_orders);

  const statusDist = (statusDistRows as Array<{ status: string; count: string }>).map((r) => ({
    status: r.status,
    count: safeNumber(r.count),
    percentage: safePercentage(safeNumber(r.count), totalOrders),
  }));

  // Median order value
  const medianResult = await sequelize.query(
    `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_amount) AS median
     FROM orders
     WHERE payment_status IN ('paid', 'partially_refunded')
     AND status != 'cancelled'
     AND created_at >= :start AND created_at <= :end`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );
  const medianOrderValue = safeNumber((medianResult[0] as { median: string })?.median);

  return {
    total_orders: totalOrders,
    completed_orders: completedOrders,
    pending_orders: safeNumber(metrics?.pending_orders),
    cancelled_orders: safeNumber(metrics?.cancelled_orders),
    failed_orders: safeNumber(metrics?.failed_orders),
    status_distribution: statusDist,
    total_order_value: safeNumber(metrics?.total_order_value),
    average_order_value: Math.round(safeNumber(metrics?.avg_order_value) * 100) / 100,
    median_order_value: medianOrderValue,
    average_completion_time: Math.round(
      safeNumber((completionTimeResult[0] as { avg_hours: string })?.avg_hours) * 10,
    ) / 10,
    order_success_rate: safePercentage(completedOrders, totalOrders),
    repeat_transaction_rate: Math.round(
      safeNumber((repeatTransactionResult[0] as { rate: string })?.rate) * 100,
    ) / 100,
    order_trend: orderTrend,
    value_trend: valueTrend,
  };
}

// ─── Financial Analytics ─────────────────────────────────────────────────────

export async function getFinancialAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<FinancialAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    paymentMetricsRows,
    commissionRows,
    cooperativeFeeRows,
    agentFeeRows,
    refundRows,
    revenueTrend,
  ] = await Promise.all([
    sequelize.query(
      `SELECT
         COUNT(*) AS total_payments,
         COUNT(CASE WHEN status = 'success' THEN 1 END) AS successful,
         COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed,
         COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending,
         COUNT(CASE WHEN status = 'abandoned' THEN 1 END) AS abandoned,
         COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS gross_amount
       FROM payments
       WHERE created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Platform commission
    sequelize.query(
      `SELECT COALESCE(SUM(amount_minor), 0) AS total
       FROM order_fee_disclosures
       WHERE fee_type = 'platform_commission'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Cooperative service fees
    sequelize.query(
      `SELECT COALESCE(SUM(amount_minor), 0) AS total
       FROM order_fee_disclosures
       WHERE fee_type = 'cooperative_service_fee'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Agent service fees
    sequelize.query(
      `SELECT COALESCE(SUM(amount_minor), 0) AS total
       FROM order_fee_disclosures
       WHERE fee_type = 'agent_service_fee'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Total refunds
    sequelize.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_refunds
       FROM refunds
       WHERE status = 'processed'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    // Revenue trend (platform commission by date)
    fetchValueTrend("order_fee_disclosures", "amount_minor", range,
      `fee_type = 'platform_commission'`,
    ),
  ]);

  const payMetrics = paymentMetricsRows[0] as Record<string, string>;
  const successful = safeNumber(payMetrics?.successful);
  const totalPayments = safeNumber(payMetrics?.total_payments);
  const grossAmountMinor = safeNumber(payMetrics?.gross_amount);

  const platformCommissionMinor = safeNumber(
    (commissionRows[0] as { total: string })?.total,
  );
  const cooperativeFeeMinor = safeNumber(
    (cooperativeFeeRows[0] as { total: string })?.total,
  );
  const agentFeeMinor = safeNumber(
    (agentFeeRows[0] as { total: string })?.total,
  );
  const totalRefundsMinor = safeNumber(
    (refundRows[0] as { total_refunds: string })?.total_refunds,
  );

  const grossTransactionValue = minorToMajor(grossAmountMinor);
  const totalRefunds = minorToMajor(totalRefundsMinor);
  const platformCommission = minorToMajor(platformCommissionMinor);
  const cooperativeFees = minorToMajor(cooperativeFeeMinor);
  const agentFees = minorToMajor(agentFeeMinor);

  // Revenue trend: scale minor to major
  const scaledRevenueTrend = revenueTrend.map((point) => ({
    ...point,
    value: minorToMajor(point.value),
  }));

  // Payment success trend
  const paymentSuccessTrend = await fetchTrend("payments", range, `status = 'success'`);

  return {
    successful_payments: successful,
    failed_payments: safeNumber(payMetrics?.failed),
    pending_payments: safeNumber(payMetrics?.pending),
    payment_success_rate: safePercentage(successful, totalPayments),
    gross_transaction_value: grossTransactionValue,
    total_refunds: totalRefunds,
    net_transaction_value: grossTransactionValue - totalRefunds,
    platform_commission: platformCommission,
    cooperative_fees: cooperativeFees,
    agent_fees: agentFees,
    total_platform_revenue: platformCommission,
    currency: "NGN",
    revenue_trend: scaledRevenueTrend,
    payment_success_trend: paymentSuccessTrend,
  };
}

// ─── Delivery Analytics ──────────────────────────────────────────────────────

export async function getDeliveryAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<DeliveryAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    statusDistRows,
    deliveryMetricsRows,
    topTransportersRows,
    deliveryTrend,
  ] = await Promise.all([
    sequelize.query(
      `SELECT status, COUNT(*) AS count
       FROM deliveries
       WHERE created_at >= :start AND created_at <= :end
       GROUP BY status
       ORDER BY count DESC`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed,
         COUNT(CASE WHEN status IN ('pending', 'assigned') THEN 1 END) AS pending,
         COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed,
         COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled,
         AVG(CASE WHEN status = 'completed' AND completed_at IS NOT NULL
           THEN EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600 END) AS avg_completion_hours
       FROM deliveries
       WHERE created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT
         tp.user_id AS transporter_id,
         tp.business_name,
         COUNT(d.id) AS completed_deliveries,
         COUNT(d.id)::float / NULLIF(COUNT(all_d.id), 0) * 100 AS success_rate
       FROM transporter_profiles tp
       LEFT JOIN deliveries d ON d.transporter_id = tp.user_id
         AND d.status = 'completed'
         AND d.created_at >= :start AND d.created_at <= :end
       LEFT JOIN deliveries all_d ON all_d.transporter_id = tp.user_id
         AND all_d.created_at >= :start AND all_d.created_at <= :end
       WHERE tp.approval_status = 'approved'
       GROUP BY tp.user_id, tp.business_name
       HAVING COUNT(d.id) > 0
       ORDER BY completed_deliveries DESC
       LIMIT 10`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    fetchTrend("deliveries", range),
  ]);

  const metrics = deliveryMetricsRows[0] as Record<string, string>;
  const totalDeliveries = safeNumber(metrics?.total);
  const completedDeliveries = safeNumber(metrics?.completed);

  const [totalTransporters, activeTransporters] = await Promise.all([
    TransporterProfile.count({ where: { approval_status: "approved" } }),
    TransporterProfile.count({
      where: { approval_status: "approved", availability_status: "available" },
    }),
  ]);

  const statusDist = (statusDistRows as Array<{ status: string; count: string }>).map((r) => ({
    status: r.status,
    count: safeNumber(r.count),
    percentage: safePercentage(safeNumber(r.count), totalDeliveries),
  }));

  return {
    total_deliveries: totalDeliveries,
    completed_deliveries: completedDeliveries,
    pending_deliveries: safeNumber(metrics?.pending),
    failed_deliveries: safeNumber(metrics?.failed),
    cancelled_deliveries: safeNumber(metrics?.cancelled),
    status_distribution: statusDist,
    delivery_success_rate: safePercentage(completedDeliveries, totalDeliveries),
    average_delivery_time: Math.round(
      safeNumber(metrics?.avg_completion_hours) * 10,
    ) / 10,
    on_time_delivery_rate: 0, // expected_delivery_date vs completed_at
    total_transporters: safeNumber(totalTransporters),
    active_transporters: safeNumber(activeTransporters),
    top_transporters: (topTransportersRows as Array<{
      transporter_id: string;
      business_name: string;
      completed_deliveries: string;
      success_rate: string;
    }>).map((r) => ({
      transporter_id: r.transporter_id,
      business_name: r.business_name,
      completed_deliveries: safeNumber(r.completed_deliveries),
      success_rate: Math.round(safeNumber(r.success_rate) * 100) / 100,
    })),
    delivery_trend: deliveryTrend,
  };
}

// ─── Cooperative Analytics ───────────────────────────────────────────────────

export async function getCooperativeAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<CooperativeAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    totalCooperatives,
    approvedCooperatives,
    pendingCooperatives,
    totalMembers,
    activeMembers,
    topCooperativesRows,
    registrationTrend,
  ] = await Promise.all([
    CooperativeProfile.count(),
    CooperativeProfile.count({ where: { verification_status: "approved" } }),
    CooperativeProfile.count({ where: { verification_status: "pending" } }),
    CooperativeMembership.count({ where: { status: "active" } }),
    // Active members: those with listings or orders in period
    sequelize.query(
      `SELECT COUNT(DISTINCT cm.farmer_user_id) AS count
       FROM cooperative_memberships cm
       WHERE cm.status = 'active'
       AND (
         EXISTS (
           SELECT 1 FROM produce_listings pl
           WHERE pl.farmer_user_id = cm.farmer_user_id
           AND pl.created_at >= :start AND pl.created_at <= :end
         )
         OR EXISTS (
           SELECT 1 FROM orders o
           WHERE o.farmer_id = cm.farmer_user_id
           AND o.created_at >= :start AND o.created_at <= :end
         )
       )`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT
         cp.id AS cooperative_id,
         cp.cooperative_name,
         COUNT(DISTINCT cm.farmer_user_id) AS member_count,
         COUNT(DISTINCT pl.id) AS listing_count,
         COUNT(DISTINCT o.id) AS order_count,
         COALESCE(SUM(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.total_amount ELSE 0 END), 0) AS total_value
       FROM cooperative_profiles cp
       LEFT JOIN cooperative_memberships cm ON cm.cooperative_id = cp.id AND cm.status = 'active'
       LEFT JOIN produce_listings pl ON pl.farmer_user_id = cm.farmer_user_id
         AND pl.created_at >= :start AND pl.created_at <= :end
       LEFT JOIN orders o ON o.farmer_id = cm.farmer_user_id
         AND o.created_at >= :start AND o.created_at <= :end
       GROUP BY cp.id, cp.cooperative_name
       ORDER BY total_value DESC, order_count DESC
       LIMIT 10`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    fetchTrend("cooperative_profiles", range),
  ]);

  const totalCoopCount = safeNumber(totalCooperatives);
  const totalMembersCount = safeNumber(totalMembers);
  const avgMembersPerCoop =
    totalCoopCount > 0
      ? Math.round((totalMembersCount / totalCoopCount) * 10) / 10
      : 0;

  // Total member listings and orders in period
  const memberActivityResult = await sequelize.query(
    `SELECT
       COUNT(DISTINCT pl.id) AS listing_count,
       COUNT(DISTINCT o.id) AS order_count,
       COALESCE(SUM(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
         THEN o.total_amount ELSE 0 END), 0) AS total_value
     FROM cooperative_memberships cm
     INNER JOIN produce_listings pl ON pl.farmer_user_id = cm.farmer_user_id
       AND pl.created_at >= :start AND pl.created_at <= :end
     LEFT JOIN orders o ON o.farmer_id = cm.farmer_user_id
       AND o.created_at >= :start AND o.created_at <= :end
     WHERE cm.status = 'active'`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );

  const memberActivity = memberActivityResult[0] as Record<string, string>;

  // Active cooperatives: those with active members and transactions in period
  const activeCoopsResult = await sequelize.query(
    `SELECT COUNT(DISTINCT cm.cooperative_id) AS count
     FROM cooperative_memberships cm
     INNER JOIN orders o ON o.farmer_id = cm.farmer_user_id
       AND o.created_at >= :start AND o.created_at <= :end
     WHERE cm.status = 'active'`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );

  return {
    total_cooperatives: totalCoopCount,
    approved_cooperatives: safeNumber(approvedCooperatives),
    pending_cooperatives: safeNumber(pendingCooperatives),
    active_cooperatives: safeNumber((activeCoopsResult[0] as { count: string })?.count),
    total_members: totalMembersCount,
    active_members: safeNumber((activeMembers[0] as { count: string })?.count),
    average_members_per_cooperative: avgMembersPerCoop,
    member_listings: safeNumber(memberActivity?.listing_count),
    member_orders: safeNumber(memberActivity?.order_count),
    total_transaction_value: safeNumber(memberActivity?.total_value),
    top_cooperatives: (topCooperativesRows as Array<{
      cooperative_id: string;
      cooperative_name: string;
      member_count: string;
      listing_count: string;
      order_count: string;
      total_value: string;
    }>).map((r) => ({
      cooperative_id: r.cooperative_id,
      cooperative_name: r.cooperative_name,
      member_count: safeNumber(r.member_count),
      listing_count: safeNumber(r.listing_count),
      order_count: safeNumber(r.order_count),
      total_value: safeNumber(r.total_value),
    })),
    cooperative_registration_trend: registrationTrend,
  };
}

// ─── Review Analytics ────────────────────────────────────────────────────────

export async function getReviewAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<ReviewAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    metricsRows,
    ratingDistRows,
    reportedCount,
    moderatedCount,
    reviewTrend,
  ] = await Promise.all([
    sequelize.query(
      `SELECT
         COUNT(*) AS total_reviews,
         AVG(rating) AS avg_rating,
         AVG(CASE WHEN reviewed_user_id IN (
           SELECT ur.user_id FROM user_roles ur
           INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = 'farmer'
         ) THEN rating END) AS avg_farmer_rating,
         AVG(CASE WHEN reviewed_user_id IN (
           SELECT ur.user_id FROM user_roles ur
           INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = 'buyer'
         ) THEN rating END) AS avg_buyer_rating,
         AVG(CASE WHEN reviewed_user_id IN (
           SELECT ur.user_id FROM user_roles ur
           INNER JOIN roles r ON r.id = ur.role_id WHERE r.name = 'transporter'
         ) THEN rating END) AS avg_transporter_rating
       FROM reviews
       WHERE is_hidden = false
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT rating, COUNT(*) AS count
       FROM reviews
       WHERE is_hidden = false
       AND created_at >= :start AND created_at <= :end
       GROUP BY rating
       ORDER BY rating`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    ReviewReport.count({ where: buildCreatedAtWhere(range) }),
    ReviewReport.count({
      where: { status: { [Op.in]: ["resolved", "dismissed"] }, ...buildCreatedAtWhere(range) },
    }),
    fetchTrend("reviews", range, `is_hidden = false`),
  ]);

  const metrics = metricsRows[0] as Record<string, string>;
  const totalReviews = safeNumber(metrics?.total_reviews);

  const ratingDist = (ratingDistRows as Array<{ rating: string; count: string }>).map((r) => ({
    rating: safeNumber(r.rating),
    count: safeNumber(r.count),
    percentage: safePercentage(safeNumber(r.count), totalReviews),
  }));

  return {
    total_reviews: totalReviews,
    average_rating: Math.round(safeNumber(metrics?.avg_rating) * 100) / 100,
    average_farmer_rating: Math.round(safeNumber(metrics?.avg_farmer_rating) * 100) / 100,
    average_buyer_rating: Math.round(safeNumber(metrics?.avg_buyer_rating) * 100) / 100,
    average_transporter_rating: Math.round(safeNumber(metrics?.avg_transporter_rating) * 100) / 100,
    rating_distribution: ratingDist,
    reported_reviews: safeNumber(reportedCount),
    moderated_reviews: safeNumber(moderatedCount),
    review_trend: reviewTrend,
  };
}

// ─── Dispute Analytics ───────────────────────────────────────────────────────

export async function getDisputeAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<DisputeAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const [
    metricsRows,
    categoryRows,
    disputeTrend,
    resolutionTimeResult,
  ] = await Promise.all([
    sequelize.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(CASE WHEN status IN ('submitted', 'acknowledged', 'under_review', 'awaiting_information', 'escalated') THEN 1 END) AS open,
         COUNT(CASE WHEN status = 'resolved' THEN 1 END) AS resolved,
         COUNT(CASE WHEN status = 'dismissed' THEN 1 END) AS rejected
       FROM farmer_complaints
       WHERE created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    sequelize.query(
      `SELECT
         COALESCE(complaint_type, 'other') AS category,
         COUNT(*) AS count
       FROM farmer_complaints
       WHERE created_at >= :start AND created_at <= :end
       GROUP BY complaint_type
       ORDER BY count DESC`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
    fetchTrend("farmer_complaints", range),
    sequelize.query(
      `SELECT AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) / 3600) AS avg_hours
       FROM farmer_complaints
       WHERE status = 'resolved'
       AND created_at >= :start AND created_at <= :end`,
      { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
    ),
  ]);

  const metrics = metricsRows[0] as Record<string, string>;
  const totalDisputes = safeNumber(metrics?.total);
  const resolvedCount = safeNumber(metrics?.resolved);

  const categories = (categoryRows as Array<{ category: string; count: string }>).map((r) => ({
    category: r.category,
    count: safeNumber(r.count),
    percentage: safePercentage(safeNumber(r.count), totalDisputes),
  }));

  return {
    total_disputes: totalDisputes,
    open_disputes: safeNumber(metrics?.open),
    resolved_disputes: resolvedCount,
    rejected_disputes: safeNumber(metrics?.rejected),
    dispute_categories: categories,
    average_resolution_time: Math.round(
      safeNumber((resolutionTimeResult[0] as { avg_hours: string })?.avg_hours) * 10,
    ) / 10,
    resolution_rate: safePercentage(resolvedCount, totalDisputes),
    dispute_trend: disputeTrend,
  };
}

// ─── Geographic Analytics ────────────────────────────────────────────────────

export async function getGeographicAnalytics(
  filterInput: DateRangeFilter = {},
): Promise<GeographicAnalyticsData> {
  const range = parseDateRangeFilter(filterInput);

  const rows = await sequelize.query(
    `SELECT
       region,
       COALESCE(SUM(farmers), 0) AS farmers,
       COALESCE(SUM(buyers), 0) AS buyers,
       COALESCE(SUM(cooperatives), 0) AS cooperatives,
       COALESCE(SUM(transporters), 0) AS transporters,
       COALESCE(SUM(listings), 0) AS listings,
       COALESCE(SUM(orders), 0) AS orders,
       COALESCE(SUM(total_value), 0) AS total_value
     FROM (
       -- Farmers by region
       SELECT
         COALESCE(up.state_or_region, 'Unknown') AS region,
         COUNT(DISTINCT u.id) AS farmers, 0 AS buyers, 0 AS cooperatives,
         0 AS transporters, 0 AS listings, 0 AS orders, 0 AS total_value
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'farmer'
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE up.state_or_region IS NOT NULL
       GROUP BY up.state_or_region

       UNION ALL

       -- Buyers by region
       SELECT
         COALESCE(up.state_or_region, 'Unknown') AS region,
         0, COUNT(DISTINCT u.id) AS buyers, 0, 0, 0, 0, 0
       FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'buyer'
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE up.state_or_region IS NOT NULL
       GROUP BY up.state_or_region

       UNION ALL

       -- Cooperatives by region
       SELECT
         COALESCE(state_or_region, 'Unknown') AS region,
         0, 0, COUNT(*) AS cooperatives, 0, 0, 0, 0
       FROM cooperative_profiles
       WHERE state_or_region IS NOT NULL
       GROUP BY state_or_region

       UNION ALL

       -- Listings and order value by region
       SELECT
         COALESCE(pl.state_or_region, 'Unknown') AS region,
         0, 0, 0, 0,
         COUNT(DISTINCT pl.id) AS listings,
         COUNT(DISTINCT o.id) AS orders,
         COALESCE(SUM(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.total_amount ELSE 0 END), 0) AS total_value
       FROM produce_listings pl
       LEFT JOIN orders o ON o.listing_id = pl.id
         AND o.created_at >= :start AND o.created_at <= :end
       WHERE pl.state_or_region IS NOT NULL
         AND pl.created_at >= :start AND pl.created_at <= :end
       GROUP BY pl.state_or_region
     ) combined
     GROUP BY region
     ORDER BY orders DESC, listings DESC`,
    { replacements: { start: range.start, end: range.end }, type: QueryTypes.SELECT },
  );

  const distribution = (rows as Array<Record<string, string>>).map((r) => ({
    region: r.region || "Unknown",
    farmers: safeNumber(r.farmers),
    buyers: safeNumber(r.buyers),
    cooperatives: safeNumber(r.cooperatives),
    transporters: safeNumber(r.transporters),
    listings: safeNumber(r.listings),
    orders: safeNumber(r.orders),
    total_value: safeNumber(r.total_value),
  }));

  const topRegion = distribution.length > 0 ? distribution[0]?.region ?? null : null;

  return {
    distribution,
    total_regions: distribution.length,
    top_region: topRegion,
  };
}

// ─── Farmer Dashboard Analytics ──────────────────────────────────────────────

export async function getFarmerDashboardAnalytics(
  farmerUserId: string,
  filterInput: DateRangeFilter = {},
): Promise<FarmerDashboardAnalytics> {
  const range = parseDateRangeFilter(filterInput);

  const completedOrderWhere = {
    farmer_id: farmerUserId,
    payment_status: { [Op.in]: ["paid", "partially_refunded"] },
    status: { [Op.ne]: "cancelled" },
  };

  const [
    totalListings,
    activeListings,
    orderMetricsRows,
    topProduceRows,
    reviewMetricsRows,
    orderTrend,
  ] = await Promise.all([
    ProduceListing.count({
      where: { farmer_user_id: farmerUserId, ...buildCreatedAtWhere(range) },
    }),
    ProduceListing.count({
      where: {
        farmer_user_id: farmerUserId,
        status: "published",
        [Op.or]: [
          whereClause(col("expiry_date"), Op.is, null),
          { expiry_date: { [Op.gte]: new Date() } },
        ],
      },
    }),
    sequelize.query(
      `SELECT
         COUNT(*) AS total_orders,
         COUNT(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN 1 END) AS completed_orders,
         COUNT(CASE WHEN status IN ('pending_payment', 'paid', 'processing', 'ready_for_delivery') THEN 1 END) AS pending_orders,
         COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_sales_value,
         COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN quantity ELSE 0 END), 0) AS total_quantity_sold,
         COALESCE(AVG(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount END), 0) AS avg_order_value
       FROM orders
       WHERE farmer_id = :farmerId
       AND created_at >= :start AND created_at <= :end`,
      {
        replacements: { farmerId: farmerUserId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         pt.name AS produce_type_name,
         COALESCE(SUM(oi.quantity), 0) AS quantity_sold,
         COALESCE(SUM(oi.line_total), 0) AS value
       FROM order_items oi
       INNER JOIN produce_types pt ON pt.id = oi.produce_type_id
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.farmer_id = :farmerId
       AND o.payment_status IN ('paid', 'partially_refunded')
       AND o.status != 'cancelled'
       AND o.created_at >= :start AND o.created_at <= :end
       GROUP BY pt.name
       ORDER BY value DESC
       LIMIT 5`,
      {
        replacements: { farmerId: farmerUserId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         COALESCE(AVG(rating), 0) AS avg_rating,
         COUNT(*) AS total_reviews
       FROM reviews
       WHERE reviewed_user_id = :farmerId
       AND is_hidden = false`,
      { replacements: { farmerId: farmerUserId }, type: QueryTypes.SELECT },
    ),
    fetchTrend("orders", range, `farmer_id = '${farmerUserId}'`),
  ]);

  const metrics = orderMetricsRows[0] as Record<string, string>;
  const reviewMetrics = reviewMetricsRows[0] as Record<string, string>;

  return {
    total_listings: safeNumber(totalListings),
    active_listings: safeNumber(activeListings),
    total_orders: safeNumber(metrics?.total_orders),
    completed_orders: safeNumber(metrics?.completed_orders),
    pending_orders: safeNumber(metrics?.pending_orders),
    total_quantity_sold: safeNumber(metrics?.total_quantity_sold),
    total_sales_value: safeNumber(metrics?.total_sales_value),
    average_order_value: Math.round(safeNumber(metrics?.avg_order_value) * 100) / 100,
    recent_orders_trend: orderTrend,
    top_produce_types: (topProduceRows as Array<{
      produce_type_name: string;
      quantity_sold: string;
      value: string;
    }>).map((r) => ({
      produce_type_name: r.produce_type_name,
      quantity_sold: safeNumber(r.quantity_sold),
      value: safeNumber(r.value),
    })),
    average_rating: safeNumber(reviewMetrics?.avg_rating) || null,
    total_reviews: safeNumber(reviewMetrics?.total_reviews),
  };
}

// ─── Buyer Dashboard Analytics ───────────────────────────────────────────────

export async function getBuyerDashboardAnalytics(
  buyerUserId: string,
  filterInput: DateRangeFilter = {},
): Promise<BuyerDashboardAnalytics> {
  const range = parseDateRangeFilter(filterInput);

  const [
    orderMetricsRows,
    topProduceRows,
    reviewMetricsRows,
    orderTrend,
  ] = await Promise.all([
    sequelize.query(
      `SELECT
         COUNT(*) AS total_orders,
         COUNT(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN 1 END) AS completed_orders,
         COUNT(CASE WHEN status IN ('pending_payment', 'paid', 'processing', 'ready_for_delivery') THEN 1 END) AS pending_orders,
         COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_purchase_value,
         COALESCE(AVG(CASE WHEN payment_status IN ('paid', 'partially_refunded') AND status != 'cancelled' THEN total_amount END), 0) AS avg_order_value
       FROM orders
       WHERE buyer_id = :buyerId
       AND created_at >= :start AND created_at <= :end`,
      {
        replacements: { buyerId: buyerUserId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         pt.name AS produce_type_name,
         COALESCE(SUM(oi.quantity), 0) AS quantity_purchased,
         COALESCE(SUM(oi.line_total), 0) AS value
       FROM order_items oi
       INNER JOIN produce_types pt ON pt.id = oi.produce_type_id
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.buyer_id = :buyerId
       AND o.payment_status IN ('paid', 'partially_refunded')
       AND o.status != 'cancelled'
       AND o.created_at >= :start AND o.created_at <= :end
       GROUP BY pt.name
       ORDER BY value DESC
       LIMIT 5`,
      {
        replacements: { buyerId: buyerUserId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         COALESCE(AVG(rating), 0) AS avg_rating,
         COUNT(*) AS total_reviews
       FROM reviews
       WHERE reviewed_user_id = :buyerId
       AND is_hidden = false`,
      { replacements: { buyerId: buyerUserId }, type: QueryTypes.SELECT },
    ),
    fetchTrend("orders", range, `buyer_id = '${buyerUserId}'`),
  ]);

  const metrics = orderMetricsRows[0] as Record<string, string>;
  const reviewMetrics = reviewMetricsRows[0] as Record<string, string>;

  return {
    total_orders: safeNumber(metrics?.total_orders),
    completed_orders: safeNumber(metrics?.completed_orders),
    pending_orders: safeNumber(metrics?.pending_orders),
    total_purchase_value: safeNumber(metrics?.total_purchase_value),
    average_order_value: Math.round(safeNumber(metrics?.avg_order_value) * 100) / 100,
    recent_orders_trend: orderTrend,
    top_produce_types: (topProduceRows as Array<{
      produce_type_name: string;
      quantity_purchased: string;
      value: string;
    }>).map((r) => ({
      produce_type_name: r.produce_type_name,
      quantity_purchased: safeNumber(r.quantity_purchased),
      value: safeNumber(r.value),
    })),
    average_rating: safeNumber(reviewMetrics?.avg_rating) || null,
    total_reviews: safeNumber(reviewMetrics?.total_reviews),
  };
}

// ─── Cooperative Dashboard Analytics ────────────────────────────────────────

export async function getCooperativeDashboardAnalytics(
  cooperativeId: string,
  filterInput: DateRangeFilter = {},
): Promise<CooperativeDashboardAnalytics> {
  const range = parseDateRangeFilter(filterInput);

  const [
    totalMembers,
    activeMembers,
    pendingApplications,
    metricsRows,
    topMembersRows,
    memberActivityTrend,
  ] = await Promise.all([
    CooperativeMembership.count({
      where: { cooperative_id: cooperativeId, status: "active" },
    }),
    // Active members with activity in period
    sequelize.query(
      `SELECT COUNT(DISTINCT cm.farmer_user_id) AS count
       FROM cooperative_memberships cm
       WHERE cm.cooperative_id = :coopId AND cm.status = 'active'
       AND (
         EXISTS (SELECT 1 FROM produce_listings pl WHERE pl.farmer_user_id = cm.farmer_user_id
           AND pl.created_at >= :start AND pl.created_at <= :end)
         OR EXISTS (SELECT 1 FROM orders o WHERE o.farmer_id = cm.farmer_user_id
           AND o.created_at >= :start AND o.created_at <= :end)
       )`,
      {
        replacements: { coopId: cooperativeId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    CooperativeMembership.count({
      where: { cooperative_id: cooperativeId, status: "pending" },
    }),
    sequelize.query(
      `SELECT
         COUNT(DISTINCT pl.id) AS total_listings,
         COUNT(DISTINCT CASE WHEN pl.status = 'published' THEN pl.id END) AS active_listings,
         COUNT(DISTINCT o.id) AS total_orders,
         COUNT(DISTINCT CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.id END) AS completed_orders,
         COALESCE(SUM(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.total_amount ELSE 0 END), 0) AS total_value,
         COALESCE(AVG(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.total_amount END), 0) AS avg_order_value
       FROM cooperative_memberships cm
       LEFT JOIN produce_listings pl ON pl.farmer_user_id = cm.farmer_user_id
         AND pl.created_at >= :start AND pl.created_at <= :end
       LEFT JOIN orders o ON o.farmer_id = cm.farmer_user_id
         AND o.created_at >= :start AND o.created_at <= :end
       WHERE cm.cooperative_id = :coopId AND cm.status = 'active'`,
      {
        replacements: { coopId: cooperativeId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         cm.farmer_user_id,
         COALESCE(u.display_name, 'Unknown') AS farmer_name,
         COUNT(DISTINCT pl.id) AS listings,
         COUNT(DISTINCT CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.id END) AS sales,
         COALESCE(SUM(CASE WHEN o.payment_status IN ('paid', 'partially_refunded') AND o.status != 'cancelled'
           THEN o.total_amount ELSE 0 END), 0) AS total_value
       FROM cooperative_memberships cm
       INNER JOIN users u ON u.id = cm.farmer_user_id
       LEFT JOIN produce_listings pl ON pl.farmer_user_id = cm.farmer_user_id
         AND pl.created_at >= :start AND pl.created_at <= :end
       LEFT JOIN orders o ON o.farmer_id = cm.farmer_user_id
         AND o.created_at >= :start AND o.created_at <= :end
       WHERE cm.cooperative_id = :coopId AND cm.status = 'active'
       GROUP BY cm.farmer_user_id, u.display_name
       ORDER BY total_value DESC
       LIMIT 5`,
      {
        replacements: { coopId: cooperativeId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    fetchTrend("cooperative_memberships", range,
      `cooperative_id = '${cooperativeId}' AND status = 'active'`,
    ),
  ]);

  const metrics = metricsRows[0] as Record<string, string>;

  return {
    total_members: safeNumber(totalMembers),
    active_members: safeNumber((activeMembers[0] as { count: string })?.count),
    pending_applications: safeNumber(pendingApplications),
    total_listings: safeNumber(metrics?.total_listings),
    active_listings: safeNumber(metrics?.active_listings),
    total_orders: safeNumber(metrics?.total_orders),
    completed_orders: safeNumber(metrics?.completed_orders),
    total_transaction_value: safeNumber(metrics?.total_value),
    average_order_value: Math.round(safeNumber(metrics?.avg_order_value) * 100) / 100,
    member_activity_trend: memberActivityTrend,
    top_members: (topMembersRows as Array<{
      farmer_user_id: string;
      farmer_name: string;
      listings: string;
      sales: string;
      total_value: string;
    }>).map((r) => ({
      farmer_user_id: r.farmer_user_id,
      farmer_name: r.farmer_name,
      listings: safeNumber(r.listings),
      sales: safeNumber(r.sales),
      total_value: safeNumber(r.total_value),
    })),
  };
}

// ─── Transporter Dashboard Analytics ────────────────────────────────────────

export async function getTransporterDashboardAnalytics(
  transporterUserId: string,
  filterInput: DateRangeFilter = {},
): Promise<TransporterDashboardAnalytics> {
  const range = parseDateRangeFilter(filterInput);

  const [
    metricsRows,
    reviewMetricsRows,
    deliveryTrend,
  ] = await Promise.all([
    sequelize.query(
      `SELECT
         COUNT(*) AS total_deliveries,
         COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed,
         COUNT(CASE WHEN status IN ('assigned', 'accepted', 'picked_up', 'in_transit') THEN 1 END) AS pending,
         COUNT(CASE WHEN status = 'failed' THEN 1 END) AS failed,
         AVG(CASE WHEN status = 'completed' AND completed_at IS NOT NULL
           THEN EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600 END) AS avg_completion_hours
       FROM deliveries
       WHERE transporter_id = :transporterId
       AND created_at >= :start AND created_at <= :end`,
      {
        replacements: { transporterId: transporterUserId, start: range.start, end: range.end },
        type: QueryTypes.SELECT,
      },
    ),
    sequelize.query(
      `SELECT
         COALESCE(AVG(rating), 0) AS avg_rating,
         COUNT(*) AS total_reviews
       FROM reviews
       WHERE reviewed_user_id = :transporterId
       AND is_hidden = false`,
      { replacements: { transporterId: transporterUserId }, type: QueryTypes.SELECT },
    ),
    fetchTrend("deliveries", range, `transporter_id = '${transporterUserId}'`),
  ]);

  const metrics = metricsRows[0] as Record<string, string>;
  const reviewMetrics = reviewMetricsRows[0] as Record<string, string>;
  const totalDeliveries = safeNumber(metrics?.total_deliveries);
  const completedDeliveries = safeNumber(metrics?.completed);

  return {
    assigned_deliveries: safeNumber(metrics?.pending),
    completed_deliveries: completedDeliveries,
    pending_deliveries: safeNumber(metrics?.pending),
    failed_deliveries: safeNumber(metrics?.failed),
    delivery_success_rate: safePercentage(completedDeliveries, totalDeliveries),
    average_delivery_time: Math.round(
      safeNumber(metrics?.avg_completion_hours) * 10,
    ) / 10,
    recent_deliveries_trend: deliveryTrend,
    average_rating: safeNumber(reviewMetrics?.avg_rating) || null,
    total_reviews: safeNumber(reviewMetrics?.total_reviews),
  };
}
