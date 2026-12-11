import { randomBytes } from "node:crypto";
import {
  Op,
  QueryTypes,
  UniqueConstraintError,
  col,
  fn,
  type Includeable,
  type InferAttributes,
  type Transaction,
  type WhereOptions,
} from "sequelize";
import {
  Delivery,
  DeliveryHistory,
  DeliveryLocationPing,
  Order,
  OrderItem,
  TransporterProfile,
  User,
  sequelize,
} from "../../database/models/index.js";
import type { DeliveryStatus } from "../../database/models/delivery.model.js";
import type { OrderStatus } from "../../database/models/order.model.js";
import {
  compareDecimal,
  normalizeDecimal,
} from "../listings/decimal.js";
import { fromMinorUnits, toMinorUnits } from "../../utils/money.js";
import { syncOrderStatusForDelivery } from "../orders/orders.service.js";
import { transporterCoversLocation } from "../transporters/transporters.service.js";
import { recordAdminAudit } from "../admin/admin.audit.js";
import type {
  CreateDeliveryInput,
  DeclineDeliveryInput,
  ListDeliveriesQuery,
  ReportDeliveryProblemInput,
  UpdateDeliveryLocationInput,
  UpdateDeliveryStatusInput,
} from "./deliveries.validation.js";
import type {
  DeliveryData,
  DeliveryHistoryData,
  DeliveryHistoryEventData,
  DeliveryLocationData,
  DeliveryLocationHistoryData,
  DeliveryLocationPingData,
  DeliveryOrderSummary,
  DeliverySummaryData,
  MyDeliveryStats,
  PaginatedDeliveries,
  UpdateDeliveryLocationResult,
} from "./deliveries.types.js";
import type { TransporterProfileData } from "../transporters/transporters.types.js";

const QUANTITY_SCALE = 3;
const ELIGIBLE_ORDER_STATUSES: OrderStatus[] = [
  "paid",
  "processing",
  "ready_for_delivery",
];
const ASSIGNMENT_ACCEPTANCE_WINDOW_MS = 24 * 60 * 60 * 1000;
const TERMINAL_DELIVERY_STATUSES: DeliveryStatus[] = [
  "completed",
  "cancelled",
  "failed",
];
const TRACKABLE_DELIVERY_STATUSES: DeliveryStatus[] = [
  "accepted",
  "picked_up",
  "in_transit",
];
const LOCATION_HISTORY_LIMIT = 50;
const ALL_DELIVERY_STATUSES: DeliveryStatus[] = [
  "pending",
  "assigned",
  "accepted",
  "picked_up",
  "in_transit",
  "delivered",
  "completed",
  "cancelled",
  "failed",
];

type DeliveryRow = Delivery & {
  order?: Order;
  buyer?: User;
  farmer?: User;
  transporter?: User;
  creator?: User;
};

function serviceError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function nullableDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizePlace(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function buildDeliveryReference(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `DLV-${date}-${randomBytes(5).toString("hex").toUpperCase()}`;
}

const deliveryIncludes: Includeable[] = [
  {
    model: Order,
    as: "order",
    attributes: [
      "id",
      "order_number",
      "status",
      "payment_status",
      "quantity",
      "unit",
      "total_amount",
      "currency",
      "delivery_location",
      "delivery_date",
    ],
  },
  {
    model: User,
    as: "buyer",
    attributes: ["id", "display_name"],
  },
  {
    model: User,
    as: "farmer",
    attributes: ["id", "display_name"],
  },
  {
    model: User,
    as: "transporter",
    attributes: ["id", "display_name"],
  },
];

function buildOrderSummary(row: Order): DeliveryOrderSummary {
  return {
    id: row.id,
    order_number: row.order_number,
    status: row.status ?? "pending_payment",
    payment_status: row.payment_status ?? "pending",
    quantity: Number(row.quantity),
    unit: row.unit,
    total_amount: Number(row.total_amount),
    currency: row.currency ?? "NGN",
    delivery_location: row.delivery_location ?? null,
    delivery_date: row.delivery_date ?? null,
  };
}

function buildDeliveryData(row: DeliveryRow): DeliveryData {
  const feeMinor = Number(row.delivery_fee_minor ?? 0);
  const currency = row.currency ?? "NGN";

  return {
    id: row.id,
    delivery_reference: row.delivery_reference,
    order_id: row.order_id,
    farmer_id: row.farmer_id,
    buyer_id: row.buyer_id,
    transporter_id: row.transporter_id ?? null,
    pickup_location: row.pickup_location,
    delivery_location: row.delivery_location,
    pickup_latitude: nullableNumber(row.pickup_latitude),
    pickup_longitude: nullableNumber(row.pickup_longitude),
    delivery_latitude: nullableNumber(row.delivery_latitude),
    delivery_longitude: nullableNumber(row.delivery_longitude),
    current_latitude: nullableNumber(row.current_latitude),
    current_longitude: nullableNumber(row.current_longitude),
    current_location_accuracy_meters: nullableNumber(
      row.current_location_accuracy_meters,
    ),
    current_location_recorded_at: nullableDate(
      row.current_location_recorded_at,
    ),
    produce_description: row.produce_description,
    quantity: Number(row.quantity),
    unit: row.unit,
    expected_pickup_date: row.expected_pickup_date,
    expected_delivery_date: row.expected_delivery_date,
    delivery_fee_minor: feeMinor,
    delivery_fee: fromMinorUnits(feeMinor, currency),
    currency,
    additional_instructions: row.additional_instructions ?? null,
    status: (row.status ?? "pending") as DeliveryStatus,
    created_by_user_id: row.created_by_user_id ?? null,
    assigned_at: row.assigned_at ?? null,
    accepted_at: row.accepted_at ?? null,
    picked_up_at: row.picked_up_at ?? null,
    delivered_at: row.delivered_at ?? null,
    completed_at: row.completed_at ?? null,
    cancelled_at: row.cancelled_at ?? null,
    failed_at: row.failed_at ?? null,
    cancellation_reason: row.cancellation_reason ?? null,
    failure_reason: row.failure_reason ?? null,
    order: row.order ? buildOrderSummary(row.order) : undefined,
    buyer: row.buyer
      ? { id: row.buyer.id, display_name: row.buyer.display_name ?? null }
      : undefined,
    farmer: row.farmer
      ? { id: row.farmer.id, display_name: row.farmer.display_name ?? null }
      : undefined,
    transporter: row.transporter
      ? {
          id: row.transporter.id,
          display_name: row.transporter.display_name ?? null,
        }
      : undefined,
    created_at: row.created_at!,
    updated_at: row.updated_at!,
  };
}

function buildDeliveryLocationData(
  delivery: Delivery,
): DeliveryLocationData {
  const status = (delivery.status ?? "pending") as DeliveryStatus;
  const latitude = nullableNumber(delivery.current_latitude);
  const longitude = nullableNumber(delivery.current_longitude);

  return {
    delivery_id: delivery.id,
    status,
    current_location:
      latitude !== null && longitude !== null
        ? {
            latitude,
            longitude,
            accuracy_meters: nullableNumber(
              delivery.current_location_accuracy_meters,
            ),
            recorded_at: nullableDate(delivery.current_location_recorded_at),
          }
        : null,
    shareable: TRACKABLE_DELIVERY_STATUSES.includes(status),
  };
}

function buildDeliveryLocationPingData(
  row: DeliveryLocationPing,
): DeliveryLocationPingData {
  return {
    id: row.id,
    delivery_id: row.delivery_id,
    reporter_user_id: row.reporter_user_id,
    latitude: nullableNumber(row.latitude)!,
    longitude: nullableNumber(row.longitude)!,
    accuracy_meters: nullableNumber(row.accuracy_meters),
    recorded_at: nullableDate(row.recorded_at)!,
    created_at: nullableDate(row.created_at)!,
  };
}

function buildHistoryEventData(row: DeliveryHistory): DeliveryHistoryEventData {
  return {
    id: row.id,
    delivery_id: row.delivery_id,
    actor_user_id: row.actor_user_id ?? null,
    action: row.action,
    previous_status: row.previous_status ?? null,
    new_status: row.new_status ?? null,
    description: row.description ?? null,
    location: row.location ?? null,
    metadata: (row.metadata as Record<string, unknown> | null) ?? null,
    created_at: row.created_at!,
  };
}

async function recordDeliveryEvent(
  deliveryId: string,
  action: string,
  actorUserId: string | null,
  previousStatus: string | null,
  newStatus: string | null,
  description: string | null,
  location: string | null,
  metadata: Record<string, unknown> | null,
  transaction: Transaction,
): Promise<DeliveryHistory> {
  return DeliveryHistory.create(
    {
      delivery_id: deliveryId,
      actor_user_id: actorUserId,
      action,
      previous_status: previousStatus,
      new_status: newStatus,
      description,
      location,
      metadata,
    },
    { transaction },
  );
}

async function loadDeliveryRow(
  id: string,
  transaction?: Transaction,
): Promise<DeliveryRow> {
  const row = (await Delivery.findByPk(id, {
    include: deliveryIncludes,
    transaction,
  })) as DeliveryRow | null;
  if (!row) {
    throw serviceError("Delivery not found.", "NOT_FOUND");
  }
  return row;
}

async function canManageCooperativeOrder(userId: string, order: any): Promise<boolean> {
  const isCoopOrder = (order as any)?.seller_type === "COOPERATIVE" || !!(order as any)?.cooperative_id;
  if (!isCoopOrder || !(order as any)?.cooperative_id) return false;
  const { assertCoopPermission } = await import("../cooperative-staff/cooperative-staff.permissions.service.js");
  try {
    await assertCoopPermission(userId, (order as any).cooperative_id, "marketplace.orders.manage");
    return true;
  } catch {
    return false;
  }
}

async function assertCanView(
  delivery: Delivery,
  userId: string,
  roles: string[],
): Promise<void> {
  if (roles.includes("admin")) {
    return;
  }
  if (
    delivery.buyer_id === userId ||
    delivery.farmer_id === userId ||
    delivery.transporter_id === userId ||
    delivery.created_by_user_id === userId
  ) {
    return;
  }
  const order = await Order.findByPk(delivery.order_id);
  if (order && await canManageCooperativeOrder(userId, order)) return;
  throw serviceError("Delivery not found.", "NOT_FOUND");
}

function resolveFeeMinor(amount: number, currency: string): number {
  try {
    return toMinorUnits(amount, currency);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "INVALID_CURRENCY") {
      throw serviceError(
        `Currency ${currency} is not supported for delivery fees.`,
        "INVALID_OPERATION",
      );
    }
    throw serviceError(
      "Delivery fee is invalid. Provide a positive amount within range.",
      "INVALID_OPERATION",
    );
  }
}

export async function createDelivery(
  userId: string,
  input: CreateDeliveryInput,
): Promise<DeliveryData> {
  let deliveryId: string;

  try {
    deliveryId = await sequelize.transaction(async (transaction) => {
      const order = await Order.findByPk(input.order_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!order) {
        throw serviceError("Order not found.", "NOT_FOUND");
      }
      const isCoopOrder = (order as any).seller_type === "COOPERATIVE" || !!(order as any).cooperative_id;
      let canManage = order.buyer_id === userId || order.farmer_id === userId;
      if (!canManage && isCoopOrder && (order as any).cooperative_id) {
        const { assertCoopPermission } = await import("../cooperative-staff/cooperative-staff.permissions.service.js");
        try {
          await assertCoopPermission(userId, (order as any).cooperative_id, "marketplace.orders.manage");
          canManage = true;
        } catch {
          canManage = false;
        }
      }
      if (!canManage) {
        throw serviceError(
          "Only the buyer, farmer, or authorized cooperative staff can create a delivery request for this order.",
          "FORBIDDEN",
        );
      }

      const orderStatus = (order.status ?? "pending_payment") as OrderStatus;
      if (!ELIGIBLE_ORDER_STATUSES.includes(orderStatus)) {
        throw serviceError(
          `A delivery cannot be created for an order in ${orderStatus} status.`,
          "INVALID_OPERATION",
        );
      }
      if (order.payment_status !== "paid") {
        throw serviceError(
          "A delivery can only be created for a paid order.",
          "INVALID_OPERATION",
        );
      }

      const existing = await Delivery.findOne({
        where: {
          order_id: order.id,
          status: { [Op.notIn]: ["cancelled", "failed"] },
        },
        transaction,
      });
      if (existing) {
        throw serviceError(
          "An active delivery already exists for this order.",
          "CONFLICT",
        );
      }

      const orderQuantity = normalizeDecimal(order.quantity, QUANTITY_SCALE);
      if (input.quantity !== undefined) {
        if (
          compareDecimal(input.quantity, orderQuantity, QUANTITY_SCALE) !== 0
        ) {
          throw serviceError(
            "The delivery quantity must match the order quantity.",
            "INVALID_OPERATION",
          );
        }
      }
      if (input.unit !== undefined && input.unit !== order.unit) {
        throw serviceError(
          "The delivery unit must match the order unit.",
          "INVALID_OPERATION",
        );
      }

      const orderCurrency = (order.currency ?? "NGN").toUpperCase();
      if (input.currency !== undefined) {
        const requestedCurrency = input.currency.toUpperCase();
        if (requestedCurrency !== orderCurrency) {
          throw serviceError(
            "The delivery fee currency must match the order currency.",
            "INVALID_OPERATION",
          );
        }
      }

      const orderLocation = order.delivery_location?.trim() ?? "";
      const requestedLocation = input.delivery_location?.trim() ?? "";
      if (
        orderLocation !== "" &&
        requestedLocation !== "" &&
        normalizePlace(orderLocation) !== normalizePlace(requestedLocation)
      ) {
        throw serviceError(
          "The delivery location must match the order's delivery location.",
          "INVALID_OPERATION",
        );
      }
      const deliveryLocation = orderLocation || requestedLocation;
      if (deliveryLocation === "") {
        throw serviceError(
          "A delivery location is required. Provide one or set it on the order.",
          "INVALID_OPERATION",
        );
      }

      const orderDeliveryDate = order.delivery_date ?? null;
      if (
        orderDeliveryDate &&
        input.expected_delivery_date !== orderDeliveryDate
      ) {
        throw serviceError(
          "The expected delivery date must match the order's delivery date.",
          "INVALID_OPERATION",
        );
      }
      const expectedDeliveryDate =
        orderDeliveryDate ?? input.expected_delivery_date;
      if (expectedDeliveryDate < input.expected_pickup_date) {
        throw serviceError(
          "Expected delivery date cannot be before the pickup date.",
          "INVALID_OPERATION",
        );
      }

      const deliveryFeeMinor = resolveFeeMinor(
        input.delivery_fee,
        orderCurrency,
      );

      const item = await OrderItem.findOne({
        where: { order_id: order.id },
        transaction,
      });
      const produceDescription =
        input.produce_description?.trim() ||
        item?.title ||
        `Produce for order ${order.order_number}`;

      let transporterId: string | null = null;
      let initialStatus: DeliveryStatus = "pending";
      let assignedAt: Date | null = null;
      if (input.transporter_id) {
        const transporterUser = await User.findByPk(input.transporter_id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!transporterUser || transporterUser.status !== "active") {
          throw serviceError("Selected transporter is not available.", "INVALID_OPERATION");
        }
        const profile = await TransporterProfile.findOne({ where: { user_id: input.transporter_id }, transaction, lock: transaction.LOCK.UPDATE });
        if (!profile || profile.approval_status !== "approved" || profile.availability_status !== "available") {
          throw serviceError("Selected transporter is not approved and available.", "INVALID_OPERATION");
        }
        if (!transporterCoversLocation(profile.coverage_areas, deliveryLocation)) {
          throw serviceError("Selected transporter does not cover the delivery location.", "INVALID_OPERATION");
        }
        // Prevent conflicting active assignment.
        const active = await Delivery.findOne({
          where: { transporter_id: input.transporter_id, status: { [Op.in]: ["assigned", "accepted", "picked_up", "in_transit"] } },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (active) {
          throw serviceError("Selected transporter already has an active delivery assignment.", "INVALID_OPERATION");
        }
        transporterId = input.transporter_id;
        initialStatus = "assigned";
        assignedAt = new Date();
      }

      const delivery = await Delivery.create(
        {
          delivery_reference: buildDeliveryReference(),
          order_id: order.id,
          farmer_id: order.farmer_id,
          buyer_id: order.buyer_id,
          transporter_id: transporterId,
          pickup_location: input.pickup_location,
          delivery_location: deliveryLocation,
          pickup_latitude: input.pickup_latitude ?? null,
          pickup_longitude: input.pickup_longitude ?? null,
          delivery_latitude: input.delivery_latitude ?? null,
          delivery_longitude: input.delivery_longitude ?? null,
          produce_description: produceDescription,
          quantity: orderQuantity as unknown as number,
          unit: order.unit,
          expected_pickup_date: input.expected_pickup_date,
          expected_delivery_date: expectedDeliveryDate,
          delivery_fee_minor: deliveryFeeMinor,
          currency: orderCurrency,
          additional_instructions:
            input.additional_instructions?.trim() || null,
          status: initialStatus,
          created_by_user_id: userId,
          assigned_at: assignedAt,
        },
        { transaction },
      );

      await recordDeliveryEvent(
        delivery.id,
        "created",
        userId,
        null,
        initialStatus,
        transporterId ? "Delivery request created and transporter selected." : "Delivery request created.",
        input.pickup_location,
        {
          order_id: order.id,
          delivery_fee_minor: deliveryFeeMinor,
          currency: orderCurrency,
          transporter_id: transporterId,
        },
        transaction,
      );

      await syncOrderStatusForDelivery(
        order.id,
        "processing",
        userId,
        delivery.id,
        transaction,
      );

      return delivery.id;
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw serviceError(
        "An active delivery already exists for this order.",
        "CONFLICT",
      );
    }
    throw error;
  }

  return buildDeliveryData(await loadDeliveryRow(deliveryId));
}

export async function listDeliveries(
  userId: string,
  roles: string[],
  filters: ListDeliveriesQuery,
): Promise<PaginatedDeliveries> {
  const clauses: WhereOptions[] = [];
  if (!roles.includes("admin")) {
    const coopOrderIds = await sequelize.query<{ id: string }>(
      `SELECT d.id
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       JOIN cooperative_staff cs ON cs.cooperative_id = o.cooperative_id
       WHERE cs.user_id = :userId AND cs.status = 'active' AND o.cooperative_id IS NOT NULL`,
      { replacements: { userId }, type: QueryTypes.SELECT }
    ).catch(() => [] as { id: string }[]);
    const coopDeliveryIds = coopOrderIds.map((r) => r.id);
    const ors: any[] = [
      { buyer_id: userId },
      { farmer_id: userId },
      { transporter_id: userId },
      { created_by_user_id: userId },
    ];
    if (coopDeliveryIds.length > 0) ors.push({ id: { [Op.in]: coopDeliveryIds } });
    clauses.push({ [Op.or]: ors });
  }
  if (filters.status) clauses.push({ status: filters.status });
  if (filters.order_id) clauses.push({ order_id: filters.order_id });
  if (filters.q) {
    const term = `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`;
    clauses.push({
      [Op.or]: [
        { delivery_reference: { [Op.iLike]: term } },
        { "$order.order_number$": { [Op.iLike]: term } },
      ],
    });
  }
  const where: WhereOptions = clauses.length > 0 ? { [Op.and]: clauses } : {};

  const { rows, count } = await Delivery.findAndCountAll({
    where,
    include: deliveryIncludes,
    order: [
      ["created_at", filters.sort === "oldest" ? "ASC" : "DESC"],
      ["id", "ASC"],
    ],
    limit: filters.limit,
    offset: (filters.page - 1) * filters.limit,
    distinct: true,
  });

  const total = Number(count);
  return {
    deliveries: (rows as DeliveryRow[]).map(buildDeliveryData),
    total,
    page: filters.page,
    limit: filters.limit,
    total_pages: Math.ceil(total / filters.limit),
  };
}

export async function listMyDeliveries(
  userId: string,
  filters: ListDeliveriesQuery,
): Promise<PaginatedDeliveries> {
  const clauses: WhereOptions[] = [{ transporter_id: userId }];
  if (filters.status) clauses.push({ status: filters.status });
  if (filters.order_id) clauses.push({ order_id: filters.order_id });
  if (filters.q) {
    const term = `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`;
    clauses.push({
      [Op.or]: [
        { delivery_reference: { [Op.iLike]: term } },
        { "$order.order_number$": { [Op.iLike]: term } },
      ],
    });
  }
  const where: WhereOptions = { [Op.and]: clauses };

  const { rows, count } = await Delivery.findAndCountAll({
    where,
    include: deliveryIncludes,
    order: [
      ["created_at", filters.sort === "oldest" ? "ASC" : "DESC"],
      ["id", "ASC"],
    ],
    limit: filters.limit,
    offset: (filters.page - 1) * filters.limit,
    distinct: true,
  });

  const total = Number(count);
  return {
    deliveries: (rows as DeliveryRow[]).map(buildDeliveryData),
    total,
    page: filters.page,
    limit: filters.limit,
    total_pages: Math.ceil(total / filters.limit),
  };
}

/**
 * Aggregate dashboard statistics for the authenticated transporter in a
 * single query, so the dashboard never has to run one count per status.
 */
export async function getMyDeliveryStats(
  userId: string,
): Promise<MyDeliveryStats> {
  const [row] = (await sequelize.query(
    `SELECT
       COUNT(*)::int AS total_deliveries,
       COUNT(CASE WHEN status = 'assigned' THEN 1 END)::int AS awaiting_acceptance,
       COUNT(CASE WHEN status = 'accepted' THEN 1 END)::int AS accepted,
       COUNT(CASE WHEN status IN ('picked_up', 'in_transit') THEN 1 END)::int AS active,
       COUNT(CASE WHEN status = 'completed' THEN 1 END)::int AS completed,
       COUNT(CASE WHEN status = 'failed' THEN 1 END)::int AS failed,
       COUNT(CASE WHEN status = 'cancelled' THEN 1 END)::int AS cancelled
     FROM deliveries
     WHERE transporter_id = :userId`,
    {
      replacements: { userId },
      type: QueryTypes.SELECT,
    },
  )) as Array<Record<string, string | number | null>>;

  const earningsRows = (await sequelize.query(
    `SELECT
       currency,
       COALESCE(SUM(delivery_fee_minor), 0)::double precision AS amount_minor
     FROM deliveries
     WHERE transporter_id = :userId
       AND status = 'completed'
     GROUP BY currency`,
    {
      replacements: { userId },
      type: QueryTypes.SELECT,
    },
  )) as Array<{ currency: string; amount_minor: string | number }>;

  return {
    total_deliveries: Number(row?.total_deliveries ?? 0),
    awaiting_acceptance: Number(row?.awaiting_acceptance ?? 0),
    accepted: Number(row?.accepted ?? 0),
    active: Number(row?.active ?? 0),
    completed: Number(row?.completed ?? 0),
    failed: Number(row?.failed ?? 0),
    cancelled: Number(row?.cancelled ?? 0),
    earnings: earningsRows.map((entry) => ({
      currency: String(entry.currency),
      amount_minor: Number(entry.amount_minor ?? 0),
    })),
  };
}

/**
 * Administrative overview of every delivery in the system. Restricted to
 * administrators by the route layer.
 */
export async function getDeliverySummary(): Promise<DeliverySummaryData> {
  const rows = (await Delivery.findAll({
    attributes: ["status", [fn("COUNT", col("id")), "count"]],
    group: ["status"],
    raw: true,
  })) as unknown as Array<{ status: string | null; count: string | number }>;

  const byStatus = Object.fromEntries(
    ALL_DELIVERY_STATUSES.map((status) => [status, 0]),
  ) as Record<DeliveryStatus, number>;

  let total = 0;
  for (const row of rows) {
    const status = (row.status ?? "pending") as DeliveryStatus;
    const count = Number(row.count) || 0;
    if (!(status in byStatus)) byStatus[status] = 0;
    byStatus[status] += count;
    total += count;
  }

  return {
    total,
    active: byStatus.accepted + byStatus.picked_up + byStatus.in_transit,
    by_status: byStatus,
  };
}

export async function getDeliveryById(
  userId: string,
  roles: string[],
  id: string,
): Promise<DeliveryData> {
  const row = await loadDeliveryRow(id);
  assertCanView(row, userId, roles);
  return buildDeliveryData(row);
}


function buildTransporterProfileData(row: any): TransporterProfileData {
  return {
    id: row.id,
    user_id: row.user_id,
    business_name: row.business_name,
    contact_phone: row.contact_phone ?? null,
    operating_location: row.operating_location ?? null,
    coverage_areas: row.coverage_areas ?? [],
    vehicle_type: row.vehicle_type ?? null,
    vehicle_registration_number: row.vehicle_registration_number ?? null,
    vehicle_capacity: row.vehicle_capacity ?? null,
    produce_types: row.produce_types ?? [],
    availability_status: row.availability_status,
    approval_status: row.approval_status,
    approved_by_user_id: row.approved_by_user_id ?? null,
    approved_at: row.approved_at ?? null,
    suspended_reason: row.suspended_reason ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user: row.user ? { id: row.user.id, display_name: row.user.display_name ?? null, status: row.user.status } : undefined,
  } as TransporterProfileData;
}
export async function listAvailableTransportersForOrder(
  userId: string,
  roles: string[],
  orderId: string,
): Promise<TransporterProfileData[]> {
  const order = await Order.findByPk(orderId);
  if (!order) throw serviceError("Order not found.", "NOT_FOUND");
  const isAdmin = roles.includes("admin");
  const isParty = order.buyer_id === userId || order.farmer_id === userId;
  const coopOk = !isAdmin && !isParty ? await canManageCooperativeOrder(userId, order) : false;
  if (!isAdmin && !isParty && !coopOk) {
    throw serviceError("You do not have permission to view transporters for this order.", "FORBIDDEN");
  }
  const orderStatus = (order.status ?? "pending_payment") as OrderStatus;
  if (!ELIGIBLE_ORDER_STATUSES.includes(orderStatus) || order.payment_status !== "paid") {
    return [];
  }
  const deliveryLocation = order.delivery_location ?? "";
  const rows = (await TransporterProfile.findAll({
    where: { approval_status: "approved", availability_status: "available" },
    include: [{ model: User, as: "user", attributes: ["id", "display_name", "status"], required: true, where: { status: "active" } }],
    order: [["created_at", "DESC"], ["id", "ASC"]],
  })) as any[];
  // exclude transporters with conflicting active assignment
  const transporterIds = rows.map((r) => r.user_id).filter(Boolean);
  const busy = transporterIds.length ? await Delivery.findAll({
    where: { transporter_id: { [Op.in]: transporterIds }, status: { [Op.in]: ["assigned", "accepted", "picked_up", "in_transit"] } },
    attributes: ["transporter_id"],
    raw: true,
  }) as any[] : [];
  const busySet = new Set(busy.map((b) => b.transporter_id));
  return rows
    .filter((r) => !busySet.has(r.user_id))
    .filter((r) => !deliveryLocation || transporterCoversLocation(r.coverage_areas, deliveryLocation))
    .map((r) => buildTransporterProfileData(r));
}

export async function getOrderDelivery(
  userId: string,
  roles: string[],
  orderId: string,
): Promise<DeliveryData> {
  const order = await Order.findByPk(orderId);
  if (!order) {
    throw serviceError("Order not found.", "NOT_FOUND");
  }

  const isParticipant =
    order.buyer_id === userId || order.farmer_id === userId;
  const coopOk = await canManageCooperativeOrder(userId, order);
  const delivery = (await Delivery.findOne({
    where: { order_id: orderId },
    include: deliveryIncludes,
    order: [
      ["created_at", "DESC"],
      ["id", "ASC"],
    ],
  })) as DeliveryRow | null;

  if (!delivery) {
    throw serviceError("No delivery exists for this order.", "NOT_FOUND");
  }

  const isAdmin = roles.includes("admin");
  const isTransporter = delivery.transporter_id === userId;
  if (!isAdmin && !isParticipant && !isTransporter && !coopOk) {
    throw serviceError("Delivery not found.", "NOT_FOUND");
  }

  return buildDeliveryData(delivery);
}

export async function getDeliveryHistory(
  userId: string,
  roles: string[],
  id: string,
): Promise<DeliveryHistoryData> {
  const delivery = await Delivery.findByPk(id);
  if (!delivery) {
    throw serviceError("Delivery not found.", "NOT_FOUND");
  }
  await assertCanView(delivery, userId, roles);

  const events = await DeliveryHistory.findAll({
    where: { delivery_id: id },
    order: [
      ["created_at", "ASC"],
      ["id", "ASC"],
    ],
  });

  return {
    delivery_id: id,
    events: events.map(buildHistoryEventData),
  };
}

export async function assignTransporter(
  actorUserId: string,
  roles: string[],
  deliveryId: string,
  transporterId: string,
  reassign: boolean,
): Promise<DeliveryData> {
  const isAdmin = roles.includes("admin");

  let previousTransporterId: string | null = null;

  await sequelize.transaction(async (transaction) => {
    const delivery = await Delivery.findByPk(deliveryId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!delivery) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }

    if (!isAdmin) {
      const order = await Order.findByPk(delivery.order_id, { transaction });
      const isFarmerOwner = delivery.farmer_id === actorUserId || order?.farmer_id === actorUserId;
      const canCoopManage = order ? await canManageCooperativeOrder(actorUserId, order) : false;
      if (!isFarmerOwner && !canCoopManage) {
        throw serviceError("You do not have permission to assign a transporter for this delivery.", "FORBIDDEN");
      }
    }

    const currentStatus = (delivery.status ?? "pending") as DeliveryStatus;
    if (TERMINAL_DELIVERY_STATUSES.includes(currentStatus)) {
      throw serviceError(
        `A delivery in ${currentStatus} status cannot be assigned.`,
        "INVALID_OPERATION",
      );
    }

    if (reassign) {
      if (
        delivery.transporter_id === null ||
        !["assigned", "accepted"].includes(currentStatus)
      ) {
        throw serviceError(
          "Only an assigned or accepted delivery can be reassigned.",
          "INVALID_OPERATION",
        );
      }
    } else if (currentStatus !== "pending") {
      throw serviceError(
        "Only a pending delivery can be assigned to a transporter.",
        "INVALID_OPERATION",
      );
    }

    const transporterUser = await User.findByPk(transporterId, { transaction });
    if (!transporterUser) {
      throw serviceError("Transporter not found.", "NOT_FOUND");
    }
    if (transporterUser.status !== "active") {
      throw serviceError(
        "The transporter account is not active.",
        "INVALID_OPERATION",
      );
    }

    const profile = await TransporterProfile.findOne({
      where: { user_id: transporterId },
      transaction,
    });
    if (!profile) {
      throw serviceError(
        "The selected user does not have a transporter profile.",
        "INVALID_OPERATION",
      );
    }
    if (profile.approval_status !== "approved") {
      throw serviceError(
        "Only an approved transporter can be assigned.",
        "INVALID_OPERATION",
      );
    }
    if (profile.availability_status !== "available") {
      throw serviceError(
        "The selected transporter is not available.",
        "INVALID_OPERATION",
      );
    }
    if (!transporterCoversLocation(profile.coverage_areas, delivery.delivery_location)) {
      throw serviceError(
        "The selected transporter does not cover the delivery location.",
        "INVALID_OPERATION",
      );
    }

    const active = await Delivery.findOne({
      where: { transporter_id: transporterId, id: { [Op.ne]: delivery.id }, status: { [Op.in]: ["assigned", "accepted", "picked_up", "in_transit"] } },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (active) {
      throw serviceError("Selected transporter already has an active delivery assignment.", "INVALID_OPERATION");
    }

    const previousStatus = currentStatus;
    previousTransporterId = delivery.transporter_id ?? null;

    await delivery.update(
      {
        transporter_id: transporterId,
        status: "assigned",
        assigned_at: new Date(),
        accepted_at: null,
      },
      { transaction },
    );

    await recordDeliveryEvent(
      delivery.id,
      reassign ? "reassigned" : "assigned",
      actorUserId,
      previousStatus,
      "assigned",
      reassign
        ? "Delivery reassigned to a new transporter."
        : "Delivery assigned to a transporter.",
      null,
      {
        transporter_id: transporterId,
        previous_transporter_id: previousTransporterId,
      },
      transaction,
    );
  });

  await recordAdminAudit({
    admin_user_id: actorUserId,
    action: reassign ? "delivery.reassign" : "delivery.assign",
    entity_type: "delivery",
    entity_id: deliveryId,
    result: "assigned",
    metadata: {
      transporter_id: transporterId,
      previous_transporter_id: previousTransporterId,
    },
  });

  return buildDeliveryData(await loadDeliveryRow(deliveryId));
}

export async function acceptDelivery(
  userId: string,
  deliveryId: string,
): Promise<DeliveryData> {
  await sequelize.transaction(async (transaction) => {
    const delivery = await Delivery.findByPk(deliveryId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!delivery) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }
    if (delivery.transporter_id !== userId) {
      throw serviceError(
        "Only the assigned transporter can accept this delivery.",
        "FORBIDDEN",
      );
    }
    if (delivery.status !== "assigned") {
      throw serviceError(
        `A delivery in ${delivery.status} status cannot be accepted.`,
        "INVALID_OPERATION",
      );
    }
    const assignedAt = delivery.assigned_at ? new Date(delivery.assigned_at).getTime() : null;
    if (assignedAt && Date.now() - assignedAt > ASSIGNMENT_ACCEPTANCE_WINDOW_MS) {
      throw serviceError(
        "This delivery assignment has expired. Please ask the seller to reassign a transporter.",
        "INVALID_OPERATION",
      );
    }

    await delivery.update(
      {
        status: "accepted",
        accepted_at: new Date(),
      },
      { transaction },
    );

    await recordDeliveryEvent(
      delivery.id,
      "accepted",
      userId,
      "assigned",
      "accepted",
      "Transporter accepted the delivery.",
      null,
      null,
      transaction,
    );

    await syncOrderStatusForDelivery(
      delivery.order_id,
      "ready_for_delivery",
      userId,
      delivery.id,
      transaction,
    );
  });

  return buildDeliveryData(await loadDeliveryRow(deliveryId));
}

export async function declineDelivery(
  userId: string,
  deliveryId: string,
  input: DeclineDeliveryInput,
): Promise<DeliveryData> {
  await sequelize.transaction(async (transaction) => {
    const delivery = await Delivery.findByPk(deliveryId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!delivery) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }
    if (delivery.transporter_id !== userId) {
      throw serviceError(
        "Only the assigned transporter can decline this delivery.",
        "FORBIDDEN",
      );
    }
    if (delivery.status !== "assigned") {
      throw serviceError(
        `A delivery in ${delivery.status} status cannot be declined.`,
        "INVALID_OPERATION",
      );
    }

    await delivery.update(
      {
        transporter_id: null,
        status: "pending",
        assigned_at: null,
        accepted_at: null,
      },
      { transaction },
    );

    await recordDeliveryEvent(
      delivery.id,
      "declined",
      userId,
      "assigned",
      "pending",
      input.reason
        ? `Transporter declined the delivery: ${input.reason}`
        : "Transporter declined the delivery.",
      null,
      input.reason ? { reason: input.reason } : null,
      transaction,
    );
  });

  return buildDeliveryData(await loadDeliveryRow(deliveryId));
}

const DELIVERY_PROBLEM_LABELS: Record<
  ReportDeliveryProblemInput["category"],
  string
> = {
  produce_not_received: "Produce not received",
  damaged_produce: "Damaged produce",
  wrong_quantity: "Wrong quantity",
  delayed_delivery: "Delayed delivery",
  transporter_misconduct: "Transporter misconduct",
  other: "Other delivery problem",
};

/**
 * Record a buyer or farmer delivery problem against the delivery history so
 * administrators can investigate it from the delivery record.
 */
export async function reportDeliveryProblem(
  userId: string,
  roles: string[],
  deliveryId: string,
  input: ReportDeliveryProblemInput,
): Promise<DeliveryHistoryEventData> {
  const delivery = await Delivery.findByPk(deliveryId);
  if (!delivery) {
    throw serviceError("Delivery not found.", "NOT_FOUND");
  }
  await assertCanView(delivery, userId, roles);

  const isParticipant =
    delivery.buyer_id === userId || delivery.farmer_id === userId;
  if (!isParticipant && !roles.includes("admin")) {
    throw serviceError(
      "Only the buyer or farmer for this delivery can report a problem.",
      "FORBIDDEN",
    );
  }

  return sequelize.transaction(async (transaction) => {
    const event = await recordDeliveryEvent(
      deliveryId,
      "problem_reported",
      userId,
      null,
      null,
      `${DELIVERY_PROBLEM_LABELS[input.category]}: ${input.description}`,
      null,
      { category: input.category, description: input.description },
      transaction,
    );
    return buildHistoryEventData(event);
  });
}

interface StatusTransitionRule {
  from: DeliveryStatus[];
  actors: Array<"transporter" | "buyer" | "farmer" | "admin">;
}

const STATUS_TRANSITIONS: Record<
  Exclude<UpdateDeliveryStatusInput["status"], "cancelled">,
  StatusTransitionRule
> = {
  picked_up: { from: ["accepted"], actors: ["transporter"] },
  in_transit: { from: ["picked_up"], actors: ["transporter"] },
  delivered: { from: ["in_transit"], actors: ["transporter"] },
  completed: { from: ["delivered"], actors: ["buyer", "admin"] },
  failed: {
    from: ["accepted", "picked_up", "in_transit"],
    actors: ["transporter", "admin"],
  },
};

const CANCELLATION_FROM_ADMIN: DeliveryStatus[] = [
  "pending",
  "assigned",
  "accepted",
  "picked_up",
  "in_transit",
];
const CANCELLATION_FROM_PARTICIPANT: DeliveryStatus[] = [
  "pending",
  "assigned",
  "accepted",
];

const ORDER_SYNC_TARGETS: Partial<
  Record<UpdateDeliveryStatusInput["status"], OrderStatus>
> = {
  in_transit: "in_transit",
  delivered: "delivered",
  completed: "completed",
};

export async function updateDeliveryStatus(
  userId: string,
  roles: string[],
  deliveryId: string,
  input: UpdateDeliveryStatusInput,
): Promise<DeliveryData> {
  const isAdminActor = roles.includes("admin");
  const auditStatus = input.status;
  const auditReason = input.reason?.trim() ?? null;

  await sequelize.transaction(async (transaction) => {
    const delivery = await Delivery.findByPk(deliveryId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!delivery) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }

    const isAdmin = roles.includes("admin");
    const isTransporter = delivery.transporter_id === userId;
    const isBuyer = delivery.buyer_id === userId;
    const isFarmer = delivery.farmer_id === userId;

    if (!isAdmin && !isTransporter && !isBuyer && !isFarmer) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }

    const previousStatus = (delivery.status ?? "pending") as DeliveryStatus;
    const targetStatus = input.status;

    if (targetStatus === "cancelled") {
      const allowedFrom = isAdmin
        ? CANCELLATION_FROM_ADMIN
        : CANCELLATION_FROM_PARTICIPANT;
      if (!allowedFrom.includes(previousStatus)) {
        throw serviceError(
          `A delivery in ${previousStatus} status cannot be cancelled.`,
          "INVALID_OPERATION",
        );
      }
      if (!isAdmin && !isBuyer && !isFarmer) {
        throw serviceError(
          "Only the buyer, farmer, or an administrator can cancel a delivery.",
          "FORBIDDEN",
        );
      }
    } else {
      const rule = STATUS_TRANSITIONS[targetStatus];
      if (!rule.from.includes(previousStatus)) {
        throw serviceError(
          `A delivery cannot move from ${previousStatus} to ${targetStatus}.`,
          "INVALID_OPERATION",
        );
      }
      const actorAllowed =
        (isAdmin && rule.actors.includes("admin")) ||
        (isTransporter && rule.actors.includes("transporter")) ||
        (isBuyer && rule.actors.includes("buyer")) ||
        (isFarmer && rule.actors.includes("farmer"));
      if (!actorAllowed) {
        throw serviceError(
          "You are not allowed to perform this delivery action.",
          "FORBIDDEN",
        );
      }
    }

    if (targetStatus === "failed") {
      const reason = input.reason?.trim();
      if (!reason) {
        throw serviceError(
          "A failure reason is required when marking a delivery failed.",
          "INVALID_OPERATION",
        );
      }
    }

    const now = new Date();
    const updates: Partial<InferAttributes<Delivery>> = {
      status: targetStatus,
    };
    if (targetStatus === "picked_up") updates.picked_up_at = now;
    if (targetStatus === "delivered") updates.delivered_at = now;
    if (targetStatus === "completed") updates.completed_at = now;
    if (targetStatus === "cancelled") {
      updates.cancelled_at = now;
      updates.cancellation_reason = input.reason?.trim() || null;
    }
    if (targetStatus === "failed") {
      updates.failed_at = now;
      updates.failure_reason = input.reason?.trim() ?? null;
    }

    await delivery.update(updates, { transaction });

    const action =
      targetStatus === "cancelled" ||
      targetStatus === "failed" ||
      targetStatus === "completed"
        ? targetStatus
        : "status_changed";
    const description =
      input.description?.trim() ||
      `Delivery status changed from ${previousStatus} to ${targetStatus}.`;

    await recordDeliveryEvent(
      delivery.id,
      action,
      userId,
      previousStatus,
      targetStatus,
      description,
      input.location?.trim() || null,
      input.reason ? { reason: input.reason.trim() } : null,
      transaction,
    );

    const orderSyncTarget = ORDER_SYNC_TARGETS[targetStatus];
    if (orderSyncTarget) {
      await syncOrderStatusForDelivery(
        delivery.order_id,
        orderSyncTarget,
        userId,
        delivery.id,
        transaction,
      );
    }
  });

  if (isAdminActor) {
    await recordAdminAudit({
      admin_user_id: userId,
      action: "delivery.status",
      entity_type: "delivery",
      entity_id: deliveryId,
      reason: auditReason,
      result: auditStatus,
      metadata: { status: auditStatus },
    });
  }

  return buildDeliveryData(await loadDeliveryRow(deliveryId));
}

export async function getDeliveryLocation(
  userId: string,
  roles: string[],
  deliveryId: string,
): Promise<DeliveryLocationData> {
  const delivery = await loadDeliveryRow(deliveryId);
  await assertCanView(delivery, userId, roles);
  return buildDeliveryLocationData(delivery);
}

export async function getDeliveryLocationHistory(
  userId: string,
  roles: string[],
  deliveryId: string,
): Promise<DeliveryLocationHistoryData> {
  const delivery = await loadDeliveryRow(deliveryId);
  await assertCanView(delivery, userId, roles);

  const pings = await DeliveryLocationPing.findAll({
    where: { delivery_id: deliveryId },
    order: [
      ["recorded_at", "DESC"],
      ["created_at", "DESC"],
    ],
    limit: LOCATION_HISTORY_LIMIT,
  });

  return {
    delivery_id: deliveryId,
    pings: pings.map(buildDeliveryLocationPingData),
  };
}

export async function updateDeliveryLocation(
  userId: string,
  deliveryId: string,
  input: UpdateDeliveryLocationInput,
): Promise<UpdateDeliveryLocationResult> {
  await sequelize.transaction(async (transaction) => {
    const delivery = await Delivery.findByPk(deliveryId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!delivery) {
      throw serviceError("Delivery not found.", "NOT_FOUND");
    }
    if (delivery.transporter_id !== userId) {
      throw serviceError(
        "Only the assigned transporter can share live location.",
        "FORBIDDEN",
      );
    }

    const status = (delivery.status ?? "pending") as DeliveryStatus;
    if (!TRACKABLE_DELIVERY_STATUSES.includes(status)) {
      throw serviceError(
        "Live location sharing is only available while the delivery is active.",
        "INVALID_OPERATION",
      );
    }

    const recordedAt = input.recorded_at ?? new Date();
    await delivery.update(
      {
        current_latitude: input.latitude,
        current_longitude: input.longitude,
        current_location_accuracy_meters: input.accuracy_meters ?? null,
        current_location_recorded_at: recordedAt,
      },
      { transaction },
    );

    await DeliveryLocationPing.create(
      {
        delivery_id: deliveryId,
        reporter_user_id: userId,
        latitude: input.latitude,
        longitude: input.longitude,
        accuracy_meters: input.accuracy_meters ?? null,
        recorded_at: recordedAt,
      },
      { transaction },
    );
  });

  const deliveryRow = await loadDeliveryRow(deliveryId);
  return {
    delivery: buildDeliveryData(deliveryRow),
    location: buildDeliveryLocationData(deliveryRow),
  };
}
