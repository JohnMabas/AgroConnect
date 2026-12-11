import { randomBytes } from "node:crypto";
import { BuyerEnquiry, CooperativeProfile, CooperativeStaff, ProduceListing, User, Conversation, ConversationParticipant } from "../../database/models/index.js";
import { createConversation } from "../messaging/conversations.service.js";
import { sendMessage } from "../messaging/messages.service.js";
import { assertCoopPermission } from "../cooperative-staff/cooperative-staff.permissions.service.js";
import { dispatchNotification } from "../notifications/notifications.service.js";
import type { NotificationType } from "../notifications/notifications.types.js";

function err(message: string, code: string): Error { return Object.assign(new Error(message), { code }); }
function ref(): string { return `ENQ-${new Date().toISOString().slice(0,10).replace(/-/g,"")}-${randomBytes(4).toString("hex").toUpperCase()}`; }

async function notifyCooperativeUsers(cooperativeId: string, input: { type: NotificationType; title: string; message: string; entityId: string; actionUrl: string; actorName?: string | null; produceName?: string | null; reason?: string | null; dedupeSuffix?: string; }) {
  const coop = await CooperativeProfile.findByPk(cooperativeId, { attributes: ["id", "registered_by_user_id", "cooperative_name"] });
  const staff = await CooperativeStaff.findAll({ where: { cooperative_id: cooperativeId, status: "active" }, attributes: ["user_id"] });
  const userIds = new Set<string>();
  const ownerId = (coop as unknown as { registered_by_user_id?: string | null } | null)?.registered_by_user_id;
  if (ownerId) userIds.add(ownerId);
  for (const s of staff as unknown as Array<{ user_id?: string | null }>) if (s.user_id) userIds.add(s.user_id);
  await Promise.all([...userIds].map((uid) => dispatchNotification({
    user_id: uid,
    notification_type: input.type,
    related_entity_type: "buyer_enquiry",
    related_entity_id: input.entityId,
    action_url: input.actionUrl,
    dedupe_key: `enquiry:${input.entityId}:${input.type}:${uid}:${input.dedupeSuffix ?? "1"}`,
    variables: { actor_name: input.actorName ?? null, produce_name: input.produceName ?? null, reason: input.reason ?? null, action_url: input.actionUrl, title: input.title, message: input.message },
  }).catch(() => null)));
}

export async function createEnquiry(userId: string, input: { listing_id: string; subject?: string; message: string; quantity?: number; unit?: string; preferred_price?: number; currency?: string }) {
  const content = input.message?.trim();
  if (!content) throw err("Message is required.", "INVALID_OPERATION");

  const listing = await ProduceListing.findByPk(input.listing_id);
  if (!listing || listing.status !== "published") throw err("Listing not found.", "NOT_FOUND");
  if (listing.seller_type !== "COOPERATIVE" || !listing.cooperative_id) {
    throw err("This listing does not accept cooperative enquiries.", "INVALID_OPERATION");
  }
  if (listing.farmer_user_id === userId) throw err("You cannot enquire on your own listing.", "INVALID_OPERATION");

  // Existing 1:1 conversation model: buyer <-> cooperative representative (listing owner user).
  // Authorized cooperative staff are granted access via permission checks and auto-join on conversation access.
  const targetUserId = listing.farmer_user_id;
  let convo: { id: string };
  try {
    convo = await createConversation(userId, {
      participant_user_id: targetUserId,
      listing_id: input.listing_id,
      buyer_request_id: null,
    });
  } catch (e: unknown) {
    const code = (e as { code?: string } | null)?.code;
    if (code === "DUPLICATE_CONVERSATION") {
      const myParts = await ConversationParticipant.findAll({ where: { user_id: userId }, attributes: ["conversation_id"] });
      const theirParts = await ConversationParticipant.findAll({ where: { user_id: targetUserId }, attributes: ["conversation_id"] });
      const theirIds = new Set((theirParts as unknown as Array<{ conversation_id: string }>).map((p) => p.conversation_id));
      const sharedIds = (myParts as unknown as Array<{ conversation_id: string }>).map((p) => p.conversation_id).filter((id) => theirIds.has(id));
      const candidates = sharedIds.length
        ? await Conversation.findAll({ where: { id: sharedIds, listing_id: input.listing_id }, order: [["updated_at", "DESC"]] })
        : [];
      const found = candidates[0] ?? null;
      if (!found) throw e;
      convo = found;
    } else {
      throw e;
    }
  }

  await sendMessage(userId, convo.id, { content, message_type: "text" }, []);

  const enquiry = await BuyerEnquiry.create({
    enquiry_reference: ref(),
    buyer_user_id: userId,
    cooperative_id: listing.cooperative_id,
    listing_id: input.listing_id,
    conversation_id: convo.id,
    subject: input.subject ?? null,
    message: content,
    requested_quantity: input.quantity ?? null,
    unit: input.unit ?? listing.unit ?? null,
    preferred_price: input.preferred_price ?? null,
    currency: input.currency ?? listing.currency ?? "NGN",
    status: "new",
  });

  const buyer = await User.findByPk(userId, { attributes: ["id", "display_name"] });
  await notifyCooperativeUsers(listing.cooperative_id, {
    type: "enquiry_received",
    title: "New buyer enquiry",
    message: `${buyer?.display_name ?? "A buyer"} sent an enquiry about ${listing.title}.`,
    entityId: enquiry.id,
    actionUrl: `/cooperatives/dashboard/enquiries`,
    actorName: buyer?.display_name ?? "A buyer",
    produceName: listing.title,
    dedupeSuffix: "created",
  });

  return { enquiry, conversation: convo };
}

export async function listMyEnquiries(userId: string) {
  return BuyerEnquiry.findAll({
    where: { buyer_user_id: userId },
    include: [{ model: ProduceListing, as: "listing", attributes: ["id", "title", "status", "seller_type", "cooperative_id"] }],
    order: [["created_at", "DESC"]],
  });
}

export async function listCooperativeEnquiries(userId: string, cooperativeId: string) {
  await assertCoopPermission(userId, cooperativeId, "marketplace.enquiries.view");
  return BuyerEnquiry.findAll({
    where: { cooperative_id: cooperativeId },
    include: [
      { model: User, as: "buyer", attributes: ["id", "display_name"] },
      { model: ProduceListing, as: "listing", attributes: ["id", "title", "status", "seller_type"] },
    ],
    order: [["created_at", "DESC"]],
  });
}

export async function getCooperativeEnquiry(userId: string, cooperativeId: string, enquiryId: string) {
  await assertCoopPermission(userId, cooperativeId, "marketplace.enquiries.view");
  const row = await BuyerEnquiry.findOne({
    where: { id: enquiryId, cooperative_id: cooperativeId },
    include: [{ model: User, as: "buyer", attributes: ["id","display_name"] }, { model: ProduceListing, as: "listing" }],
  });
  if (!row) throw err("Enquiry not found.", "NOT_FOUND");
  return row;
}

export async function updateCooperativeEnquiryStatus(
  userId: string,
  cooperativeId: string,
  enquiryId: string,
  status: "open" | "responded" | "negotiating" | "converted_to_offer" | "converted_to_order" | "closed",
  closeReason?: string,
) {
  await assertCoopPermission(userId, cooperativeId, "marketplace.enquiries.respond");
  const row = await BuyerEnquiry.findOne({
    where: { id: enquiryId, cooperative_id: cooperativeId },
    include: [{ model: ProduceListing, as: "listing", attributes: ["id", "title"] }],
  });
  if (!row) throw err("Enquiry not found.", "NOT_FOUND");
  await row.update({
    status,
    responded_at: row.responded_at ?? new Date(),
    closed_at: status === "closed" ? new Date() : row.closed_at,
    closed_by_user_id: status === "closed" ? userId : row.closed_by_user_id,
    close_reason: status === "closed" ? (closeReason ?? row.close_reason ?? null) : row.close_reason,
  });

  const actor = await User.findByPk(userId, { attributes: ["id", "display_name"] });
  const listing = (row as unknown as { listing?: { title?: string | null } }).listing;
  await dispatchNotification({
    user_id: row.buyer_user_id,
    notification_type: "enquiry_responded",
    related_entity_type: "buyer_enquiry",
    related_entity_id: row.id,
    action_url: `/enquiries`,
    dedupe_key: `enquiry:${row.id}:responded:${status}:${Date.now()}`,
    variables: { actor_name: actor?.display_name ?? "Cooperative", reason: String(status).replaceAll("_", " "), produce_name: listing?.title ?? null, action_url: `/enquiries` },
  }).catch(() => null);

  return row;
}
