import type { Request, Response } from "express";
import {
  createCoopListingSchema,
  listCoopListingsSchema,
} from "./cooperative-listings.validation.js";
import {
  createCooperativeListing,
  publishCooperativeListing,
  pauseCooperativeListing,
  archiveCooperativeListing,
  listCooperativeListings,
  getCooperativeListingDetail,
} from "./cooperative-listings.service.js";

function sendError(res: Response, status: number, message: string, errors?: Array<{ field: string; message: string }>): void {
  res.status(status).json({ success: false, error: { message }, errors });
}

function p(req: Request, key: string): string {
  return req.params[key] as string;
}

function zodErrors(error: { errors: Array<{ path: Array<string | number>; message: string }> }) {
  return error.errors.map((e) => ({ field: String(e.path[0] ?? ""), message: e.message }));
}

function handleErr(res: Response, err: unknown): void {
  const e = err as { code?: string; message?: string; status?: number };
  const statusMap: Record<string, number> = {
    NOT_FOUND: 404,
    FORBIDDEN: 403,
    COOP_NOT_APPROVED: 422,
    BATCH_NOT_FOUND: 404,
    UNVERIFIED_BATCH: 422,
    INSUFFICIENT_STOCK: 422,
    FARMER_NOT_FOUND: 404,
    AUTHORIZATION_MISSING: 422,
    INVALID_STATUS: 422,
    VALIDATION_ERROR: 400,
    CONFIG_ERROR: 500,
  };
  sendError(res, e.status ?? statusMap[e.code ?? ""] ?? 500, e.message ?? "Internal server error.");
}

export async function createCoopListingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = createCoopListingSchema.safeParse(req.body);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const listing = await createCooperativeListing(userId, coopId, parsed.data);
    res.status(201).json({
      success: true,
      message: "Cooperative listing created as draft.",
      data: { listing_id: listing.id, status: listing.status, title: listing.title },
    });
  } catch (err) { handleErr(res, err); }
}

export async function publishCoopListingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, listingId } = req.params as { id: string; listingId: string };
    const listing = await publishCooperativeListing(userId, coopId, listingId);
    res.json({ success: true, message: "Listing published.", data: { listing_id: listing.id, status: listing.status } });
  } catch (err) { handleErr(res, err); }
}

export async function pauseCoopListingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, listingId } = req.params as { id: string; listingId: string };
    const listing = await pauseCooperativeListing(userId, coopId, listingId);
    res.json({ success: true, message: "Listing paused.", data: { listing_id: listing.id, status: listing.status } });
  } catch (err) { handleErr(res, err); }
}

export async function archiveCoopListingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, listingId } = req.params as { id: string; listingId: string };
    const listing = await archiveCooperativeListing(userId, coopId, listingId);
    res.json({ success: true, message: "Listing archived. Inventory released.", data: { listing_id: listing.id, status: listing.status } });
  } catch (err) { handleErr(res, err); }
}

export async function listCoopListingsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const coopId = p(req, "id");
    const parsed = listCoopListingsSchema.safeParse(req.query);
    if (!parsed.success) { sendError(res, 400, "Validation failed.", zodErrors(parsed.error)); return; }

    const { rows, count } = await listCooperativeListings(userId, coopId, parsed.data);
    res.json({
      success: true,
      message: "Cooperative listings retrieved.",
      data: {
        listings: rows.map((l) => ({
          id: l.id,
          title: l.title,
          produce_name: l.title,
          price_per_unit: l.price_per_unit,
          currency: l.currency,
          available_quantity: l.available_quantity,
          unit: l.unit,
          status: l.status,
          seller_type: l.seller_type,
          state_or_region: l.state_or_region,
          created_at: l.created_at,
          updated_at: l.updated_at,
        })),
        pagination: {
          page: parsed.data.page,
          limit: parsed.data.limit,
          total: count,
          total_pages: Math.ceil(count / parsed.data.limit),
        },
      },
    });
  } catch (err) { handleErr(res, err); }
}

export async function getCoopListingDetailHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.sub;
    const { id: coopId, listingId } = req.params as { id: string; listingId: string };

    const { listing, contributions, authorizations } = await getCooperativeListingDetail(userId, coopId, listingId);

    res.json({
      success: true,
      message: "Listing detail retrieved.",
      data: {
        listing: {
          id: listing.id,
          title: listing.title,
          description: listing.description,
          variety: listing.variety,
          grade: listing.grade,
          price_per_unit: listing.price_per_unit,
          currency: listing.currency,
          quantity: listing.quantity,
          available_quantity: listing.available_quantity,
          reserved_quantity: listing.reserved_quantity,
          sold_quantity: listing.sold_quantity,
          unit: listing.unit,
          country: listing.country,
          state_or_region: listing.state_or_region,
          local_government_area: listing.local_government_area,
          collection_location: listing.collection_location,
          status: listing.status,
          seller_type: listing.seller_type,
          cooperative_id: listing.cooperative_id,
          created_at: listing.created_at,
          updated_at: listing.updated_at,
        },
        farmer_contributions: contributions.map((c) => ({
          id: c.id,
          farmer_id: c.farmer_id,
          farmer_display_name: c.farmer_display_name,
          farmer_internal_id: c.farmer_internal_id,
          contributed_quantity: c.contributed_quantity,
          unit: c.unit,
          agreed_price_per_unit: c.agreed_price_per_unit,
          pricing_model: c.pricing_model,
          sold_quantity: c.sold_quantity,
        })),
        authorizations: authorizations.map((a) => ({
          id: a.id,
          farmer_id: a.farmer_id,
          authorized_quantity: a.authorized_quantity,
          unit: a.unit,
          agreed_min_price_per_unit: a.agreed_min_price_per_unit,
          authorization_method: a.authorization_method,
          authorized_at: a.authorized_at,
          status: a.status,
        })),
      },
    });
  } catch (err) { handleErr(res, err); }
}
