/**
 * Frontend taxonomy over the notification types the backend can actually
 * produce (see backend notifications.types.ts). Every entry must reference a
 * real backend type — the backend never invents types for us.
 */
export interface NotificationCategory {
  value: string;
  label: string;
  types: string[];
}

export const NOTIFICATION_CATEGORIES: NotificationCategory[] = [
  { value: "", label: "All categories", types: [] },
  {
    value: "deliveries",
    label: "Deliveries",
    types: [
      "delivery_assigned",
      "delivery_accepted",
      "delivery_declined",
      "delivery_picked_up",
      "delivery_in_transit",
      "delivery_delivered",
      "delivery_completed",
      "delivery_failed",
      "delivery_cancelled",
    ],
  },
  {
    value: "orders",
    label: "Orders and reservations",
    types: [
      "order_created",
      "order_cancelled",
      "reservation_expiring",
      "reservation_expired",
    ],
  },
  {
    value: "payments",
    label: "Payments",
    types: ["payment_successful", "payment_failed", "refund_confirmed"],
  },
  {
    value: "offers",
    label: "Offers",
    types: [
      "new_offer",
      "offer_accepted",
      "offer_rejected",
      "counter_offer_received",
      "offer_withdrawn",
      "offer_expired",
    ],
  },
  {
    value: "messages",
    label: "Messages and calls",
    types: ["new_message", "call_missed"],
  },
  {
    value: "reviews",
    label: "Reviews",
    types: [
      "new_review",
      "review_reported",
      "review_hidden",
      "review_restored",
      "review_report_resolved",
      "review_report_dismissed",
    ],
  },
  {
    value: "verifications",
    label: "Verification",
    types: [
      "account_verified",
      "verification_submitted",
      "verification_approved",
      "verification_rejected",
    ],
  },
  {
    value: "agents",
    label: "Agents and cooperatives",
    types: [
      "agent_invited",
      "agent_verification_approved",
      "agent_verification_rejected",
      "agent_relationship_requested",
      "agent_relationship_approved",
      "agent_relationship_revoked",
    ],
  },
  {
    value: "approvals",
    label: "Approvals",
    types: [
      "action_approval_requested",
      "action_approved",
      "action_rejected",
      "action_approval_expired",
    ],
  },
  {
    value: "complaints",
    label: "Complaints",
    types: [
      "complaint_submitted",
      "complaint_status_updated",
      "complaint_resolved",
    ],
  },
  {
    value: "market",
    label: "Market observations",
    types: [
      "market_observation_submitted",
      "market_observation_approved",
      "market_observation_rejected",
    ],
  },
  {
    value: "telecom",
    label: "USSD and telecom",
    types: [
      "telecom_registration_verified",
      "telecom_listing_published",
      "telecom_support_requested",
    ],
  },
  {
    value: "system",
    label: "System",
    types: ["system_announcement"],
  },
  {
    value: "marketing",
    label: "Marketing",
    types: ["marketing"],
  },
];

export function notificationCategoryTypes(value: string): string[] {
  return (
    NOTIFICATION_CATEGORIES.find((category) => category.value === value)?.types ??
    []
  );
}

/** Value sent to the backend `notification_type` query parameter. */
export function notificationCategoryFilter(value: string): string | undefined {
  if (!value) return undefined;
  const types = notificationCategoryTypes(value);
  return types.length > 0 ? types.join(",") : undefined;
}
