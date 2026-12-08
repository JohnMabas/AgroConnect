"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeFarmerApi,
  type CooperativeFarmerData,
  type CooperativeFarmerConsentData,
} from "@/lib/api";

// ─── Status helpers ───────────────────────────────────────────────────────────

type FarmerStatus = CooperativeFarmerData["status"];

const STATUS_LABEL: Record<FarmerStatus, string> = {
  pending_consent: "Pending Consent",
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
  withdrawn: "Withdrawn",
};

const STATUS_STYLE: Record<FarmerStatus, string> = {
  pending_consent: "bg-amber-100 text-amber-700",
  active: "bg-green-100 text-green-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
  withdrawn: "bg-gray-100 text-gray-400",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FarmerProfilePage() {
  const params = useParams<{ farmerId: string }>();
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const farmerId = params.farmerId;

  const { token, loading: authLoading } = useDashboardAuth();

  const [farmer, setFarmer] = useState<CooperativeFarmerData | null>(null);
  const [consents, setConsents] = useState<CooperativeFarmerConsentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Editing and status sections
  const [activeTab, setActiveTab] = useState<"profile" | "consent" | "audit">(
    "profile",
  );
  const [editing, setEditing] = useState(false);

  // Status change
  const [newStatus, setNewStatus] = useState<string>("");
  const [statusReason, setStatusReason] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState("");

  // Consent recording
  const [consentLoading, setConsentLoading] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [showConsentForm, setShowConsentForm] = useState(false);
  const [consentMethod, setConsentMethod] = useState("verbal");
  const [consentDate, setConsentDate] = useState(
    new Date().toISOString().split("T")[0]!,
  );
  const [consentLanguage, setConsentLanguage] = useState("en");
  const [consentNotes, setConsentNotes] = useState("");

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<unknown[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Edit form
  const [editForm, setEditForm] = useState<Partial<CooperativeFarmerData>>({});
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    if (!token || !farmerId) return;
    void (async () => {
      try {
        const res = await cooperativeFarmerApi.get(token, farmerId);
        setFarmer(res.data.farmer);
        setEditForm(res.data.farmer);

        const cRes = await cooperativeFarmerApi.listConsents(token, farmerId);
        setConsents(cRes.data.consents);
      } catch (err) {
        setError((err as { message?: string }).message ?? "Failed to load farmer.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token, farmerId]);

  async function loadAuditLogs() {
    if (!token || !farmerId) return;
    setAuditLoading(true);
    try {
      const res = await cooperativeFarmerApi.auditLogs(token, farmerId);
      setAuditLogs(res.data.audit_logs);
    } catch {
      // silent
    } finally {
      setAuditLoading(false);
    }
  }

  async function handleStatusChange() {
    if (!token || !farmerId || !newStatus) return;
    setStatusLoading(true);
    setStatusError("");
    try {
      const res = await cooperativeFarmerApi.updateStatus(
        token,
        farmerId,
        newStatus,
        statusReason || undefined,
      );
      setFarmer(res.data.farmer);
      setNewStatus("");
      setStatusReason("");
    } catch (err) {
      setStatusError(
        (err as { message?: string }).message ?? "Status update failed.",
      );
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleRecordConsent() {
    if (!token || !farmerId) return;
    setConsentLoading(true);
    setConsentError("");
    try {
      const res = await cooperativeFarmerApi.recordConsent(token, farmerId, {
        consent_method: consentMethod,
        consent_date: consentDate,
        language_used: consentLanguage,
        evidence_notes: consentNotes || undefined,
      });
      setConsents((prev) => [res.data.consent, ...prev]);
      // Reload farmer to get updated status and latest_consent
      const fRes = await cooperativeFarmerApi.get(token, farmerId);
      setFarmer(fRes.data.farmer);
      setShowConsentForm(false);
      setConsentNotes("");
    } catch (err) {
      setConsentError(
        (err as { message?: string }).message ?? "Failed to record consent.",
      );
    } finally {
      setConsentLoading(false);
    }
  }

  async function handleSaveEdit() {
    if (!token || !farmerId || !farmer) return;
    setEditLoading(true);
    setEditError("");
    try {
      const payload = {
        full_name: editForm.full_name,
        gender: editForm.gender,
        phone_number: editForm.phone_number,
        email: editForm.email,
        preferred_language: editForm.preferred_language,
        country: editForm.country,
        state_or_region: editForm.state_or_region,
        local_government_area: editForm.local_government_area,
        village: editForm.village,
        address: editForm.address,
        farm_name: editForm.farm_name,
        farm_location: editForm.farm_location,
        farm_size: editForm.farm_size,
        farm_size_unit: editForm.farm_size_unit,
        primary_produce: editForm.primary_produce,
        farming_description: editForm.farming_description,
        internal_notes: editForm.internal_notes,
      };
      const res = await cooperativeFarmerApi.update(token, farmerId, payload);
      setFarmer(res.data.farmer);
      setEditing(false);
    } catch (err) {
      setEditError(
        (err as { message?: string }).message ?? "Update failed.",
      );
    } finally {
      setEditLoading(false);
    }
  }

  if (authLoading || loading)
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 rounded-xl bg-deep-navy/10" />
        <div className="h-64 rounded-2xl bg-white shadow-sm" />
      </div>
    );

  if (error || !farmer)
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-red-700">{error || "Farmer not found."}</p>
        <Link
          href="/cooperatives/farmers"
          className="mt-4 block text-sm font-semibold text-agro-green hover:underline"
        >
          Back to Farmer Members
        </Link>
      </div>
    );

  const hasActiveConsent = consents.some(
    (c) => c.consent_given && !c.consent_withdrawn,
  );

  return (
    <div className="space-y-6">
      {/* Success banner */}
      {justRegistered && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          Farmer registered successfully. Their unique ID is{" "}
          <strong>{farmer.farmer_id}</strong>.
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/cooperatives/farmers"
              className="text-xs text-agro-green hover:underline"
            >
              ← Farmer Members
            </Link>
          </div>
          <h1 className="mt-1 font-heading text-2xl font-extrabold text-deep-navy">
            {farmer.full_name}
          </h1>
          <p className="mt-0.5 font-mono text-sm text-deep-navy/50">
            {farmer.farmer_id}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[farmer.status]}`}
          >
            {STATUS_LABEL[farmer.status]}
          </span>
          <button
            type="button"
            onClick={() => {
              setEditing(!editing);
              setEditError("");
            }}
            className="rounded-full border border-deep-navy/20 px-3 py-1 text-xs font-semibold text-deep-navy hover:bg-deep-navy/5"
          >
            {editing ? "Cancel edit" : "Edit profile"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-deep-navy/10">
        {(["profile", "consent", "audit"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              if (tab === "audit" && auditLogs.length === 0) void loadAuditLogs();
            }}
            className={`px-4 py-2.5 text-sm font-semibold capitalize transition-colors ${
              activeTab === tab
                ? "border-b-2 border-agro-green text-agro-green"
                : "text-deep-navy/50 hover:text-deep-navy"
            }`}
          >
            {tab === "consent" ? "Consent" : tab === "audit" ? "Change history" : "Profile"}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {activeTab === "profile" && (
        <div className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-6">
          {editing ? (
            <EditProfileForm
              form={editForm}
              onChange={(k, v) =>
                setEditForm((prev) => ({ ...prev, [k]: v }))
              }
              onSave={handleSaveEdit}
              onCancel={() => setEditing(false)}
              loading={editLoading}
              error={editError}
            />
          ) : (
            <ProfileDetails farmer={farmer} />
          )}

          {/* Membership status change */}
          {!editing && (
            <div className="border-t border-deep-navy/10 pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
                Change membership status
              </p>
              <div className="flex flex-wrap gap-3">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy"
                >
                  <option value="">Select new status…</option>
                  {farmer.status !== "active" && (
                    <option value="active">Active</option>
                  )}
                  {farmer.status !== "inactive" && (
                    <option value="inactive">Inactive</option>
                  )}
                  {farmer.status !== "suspended" && (
                    <option value="suspended">Suspended</option>
                  )}
                  {farmer.status !== "withdrawn" && (
                    <option value="withdrawn">Withdrawn</option>
                  )}
                </select>
                {newStatus && (
                  <input
                    type="text"
                    placeholder="Reason (optional)"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    className="flex-1 min-w-48 rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40"
                  />
                )}
                {newStatus && (
                  <button
                    type="button"
                    disabled={statusLoading}
                    onClick={handleStatusChange}
                    className="rounded-full bg-deep-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {statusLoading ? "Saving…" : "Apply"}
                  </button>
                )}
              </div>
              {statusError && (
                <p className="mt-2 text-xs text-red-600">{statusError}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Consent tab */}
      {activeTab === "consent" && (
        <div className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
              Consent history
            </p>
            {farmer.status !== "withdrawn" && (
              <button
                type="button"
                onClick={() => setShowConsentForm(!showConsentForm)}
                className="rounded-full bg-agro-green px-3 py-1.5 text-xs font-semibold text-white hover:bg-deep-navy"
              >
                Record consent
              </button>
            )}
          </div>

          {showConsentForm && (
            <div className="rounded-xl border border-deep-navy/10 bg-deep-navy/[0.02] p-4 space-y-3">
              <p className="text-xs font-semibold text-deep-navy/70 uppercase tracking-wider">
                Record new consent
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1 text-xs font-medium text-deep-navy">
                    Method
                  </label>
                  <select
                    value={consentMethod}
                    onChange={(e) => setConsentMethod(e.target.value)}
                    className="w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm"
                  >
                    <option value="verbal">Verbal</option>
                    <option value="signature">Signature</option>
                    <option value="thumbprint">Thumbprint</option>
                    <option value="witnessed">Witnessed</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1 text-xs font-medium text-deep-navy">
                    Date
                  </label>
                  <input
                    type="date"
                    value={consentDate}
                    onChange={(e) => setConsentDate(e.target.value)}
                    max={new Date().toISOString().split("T")[0]}
                    className="w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-deep-navy">
                  Language
                </label>
                <select
                  value={consentLanguage}
                  onChange={(e) => setConsentLanguage(e.target.value)}
                  className="w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="ha">Hausa</option>
                  <option value="yo">Yoruba</option>
                  <option value="ig">Igbo</option>
                  <option value="pcm">Pidgin</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 text-xs font-medium text-deep-navy">
                  Evidence notes
                </label>
                <textarea
                  rows={2}
                  value={consentNotes}
                  onChange={(e) => setConsentNotes(e.target.value)}
                  className="w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm placeholder-deep-navy/40"
                  placeholder="e.g. Form reference, witness present…"
                />
              </div>
              {consentError && (
                <p className="text-xs text-red-600">{consentError}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={consentLoading}
                  onClick={handleRecordConsent}
                  className="rounded-full bg-agro-green px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {consentLoading ? "Saving…" : "Save consent"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowConsentForm(false)}
                  className="rounded-full border border-deep-navy/20 px-4 py-2 text-xs font-semibold text-deep-navy"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {!hasActiveConsent && !showConsentForm && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              No active consent recorded for this farmer.
            </div>
          )}

          {consents.length === 0 ? (
            <p className="text-sm text-deep-navy/50">No consent records yet.</p>
          ) : (
            <div className="space-y-3">
              {consents.map((c) => (
                <ConsentCard key={c.id} consent={c} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Audit tab */}
      {activeTab === "audit" && (
        <div className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
          <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
            Change history
          </p>
          {auditLoading ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-deep-navy/5" />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-deep-navy/50">No changes recorded.</p>
          ) : (
            <ul className="space-y-2">
              {(auditLogs as Array<{
                id: string;
                action: string;
                description: string | null;
                actor_user_id: string | null;
                created_at: string;
              }>).map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-deep-navy/10 px-4 py-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold capitalize text-deep-navy">
                      {log.action.replace(/_/g, " ")}
                    </span>
                    <span className="shrink-0 text-xs text-deep-navy/50">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  {log.description && (
                    <p className="mt-0.5 text-deep-navy/60">{log.description}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Profile details ──────────────────────────────────────────────────────────

function ProfileDetails({ farmer }: { farmer: CooperativeFarmerData }) {
  const sections: Array<{ label: string; value: string }> = [
    { label: "Full name", value: farmer.full_name },
    { label: "Farmer ID", value: farmer.farmer_id },
    { label: "Gender", value: farmer.gender ?? "—" },
    { label: "Date of birth", value: farmer.date_of_birth ?? "—" },
    { label: "Phone", value: farmer.phone_number ?? "—" },
    { label: "Email", value: farmer.email ?? "—" },
    { label: "Language", value: farmer.preferred_language },
    {
      label: "Location",
      value:
        [
          farmer.village,
          farmer.local_government_area,
          farmer.state_or_region,
          farmer.country,
        ]
          .filter(Boolean)
          .join(", ") || "—",
    },
    { label: "Address", value: farmer.address ?? "—" },
    { label: "Farm name", value: farmer.farm_name ?? "—" },
    { label: "Farm location", value: farmer.farm_location ?? "—" },
    {
      label: "Farm size",
      value:
        farmer.farm_size != null
          ? `${farmer.farm_size} ${farmer.farm_size_unit ?? ""}`
          : "—",
    },
    {
      label: "Main produce",
      value: farmer.primary_produce.join(", ") || "—",
    },
    { label: "Activities", value: farmer.main_activities.join(", ") || "—" },
    {
      label: "Experience",
      value:
        farmer.farming_experience_years != null
          ? `${farmer.farming_experience_years} years`
          : "—",
    },
    {
      label: "Registered",
      value: new Date(farmer.created_at).toLocaleDateString(),
    },
    { label: "Registered by", value: farmer.registered_by_name ?? "—" },
  ];

  return (
    <dl className="divide-y divide-deep-navy/5 text-sm">
      {sections.map(({ label, value }) => (
        <div key={label} className="flex gap-3 py-2.5">
          <dt className="w-36 shrink-0 text-deep-navy/50">{label}</dt>
          <dd className="font-medium text-deep-navy">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─── Inline edit form ─────────────────────────────────────────────────────────

function EditProfileForm({
  form,
  onChange,
  onSave,
  onCancel,
  loading,
  error,
}: {
  form: Partial<CooperativeFarmerData>;
  onChange: (key: string, value: string | string[] | number | null) => void;
  onSave: () => void;
  onCancel: () => void;
  loading: boolean;
  error: string;
}) {
  const inputClass =
    "w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none";

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Editing profile
      </p>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            Full name <span className="text-red-500">*</span>
          </label>
          <input
            className={inputClass}
            value={form.full_name ?? ""}
            onChange={(e) => onChange("full_name", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            Phone number
          </label>
          <input
            className={inputClass}
            value={form.phone_number ?? ""}
            onChange={(e) => onChange("phone_number", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            Email
          </label>
          <input
            type="email"
            className={inputClass}
            value={form.email ?? ""}
            onChange={(e) => onChange("email", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            Village
          </label>
          <input
            className={inputClass}
            value={form.village ?? ""}
            onChange={(e) => onChange("village", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            LGA
          </label>
          <input
            className={inputClass}
            value={form.local_government_area ?? ""}
            onChange={(e) => onChange("local_government_area", e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-deep-navy">
            State
          </label>
          <input
            className={inputClass}
            value={form.state_or_region ?? ""}
            onChange={(e) => onChange("state_or_region", e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-deep-navy">
          Internal notes
        </label>
        <textarea
          rows={3}
          className={inputClass}
          value={form.internal_notes ?? ""}
          onChange={(e) => onChange("internal_notes", e.target.value)}
        />
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={onSave}
          className="rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-deep-navy/20 px-4 py-2 text-sm font-semibold text-deep-navy"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Consent card ─────────────────────────────────────────────────────────────

function ConsentCard({ consent }: { consent: CooperativeFarmerConsentData }) {
  const isActive = consent.consent_given && !consent.consent_withdrawn;
  return (
    <div
      className={`rounded-xl border p-4 ${isActive ? "border-green-200 bg-green-50" : "border-gray-200 bg-gray-50"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}
          >
            {consent.consent_withdrawn
              ? "Withdrawn"
              : consent.consent_given
                ? "Active"
                : "Not given"}
          </span>
          <p className="mt-1 text-sm font-medium text-deep-navy capitalize">
            {consent.consent_method}
          </p>
        </div>
        <p className="text-xs text-deep-navy/50">{consent.consent_date}</p>
      </div>
      {consent.evidence_notes && (
        <p className="mt-2 text-xs text-deep-navy/60">{consent.evidence_notes}</p>
      )}
      {consent.consent_withdrawn && consent.withdrawal_reason && (
        <p className="mt-2 text-xs text-red-600">
          Withdrawn: {consent.withdrawal_reason}
        </p>
      )}
    </div>
  );
}
