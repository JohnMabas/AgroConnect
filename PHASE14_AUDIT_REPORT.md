# AgroConnect Phase 14 — System Audit Report
**Location Management, Localization & Multi-Region Expansion**
**Date:** December 4, 2026 | **Status:** Pre-Implementation Audit

---

## 1. EXISTING LOCATION FUNCTIONALITY

### Already Implemented
- Language preference stored in `user_profiles.preferred_language` (default "en")
- Localization module at `/api/localization` for language preferences and USSD messages
- Supported languages: `en`, `ha`, `ig`, `yo`, `pcm` (Hausa, Igbo, Yoruba, Nigerian Pidgin)
- Location fields exist on all major models (see section 2)
- Transporter registration has a hardcoded `NIGERIAN_STATES` array (37 items including FCT)

### Missing
- No dedicated location database tables (Country, State, LGA, Locality)
- No `/api/locations/*` API endpoints
- No searchable dependent location dropdowns (all location fields are free-text inputs)
- No validation of state/LGA combinations against a canonical dataset
- No LGA data at all — farmers type LGA as free text
- No currency configuration table
- No measurement unit configuration table

---

## 2. EXISTING LOCATION-RELATED DATABASE FIELDS

### user_profiles
- `country` (STRING 100, nullable)
- `state_or_region` (STRING 150, nullable)
- `local_government_area` (STRING 150, nullable)
- `city_or_community` (STRING 150, nullable)
- `preferred_language` (STRING 50, default "en")

### farmer_profiles
- `village` (STRING 150, nullable)
- `ward` (STRING 150, nullable)
- `lga` (STRING 150, nullable)
- `state_or_region` (STRING 150, nullable)
- `country` (STRING 100, nullable)
- `farm_location` (TEXT, free-text)

### cooperative_profiles
- `country` (STRING 100, default "Nigeria")  ← hardcoded
- `state_or_region` (STRING 150, nullable)
- `local_government_area` (STRING 150, nullable)
- `community` (STRING 150, nullable)
- `address` (TEXT, nullable)

### transporter_profiles
- `operating_location` (TEXT, free-text)
- `coverage_areas` (ARRAY(TEXT), free-text array)

### produce_listings
- `country` (STRING 100, default "Nigeria")  ← hardcoded
- `state_or_region` (STRING 150, nullable)
- `local_government_area` (STRING 150, nullable)
- `community` (STRING 150, nullable)
- `collection_location` (TEXT, free-text)

### buyer_requests
- `country` (STRING 100, nullable)
- `state_or_region` (STRING 150, nullable)
- `local_government_area` (STRING 150, nullable)
- `community` (STRING 150, nullable)
- `preferred_location` (TEXT, free-text)

### market_observations / market_prices / market_insights
- `country`, `state_or_region`, `local_government_area`, `community` on all three

### deliveries
- `pickup_location` (TEXT, free-text)
- `delivery_location` (TEXT, free-text)
- Latitude/longitude fields exist for Mapbox tracking

### orders
- `delivery_location` (TEXT, free-text)
- `delivery_date` (DATEONLY)

### pilot_configuration
- `country` (default "Nigeria")  ← hardcoded
- `state_or_region` (default "Plateau")  ← hardcoded

---

## 3. HARDCODED GEOGRAPHICAL ASSUMPTIONS

### Backend
| File | Assumption |
|------|-----------|
| `cooperative-profile.model.ts` | `country` defaultValue: "Nigeria" |
| `produce-listing.model.ts` | `country` defaultValue: "Nigeria" |
| `pilot-configuration.model.ts` | country: "Nigeria", state: "Plateau" |
| `pilot.validation.ts` | country default "Nigeria", state default "Plateau" |
| `agent-management.validation.ts` | country default "Nigeria" |
| `config/env.ts` | PAYSTACK_CURRENCY default "NGN", MARKET_DEFAULT_CURRENCY "NGN" |
| All models with currency | `currency` defaultValue: "NGN" across 10+ models |
| `money.ts` | Only NGN, GHS, ZAR, USD minor-unit exponents defined |

### Frontend
| File | Assumption |
|------|-----------|
| `register/transporter/page.tsx` | `NIGERIAN_STATES` hardcoded array (37 entries) |
| `register/farmer/page.tsx` | Placeholder text "Plateau State", "Jos North" |
| `farmer/listings/create/page.tsx` | Only NGN currency option in dropdown |
| `farmer/listings/[id]/edit/` | Only NGN currency option |
| `transporter/profile/page.tsx` | Placeholder "e.g. Plateau State", "Plateau, Kaduna" |
| `hero.tsx` | "Plateau State, Nigeria" in landing copy |
| `why-section.tsx` | "Plateau State, Nigeria" in copy |
| `buyers/page.tsx` | "Plateau State and beyond" in copy |
| `buyer-requests/page.tsx` | "buyers across Nigeria" in copy |
| `admin/pilot/page.tsx` | state_or_region default "Plateau" |
| All profile pages | state/LGA fields are plain `<input type="text">` with no validation |

---

## 4. COMPONENTS AND APIs REQUIRING UPDATES

### New (Phase 14)
1. **Location database tables**: `countries`, `administrative_regions` (states), `local_administrative_areas` (LGAs), `localities` (cities/towns/communities)
2. **Location API**: `GET /api/locations/countries`, `/regions`, `/lgas`, `/localities`
3. **Location seed**: Complete Nigerian dataset (37 states/FCT + 774 LGAs)
4. **LocationSelector component**: Searchable dependent dropdowns
5. **Currency config**: Centralized `SUPPORTED_CURRENCIES` constant
6. **Unit config**: `SUPPORTED_UNITS` for agricultural measurements

### Updates Required
1. **Farmer registration** — replace text inputs with `LocationSelector`
2. **Buyer registration** — replace text inputs with `LocationSelector`
3. **Cooperative registration** — replace text inputs with `LocationSelector`
4. **Transporter registration** — replace hardcoded `NIGERIAN_STATES` array with `LocationSelector`
5. **Farmer profile** — replace text inputs with `LocationSelector`
6. **Buyer profile** — replace text inputs with `LocationSelector`
7. **Listing create/edit forms** — replace country/state/LGA text inputs with `LocationSelector`, make currency dropdown data-driven
8. **Marketplace filters** — add region-based filtering using location data
9. **Admin regional management** — new section for location administration
10. **Backend validation** — add location validation middleware for state/LGA combinations

### Must Not Change
- Authentication system (JWT, OTP, refresh tokens)
- Payment integration (Paystack remains NGN default)
- All existing database records (no data loss)
- Delivery tracking (Mapbox)
- Socket.IO messaging
- AI assistant
- USSD/voice flows
- Notification system
- Order, payment, offer lifecycle

---

## 5. EXISTING FEATURES THAT MUST REMAIN UNCHANGED

- All 36+ Paystack payment routes
- Mapbox delivery GPS tracking
- Africa's Talking SMS/voice integration
- Socket.IO real-time messaging
- Existing marketplace discovery and filters
- All existing test suites (323+ backend tests)
- Pilot programme configuration
- Agent-assisted registration
- USSD session flows (the localization.messages.ts USSD text)
- Existing farmer/buyer/cooperative/transporter profile data

---

## 6. IMPLEMENTATION PRIORITY

### Phase 2 (Critical — foundation for everything else)
Create location tables, seed all 774 LGAs, expose API

### Phase 3 (High — user experience)
LocationSelector component, backend validation

### Phase 4 (High — integration)
Plug LocationSelector into all registration and profile forms

### Phases 5-8 (Medium — localization)
Currency config, unit config, i18n architecture

### Phases 9-12 (Medium — regional features)
Marketplace filters, delivery coverage, admin management, AI region context

### Phases 13-15 (Standard — hardening)
Indexes, caching, security, tests

---

## CONCLUSION

The platform has solid location fields on all models and a language preference system already in place. The critical gaps are:

1. **No canonical location data** — everything is free text
2. **No searchable dropdowns** — users type locations manually
3. **No API-driven location hierarchy** — no country→state→LGA cascade
4. **One hardcoded state list** in transporter registration

The existing data schema is already compatible with the new location system — existing text values in `state_or_region`, `lga`, etc. are preserved; we're adding new canonical tables alongside existing free-text columns without touching existing records.

---
Audit complete. Ready for Phase 2 implementation.
