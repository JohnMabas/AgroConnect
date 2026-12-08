/**
 * Cooperative Upgrade Phase 3 — Integration Tests
 *
 * Covers cooperative-managed farmer registration, consent management,
 * profile updates, membership status transitions, audit logging, and
 * security assertions (cooperative approval, cross-cooperative isolation).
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
}, 120_000);

// ─── Helpers ──────────────────────────────────────────────────────────────────

let phoneCounter = 7000;
function nextPhone(): string {
  phoneCounter += 1;
  return `+23481${String(phoneCounter).padStart(7, "0")}`;
}

async function registerAndLogin(
  phone: string,
  password = "TestPass1!",
): Promise<{ userId: string; token: string }> {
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
  await request(app)
    .post("/api/auth/verify-phone")
    .send({ user_id: userId, otp: knownOtp });

  const login = await request(app)
    .post("/api/auth/login")
    .send({ identifier: phone, password });
  expect(login.status, `login ${phone}`).toBe(200);
  return { userId, token: login.body.data.access_token as string };
}

async function createApprovedCooperative(
  token: string,
): Promise<{ coopId: string }> {
  // Create cooperative
  const create = await request(app)
    .post("/api/cooperatives")
    .set("Authorization", `Bearer ${token}`)
    .send({
      cooperative_name: `Test Coop ${Date.now()}`,
      address: "1 Test Street",
      representative_name: "Test Rep",
      representative_position: "Chair",
    });
  expect(create.status).toBe(201);
  const coopId = create.body.data.cooperative.id as string;

  // Admin login
  const { Role, UserRole, User, UserPassword } = await import(
    "../src/database/models/index.js"
  );
  const { hashPassword } = await import("../src/services/password.service.js");

  const adminPhone = nextPhone();
  const adminUser = await User.create({
    phone_number: adminPhone,
    phone_verified: true,
    status: "active",
  });
  const adminPwd = await hashPassword("AdminPass1!");
  await UserPassword.create({ user_id: adminUser.id, hash: adminPwd });
  const adminRole = await Role.findOne({ where: { name: "admin" } });
  if (adminRole) {
    await UserRole.create({ user_id: adminUser.id, role_id: adminRole.id });
  }
  const adminLogin = await request(app)
    .post("/api/auth/login")
    .send({ identifier: adminPhone, password: "AdminPass1!" });
  const adminToken = adminLogin.body.data.access_token as string;

  // Approve cooperative
  await request(app)
    .patch(`/api/cooperatives/admin/${coopId}/approve`)
    .set("Authorization", `Bearer ${adminToken}`)
    .expect(200);

  return { coopId };
}

// ─── Seed: Minimal valid consent input ───────────────────────────────────────

const validConsent = {
  consent_method: "verbal",
  consent_date: new Date().toISOString().split("T")[0],
  language_used: "en",
  evidence_notes: "Explained in Hausa, verbal consent given.",
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Cooperative Upgrade Phase 3 — Cooperative Farmer Management", () => {

  // ── Registration ───────────────────────────────────────────────────────────

  describe("Registration", () => {
    it("registers a farmer successfully with consent", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({
          full_name: "Musa Ibrahim",
          state_or_region: "Plateau",
          local_government_area: "Jos North",
          village: "Kufang",
          primary_produce: ["Tomatoes", "Maize"],
          consent: validConsent,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const farmer = res.body.data.farmer;
      expect(farmer.full_name).toBe("Musa Ibrahim");
      expect(farmer.farmer_id).toMatch(/^AGC-FRM-\d{6}$/);
      expect(farmer.status).toBe("active"); // activated because consent was given
      expect(farmer.latest_consent).not.toBeNull();
      expect(farmer.latest_consent.consent_method).toBe("verbal");
    });

    it("registers a farmer without phone or email", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Amina Bello" });

      expect(res.status).toBe(201);
      expect(res.body.data.farmer.phone_number).toBeNull();
      expect(res.body.data.farmer.email).toBeNull();
      expect(res.body.data.farmer.status).toBe("pending_consent");
    });

    it("registers a farmer without consent — status is pending_consent", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Chukwudi Obi" });

      expect(res.status).toBe(201);
      expect(res.body.data.farmer.status).toBe("pending_consent");
      expect(res.body.data.farmer.latest_consent).toBeNull();
    });

    it("requires full_name", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ phone_number: "+2348031234567" });

      expect(res.status).toBe(422);
      expect(res.body.errors?.some((e: { field: string }) => e.field === "full_name")).toBe(true);
    });

    it("generates a unique farmer ID for each registration", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const r1 = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Farmer One" });
      const r2 = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Farmer Two" });

      expect(r1.status).toBe(201);
      expect(r2.status).toBe(201);
      expect(r1.body.data.farmer.farmer_id).not.toBe(
        r2.body.data.farmer.farmer_id,
      );
    });

    it("blocks registration from an unapproved cooperative", async () => {
      const { token } = await registerAndLogin(nextPhone());

      // Create cooperative but do not approve it
      await request(app)
        .post("/api/cooperatives")
        .set("Authorization", `Bearer ${token}`)
        .send({
          cooperative_name: `Pending Coop ${Date.now()}`,
          address: "1 Test Street",
          representative_name: "Rep",
          representative_position: "Chair",
        });

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Blocked Farmer" });

      expect(res.status).toBe(403);
    });

    it("blocks unauthenticated registration", async () => {
      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .send({ full_name: "Ghost Farmer" });
      expect(res.status).toBe(401);
    });
  });

  // ── Consent ────────────────────────────────────────────────────────────────

  describe("Consent", () => {
    it("records consent after registration and activates farmer", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Yemi Adeyemi" });

      const farmerId = reg.body.data.farmer.id as string;
      expect(reg.body.data.farmer.status).toBe("pending_consent");

      const consent = await request(app)
        .post(`/api/cooperatives/farmers/${farmerId}/consent`)
        .set("Authorization", `Bearer ${token}`)
        .send(validConsent);

      expect(consent.status).toBe(201);
      expect(consent.body.data.consent.consent_given).toBe(true);
      expect(consent.body.data.consent.consent_withdrawn).toBe(false);

      // Farmer should now be active
      const profile = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token}`);
      expect(profile.body.data.farmer.status).toBe("active");
    });

    it("requires consent before activating a pending_consent farmer", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "No Consent Farmer" });

      const farmerId = reg.body.data.farmer.id as string;

      const statusRes = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "active" });

      expect(statusRes.status).toBe(422);
      expect(statusRes.body.error.message).toMatch(/consent/i);
    });

    it("withdraws consent and preserves history", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Withdrawing Farmer", consent: validConsent });

      const farmerId = reg.body.data.farmer.id as string;
      const consentList = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}/consent`)
        .set("Authorization", `Bearer ${token}`);
      const consentId = consentList.body.data.consents[0].id as string;

      const withdraw = await request(app)
        .post(`/api/cooperatives/farmers/${farmerId}/consent/${consentId}/withdraw`)
        .set("Authorization", `Bearer ${token}`)
        .send({ reason: "Farmer changed their mind and requested withdrawal." });

      expect(withdraw.status).toBe(200);
      expect(withdraw.body.data.consent.consent_withdrawn).toBe(true);
      expect(withdraw.body.data.consent.withdrawal_reason).toMatch(/changed their mind/);

      // Consent record is preserved in history
      const history = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}/consent`)
        .set("Authorization", `Bearer ${token}`);
      expect(history.body.data.consents).toHaveLength(1);
      expect(history.body.data.consents[0].consent_withdrawn).toBe(true);
    });

    it("requires a reason for consent withdrawal", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Needs Reason Farmer", consent: validConsent });

      const farmerId = reg.body.data.farmer.id as string;
      const consentList = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}/consent`)
        .set("Authorization", `Bearer ${token}`);
      const consentId = consentList.body.data.consents[0].id as string;

      const res = await request(app)
        .post(`/api/cooperatives/farmers/${farmerId}/consent/${consentId}/withdraw`)
        .set("Authorization", `Bearer ${token}`)
        .send({ reason: "short" }); // too short

      expect(res.status).toBe(422);
    });
  });

  // ── Profile management ─────────────────────────────────────────────────────

  describe("Profile management", () => {
    it("retrieves a farmer profile by ID", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({
          full_name: "Profile View Farmer",
          state_or_region: "Plateau",
          primary_produce: ["Yam"],
        });

      const farmerId = reg.body.data.farmer.id as string;

      const res = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.farmer.full_name).toBe("Profile View Farmer");
      expect(res.body.data.farmer.farmer_id).toMatch(/^AGC-FRM-\d{6}$/);
    });

    it("updates permitted farmer fields", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Updatable Farmer" });

      const farmerId = reg.body.data.farmer.id as string;

      const update = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          full_name: "Updated Farmer Name",
          village: "New Village",
          internal_notes: "Updated by test.",
        });

      expect(update.status).toBe(200);
      expect(update.body.data.farmer.full_name).toBe("Updated Farmer Name");
      expect(update.body.data.farmer.village).toBe("New Village");
    });

    it("creates an audit log entry when a farmer is updated", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Audit Farmer" });
      const farmerId = reg.body.data.farmer.id as string;

      await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Audit Farmer Updated" });

      const logs = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}/audit-logs`)
        .set("Authorization", `Bearer ${token}`);

      expect(logs.status).toBe(200);
      const actions = logs.body.data.audit_logs.map(
        (l: { action: string }) => l.action,
      );
      expect(actions).toContain("updated");
      expect(actions).toContain("created");
    });

    it("returns 404 for a farmer ID that does not exist", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const res = await request(app)
        .get("/api/cooperatives/farmers/00000000-0000-0000-0000-000000000000")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Membership status transitions ──────────────────────────────────────────

  describe("Membership status", () => {
    it("transitions active → inactive → active with consent", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Status Farmer", consent: validConsent });

      const farmerId = reg.body.data.farmer.id as string;
      expect(reg.body.data.farmer.status).toBe("active");

      // active → inactive
      const toInactive = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "inactive", reason: "Temporarily inactive." });
      expect(toInactive.status).toBe(200);
      expect(toInactive.body.data.farmer.status).toBe("inactive");

      // inactive → active
      const toActive = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "active" });
      expect(toActive.status).toBe(200);
      expect(toActive.body.data.farmer.status).toBe("active");
    });

    it("cannot transition out of withdrawn", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Withdrawn Farmer", consent: validConsent });

      const farmerId = reg.body.data.farmer.id as string;

      // active → withdrawn
      await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "withdrawn", reason: "Farmer left." });

      // withdrawn → active should fail
      const res = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}/status`)
        .set("Authorization", `Bearer ${token}`)
        .send({ status: "active" });

      expect(res.status).toBe(422);
    });
  });

  // ── Authorization and isolation ────────────────────────────────────────────

  describe("Authorization and cross-cooperative isolation", () => {
    it("prevents one cooperative from accessing another's farmers", async () => {
      const { token: token1 } = await registerAndLogin(nextPhone());
      const { token: token2 } = await registerAndLogin(nextPhone());

      await createApprovedCooperative(token1);
      await createApprovedCooperative(token2);

      // Coop 1 registers a farmer
      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token1}`)
        .send({ full_name: "Coop1 Private Farmer" });

      const farmerId = reg.body.data.farmer.id as string;

      // Coop 2 tries to access coop 1's farmer
      const attempt = await request(app)
        .get(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token2}`);

      expect(attempt.status).toBe(404);
    });

    it("prevents one cooperative from updating another's farmer", async () => {
      const { token: token1 } = await registerAndLogin(nextPhone());
      const { token: token2 } = await registerAndLogin(nextPhone());

      await createApprovedCooperative(token1);
      await createApprovedCooperative(token2);

      const reg = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token1}`)
        .send({ full_name: "Protected Farmer" });

      const farmerId = reg.body.data.farmer.id as string;

      const attempt = await request(app)
        .patch(`/api/cooperatives/farmers/${farmerId}`)
        .set("Authorization", `Bearer ${token2}`)
        .send({ full_name: "Hacked Name" });

      expect(attempt.status).toBe(404);
    });

    it("requires authentication on all farmer routes", async () => {
      const endpoints = [
        { method: "GET", path: "/api/cooperatives/farmers" },
        { method: "POST", path: "/api/cooperatives/farmers" },
        { method: "GET", path: "/api/cooperatives/farmers/stats" },
        {
          method: "GET",
          path: "/api/cooperatives/farmers/00000000-0000-0000-0000-000000000000",
        },
      ];

      for (const { method, path } of endpoints) {
        const res = await (
          method === "GET"
            ? request(app).get(path)
            : request(app).post(path).send({})
        );
        expect(res.status, `${method} ${path} should be 401`).toBe(401);
      }
    });

    it("prevents registration from a suspended cooperative", async () => {
      const { token: coopToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(coopToken);

      // Create admin and suspend the cooperative
      const { Role, UserRole, User, UserPassword } = await import(
        "../src/database/models/index.js"
      );
      const { hashPassword } = await import("../src/services/password.service.js");

      const adminPhone = nextPhone();
      const adminUser = await User.create({
        phone_number: adminPhone,
        phone_verified: true,
        status: "active",
      });
      const adminPwd = await hashPassword("AdminPass1!");
      await UserPassword.create({ user_id: adminUser.id, hash: adminPwd });
      const adminRole = await Role.findOne({ where: { name: "admin" } });
      if (adminRole) {
        await UserRole.create({ user_id: adminUser.id, role_id: adminRole.id });
      }
      const adminLogin = await request(app)
        .post("/api/auth/login")
        .send({ identifier: adminPhone, password: "AdminPass1!" });
      const adminToken = adminLogin.body.data.access_token as string;

      await request(app)
        .patch(`/api/cooperatives/admin/${coopId}/suspend`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ notes: "Test suspension." })
        .expect(200);

      const res = await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${coopToken}`)
        .send({ full_name: "Should Be Blocked" });

      expect(res.status).toBe(403);
    });

    it("lists only farmers belonging to the authenticated cooperative", async () => {
      const { token: token1 } = await registerAndLogin(nextPhone());
      const { token: token2 } = await registerAndLogin(nextPhone());

      await createApprovedCooperative(token1);
      await createApprovedCooperative(token2);

      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token1}`)
        .send({ full_name: "Coop1 Farmer A" });

      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token2}`)
        .send({ full_name: "Coop2 Farmer X" });

      const list1 = await request(app)
        .get("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token1}`);
      const list2 = await request(app)
        .get("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token2}`);

      const names1 = list1.body.data.farmers.map(
        (f: { full_name: string }) => f.full_name,
      );
      const names2 = list2.body.data.farmers.map(
        (f: { full_name: string }) => f.full_name,
      );

      expect(names1).toContain("Coop1 Farmer A");
      expect(names1).not.toContain("Coop2 Farmer X");
      expect(names2).toContain("Coop2 Farmer X");
      expect(names2).not.toContain("Coop1 Farmer A");
    });
  });

  // ── Stats and listing ──────────────────────────────────────────────────────

  describe("Stats and listing", () => {
    it("returns accurate stats from the database", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      // Register 2 with consent (active), 1 without (pending_consent)
      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Active 1", consent: validConsent });
      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Active 2", consent: validConsent });
      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Pending" });

      const res = await request(app)
        .get("/api/cooperatives/farmers/stats")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      const stats = res.body.data.stats;
      expect(stats.total).toBeGreaterThanOrEqual(3);
      expect(stats.active).toBeGreaterThanOrEqual(2);
      expect(stats.pending_consent).toBeGreaterThanOrEqual(1);
    });

    it("supports search by farmer name", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      await request(app)
        .post("/api/cooperatives/farmers")
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Unique Search Target" });

      const res = await request(app)
        .get("/api/cooperatives/farmers?search=Unique+Search")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(
        res.body.data.farmers.some(
          (f: { full_name: string }) => f.full_name === "Unique Search Target",
        ),
      ).toBe(true);
    });

    it("supports pagination", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await createApprovedCooperative(token);

      // Register 5 farmers
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post("/api/cooperatives/farmers")
          .set("Authorization", `Bearer ${token}`)
          .send({ full_name: `Paginated Farmer ${i}` });
      }

      const page1 = await request(app)
        .get("/api/cooperatives/farmers?limit=3&page=1")
        .set("Authorization", `Bearer ${token}`);

      expect(page1.status).toBe(200);
      expect(page1.body.data.farmers.length).toBeLessThanOrEqual(3);
      expect(page1.body.data.pagination.limit).toBe(3);
    });
  });

  // ── Regression — independent farmer system unaffected ─────────────────────

  describe("Regression: independent farmer system", () => {
    it("independent farmer profile creation still works", async () => {
      const { token } = await registerAndLogin(nextPhone());

      const res = await request(app)
        .post("/api/farmers/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({
          farm_name: "Regression Test Farm",
          primary_produce_interests: ["Tomatoes"],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.farmer_profile.farm_name).toBe("Regression Test Farm");
    });

    it("independent farmer can retrieve their own profile", async () => {
      const { token } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/farmers/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({ farm_name: "Regression Farm 2" });

      const res = await request(app)
        .get("/api/farmers/profile/me")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.farmer_profile.farm_name).toBe("Regression Farm 2");
    });

    it("cooperative registration still works", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const res = await request(app)
        .post("/api/cooperatives")
        .set("Authorization", `Bearer ${token}`)
        .send({
          cooperative_name: `Regression Coop ${Date.now()}`,
          address: "1 Regression Road",
          representative_name: "Rep",
          representative_position: "Chair",
        });
      expect(res.status).toBe(201);
    });
  });
});
