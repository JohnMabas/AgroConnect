"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, type ApiError } from "@/lib/api";
import {
  LocationSelector,
  EMPTY_LOCATION,
  type LocationValue,
} from "@/components/location-selector";
import { PhoneInput, type PhoneInputValue, EMPTY_PHONE } from "@/components/phone-input";

// ─── Types ────────────────────────────────────────────────────────────────────

type CoopStatus =
  | "pending"
  | "under_review"
  | "more_info_required"
  | "resubmitted"
  | "approved"
  | "rejected"
  | "suspended"
  | "deactivated";

interface CooperativeData {
  id: string;
  cooperative_name: string;
  trading_name: string | null;
  registration_number: string | null;
  cooperative_type: string | null;
  description: string | null;
  member_count: number | null;
  main_activities: string[] | null;
  main_produce: string[] | null;
  date_of_registration: string | null;
  country: string | null;
  state_or_region: string | null;
  local_government_area: string | null;
  community: string | null;
  address: string | null;
  postal_address: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  alt_contact_phone: string | null;
  website: string | null;
  representative_name: string | null;
  representative_position: string | null;
  representative_phone: string | null;
  representative_email: string | null;
  verification_status: CoopStatus;
  additional_info_request: string | null;
  application_reference: string | null;
}

interface DocumentData {
  id: string;
  original_file_name: string;
  document_type: string;
  file_size_bytes: number;
  created_at: string;
}

interface FormState {
  // Section A
  cooperative_name: string;
  trading_name: string;
  registration_number: string;
  date_of_registration: string;
  cooperative_type: string;
  description: string;
  member_count: string;
  main_activities: string;
  main_produce: string;
  // Section B
  contact_phone: PhoneInputValue;
  contact_email: string;
  alt_contact_phone: string;
  website: string;
  // Section C
  location: LocationValue;
  community: string;
  address: string;
  postal_address: string;
  // Section D
  representative_name: string;
  representative_position: string;
  representative_phone: PhoneInputValue;
  representative_email: string;
}

const EMPTY_FORM: FormState = {
  cooperative_name: "",
  trading_name: "",
  registration_number: "",
  date_of_registration: "",
  cooperative_type: "",
  description: "",
  member_count: "",
  main_activities: "",
  main_produce: "",
  contact_phone: EMPTY_PHONE,
  contact_email: "",
  alt_contact_phone: "",
  website: "",
  location: EMPTY_LOCATION,
  community: "",
  address: "",
  postal_address: "",
  representative_name: "",
  representative_position: "",
  representative_phone: EMPTY_PHONE,
  representative_email: "",
};

const COOP_TYPES = [
  "Agricultural Producer",
  "Consumer",
  "Multi-purpose",
  "Financial Services",
  "Other",
];

const DOC_TYPES = [
  { value: "cooperative_certificate", label: "Cooperative Certificate" },
  { value: "business_registration", label: "Business Registration" },
  { value: "identity_document", label: "Identity Document" },
  { value: "supporting_document", label: "Supporting Document" },
];

function e164(phone: PhoneInputValue): string | undefined {
  if (!phone.national_number.trim()) return undefined;
  const code = phone.calling_code || "234";
  const num = phone.national_number.replace(/\D/g, "");
  return `+${code}${num}`;
}

function coopToForm(c: CooperativeData): FormState {
  return {
    cooperative_name: c.cooperative_name ?? "",
    trading_name: c.trading_name ?? "",
    registration_number: c.registration_number ?? "",
    date_of_registration: c.date_of_registration ?? "",
    cooperative_type: c.cooperative_type ?? "",
    description: c.description ?? "",
    member_count: c.member_count != null ? String(c.member_count) : "",
    main_activities: c.main_activities?.join(", ") ?? "",
    main_produce: c.main_produce?.join(", ") ?? "",
    contact_phone: EMPTY_PHONE,
    contact_email: c.contact_email ?? "",
    alt_contact_phone: c.alt_contact_phone ?? "",
    website: c.website ?? "",
    location: {
      country_id: "",
      country_name: c.country ?? "",
      region_id: "",
      region_name: c.state_or_region ?? "",
      lga_id: "",
      lga_name: c.local_government_area ?? "",
    },
    community: c.community ?? "",
    address: c.address ?? "",
    postal_address: c.postal_address ?? "",
    representative_name: c.representative_name ?? "",
    representative_position: c.representative_position ?? "",
    representative_phone: EMPTY_PHONE,
    representative_email: c.representative_email ?? "",
  };
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function CooperativeRegisterPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const router = useRouter();

  const [existing, setExisting] = useState<CooperativeData | null>(null);
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [checkLoading, setCheckLoading] = useState(true);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [docType, setDocType] = useState("supporting_document");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!token) return;
    async function load() {
      try {
        const res = (await cooperativeApi.getMe(token!)) as {
          data: { cooperative: CooperativeData };
        };
        const coop = res.data.cooperative;
        setExisting(coop);
        setForm(coopToForm(coop));
        // Load documents
        const docRes = (await cooperativeApi.listDocuments(token!, coop.id)) as {
          data: { documents: DocumentData[] };
        };
        setDocuments(docRes.data.documents);
      } catch (err) {
        const e = err as ApiError;
        if (e.status !== 404) console.error(e);
      } finally {
        setCheckLoading(false);
      }
    }
    void load();
  }, [token]);

  function set(field: keyof FormState, value: unknown) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSubmitError("");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingDoc(true);
    setUploadError("");
    try {
      const res = (await cooperativeApi.uploadDocument(token, file, docType)) as {
        data: { document: DocumentData };
      };
      setDocuments((prev) => [...prev, res.data.document]);
    } catch (err) {
      setUploadError((err as ApiError).message ?? "Upload failed.");
    } finally {
      setUploadingDoc(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;

    if (!form.cooperative_name.trim()) {
      setFieldErrors({ cooperative_name: "Cooperative name is required." });
      return;
    }
    if (!form.address.trim()) {
      setFieldErrors({ address: "Physical address is required." });
      return;
    }
    if (!form.representative_name.trim()) {
      setFieldErrors({ representative_name: "Representative name is required." });
      return;
    }
    if (!form.representative_position.trim()) {
      setFieldErrors({ representative_position: "Representative position is required." });
      return;
    }

    const isResubmit = existing?.verification_status === "more_info_required";
    const confirmMsg = isResubmit
      ? "Resubmit your updated application for admin review?"
      : existing
        ? "Update and save your cooperative application?"
        : "Submit your cooperative application for review?";
    if (!window.confirm(confirmMsg)) return;

    setSubmitting(true);
    setSubmitError("");

    const payload: Record<string, unknown> = {
      cooperative_name: form.cooperative_name.trim(),
      trading_name: form.trading_name.trim() || undefined,
      registration_number: form.registration_number.trim() || undefined,
      date_of_registration: form.date_of_registration || undefined,
      cooperative_type: form.cooperative_type || undefined,
      description: form.description.trim() || undefined,
      member_count: form.member_count ? parseInt(form.member_count, 10) : undefined,
      main_activities: form.main_activities
        ? form.main_activities.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      main_produce: form.main_produce
        ? form.main_produce.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      contact_phone: e164(form.contact_phone) || undefined,
      contact_email: form.contact_email.trim() || undefined,
      alt_contact_phone: form.alt_contact_phone.trim() || undefined,
      website: form.website.trim() || undefined,
      country: form.location.country_name || "Nigeria",
      state_or_region: form.location.region_name || undefined,
      local_government_area: form.location.lga_name || undefined,
      community: form.community.trim() || undefined,
      address: form.address.trim(),
      postal_address: form.postal_address.trim() || undefined,
      representative_name: form.representative_name.trim(),
      representative_position: form.representative_position.trim(),
      representative_phone: e164(form.representative_phone) || undefined,
      representative_email: form.representative_email.trim() || undefined,
    };

    try {
      if (existing) {
        await cooperativeApi.update(token, existing.id, payload);
        if (isResubmit) {
          await cooperativeApi.resubmit(token);
        }
      } else {
        await cooperativeApi.create(token, payload);
      }
      router.push("/cooperatives/application");
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.errors) {
        const map: Record<string, string> = {};
        for (const fe of apiErr.errors) map[fe.field] = fe.message;
        setFieldErrors(map);
      } else {
        setSubmitError(apiErr.message ?? "Submission failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || checkLoading) return <Skeleton />;
  if (authError) return <ErrCard message={authError} />;

  // Non-editable statuses — show status card
  const nonEditable: CoopStatus[] = ["under_review", "resubmitted", "approved", "suspended", "deactivated"];
  if (existing && nonEditable.includes(existing.verification_status)) {
    return <StatusCard coop={existing} />;
  }

  const isEditing = !!existing;
  const isMoreInfo = existing?.verification_status === "more_info_required";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
          {isEditing ? "Update Cooperative Application" : "Register a Cooperative"}
        </h1>
        <p className="mt-1 text-sm text-deep-navy/60">
          {isEditing
            ? "Update your cooperative details below."
            : "Complete all sections and submit for admin review."}
        </p>
      </div>

      {/* More info request banner */}
      {isMoreInfo && existing.additional_info_request && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-amber-800">Additional information required</p>
          <p className="mt-1 text-sm text-amber-700">{existing.additional_info_request}</p>
          <p className="mt-2 text-xs text-amber-600">
            Please update the relevant sections below and submit your revised application.
          </p>
        </div>
      )}

      {submitError && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6">

        {/* ─── Section A: Organisation Details ─────────────────────────────── */}
        <Section title="A. Organisation Details">
          <Field id="cooperative_name" label="Official cooperative name" required error={fieldErrors["cooperative_name"]}>
            <input id="cooperative_name" name="cooperative_name" type="text" required value={form.cooperative_name} onChange={(e) => set("cooperative_name", e.target.value)} placeholder="Plateau Farmers Cooperative Society" className={ic(!!fieldErrors["cooperative_name"])} />
          </Field>
          <Field id="trading_name" label="Trading / operating name (if different)" error={fieldErrors["trading_name"]}>
            <input id="trading_name" name="trading_name" type="text" value={form.trading_name} onChange={(e) => set("trading_name", e.target.value)} placeholder="Optional" className={ic()} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="registration_number" label="CAC or government registration number" error={fieldErrors["registration_number"]}>
              <input id="registration_number" name="registration_number" type="text" value={form.registration_number} onChange={(e) => set("registration_number", e.target.value)} placeholder="Optional — leave blank if unregistered" className={ic()} />
            </Field>
            <Field id="date_of_registration" label="Date established" error={fieldErrors["date_of_registration"]}>
              <input id="date_of_registration" name="date_of_registration" type="date" value={form.date_of_registration} onChange={(e) => set("date_of_registration", e.target.value)} className={ic()} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="cooperative_type" label="Cooperative type" error={fieldErrors["cooperative_type"]}>
              <select id="cooperative_type" value={form.cooperative_type} onChange={(e) => set("cooperative_type", e.target.value)} className={ic()}>
                <option value="">Select type…</option>
                {COOP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field id="member_count" label="Approximate number of members" error={fieldErrors["member_count"]}>
              <input id="member_count" name="member_count" type="number" min="1" value={form.member_count} onChange={(e) => set("member_count", e.target.value)} placeholder="e.g. 120" className={ic()} />
            </Field>
          </div>
          <Field id="description" label="Description of the cooperative" error={fieldErrors["description"]}>
            <textarea id="description" name="description" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Mission, history and activities…" className="w-full resize-y rounded-xl border border-deep-navy/20 bg-white px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="main_activities" label="Main agricultural activities" error={fieldErrors["main_activities"]}>
              <input id="main_activities" name="main_activities" type="text" value={form.main_activities} onChange={(e) => set("main_activities", e.target.value)} placeholder="Crop farming, Storage, Processing (comma-separated)" className={ic()} />
            </Field>
            <Field id="main_produce" label="Main produce handled" error={fieldErrors["main_produce"]}>
              <input id="main_produce" name="main_produce" type="text" value={form.main_produce} onChange={(e) => set("main_produce", e.target.value)} placeholder="Maize, Rice, Tomatoes (comma-separated)" className={ic()} />
            </Field>
          </div>
        </Section>

        {/* ─── Section B: Contact Information ─────────────────────────────── */}
        <Section title="B. Contact Information">
          <Field id="contact_phone" label="Official contact phone" error={fieldErrors["contact_phone"]}>
            <PhoneInput
              value={form.contact_phone}
              onChange={(v: PhoneInputValue) => set("contact_phone", v)}
              countryIso2={form.location.country_id || "NG"}
              placeholder="Official phone number"
              error={fieldErrors["contact_phone"]}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="contact_email" label="Official email address" error={fieldErrors["contact_email"]}>
              <input id="contact_email" name="contact_email" type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} placeholder="info@cooperative.org (optional)" className={ic()} />
            </Field>
            <Field id="alt_contact_phone" label="Alternative contact phone" error={fieldErrors["alt_contact_phone"]}>
              <input id="alt_contact_phone" name="alt_contact_phone" type="text" value={form.alt_contact_phone} onChange={(e) => set("alt_contact_phone", e.target.value)} placeholder="+2348…" className={ic()} />
            </Field>
          </div>
          <Field id="website" label="Website" error={fieldErrors["website"]}>
            <input id="website" name="website" type="url" value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://yourcooperative.org (optional)" className={ic()} />
          </Field>
        </Section>

        {/* ─── Section C: Location ─────────────────────────────────────────── */}
        <Section title="C. Location &amp; Office">
          <LocationSelector
            value={form.location}
            onChange={(loc) => set("location", loc)}
            fields={["country", "region", "lga"]}
            labels={{ country: "Country", region: "State / Region", lga: "Local Government Area" }}
            errors={{
              region: fieldErrors["state_or_region"],
              lga: fieldErrors["local_government_area"],
            }}
            defaultToNigeria
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="community" label="Town / community" error={fieldErrors["community"]}>
              <input id="community" name="community" type="text" value={form.community} onChange={(e) => set("community", e.target.value)} placeholder="e.g. Angwan Rogo" className={ic()} />
            </Field>
          </div>
          <Field id="address" label="Physical office address" required error={fieldErrors["address"]}>
            <textarea id="address" name="address" rows={2} required value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="12 Farm Road, Jos" className={`w-full resize-y rounded-xl border ${fieldErrors["address"] ? "border-red-400" : "border-deep-navy/20"} bg-white px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30`} />
          </Field>
          <Field id="postal_address" label="Postal address (if different)" error={fieldErrors["postal_address"]}>
            <textarea id="postal_address" name="postal_address" rows={2} value={form.postal_address} onChange={(e) => set("postal_address", e.target.value)} placeholder="P.O. Box 123, Jos — optional" className="w-full resize-y rounded-xl border border-deep-navy/20 bg-white px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30" />
          </Field>
        </Section>

        {/* ─── Section D: Representative ───────────────────────────────────── */}
        <Section title="D. Authorised Representative">
          <p className="text-xs text-deep-navy/50">
            The person authorised to submit this application on behalf of the cooperative.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="representative_name" label="Full name" required error={fieldErrors["representative_name"]}>
              <input id="representative_name" name="representative_name" type="text" required value={form.representative_name} onChange={(e) => set("representative_name", e.target.value)} placeholder="Amina Bello" className={ic(!!fieldErrors["representative_name"])} />
            </Field>
            <Field id="representative_position" label="Position / designation" required error={fieldErrors["representative_position"]}>
              <input id="representative_position" name="representative_position" type="text" required value={form.representative_position} onChange={(e) => set("representative_position", e.target.value)} placeholder="Chairperson" className={ic(!!fieldErrors["representative_position"])} />
            </Field>
          </div>
          <Field id="representative_phone" label="Phone number" error={fieldErrors["representative_phone"]}>
            <PhoneInput
              value={form.representative_phone}
              onChange={(v: PhoneInputValue) => set("representative_phone", v)}
              countryIso2={form.location.country_id || "NG"}
              placeholder="Representative phone"
              error={fieldErrors["representative_phone"]}
            />
          </Field>
          <Field id="representative_email" label="Email address" error={fieldErrors["representative_email"]}>
            <input id="representative_email" name="representative_email" type="email" value={form.representative_email} onChange={(e) => set("representative_email", e.target.value)} placeholder="rep@cooperative.org (optional)" className={ic()} />
          </Field>
        </Section>

        {/* ─── Section E: Documents ────────────────────────────────────────── */}
        <Section title="E. Verification Documents">
          <p className="text-xs text-deep-navy/50">
            Upload PDF, JPG, or PNG files. Max 10 MB per file. Up to 10 documents.
          </p>

          {/* Existing documents */}
          {documents.length > 0 && (
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-3 rounded-xl border border-deep-navy/10 bg-soft-bg px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-deep-navy">{doc.original_file_name}</p>
                    <p className="text-xs text-deep-navy/50">
                      {doc.document_type.replace(/_/g, " ")} · {Math.round(doc.file_size_bytes / 1024)} KB
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">Uploaded</span>
                </li>
              ))}
            </ul>
          )}

          {/* Upload new document */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="doc_type" className="mb-1.5 block text-sm font-semibold text-deep-navy">
                Document type
              </label>
              <select id="doc_type" value={docType} onChange={(e) => setDocType(e.target.value)} className={ic()}>
                {DOC_TYPES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="doc_file" className="mb-1.5 block text-sm font-semibold text-deep-navy">
                Choose file
              </label>
              <input
                ref={fileInputRef}
                id="doc_file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={uploadingDoc || !existing}
                onChange={handleFileUpload}
                className="w-full text-sm text-deep-navy/70 file:mr-3 file:rounded-full file:border-0 file:bg-agro-green/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-agro-green hover:file:bg-agro-green/20 disabled:opacity-50"
              />
              {!existing && (
                <p className="mt-1 text-xs text-deep-navy/40">Save the application first to enable uploads.</p>
              )}
            </div>
          </div>
          {uploadingDoc && <p className="text-xs text-agro-green">Uploading…</p>}
          {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
        </Section>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-agro-green px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-deep-navy disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? "Submitting…"
            : isMoreInfo
              ? "Update & Resubmit Application"
              : isEditing
                ? "Save Changes"
                : "Submit Application for Review"}
        </button>
      </form>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function ic(hasError = false) {
  return `w-full rounded-xl border ${hasError ? "border-red-400" : "border-deep-navy/20"} bg-white px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30`;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
      <h2 className="font-heading text-base font-bold text-deep-navy border-b border-deep-navy/10 pb-2">{title}</h2>
      {children}
    </section>
  );
}

function Field({ id, label, required, error, children }: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-deep-navy">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending Review",
  under_review: "Under Review",
  more_info_required: "More Information Required",
  resubmitted: "Resubmitted",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
  deactivated: "Deactivated",
};

function StatusCard({ coop }: { coop: CooperativeData }) {
  const statusClass: Record<CoopStatus, string> = {
    pending: "bg-harvest-gold/10 text-harvest-gold",
    under_review: "bg-blue-100 text-blue-700",
    more_info_required: "bg-amber-100 text-amber-700",
    resubmitted: "bg-purple-100 text-purple-700",
    approved: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
    suspended: "bg-gray-100 text-gray-600",
    deactivated: "bg-gray-100 text-gray-500",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Cooperative Registration</h1>
      </div>
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-heading text-lg font-bold text-deep-navy">{coop.cooperative_name}</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass[coop.verification_status] ?? "bg-harvest-gold/10 text-harvest-gold"}`}>
            {STATUS_LABEL[coop.verification_status] ?? coop.verification_status}
          </span>
        </div>
        <p className="text-sm text-deep-navy/60">
          Your application is currently <strong>{STATUS_LABEL[coop.verification_status]?.toLowerCase()}</strong>.
          {" "}
          <a href="/cooperatives/application" className="text-agro-green font-semibold hover:underline">
            View application status →
          </a>
        </p>
      </section>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-xl bg-deep-navy/10" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
          <div className="h-5 w-48 rounded bg-deep-navy/10" />
          {[1, 2].map((j) => <div key={j} className="h-10 rounded-xl bg-deep-navy/5" />)}
        </div>
      ))}
    </div>
  );
}

function ErrCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-red-700">{message}</p>
      <a href="/login" className="mt-4 block text-sm font-semibold text-agro-green hover:underline">Return to login</a>
    </div>
  );
}
