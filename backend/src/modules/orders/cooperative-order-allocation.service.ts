import type { Transaction } from "sequelize";
import {
  CooperativeInventoryBatch,
  CooperativeListingAllocation,
  CooperativeManagedFarmer,
  CooperativeProfile,
  FarmerSellingAuthorization,
  ListingFarmerContribution,
  OrderFarmerAllocation,
  ProduceListing,
} from "../../database/models/index.js";
import { compareDecimal, multiplyDecimal, normalizeDecimal, subtractDecimal, addDecimal } from "../listings/decimal.js";

const Q = 3;
const P = 2;
const A = 2;

function err(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

export interface CoopAllocationPlanItem {
  contribution: ListingFarmerContribution;
  allocation: CooperativeListingAllocation;
  batch: CooperativeInventoryBatch;
  farmer: CooperativeManagedFarmer;
  authorization: FarmerSellingAuthorization | null;
  quantity: string;
  lineTotal: string;
  agreedFarmerPricePerUnit: string | null;
}

export interface CoopAllocationPlan {
  cooperativeId: string;
  listingId: string;
  items: CoopAllocationPlanItem[];
  pricingSnapshot: Record<string, unknown>;
}

export async function buildCooperativeAllocationPlan(params: {
  listing: ProduceListing;
  quantity: number | string;
  unitPrice: number | string;
  currency: string;
  transaction: Transaction;
}): Promise<CoopAllocationPlan> {
  const { listing, quantity, unitPrice, currency, transaction } = params;
  if (listing.seller_type !== "COOPERATIVE" || !listing.cooperative_id) {
    throw err("Listing is not a cooperative listing.", "INVALID_OPERATION");
  }

  const coop = await CooperativeProfile.findByPk(listing.cooperative_id, { transaction });
  if (!coop) throw err("Cooperative not found.", "NOT_FOUND");
  if (coop.verification_status !== "approved") {
    throw err("Cooperative is not approved to fulfill orders.", "INVALID_OPERATION");
  }

  const requested = normalizeDecimal(quantity, Q);
  if (compareDecimal(requested, "0", Q) <= 0) throw err("Quantity must be greater than zero.", "INVALID_OPERATION");

  const contributions = await ListingFarmerContribution.findAll({
    where: { listing_id: listing.id, cooperative_id: listing.cooperative_id },
    order: [["created_at", "ASC"], ["id", "ASC"]],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (contributions.length === 0) {
    throw err("Cooperative listing has no farmer contribution records.", "INVALID_OPERATION");
  }

  let remaining = requested;
  const items: CoopAllocationPlanItem[] = [];

  for (const contribution of contributions) {
    if (compareDecimal(remaining, "0", Q) <= 0) break;

    const allocation = await CooperativeListingAllocation.findByPk(contribution.allocation_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!allocation || allocation.listing_id !== listing.id) {
      throw err("Listing allocation record is missing or invalid.", "INVALID_OPERATION");
    }
    if (allocation.status !== "active") continue;

    const batch = await CooperativeInventoryBatch.findByPk(allocation.batch_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!batch) throw err("Inventory batch not found for listing allocation.", "INVALID_OPERATION");

    const farmer = await CooperativeManagedFarmer.findByPk(contribution.farmer_id, { transaction });
    if (!farmer) throw err("Contributing farmer record not found.", "INVALID_OPERATION");

    // remaining allocatable on this contribution/allocation
    const allocated = normalizeDecimal(allocation.allocated_quantity, Q);
    const sold = normalizeDecimal(allocation.sold_quantity ?? 0, Q);
    const allocRemaining = subtractDecimal(allocated, sold, Q);
    if (compareDecimal(allocRemaining, "0", Q) <= 0) continue;

    // batch must also have enough reserved/available? For published coop listing, inventory was reserved at listing creation.
    // We consume from batch.reserved_quantity (allocated to listing) and also ensure not exceeding batch totals.
    const batchReserved = normalizeDecimal(batch.reserved_quantity ?? 0, Q);
    const take = compareDecimal(remaining, allocRemaining, Q) <= 0 ? remaining : allocRemaining;
    if (compareDecimal(take, batchReserved, Q) > 0) {
      throw err(
        `Insufficient reserved batch inventory for ${contribution.farmer_display_name}.`,
        "INVALID_OPERATION",
      );
    }

    const auth = contribution.authorization_id
      ? await FarmerSellingAuthorization.findByPk(contribution.authorization_id, { transaction })
      : await FarmerSellingAuthorization.findOne({
          where: { listing_id: listing.id, farmer_id: contribution.farmer_id, status: "active" },
          order: [["authorized_at", "DESC"]],
          transaction,
        });

    // Validate authorization
    if (!auth || auth.status !== "active") {
      throw err(
        `Active farmer selling authorization is required for ${contribution.farmer_display_name}.`,
        "INVALID_OPERATION",
      );
    }
    if (auth.expiry_date && auth.expiry_date < new Date().toISOString().slice(0, 10)) {
      throw err(`Farmer selling authorization has expired for ${contribution.farmer_display_name}.`, "INVALID_OPERATION");
    }
    const authQty = normalizeDecimal(auth.authorized_quantity, Q);
    const contribQty = normalizeDecimal(contribution.contributed_quantity, Q);
    // Basic sanity: contribution should not exceed authorization
    if (compareDecimal(contribQty, authQty, Q) > 0) {
      throw err(`Contribution exceeds authorized quantity for ${contribution.farmer_display_name}.`, "INVALID_OPERATION");
    }

    // Pricing protection
    const agreedMin = auth.agreed_min_price_per_unit ?? contribution.agreed_price_per_unit;
    if (agreedMin !== null && agreedMin !== undefined) {
      const minPrice = normalizeDecimal(agreedMin, P);
      const proposed = normalizeDecimal(unitPrice, P);
      if (compareDecimal(proposed, minPrice, P) < 0) {
        throw err(
          `Proposed price is below the farmer-agreed minimum for ${contribution.farmer_display_name}. Additional farmer authorization is required.`,
          "INVALID_OPERATION",
        );
      }
    }

    const lineTotal = multiplyDecimal(take, Q, unitPrice, P, A);
    items.push({
      contribution,
      allocation,
      batch,
      farmer,
      authorization: auth,
      quantity: take,
      lineTotal,
      agreedFarmerPricePerUnit:
        contribution.agreed_price_per_unit !== null && contribution.agreed_price_per_unit !== undefined
          ? normalizeDecimal(contribution.agreed_price_per_unit, P)
          : null,
    });

    remaining = subtractDecimal(remaining, take, Q);
  }

  if (compareDecimal(remaining, "0", Q) > 0) {
    throw err("Insufficient cooperative farmer allocation inventory for the requested quantity.", "INVALID_OPERATION");
  }

  // ensure all same unit/currency
  for (const item of items) {
    if (item.contribution.unit !== listing.unit) {
      throw err("Contribution unit mismatch.", "INVALID_OPERATION");
    }
  }

  return {
    cooperativeId: listing.cooperative_id,
    listingId: listing.id,
    items,
    pricingSnapshot: {
      seller_type: "COOPERATIVE",
      cooperative_id: listing.cooperative_id,
      cooperative_name: coop.cooperative_name,
      currency,
      unit_price: normalizeDecimal(unitPrice, P),
      requested_quantity: requested,
      allocation_strategy: "fifo_contribution_created_at",
      allocations: items.map((i) => ({
        farmer_id: i.farmer.id,
        farmer_display_name: i.farmer.full_name,
        farmer_internal_id: i.farmer.farmer_id,
        contribution_id: i.contribution.id,
        allocation_id: i.allocation.id,
        batch_id: i.batch.id,
        quantity: i.quantity,
        unit: i.contribution.unit,
        agreed_farmer_price_per_unit: i.agreedFarmerPricePerUnit,
        pricing_model: i.contribution.pricing_model,
        cooperative_commission_per_unit: i.contribution.cooperative_commission_per_unit,
        authorization_id: i.authorization?.id ?? null,
      })),
    },
  };
}

export async function applyCooperativeAllocationForOrder(params: {
  orderId: string;
  orderItemId: string | null;
  actorUserId: string | null;
  plan: CoopAllocationPlan;
  unitPrice: number | string;
  currency: string;
  transaction: Transaction;
}): Promise<void> {
  const { orderId, orderItemId, plan, unitPrice, currency, transaction } = params;
  for (const item of plan.items) {
    // Update listing allocation sold/reserved tracking
    const newSold = addDecimal(normalizeDecimal(item.allocation.sold_quantity ?? 0, Q), item.quantity, Q);
    const allocated = normalizeDecimal(item.allocation.allocated_quantity, Q);
    const exhausted = compareDecimal(newSold, allocated, Q) >= 0;
    await item.allocation.update(
      {
        sold_quantity: newSold as unknown as number,
        status: exhausted ? "exhausted" : "active",
      },
      { transaction },
    );

    // Update contribution sold quantity
    const contribSold = addDecimal(normalizeDecimal(item.contribution.sold_quantity ?? 0, Q), item.quantity, Q);
    await item.contribution.update({ sold_quantity: contribSold as unknown as number }, { transaction });

    // Batch inventory was already reserved at cooperative listing creation.
    // Keep batch reserved until payment/consumption; order reservation controls listing availability.

    await OrderFarmerAllocation.create(
      {
        order_id: orderId,
        order_item_id: orderItemId,
        cooperative_id: plan.cooperativeId,
        listing_id: plan.listingId,
        contribution_id: item.contribution.id,
        allocation_id: item.allocation.id,
        batch_id: item.batch.id,
        farmer_id: item.farmer.id,
        farmer_display_name: item.farmer.full_name,
        farmer_internal_id: item.farmer.farmer_id,
        quantity: item.quantity as unknown as number,
        unit: item.contribution.unit,
        unit_price: normalizeDecimal(unitPrice, P) as unknown as number,
        line_total: item.lineTotal as unknown as number,
        currency,
        agreed_farmer_price_per_unit: item.agreedFarmerPricePerUnit as unknown as number,
        pricing_model: item.contribution.pricing_model,
        cooperative_commission_per_unit: item.contribution.cooperative_commission_per_unit as unknown as number,
        authorization_id: item.authorization?.id ?? null,
        status: "reserved",
      },
      { transaction },
    );
  }
}

export async function releaseCooperativeAllocationsForOrder(params: {
  orderId: string;
  actorUserId: string | null;
  reason: string;
  transaction: Transaction;
}): Promise<void> {
  const { orderId, reason, transaction } = params;
  const rows = await OrderFarmerAllocation.findAll({
    where: { order_id: orderId, status: "reserved" },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  for (const row of rows) {
    const allocation = await CooperativeListingAllocation.findByPk(row.allocation_id, { transaction, lock: transaction.LOCK.UPDATE });
    const batch = await CooperativeInventoryBatch.findByPk(row.batch_id, { transaction, lock: transaction.LOCK.UPDATE });
    const contribution = await ListingFarmerContribution.findByPk(row.contribution_id, { transaction, lock: transaction.LOCK.UPDATE });
    if (allocation && batch && contribution) {
      const qty = normalizeDecimal(row.quantity, Q);
        const allocSold = normalizeDecimal(allocation.sold_quantity ?? 0, Q);
      await allocation.update({
        sold_quantity: subtractDecimal(allocSold, qty, Q) as unknown as number,
        status: "active",
      }, { transaction });

      const contribSold = normalizeDecimal(contribution.sold_quantity ?? 0, Q);
      await contribution.update({
        sold_quantity: subtractDecimal(contribSold, qty, Q) as unknown as number,
      }, { transaction });
    }

    await row.update({ status: "released", released_at: new Date(), release_reason: reason }, { transaction });
  }
}

export async function getOrderFarmerAllocations(orderId: string): Promise<OrderFarmerAllocation[]> {
  return OrderFarmerAllocation.findAll({ where: { order_id: orderId }, order: [["created_at", "ASC"]] });
}
