/**
 * Cooperative Upgrade Phase 3 — Cooperative Managed Farmer Service
 *
 * Handles creation, retrieval, update and status management of
 * cooperative-managed farmer profiles. These are NOT independent login accounts;
 * they are profiles managed by an approved cooperative on behalf of farmers who
 * cannot operate the platform themselves.
 */
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../database/sequelize.js";
import {
  CooperativeManagedFarmer,
  CooperativeFarmerConsent,
  CooperativeFarmerAuditLog,
  CooperativeProfile,
  User,
} from "../../database/models/index.js";
import type {
  CooperativeManagedFarmerStatus,
} from "../../database/models/cooperative-managed-farmer.model.js";
import type {
  RegisterCooperativeFarmerInput,
  UpdateCooperativeFarmerInput,
  RecordConsentInput,
  ListCooperativeFarmersQuery,
} from "./cooperative-farmers.validation.js";

// ─── Farmer ID generation ─────────────────────────────────────────────────────

/**
 * Generate a unique farmer ID in the format AGC-FRM-XXXXXX.
 * Uses a pessimistic loop with up to 50 attempts to avoid collisions under
 * concurrency. Never relies on row count which could produce duplicates.
 */
export async function generateFarmerId(t?: Transaction): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const n = Math.floor(100000 + Math.random() * 900000);
    const farmerId = `AGC-FRM-${n}`;
    const existing = await CooperativeManagedFarmer.findOne({
      where: { farmer_id: farmerId },
      attributes: ["id"],
      transaction: t,
      lock: t ? true : undefined,
    });
    if (!existing) return farmerId;
  }
  // Extremely unlikely fallback: timestamp-based suffix
  return `AGC-FRM-${Date.now().toString().slice(-6)}`;
}

// ─── Data builders ────────────────────────────────────────────────────────────

export interface CooperativeFarmerData {
  id: string;
  cooperative_id: string;
  farmer_id: string;
  full_name: string;
  photo_url: string | null;
  gender: string | null;
  date_of_birth: string | null;
  approx_age: number | null;
  phone_number: string | null;
  email: string | null;
  preferred_language: string;
  country: string | null;
  state_or_region: string | null;
  local_government_area: string | null;
  village: string | null;
  ward: string | null;
  address: string | null;
  farm_name: string | null;
  farm_location: string | null;
  farm_size: number | null;
  farm_size_unit: string | null;
  primary_produce: string[];
  farming_experience_years: number | null;
  farming_description: string | null;
  main_activities: string[];
  status: CooperativeManagedFarmerStatus;
  registered_by_user_id: string | null;
  internal_notes: string | null;
  account_link_user_id: string | null;
  account_linked_at: Date | null;
  latest_consent: CooperativeFarmerConsentData | null;
  cooperative_name?: string | null;
  registered_by_name?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CooperativeFarmerConsentData {
  id: string;
  cooperative_farmer_id: string;
  cooperative_id: string;
  recorded_by_user_id: string | null;
  consent_given: boolean;
  consent_method: string;
  consent_date: string;
  language_used: string;
  consent_terms_version: string | null;
  witness_name: string | null;
  witness_contact: string | null;
  evidence_notes: string | null;
  consent_withdrawn: boolean;
  withdrawn_at: Date | null;
  withdrawal_reason: string | null;
  created_at: Date;
}

export interface CooperativeFarmerAuditData {
  id: string;
  cooperative_farmer_id: string;
  cooperative_id: string;
  actor_user_id: string | null;
  action: string;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  description: string | null;
  created_at: Date;
}

export interface CooperativeFarmerStats {
  total: number;
  active: number;
  pending_consent: number;
  inactive: number;
  suspended: number;
  withdrawn: number;
  with_produce_records: number;
}

export function buildFarmerData(
  f: CooperativeManagedFarmer & {
    consents?: CooperativeFarmerConsent[];
    cooperative?: CooperativeProfile;
    registered_by?: User;
  },
): CooperativeFarmerData {
  const consents = f.consents ?? [];
  const latestConsent =
    consents.length > 0
      ? [...consents].sort(
          (a, b) =>
            new Date(b.created_at!).getTime() - new Date(a.created_at!).getTime(),
        )[0]
      : null;

  return {
    id: f.id,
    cooperative_id: f.cooperative_id,
    farmer_id: f.farmer_id,
    full_name: f.full_name,
    photo_url: f.photo_url ?? null,
    gender: f.gender ?? null,
    date_of_birth: f.date_of_birth ?? null,
    approx_age: f.approx_age ?? null,
    phone_number: f.phone_number ?? null,
    email: f.email ?? null,
    preferred_language: f.preferred_language ?? "en",
    country: f.country ?? null,
    state_or_region: f.state_or_region ?? null,
    local_government_area: f.local_government_area ?? null,
    village: f.village ?? null,
    ward: f.ward ?? null,
    address: f.address ?? null,
    farm_name: f.farm_name ?? null,
    farm_location: f.farm_location ?? null,
    farm_size: f.farm_size != null ? Number(f.farm_size) : null,
    farm_size_unit: f.farm_size_unit ?? null,
    primary_produce: f.primary_produce ?? [],
    farming_experience_years: f.farming_experience_years ?? null,
    farming_description: f.farming_description ?? null,
    main_activities: f.main_activities ?? [],
    status: (f.status ?? "pending_consent") as CooperativeManagedFarmerStatus,
    registered_by_user_id: f.registered_by_user_id ?? null,
    internal_notes: f.internal_notes ?? null,
    account_link_user_id: f.account_link_user_id ?? null,
    account_linked_at: f.account_linked_at ?? null,
    latest_consent: latestConsent ? buildConsentData(latestConsent) : null,
    cooperative_name:
      (f as { cooperative?: CooperativeProfile }).cooperative?.cooperative_name ?? null,
    registered_by_name:
      (f as { registered_by?: User }).registered_by?.display_name ?? null,
    created_at: f.created_at!,
    updated_at: f.updated_at!,
  };
}

export function buildConsentData(c: CooperativeFarmerConsent): CooperativeFarmerConsentData {
  return {
    id: c.id,
    cooperative_farmer_id: c.cooperative_farmer_id,
    cooperative_id: c.cooperative_id,
    recorded_by_user_id: c.recorded_by_user_id ?? null,
    consent_given: c.consent_given,
    consent_method: c.consent_method,
    consent_date: c.consent_date,
    language_used: c.language_used ?? "en",
    consent_terms_version: c.consent_terms_version ?? null,
    witness_name: c.witness_name ?? null,
    witness_contact: c.witness_contact ?? null,
    evidence_notes: c.evidence_notes ?? null,
    consent_withdrawn: c.consent_withdrawn ?? false,
    withdrawn_at: c.withdrawn_at ?? null,
    withdrawal_reason: c.withdrawal_reason ?? null,
    created_at: c.created_at!,
  };
}

// ─── Authorization helpers ────────────────────────────────────────────────────

export async function requireApprovedCooperative(userId: string): Promise<CooperativeProfile> {
  const coop = await CooperativeProfile.findOne({
    where: { registered_by_user_id: userId },
  });
  if (!coop) {
    throw Object.assign(new Error("You have not registered a cooperative."), {
      code: "NOT_FOUND",
    });
  }
  if (coop.verification_status !== "approved") {
    throw Object.assign(
      new Error(
        "Your cooperative must be approved before you can register or manage farmers.",
      ),
      { code: "COOP_NOT_APPROVED" },
    );
  }
  return coop;
}

async function loadFarmerWithAssociations(
  farmerId: string,
  cooperativeId: string,
): Promise<CooperativeManagedFarmer & {
  consents?: CooperativeFarmerConsent[];
  cooperative?: CooperativeProfile;
  registered_by?: User;
}> {
  const farmer = await CooperativeManagedFarmer.findOne({
    where: { id: farmerId, cooperative_id: cooperativeId },
    include: [
      { model: CooperativeFarmerConsent, as: "consents" },
      {
        model: CooperativeProfile,
        as: "cooperative",
        attributes: ["id", "cooperative_name"],
      },
      { model: User, as: "registered_by", attributes: ["id", "display_name"] },
    ],
  });
  if (!farmer) {
    throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
  }
  return farmer as CooperativeManagedFarmer & {
    consents?: CooperativeFarmerConsent[];
    cooperative?: CooperativeProfile;
    registered_by?: User;
  };
}

// ─── Audit logging ────────────────────────────────────────────────────────────

export async function writeAuditLog(
  cooperativeFarmerId: string,
  cooperativeId: string,
  actorUserId: string | null,
  action: string,
  previousValues: Record<string, unknown> | null,
  newValues: Record<string, unknown> | null,
  description?: string,
  t?: Transaction,
): Promise<void> {
  await CooperativeFarmerAuditLog.create(
    {
      cooperative_farmer_id: cooperativeFarmerId,
      cooperative_id: cooperativeId,
      actor_user_id: actorUserId,
      action,
      previous_values: previousValues,
      new_values: newValues,
      description: description ?? null,
    },
    { transaction: t },
  );
}

// ─── Registration ─────────────────────────────────────────────────────────────

export async function registerCooperativeFarmer(
  registrarUserId: string,
  data: RegisterCooperativeFarmerInput,
): Promise<CooperativeFarmerData> {
  const coop = await requireApprovedCooperative(registrarUserId);

  return sequelize.transaction(async (t) => {
    const farmerId = await generateFarmerId(t);

    const farmer = await CooperativeManagedFarmer.create(
      {
        cooperative_id: coop.id,
        farmer_id: farmerId,
        full_name: data.full_name,
        gender: data.gender ?? null,
        date_of_birth: data.date_of_birth ?? null,
        approx_age: data.approx_age ?? null,
        phone_number: data.phone_number ?? null,
        email: data.email ?? null,
        preferred_language: data.preferred_language ?? "en",
        country: data.country ?? null,
        state_or_region: data.state_or_region ?? null,
        local_government_area: data.local_government_area ?? null,
        village: data.village ?? null,
        ward: data.ward ?? null,
        address: data.address ?? null,
        farm_name: data.farm_name ?? null,
        farm_location: data.farm_location ?? null,
        farm_size: data.farm_size ?? null,
        farm_size_unit: data.farm_size_unit ?? null,
        primary_produce: data.primary_produce ?? null,
        farming_experience_years: data.farming_experience_years ?? null,
        farming_description: data.farming_description ?? null,
        main_activities: data.main_activities ?? null,
        status: "pending_consent",
        registered_by_user_id: registrarUserId,
        internal_notes: data.internal_notes ?? null,
      },
      { transaction: t },
    );

    // Record consent if provided at registration time
    if (data.consent) {
      await CooperativeFarmerConsent.create(
        {
          cooperative_farmer_id: farmer.id,
          cooperative_id: coop.id,
          recorded_by_user_id: registrarUserId,
          consent_given: true,
          consent_method: data.consent.consent_method,
          consent_date: data.consent.consent_date,
          language_used:
            data.consent.language_used ?? data.preferred_language ?? "en",
          consent_terms_version: data.consent.consent_terms_version ?? null,
          witness_name: data.consent.witness_name ?? null,
          witness_contact: data.consent.witness_contact ?? null,
          evidence_notes: data.consent.evidence_notes ?? null,
          consent_withdrawn: false,
        },
        { transaction: t },
      );

      // Activate farmer now that consent has been recorded
      await farmer.update({ status: "active" }, { transaction: t });
    }

    await writeAuditLog(
      farmer.id,
      coop.id,
      registrarUserId,
      "created",
      null,
      { farmer_id: farmerId, full_name: data.full_name, status: farmer.status },
      "Farmer registered by cooperative staff.",
      t,
    );

    return buildFarmerData(await loadFarmerWithAssociations(farmer.id, coop.id));
  });
}

// ─── Listing and search ───────────────────────────────────────────────────────

export async function listCooperativeFarmers(
  registrarUserId: string,
  query: ListCooperativeFarmersQuery,
): Promise<{ farmers: CooperativeFarmerData[]; total: number; stats: CooperativeFarmerStats }> {
  const coop = await requireApprovedCooperative(registrarUserId);

  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const offset = (page - 1) * limit;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { cooperative_id: coop.id };
  if (query.status) where.status = query.status;
  if (query.search) {
    where[Op.or] = [
      { full_name: { [Op.iLike]: `%${query.search}%` } },
      { farmer_id: { [Op.iLike]: `%${query.search}%` } },
      { village: { [Op.iLike]: `%${query.search}%` } },
      { local_government_area: { [Op.iLike]: `%${query.search}%` } },
      { phone_number: { [Op.iLike]: `%${query.search}%` } },
    ];
  }
  if (query.state_or_region) where.state_or_region = query.state_or_region;
  if (query.local_government_area) where.local_government_area = query.local_government_area;

  const { count, rows } = await CooperativeManagedFarmer.findAndCountAll({
    where,
    include: [
      { model: CooperativeFarmerConsent, as: "consents" },
      { model: User, as: "registered_by", attributes: ["id", "display_name"] },
    ],
    order: [["created_at", "DESC"]],
    limit,
    offset,
  });

  const stats = await getCooperativeFarmerStats(coop.id);

  return {
    farmers: rows.map((f) =>
      buildFarmerData(
        f as CooperativeManagedFarmer & {
          consents?: CooperativeFarmerConsent[];
          registered_by?: User;
        },
      ),
    ),
    total: count,
    stats,
  };
}

export async function getCooperativeFarmerStats(
  cooperativeId: string,
): Promise<CooperativeFarmerStats> {
  const statuses: CooperativeManagedFarmerStatus[] = [
    "pending_consent",
    "active",
    "inactive",
    "suspended",
    "withdrawn",
  ];
  const counts = await Promise.all(
    statuses.map(async (s) => {
      const n = await CooperativeManagedFarmer.count({
        where: { cooperative_id: cooperativeId, status: s },
      });
      return [s, n] as [CooperativeManagedFarmerStatus, number];
    }),
  );
  const total = await CooperativeManagedFarmer.count({
    where: { cooperative_id: cooperativeId },
  });
  const byStatus = Object.fromEntries(counts) as Record<
    CooperativeManagedFarmerStatus,
    number
  >;
  return {
    total,
    active: byStatus.active ?? 0,
    pending_consent: byStatus.pending_consent ?? 0,
    inactive: byStatus.inactive ?? 0,
    suspended: byStatus.suspended ?? 0,
    withdrawn: byStatus.withdrawn ?? 0,
    with_produce_records: 0, // placeholder until Phase 4 produce intake
  };
}

// ─── Single farmer retrieval ──────────────────────────────────────────────────

export async function getCooperativeFarmer(
  registrarUserId: string,
  farmerId: string,
): Promise<CooperativeFarmerData> {
  const coop = await requireApprovedCooperative(registrarUserId);
  return buildFarmerData(await loadFarmerWithAssociations(farmerId, coop.id));
}

// ─── Profile update ───────────────────────────────────────────────────────────

const AUDITED_FIELDS = [
  "full_name",
  "phone_number",
  "email",
  "date_of_birth",
  "gender",
] as const;

export async function updateCooperativeFarmer(
  registrarUserId: string,
  farmerId: string,
  data: UpdateCooperativeFarmerInput,
): Promise<CooperativeFarmerData> {
  const coop = await requireApprovedCooperative(registrarUserId);

  return sequelize.transaction(async (t) => {
    const farmer = await CooperativeManagedFarmer.findOne({
      where: { id: farmerId, cooperative_id: coop.id },
      transaction: t,
      lock: true,
    });
    if (!farmer) {
      throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
    }

    const previousValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};
    for (const field of AUDITED_FIELDS) {
      if (field in data) {
        const prev = (farmer as unknown as Record<string, unknown>)[field];
        const next = (data as Record<string, unknown>)[field];
        if (prev !== next) {
          previousValues[field] = prev;
          newValues[field] = next;
        }
      }
    }

    await farmer.update(data as Partial<CooperativeManagedFarmer>, {
      transaction: t,
    });

    await writeAuditLog(
      farmer.id,
      coop.id,
      registrarUserId,
      "updated",
      Object.keys(previousValues).length > 0 ? previousValues : null,
      Object.keys(newValues).length > 0 ? newValues : null,
      "Farmer profile updated.",
      t,
    );

    return buildFarmerData(await loadFarmerWithAssociations(farmerId, coop.id));
  });
}

// ─── Membership status transitions ────────────────────────────────────────────

const VALID_STATUS_TRANSITIONS: Record<
  CooperativeManagedFarmerStatus,
  CooperativeManagedFarmerStatus[]
> = {
  pending_consent: ["active", "withdrawn"],
  active: ["inactive", "suspended", "withdrawn"],
  inactive: ["active", "suspended", "withdrawn"],
  suspended: ["active", "inactive", "withdrawn"],
  withdrawn: [],
};

export async function updateFarmerMembershipStatus(
  registrarUserId: string,
  farmerId: string,
  newStatus: CooperativeManagedFarmerStatus,
  reason?: string,
): Promise<CooperativeFarmerData> {
  const coop = await requireApprovedCooperative(registrarUserId);

  return sequelize.transaction(async (t) => {
    const farmer = await CooperativeManagedFarmer.findOne({
      where: { id: farmerId, cooperative_id: coop.id },
      transaction: t,
      lock: true,
    });
    if (!farmer) {
      throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
    }

    const currentStatus = (
      farmer.status ?? "pending_consent"
    ) as CooperativeManagedFarmerStatus;
    const allowed = VALID_STATUS_TRANSITIONS[currentStatus];
    if (!allowed.includes(newStatus)) {
      throw Object.assign(
        new Error(
          `Cannot transition farmer status from '${currentStatus}' to '${newStatus}'.`,
        ),
        { code: "INVALID_STATUS_TRANSITION" },
      );
    }

    if (newStatus === "active") {
      const activeConsent = await CooperativeFarmerConsent.findOne({
        where: {
          cooperative_farmer_id: farmer.id,
          consent_given: true,
          consent_withdrawn: false,
        },
        transaction: t,
      });
      if (!activeConsent) {
        throw Object.assign(
          new Error(
            "Cannot activate farmer without a recorded active consent. Please record consent first.",
          ),
          { code: "CONSENT_REQUIRED" },
        );
      }
    }

    const previousStatus = currentStatus;
    await farmer.update({ status: newStatus }, { transaction: t });

    await writeAuditLog(
      farmer.id,
      coop.id,
      registrarUserId,
      "status_changed",
      { status: previousStatus },
      { status: newStatus },
      reason
        ? `Status changed from ${previousStatus} to ${newStatus}. Reason: ${reason}`
        : `Status changed from ${previousStatus} to ${newStatus}.`,
      t,
    );

    return buildFarmerData(await loadFarmerWithAssociations(farmerId, coop.id));
  });
}

// ─── Consent management ───────────────────────────────────────────────────────

export async function recordConsent(
  registrarUserId: string,
  farmerId: string,
  data: RecordConsentInput,
): Promise<CooperativeFarmerConsentData> {
  const coop = await requireApprovedCooperative(registrarUserId);

  return sequelize.transaction(async (t) => {
    const farmer = await CooperativeManagedFarmer.findOne({
      where: { id: farmerId, cooperative_id: coop.id },
      transaction: t,
      lock: true,
    });
    if (!farmer) {
      throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
    }
    if (farmer.status === "withdrawn") {
      throw Object.assign(
        new Error("Cannot record consent for a withdrawn farmer."),
        { code: "INVALID_STATUS" },
      );
    }

    const consent = await CooperativeFarmerConsent.create(
      {
        cooperative_farmer_id: farmer.id,
        cooperative_id: coop.id,
        recorded_by_user_id: registrarUserId,
        consent_given: true,
        consent_method: data.consent_method,
        consent_date: data.consent_date,
        language_used: data.language_used ?? farmer.preferred_language ?? "en",
        consent_terms_version: data.consent_terms_version ?? null,
        witness_name: data.witness_name ?? null,
        witness_contact: data.witness_contact ?? null,
        evidence_notes: data.evidence_notes ?? null,
        consent_withdrawn: false,
      },
      { transaction: t },
    );

    if (farmer.status === "pending_consent") {
      await farmer.update({ status: "active" }, { transaction: t });
    }

    await writeAuditLog(
      farmer.id,
      coop.id,
      registrarUserId,
      "consent_recorded",
      null,
      {
        consent_id: consent.id,
        consent_method: data.consent_method,
        consent_date: data.consent_date,
      },
      "Consent recorded by cooperative staff.",
      t,
    );

    return buildConsentData(consent);
  });
}

export async function withdrawConsent(
  registrarUserId: string,
  farmerId: string,
  consentId: string,
  reason: string,
): Promise<CooperativeFarmerConsentData> {
  const coop = await requireApprovedCooperative(registrarUserId);

  return sequelize.transaction(async (t) => {
    const farmer = await CooperativeManagedFarmer.findOne({
      where: { id: farmerId, cooperative_id: coop.id },
      transaction: t,
    });
    if (!farmer) {
      throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
    }

    const consent = await CooperativeFarmerConsent.findOne({
      where: {
        id: consentId,
        cooperative_farmer_id: farmer.id,
        consent_withdrawn: false,
      },
      transaction: t,
      lock: true,
    });
    if (!consent) {
      throw Object.assign(new Error("Active consent record not found."), {
        code: "NOT_FOUND",
      });
    }

    await consent.update(
      {
        consent_withdrawn: true,
        withdrawn_at: new Date(),
        withdrawn_by_user_id: registrarUserId,
        withdrawal_reason: reason,
      },
      { transaction: t },
    );

    await writeAuditLog(
      farmer.id,
      coop.id,
      registrarUserId,
      "consent_withdrawn",
      { consent_given: true },
      { consent_withdrawn: true },
      `Consent withdrawn. Reason: ${reason}`,
      t,
    );

    return buildConsentData(consent);
  });
}

export async function listFarmerConsents(
  registrarUserId: string,
  farmerId: string,
): Promise<CooperativeFarmerConsentData[]> {
  const coop = await requireApprovedCooperative(registrarUserId);
  const farmer = await CooperativeManagedFarmer.findOne({
    where: { id: farmerId, cooperative_id: coop.id },
    attributes: ["id"],
  });
  if (!farmer) {
    throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
  }
  const consents = await CooperativeFarmerConsent.findAll({
    where: { cooperative_farmer_id: farmer.id },
    order: [["created_at", "DESC"]],
  });
  return consents.map(buildConsentData);
}

// ─── Audit log retrieval ──────────────────────────────────────────────────────

export async function listFarmerAuditLogs(
  registrarUserId: string,
  farmerId: string,
): Promise<CooperativeFarmerAuditData[]> {
  const coop = await requireApprovedCooperative(registrarUserId);
  const farmer = await CooperativeManagedFarmer.findOne({
    where: { id: farmerId, cooperative_id: coop.id },
    attributes: ["id"],
  });
  if (!farmer) {
    throw Object.assign(new Error("Farmer not found."), { code: "NOT_FOUND" });
  }
  const logs = await CooperativeFarmerAuditLog.findAll({
    where: { cooperative_farmer_id: farmer.id },
    order: [["created_at", "DESC"]],
    limit: 100,
  });
  return logs.map((l) => ({
    id: l.id,
    cooperative_farmer_id: l.cooperative_farmer_id,
    cooperative_id: l.cooperative_id,
    actor_user_id: l.actor_user_id ?? null,
    action: l.action,
    previous_values: l.previous_values ?? null,
    new_values: l.new_values ?? null,
    description: l.description ?? null,
    created_at: l.created_at!,
  }));
}
