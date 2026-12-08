"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeFarmerApi } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConsentData {
  consent_method: string;
  consent_date: string;
  language_used: string;
  witness_name: string;
  witness_contact: string;
  evidence_notes: string;
}

interface FormData {
  // Step 1: Personal
  full_name: string;
  gender: string;
  date_of_birth: string;
  approx_age: string;
  phone_number: string;
  email: string;
  preferred_language: string;
  country: string;
  state_or_region: string;
  local_government_area: string;
  village: string;
  ward: string;
  address: string;
  // Step 2: Farm
  farm_name: string;
  farm_location: string;
  farm_size: string;
  farm_size_unit: string;
  primary_produce: string;
  farming_experience_years: string;
  farming_description: string;
  main_activities: string;
  // Step 3: Notes
  internal_notes: string;
  // Step 4: Consent
  record_consent_now: boolean;
  consent: ConsentData;
}

const EMPTY_FORM: FormData = {
  full_name: "",
  gender: "",
  date_of_birth: "",
  approx_age: "",
  phone_number: "",
  email: "",
  preferred_language: "en",
  country: "Nigeria",
  state_or_region: "",
  local_government_area: "",
  village: "",
  ward: "",
  address: "",
  farm_name: "",
  farm_location: "",
  farm_size: "",
  farm_size_unit: "hectares",
  primary_produce: "",
  farming_experience_years: "",
  farming_description: "",
  main_activities: "",
  internal_notes: "",
  record_consent_now: false,
  consent: {
    consent_method: "verbal",
    consent_date: new Date().toISOString().split("T")[0]!,
    language_used: "en",
    witness_name: "",
    witness_contact: "",
    evidence_notes: "",
  },
};

const STEPS = [
  "Personal information",
  "Farm details",
  "Cooperative notes",
  "Farmer consent",
  "Review & confirm",
];

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RegisterFarmerPage() {
  const { token, loading: authLoading } = useDashboardAuth();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function set(field: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: "" }));
  }

  function setConsent(field: keyof ConsentData, value: string) {
    setForm((prev) => ({
      ...prev,
      consent: { ...prev.consent, [field]: value },
    }));
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (step === 0) {
      if (!form.full_name.trim())
        errs.full_name = "Full name is required.";
      else if (form.full_name.trim().length < 2)
        errs.full_name = "Full name must be at least 2 characters.";
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
        errs.email = "Enter a valid email address.";
    }
    if (step === 3 && form.record_consent_now) {
      if (!form.consent.consent_method)
        errs["consent.consent_method"] = "Consent method is required.";
      if (!form.consent.consent_date)
        errs["consent.consent_date"] = "Consent date is required.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function next() {
    if (!validate()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function back() {
    setStep((s) => Math.max(s - 1, 0));
    setError("");
  }

  async function submit() {
    if (!token) return;
    setSubmitting(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        full_name: form.full_name.trim(),
        preferred_language: form.preferred_language || "en",
      };

      if (form.gender) payload.gender = form.gender;
      if (form.date_of_birth) payload.date_of_birth = form.date_of_birth;
      if (form.approx_age) payload.approx_age = Number(form.approx_age);
      if (form.phone_number) payload.phone_number = form.phone_number.trim();
      if (form.email) payload.email = form.email.trim();
      if (form.country) payload.country = form.country.trim();
      if (form.state_or_region) payload.state_or_region = form.state_or_region.trim();
      if (form.local_government_area)
        payload.local_government_area = form.local_government_area.trim();
      if (form.village) payload.village = form.village.trim();
      if (form.ward) payload.ward = form.ward.trim();
      if (form.address) payload.address = form.address.trim();
      if (form.farm_name) payload.farm_name = form.farm_name.trim();
      if (form.farm_location) payload.farm_location = form.farm_location.trim();
      if (form.farm_size) payload.farm_size = Number(form.farm_size);
      if (form.farm_size_unit) payload.farm_size_unit = form.farm_size_unit;
      if (form.primary_produce) {
        payload.primary_produce = form.primary_produce
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (form.farming_experience_years)
        payload.farming_experience_years = Number(form.farming_experience_years);
      if (form.farming_description)
        payload.farming_description = form.farming_description.trim();
      if (form.main_activities) {
        payload.main_activities = form.main_activities
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (form.internal_notes) payload.internal_notes = form.internal_notes.trim();

      if (form.record_consent_now) {
        payload.consent = {
          consent_method: form.consent.consent_method,
          consent_date: form.consent.consent_date,
          language_used: form.consent.language_used || form.preferred_language || "en",
          ...(form.consent.witness_name && {
            witness_name: form.consent.witness_name,
          }),
          ...(form.consent.witness_contact && {
            witness_contact: form.consent.witness_contact,
          }),
          ...(form.consent.evidence_notes && {
            evidence_notes: form.consent.evidence_notes,
          }),
        };
      }

      const res = await cooperativeFarmerApi.register(token, payload);
      router.push(`/cooperatives/farmers/${res.data.farmer.id}?registered=1`);
    } catch (err) {
      const e = err as {
        message?: string;
        errors?: Array<{ field: string; message: string }>;
      };
      if (e.errors && e.errors.length > 0) {
        const errs: Record<string, string> = {};
        e.errors.forEach((fe) => {
          errs[fe.field] = fe.message;
        });
        setFieldErrors(errs);
        setError("Please fix the errors below.");
      } else {
        setError(e.message ?? "Registration failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
          Register a farmer
        </h1>
        <p className="mt-1 text-sm text-deep-navy/60">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
      </div>

      {/* Progress bar */}
      <div className="flex gap-1.5">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i <= step ? "bg-agro-green" : "bg-deep-navy/10"
            }`}
          />
        ))}
      </div>

      {/* Form card */}
      <div className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {step === 0 && (
          <Step1PersonalInfo
            form={form}
            set={set}
            errors={fieldErrors}
          />
        )}
        {step === 1 && (
          <Step2FarmDetails form={form} set={set} errors={fieldErrors} />
        )}
        {step === 2 && (
          <Step3Notes form={form} set={set} errors={fieldErrors} />
        )}
        {step === 3 && (
          <Step4Consent
            form={form}
            set={set}
            setConsent={setConsent}
            errors={fieldErrors}
          />
        )}
        {step === 4 && <Step5Review form={form} />}
      </div>

      {/* Navigation */}
      <div className="flex justify-between gap-3">
        <button
          type="button"
          onClick={step === 0 ? () => router.back() : back}
          className="rounded-full border border-deep-navy/20 px-5 py-2.5 text-sm font-semibold text-deep-navy hover:bg-deep-navy/5"
        >
          {step === 0 ? "Cancel" : "Back"}
        </button>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={next}
            className="rounded-full bg-agro-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-deep-navy"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className="rounded-full bg-agro-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-deep-navy disabled:opacity-60"
          >
            {submitting ? "Registering…" : "Register farmer"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Form field helpers ───────────────────────────────────────────────────────

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs text-red-600">{msg}</p>;
}

function Field({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-deep-navy">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-deep-navy/50">{hint}</p>}
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none";

// ─── Step 1: Personal information ─────────────────────────────────────────────

function Step1PersonalInfo({
  form,
  set,
  errors,
}: {
  form: FormData;
  set: (f: keyof FormData, v: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Basic information
      </p>
      <Field label="Full name" required>
        <input
          className={inputClass}
          value={form.full_name}
          onChange={(e) => set("full_name", e.target.value)}
          placeholder="e.g. Musa Ibrahim"
        />
        <FieldError msg={errors.full_name} />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Gender">
          <select
            className={inputClass}
            value={form.gender}
            onChange={(e) => set("gender", e.target.value)}
          >
            <option value="">Not specified</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
        </Field>
        <Field
          label="Date of birth"
          hint="Leave blank if unknown"
        >
          <input
            type="date"
            className={inputClass}
            value={form.date_of_birth}
            onChange={(e) => set("date_of_birth", e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Phone number"
          hint="Optional — farmer may not have a phone"
        >
          <input
            className={inputClass}
            value={form.phone_number}
            onChange={(e) => set("phone_number", e.target.value)}
            placeholder="+2348031234567"
          />
        </Field>
        <Field label="Email" hint="Optional">
          <input
            type="email"
            className={inputClass}
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="farmer@example.com"
          />
          <FieldError msg={errors.email} />
        </Field>
      </div>

      <Field label="Preferred language">
        <select
          className={inputClass}
          value={form.preferred_language}
          onChange={(e) => set("preferred_language", e.target.value)}
        >
          <option value="en">English</option>
          <option value="ha">Hausa</option>
          <option value="yo">Yoruba</option>
          <option value="ig">Igbo</option>
          <option value="pcm">Pidgin English</option>
        </select>
      </Field>

      <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Location
      </p>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Country">
          <input
            className={inputClass}
            value={form.country}
            onChange={(e) => set("country", e.target.value)}
            placeholder="Nigeria"
          />
        </Field>
        <Field label="State / Region">
          <input
            className={inputClass}
            value={form.state_or_region}
            onChange={(e) => set("state_or_region", e.target.value)}
            placeholder="e.g. Plateau"
          />
        </Field>
        <Field label="LGA">
          <input
            className={inputClass}
            value={form.local_government_area}
            onChange={(e) => set("local_government_area", e.target.value)}
            placeholder="e.g. Jos North"
          />
        </Field>
        <Field label="Village / Community">
          <input
            className={inputClass}
            value={form.village}
            onChange={(e) => set("village", e.target.value)}
            placeholder="e.g. Kufang"
          />
        </Field>
      </div>
      <Field label="Contact address" hint="Optional">
        <input
          className={inputClass}
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          placeholder="Street, area, landmark…"
        />
      </Field>
    </div>
  );
}

// ─── Step 2: Farm details ─────────────────────────────────────────────────────

function Step2FarmDetails({
  form,
  set,
  errors,
}: {
  form: FormData;
  set: (f: keyof FormData, v: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Farm information — all fields optional
      </p>
      <Field label="Farm name">
        <input
          className={inputClass}
          value={form.farm_name}
          onChange={(e) => set("farm_name", e.target.value)}
          placeholder="e.g. Ibrahim Family Farm"
        />
      </Field>
      <Field label="Farm location" hint="Describe the farm location">
        <input
          className={inputClass}
          value={form.farm_location}
          onChange={(e) => set("farm_location", e.target.value)}
          placeholder="e.g. Along Bukuru road, Jos"
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Farm size">
          <input
            type="number"
            min="0"
            step="0.01"
            className={inputClass}
            value={form.farm_size}
            onChange={(e) => set("farm_size", e.target.value)}
            placeholder="e.g. 2.5"
          />
          <FieldError msg={errors.farm_size} />
        </Field>
        <Field label="Size unit">
          <select
            className={inputClass}
            value={form.farm_size_unit}
            onChange={(e) => set("farm_size_unit", e.target.value)}
          >
            <option value="hectares">Hectares</option>
            <option value="acres">Acres</option>
            <option value="plots">Plots</option>
            <option value="square_meters">Square metres</option>
            <option value="other">Other</option>
          </select>
        </Field>
      </div>
      <Field
        label="Main produce"
        hint="Separate with commas, e.g. Tomatoes, Maize, Yam"
      >
        <input
          className={inputClass}
          value={form.primary_produce}
          onChange={(e) => set("primary_produce", e.target.value)}
          placeholder="Tomatoes, Maize, Yam"
        />
      </Field>
      <Field
        label="Main farming activities"
        hint="Separate with commas, e.g. Crop farming, Livestock, Poultry"
      >
        <input
          className={inputClass}
          value={form.main_activities}
          onChange={(e) => set("main_activities", e.target.value)}
          placeholder="Crop farming, Livestock"
        />
      </Field>
      <Field label="Farming experience (years)">
        <input
          type="number"
          min="0"
          max="100"
          className={inputClass}
          value={form.farming_experience_years}
          onChange={(e) => set("farming_experience_years", e.target.value)}
          placeholder="e.g. 10"
        />
      </Field>
      <Field label="Description" hint="Additional notes about their farming">
        <textarea
          rows={3}
          className={inputClass}
          value={form.farming_description}
          onChange={(e) => set("farming_description", e.target.value)}
          placeholder="Any relevant background…"
        />
      </Field>
    </div>
  );
}

// ─── Step 3: Notes ────────────────────────────────────────────────────────────

function Step3Notes({
  form,
  set,
}: {
  form: FormData;
  set: (f: keyof FormData, v: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Internal cooperative notes
      </p>
      <p className="text-sm text-deep-navy/60">
        These notes are only visible to authorized cooperative staff. They will
        not be shared with the farmer.
      </p>
      <Field label="Internal notes" hint="Optional">
        <textarea
          rows={5}
          className={inputClass}
          value={form.internal_notes}
          onChange={(e) => set("internal_notes", e.target.value)}
          placeholder="Any relevant background, special considerations, or registration context…"
        />
      </Field>
    </div>
  );
}

// ─── Step 4: Consent ──────────────────────────────────────────────────────────

function Step4Consent({
  form,
  set,
  setConsent,
  errors,
}: {
  form: FormData;
  set: (f: keyof FormData, v: boolean) => void;
  setConsent: (f: keyof ConsentData, v: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Farmer consent
      </p>

      {/* Consent summary for staff to explain to farmer */}
      <div className="rounded-xl border border-deep-navy/10 bg-deep-navy/[0.02] p-4 text-sm text-deep-navy/70 space-y-2">
        <p className="font-semibold text-deep-navy">
          Before completing registration, explain to the farmer that the
          cooperative will:
        </p>
        <ul className="list-disc pl-4 space-y-1">
          <li>Create and manage their digital farmer profile.</li>
          <li>Record their produce and manage authorized listings.</li>
          <li>Communicate with buyers on their behalf.</li>
          <li>Manage authorized sales and order activities.</li>
          <li>Maintain their sales and payment records.</li>
        </ul>
        <p className="font-semibold text-deep-navy">
          The farmer must understand that:
        </p>
        <ul className="list-disc pl-4 space-y-1">
          <li>
            Their produce contributions will be recorded separately and
            attributed to them individually.
          </li>
          <li>Their agreed proceeds must be transparent.</li>
          <li>They can request an explanation of their sales and payments.</li>
          <li>
            They can raise complaints through the cooperative or AgroConnect.
          </li>
        </ul>
      </div>

      <div className="flex items-start gap-3">
        <input
          id="record_consent_now"
          type="checkbox"
          checked={form.record_consent_now}
          onChange={(e) => set("record_consent_now", e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-deep-navy/30 text-agro-green"
        />
        <label htmlFor="record_consent_now" className="text-sm text-deep-navy">
          The farmer has understood the above and consents to registration.
          Record consent now.
        </label>
      </div>

      {form.record_consent_now && (
        <div className="rounded-xl border border-deep-navy/10 bg-white p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
            Consent details
          </p>
          <Field label="How was consent obtained?" required>
            <select
              className={inputClass}
              value={form.consent.consent_method}
              onChange={(e) => setConsent("consent_method", e.target.value)}
            >
              <option value="verbal">Verbal — recorded by staff</option>
              <option value="signature">Signed consent form</option>
              <option value="thumbprint">Thumbprint on form</option>
              <option value="witnessed">Witnessed by independent party</option>
              <option value="other">Other</option>
            </select>
            <FieldError msg={errors["consent.consent_method"]} />
          </Field>

          <Field label="Date of consent" required>
            <input
              type="date"
              className={inputClass}
              value={form.consent.consent_date}
              onChange={(e) => setConsent("consent_date", e.target.value)}
              max={new Date().toISOString().split("T")[0]}
            />
            <FieldError msg={errors["consent.consent_date"]} />
          </Field>

          <Field label="Language used for explanation">
            <select
              className={inputClass}
              value={form.consent.language_used}
              onChange={(e) => setConsent("language_used", e.target.value)}
            >
              <option value="en">English</option>
              <option value="ha">Hausa</option>
              <option value="yo">Yoruba</option>
              <option value="ig">Igbo</option>
              <option value="pcm">Pidgin English</option>
            </select>
          </Field>

          <Field label="Witness name" hint="Optional — if applicable">
            <input
              className={inputClass}
              value={form.consent.witness_name}
              onChange={(e) => setConsent("witness_name", e.target.value)}
              placeholder="Full name of witness"
            />
          </Field>
          <Field label="Witness contact" hint="Optional">
            <input
              className={inputClass}
              value={form.consent.witness_contact}
              onChange={(e) => setConsent("witness_contact", e.target.value)}
              placeholder="Phone or address"
            />
          </Field>
          <Field label="Evidence notes" hint="Optional — describe evidence of consent">
            <textarea
              rows={2}
              className={inputClass}
              value={form.consent.evidence_notes}
              onChange={(e) => setConsent("evidence_notes", e.target.value)}
              placeholder="e.g. Signed form reference F-2026-001, witnessed at cooperative office."
            />
          </Field>
        </div>
      )}

      {!form.record_consent_now && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          Consent not recorded now. The farmer&apos;s profile will be created with
          status <strong>Pending Consent</strong>. You can record consent from
          the farmer profile page.
        </p>
      )}
    </div>
  );
}

// ─── Step 5: Review ───────────────────────────────────────────────────────────

function Step5Review({ form }: { form: FormData }) {
  const rows: Array<[string, string]> = [
    ["Full name", form.full_name],
    ["Gender", form.gender || "—"],
    ["Date of birth", form.date_of_birth || "—"],
    ["Phone", form.phone_number || "—"],
    ["Email", form.email || "—"],
    ["Language", form.preferred_language || "en"],
    [
      "Location",
      [form.village, form.local_government_area, form.state_or_region, form.country]
        .filter(Boolean)
        .join(", ") || "—",
    ],
    ["Farm name", form.farm_name || "—"],
    ["Farm location", form.farm_location || "—"],
    [
      "Farm size",
      form.farm_size
        ? `${form.farm_size} ${form.farm_size_unit}`
        : "—",
    ],
    ["Main produce", form.primary_produce || "—"],
    ["Activities", form.main_activities || "—"],
    [
      "Consent",
      form.record_consent_now
        ? `Yes — ${form.consent.consent_method} on ${form.consent.consent_date}`
        : "Will be recorded separately",
    ],
  ];
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
        Review before submitting
      </p>
      <dl className="divide-y divide-deep-navy/5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-3 py-2.5">
            <dt className="w-36 shrink-0 text-deep-navy/50">{label}</dt>
            <dd className="font-medium text-deep-navy">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-deep-navy/50">
        Clicking &quot;Register farmer&quot; will save the farmer profile and
        generate their unique AgroConnect farmer ID.
      </p>
    </div>
  );
}
