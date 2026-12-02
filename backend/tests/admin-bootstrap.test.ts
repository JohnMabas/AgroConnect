import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { runMigrationsUp } from "../src/database/migrator.js";
import { runSeedersUp } from "../src/database/seeder.js";
import {
  AdminAuditLog,
  EmailVerificationToken,
  Role,
  User,
  UserPassword,
  UserRole,
  sequelize,
} from "../src/database/models/index.js";
import { fetchUserRoles } from "../src/services/user-roles.service.js";
import {
  hashPassword,
  verifyPassword,
} from "../src/services/password.service.js";
import { createInitialAdmin } from "../src/services/admin-bootstrap.service.js";

beforeAll(async () => {
  await sequelize.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await runMigrationsUp();
  await runSeedersUp();
}, 600_000);

const adminEmail = `initial-admin-${randomUUID()}@example.com`;
const adminPassword = "InitialAdmin123!";

async function createOrdinaryUserToken(): Promise<string> {
  const email = `ordinary-${randomUUID()}@example.com`;
  const password = "OrdinaryUser123!";
  const farmerRole = await Role.findOne({ where: { name: "farmer" } });
  expect(farmerRole).not.toBeNull();

  const user = await User.create({
    display_name: "Ordinary User",
    email,
    status: "active",
  });
  await UserPassword.create({
    user_id: user.id,
    hash: await hashPassword(password),
  });
  await UserRole.create({
    user_id: user.id,
    role_id: farmerRole!.id,
  });
  await EmailVerificationToken.create({
    user_id: user.id,
    email,
    token_hash: randomUUID(),
    expires_at: new Date(Date.now() + 60_000),
    used: true,
  });

  const login = await request(app).post("/api/auth/login").send({
    identifier: email,
    password,
  });
  expect(login.status).toBe(200);
  return login.body.data.access_token as string;
}

describe("initial admin bootstrap", () => {
  it("creates one admin with a hashed password, role and audit record", async () => {
    const created = await createInitialAdmin({
      email: adminEmail,
      password: adminPassword,
      name: "Initial Admin",
    });

    const user = await User.findByPk(created.id);
    expect(user).not.toBeNull();
    expect(user!.status).toBe("active");
    expect(user!.email).toBe(adminEmail);

    const passwordRecord = await UserPassword.findOne({
      where: { user_id: created.id },
    });
    expect(passwordRecord).not.toBeNull();
    expect(passwordRecord!.hash).not.toBe(adminPassword);
    expect(await verifyPassword(passwordRecord!.hash, adminPassword)).toBe(true);

    expect(await fetchUserRoles(created.id)).toContain("admin");

    const audit = await AdminAuditLog.findOne({
      where: {
        action: "admin.bootstrap_created",
        entity_type: "admin_user",
        entity_id: created.id,
      },
    });
    expect(audit).not.toBeNull();
    expect(audit!.result).toBe("success");

    await expect(
      createInitialAdmin({
        email: `second-admin-${randomUUID()}@example.com`,
        password: adminPassword,
      }),
    ).rejects.toMatchObject({ code: "ADMIN_EXISTS" });
  });

  it("allows admin login and admin-only API access but denies ordinary users", async () => {
    const login = await request(app).post("/api/auth/login").send({
      identifier: adminEmail,
      password: adminPassword,
    });
    expect(login.status).toBe(200);
    expect(login.body.data.user.roles).toContain("admin");

    const adminToken = login.body.data.access_token as string;
    const adminRoute = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRoute.status).toBe(200);

    const ordinaryToken = await createOrdinaryUserToken();
    const forbidden = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${ordinaryToken}`);
    expect(forbidden.status).toBe(403);
  });

  it("does not allow public registration to create an admin", async () => {
    const email = `escalation-${randomUUID()}@example.com`;
    const password = "EscalationUser123!";

    const response = await request(app).post("/api/auth/register").send({
      email,
      password,
      password_confirm: password,
      role: "admin",
    });

    expect(response.status).toBe(422);
    expect(await User.findOne({ where: { email } })).toBeNull();
  });
});
