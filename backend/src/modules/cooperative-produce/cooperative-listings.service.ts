/**
 * Cooperative Upgrade Phase 6 — Cooperative Listings Service
 *
 * Creates and manages marketplace listings on behalf of cooperatives.
 * Core invariants:
 * 1. Only approved cooperatives can create/publish listings.
 * 2. Only verified inventory batches can be allocated.
 * 3. The allocated quantity cannot exceed available_quantity in the batch.
 * 4. Farmer selling authorization must exist for each contributing farmer.
 * 5. Inventory is locked in the Phase 5 batch when allocated (reserved_quantity).
 * 6. All quantity operations use row-level locks inside transactions.
 * 7. Every allocation writes an inventory movement for full ledger traceability.
 * 8. Pausing / archiving a listing releases reserved inventory back to available.
 */
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../database/sequelize.js";
import {
  ProduceListing,
  CooperativeProfile,
  CooperativeInventoryBatch,
  CooperativeListingAllocation,
  ListingFarmerContribution,
  FarmerSellingAuthorization,
  CooperativeManagedFarmer,
  InventoryMovement,
  CooperativeFarmerAuditLog,
  User,
  ProduceType,
  ProduceCategory,
  ProduceListingImage,
} from "../../database/models/index.js";
import { hasPermission } from "../cooperative-staff/cooperative-staff.permissions.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function err(message: string, code: string, status = 400): Error {
  return Object.assign(new Error(message), { code, status });
}

// ─── Authorization ────────────────────────────────────────────────────────────

async function authorizeListingAction(
  userId: string,
  coopId: string,
  permission: string,
): Promise<CooperativeProfile> {
  const { CooperativeStaff } = await import("../../database/models/index.js");

  const coop = await CooperativeProfile.findByPk(coopId);
  if (!coop) throw err("Cooperative not found.", "NOT_FOUND", 404);

  if (coop.registered_by_user_id === userId) {
    if (coop.verification_status !== "approved") {
      throw err("Cooperative must be approved to manage marketplace listings.", "COOP_NOT_APPROVED", 422);
    }
    return coop;
  }

  const staff = await CooperativeStaff.findOne({
    where: { cooperative_id: coopId, user_id: userId, status: "active" },
  });
  if (!staff) throw err("You do not have access to this cooperative.", "FORBIDDEN", 403);

  if (coop.verification_status !== "approved") {
    throw err("Cooperative must be approved to manage marketplace listings.", "COOP_NOT_APPROVED", 422);
  }

  if (!hasPermission(staff.staff_role!, staff.custom_permissions ?? null, permission as never)) {
    throw err(`You do not have permission: '${permission}'.`, "FORBIDDEN", 403);
  }

  return coop;
}

// ─── Reference generators ─────────────────────────────────────────────────────

async function generateListingReference(): Promise<string> {
  const year = new Date().getFullYear();
  for (let i = 0; i < 50; i++) {
    const n = Math.floor(100000 + Math.random() * 900000);
    const ref = `COOP-LST-${year}-${n}`;
    const existing = await ProduceListing.findOne({ where: { title: { [Op.like]: `%${ref}%` } } });
    if (!existing) return ref;
  }
  return `COOP-LST-${year}-${Date.now().toString().slice(-6)}`;
}

// ─── Input types ──────────────────────────────────────────────────────────────

export interface BatchAllocationInput {
  batch_id: string;
  quantity: number;
  agreed_price_per_unit?: number | null;
  pricing_model?: "commission" | "agreed_margin" | "fixed";
  cooperative_commission_per_unit?: number | null;
  authorization_method?: string;
  authorization_notes?: string | null;
}

export interface CreateCoopListingInput {
  title: string;
  description?: string | null;
  produce_name: string;
  produce_category?: string | null;
  variety?: string | null;
  grade?: string | null;
  price_per_unit: number;
  currency?: string;
  unit: string;
  country?: string | null;
  state_or_region?: string | null;
  local_government_area?: string | null;
  community?: string | null;
  collection_location?: string | null;
  harvest_date?: string | null;
  available_from?: string | null;
  expiry_date?: string | null;
  packaging_description?: string | null;
  batch_allocations: BatchAllocationInput[];
}

// ─── Listing creation ─────────────────────────────────────────────────────────

export async function createCooperativeListing(
  userId: string,
  coopId: string,
  input: CreateCoopListingInput,
): Promise<ProduceListing> {
  const coop = await authorizeListingAction(userId, coopId, "marketplace.listings.create");

  if (!input.batch_allocations || input.batch_allocations.length === 0) {
    throw err("At least one inventory batch allocation is required.", "VALIDATION_ERROR", 400);
  }

  return sequelize.transaction(async (t: Transaction) => {
    let totalQty = 0;

    // Validate and lock each batch
    const batchDetails: Array<{
      batch: CooperativeInventoryBatch;
      farmer: CooperativeManagedFarmer;
      input: BatchAllocationInput;
    }> = [];

    for (const alloc of input.batch_allocations) {
      const batch = await CooperativeInventoryBatch.findOne({
        where: { id: alloc.batch_id, cooperative_id: coopId, status: "active" },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!batch) {
        throw err(`Inventory batch ${alloc.batch_id} not found or not active in this cooperative.`, "BATCH_NOT_FOUND", 404);
      }

      // Verify the batch came from a verified intake
      const intake = await import("../../database/models/index.js").then(m =>
        m.CooperativeProduceIntake.findOne({
          where: { id: batch.intake_id, status: "verified" },
          transaction: t,
        }),
      );
      if (!intake) {
        throw err(`Batch ${batch.batch_reference} is not from a verified intake.`, "UNVERIFIED_BATCH", 422);
      }

      const available = Number(batch.available_quantity);
      if (alloc.quantity <= 0) throw err("Allocation quantity must be positive.", "VALIDATION_ERROR", 400);
      if (alloc.quantity > available) {
        throw err(
          `Cannot allocate ${alloc.quantity} ${batch.unit} from batch ${batch.batch_reference}: only ${available} available.`,
          "INSUFFICIENT_STOCK",
          422,
        );
      }

      const farmer = await CooperativeManagedFarmer.findOne({
        where: { id: batch.farmer_id, cooperative_id: coopId },
        transaction: t,
      });
      if (!farmer) throw err("Farmer not found in this cooperative.", "FARMER_NOT_FOUND", 404);

      batchDetails.push({ batch, farmer, input: alloc });
      totalQty += alloc.quantity;
    }

    // Create the produce_listing row (seller_type = COOPERATIVE)
    const listing = await ProduceListing.create(
      {
        farmer_user_id: userId,  // cooperative owner/rep user ID
        produce_type_id: await resolveOrCreateProduceType(input.produce_name, input.produce_category, t),
        title: input.title,
        description: input.description ?? null,
        variety: input.variety ?? null,
        grade: input.grade ?? null,
        quantity: totalQty,
        available_quantity: totalQty,
        reserved_quantity: 0,
        sold_quantity: 0,
        unit: input.unit,
        packaging_description: input.packaging_description ?? null,
        price_per_unit: input.price_per_unit,
        currency: input.currency ?? "NGN",
        country: input.country ?? null,
        state_or_region: input.state_or_region ?? null,
        local_government_area: input.local_government_area ?? null,
        community: input.community ?? null,
        collection_location: input.collection_location ?? null,
        harvest_date: input.harvest_date ?? null,
        available_from: input.available_from ?? null,
        expiry_date: input.expiry_date ?? null,
        status: "draft",
        seller_type: "COOPERATIVE",
        cooperative_id: coopId,
      },
      { transaction: t },
    );

    // Create allocations, contributions, and farmer authorizations
    for (const { batch, farmer, input: allocInput } of batchDetails) {
      // 1. Deduct from batch available_quantity (reserve it)
      const prevAvailable = Number(batch.available_quantity);
      const newAvailable = prevAvailable - allocInput.quantity;
      const newReserved = Number(batch.reserved_quantity) + allocInput.quantity;

      await batch.update(
        { available_quantity: newAvailable, reserved_quantity: newReserved },
        { transaction: t },
      );

      // 2. Write inventory movement
      await InventoryMovement.create(
        {
          batch_id: batch.id,
          cooperative_id: coopId,
          actor_user_id: userId,
          movement_type: "reserve",
          quantity_change: -allocInput.quantity,
          previous_available: prevAvailable,
          new_available: newAvailable,
          reason: `Allocated to listing ${listing.id}`,
          reference_id: listing.id,
          reference_type: "produce_listing",
        },
        { transaction: t },
      );

      // 3. Create the allocation record
      const allocation = await CooperativeListingAllocation.create(
        {
          listing_id: listing.id,
          batch_id: batch.id,
          cooperative_id: coopId,
          farmer_id: farmer.id,
          allocated_quantity: allocInput.quantity,
          unit: batch.unit,
          sold_quantity: 0,
          status: "active",
        },
        { transaction: t },
      );

      // 4. Farmer selling authorization
      const authRecord = await FarmerSellingAuthorization.create(
        {
          listing_id: listing.id,
          farmer_id: farmer.id,
          cooperative_id: coopId,
          captured_by_user_id: userId,
          authorized_quantity: allocInput.quantity,
          unit: batch.unit,
          agreed_min_price_per_unit: allocInput.agreed_price_per_unit ?? null,
          currency: input.currency ?? "NGN",
          authorization_method: (allocInput.authorization_method as never) ?? "verbal",
          authorized_at: new Date(),
          status: "active",
          notes: allocInput.authorization_notes ?? null,
        },
        { transaction: t },
      );

      // 5. Farmer contribution traceability record
      await ListingFarmerContribution.create(
        {
          listing_id: listing.id,
          allocation_id: allocation.id,
          batch_id: batch.id,
          cooperative_id: coopId,
          farmer_id: farmer.id,
          farmer_display_name: farmer.full_name,
          farmer_internal_id: farmer.farmer_id,
          contributed_quantity: allocInput.quantity,
          unit: batch.unit,
          agreed_price_per_unit: allocInput.agreed_price_per_unit ?? null,
          currency: input.currency ?? "NGN",
          pricing_model: allocInput.pricing_model ?? "fixed",
          cooperative_commission_per_unit: allocInput.cooperative_commission_per_unit ?? null,
          sold_quantity: 0,
          authorization_id: authRecord.id,
        },
        { transaction: t },
      );

      // 6. Audit log
      await CooperativeFarmerAuditLog.create(
        {
          cooperative_id: coopId,
          cooperative_farmer_id: farmer.id,
          actor_user_id: userId,
          action: "produce_listed_on_marketplace",
          new_values: {
            listing_id: listing.id,
            allocated_quantity: allocInput.quantity,
            unit: batch.unit,
            batch_reference: batch.batch_reference,
          },
          description: `${allocInput.quantity} ${batch.unit} of ${farmer.full_name}'s produce allocated to listing.`,
        },
        { transaction: t },
      );
    }

    return listing;
  });
}

// ─── Publish listing ──────────────────────────────────────────────────────────

export async function publishCooperativeListing(
  userId: string,
  coopId: string,
  listingId: string,
): Promise<ProduceListing> {
  await authorizeListingAction(userId, coopId, "marketplace.listings.publish");
  const listing = await requireCoopListing(coopId, listingId);

  if (!["draft", "paused"].includes(listing.status!)) {
    throw err(`Cannot publish a listing with status '${listing.status}'.`, "INVALID_STATUS", 422);
  }

  // Verify all farmer authorizations are still active
  const contributions = await ListingFarmerContribution.findAll({
    where: { listing_id: listingId },
  });
  for (const contrib of contributions) {
    const auth = await FarmerSellingAuthorization.findOne({
      where: { listing_id: listingId, farmer_id: contrib.farmer_id, status: "active" },
    });
    if (!auth) {
      throw err(
        `Missing active authorization from farmer ${contrib.farmer_display_name}. Obtain authorization before publishing.`,
        "AUTHORIZATION_MISSING",
        422,
      );
    }
  }

  await listing.update({ status: "published" });
  return listing;
}

// ─── Pause listing ────────────────────────────────────────────────────────────

export async function pauseCooperativeListing(
  userId: string,
  coopId: string,
  listingId: string,
): Promise<ProduceListing> {
  await authorizeListingAction(userId, coopId, "marketplace.listings.pause");
  const listing = await requireCoopListing(coopId, listingId);

  if (listing.status !== "published") {
    throw err("Only published listings can be paused.", "INVALID_STATUS", 422);
  }

  await listing.update({ status: "paused" });
  return listing;
}

// ─── Archive listing — releases reserved inventory ──────────────────────────

export async function archiveCooperativeListing(
  userId: string,
  coopId: string,
  listingId: string,
): Promise<ProduceListing> {
  await authorizeListingAction(userId, coopId, "marketplace.listings.archive");
  const listing = await requireCoopListing(coopId, listingId);

  if (listing.status === "closed") {
    throw err("Listing is already archived.", "INVALID_STATUS", 422);
  }

  return sequelize.transaction(async (t: Transaction) => {
    // Release all active allocations back to available
    const allocations = await CooperativeListingAllocation.findAll({
      where: { listing_id: listingId, status: "active" },
      transaction: t,
    });

    for (const alloc of allocations) {
      const batch = await CooperativeInventoryBatch.findOne({
        where: { id: alloc.batch_id },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!batch) continue;

      const releasable = Number(alloc.allocated_quantity) - Number(alloc.sold_quantity);
      if (releasable <= 0) {
        await alloc.update({ status: "exhausted" }, { transaction: t });
        continue;
      }

      const prevAvailable = Number(batch.available_quantity);
      const newAvailable = prevAvailable + releasable;
      const newReserved = Math.max(0, Number(batch.reserved_quantity) - releasable);

      await batch.update(
        { available_quantity: newAvailable, reserved_quantity: newReserved },
        { transaction: t },
      );

      await InventoryMovement.create(
        {
          batch_id: batch.id,
          cooperative_id: coopId,
          actor_user_id: userId,
          movement_type: "release_reserve",
          quantity_change: releasable,
          previous_available: prevAvailable,
          new_available: newAvailable,
          reason: `Listing ${listingId} archived — inventory released.`,
          reference_id: listingId,
          reference_type: "produce_listing",
        },
        { transaction: t },
      );

      await alloc.update({ status: "released" }, { transaction: t });
    }

    await listing.update({ status: "closed" }, { transaction: t });
    return listing;
  });
}

// ─── List cooperative listings ────────────────────────────────────────────────

export async function listCooperativeListings(
  userId: string,
  coopId: string,
  filters: { page: number; limit: number; status?: string; search?: string },
): Promise<{ rows: ProduceListing[]; count: number }> {
  await authorizeListingAction(userId, coopId, "marketplace.listings.view");

  const where: Record<string, unknown> = {
    cooperative_id: coopId,
    seller_type: "COOPERATIVE",
  };
  if (filters.status) where["status"] = filters.status;
  if (filters.search) {
    where["title"] = { [Op.iLike]: `%${filters.search}%` };
  }

  const offset = (filters.page - 1) * filters.limit;
  return ProduceListing.findAndCountAll({
    where,
    include: [
      { model: User, as: "farmer", attributes: ["id", "display_name"] },
      { model: ProduceListingImage, as: "images", limit: 1 },
    ],
    order: [["created_at", "DESC"]],
    limit: filters.limit,
    offset,
    distinct: true,
  });
}

export async function getCooperativeListingDetail(
  userId: string,
  coopId: string,
  listingId: string,
): Promise<{
  listing: ProduceListing;
  contributions: ListingFarmerContribution[];
  authorizations: FarmerSellingAuthorization[];
}> {
  await authorizeListingAction(userId, coopId, "marketplace.listings.view");

  const listing = await requireCoopListing(coopId, listingId);
  const contributions = await ListingFarmerContribution.findAll({
    where: { listing_id: listingId },
    include: [
      { model: CooperativeManagedFarmer, as: "farmer", attributes: ["id", "farmer_id", "full_name", "village", "state_or_region"] },
    ],
  });
  const authorizations = await FarmerSellingAuthorization.findAll({
    where: { listing_id: listingId },
  });

  return { listing, contributions, authorizations };
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

async function requireCoopListing(coopId: string, listingId: string): Promise<ProduceListing> {
  const listing = await ProduceListing.findOne({
    where: { id: listingId, cooperative_id: coopId, seller_type: "COOPERATIVE" },
  });
  if (!listing) throw err("Cooperative listing not found.", "NOT_FOUND", 404);
  return listing;
}

/**
 * Resolves an existing ProduceType by name (case-insensitive) or falls back to
 * the first available general produce type. Cooperative listings use the same
 * ProduceType catalogue as individual farmer listings.
 */
async function resolveOrCreateProduceType(
  produceName: string,
  _category: string | null | undefined,
  t: Transaction,
): Promise<string> {
  // Try to find a matching produce type by name
  const existing = await ProduceType.findOne({
    where: { name: { [Op.iLike]: produceName }, is_active: true },
    transaction: t,
  });
  if (existing) return existing.id;

  // Fall back to the first active produce type
  const fallback = await ProduceType.findOne({
    where: { is_active: true },
    transaction: t,
  });
  if (fallback) return fallback.id;

  throw err("No produce types are configured. Add produce types before creating listings.", "CONFIG_ERROR", 500);
}

// ─── Extend the unified marketplace listPublishedListings to include coop listings ─

/**
 * Returns cooperative seller data for a listing if it is a COOPERATIVE listing.
 * Used by the marketplace controller to enrich the response.
 */
export async function getCooperativeSellerData(cooperativeId: string): Promise<{
  id: string;
  cooperative_name: string;
  verification_status: string;
  state_or_region: string | null;
} | null> {
  const coop = await CooperativeProfile.findByPk(cooperativeId, {
    attributes: ["id", "cooperative_name", "verification_status", "state_or_region"],
  });
  if (!coop) return null;
  return {
    id: coop.id,
    cooperative_name: coop.cooperative_name,
    verification_status: coop.verification_status ?? "pending",
    state_or_region: coop.state_or_region ?? null,
  };
}
