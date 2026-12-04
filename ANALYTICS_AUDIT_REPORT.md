# AgroConnect Analytics System Audit Report
**Phase 13: Advanced Analytics & Business Intelligence**

**Date:** December 4, 2024  
**Status:** Pre-Implementation Audit

---

## Executive Summary

This audit reviews AgroConnect's existing data structures, models, and endpoints to identify what analytics can be accurately implemented based on **real database records**.

**Key Findings:**
- ✅ Comprehensive user, order, and transaction data available
- ✅ Platform fee structure exists via `order_fee_disclosures`
- ✅ Basic admin overview endpoint already implemented
- ✅ Complete order lifecycle tracking
- ✅ Payment and refund tracking with Paystack
- ✅ Delivery tracking with transporter assignments
- ✅ Reviews and dispute management (Phase 11/12)
- ✅ Market data and insights (Phase 13 market module)
- ⚠️ No geographic coordinates stored (only text locations)
- ⚠️ No dedicated analytics module yet

---

## 1. DATABASE MODELS AVAILABLE

### Core User Models
- **User** - Base user accounts with status, phone, email
- **UserProfile** - Extended profile information
- **Role** & **UserRole** - RBAC system (farmer, buyer, cooperative, transporter, admin, cooperative_agent)
- **FarmerProfile** - Farm details, experience, verification status
- **TransporterProfile** - Vehicle info, coverage areas, approval status
- **CooperativeProfile** - Cooperative details, verification, membership

### Marketplace Models
- **ProduceCategory** & **ProduceType** - Produce catalog
- **ProduceListing** - Listings with quantity tracking (available, reserved, sold)
- **ProduceListingImage** - Listing images
- **InventoryAdjustment** - Audit trail for stock changes
- **BuyerRequest** - Buyer demand requests

### Transaction Models
- **Offer** - Offers and counteroffers with negotiation
- **OfferEvent** - Immutable offer audit log
- **Order** - Order with status lifecycle and payment tracking
- **OrderItem** - Line items for orders
- **OrderEvent** - Immutable order audit log
- **OrderFeeDisclosure** - **Platform fees, cooperative fees, agent fees** ⭐

### Payment Models
- **Payment** - Paystack payment attempts, amounts, status
- **PaymentWebhookEvent** - Webhook delivery log
- **Refund** - Refund requests and status
- **InventoryReservation** - Reservation lifecycle

### Delivery Models
- **Delivery** - Delivery requests with status lifecycle
- **DeliveryHistory** - Immutable delivery audit trail
- **DeliveryLocationPing** - GPS tracking (if used)

### Trust & Safety Models
- **Review** - User ratings and reviews
- **ReviewReport** - Review moderation
- **ReviewHistory** - Review audit trail
- **Verification** - Identity verification requests
- **VerificationDocument** - Document uploads
- **FarmerComplaint** - Farmer complaints
- **ComplaintInvestigation** & **ComplaintEvidence** - Investigation tracking
- **IntegrityAssessment** - AI integrity checks

### Communication Models
- **Conversation** & **ConversationParticipant** - Messaging
- **Message** & **MessageAttachment** - Messages with attachments
- **CallSession** - Voice/video call logs
- **Notification** & **NotificationDelivery** - Notification tracking
- **NotificationPreference** - User notification preferences

### Cooperative & Agent Models
- **CooperativeMembership** - Farmer memberships
- **CooperativeAgentAssignment** - Agent assignments
- **AgentProfile** - Agent details
- **AgentActivityLog** - Agent action audit
- **AgentVerificationRecord** - Agent verification
- **FarmerAgentRelationship** - Farmer-agent relationships
- **FarmerAgentPermission** - Granular permissions
- **FarmerActionApproval** - Action approval workflow
- **FarmerConsentRecord** - Consent tracking

### Market Data Models
- **MarketObservation** - Submitted price observations
- **MarketPrice** - Normalized, verified prices
- **MarketInsight** - Deterministic market insights

### AI & Knowledge Models
- **AIConversation** & **AIConversationMessage** - AI chat history
- **AgriculturalKnowledge** - Approved knowledge base
- **Recommendation** - AI recommendations
- **AIUsageLog** - AI usage tracking
- **AIConfiguration** - AI settings

### Admin & Audit Models
- **AdminAuditLog** - Admin action audit trail
- **PhoneOtp** & **EmailVerificationToken** - Verification tokens
- **RefreshToken** & **PasswordResetToken** - Auth tokens

---

## 2. EXISTING ADMIN ENDPOINTS

**Current Admin Router** (`/api/admin/`)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/overview` | GET | Platform overview statistics ⭐ |
| `/users` | GET | List users with filters |
| `/users/:userId` | GET | Get user details |
| `/users/:userId/status` | PATCH | Update user status |
| `/transporters` | GET | List transporters |
| `/transporters/:id/reject` | PATCH | Reject transporter |
| `/listings` | GET | List listings |
| `/listings/:id/moderate` | PATCH | Moderate listing |
| `/orders` | GET | List orders |
| `/orders/:orderId` | GET | Get order details |
| `/payments` | GET | List payments |
| `/audit-logs` | GET | List admin audit logs |

### Current Overview Metrics

The existing `getAdminOverview()` returns:

```typescript
{
  totalUsers: number,
  totalFarmers: number,
  totalBuyers: number,
  registeredCooperatives: number,
  approvedTransporters: number,
  pendingTransporters: number,
  pendingCooperatives: number,
  activeListings: number,
  activeBuyerRequests: number,
  totalOrders: number,
  successfulPayments: number,
  pendingPayments: number,
  commission: number, // Total platform commission
  activeDeliveries: number,
  pendingComplaints: number,
  openIntegrityIssues: number
}
```

**✅ This provides a solid foundation but:**
- No date filtering
- No trends or time-series data
- No completed transaction metrics
- No detailed breakdowns

---

## 3. TRANSACTION VALUE VS PLATFORM REVENUE

### ✅ Clear Data Model

**Transaction Value** = Order `total_amount` field

**Platform Revenue** = SUM of `OrderFeeDisclosure.amount_minor` where `fee_type = 'platform_commission'`

**Other Fees:**
- `cooperative_service_fee` - Goes to cooperative
- `agent_service_fee` - Goes to agent
- `other` - Other deductions

### Payment Status Tracking

**Completed Transaction Criteria:**
- Order `payment_status` = `'paid'` OR `'partially_refunded'`
- Payment `status` = `'success'`
- Order `status` ≠ `'cancelled'`

**Refund Handling:**
- Refund records track amount refunded
- `partially_refunded` status indicates partial refund
- Net transaction = Gross - Refunds

---

## 4. ORDER LIFECYCLE

### Order Statuses
```
pending_payment → paid → processing → ready_for_delivery → 
in_transit → delivered → completed
```

**Terminal States:**
- `completed` - Successfully completed ✅
- `cancelled` - Order cancelled ❌
- `payment_failed` - Payment failed ❌
- `refunded` - Fully refunded ❌

### Payment Statuses
- `pending` - Awaiting payment
- `paid` - Successfully paid ✅
- `failed` - Payment failed ❌
- `refunded` - Fully refunded ❌
- `partially_refunded` - Partial refund ⚠️

**Analytics Rules:**
- **Completed Transactions:** `payment_status IN ('paid', 'partially_refunded')` AND `status != 'cancelled'`
- **Active Orders:** `status IN ('paid', 'processing', 'ready_for_delivery', 'in_transit', 'delivered')`
- **Failed Orders:** `payment_status = 'failed'` OR `status = 'payment_failed'`

---

## 5. DELIVERY & TRANSPORTER TRACKING

### Delivery Statuses
```
pending → assigned → accepted → picked_up → 
in_transit → delivered → completed
```

**Terminal States:**
- `completed` - Delivery completed ✅
- `cancelled` - Delivery cancelled ❌
- `failed` - Delivery failed ❌

### Transporter Approval
- `approval_status`: `pending`, `approved`, `rejected`, `suspended`
- `availability_status`: `available`, `unavailable`, `suspended`

**Active Transporter** = `approval_status = 'approved'` AND `availability_status = 'available'`

---

## 6. GEOGRAPHIC DATA

### Available Location Fields

**Users:**
- `UserProfile`: country, state_or_region, local_government_area, city_or_community

**Farmers:**
- `FarmerProfile`: farm_location (text)

**Listings:**
- `ProduceListing`: country, state_or_region, local_government_area, community, collection_location

**Cooperatives:**
- `CooperativeProfile`: country, state_or_region, local_government_area, community, address

**Transporters:**
- `TransporterProfile`: operating_location (text), coverage_areas (text array)

**Deliveries:**
- `Delivery`: pickup_location (text), delivery_location (text)
- `DeliveryLocationPing`: latitude, longitude (if GPS tracking is used)

**⚠️ Limitations:**
- No standardized coordinates for users/listings
- Locations are free-text fields
- Cannot create accurate pin-point maps
- **Can create regional aggregations** (state/LGA level)

**✅ Solution:**
- Use text-based regional grouping
- Display aggregated statistics by state/region
- Use Mapbox for regional boundaries (not individual pins)
- Show fallback tables when map data unavailable

---

## 7. REVIEW & DISPUTE SYSTEM

### Reviews
- **Review**: rating (1-5), title, comment, is_hidden
- **ReviewHistory**: Audit trail for edits and moderation
- **ReviewReport**: User reports on reviews

**Available Metrics:**
- Average rating per user
- Review count
- Reported review count
- Hidden review count
- Review submission trends

### Complaints & Disputes
- **FarmerComplaint**: status, category, severity
- **ComplaintInvestigation**: investigation records
- **IntegrityAssessment**: AI-generated integrity flags

**Statuses:** `submitted`, `acknowledged`, `under_review`, `resolved`, `dismissed`, `escalated`, `awaiting_information`

**Available Metrics:**
- Open complaints count
- Resolved complaints count
- Average resolution time
- Complaint categories
- Escalated complaint count

---

## 8. COOPERATIVE ANALYTICS

### Available Data
- Cooperative registration and approval status
- Membership counts and status
- Agent assignments
- Member listings and orders
- Agent activity logs

**Metrics:**
- Total cooperatives (approved, pending, suspended)
- Members per cooperative
- Active members
- Listings by cooperative members
- Transactions by cooperative members
- Agent activity

**Privacy Considerations:**
- Cooperatives see only their own member data
- Admins see all cooperative data
- Agents see only assigned cooperative data

---

## 9. MARKETPLACE ANALYTICS

### Listing Metrics
- **Status:** draft, published, paused, sold_out, closed, expired
- **Inventory:** available_quantity, reserved_quantity, sold_quantity
- **Pricing:** price_per_unit, currency, unit

**Active Listing** = `status = 'published'` AND `available_quantity > 0` AND (`expiry_date IS NULL` OR `expiry_date >= NOW()`)

### Buyer Request Metrics
- **Status:** open, paused, fulfilled, cancelled, expired
- Demand by produce type/category
- Price ranges
- Quantity requested

**Active Request** = `status = 'open'` AND (`expiry_date IS NULL` OR `expiry_date >= NOW()`)

---

## 10. AI & KNOWLEDGE ANALYTICS

### Available Metrics
- AI conversation count
- AI message count
- Recommendations generated
- Integrity assessments performed
- Knowledge base entries
- Usage logs (user, timestamp, tokens used)

**AI Provider:** Configurable (OpenAI-compatible API)
**AI Features:**
- Chat assistant
- Recommendations
- Integrity checks
- Knowledge retrieval

---

## 11. NOTIFICATION & COMMUNICATION

### Metrics Available
- Notifications sent (by type, channel)
- Delivery success/failure rates
- Notification preferences
- Conversations count
- Messages sent
- Call sessions

---

## 12. MISSING DATA POINTS

### ❌ Not Recorded
- User last login timestamp (only created_at)
- Listing views/impressions
- Search queries
- Click-through rates
- Time spent on platform
- Device/browser info (except refresh token user_agent)
- Cart abandonment (no cart system)
- Wishlist activity (no wishlist system)

### ⚠️ Limited Data
- Geographic coordinates (text-only locations)
- Payment provider fees (not broken down)
- Exact delivery GPS routes (pings exist but may not be used)

---

## 13. ANALYTICS STRATEGY

### ✅ Can Be Accurately Implemented

**User Analytics:**
- Registration counts and trends
- Role distribution
- User status distribution
- Verification status

**Farmer Analytics:**
- Farmer count and growth
- Listings per farmer
- Sales per farmer
- Average order value
- Active vs inactive farmers

**Buyer Analytics:**
- Buyer count and growth
- Orders per buyer
- Purchase value per buyer
- Repeat purchase rate
- Active vs inactive buyers

**Marketplace Analytics:**
- Listing counts by status
- Listing counts by produce type/category
- Average listing price (same currency/unit)
- Inventory levels
- Listing expiry tracking

**Transaction Analytics:**
- Order counts by status
- Completed transaction count
- Gross transaction value
- Net transaction value (minus refunds)
- Average order value
- Order completion time
- Order cancellation rate

**Financial Analytics:**
- Total successful payments
- Failed payment count
- Payment success rate
- Platform commission revenue
- Cooperative/agent fees tracked
- Refund amounts
- Net revenue after refunds

**Delivery Analytics:**
- Delivery count by status
- Delivery completion rate
- Average delivery time
- Transporter performance
- Failed delivery rate

**Cooperative Analytics:**
- Cooperative count and status
- Membership counts
- Member activity
- Transactions by cooperative members

**Review Analytics:**
- Average rating per user role
- Review count
- Reported review rate
- Moderation actions

**Dispute Analytics:**
- Open complaint count
- Resolved complaint count
- Complaint categories
- Average resolution time

**Market Analytics:**
- Price trends (from market_prices)
- Supply/demand analysis (from market_observations)
- Market insights (from market_insights)

---

## 14. IMPLEMENTATION PRIORITIES

### Phase 1: Backend Analytics Services
1. Create `/analytics` module
2. Implement aggregate query services
3. Add date filtering utilities
4. Implement caching strategy

### Phase 2: Admin Analytics Endpoints
1. Extend existing admin overview
2. Add date filter support
3. Create detailed metric endpoints
4. Implement export functionality

### Phase 3: Role-Based Analytics
1. Farmer dashboard analytics
2. Buyer dashboard analytics
3. Cooperative dashboard analytics
4. Transporter dashboard analytics

### Phase 4: Frontend Implementation
1. Admin analytics dashboard
2. Charts and visualizations
3. Date range pickers
4. Export UI

### Phase 5: AI Integration
1. Connect to existing AI service
2. Analytics query interface
3. Natural language insights

---

## 15. PERFORMANCE CONSIDERATIONS

### Indexing Strategy
Existing indexes cover:
- User roles
- Order status and payment_status
- Listing status and expiry
- Delivery status
- Payment status
- Created_at timestamps

**Recommended Additional Indexes:**
- Composite (order.payment_status, order.created_at) for transaction analytics
- Composite (payment.status, payment.created_at) for payment analytics
- Composite (delivery.status, delivery.created_at) for delivery analytics

### Query Optimization
- Use aggregate queries at database level
- Avoid N+1 queries
- Paginate large result sets
- Cache non-sensitive aggregates (5-15 min TTL)
- Use date truncation for grouping (day, week, month)

---

## 16. SECURITY REQUIREMENTS

### Access Control
- ✅ Admin-only platform-wide analytics
- ✅ Financial data restricted to admin
- ✅ Farmers see only own data
- ✅ Buyers see only own data
- ✅ Cooperatives see only authorized data
- ✅ Agents see only assigned cooperative data

### Data Privacy
- ✅ No PII exposure in aggregates
- ✅ Location data at region level only
- ✅ Financial details admin-only
- ✅ Audit log for sensitive exports

---

## CONCLUSION

AgroConnect has a **comprehensive and well-structured database** that fully supports advanced analytics implementation.

**Key Strengths:**
1. Clear transaction value vs revenue separation via `OrderFeeDisclosure`
2. Complete order and payment lifecycle tracking
3. Immutable audit trails for critical events
4. Existing admin overview foundation
5. Rich marketplace and user data
6. Established review and dispute tracking

**Implementation Path:**
- Build on existing admin overview
- Add date filtering and trends
- Create dedicated analytics module
- Implement role-specific dashboards
- Add export functionality
- Integrate with existing AI service

**All analytics will use real database records. No fake data will be generated.**

---

**Audit Completed:** ✅  
**Ready for Implementation:** ✅  
**Next Step:** Stage 2 - Admin Analytics Dashboard Overview
