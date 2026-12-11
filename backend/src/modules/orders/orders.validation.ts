import { z } from "zod";
export const RESERVATION_STATUSES = ["active","released","expired","consumed","void"] as const;

export const ORDER_STATUSES = [
  "pending_payment","paid","processing","ready_for_delivery","in_transit","delivered","completed","cancelled","refunded","payment_failed"
] as const;
export const ORDER_PAYMENT_STATUSES = ["pending","paid","failed","refunded","partially_refunded"] as const;

const positiveInt = z.coerce.number().int().positive();

export const createOrderSchema = z.object({
  offer_id: z.string().uuid(),
});

export const listOrdersSchema = z.object({
  page: positiveInt.default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  status: z.enum(ORDER_STATUSES).optional(),
  payment_status: z.enum(ORDER_PAYMENT_STATUSES).optional(),
  role: z.enum(["buyer", "farmer", "cooperative", "all"]).default("all"),
  cooperative_id: z.string().uuid().optional(),
  listing_id: z.string().uuid().optional(),
  offer_id: z.string().uuid().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "processing",
    "ready_for_delivery",
    "in_transit",
    "delivered",
    "completed",
  ]),
  note: z.string().trim().max(2000).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3).max(2000),
});

export const listReservationsSchema = z.object({
  page: positiveInt.default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(RESERVATION_STATUSES).optional(),
  order_id: z.string().uuid().optional(),
  listing_id: z.string().uuid().optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type ListReservationsQuery = z.infer<typeof listReservationsSchema>;


export const ListOrdersQuerySchema = listOrdersSchema;
export const OrderIdSchema = z.string().uuid();
export const UpdateOrderStatusSchema = updateOrderStatusSchema;
export const CancelOrderSchema = cancelOrderSchema;
export const ListReservationsQuerySchema = listReservationsSchema;
export const CreateOrderSchema = createOrderSchema;
export const InitializePaymentSchema = z.object({ order_id: z.string().uuid(), callback_url: z.string().url().optional() });
export const PaymentReferenceSchema = z.string().min(1);
export const RefundRequestSchema = z.object({ amount: z.number().positive().optional(), reason: z.string().trim().max(2000).optional() });
export type InitializePaymentInput = z.infer<typeof InitializePaymentSchema>;
export type RefundRequestInput = z.infer<typeof RefundRequestSchema>;
