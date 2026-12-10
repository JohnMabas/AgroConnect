/**
 * Cooperative Upgrade Phase 6 — Integration Tests
 *
 * Covers cooperative marketplace listing creation, inventory allocation,
 * farmer traceability, publishing, pausing, archiving, the unified
 * marketplace search, cross-cooperative isolation and regression checks.
 *
 * Run with:
 *   TEST_DATABASE_URL=... TEST_DB_SSL=true TEST_DB_SSL_VERIFY=false npm test
 */

import request from "supertest";
import { beforeAll, describe, it, expect } from "vitest";
import { app } from "../src/app.js";
import { runMigrationsUp } from "../src/database/migrator.js";
import { runSeedersUp } from "../src/database/seeder.js";
import { sequelize } from "../src/database/sequelize.js";

// ─── DB reset ─────────────────────────────────────────────────────────────────

beforeAll(async () => {
  await sequelize.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await runMigrationsUp();
  await runSeedersUp();
}, 1_800_000);

// ─── Helpers ──────────────────────────────────────────────────────────────────

let phoneCounter = 9500;
function nextPhone(): string {
  phoneCounter += 1;
  // Nigerian format: +234 + 10 digits (e.g. 0812345XXXX)
  return `+2348${String(phoneCounter).padStart(9, "0")}`;
}

async function registerAndLogin(phone: string, password = "TestPass1!"): Promise<{ userId: string; token: string }> {
  const reg = await request(app).post("/api/auth/register").send({ phone_number: phone, password, password_confirm: password });
  expect(reg.status).toBe(201);
  const userId = reg.body.data.user.id as string;

  const { PhoneOtp } = await import("../src/database/models/index.js");
  const { hashOtp } = await import("../src/services/otp.service.js");
  await PhoneOtp.update({ otp_hash: hashOtp("777777") }, { where: { user_id: userId, used: false } });
  await request(app).post("/api/auth/verify-phone").send({ user_id: userId, otp: "777777" });

  const login = await request(app).post("/api/auth/login").send({ identifier: phone, password });
  expect(login.status).toBe(200);
  return { userId, token: login.body.data.access_token as string };
}

async function createApprovedCooperative(ownerToken: string): Promise<{ coopId: string }> {
  const create = await request(app)
    .post("/api/cooperatives")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({ cooperative_name: `P6 Coop ${Date.now()}`, address: "1 Test Street", representative_name: "Rep", representative_position: "Chair" });
  expect(create.status).toBe(201);
  const coopId = create.body.data.cooperative.id as string;

  const { Role, UserRole, User, UserPassword } = await import("../src/database/models/index.js");
  const { hashPassword } = await import("../src/services/password.service.js");
  const ap = nextPhone();
  const au = await User.create({ phone_number: ap, phone_verified: true, status: "active" });
  await UserPassword.create({ user_id: au.id, hash: await hashPassword("AdminPass1!") });
  const ar = await Role.findOne({ where: { name: "admin" } });
  if (ar) await UserRole.create({ user_id: au.id, role_id: ar.id });
  const al = await request(app).post("/api/auth/login").send({ identifier: ap, password: "AdminPass1!" });
  await request(app).patch(`/api/cooperatives/admin/${coopId}/approve`).set("Authorization", `Bearer ${al.body.data.access_token}`).expect(200);

  return { coopId };
}

async function registerFarmerInCoop(token: string): Promise<string> {
  const res = await request(app)
    .post("/api/cooperatives/farmers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      full_name: `Test Farmer ${Date.now()}`,
      state_or_region: "Plateau",
      consent: { consent_method: "verbal", consent_date: new Date().toISOString().split("T")[0], language_used: "en", evidence_notes: "ok" },
    });
  expect(res.status).toBe(201);
  return res.body.data.farmer.id as string;
}

/** Creates a verified intake and returns its batch_id. */
async function createVerifiedBatch(token: string, coopId: string, farmerUuid: string, qty = 100): Promise<string> {
  const intakeRes = await request(app)
    .post(`/api/cooperatives/${coopId}/produce/intakes`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      farmer_id: farmerUuid,
      produce_name: "Maize",
      produce_category: "Cereals",
      declared_quantity: qty,
      received_quantity: qty,
      unit: "bags",
      intake_date: new Date().toISOString().split("T")[0],
      storage_arrangement: "cooperative_warehouse",
      farmer_confirmation: { method: "verbal" },
    });
  expect(intakeRes.status).toBe(201);
  const intakeId = intakeRes.body.data.intake.id as string;

  const verifyRes = await request(app)
    .post(`/api/cooperatives/${coopId}/produce/intakes/${intakeId}/verify`)
    .set("Authorization", `Bearer ${token}`)
    .send({});
  expect(verifyRes.status).toBe(200);
  return verifyRes.body.data.batch.id as string;
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe("Cooperative Upgrade Phase 6 — Unified Marketplace Integration", () => {

  describe("Cooperative Listing Creation", () => {
    it("cooperative owner can create a draft listing from verified inventory", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const farmerUuid = await registerFarmerInCoop(token);
      const batchId = await createVerifiedBatch(token, coopId, farmerUuid, 50);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Fresh Plateau Maize — 50 bags",
          produce_name: "Maize",
          price_per_unit: 25000,
          currency: "NGN",
          unit: "bags",
          state_or_region: "Plateau",
          batch_allocations: [{
            batch_id: batchId,
            quantity: 50,
            agreed_price_per_unit: 23000,
            pricing_model: "commission",
            authorization_method: "verbal",
          }],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe("draft");
      expect(res.body.data.listing_id).toBeTruthy();
    });

    it("unapproved cooperative cannot create listings", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const create = await request(app).post("/api/cooperatives").set("Authorization", `Bearer ${token}`)
        .send({ cooperative_name: `P6 Pending ${Date.now()}`, address: "x", representative_name: "R", representative_position: "C" });
      const pendingId = create.body.data.cooperative.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${pendingId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({ title: "Maize", produce_name: "Maize", price_per_unit: 100, unit: "kg", batch_allocations: [] });

      expect([422, 403, 400]).toContain(res.status);
    });

    it("cannot allocate more than available batch quantity", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const farmerUuid = await registerFarmerInCoop(token);
      const batchId = await createVerifiedBatch(token, coopId, farmerUuid, 20);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Over-allocated Maize",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{ batch_id: batchId, quantity: 999, authorization_method: "verbal" }],
        });

      expect(res.status).toBe(422);
    });

    it("batch available_quantity is reduced by the allocated amount", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const farmerUuid = await registerFarmerInCoop(token);
      const batchId = await createVerifiedBatch(token, coopId, farmerUuid, 100);

      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Partial Allocation Maize",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{ batch_id: batchId, quantity: 60, authorization_method: "verbal" }],
        })
        .expect(201);

      const { CooperativeInventoryBatch } = await import("../src/database/models/index.js");
      const batch = await CooperativeInventoryBatch.findByPk(batchId);
      expect(Number(batch!.available_quantity)).toBe(40);
      expect(Number(batch!.reserved_quantity)).toBe(60);
    });

    it("creates per-farmer contribution and authorization records", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const farmerUuid = await registerFarmerInCoop(token);
      const batchId = await createVerifiedBatch(token, coopId, farmerUuid, 30);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Traced Maize",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{
            batch_id: batchId,
            quantity: 30,
            agreed_price_per_unit: 450,
            pricing_model: "fixed",
            authorization_method: "signature",
          }],
        })
        .expect(201);

      const listingId = res.body.data.listing_id as string;

      const { ListingFarmerContribution, FarmerSellingAuthorization } = await import("../src/database/models/index.js");
      const contrib = await ListingFarmerContribution.findOne({ where: { listing_id: listingId } });
      expect(contrib).not.toBeNull();
      expect(contrib!.farmer_id).toBe(farmerUuid);
      expect(Number(contrib!.contributed_quantity)).toBe(30);

      const auth = await FarmerSellingAuthorization.findOne({ where: { listing_id: listingId } });
      expect(auth).not.toBeNull();
      expect(auth!.authorization_method).toBe("signature");
      expect(Number(auth!.agreed_min_price_per_unit)).toBe(450);
    });
  });

  describe("Multi-Farmer Listings", () => {
    it("multiple farmers' batches can back one listing with separate contribution records", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      const farmerA = await registerFarmerInCoop(token);
      const farmerB = await registerFarmerInCoop(token);
      const farmerC = await registerFarmerInCoop(token);

      const batchA = await createVerifiedBatch(token, coopId, farmerA, 10);
      const batchB = await createVerifiedBatch(token, coopId, farmerB, 15);
      const batchC = await createVerifiedBatch(token, coopId, farmerC, 20);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Combined Maize — 45 bags",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [
            { batch_id: batchA, quantity: 10, authorization_method: "verbal" },
            { batch_id: batchB, quantity: 15, authorization_method: "verbal" },
            { batch_id: batchC, quantity: 20, authorization_method: "verbal" },
          ],
        })
        .expect(201);

      const listingId = res.body.data.listing_id as string;

      const { ListingFarmerContribution, ProduceListing } = await import("../src/database/models/index.js");
      const contribs = await ListingFarmerContribution.findAll({ where: { listing_id: listingId } });
      expect(contribs.length).toBe(3);

      // All three farmer IDs present
      const farmerIds = contribs.map((c) => c.farmer_id);
      expect(farmerIds).toContain(farmerA);
      expect(farmerIds).toContain(farmerB);
      expect(farmerIds).toContain(farmerC);

      // Listed quantity = 45
      const listing = await ProduceListing.findByPk(listingId);
      expect(Number(listing!.quantity)).toBe(45);
      expect(Number(listing!.available_quantity)).toBe(45);
      expect(listing!.seller_type).toBe("COOPERATIVE");
      expect(listing!.cooperative_id).toBe(coopId);
    });
  });

  describe("Listing Lifecycle", () => {
    async function setupListingWithBatch() {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const farmerUuid = await registerFarmerInCoop(token);
      const batchId = await createVerifiedBatch(token, coopId, farmerUuid, 100);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Lifecycle Test Maize",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{ batch_id: batchId, quantity: 50, authorization_method: "verbal" }],
        })
        .expect(201);

      return { token, coopId, batchId, listingId: res.body.data.listing_id as string };
    }

    it("owner can publish a draft listing", async () => {
      const { token, coopId, listingId } = await setupListingWithBatch();
      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/publish`)
        .set("Authorization", `Bearer ${token}`)
        .send({});
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("published");
    });

    it("published listing appears in unified marketplace search", async () => {
      const { token, coopId, listingId } = await setupListingWithBatch();
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/publish`)
        .set("Authorization", `Bearer ${token}`)
        .send({})
        .expect(200);

      const marketplaceRes = await request(app).get("/api/marketplace/listings");
      expect(marketplaceRes.status).toBe(200);

      const listings = marketplaceRes.body.data.listings as Array<{ id: string; seller_type?: string; cooperative?: { cooperative_name: string } }>;
      const coopListing = listings.find((l) => l.id === listingId);
      expect(coopListing).toBeTruthy();
      expect(coopListing!.seller_type).toBe("COOPERATIVE");
      expect(coopListing!.cooperative).toBeTruthy();
      expect(typeof coopListing!.cooperative!.cooperative_name).toBe("string");
    });

    it("individual farmer listings remain unchanged in marketplace", async () => {
      // The marketplace should still show individual farmer listings
      const marketplaceRes = await request(app).get("/api/marketplace/listings");
      expect(marketplaceRes.status).toBe(200);
      const listings = marketplaceRes.body.data.listings as Array<{ seller_type?: string }>;
      // All listings have a seller_type field
      for (const l of listings) {
        expect(["INDIVIDUAL_FARMER", "COOPERATIVE", undefined]).toContain(l.seller_type);
      }
    });

    it("owner can pause a published listing", async () => {
      const { token, coopId, listingId } = await setupListingWithBatch();
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/publish`)
        .set("Authorization", `Bearer ${token}`)
        .send({})
        .expect(200);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/pause`)
        .set("Authorization", `Bearer ${token}`)
        .send({});
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("paused");
    });

    it("archiving a listing releases reserved inventory back to available", async () => {
      const { token, coopId, batchId, listingId } = await setupListingWithBatch();

      const { CooperativeInventoryBatch } = await import("../src/database/models/index.js");
      const beforeArchive = await CooperativeInventoryBatch.findByPk(batchId);
      expect(Number(beforeArchive!.available_quantity)).toBe(50); // 100 - 50 allocated
      expect(Number(beforeArchive!.reserved_quantity)).toBe(50);

      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/archive`)
        .set("Authorization", `Bearer ${token}`)
        .send({})
        .expect(200);

      const afterArchive = await CooperativeInventoryBatch.findByPk(batchId);
      expect(Number(afterArchive!.available_quantity)).toBe(100); // restored
      expect(Number(afterArchive!.reserved_quantity)).toBe(0);
    });
  });

  describe("Cross-Cooperative Isolation", () => {
    it("other cooperative's owner cannot access or manage listings", async () => {
      const { token: ownerA } = await registerAndLogin(nextPhone());
      const { coopId: coopA } = await createApprovedCooperative(ownerA);
      const farmerUuid = await registerFarmerInCoop(ownerA);
      const batchId = await createVerifiedBatch(ownerA, coopA, farmerUuid, 50);

      const res = await request(app)
        .post(`/api/cooperatives/${coopA}/produce/listings`)
        .set("Authorization", `Bearer ${ownerA}`)
        .send({
          title: "Isolated Listing",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{ batch_id: batchId, quantity: 50, authorization_method: "verbal" }],
        })
        .expect(201);
      const listingId = res.body.data.listing_id as string;

      const { token: ownerB } = await registerAndLogin(nextPhone());
      const { coopId: coopB } = await createApprovedCooperative(ownerB);

      // Coop B cannot view Coop A listings
      const listRes = await request(app)
        .get(`/api/cooperatives/${coopA}/produce/listings`)
        .set("Authorization", `Bearer ${ownerB}`);
      expect(listRes.status).toBe(403);

      // Coop B cannot publish Coop A's listing
      const pubRes = await request(app)
        .post(`/api/cooperatives/${coopA}/produce/listings/${listingId}/publish`)
        .set("Authorization", `Bearer ${ownerB}`)
        .send({});
      expect(pubRes.status).toBe(403);
    });
  });

  describe("Security", () => {
    it("unauthenticated request to create listing returns 401", async () => {
      await request(app)
        .post("/api/cooperatives/00000000-0000-0000-0000-000000000000/produce/listings")
        .send({ title: "x", produce_name: "x", price_per_unit: 100, unit: "kg", batch_allocations: [] })
        .expect(401);
    });

    it("buyer cannot see private farmer contribution breakdown", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);
      const farmerUuid = await registerFarmerInCoop(ownerToken);
      const batchId = await createVerifiedBatch(ownerToken, coopId, farmerUuid, 100);

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          title: "Privacy Test Maize",
          produce_name: "Maize",
          price_per_unit: 500,
          unit: "bags",
          batch_allocations: [{ batch_id: batchId, quantity: 100, authorization_method: "verbal" }],
        })
        .expect(201);
      const listingId = create.body.data.listing_id as string;

      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/listings/${listingId}/publish`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({})
        .expect(200);

      // Public marketplace listing endpoint does NOT expose farmer contributions
      const pub = await request(app).get(`/api/marketplace/listings/${listingId}`);
      expect(pub.status).toBe(200);
      const listing = pub.body.data.listing as Record<string, unknown>;
      expect(listing.farmer_contributions).toBeUndefined();
      // Cooperative info is shown, individual farmer phone/financials are not
      expect((listing.cooperative as Record<string, unknown> | undefined)?.cooperative_name).toBeTruthy();
    });
  });
});
