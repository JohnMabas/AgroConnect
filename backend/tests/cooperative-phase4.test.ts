/**
 * Cooperative Upgrade Phase 4 — Integration Tests
 *
 * Covers cooperative staff invitation, acceptance, management, audit logs,
 * cross-cooperative isolation, and all security assertions.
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

let phoneCounter = 9100;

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
  ownerToken: string,
): Promise<{ coopId: string }> {
  const create = await request(app)
    .post("/api/cooperatives")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      cooperative_name: `Staff Test Coop ${Date.now()}`,
      address: "1 Test Street",
      representative_name: "Test Rep",
      representative_position: "Chair",
    });
  expect(create.status).toBe(201);
  const coopId = create.body.data.cooperative.id as string;

  // Create an admin user and approve the cooperative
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
    .patch(`/api/cooperatives/admin/${coopId}/approve`)
    .set("Authorization", `Bearer ${adminToken}`)
    .expect(200);

  return { coopId };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Cooperative Upgrade Phase 4 — Staff Management", () => {

  // ── Staff Invitation ────────────────────────────────────────────────────────

  describe("Staff Invitation", () => {
    it("cooperative owner can invite a staff member to an approved cooperative", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          full_name: "Amina Ibrahim",
          email: `amina.${Date.now()}@example.com`,
          staff_role: "farmer_registration_officer",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.staff.id).toBeTruthy();
      expect(res.body.data.staff.status).toBe("pending_invitation");
      expect(res.body.data.invitation_token).toBeTruthy();
      expect(typeof res.body.data.invitation_token).toBe("string");
      expect(res.body.data.invitation_token.length).toBeGreaterThan(20);
    });

    it("invitation requires full_name", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ email: "test@example.com", staff_role: "farmer_registration_officer" });

      expect(res.status).toBe(400);
    });

    it("invitation requires email or phone_number", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Test Person", staff_role: "farmer_registration_officer" });

      expect(res.status).toBe(400);
    });

    it("cannot invite staff to a pending cooperative", async () => {
      const { token } = await registerAndLogin(nextPhone());
      // Create coop without approving
      const create = await request(app)
        .post("/api/cooperatives")
        .set("Authorization", `Bearer ${token}`)
        .send({
          cooperative_name: `Pending Coop ${Date.now()}`,
          address: "2 Test Street",
          representative_name: "Rep",
          representative_position: "Chair",
        });
      expect(create.status).toBe(201);
      const pendingCoopId = create.body.data.cooperative.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${pendingCoopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Test Person", email: "test2@example.com", staff_role: "farmer_registration_officer" });

      expect(res.status).toBe(422);
    });

    it("non-owner cannot invite staff", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const { token: otherToken } = await registerAndLogin(nextPhone());

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${otherToken}`)
        .send({ full_name: "Test Person", email: "other@example.com", staff_role: "farmer_registration_officer" });

      expect([403, 404]).toContain(res.status);
    });

    it("duplicate invitation for same email is rejected", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);
      const email = `dup.${Date.now()}@example.com`;

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "First Person", email, staff_role: "farmer_registration_officer" })
        .expect(201);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${token}`)
        .send({ full_name: "Second Person", email, staff_role: "finance_officer" });

      expect(res.status).toBe(409);
    });

    it("unauthenticated request is rejected", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .send({ full_name: "Test", email: "x@x.com", staff_role: "farmer_registration_officer" })
        .expect(401);
    });
  });

  // ── Invitation Acceptance ───────────────────────────────────────────────────

  describe("Invitation Acceptance", () => {
    it("staff member can accept a valid invitation", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "New Staff", email: `newstaff.${Date.now()}@example.com`, staff_role: "farmer_registration_officer" })
        .expect(201);

      const rawToken = invite.body.data.invitation_token as string;
      const staffId = invite.body.data.staff.id as string;

      // Different user accepts the invitation
      const { token: staffToken } = await registerAndLogin(nextPhone());

      const res = await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.staff.status).toBe("active");
      expect(res.body.data.staff.id).toBe(staffId);
    });

    it("expired invitation cannot be accepted", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Expired Staff", email: `expired.${Date.now()}@example.com`, staff_role: "delivery_officer" })
        .expect(201);

      const rawToken = invite.body.data.invitation_token as string;
      const staffId = invite.body.data.staff.id as string;

      // Manually expire the invitation
      const { CooperativeStaff } = await import("../src/database/models/index.js");
      await CooperativeStaff.update(
        { invitation_expires_at: new Date(Date.now() - 1000) },
        { where: { id: staffId } },
      );

      const { token: staffToken } = await registerAndLogin(nextPhone());
      const res = await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken });

      expect(res.status).toBe(410);
    });

    it("wrong token is rejected", async () => {
      const { token: staffToken } = await registerAndLogin(nextPhone());

      const res = await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: "completely-wrong-token-that-does-not-exist" });

      expect(res.status).toBe(404);
    });

    it("token is single-use — cannot accept twice", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Single Use", email: `singleuse.${Date.now()}@example.com`, staff_role: "produce_inventory_officer" })
        .expect(201);

      const rawToken = invite.body.data.invitation_token as string;
      const { token: staffToken } = await registerAndLogin(nextPhone());

      // First acceptance succeeds
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      // Second acceptance with same token fails
      const { token: staff2Token } = await registerAndLogin(nextPhone());
      const res = await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staff2Token}`)
        .send({ token: rawToken });

      expect(res.status).toBe(404);
    });
  });

  // ── Staff Listing and Access ────────────────────────────────────────────────

  describe("Staff Listing", () => {
    it("cooperative owner can list staff members", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Listed Staff", phone_number: nextPhone(), staff_role: "finance_officer" })
        .expect(201);

      const res = await request(app)
        .get(`/api/cooperatives/${coopId}/staff`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.staff)).toBe(true);
      expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it("unauthenticated request to list staff returns 401", async () => {
      const { token } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(token);

      await request(app).get(`/api/cooperatives/${coopId}/staff`).expect(401);
    });

    it("different cooperative owner cannot list another coop's staff", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const { token: otherToken } = await registerAndLogin(nextPhone());

      const res = await request(app)
        .get(`/api/cooperatives/${coopId}/staff`)
        .set("Authorization", `Bearer ${otherToken}`);

      expect([403, 404]).toContain(res.status);
    });

    it("can filter staff by status", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const res = await request(app)
        .get(`/api/cooperatives/${coopId}/staff?status=active`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      // All returned items should have status 'active'
      for (const s of res.body.data.staff) {
        expect(s.status).toBe("active");
      }
    });
  });

  // ── Staff Management ────────────────────────────────────────────────────────

  describe("Staff Management", () => {
    it("owner can update a staff member's role", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Role Update Test", phone_number: nextPhone(), staff_role: "farmer_registration_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;

      // Accept invitation
      const rawToken = invite.body.data.invitation_token as string;
      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      // Owner updates role
      const res = await request(app)
        .patch(`/api/cooperatives/${coopId}/staff/${staffId}`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ staff_role: "finance_officer" });

      expect(res.status).toBe(200);
      expect(res.body.data.staff.staff_role).toBe("finance_officer");
    });

    it("staff cannot update their own role", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Self Update Attempt", phone_number: nextPhone(), staff_role: "delivery_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      // Staff tries to promote themselves
      const res = await request(app)
        .patch(`/api/cooperatives/${coopId}/staff/${staffId}`)
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ staff_role: "cooperative_admin" });

      // Should fail — staff is not the coop owner and cannot manage staff
      expect([403, 404]).toContain(res.status);
    });

    it("owner can suspend an active staff member", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Suspend Test", phone_number: nextPhone(), staff_role: "sales_marketplace_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/suspend`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ reason: "Policy violation during test." });

      expect(res.status).toBe(200);
      expect(res.body.data.staff.status).toBe("suspended");
    });

    it("owner can reactivate a suspended staff member", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Reactivate Test", phone_number: nextPhone(), staff_role: "produce_inventory_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/suspend`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ reason: "Temporary suspension." })
        .expect(200);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/reactivate`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.data.staff.status).toBe("active");
    });

    it("owner can deactivate staff", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Deactivate Test", phone_number: nextPhone(), staff_role: "delivery_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/deactivate`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ reason: "Left the cooperative." });

      expect(res.status).toBe(200);
      expect(res.body.data.staff.status).toBe("deactivated");
    });

    it("owner can cancel a pending invitation", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Cancel Test", phone_number: nextPhone(), staff_role: "farmer_registration_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/cancel-invitation`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.data.staff.status).toBe("deactivated");
    });

    it("cancelled invitation token cannot be accepted", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Cancel Then Accept", phone_number: nextPhone(), staff_role: "finance_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      // Cancel the invitation
      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/cancel-invitation`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({})
        .expect(200);

      // Now try to accept
      const { token: staffToken } = await registerAndLogin(nextPhone());
      const res = await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken });

      expect(res.status).toBe(404);
    });

    it("suspend requires a reason", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "No Reason", phone_number: nextPhone(), staff_role: "delivery_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      const res = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/suspend`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({}); // no reason

      expect(res.status).toBe(400);
    });
  });

  // ── Audit Logs ─────────────────────────────────────────────────────────────

  describe("Audit Logs", () => {
    it("audit log is created on invitation", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Audit Test", phone_number: nextPhone(), staff_role: "finance_officer" })
        .expect(201);

      const res = await request(app)
        .get(`/api/cooperatives/${coopId}/staff/audit-logs`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.audit_logs.length).toBeGreaterThanOrEqual(1);
      const hasInvited = res.body.data.audit_logs.some(
        (l: { action: string }) => l.action === "staff_invited",
      );
      expect(hasInvited).toBe(true);
    });

    it("audit log grows on lifecycle actions", async () => {
      const { token: ownerToken } = await registerAndLogin(nextPhone());
      const { coopId } = await createApprovedCooperative(ownerToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ full_name: "Lifecycle Audit", phone_number: nextPhone(), staff_role: "sales_marketplace_officer" })
        .expect(201);
      const staffId = invite.body.data.staff.id as string;
      const rawToken = invite.body.data.invitation_token as string;

      const { token: staffToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffToken}`)
        .send({ token: rawToken })
        .expect(200);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/suspend`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ reason: "Testing." })
        .expect(200);

      await request(app)
        .post(`/api/cooperatives/${coopId}/staff/${staffId}/reactivate`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({})
        .expect(200);

      const res = await request(app)
        .get(`/api/cooperatives/${coopId}/staff/audit-logs`)
        .set("Authorization", `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      const actions = res.body.data.audit_logs.map((l: { action: string }) => l.action);
      expect(actions).toContain("staff_invited");
      expect(actions).toContain("invitation_accepted");
      expect(actions).toContain("staff_suspended");
      expect(actions).toContain("staff_reactivated");
    });
  });

  // ── Cross-Cooperative Isolation ─────────────────────────────────────────────

  describe("Cross-Cooperative Isolation", () => {
    it("staff cannot access another cooperative's staff list", async () => {
      // Coop A
      const { token: ownerAToken } = await registerAndLogin(nextPhone());
      const { coopId: coopAId } = await createApprovedCooperative(ownerAToken);

      const invite = await request(app)
        .post(`/api/cooperatives/${coopAId}/staff/invite`)
        .set("Authorization", `Bearer ${ownerAToken}`)
        .send({ full_name: "Staff A", phone_number: nextPhone(), staff_role: "farmer_registration_officer" })
        .expect(201);
      const rawToken = invite.body.data.invitation_token as string;
      const { token: staffAToken } = await registerAndLogin(nextPhone());
      await request(app)
        .post("/api/staff/accept-invitation")
        .set("Authorization", `Bearer ${staffAToken}`)
        .send({ token: rawToken })
        .expect(200);

      // Coop B
      const { token: ownerBToken } = await registerAndLogin(nextPhone());
      const { coopId: coopBId } = await createApprovedCooperative(ownerBToken);

      // Staff A tries to list Coop B's staff
      const res = await request(app)
        .get(`/api/cooperatives/${coopBId}/staff`)
        .set("Authorization", `Bearer ${staffAToken}`);

      expect([403, 404]).toContain(res.status);
    });

    it("existing individual farmer functionality is unchanged", async () => {
      // Register a plain farmer and verify their profile flow works
      const { token } = await registerAndLogin(nextPhone());

      const profileRes = await request(app)
        .post("/api/farmers/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({
          farm_name: "Test Farm",
          farm_location: "Plateau State",
          primary_produce_interests: ["Tomatoes"],
        });

      expect(profileRes.status).toBe(201);
      expect(profileRes.body.data.farmer_profile.farm_name).toBe("Test Farm");

      // Confirm no staff record was created for this farmer
      const { CooperativeStaff } = await import("../src/database/models/index.js");
      const userId = profileRes.body.data.farmer_profile.user_id;
      const staffRecord = await CooperativeStaff.findOne({ where: { user_id: userId } });
      expect(staffRecord).toBeNull();
    });
  });
});
