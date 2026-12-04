/**
 * Phase 13: Analytics Integration Tests
 * Tests for admin analytics and role-based dashboard endpoints
 */

import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

import { app } from "../src/app.js";
import { runMigrationsUp } from "../src/database/migrator.js";
import { runSeedersUp } from "../src/database/seeder.js";
import { sequelize } from "../src/database/sequelize.js";
import { PhoneOtp, Role, UserRole } from "../src/database/models/index.js";

interface AuthUser {
  userId: string;
  token: string;
}

let phoneCounter = 90000;
function nextPhone(): string {
  phoneCounter += 1;
  return `+2348${String(phoneCounter).padStart(9, "0")}`;
}

async function registerAndLogin(): Promise<AuthUser> {
  const phone = nextPhone();
  const password = "TestPass1!";

  const reg = await request(app)
    .post("/api/auth/register")
    .send({ phone_number: phone, password, password_confirm: password });
  expect(reg.status, `register ${phone}`).toBe(201);
  const userId = reg.body.data.user.id as string;

  const knownOtp = "888888";
  const { hashOtp } = await import("../src/services/otp.service.js");
  await PhoneOtp.update(
    { otp_hash: hashOtp(knownOtp) },
    { where: { user_id: userId, used: false } },
  );

  const verify = await request(app)
    .post("/api/auth/verify-phone")
    .send({ user_id: userId, otp: knownOtp });
  expect(verify.status, `verify ${phone}`).toBe(200);

  const login = await request(app)
    .post("/api/auth/login")
    .send({ identifier: phone, password });
  expect(login.status, `login ${phone}`).toBe(200);

  return { userId, token: login.body.data.access_token as string };
}

async function grantRole(userId: string, roleName: string): Promise<void> {
  const role = await Role.findOne({ where: { name: roleName } });
  expect(role, `role ${roleName}`).not.toBeNull();
  await UserRole.findOrCreate({
    where: { user_id: userId, role_id: role!.id },
    defaults: { user_id: userId, role_id: role!.id },
  });
}

let admin: AuthUser;
let farmer: AuthUser;
let buyer: AuthUser;
let noRole: AuthUser;

beforeAll(async () => {
  await sequelize.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await runMigrationsUp();
  await runSeedersUp();

  [admin, farmer, buyer, noRole] = await Promise.all([
    registerAndLogin(),
    registerAndLogin(),
    registerAndLogin(),
    registerAndLogin(),
  ]);

  await Promise.all([
    grantRole(admin.userId, "admin"),
    grantRole(farmer.userId, "farmer"),
    grantRole(buyer.userId, "buyer"),
  ]);

  // Create farmer profile required by some analytics queries
  await request(app)
    .post("/api/farmers/profile")
    .set("Authorization", `Bearer ${farmer.token}`)
    .send({ farm_name: "Test Farm", farming_experience_years: 2 });
}, 600_000);

// ─── Platform Overview ────────────────────────────────────────────────────────

describe("GET /api/admin/analytics/overview", () => {
  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/admin/analytics/overview");
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .set("Authorization", `Bearer ${noRole.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 200 with correct shape for admin", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const d = res.body.data;
    expect(d).toHaveProperty("total_users");
    expect(d).toHaveProperty("total_farmers");
    expect(d).toHaveProperty("total_buyers");
    expect(d).toHaveProperty("total_orders");
    expect(d).toHaveProperty("platform_revenue");
    expect(d).toHaveProperty("currency");
    expect(d).toHaveProperty("total_listings");
    expect(d).toHaveProperty("completed_orders");
    expect(typeof d.total_users).toBe("number");
    expect(typeof d.platform_revenue).toBe("number");
  });

  it("?preset=last_30_days returns same structure", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .query({ preset: "last_30_days" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty("total_users");
  });

  it("?preset=today returns valid data", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .query({ preset: "today" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.total_users).toBeGreaterThanOrEqual(0);
  });

  it("counts at least the users we just created", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    // We registered at least 4 users
    expect(res.body.data.total_users).toBeGreaterThanOrEqual(4);
    // We granted admin+farmer+buyer = at least 1 of each
    expect(res.body.data.total_farmers).toBeGreaterThanOrEqual(1);
    expect(res.body.data.total_buyers).toBeGreaterThanOrEqual(1);
  });
});

// ─── Farmer Analytics ─────────────────────────────────────────────────────────

describe("GET /api/admin/analytics/farmers", () => {
  it("returns 200 with admin token", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/farmers")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("response has required shape", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/farmers")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_farmers");
    expect(d).toHaveProperty("new_farmers");
    expect(d).toHaveProperty("active_farmers");
    expect(d).toHaveProperty("registration_trend");
    expect(d).toHaveProperty("top_regions");
    expect(Array.isArray(d.registration_trend)).toBe(true);
    expect(Array.isArray(d.top_regions)).toBe(true);
    // Trend items have {date, value}
    if (d.registration_trend.length > 0) {
      expect(d.registration_trend[0]).toHaveProperty("date");
      expect(d.registration_trend[0]).toHaveProperty("value");
    }
  });

  it("total_farmers is at least 1", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/farmers")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.body.data.total_farmers).toBeGreaterThanOrEqual(1);
  });
});

// ─── Buyer Analytics ──────────────────────────────────────────────────────────

describe("GET /api/admin/analytics/buyers", () => {
  it("returns 200 with admin token", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/buyers")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
  });

  it("response has required shape", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/buyers")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_buyers");
    expect(d).toHaveProperty("new_buyers");
    expect(d).toHaveProperty("registration_trend");
    expect(d).toHaveProperty("top_regions");
    expect(Array.isArray(d.registration_trend)).toBe(true);
    expect(d.total_buyers).toBeGreaterThanOrEqual(1);
  });
});

// ─── Marketplace Analytics ────────────────────────────────────────────────────

describe("GET /api/admin/analytics/marketplace", () => {
  it("returns 200", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/marketplace")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
  });

  it("has listing counts and trend", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/marketplace")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_listings");
    expect(d).toHaveProperty("listing_conversion_rate");
    expect(d).toHaveProperty("top_categories");
    expect(d).toHaveProperty("listing_creation_trend");
    expect(Array.isArray(d.top_categories)).toBe(true);
  });
});

// ─── Transaction Analytics ────────────────────────────────────────────────────

describe("GET /api/admin/analytics/transactions", () => {
  it("returns 200 with admin token", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/transactions")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("response has required shape", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/transactions")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_orders");
    expect(d).toHaveProperty("completed_orders");
    expect(d).toHaveProperty("status_distribution");
    expect(d).toHaveProperty("order_trend");
    expect(d).toHaveProperty("average_order_value");
    expect(Array.isArray(d.status_distribution)).toBe(true);
    expect(Array.isArray(d.order_trend)).toBe(true);
  });
});

// ─── Financial Analytics ──────────────────────────────────────────────────────

describe("GET /api/admin/analytics/financial", () => {
  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/financial")
      .set("Authorization", `Bearer ${noRole.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 403 for farmer", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/financial")
      .set("Authorization", `Bearer ${farmer.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 200 for admin", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/financial")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("response has financial fields", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/financial")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("platform_commission");
    expect(d).toHaveProperty("gross_transaction_value");
    expect(d).toHaveProperty("net_transaction_value");
    expect(d).toHaveProperty("total_refunds");
    expect(d).toHaveProperty("currency");
    expect(d).toHaveProperty("payment_success_rate");
    expect(typeof d.platform_commission).toBe("number");
    expect(typeof d.payment_success_rate).toBe("number");
  });
});

// ─── Delivery Analytics ───────────────────────────────────────────────────────

describe("GET /api/admin/analytics/deliveries", () => {
  it("returns 200 for admin", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/deliveries")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
  });

  it("has required fields", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/deliveries")
      .set("Authorization", `Bearer ${admin.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_deliveries");
    expect(d).toHaveProperty("delivery_success_rate");
    expect(d).toHaveProperty("top_transporters");
    expect(Array.isArray(d.top_transporters)).toBe(true);
  });
});

// ─── CSV Export ───────────────────────────────────────────────────────────────

describe("POST /api/admin/analytics/export/csv", () => {
  it("returns 401 without token", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .send({ report_type: "platform_performance", format: "csv" });
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-admin", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .set("Authorization", `Bearer ${noRole.token}`)
      .send({ report_type: "platform_performance", format: "csv" });
    expect(res.status).toBe(403);
  });

  it("returns 200 and CSV for admin", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ report_type: "platform_performance", format: "csv" });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.text).toContain("Platform Performance");
  });

  it("supports farmer_growth report", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ report_type: "farmer_growth", format: "csv" });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.text).toContain("Farmer Growth");
  });

  it("financial_report returns 403 for non-admin", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .set("Authorization", `Bearer ${noRole.token}`)
      .send({ report_type: "financial_report", format: "csv" });
    expect(res.status).toBe(403);
  });

  it("returns 422 for unsupported format", async () => {
    const res = await request(app)
      .post("/api/admin/analytics/export/csv")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ report_type: "platform_performance", format: "xlsx" });
    expect(res.status).toBe(422);
  });
});

// ─── Farmer Dashboard ─────────────────────────────────────────────────────────

describe("GET /api/analytics/farmer/dashboard", () => {
  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/analytics/farmer/dashboard");
    expect(res.status).toBe(401);
  });

  it("returns 403 for buyer", async () => {
    const res = await request(app)
      .get("/api/analytics/farmer/dashboard")
      .set("Authorization", `Bearer ${buyer.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 200 for farmer", async () => {
    const res = await request(app)
      .get("/api/analytics/farmer/dashboard")
      .set("Authorization", `Bearer ${farmer.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("response has required fields", async () => {
    const res = await request(app)
      .get("/api/analytics/farmer/dashboard")
      .set("Authorization", `Bearer ${farmer.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_listings");
    expect(d).toHaveProperty("total_orders");
    expect(d).toHaveProperty("total_sales_value");
    expect(d).toHaveProperty("recent_orders_trend");
    expect(Array.isArray(d.recent_orders_trend)).toBe(true);
  });

  it("farmer only sees own data (all zeros for new user)", async () => {
    const res = await request(app)
      .get("/api/analytics/farmer/dashboard")
      .set("Authorization", `Bearer ${farmer.token}`);
    // No listings or orders created, so values should be 0
    expect(res.body.data.total_listings).toBe(0);
    expect(res.body.data.completed_orders).toBe(0);
    expect(res.body.data.total_sales_value).toBe(0);
  });
});

// ─── Buyer Dashboard ──────────────────────────────────────────────────────────

describe("GET /api/analytics/buyer/dashboard", () => {
  it("returns 401 without token", async () => {
    const res = await request(app).get("/api/analytics/buyer/dashboard");
    expect(res.status).toBe(401);
  });

  it("returns 403 for farmer", async () => {
    const res = await request(app)
      .get("/api/analytics/buyer/dashboard")
      .set("Authorization", `Bearer ${farmer.token}`);
    expect(res.status).toBe(403);
  });

  it("returns 200 for buyer", async () => {
    const res = await request(app)
      .get("/api/analytics/buyer/dashboard")
      .set("Authorization", `Bearer ${buyer.token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("response has required fields", async () => {
    const res = await request(app)
      .get("/api/analytics/buyer/dashboard")
      .set("Authorization", `Bearer ${buyer.token}`);
    const d = res.body.data;
    expect(d).toHaveProperty("total_orders");
    expect(d).toHaveProperty("total_purchase_value");
    expect(d).toHaveProperty("recent_orders_trend");
    expect(Array.isArray(d.recent_orders_trend)).toBe(true);
  });
});

// ─── Date Range Validation ────────────────────────────────────────────────────

describe("Date range validation", () => {
  it("?start_date=invalid returns 422", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .query({ start_date: "invalid-date" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(422);
  });

  it("start_date > end_date returns 400 or 422", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .query({ start_date: "2025-01-01", end_date: "2020-01-01" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect([400, 422]).toContain(res.status);
  });

  it("?preset=all_time still returns valid data", async () => {
    const res = await request(app)
      .get("/api/admin/analytics/overview")
      .query({ preset: "all_time" })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.total_users).toBeGreaterThanOrEqual(4);
  });
});
