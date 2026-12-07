/**
 * Phase 2 Cooperative Upgrade — Integration Tests
 *
 * Tests cooperative registration, Phase 2 application flow, document upload,
 * admin verification workflow, resubmission, and security assertions.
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
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

let phoneCounter = 1000;
function nextPhone(): string {
  phoneCounter += 1;
  const suffix = String(phoneCounter).padStart(8, "0");
  return `+234803${suffix}`;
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
  const knownOtp = "888888";
  await PhoneOtp.update(
    { otp_hash: hashOtp(knownOtp) },
    { where: { user_id: userId, used: false } },
  );
  await request(app).post("/api/auth/verify-phone").send({ user_id: userId, otp: knownOtp });

  const login = await request(app).post("/api/auth/login").send({ identifier: phone, password });
  expect(login.status, `login ${phone}`).toBe(200);
  return { userId, token: login.body.data.access_token as string };
}

async function assignRole(userId: string, roleName: string): Promise<void> {
  const { Role, UserRole } = await import("../src/database/models/index.js");
  const role = await Role.findOne({ where: { name: roleName } });
  if (role) {
    await UserRole.findOrCreate({
      where: { user_id: userId, role_id: role.id },
      defaults: { user_id: userId, role_id: role.id },
    });
  }
}

/** Minimal valid cooperative payload. */
const minimalCoop = {
  cooperative_name: "Test Cooperative Society",
  address: "12 Farm Road, Jos",
  representative_name: "Amina Bello",
  representative_position: "Chairperson",
};

/** Full cooperative payload with all Phase 2 fields. */
const fullCoop = {
  cooperative_name: "Jos Farmers Agricultural Cooperative",
  trading_name: "JFAC",
  registration_number: "CAC/CO/12345",
  cooperative_type: "Agricultural Producer",
  description: "A cooperative for Jos farmers",
  member_count: 85,
  main_activities: ["Crop farming", "Storage"],
  main_produce: ["Maize", "Tomatoes"],
  country: "Nigeria",
  state_or_region: "Plateau",
  local_government_area: "Jos North",
  community: "Angwan Rogo",
  address: "15 Cooperative Avenue, Jos",
  postal_address: "P.O. Box 456, Jos",
  contact_phone: "+2348031234567",
  contact_email: "info@jfac.coop",
  alt_contact_phone: "+2348041234567",
  website: "https://jfac.coop",
  representative_name: "Amina Bello",
  representative_position: "Chairperson",
  representative_phone: "+2348051234567",
  representative_email: "amina@jfac.coop",
};

// ─── Cooperative Application ───────────────────────────────────────────────────

describe("POST /api/cooperatives — registration", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).post("/api/cooperatives").send(minimalCoop);
    expect(res.status).toBe(401);
  });

  it("creates a cooperative with minimal required fields", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send(minimalCoop);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const coop = res.body.data.cooperative;
    expect(coop.cooperative_name).toBe(minimalCoop.cooperative_name);
    expect(coop.verification_status).toBe("pending");
    expect(coop.application_reference).toMatch(/^COOP-\d{4}-\d{6}$/);
    expect(coop.submitted_at).toBeTruthy();
  });

  it("creates a cooperative with all Phase 2 fields", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send(fullCoop);

    expect(res.status).toBe(201);
    const coop = res.body.data.cooperative;
    expect(coop.trading_name).toBe("JFAC");
    expect(coop.cooperative_type).toBe("Agricultural Producer");
    expect(coop.member_count).toBe(85);
    expect(coop.main_activities).toEqual(["Crop farming", "Storage"]);
    expect(coop.main_produce).toEqual(["Maize", "Tomatoes"]);
    expect(coop.representative_name).toBe("Amina Bello");
    expect(coop.representative_position).toBe("Chairperson");
    expect(coop.postal_address).toBe("P.O. Box 456, Jos");
    expect(coop.website).toBe("https://jfac.coop");
  });

  it("requires cooperative_name", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ address: "somewhere" });

    expect(res.status).toBe(422);
    expect(res.body.errors).toBeDefined();
    const fields = res.body.errors.map((e: { field: string }) => e.field);
    expect(fields).toContain("cooperative_name");
  });

  it("prevents duplicate cooperative per user", async () => {
    const { token } = await registerAndLogin(nextPhone());
    await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: "First Coop" });

    const res = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: "Second Coop" });

    // Second registration should fail — user already has a cooperative
    expect([409, 422, 400]).toContain(res.status);
  });

  it("generates unique application references", async () => {
    const phones = Array.from({ length: 3 }, () => nextPhone());
    const refs: string[] = [];
    for (const phone of phones) {
      const { token } = await registerAndLogin(phone);
      const res = await request(app)
        .post("/api/cooperatives")
        .set("Authorization", `Bearer ${token}`)
        .send({ ...minimalCoop, cooperative_name: `Coop for ${phone}` });
      expect(res.status).toBe(201);
      refs.push(res.body.data.cooperative.application_reference);
    }
    expect(new Set(refs).size).toBe(3);
  });
});

// ─── GET /cooperatives/me ─────────────────────────────────────────────────────

describe("GET /api/cooperatives/me", () => {
  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/cooperatives/me");
    expect(res.status).toBe(401);
  });

  it("returns 404 when user has no cooperative", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .get("/api/cooperatives/me")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it("returns the cooperative for its owner", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send(minimalCoop);
    expect(create.status).toBe(201);

    const res = await request(app)
      .get("/api/cooperatives/me")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.cooperative_name).toBe(minimalCoop.cooperative_name);
  });
});

// ─── PUT /cooperatives/me/:id ─────────────────────────────────────────────────

describe("PUT /api/cooperatives/me/:id", () => {
  it("updates cooperative details", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send(minimalCoop);
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .put(`/api/cooperatives/me/${coopId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ description: "Updated description", member_count: 50 });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.description).toBe("Updated description");
    expect(res.body.data.cooperative.member_count).toBe(50);
  });

  it("returns 404 for another user's cooperative", async () => {
    const { token: t1 } = await registerAndLogin(nextPhone());
    const { token: t2 } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${t1}`)
      .send(minimalCoop);
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .put(`/api/cooperatives/me/${coopId}`)
      .set("Authorization", `Bearer ${t2}`)
      .send({ description: "IDOR attempt" });

    expect(res.status).toBe(404);
  });
});

// ─── Review history ───────────────────────────────────────────────────────────

describe("GET /api/cooperatives/:id/history", () => {
  it("owner can view their own history", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send(minimalCoop);
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/history`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.history)).toBe(true);
    // Should have an initial "submitted" event
    expect(res.body.data.history.length).toBeGreaterThan(0);
    expect(res.body.data.history[0].action).toBeTruthy();
  });

  it("another user cannot view history (IDOR)", async () => {
    const { token: t1 } = await registerAndLogin(nextPhone());
    const { token: t2 } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${t1}`)
      .send(minimalCoop);
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/history`)
      .set("Authorization", `Bearer ${t2}`);

    expect([403, 404]).toContain(res.status);
  });
});

// ─── Admin actions ─────────────────────────────────────────────────────────────

describe("Admin cooperative workflow", () => {
  async function setupCoopAndAdmin() {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const { userId: adminId, token: adminToken } = await registerAndLogin(nextPhone());
    await assignRole(adminId, "admin");

    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Coop ${Date.now()}` });
    expect(create.status).toBe(201);
    const coopId = create.body.data.cooperative.id as string;
    return { coopUserId, coopToken, adminId, adminToken, coopId };
  }

  it("admin can list cooperatives with counts", async () => {
    const { adminToken } = await setupCoopAndAdmin();
    const res = await request(app)
      .get("/api/cooperatives/admin/review")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.cooperatives)).toBe(true);
    expect(res.body.data.counts).toBeDefined();
    expect(typeof res.body.data.counts.all).toBe("number");
  });

  it("admin can filter by status", async () => {
    const { adminToken } = await setupCoopAndAdmin();
    const res = await request(app)
      .get("/api/cooperatives/admin/review?status=pending")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    for (const c of res.body.data.cooperatives) {
      expect(c.verification_status).toBe("pending");
    }
  });

  it("admin can search cooperatives", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const meRes = await request(app).get(`/api/cooperatives/${coopId}`);
    const name = meRes.body.data?.cooperative?.cooperative_name ?? "";

    const res = await request(app)
      .get(`/api/cooperatives/admin/review?search=${encodeURIComponent(name.slice(0, 5))}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.cooperatives.length).toBeGreaterThan(0);
  });

  it("non-admin cannot access admin list", async () => {
    const { coopToken } = await setupCoopAndAdmin();
    const res = await request(app)
      .get("/api/cooperatives/admin/review")
      .set("Authorization", `Bearer ${coopToken}`);

    expect(res.status).toBe(403);
  });

  it("admin can mark a cooperative under review", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/under-review`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Beginning review" });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("under_review");
  });

  it("admin can request more information", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/request-info`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ request: "Please provide your CAC registration certificate and proof of address." });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("more_info_required");
    expect(res.body.data.cooperative.additional_info_request).toContain("CAC");
  });

  it("admin cannot request info with less than 10 characters", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/request-info`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ request: "Too short" });

    expect(res.status).toBe(422);
  });

  it("admin can approve a cooperative", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "All documents verified." });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("approved");
    expect(res.body.data.cooperative.approved_by_user_id).toBeTruthy();
    expect(res.body.data.cooperative.approved_at).toBeTruthy();
  });

  it("admin can reject a cooperative with required notes", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/reject`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Documents were expired and could not be verified." });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("rejected");
    expect(res.body.data.cooperative.approval_notes).toBeTruthy();
  });

  it("admin cannot reject without providing notes", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/reject`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "" });

    expect(res.status).toBe(422);
  });

  it("admin can suspend an approved cooperative", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    // First approve
    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/suspend`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Violation of platform terms." });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("suspended");
    expect(res.body.data.cooperative.suspension_reason).toBeTruthy();
    expect(res.body.data.cooperative.suspended_at).toBeTruthy();
  });

  it("admin cannot suspend a non-approved cooperative", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/suspend`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Cannot suspend a pending coop." });

    expect(res.status).toBe(422);
  });

  it("admin can reactivate a suspended cooperative", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/suspend`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Temporary suspension." });

    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/reactivate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Issues resolved." });

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("approved");
    expect(res.body.data.cooperative.reactivated_at).toBeTruthy();
  });

  it("admin cannot reactivate a non-suspended cooperative", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/reactivate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Trying to reactivate pending coop." });

    expect(res.status).toBe(422);
  });

  it("history is recorded for each admin action", async () => {
    const { adminToken, coopId } = await setupCoopAndAdmin();
    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/under-review`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ notes: "Approved after review." });

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/history`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const actions = res.body.data.history.map((h: { action: string }) => h.action);
    expect(actions).toContain("under_review");
    expect(actions).toContain("approved");
  });
});

// ─── Resubmission flow ────────────────────────────────────────────────────────

describe("POST /api/cooperatives/me/resubmit", () => {
  async function setupMoreInfoRequired() {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const { userId: adminId, token: adminToken } = await registerAndLogin(nextPhone());
    await assignRole(adminId, "admin");

    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Resubmit Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/request-info`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ request: "Please provide updated documents and proof of address." });

    return { coopToken, adminToken, coopId };
  }

  it("cooperative owner can resubmit after more_info_required", async () => {
    const { coopToken } = await setupMoreInfoRequired();
    const res = await request(app)
      .post("/api/cooperatives/me/resubmit")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.cooperative.verification_status).toBe("resubmitted");
    expect(res.body.data.cooperative.resubmitted_at).toBeTruthy();
  });

  it("cannot resubmit when not in more_info_required status", async () => {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: "Pending Resubmit Test" });

    const res = await request(app)
      .post("/api/cooperatives/me/resubmit")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({});

    expect(res.status).toBe(422);
  });

  it("requires authentication to resubmit", async () => {
    const res = await request(app).post("/api/cooperatives/me/resubmit").send({});
    expect(res.status).toBe(401);
  });
});

// ─── Document upload ──────────────────────────────────────────────────────────

describe("POST /api/cooperatives/me/documents", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app)
      .post("/api/cooperatives/me/documents")
      .attach("document", Buffer.from("%PDF-1.4 test"), "test.pdf");
    expect(res.status).toBe(401);
  });

  it("returns 404 if user has no cooperative", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .post("/api/cooperatives/me/documents")
      .set("Authorization", `Bearer ${token}`)
      .attach("document", Buffer.from("%PDF-1.4 test"), "test.pdf");
    expect(res.status).toBe(404);
  });

  it("uploads a valid PDF document", async () => {
    const { token } = await registerAndLogin(nextPhone());
    await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: `Doc Upload Test ${Date.now()}` });

    // Minimal valid PDF magic bytes
    const pdfBuffer = Buffer.concat([
      Buffer.from("%PDF-1.4\n"),
      Buffer.alloc(100, 0),
    ]);

    const res = await request(app)
      .post("/api/cooperatives/me/documents")
      .set("Authorization", `Bearer ${token}`)
      .field("document_type", "cooperative_certificate")
      .attach("document", pdfBuffer, { filename: "certificate.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.data.document.original_file_name).toContain("certificate");
    expect(res.body.data.document.document_type).toBe("cooperative_certificate");
  });

  it("rejects non-document file types", async () => {
    const { token } = await registerAndLogin(nextPhone());
    await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: `Bad Type Test ${Date.now()}` });

    // Plain text — no magic bytes for PDF/JPEG/PNG/WEBP
    const textBuffer = Buffer.from("This is plain text, not a document.");

    const res = await request(app)
      .post("/api/cooperatives/me/documents")
      .set("Authorization", `Bearer ${token}`)
      .attach("document", textBuffer, { filename: "bad.txt", contentType: "text/plain" });

    expect([415, 422, 400]).toContain(res.status);
  });

  it("requires the 'document' field", async () => {
    const { token } = await registerAndLogin(nextPhone());
    await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: `No File Test ${Date.now()}` });

    const res = await request(app)
      .post("/api/cooperatives/me/documents")
      .set("Authorization", `Bearer ${token}`)
      .send({ document_type: "supporting_document" });

    expect([400, 422]).toContain(res.status);
  });
});

// ─── Document listing ─────────────────────────────────────────────────────────

describe("GET /api/cooperatives/:id/documents", () => {
  it("owner can list their cooperative documents", async () => {
    const { token } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${token}`)
      .send({ ...minimalCoop, cooperative_name: `Doc List Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/documents`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.documents)).toBe(true);
  });

  it("another user cannot list documents (IDOR)", async () => {
    const { token: t1 } = await registerAndLogin(nextPhone());
    const { token: t2 } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${t1}`)
      .send({ ...minimalCoop, cooperative_name: `IDOR Doc Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/documents`)
      .set("Authorization", `Bearer ${t2}`);

    expect([403, 404]).toContain(res.status);
  });

  it("admin can list documents for any cooperative", async () => {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const { userId: adminId, token: adminToken } = await registerAndLogin(nextPhone());
    await assignRole(adminId, "admin");

    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Admin Doc Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .get(`/api/cooperatives/${coopId}/documents`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.documents)).toBe(true);
  });
});

// ─── Security assertions ──────────────────────────────────────────────────────

describe("Security — cooperative cannot approve itself", () => {
  it("cooperative owner cannot call admin/approve endpoint", async () => {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Self-approve Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    const res = await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${coopToken}`)
      .send({});

    expect(res.status).toBe(403);
  });

  it("unauthenticated request cannot approve", async () => {
    const res = await request(app)
      .patch("/api/cooperatives/admin/some-id/approve")
      .send({});
    expect(res.status).toBe(401);
  });

  it("cooperative owner cannot access another owner's cooperative", async () => {
    const { token: t1 } = await registerAndLogin(nextPhone());
    const { token: t2 } = await registerAndLogin(nextPhone());
    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${t1}`)
      .send({ ...minimalCoop, cooperative_name: `Owner IDOR Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    // t2 tries to update t1's cooperative
    const res = await request(app)
      .put(`/api/cooperatives/me/${coopId}`)
      .set("Authorization", `Bearer ${t2}`)
      .send({ description: "malicious update" });

    expect(res.status).toBe(404);
  });

  it("admin list requires admin role (farmer cannot access)", async () => {
    const { token: farmerToken } = await registerAndLogin(nextPhone());
    const res = await request(app)
      .get("/api/cooperatives/admin/review")
      .set("Authorization", `Bearer ${farmerToken}`);

    expect(res.status).toBe(403);
  });
});

// ─── Regression — existing features untouched ─────────────────────────────────

describe("Regression — existing Phase 4 cooperative features still work", () => {
  it("approved cooperatives appear in public /approved list", async () => {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const { userId: adminId, token: adminToken } = await registerAndLogin(nextPhone());
    await assignRole(adminId, "admin");

    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Regression Coop ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    const res = await request(app).get("/api/cooperatives/approved");
    expect(res.status).toBe(200);
    const names = res.body.data.cooperatives.map((c: { cooperative_name: string }) => c.cooperative_name);
    expect(names.some((n: string) => n.startsWith("Regression Coop"))).toBe(true);
  });

  it("membership requests still work for approved cooperatives", async () => {
    const { token: coopToken } = await registerAndLogin(nextPhone());
    const { token: farmerToken } = await registerAndLogin(nextPhone());
    const { userId: adminId, token: adminToken } = await registerAndLogin(nextPhone());
    await assignRole(adminId, "admin");

    const create = await request(app)
      .post("/api/cooperatives")
      .set("Authorization", `Bearer ${coopToken}`)
      .send({ ...minimalCoop, cooperative_name: `Membership Test ${Date.now()}` });
    const coopId = create.body.data.cooperative.id as string;

    await request(app)
      .patch(`/api/cooperatives/admin/${coopId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    const memberRes = await request(app)
      .post(`/api/cooperatives/${coopId}/memberships`)
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({});

    expect(memberRes.status).toBe(201);
    expect(memberRes.body.data.membership.status).toBe("pending");
  });
});
