import type { Transaction } from "sequelize";
import {
  Conversation,
  ConversationParticipant,
  Message,
  MessageAttachment,
  ProduceListing,
  User,
} from "../../database/models/index.js";
import type {
  ConversationAccess,
  MessageAttachmentData,
  MessageAttachmentType,
  MessageData,
  MessageStatus,
  MessageType,
} from "./messaging.types.js";

export function serviceError(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

type AttachmentRow = MessageAttachment;
type MessageRow = Message & { sender?: User; attachments?: AttachmentRow[] };

export function buildMessageAttachmentData(
  row: AttachmentRow,
): MessageAttachmentData {
  return {
    id: row.id,
    message_id: row.message_id,
    conversation_id: row.conversation_id,
    attachment_type: row.attachment_type as MessageAttachmentType,
    mime_type: row.mime_type,
    file_name: row.file_name,
    file_size_bytes: Number(row.file_size_bytes),
    duration_seconds:
      row.duration_seconds === null || row.duration_seconds === undefined
        ? null
        : Number(row.duration_seconds),
    width: row.width ?? null,
    height: row.height ?? null,
    download_url: `/api/conversations/${row.conversation_id}/messages/${row.message_id}/attachments/${row.id}/download`,
    created_at: row.created_at!,
  };
}

export function buildMessageData(row: MessageRow): MessageData {
  const attachments = (row.attachments ?? [])
    .slice()
    .sort((a, b) => a.created_at!.getTime() - b.created_at!.getTime())
    .map(buildMessageAttachmentData);

  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_user_id: row.sender_user_id,
    content: row.content ?? "",
    message_type: (row.message_type ?? "text") as MessageType,
    status: (row.status ?? "sent") as MessageStatus,
    delivered_at: row.delivered_at ?? null,
    read_at: row.read_at ?? null,
    sender: row.sender
      ? {
          id: row.sender.id,
          display_name: row.sender.display_name ?? null,
        }
      : undefined,
    attachments,
    created_at: row.created_at!,
    updated_at: row.updated_at!,
  };
}

export async function getParticipantUserIds(
  conversationId: string,
  transaction?: Transaction,
): Promise<string[]> {
  const records = await ConversationParticipant.findAll({
    where: { conversation_id: conversationId },
    attributes: ["user_id"],
    transaction,
  });
  return records.map((record) => record.user_id);
}

/**
 * Resolve a conversation only when the supplied user is a participant.
 *
 * Missing conversations and conversations the user does not belong to both
 * return NOT_FOUND to avoid leaking the existence of private conversations.
 */
export async function assertConversationParticipant(
  conversationId: string,
  userId: string,
  transaction?: Transaction,
): Promise<ConversationAccess> {
  const participation = await ConversationParticipant.findOne({
    where: { conversation_id: conversationId, user_id: userId },
    include: [{ model: Conversation, as: "conversation" }],
    transaction,
  });

  let conversation = (
    participation as (ConversationParticipant & {
      conversation?: Conversation;
    }) | null
  )?.conversation as Conversation | undefined;

  if (!conversation) {
    conversation = (await Conversation.findByPk(conversationId, { transaction })) ?? undefined;
  }

  if (participation && conversation) {
    const participantIds = await getParticipantUserIds(conversationId, transaction);
    return { conversation, participantIds, lastReadAt: participation.last_read_at ?? null };
  }

  // Allow authorized cooperative staff to access conversations tied to cooperative listings.
  if (conversation?.listing_id) {
    const listing = await ProduceListing.findByPk(conversation.listing_id, { transaction });
    if (listing?.seller_type === "COOPERATIVE" && listing.cooperative_id) {
      const { assertCoopPermission } = await import("../cooperative-staff/cooperative-staff.permissions.service.js");
      try {
        await assertCoopPermission(userId, listing.cooperative_id, "marketplace.enquiries.respond");
        // Auto-join as participant so staff replies are visible in existing 1:1 conversation model.
        await ConversationParticipant.findOrCreate({
          where: { conversation_id: conversationId, user_id: userId },
          defaults: { conversation_id: conversationId, user_id: userId, last_read_at: null } as any,
          transaction,
        });
        const participantIds = await getParticipantUserIds(conversationId, transaction);
        return { conversation, participantIds, lastReadAt: null };
      } catch {
        // fall through
      }
    }
  }

  throw serviceError("Conversation not found.", "NOT_FOUND");
}
