import { EventEmitter } from "node:events";
import { emitToConversation } from "../../realtime/registry.js";
import type { MessageData } from "./messaging.types.js";

export interface MessageCreatedEvent {
  conversation_id: string;
  message: MessageData;
  participant_user_ids: string[];
}

/**
 * In-process messaging event bus for future notification integration.
 *
 * Phase 11 (notifications) can subscribe to `message.created` without changing
 * the messaging module. This intentionally uses Node's EventEmitter rather than
 * Redis or another broker because AgroConnect runs as a single backend service.
 */
export const messagingEventBus = new EventEmitter();

export function publishMessageCreated(event: MessageCreatedEvent): void {
  // Fan out to every connected participant (conversation room and user rooms)
  // regardless of whether the message arrived over REST or Socket.IO.
  emitToConversation(event.conversation_id, event.participant_user_ids, "message:new", {
    message: event.message,
  });
  messagingEventBus.emit("message.created", event);
}
