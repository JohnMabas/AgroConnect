import { z } from "zod";

const PRICING_MODELS = ["commission", "agreed_margin", "fixed"] as const;
const AUTH_METHODS = ["verbal", "signature", "thumbprint", "witnessed", "other"] as const;

export const batchAllocationSchema = z.object({
  batch_id: z.string().uuid("batch_id must be a valid UUID."),
  quantity: z.number({ required_error: "quantity is required." }).positive("quantity must be positive."),
  agreed_price_per_unit: z.number().nonnegative().optional().nullable(),
  pricing_model: z.enum(PRICING_MODELS).optional().default("fixed"),
  cooperative_commission_per_unit: z.number().nonnegative().optional().nullable(),
  authorization_method: z.enum(AUTH_METHODS).optional().default("verbal"),
  authorization_notes: z.string().max(1000).optional().nullable(),
});

export const createCoopListingSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters.").max(300),
  description: z.string().max(5000).optional().nullable(),
  produce_name: z.string().min(2, "produce_name is required.").max(200),
  produce_category: z.string().max(100).optional().nullable(),
  variety: z.string().max(150).optional().nullable(),
  grade: z.string().max(100).optional().nullable(),
  price_per_unit: z.number({ required_error: "price_per_unit is required." }).nonnegative(),
  currency: z.string().toUpperCase().regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code.").default("NGN"),
  unit: z.string().min(1, "unit is required.").max(30),
  country: z.string().max(100).optional().nullable(),
  state_or_region: z.string().max(150).optional().nullable(),
  local_government_area: z.string().max(150).optional().nullable(),
  community: z.string().max(150).optional().nullable(),
  collection_location: z.string().max(500).optional().nullable(),
  harvest_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  available_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  packaging_description: z.string().max(200).optional().nullable(),
  batch_allocations: z.array(batchAllocationSchema).min(1, "At least one batch allocation is required."),
});

export type CreateCoopListingInput = z.infer<typeof createCoopListingSchema>;

export const listCoopListingsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  status: z.enum(["draft", "published", "paused", "sold_out", "closed", "expired"]).optional(),
});

export type ListCoopListingsQuery = z.infer<typeof listCoopListingsSchema>;
