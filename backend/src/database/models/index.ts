import { AdminAuditLog } from "./admin-audit-log.model.js";
import { AgentActivityLog } from "./agent-activity-log.model.js";
// Cooperative Upgrade Phase 4 — Staff Management
import { CooperativeStaff } from "./cooperative-staff.model.js";
import { CooperativeStaffAuditLog } from "./cooperative-staff-audit-log.model.js";
// Cooperative Upgrade Phase 5 — Produce Intake & Inventory
import { CooperativeProduceIntake } from "./cooperative-produce-intake.model.js";
import { CooperativeInventoryBatch } from "./cooperative-inventory-batch.model.js";
import { InventoryMovement } from "./inventory-movement.model.js";
import { ProduceQualityInspection } from "./produce-quality-inspection.model.js";
// Cooperative Upgrade Phase 6 — Unified Marketplace
import { CooperativeListingAllocation } from "./cooperative-listing-allocation.model.js";
import { ListingFarmerContribution } from "./listing-farmer-contribution.model.js";
import { FarmerSellingAuthorization } from "./farmer-selling-authorization.model.js";
import { AgentApplication } from "./agent-application.model.js";
import { AgentInvitation } from "./agent-invitation.model.js";
import { AgentProfile } from "./agent-profile.model.js";
import { AgentVerificationRecord } from "./agent-verification-record.model.js";
import { AgriculturalKnowledge } from "./agricultural-knowledge.model.js";
import { AssistedFarmerRegistration } from "./assisted-farmer-registration.model.js";
import { CooperativeManagedFarmer } from "./cooperative-managed-farmer.model.js";
import { CooperativeFarmerConsent } from "./cooperative-farmer-consent.model.js";
import { CooperativeFarmerAuditLog } from "./cooperative-farmer-audit-log.model.js";
import { AIConfiguration } from "./ai-configuration.model.js";
import { AIConversation } from "./ai-conversation.model.js";
import { AIConversationMessage } from "./ai-conversation-message.model.js";
import { AIUsageLog } from "./ai-usage-log.model.js";
import { BuyerRequest } from "./buyer-request.model.js";
import { Conversation } from "./conversation.model.js";
import { ConversationParticipant } from "./conversation-participant.model.js";
import { CooperativeAgentAssignment } from "./cooperative-agent-assignment.model.js";
import { CooperativeMembership } from "./cooperative-membership.model.js";
import { CooperativeProfile } from "./cooperative-profile.model.js";
import { CooperativeReviewHistory } from "./cooperative-review-history.model.js";
import { ComplaintEvidence } from "./complaint-evidence.model.js";
import { ComplaintInvestigation } from "./complaint-investigation.model.js";
import { Delivery } from "./delivery.model.js";
import { DeliveryHistory } from "./delivery-history.model.js";
import { DeliveryLocationPing } from "./delivery-location-ping.model.js";
import { EmailVerificationToken } from "./email-verification-token.model.js";
import { FarmerActionApproval } from "./farmer-action-approval.model.js";
import { FarmerAgentPermission } from "./farmer-agent-permission.model.js";
import { FarmerAgentRelationship } from "./farmer-agent-relationship.model.js";
import { FarmerComplaint } from "./farmer-complaint.model.js";
import { FarmerConsentRecord } from "./farmer-consent-record.model.js";
import { FarmerProfile } from "./farmer-profile.model.js";
import { IntegrityAssessment } from "./integrity-assessment.model.js";
import { IntegrityReviewHistory } from "./integrity-review-history.model.js";
import { InventoryAdjustment } from "./inventory-adjustment.model.js";
import { InventoryReservation } from "./inventory-reservation.model.js";
import { MarketInsight } from "./market-insight.model.js";
import { MarketObservation } from "./market-observation.model.js";
import { MarketPrice } from "./market-price.model.js";
import { Message } from "./message.model.js";
import { MessageAttachment } from "./message-attachment.model.js";
import { CallSession } from "./call-session.model.js";
import { Notification } from "./notification.model.js";
import { NotificationDelivery } from "./notification-delivery.model.js";
import { NotificationPreference } from "./notification-preference.model.js";
import { Offer } from "./offer.model.js";
import { OfferEvent } from "./offer-event.model.js";
import { Order } from "./order.model.js";
import { OrderFarmerAllocation } from "./order-farmer-allocation.model.js";
import { BuyerEnquiry } from "./buyer-enquiry.model.js";
import { OrderEvent } from "./order-event.model.js";
import { OrderFeeDisclosure } from "./order-fee-disclosure.model.js";
import { OrderItem } from "./order-item.model.js";
import { Payment } from "./payment.model.js";
import { PaymentWebhookEvent } from "./payment-webhook-event.model.js";
import { PilotConfiguration } from "./pilot-configuration.model.js";
import { PilotFeedback } from "./pilot-feedback.model.js";
import { PilotParticipant } from "./pilot-participant.model.js";
import { Refund } from "./refund.model.js";
import { Review } from "./review.model.js";
import { ReviewHistory } from "./review-history.model.js";
import { ReviewReport } from "./review-report.model.js";
import { PasswordResetToken } from "./password-reset-token.model.js";
import { PhoneOtp } from "./phone-otp.model.js";
import { ProduceCategory } from "./produce-category.model.js";
import { ProduceListing } from "./produce-listing.model.js";
import { ProduceListingImage } from "./produce-listing-image.model.js";
import { ProduceType } from "./produce-type.model.js";
import { Recommendation } from "./recommendation.model.js";
import { RefreshToken } from "./refresh-token.model.js";
import { Role } from "./role.model.js";
// Phase 14 — Location models
import { Country } from "./country.model.js";
import { AdministrativeRegion } from "./administrative-region.model.js";
import { LocalAdministrativeArea } from "./local-administrative-area.model.js";
import { LocationDataCoverage } from "./location-data-coverage.model.js";
import { TelecomSupportRequest } from "./telecom-support-request.model.js";
import { TelecomWebhookEvent } from "./telecom-webhook-event.model.js";
import { TransporterProfile } from "./transporter-profile.model.js";
import { UssdSession } from "./ussd-session.model.js";
import { UssdSessionEvent } from "./ussd-session-event.model.js";
import { UserPassword } from "./user-password.model.js";
import { UserProfile } from "./user-profile.model.js";
import { UserRole } from "./user-role.model.js";
import { User } from "./user.model.js";
import { Verification } from "./verification.model.js";
import { VerificationDocument } from "./verification-document.model.js";
import { VerificationHistory } from "./verification-history.model.js";
import { VoiceCallEvent } from "./voice-call-event.model.js";
import { VoiceCallSession } from "./voice-call-session.model.js";

// Phase 2 associations
User.belongsToMany(Role, {
  through: UserRole,
  foreignKey: "user_id",
  otherKey: "role_id",
  as: "roles",
  timestamps: true,
});

Role.belongsToMany(User, {
  through: UserRole,
  foreignKey: "role_id",
  otherKey: "user_id",
  as: "users",
  timestamps: true,
});

User.hasMany(UserRole, {
  foreignKey: "user_id",
  as: "user_roles",
  onDelete: "CASCADE",
});

UserRole.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

Role.hasMany(UserRole, {
  foreignKey: "role_id",
  as: "user_roles",
  onDelete: "CASCADE",
});

UserRole.belongsTo(Role, {
  foreignKey: "role_id",
  as: "role",
});

// Phase 3 associations
User.hasOne(UserPassword, {
  foreignKey: "user_id",
  as: "password",
  onDelete: "CASCADE",
});

UserPassword.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(PhoneOtp, {
  foreignKey: "user_id",
  as: "phone_otps",
  onDelete: "CASCADE",
});

PhoneOtp.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(EmailVerificationToken, {
  foreignKey: "user_id",
  as: "email_verification_tokens",
  onDelete: "CASCADE",
});

EmailVerificationToken.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(PasswordResetToken, {
  foreignKey: "user_id",
  as: "password_reset_tokens",
  onDelete: "CASCADE",
});

PasswordResetToken.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(RefreshToken, {
  foreignKey: "user_id",
  as: "refresh_tokens",
  onDelete: "CASCADE",
});

RefreshToken.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

// Phase 4 associations
User.hasOne(UserProfile, {
  foreignKey: "user_id",
  as: "profile",
  onDelete: "CASCADE",
});

UserProfile.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasOne(FarmerProfile, {
  foreignKey: "user_id",
  as: "farmer_profile",
  onDelete: "CASCADE",
});

FarmerProfile.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(CooperativeProfile, {
  foreignKey: "registered_by_user_id",
  as: "cooperatives",
});

CooperativeProfile.belongsTo(User, {
  foreignKey: "registered_by_user_id",
  as: "registered_by",
});

CooperativeProfile.hasMany(CooperativeMembership, {
  foreignKey: "cooperative_id",
  as: "memberships",
  onDelete: "CASCADE",
});

CooperativeMembership.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeMembership.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

// A farmer profile has many cooperative membership records
FarmerProfile.hasMany(CooperativeMembership, {
  foreignKey: "farmer_user_id",
  as: "memberships",
});

CooperativeMembership.belongsTo(FarmerProfile, {
  foreignKey: "farmer_user_id",
  as: "farmer_profile",
});

CooperativeProfile.hasMany(CooperativeAgentAssignment, {
  foreignKey: "cooperative_id",
  as: "agent_assignments",
  onDelete: "CASCADE",
});

CooperativeAgentAssignment.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeAgentAssignment.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

AgentActivityLog.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

AgentActivityLog.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

// Phase 5 associations
ProduceCategory.hasMany(ProduceType, {
  foreignKey: "category_id",
  as: "produce_types",
  onDelete: "CASCADE",
});

ProduceType.belongsTo(ProduceCategory, {
  foreignKey: "category_id",
  as: "category",
});

ProduceListing.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

ProduceListing.belongsTo(ProduceType, {
  foreignKey: "produce_type_id",
  as: "produce_type",
});

User.hasMany(ProduceListing, {
  foreignKey: "farmer_user_id",
  as: "listings",
});

ProduceListing.hasMany(ProduceListingImage, {
  foreignKey: "listing_id",
  as: "images",
  onDelete: "CASCADE",
});

ProduceListingImage.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(InventoryAdjustment, {
  foreignKey: "listing_id",
  as: "inventory_adjustments",
  onDelete: "CASCADE",
});

InventoryAdjustment.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

// Phase 6 associations
BuyerRequest.belongsTo(User, {
  foreignKey: "buyer_user_id",
  as: "buyer",
});

User.hasMany(BuyerRequest, {
  foreignKey: "buyer_user_id",
  as: "buyer_requests",
  onDelete: "CASCADE",
});

BuyerRequest.belongsTo(ProduceType, {
  foreignKey: "produce_type_id",
  as: "produce_type",
});

ProduceType.hasMany(BuyerRequest, {
  foreignKey: "produce_type_id",
  as: "buyer_requests",
});

BuyerRequest.belongsTo(ProduceCategory, {
  foreignKey: "produce_category_id",
  as: "produce_category",
});

ProduceCategory.hasMany(BuyerRequest, {
  foreignKey: "produce_category_id",
  as: "buyer_requests",
});

// Phase 7 associations
Conversation.belongsTo(User, {
  foreignKey: "created_by_user_id",
  as: "created_by",
});

User.hasMany(Conversation, {
  foreignKey: "created_by_user_id",
  as: "created_conversations",
  onDelete: "CASCADE",
});

Conversation.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(Conversation, {
  foreignKey: "listing_id",
  as: "conversations",
});

Conversation.belongsTo(BuyerRequest, {
  foreignKey: "buyer_request_id",
  as: "buyer_request",
});

BuyerRequest.hasMany(Conversation, {
  foreignKey: "buyer_request_id",
  as: "conversations",
});

Conversation.belongsToMany(User, {
  through: ConversationParticipant,
  foreignKey: "conversation_id",
  otherKey: "user_id",
  as: "participants",
  timestamps: true,
});

User.belongsToMany(Conversation, {
  through: ConversationParticipant,
  foreignKey: "user_id",
  otherKey: "conversation_id",
  as: "conversations",
  timestamps: true,
});

Conversation.hasMany(ConversationParticipant, {
  foreignKey: "conversation_id",
  as: "participant_records",
  onDelete: "CASCADE",
});

ConversationParticipant.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

ConversationParticipant.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(ConversationParticipant, {
  foreignKey: "user_id",
  as: "conversation_participations",
  onDelete: "CASCADE",
});

Conversation.hasMany(Message, {
  foreignKey: "conversation_id",
  as: "messages",
  onDelete: "CASCADE",
});

Message.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

Message.belongsTo(User, {
  foreignKey: "sender_user_id",
  as: "sender",
});

User.hasMany(Message, {
  foreignKey: "sender_user_id",
  as: "sent_messages",
  onDelete: "CASCADE",
});

Message.hasMany(MessageAttachment, {
  foreignKey: "message_id",
  as: "attachments",
  onDelete: "CASCADE",
});

MessageAttachment.belongsTo(Message, {
  foreignKey: "message_id",
  as: "message",
});

MessageAttachment.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

Conversation.hasMany(MessageAttachment, {
  foreignKey: "conversation_id",
  as: "message_attachments",
  onDelete: "CASCADE",
});

MessageAttachment.belongsTo(User, {
  foreignKey: "uploader_user_id",
  as: "uploader",
});

User.hasMany(MessageAttachment, {
  foreignKey: "uploader_user_id",
  as: "message_attachments",
  onDelete: "CASCADE",
});

// Authenticated WebRTC call sessions (not telecom voice call sessions)
CallSession.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

Conversation.hasMany(CallSession, {
  foreignKey: "conversation_id",
  as: "call_sessions",
  onDelete: "CASCADE",
});

CallSession.belongsTo(User, {
  foreignKey: "caller_user_id",
  as: "caller",
});

CallSession.belongsTo(User, {
  foreignKey: "callee_user_id",
  as: "callee",
});

CallSession.belongsTo(User, {
  foreignKey: "ended_by_user_id",
  as: "ended_by",
});

// Phase 8 associations
Offer.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(Offer, {
  foreignKey: "listing_id",
  as: "offers",
});

Offer.belongsTo(BuyerRequest, {
  foreignKey: "buyer_request_id",
  as: "buyer_request",
});

BuyerRequest.hasMany(Offer, {
  foreignKey: "buyer_request_id",
  as: "offers",
});

Offer.belongsTo(Conversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

Conversation.hasMany(Offer, {
  foreignKey: "conversation_id",
  as: "offers",
});

Offer.belongsTo(User, {
  foreignKey: "buyer_id",
  as: "buyer",
});

User.hasMany(Offer, {
  foreignKey: "buyer_id",
  as: "buyer_offers",
});

Offer.belongsTo(User, {
  foreignKey: "farmer_id",
  as: "farmer",
});

User.hasMany(Offer, {
  foreignKey: "farmer_id",
  as: "farmer_offers",
});

Offer.belongsTo(User, {
  foreignKey: "created_by",
  as: "creator",
});

Offer.belongsTo(Offer, {
  foreignKey: "parent_offer_id",
  as: "parent_offer",
});

Offer.hasMany(Offer, {
  foreignKey: "parent_offer_id",
  as: "counteroffers",
});

Offer.belongsTo(Offer, {
  foreignKey: "root_offer_id",
  as: "root_offer",
});

Offer.hasMany(OfferEvent, {
  foreignKey: "offer_id",
  as: "events",
  onDelete: "CASCADE",
});

OfferEvent.belongsTo(Offer, {
  foreignKey: "offer_id",
  as: "offer",
});

OfferEvent.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

// Phase 9 associations
Order.belongsTo(Offer, {
  foreignKey: "offer_id",
  as: "offer",
});

Offer.hasOne(Order, {
  foreignKey: "offer_id",
  as: "order",
});

Order.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(Order, {
  foreignKey: "listing_id",
  as: "orders",
});

Order.belongsTo(User, {
  foreignKey: "buyer_id",
  as: "buyer",
});

User.hasMany(Order, {
  foreignKey: "buyer_id",
  as: "buyer_orders",
});

Order.belongsTo(User, {
  foreignKey: "farmer_id",
  as: "farmer",
});

User.hasMany(Order, {
  foreignKey: "farmer_id",
  as: "farmer_orders",
});

Order.hasOne(OrderItem, {
  foreignKey: "order_id",
  as: "item",
  onDelete: "CASCADE",
});

OrderItem.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

OrderItem.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

Order.hasMany(OrderEvent, {
  foreignKey: "order_id",
  as: "events",
  onDelete: "CASCADE",
});

OrderEvent.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Order.hasMany(OrderFarmerAllocation, {
  foreignKey: "order_id",
  as: "farmer_allocations",
  onDelete: "CASCADE",
});

OrderFarmerAllocation.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

OrderFarmerAllocation.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

OrderFarmerAllocation.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

OrderFarmerAllocation.belongsTo(CooperativeListingAllocation, {
  foreignKey: "allocation_id",
  as: "listing_allocation",
});

OrderFarmerAllocation.belongsTo(ListingFarmerContribution, {
  foreignKey: "contribution_id",
  as: "contribution",
});

OrderFarmerAllocation.belongsTo(CooperativeInventoryBatch, {
  foreignKey: "batch_id",
  as: "batch",
});

Offer.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});



BuyerEnquiry.belongsTo(User, { foreignKey: "buyer_user_id", as: "buyer" });
BuyerEnquiry.belongsTo(CooperativeProfile, { foreignKey: "cooperative_id", as: "cooperative" });
BuyerEnquiry.belongsTo(ProduceListing, { foreignKey: "listing_id", as: "listing" });
BuyerEnquiry.belongsTo(Conversation, { foreignKey: "conversation_id", as: "conversation" });
BuyerEnquiry.belongsTo(Offer, { foreignKey: "offer_id", as: "offer" });
BuyerEnquiry.belongsTo(Order, { foreignKey: "order_id", as: "order" });
CooperativeProfile.hasMany(BuyerEnquiry, { foreignKey: "cooperative_id", as: "buyer_enquiries" });
Order.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

OrderEvent.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

Order.hasOne(InventoryReservation, {
  foreignKey: "order_id",
  as: "reservation",
  onDelete: "CASCADE",
});

InventoryReservation.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

InventoryReservation.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(InventoryReservation, {
  foreignKey: "listing_id",
  as: "reservations",
});

Order.hasMany(Payment, {
  foreignKey: "order_id",
  as: "payments",
  onDelete: "CASCADE",
});

Payment.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Order.hasMany(Refund, {
  foreignKey: "order_id",
  as: "refunds",
  onDelete: "CASCADE",
});

Refund.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Payment.hasMany(Refund, {
  foreignKey: "payment_id",
  as: "refunds",
  onDelete: "RESTRICT",
});

Refund.belongsTo(Payment, {
  foreignKey: "payment_id",
  as: "payment",
});

Refund.belongsTo(User, {
  foreignKey: "requested_by_user_id",
  as: "requested_by",
});

// Phase 10 associations
User.hasOne(TransporterProfile, {
  foreignKey: "user_id",
  as: "transporter_profile",
  onDelete: "CASCADE",
});

TransporterProfile.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

TransporterProfile.belongsTo(User, {
  foreignKey: "approved_by_user_id",
  as: "approved_by",
});

Order.hasMany(Delivery, {
  foreignKey: "order_id",
  as: "deliveries",
  onDelete: "CASCADE",
});

Delivery.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Delivery.belongsTo(User, {
  foreignKey: "buyer_id",
  as: "buyer",
});

Delivery.belongsTo(User, {
  foreignKey: "farmer_id",
  as: "farmer",
});

Delivery.belongsTo(User, {
  foreignKey: "transporter_id",
  as: "transporter",
});

Delivery.belongsTo(User, {
  foreignKey: "created_by_user_id",
  as: "creator",
});

User.hasMany(Delivery, {
  foreignKey: "transporter_id",
  as: "transport_deliveries",
});

Delivery.hasMany(DeliveryHistory, {
  foreignKey: "delivery_id",
  as: "history",
  onDelete: "CASCADE",
});

DeliveryHistory.belongsTo(Delivery, {
  foreignKey: "delivery_id",
  as: "delivery",
});

DeliveryHistory.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

Delivery.hasMany(DeliveryLocationPing, {
  foreignKey: "delivery_id",
  as: "location_pings",
  onDelete: "CASCADE",
});

DeliveryLocationPing.belongsTo(Delivery, {
  foreignKey: "delivery_id",
  as: "delivery",
});

User.hasMany(DeliveryLocationPing, {
  foreignKey: "reporter_user_id",
  as: "reported_delivery_locations",
  onDelete: "CASCADE",
});

DeliveryLocationPing.belongsTo(User, {
  foreignKey: "reporter_user_id",
  as: "reporter",
});

// Phase 11 associations
User.hasMany(Notification, {
  foreignKey: "user_id",
  as: "notifications",
  onDelete: "CASCADE",
});

Notification.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

Notification.hasMany(NotificationDelivery, {
  foreignKey: "notification_id",
  as: "deliveries",
  onDelete: "CASCADE",
});

NotificationDelivery.belongsTo(Notification, {
  foreignKey: "notification_id",
  as: "notification",
});

NotificationDelivery.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasOne(NotificationPreference, {
  foreignKey: "user_id",
  as: "notification_preference",
  onDelete: "CASCADE",
});

NotificationPreference.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

// Phase 12 associations
Review.belongsTo(User, {
  foreignKey: "reviewer_id",
  as: "reviewer",
});

Review.belongsTo(User, {
  foreignKey: "reviewed_user_id",
  as: "reviewed_user",
});

User.hasMany(Review, {
  foreignKey: "reviewer_id",
  as: "given_reviews",
});

User.hasMany(Review, {
  foreignKey: "reviewed_user_id",
  as: "received_reviews",
});

Review.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Review.belongsTo(Delivery, {
  foreignKey: "delivery_id",
  as: "delivery",
});

Review.belongsTo(User, {
  foreignKey: "hidden_by_user_id",
  as: "hidden_by",
});

Review.hasMany(ReviewReport, {
  foreignKey: "review_id",
  as: "reports",
  onDelete: "CASCADE",
});

ReviewReport.belongsTo(Review, {
  foreignKey: "review_id",
  as: "review",
});

ReviewReport.belongsTo(User, {
  foreignKey: "reporter_id",
  as: "reporter",
});

ReviewReport.belongsTo(User, {
  foreignKey: "reviewed_by",
  as: "reviewed_by_user",
});

Review.hasMany(ReviewHistory, {
  foreignKey: "review_id",
  as: "history",
  onDelete: "CASCADE",
});

ReviewHistory.belongsTo(Review, {
  foreignKey: "review_id",
  as: "review",
});

ReviewHistory.belongsTo(ReviewReport, {
  foreignKey: "report_id",
  as: "report",
});

ReviewHistory.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

Verification.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(Verification, {
  foreignKey: "user_id",
  as: "verifications",
  onDelete: "CASCADE",
});

Verification.belongsTo(User, {
  foreignKey: "reviewed_by",
  as: "reviewed_by_user",
});

Verification.hasMany(VerificationDocument, {
  foreignKey: "verification_id",
  as: "documents",
  onDelete: "CASCADE",
});

VerificationDocument.belongsTo(Verification, {
  foreignKey: "verification_id",
  as: "verification",
});

VerificationDocument.belongsTo(User, {
  foreignKey: "uploaded_by_user_id",
  as: "uploaded_by",
});

Verification.hasMany(VerificationHistory, {
  foreignKey: "verification_id",
  as: "history",
  onDelete: "CASCADE",
});

VerificationHistory.belongsTo(Verification, {
  foreignKey: "verification_id",
  as: "verification",
});

VerificationHistory.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

// Phase 13 associations
MarketObservation.belongsTo(User, {
  foreignKey: "submitted_by_user_id",
  as: "submitted_by",
});

User.hasMany(MarketObservation, {
  foreignKey: "submitted_by_user_id",
  as: "market_observations",
  onDelete: "CASCADE",
});

MarketObservation.belongsTo(User, {
  foreignKey: "reviewed_by_user_id",
  as: "reviewed_by",
});

MarketObservation.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProfile.hasMany(MarketObservation, {
  foreignKey: "cooperative_id",
  as: "market_observations",
});

MarketObservation.belongsTo(ProduceType, {
  foreignKey: "produce_type_id",
  as: "produce_type",
});

ProduceType.hasMany(MarketObservation, {
  foreignKey: "produce_type_id",
  as: "market_observations",
});

MarketObservation.belongsTo(ProduceCategory, {
  foreignKey: "produce_category_id",
  as: "produce_category",
});

ProduceCategory.hasMany(MarketObservation, {
  foreignKey: "produce_category_id",
  as: "market_observations",
});

MarketPrice.belongsTo(ProduceType, {
  foreignKey: "produce_type_id",
  as: "produce_type",
});

ProduceType.hasMany(MarketPrice, {
  foreignKey: "produce_type_id",
  as: "market_prices",
});

MarketPrice.belongsTo(ProduceCategory, {
  foreignKey: "produce_category_id",
  as: "produce_category",
});

ProduceCategory.hasMany(MarketPrice, {
  foreignKey: "produce_category_id",
  as: "market_prices",
});

MarketPrice.belongsTo(MarketObservation, {
  foreignKey: "market_observation_id",
  as: "market_observation",
});

MarketObservation.hasOne(MarketPrice, {
  foreignKey: "market_observation_id",
  as: "market_price",
});

MarketPrice.belongsTo(User, {
  foreignKey: "created_by_user_id",
  as: "created_by",
});

MarketInsight.belongsTo(ProduceType, {
  foreignKey: "produce_type_id",
  as: "produce_type",
});

ProduceType.hasMany(MarketInsight, {
  foreignKey: "produce_type_id",
  as: "market_insights",
});

MarketInsight.belongsTo(ProduceCategory, {
  foreignKey: "produce_category_id",
  as: "produce_category",
});

ProduceCategory.hasMany(MarketInsight, {
  foreignKey: "produce_category_id",
  as: "market_insights",
});

// Phase 14 associations
AIConfiguration.belongsTo(User, {
  foreignKey: "updated_by_user_id",
  as: "updated_by",
});

AgriculturalKnowledge.belongsTo(User, {
  foreignKey: "created_by_user_id",
  as: "created_by",
});

AgriculturalKnowledge.belongsTo(User, {
  foreignKey: "approved_by_user_id",
  as: "approved_by",
});

User.hasMany(AgriculturalKnowledge, {
  foreignKey: "created_by_user_id",
  as: "created_knowledge",
  onDelete: "CASCADE",
});

AIConversation.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(AIConversation, {
  foreignKey: "user_id",
  as: "ai_conversations",
  onDelete: "CASCADE",
});

AIConversation.hasMany(AIConversationMessage, {
  foreignKey: "conversation_id",
  as: "messages",
  onDelete: "CASCADE",
});

AIConversationMessage.belongsTo(AIConversation, {
  foreignKey: "conversation_id",
  as: "conversation",
});

Recommendation.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(Recommendation, {
  foreignKey: "user_id",
  as: "recommendations",
  onDelete: "CASCADE",
});

IntegrityAssessment.belongsTo(User, {
  foreignKey: "subject_user_id",
  as: "subject_user",
});

IntegrityAssessment.belongsTo(User, {
  foreignKey: "assigned_admin_user_id",
  as: "assigned_admin",
});

IntegrityAssessment.belongsTo(User, {
  foreignKey: "reviewed_by_user_id",
  as: "reviewed_by",
});

User.hasMany(IntegrityAssessment, {
  foreignKey: "subject_user_id",
  as: "integrity_assessments",
  onDelete: "CASCADE",
});

IntegrityAssessment.hasMany(IntegrityReviewHistory, {
  foreignKey: "assessment_id",
  as: "review_history",
  onDelete: "CASCADE",
});

IntegrityReviewHistory.belongsTo(IntegrityAssessment, {
  foreignKey: "assessment_id",
  as: "assessment",
});

IntegrityReviewHistory.belongsTo(User, {
  foreignKey: "admin_user_id",
  as: "admin_user",
});

AIUsageLog.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(AIUsageLog, {
  foreignKey: "user_id",
  as: "ai_usage_logs",
  onDelete: "CASCADE",
});

// Phase 8A associations — append-only administrative audit trail.
AdminAuditLog.belongsTo(User, {
  foreignKey: "admin_user_id",
  as: "admin",
});

User.hasMany(AdminAuditLog, {
  foreignKey: "admin_user_id",
  as: "admin_audit_logs",
  onDelete: "SET NULL",
});

// Phase 16 associations — cooperative-only agents, farmer consent and safety.

AgentInvitation.belongsTo(CooperativeProfile, { foreignKey: "cooperative_id", as: "cooperative" });
CooperativeProfile.hasMany(AgentInvitation, { foreignKey: "cooperative_id", as: "agent_invitations" });
AgentInvitation.belongsTo(User, { foreignKey: "invited_by_user_id", as: "invited_by" });
AgentInvitation.belongsTo(User, { foreignKey: "invited_user_id", as: "invited_user" });
AgentInvitation.belongsTo(User, { foreignKey: "approved_by_user_id", as: "approved_by" });

AgentApplication.belongsTo(CooperativeProfile, { foreignKey: "cooperative_id", as: "cooperative" });
CooperativeProfile.hasMany(AgentApplication, { foreignKey: "cooperative_id", as: "agent_applications" });
AgentApplication.belongsTo(User, { foreignKey: "agent_user_id", as: "agent" });
User.hasMany(AgentApplication, { foreignKey: "agent_user_id", as: "agent_applications" });
AgentApplication.belongsTo(User, { foreignKey: "reviewed_by_user_id", as: "reviewed_by" });

AssistedFarmerRegistration.belongsTo(CooperativeProfile, { foreignKey: "cooperative_id", as: "cooperative" });
CooperativeProfile.hasMany(AssistedFarmerRegistration, { foreignKey: "cooperative_id", as: "assisted_farmer_registrations" });
AssistedFarmerRegistration.belongsTo(User, { foreignKey: "agent_user_id", as: "agent" });
AssistedFarmerRegistration.belongsTo(User, { foreignKey: "farmer_user_id", as: "farmer_user" });
AssistedFarmerRegistration.belongsTo(FarmerProfile, { foreignKey: "farmer_profile_id", as: "farmer_profile" });
AssistedFarmerRegistration.belongsTo(User, { foreignKey: "reviewed_by_user_id", as: "reviewed_by" });

AgentProfile.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(AgentProfile, {
  foreignKey: "user_id",
  as: "agent_profiles",
  onDelete: "CASCADE",
});

AgentProfile.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProfile.hasMany(AgentProfile, {
  foreignKey: "cooperative_id",
  as: "agent_profiles",
  onDelete: "CASCADE",
});

AgentProfile.belongsTo(User, {
  foreignKey: "invited_by_user_id",
  as: "invited_by",
});

AgentProfile.belongsTo(User, {
  foreignKey: "verified_by_user_id",
  as: "verified_by",
});

AgentProfile.hasMany(AgentVerificationRecord, {
  foreignKey: "agent_profile_id",
  as: "verification_records",
  onDelete: "CASCADE",
});

AgentVerificationRecord.belongsTo(AgentProfile, {
  foreignKey: "agent_profile_id",
  as: "agent_profile",
});

AgentVerificationRecord.belongsTo(User, {
  foreignKey: "submitted_by_user_id",
  as: "submitted_by",
});

AgentVerificationRecord.belongsTo(User, {
  foreignKey: "reviewed_by_user_id",
  as: "reviewed_by",
});

FarmerAgentRelationship.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

User.hasMany(FarmerAgentRelationship, {
  foreignKey: "farmer_user_id",
  as: "agent_relationships",
  onDelete: "CASCADE",
});

FarmerAgentRelationship.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

User.hasMany(FarmerAgentRelationship, {
  foreignKey: "agent_user_id",
  as: "farmer_relationships",
  onDelete: "CASCADE",
});

FarmerAgentRelationship.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProfile.hasMany(FarmerAgentRelationship, {
  foreignKey: "cooperative_id",
  as: "farmer_relationships",
  onDelete: "CASCADE",
});

FarmerAgentRelationship.belongsTo(AgentProfile, {
  foreignKey: "agent_profile_id",
  as: "agent_profile",
});

AgentProfile.hasMany(FarmerAgentRelationship, {
  foreignKey: "agent_profile_id",
  as: "farmer_relationships",
});

FarmerAgentRelationship.hasMany(FarmerAgentPermission, {
  foreignKey: "relationship_id",
  as: "permissions",
  onDelete: "CASCADE",
});

FarmerAgentPermission.belongsTo(FarmerAgentRelationship, {
  foreignKey: "relationship_id",
  as: "relationship",
});

FarmerAgentPermission.belongsTo(User, {
  foreignKey: "granted_by_user_id",
  as: "granted_by",
});

FarmerAgentRelationship.hasMany(FarmerConsentRecord, {
  foreignKey: "relationship_id",
  as: "consent_records",
  onDelete: "CASCADE",
});

FarmerConsentRecord.belongsTo(FarmerAgentRelationship, {
  foreignKey: "relationship_id",
  as: "relationship",
});

FarmerConsentRecord.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

FarmerConsentRecord.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

FarmerConsentRecord.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

FarmerActionApproval.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

User.hasMany(FarmerActionApproval, {
  foreignKey: "farmer_user_id",
  as: "action_approvals",
  onDelete: "CASCADE",
});

FarmerActionApproval.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

User.hasMany(FarmerActionApproval, {
  foreignKey: "agent_user_id",
  as: "requested_approvals",
  onDelete: "CASCADE",
});

FarmerActionApproval.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProfile.hasMany(FarmerActionApproval, {
  foreignKey: "cooperative_id",
  as: "action_approvals",
  onDelete: "CASCADE",
});

FarmerActionApproval.belongsTo(FarmerAgentRelationship, {
  foreignKey: "relationship_id",
  as: "relationship",
});

FarmerAgentRelationship.hasMany(FarmerActionApproval, {
  foreignKey: "relationship_id",
  as: "action_approvals",
});

FarmerComplaint.belongsTo(User, {
  foreignKey: "farmer_user_id",
  as: "farmer",
});

User.hasMany(FarmerComplaint, {
  foreignKey: "farmer_user_id",
  as: "complaints",
  onDelete: "CASCADE",
});

FarmerComplaint.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

User.hasMany(FarmerComplaint, {
  foreignKey: "agent_user_id",
  as: "agent_complaints",
  onDelete: "SET NULL",
});

FarmerComplaint.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProfile.hasMany(FarmerComplaint, {
  foreignKey: "cooperative_id",
  as: "complaints",
  onDelete: "SET NULL",
});

FarmerComplaint.belongsTo(Order, {
  foreignKey: "related_order_id",
  as: "related_order",
});

FarmerComplaint.belongsTo(ProduceListing, {
  foreignKey: "related_listing_id",
  as: "related_listing",
});

FarmerComplaint.belongsTo(User, {
  foreignKey: "assigned_admin_user_id",
  as: "assigned_admin",
});

FarmerComplaint.hasMany(ComplaintEvidence, {
  foreignKey: "complaint_id",
  as: "evidence",
  onDelete: "CASCADE",
});

ComplaintEvidence.belongsTo(FarmerComplaint, {
  foreignKey: "complaint_id",
  as: "complaint",
});

ComplaintEvidence.belongsTo(User, {
  foreignKey: "uploaded_by_user_id",
  as: "uploaded_by",
});

FarmerComplaint.hasMany(ComplaintInvestigation, {
  foreignKey: "complaint_id",
  as: "investigations",
  onDelete: "CASCADE",
});

ComplaintInvestigation.belongsTo(FarmerComplaint, {
  foreignKey: "complaint_id",
  as: "complaint",
});

ComplaintInvestigation.belongsTo(User, {
  foreignKey: "admin_user_id",
  as: "admin",
});

OrderFeeDisclosure.belongsTo(Order, {
  foreignKey: "order_id",
  as: "order",
});

Order.hasMany(OrderFeeDisclosure, {
  foreignKey: "order_id",
  as: "fee_disclosures",
  onDelete: "CASCADE",
});

OrderFeeDisclosure.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

OrderFeeDisclosure.belongsTo(User, {
  foreignKey: "agent_user_id",
  as: "agent",
});

OrderFeeDisclosure.belongsTo(User, {
  foreignKey: "agreed_by_farmer_user_id",
  as: "agreed_by_farmer",
});

OrderFeeDisclosure.belongsTo(FarmerActionApproval, {
  foreignKey: "farmer_approval_id",
  as: "farmer_approval",
});

// Phase 18 associations — controlled pilot configuration and feedback.
PilotConfiguration.belongsTo(User, {
  foreignKey: "created_by_user_id",
  as: "created_by",
});

User.hasMany(PilotConfiguration, {
  foreignKey: "created_by_user_id",
  as: "created_pilot_configurations",
  onDelete: "SET NULL",
});

PilotConfiguration.hasMany(PilotParticipant, {
  foreignKey: "pilot_configuration_id",
  as: "participants",
  onDelete: "CASCADE",
});

PilotParticipant.belongsTo(PilotConfiguration, {
  foreignKey: "pilot_configuration_id",
  as: "pilot_configuration",
});

PilotParticipant.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(PilotParticipant, {
  foreignKey: "user_id",
  as: "pilot_participations",
  onDelete: "CASCADE",
});

PilotParticipant.belongsTo(User, {
  foreignKey: "approved_by_user_id",
  as: "approved_by",
});

PilotFeedback.belongsTo(PilotConfiguration, {
  foreignKey: "pilot_configuration_id",
  as: "pilot_configuration",
});

PilotConfiguration.hasMany(PilotFeedback, {
  foreignKey: "pilot_configuration_id",
  as: "feedback",
  onDelete: "SET NULL",
});

PilotFeedback.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(PilotFeedback, {
  foreignKey: "user_id",
  as: "pilot_feedback",
  onDelete: "CASCADE",
});

PilotFeedback.belongsTo(User, {
  foreignKey: "assigned_admin_user_id",
  as: "assigned_admin",
});

PilotFeedback.belongsTo(FarmerComplaint, {
  foreignKey: "related_complaint_id",
  as: "related_complaint",
});

// Phase 17 associations
UssdSession.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(UssdSession, {
  foreignKey: "user_id",
  as: "ussd_sessions",
});

UssdSession.hasMany(UssdSessionEvent, {
  foreignKey: "ussd_session_id",
  as: "events",
  onDelete: "CASCADE",
});

UssdSessionEvent.belongsTo(UssdSession, {
  foreignKey: "ussd_session_id",
  as: "session",
});

VoiceCallSession.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(VoiceCallSession, {
  foreignKey: "user_id",
  as: "voice_call_sessions",
});

VoiceCallSession.hasMany(VoiceCallEvent, {
  foreignKey: "voice_call_session_id",
  as: "events",
  onDelete: "CASCADE",
});

VoiceCallEvent.belongsTo(VoiceCallSession, {
  foreignKey: "voice_call_session_id",
  as: "session",
});

TelecomSupportRequest.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(TelecomSupportRequest, {
  foreignKey: "user_id",
  as: "telecom_support_requests",
});

export {
  AdminAuditLog,
  AgentActivityLog,
  AgentApplication,
  AgentInvitation,
  AgentProfile,
  AgentVerificationRecord,
  AgriculturalKnowledge,
  AssistedFarmerRegistration,
  AIConfiguration,
  AIConversation,
  AIConversationMessage,
  AIUsageLog,
  BuyerRequest,
  Conversation,
  ConversationParticipant,
  CooperativeAgentAssignment,
  CooperativeMembership,
  CooperativeProfile,
  CooperativeReviewHistory,
  ComplaintEvidence,
  ComplaintInvestigation,
  Delivery,
  DeliveryHistory,
  DeliveryLocationPing,
  EmailVerificationToken,
  FarmerActionApproval,
  FarmerAgentPermission,
  FarmerAgentRelationship,
  FarmerComplaint,
  FarmerConsentRecord,
  FarmerProfile,
  IntegrityAssessment,
  IntegrityReviewHistory,
  InventoryAdjustment,
  InventoryReservation,
  MarketInsight,
  MarketObservation,
  MarketPrice,
  Message,
  MessageAttachment,
  CallSession,
  Notification,
  NotificationDelivery,
  NotificationPreference,
  Offer,
  OfferEvent,
  Order,
  OrderFarmerAllocation,
  BuyerEnquiry,
  OrderEvent,
  OrderFeeDisclosure,
  OrderItem,
  Payment,
  PasswordResetToken,
  PaymentWebhookEvent,
  PilotConfiguration,
  PilotFeedback,
  PilotParticipant,
  Refund,
  Review,
  ReviewHistory,
  ReviewReport,
  PhoneOtp,
  ProduceCategory,
  ProduceListing,
  ProduceListingImage,
  ProduceType,
  Recommendation,
  RefreshToken,
  Role,
  TelecomSupportRequest,
  TelecomWebhookEvent,
  TransporterProfile,
  UssdSession,
  UssdSessionEvent,
  User,
  UserPassword,
  UserProfile,
  UserRole,
  Verification,
  VerificationDocument,
  VerificationHistory,
  VoiceCallEvent,
  VoiceCallSession,
  // Phase 14 — Location models
  Country,
  AdministrativeRegion,
  LocalAdministrativeArea,
  LocationDataCoverage,
  // Cooperative Upgrade Phase 3 — Cooperative Managed Farmer models
  CooperativeManagedFarmer,
  CooperativeFarmerConsent,
  CooperativeFarmerAuditLog,
  // Cooperative Upgrade Phase 4 — Staff Management
  CooperativeStaff,
  CooperativeStaffAuditLog,
  // Cooperative Upgrade Phase 5 — Produce Intake & Inventory
  CooperativeProduceIntake,
  CooperativeInventoryBatch,
  InventoryMovement,
  ProduceQualityInspection,
  // Cooperative Upgrade Phase 6 — Unified Marketplace
  CooperativeListingAllocation,
  ListingFarmerContribution,
  FarmerSellingAuthorization,
};

// ─── Cooperative Upgrade Phase 4: Staff associations ──────────────────────────

CooperativeProfile.hasMany(CooperativeStaff, {
  foreignKey: "cooperative_id",
  as: "staff_members",
  onDelete: "CASCADE",
});

CooperativeStaff.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeStaff.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

User.hasMany(CooperativeStaff, {
  foreignKey: "user_id",
  as: "staff_memberships",
  onDelete: "SET NULL",
});

CooperativeStaff.belongsTo(User, {
  foreignKey: "invited_by_user_id",
  as: "invited_by",
});

// ─── Cooperative Upgrade Phase 5: Produce Intake & Inventory associations ────

CooperativeProduceIntake.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeProduceIntake.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

CooperativeManagedFarmer.hasMany(CooperativeProduceIntake, {
  foreignKey: "farmer_id",
  as: "produce_intakes",
});

CooperativeInventoryBatch.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeInventoryBatch.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

CooperativeManagedFarmer.hasMany(CooperativeInventoryBatch, {
  foreignKey: "farmer_id",
  as: "inventory_batches",
});

CooperativeInventoryBatch.belongsTo(CooperativeProduceIntake, {
  foreignKey: "intake_id",
  as: "intake",
});

CooperativeProduceIntake.hasOne(CooperativeInventoryBatch, {
  foreignKey: "intake_id",
  as: "inventory_batch",
});

InventoryMovement.belongsTo(CooperativeInventoryBatch, {
  foreignKey: "batch_id",
  as: "batch",
});

CooperativeInventoryBatch.hasMany(InventoryMovement, {
  foreignKey: "batch_id",
  as: "movements",
});

ProduceQualityInspection.belongsTo(CooperativeProduceIntake, {
  foreignKey: "intake_id",
  as: "intake",
});

CooperativeProduceIntake.hasMany(ProduceQualityInspection, {
  foreignKey: "intake_id",
  as: "quality_inspections",
});

ProduceQualityInspection.belongsTo(CooperativeInventoryBatch, {
  foreignKey: "batch_id",
  as: "batch",
});

// ─── Cooperative Upgrade Phase 6: Marketplace associations ───────────────────

CooperativeProfile.hasMany(ProduceListing, {
  foreignKey: "cooperative_id",
  as: "cooperative_listings",
});

ProduceListing.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeListingAllocation.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(CooperativeListingAllocation, {
  foreignKey: "listing_id",
  as: "allocations",
});

CooperativeListingAllocation.belongsTo(CooperativeInventoryBatch, {
  foreignKey: "batch_id",
  as: "batch",
});

CooperativeInventoryBatch.hasMany(CooperativeListingAllocation, {
  foreignKey: "batch_id",
  as: "listing_allocations",
});

CooperativeListingAllocation.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

ListingFarmerContribution.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(ListingFarmerContribution, {
  foreignKey: "listing_id",
  as: "farmer_contributions",
});

ListingFarmerContribution.belongsTo(CooperativeListingAllocation, {
  foreignKey: "allocation_id",
  as: "allocation",
});

ListingFarmerContribution.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

FarmerSellingAuthorization.belongsTo(ProduceListing, {
  foreignKey: "listing_id",
  as: "listing",
});

ProduceListing.hasMany(FarmerSellingAuthorization, {
  foreignKey: "listing_id",
  as: "selling_authorizations",
});

FarmerSellingAuthorization.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "farmer_id",
  as: "farmer",
});

// ─── Phase 14: Location associations ──────────────────────────────────────────

Country.hasMany(AdministrativeRegion, {
  foreignKey: "country_id",
  as: "regions",
  onDelete: "CASCADE",
});
AdministrativeRegion.belongsTo(Country, {
  foreignKey: "country_id",
  as: "country",
});

AdministrativeRegion.hasMany(LocalAdministrativeArea, {
  foreignKey: "region_id",
  as: "lgas",
  onDelete: "CASCADE",
});
LocalAdministrativeArea.belongsTo(AdministrativeRegion, {
  foreignKey: "region_id",
  as: "region",
});

Country.hasOne(LocationDataCoverage, {
  foreignKey: "country_id",
  as: "coverage",
  onDelete: "CASCADE",
});
LocationDataCoverage.belongsTo(Country, {
  foreignKey: "country_id",
  as: "country",
});

// ─── Cooperative Upgrade Phase 3: Cooperative Managed Farmer associations ─────

CooperativeProfile.hasMany(CooperativeManagedFarmer, {
  foreignKey: "cooperative_id",
  as: "managed_farmers",
  onDelete: "CASCADE",
});

CooperativeManagedFarmer.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeManagedFarmer.belongsTo(User, {
  foreignKey: "registered_by_user_id",
  as: "registered_by",
});

CooperativeManagedFarmer.belongsTo(User, {
  foreignKey: "account_link_user_id",
  as: "linked_account",
});

CooperativeManagedFarmer.hasMany(CooperativeFarmerConsent, {
  foreignKey: "cooperative_farmer_id",
  as: "consents",
  onDelete: "CASCADE",
});

CooperativeFarmerConsent.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "cooperative_farmer_id",
  as: "farmer",
});

CooperativeFarmerConsent.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeFarmerConsent.belongsTo(User, {
  foreignKey: "recorded_by_user_id",
  as: "recorded_by",
});

CooperativeFarmerConsent.belongsTo(User, {
  foreignKey: "withdrawn_by_user_id",
  as: "withdrawn_by",
});

CooperativeManagedFarmer.hasMany(CooperativeFarmerAuditLog, {
  foreignKey: "cooperative_farmer_id",
  as: "audit_logs",
  onDelete: "CASCADE",
});

CooperativeFarmerAuditLog.belongsTo(CooperativeManagedFarmer, {
  foreignKey: "cooperative_farmer_id",
  as: "farmer",
});

CooperativeFarmerAuditLog.belongsTo(CooperativeProfile, {
  foreignKey: "cooperative_id",
  as: "cooperative",
});

CooperativeFarmerAuditLog.belongsTo(User, {
  foreignKey: "actor_user_id",
  as: "actor",
});

export { sequelize } from "../sequelize.js";
