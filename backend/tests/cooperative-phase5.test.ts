/**
 * Cooperative Upgrade Phase 5 — Integration Tests
 *
 * Covers produce intake creation, farmer confirmation, verification,
 * inventory batch creation, quantity adjustments, damaged/rejected
 * exclusion from available stock, farmer traceability, cross-cooperative
 * isolation, and permission enforcement.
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

let phoneCounter = 9200;

function nextPhone(): string {
  phoneCounter += 1;
  return `+23481${String(phoneCounter).padStart(7, "0")}`;
}

async function registerAndLogin(phone: string, password = "TestPass1!"): Promise<{ userId: string; token: string }> {
  const reg = await request(app).post("/api/auth/register").send({
    phone_number: phone,
    password,
    password_confirm: password,
  });
  expect(reg.status, `register ${phone}`).toBe(201);
  const userId = reg.body.data.user.id as string;

  const { PhoneOtp } = await import("../src/database/models/index.js");
  const { hashOtp } = await import("../src/services/otp.service.js");
  const knownOtp = "777777";
  await PhoneOtp.update(
    { otp_hash: hashOtp(knownOtp) },
    { where: { user_id: userId, used: false } },
  );
  await request(app).post("/api/auth/verify-phone").send({ user_id: userId, otp: knownOtp });

  const login = await request(app).post("/api/auth/login").send({ identifier: phone, password });
  expect(login.status, `login ${phone}`).toBe(200);
  return { userId, token: login.body.data.access_token as string };
}

async function createApprovedCooperative(ownerToken: string): Promise<{ coopId: string }> {
  const create = await request(app)
    .post("/api/cooperatives")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      cooperative_name: `Produce Coop ${Date.now()}`,
      address: "1 Test Street",
      representative_name: "Test Rep",
      representative_position: "Chair",
    });
  expect(create.status).toBe(201);
  const coopId = create.body.data.cooperative.id as string;

  const { Role, UserRole, User, UserPassword } = await import("../src/database/models/index.js");
  const { hashPassword } = await import("../src/services/password.service.js");

  const adminPhone = nextPhone();
  const adminUser = await User.create({ phone_number: adminPhone, phone_verified: true, status: "active" });
  await UserPassword.create({ user_id: adminUser.id, hash: await hashPassword("AdminPass1!") });
  const adminRole = await Role.findOne({ where: { name: "admin" } });
  if (adminRole) await UserRole.create({ user_id: adminUser.id, role_id: adminRole.id });
  const adminLogin = await request(app).post("/api/auth/login").send({ identifier: adminPhone, password: "AdminPass1!" });
  const adminToken = adminLogin.body.data.access_token as string;

  await request(app)
    .patch(`/api/cooperatives/admin/${coopId}/approve`)
    .set("Authorization", `Bearer ${adminToken}`)
    .expect(200);

  return { coopId };
}

async function registerFarmerInCoop(
  token: string,
  name: string,
): Promise<{ farmerUuid: string; farmerId: string }> {
  const res = await request(app)
    .post("/api/cooperatives/farmers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      full_name: name,
      state_or_region: "Plateau",
      local_government_area: "Jos North",
      village: "Kufang",
      consent: {
        consent_method: "verbal",
        consent_date: new Date().toISOString().split("T")[0],
        language_used: "en",
        evidence_notes: "Test consent",
      },
    });
  expect(res.status).toBe(201);
  return { farmerUuid: res.body.data.farmer.id as string, farmerId: res.body.data.farmer.farmer_id as string };
}

function intakeBody(farmerUuid: string, over: Record<string, unknown> = {}) {
  return {
    farmer_id: farmerUuid,
    produce_name: "Maize",
    produce_category: "Cereals",
    declared_quantity: 10,
    received_quantity: 10,
    unit: "bags",
    intake_date: new Date().toISOString().split("T")[0],
    ...over,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Cooperative Upgrade Phase 5 — Produce Intake & Inventory", () => {

  describe("Intake Creation", () => {
    it("approved cooperative can record produce intake", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Musa Maize");

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, { farmer_confirmation: { method: "verbal" } }));

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.intake.intake_reference).toMatch(/^INT-\d{4}-\d{6}$/);
      expect(res.body.data.intake.status).toBe("awaiting_verification");
      expect(res.body.data.intake.farmer_confirmation_status).toBe("confirmed");
    });

    it("unapproved cooperative cannot record produce intake", async () => {
      const { token } = await registerAndLogin(nextPhone());
      // Create coop without approving
      const create = await request(app)
        .post("/api/cooperatives")
        .set("Authorization", `Bearer ${token}`)
        .send({
          cooperative_name: `Unapproved Coop ${Date.now()}`,
          address: "1 Test Street",
          representative_name: "Rep",
          representative_position: "Chair",
        });
      const pendingCoopId = create.body.data.cooperative.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${pendingCoopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody("00000000-0000-0000-0000-000000000000"));

      expect([403, 422]).toContain(res.status);
    });

    it("produce cannot be recorded for a farmer in another cooperative", async () => {
      const { token: ownerA } = await registerAndLogin(nextPhone());
      const { coopId: coopA } = await createApprovedCooperative(ownerA);
      const { farmerUuid } = await registerFarmerInCoop(ownerA, "Coop A Farmer");

      const { token: ownerB } = await registerAndLogin(nextPhone());
      const { coopId: coopB } = await createApprovedCooperative(ownerB);

      // Coop B tries to record intake for Coop A's farmer
      const res = await request(app)
        .post(`/api/cooperatives/${coopB}/produce/intakes`)
        .set("Authorization", `Bearer ${ownerB}`)
        .send(intakeBody(farmerUuid));

      expect(res.status).toBe(422);
      expect(res.body.error.message).toContain("registered with your cooperative");
    });

    it("farmer without phone or email can have produce recorded", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      // Register farmer without phone/email
      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "No Contact Farmer" });
      const farmerUuid = reg.body.data.farmer.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid));

      expect(res.status).toBe(201);
    });

    it("discrepancy between declared and received requires an explanation", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Discrepancy Farmer");

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, {
          declared_quantity: 10,
          received_quantity: 8,
          // no discrepancy_explanation
        }));

      expect(res.status).toBe(422);
    });

    it("discrepancy with explanation is recorded and flagged", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Flagged Farmer");

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, {
          declared_quantity: 10,
          received_quantity: 8,
          discrepancy_explanation: "Two bags were damaged in transit and rejected at collection.",
        }));

      expect(res.status).toBe(201);
      expect(Number(res.body.data.intake.quantity_discrepancy)).toBe(-2);
      expect(res.body.data.intake.discrepancy_explanation).toBeTruthy();
    });

    it("unauthenticated request is rejected", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .send(intakeBody("00000000-0000-0000-0000-000000000000"))
        .expect(401);
    });

    it("non-member user cannot record intake", async () => {
      const { token: owner } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(owner);
      const { farmerUuid } = await registerFarmerInCoop(owner, "Test Farmer");

      const { token: outsider } = await registerAndLogin(nextPhone());
      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${outsider}`)
        .send(intakeBody(farmerUuid));

      expect(res.status).toBe(403);
    });
  });

  describe("Intake Confirmation and Verification", () => {
    it("farmer confirmation moves intake to awaiting_verification", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Confirm Farmer");

      // Create without farmer confirmation
      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid));
      expect(create.status).toBe(201);
      const intakeId = create.body.data.intake.id as string;
      expect(create.body.data.intake.farmer_confirmation_status).toBe("pending");

      // Confirm
      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${intakeId}/confirm`)
        .set("Authorization", `Bearer ${token}`)
        .send({ confirmation_method: "thumbprint", notes: "Farmer thumbprint recorded at collection point." });

      expect(res.status).toBe(200);
      expect(res.body.data.intake.farmer_confirmation_status).toBe("confirmed");
      expect(res.body.data.intake.status).toBe("awaiting_verification");
    });

    it("verification requires farmer confirmation first", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Unconfirmed Farmer");

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid));
      const intakeId = create.body.data.intake.id as string;

      // Attempt to verify without confirmation
      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${intakeId}/verify`)
        .set("Authorization", `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(422);
      expect(res.body.error.message).toContain("confirm");
    });

    it("verified intake creates an inventory batch with correct quantities", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Verify Farmer");

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, {
          received_quantity: 100,
          farmer_confirmation: { method: "verbal" },
        }));
      const intakeId = create.body.data.intake.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${intakeId}/verify`)
        .set("Authorization", `Bearer ${token}`)
        .send({ verification_notes: "Weighed and verified." });

      expect(res.status).toBe(200);
      expect(res.body.data.intake.status).toBe("verified");
      const batch = res.body.data.batch;
      expect(batch.batch_reference).toMatch(/^BAT-\d{4}-\d{6}$/);
      expect(Number(batch.total_quantity)).toBe(100);
      expect(Number(batch.available_quantity)).toBe(100);
      expect(Number(batch.reserved_quantity)).toBe(0);
      expect(Number(batch.sold_quantity)).toBe(0);
      // Traceability: batch links to farmer and intake
      expect(batch.farmer_id).toBe(farmerUuid);
      expect(batch.intake_id).toBe(intakeId);
    });

    it("rejected intake does not create an inventory batch", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Reject Farmer");

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, {
          farmer_confirmation: { method: "verbal" },
          produce_condition: "Moldy",
        }));
      const intakeId = create.body.data.intake.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${intakeId}/reject`)
        .set("Authorization", `Bearer ${token}`)
        .send({ reason: "Produce arrived moldy and unsafe for storage." });

      expect(res.status).toBe(200);
      expect(res.body.data.intake.status).toBe("rejected");

      // No batches exist
      const batches = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/batches`)
        .set("Authorization", `Bearer ${token}`);
      expect(batches.status).toBe(200);
      expect(batches.body.data.batches.length).toBe(0);
    });

    it("only verified inventory appears in batch listing", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Filter Farmer");

      // Unverified intake (pending confirmation)
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid))
        .expect(201);

      // Verified intake
      const create2 = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, { produce_name: "Beans", farmer_confirmation: { method: "verbal" } }));
      const intake2Id = create2.body.data.intake.id as string;
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${intake2Id}/verify`)
        .set("Authorization", `Bearer ${token}`)
        .send({})
        .expect(200);

      const batches = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/batches`)
        .set("Authorization", `Bearer ${token}`);

      expect(batches.status).toBe(200);
      // Only the verified intake created a batch
      expect(batches.body.data.batches.length).toBe(1);
      expect(batches.body.data.batches[0].produce_name).toBe("Beans");
    });
  });

  describe("Inventory Adjustments", () => {
    async function setupWithBatch() {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Adjust Farmer");
      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, {
          received_quantity: 100,
          farmer_confirmation: { method: "verbal" },
        }));
      const verify = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${create.body.data.intake.id}/verify`)
        .set("Authorization", `Bearer ${token}`)
        .send({});
      return { token, coopId, farmerUuid, batchId: verify.body.data.batch.id as string };
    }

    it("partial damage marking reduces available and increases damaged", async () => {
      const { token, coopId, batchId } = await setupWithBatch();

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_damaged", quantity: 5, reason: "Five bags spoiled from moisture." });

      expect(res.status).toBe(200);
      expect(Number(res.body.data.batch.available_quantity)).toBe(95);
      expect(Number(res.body.data.batch.damaged_quantity)).toBe(5);
    });

    it("adjustment requiring more than available is rejected (no overselling)", async () => {
      const { token, coopId, batchId } = await setupWithBatch();

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_damaged", quantity: 200, reason: "Trying to over-damage." });

      expect(res.status).toBe(422);
      expect(res.body.error.message).toContain("only 100");
    });

    it("quantity calculation is consistent: total = available + reserved + sold + damaged + rejected", async () => {
      const { token, coopId, batchId } = await setupWithBatch();

      // Damage 5, reject 10
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_damaged", quantity: 5, reason: "Moisture damage." })
        .expect(200);
      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_rejected", quantity: 10, reason: "Contamination on arrival." })
        .expect(200);

      const batch = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/batches/${batchId}`)
        .set("Authorization", `Bearer ${token}`);

      const b = batch.body.data.batch;
      const sum =
        Number(b.available_quantity) + Number(b.reserved_quantity) + Number(b.sold_quantity) +
        Number(b.damaged_quantity) + Number(b.rejected_quantity);
      expect(sum).toBe(Number(b.total_quantity));
      expect(Number(b.available_quantity)).toBe(85);
    });

    it("adjustment without reason is rejected", async () => {
      const { token, coopId, batchId } = await setupWithBatch();

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_damaged", quantity: 5 });

      expect(res.status).toBe(400);
    });

    it("every adjustment writes a movement in the ledger", async () => {
      const { token, coopId, batchId } = await setupWithBatch();

      await request(app)
        .post(`/api/cooperatives/${coopId}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${token}`)
        .send({ adjustment_type: "mark_damaged", quantity: 5, reason: "Moisture damage." })
        .expect(200);

      const movements = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/movements?batch_id=${batchId}`)
        .set("Authorization", `Bearer ${token}`);

      expect(movements.status).toBe(200);
      expect(movements.body.data.movements.length).toBe(2); // intake + mark_damaged
      const damaged = movements.body.data.movements.find((m: { movement_type: string }) => m.movement_type === "mark_damaged");
      expect(damaged).toBeTruthy();
      expect(Number(damaged.quantity_change)).toBe(-5);
      expect(Number(damaged.previous_available)).toBe(100);
      expect(Number(damaged.new_available)).toBe(95);
    });
  });

  describe("Farmer Traceability", () => {
    it("multiple farmer contributions remain individually traceable", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      const farmerA = await registerFarmerInCoop(token, "Farmer A");
      const farmerB = await registerFarmerInCoop(token, "Farmer B");
      const farmerC = await registerFarmerInCoop(token, "Farmer C");

      // Each supplies maize with different quantities
      for (const [farmer, qty] of [[farmerA, 10], [farmerB, 15], [farmerC, 20]] as const) {
        const create = await request(app)
          .post(`/api/cooperatives/${coopId}/produce/intakes`)
          .set("Authorization", `Bearer ${token}`)
          .send(intakeBody(farmer.farmerUuid, {
            received_quantity: qty,
            farmer_confirmation: { method: "verbal" },
          }));
        expect(create.status).toBe(201);
        await request(app)
          .post(`/api/cooperatives/${coopId}/produce/intakes/${create.body.data.intake.id}/verify`)
          .set("Authorization", `Bearer ${token}`)
          .send({})
          .expect(200);
      }

      // Farmer A's contributions show 10 bags
      const contribA = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/farmers/${farmerA.farmerUuid}/contributions`)
        .set("Authorization", `Bearer ${token}`);
      expect(contribA.status).toBe(200);
      expect(contribA.body.data.totals.total_supplied).toBe(10);
      expect(contribA.body.data.totals.total_available).toBe(10);

      // Farmer B's contributions show 15 bags
      const contribB = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/farmers/${farmerB.farmerUuid}/contributions`)
        .set("Authorization", `Bearer ${token}`);
      expect(contribB.body.data.totals.total_supplied).toBe(15);

      // Farmer C's contributions show 20 bags
      const contribC = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/farmers/${farmerC.farmerUuid}/contributions`)
        .set("Authorization", `Bearer ${token}`);
      expect(contribC.body.data.totals.total_supplied).toBe(20);

      // Combined stats show 45 total, 3 farmers supplying
      const stats = await request(app)
        .get(`/api/cooperatives/${coopId}/produce/intakes/stats`)
        .set("Authorization", `Bearer ${token}`);
      expect(stats.body.data.stats.total_available).toBe(45);
      expect(stats.body.data.stats.farmers_supplying).toBe(3);
    });

    it("batch always references its source farmer", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Trace Farmer");

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, { farmer_confirmation: { method: "verbal" } }));
      const verify = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes/${create.body.data.intake.id}/verify`)
        .set("Authorization", `Bearer ${token}`)
        .send({});

      const batch = verify.body.data.batch;
      expect(batch.farmer_id).toBe(farmerUuid);
      expect(batch.farmer.full_name).toBe("Trace Farmer");
      expect(batch.farmer.farmer_id).toMatch(/^AGC-FRM-\d{6}$/);
    });
  });

  describe("Cross-Cooperative Isolation", () => {
    it("other cooperative's owner cannot view or adjust batches", async () => {
      const { token: ownerA } = await registerAndLogin(nextPhone());
      const { coopId: coopA } = await createApprovedCooperative(ownerA);
      const { farmerUuid } = await registerFarmerInCoop(ownerA, "Isolation Farmer");
      const create = await request(app)
        .post(`/api/cooperatives/${coopA}/produce/intakes`)
        .set("Authorization", `Bearer ${ownerA}`)
        .send(intakeBody(farmerUuid, { farmer_confirmation: { method: "verbal" } }));
      const verify = await request(app)
        .post(`/api/cooperatives/${coopA}/produce/intakes/${create.body.data.intake.id}/verify`)
        .set("Authorization", `Bearer ${ownerA}`)
        .send({});
      const batchId = verify.body.data.batch.id as string;

      const { token: ownerB } = await registerAndLogin(nextPhone());
      const { coopId: coopB } = await createApprovedCooperative(ownerB);

      // Owner B tries to access Coop A's batch
      const read = await request(app)
        .get(`/api/cooperatives/${coopA}/produce/batches/${batchId}`)
        .set("Authorization", `Bearer ${ownerB}`);
      expect(read.status).toBe(403);

      const adjust = await request(app)
        .post(`/api/cooperatives/${coopA}/produce/batches/${batchId}/adjust`)
        .set("Authorization", `Bearer ${ownerB}`)
        .send({ adjustment_type: "mark_damaged", quantity: 1, reason: "Malicious damage." });
      expect(adjust.status).toBe(403);

      // Owner B cannot list Coop A's intakes
      const list = await request(app)
        .get(`/api/cooperatives/${coopA}/produce/intakes`)
        .set("Authorization", `Bearer ${ownerB}`);
      expect(list.status).toBe(403);
    });
  });

  describe("Quality Inspection", () => {
    it("quality inspection is recorded against an intake", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const { farmerUuid } = await registerFarmerInCoop(token, "Quality Farmer");

      const create = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/intakes`)
        .set("Authorization", `Bearer ${token}`)
        .send(intakeBody(farmerUuid, { farmer_confirmation: { method: "verbal" } }));
      const intakeId = create.body.data.intake.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/produce/inspections`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          intake_id: intakeId,
          inspection_date: new Date().toISOString().split("T")[0],
          grade: "Grade A",
          condition: "Good",
          moisture_level: "13%",
          inspection_notes: "Clean, dry maize with no visible pests.",
          result: "passed",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.inspection.result).toBe("passed");
    });
  });

  describe("Independent Farmer System Preserved", () => {
    it("individual farmer registration and listing flow is unchanged", async () => {
      const { token } = await registerAndLogin(nextPhone());

      const profile = await request(app)
        .post("/api/farmers/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({
          farm_name: "Independent Farm",
          farm_location: "Plateau",
          primary_produce_interests: ["Maize"],
        });

      expect(profile.status).toBe(201);
      expect(profile.body.data.farmer_profile.farm_name).toBe("Independent Farm");

      // No cooperative produce records were created for this farmer
      const { CooperativeProduceIntake } = await import("../src/database/models/index.js");
      const userId = profile.body.data.farmer_profile.user_id;
      const intakes = await CooperativeProduceIntake.findAll({ where: { recorded_by_user_id: userId } });
      expect(intakes.length).toBe(0);
    });
  });
});
