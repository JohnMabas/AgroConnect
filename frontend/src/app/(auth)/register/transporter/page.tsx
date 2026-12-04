"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authApi, type ApiError } from "@/lib/api";
import { storePendingProfile } from "@/lib/pending-profile";
import {
  LocationSelector,
  EMPTY_LOCATION,
  type LocationValue,
} from "@/components/location-selector";
import {
  PhoneInput,
  EMPTY_PHONE,
  toE164,
  type PhoneInputValue,
} from "@/components/phone-input";

const VEHICLE_TYPES = [
  "Motorcycle",
  "Tricycle (Keke NAPEP)",
  "Pick-up Truck",
  "Mini Truck (1–3 tonnes)",
  "Medium Truck (3–7 tonnes)",
  "Large Truck (7+ tonnes)",
  "Refrigerated Truck",
  "Other",
];

interface FormErrors {
  display_name?: string;
  phone?: string;
  email?: string;
  password?: string;
  password_confirm?: string;
  business_name?: string;
  operating_location?: string;
  terms?: string;
  global?: string;
}

interface FormState {
  display_name: string;
  phone: PhoneInputValue;
  email: string;
  password: string;
  password_confirm: string;
  business_name: string;
  vehicle_type: string;
  vehicle_registration_number: string;
  operating_location: LocationValue;
  additional_states: string;
  capacity_description: string;
  terms: boolean;
}

const INIT: FormState = {
  display_name: "",
  phone: EMPTY_PHONE,
  email: "",
  password: "",
  password_confirm: "",
  business_name: "",
  vehicle_type: "",
  vehicle_registration_number: "",
  operating_location: EMPTY_LOCATION,
  additional_states: "",
  capacity_description: "",
  terms: false,
};

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p role="alert" className="mt-1 text-xs font-medium text-red-600">{msg}</p>;
}

function inputCls(err?: string) {
  return [
    "w-full rounded-xl border px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/35",
    "outline-none transition-colors focus:ring-2 focus:ring-agro-green/30",
    err ? "border-red-400 bg-red-50 focus:border-red-400" : "border-deep-navy/20 bg-white focus:border-agro-green",
  ].join(" ");
}

export default function TransporterRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(INIT);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Map of country_id → iso2 for the phone calling-code sync
  const [countryIso2, setCountryIso2] = useState<Record<string, string>>({});

  useEffect(() => {
    import("@/lib/locations-api").then(({ locationsApi }) =>
      locationsApi
        .listCountries(false)
        .then((list) => {
          const map: Record<string, string> = {};
          for (const c of list) map[c.id] = c.iso2;
          setCountryIso2(map);
        })
        .catch(console.error),
    );
  }, []);

  function setField(field: keyof Pick<FormState, "display_name" | "email" | "password" | "password_confirm" | "business_name" | "vehicle_type" | "vehicle_registration_number" | "additional_states" | "capacity_description">, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => { const n = { ...e }; delete n[field as keyof FormErrors]; delete n.global; return n; });
  }

  function validate(): boolean {
    const e: FormErrors = {};
    if (!form.display_name.trim()) e.display_name = "Full name is required.";
    if (!toE164(form.phone)) {
      e.phone = "A contact phone number is required for transporters.";
    }
    if (!form.email.trim()) {
      e.email = "Email address is required for account verification.";
    }
    if (!form.business_name.trim()) {
      e.business_name = "Business or transport name is required.";
    }
    if (!form.operating_location.region_id) {
      e.operating_location = "Select your primary operating state.";
    }
    if (!form.password) e.password = "Password is required.";
    else if (form.password.length < 8) e.password = "Password must be at least 8 characters.";
    if (form.password !== form.password_confirm) e.password_confirm = "Passwords do not match.";
    if (!form.terms) e.terms = "You must accept the terms to register.";
    if (Object.keys(e).length) {
      setErrors(e);
      return false;
    }
    return true;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const coverageAreas = [
        form.operating_location.region_name,
        ...form.additional_states
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ].filter(Boolean);

      const e164 = toE164(form.phone);
      const result = await authApi.register({
        display_name: form.display_name.trim() || undefined,
        phone_number: e164 ?? undefined,
        email: form.email || undefined,
        password: form.password,
        password_confirm: form.password_confirm,
        role: "transporter",
      });

      storePendingProfile("transporter", {
        business_name: form.business_name.trim(),
        contact_phone: e164 ?? "",
        operating_location: form.operating_location.region_name,
        coverage_areas: coverageAreas,
        vehicle_type: form.vehicle_type || undefined,
        vehicle_registration_number:
          form.vehicle_registration_number.trim() || undefined,
      });

      const { user, email_verification_pending } = result.data;
      if (email_verification_pending) {
        router.push(
          `/verify-email?user_id=${user.id}&email=${encodeURIComponent(user.email ?? "")}`,
        );
      } else {
        router.push("/login?registered=1");
      }
    } catch (err) {
      const ae = err as ApiError;
      if (ae.errors?.length) {
        const fe: FormErrors = {};
        ae.errors.forEach((x) => {
          if (x.field in INIT) fe[x.field as keyof FormErrors] = x.message;
        });
        setErrors(fe);
      } else {
        setErrors({ global: ae.message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-deep-navy/10 bg-white p-8 shadow-sm">
      <div className="mb-7 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-fresh-green/15 text-agro-green">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="1" y="3" width="15" height="13" rx="1" /><path d="M16 8h4l3 5v3h-7V8z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
        </div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Register as a Transporter</h1>
        <p className="mt-1.5 text-sm text-deep-navy/60">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-agro-green hover:underline">Sign in</Link>
        </p>
      </div>

      <div className="mb-5 rounded-xl border border-harvest-gold/20 bg-harvest-gold/8 px-4 py-3 text-xs text-amber-800">
        <strong>Note:</strong> Transporter accounts require admin approval before you can receive delivery requests. You will be notified once your profile is reviewed.
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {errors.global && (
          <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors.global}</div>
        )}

        {/* Full name */}
        <div>
          <label htmlFor="display_name" className="mb-1.5 block text-sm font-semibold text-deep-navy">
            Full name <span className="text-red-500">*</span>
          </label>
          <input
            id="display_name"
            type="text"
            autoComplete="name"
            value={form.display_name}
            onChange={(e) => setField("display_name", e.target.value)}
            placeholder="e.g. Emmanuel Jibrin"
            className={inputCls(errors.display_name)}
          />
          <FieldError msg={errors.display_name} />
        </div>

        {/* Contact */}
        <div className="space-y-3">
          <p className="text-sm font-semibold text-deep-navy">
            Contact <span className="font-normal text-deep-navy/55">— email required; phone required for transporters</span>
          </p>
          <PhoneInput
            value={form.phone}
            onChange={(p) => { setForm((f) => ({ ...f, phone: p })); setErrors((e) => ({ ...e, phone: undefined })); }}
            countryIso2={form.operating_location.country_id ? countryIso2[form.operating_location.country_id] ?? "NG" : "NG"}
            error={errors.phone}
            required
          />
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold text-deep-navy">
              Email address <span className="text-red-500">*</span>
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="you@example.com"
              className={inputCls(errors.email)}
            />
            <FieldError msg={errors.email} />
          </div>
        </div>

        {/* Business details */}
        <div>
          <label htmlFor="business_name" className="mb-1.5 block text-sm font-semibold text-deep-navy">
            Business / transport name <span className="text-red-500">*</span>
          </label>
          <input
            id="business_name"
            type="text"
            value={form.business_name}
            onChange={(e) => setField("business_name", e.target.value)}
            placeholder="e.g. Jibrin Transport Services"
            className={inputCls(errors.business_name)}
          />
          <FieldError msg={errors.business_name} />
        </div>

        {/* Vehicle */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="vehicle_type" className="mb-1.5 block text-sm font-semibold text-deep-navy">Vehicle type</label>
            <select
              id="vehicle_type"
              value={form.vehicle_type}
              onChange={(e) => setField("vehicle_type", e.target.value)}
              className={[inputCls(), "appearance-none"].join(" ")}
            >
              <option value="">Select vehicle</option>
              {VEHICLE_TYPES.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="vehicle_registration_number" className="mb-1.5 block text-sm font-semibold text-deep-navy">Vehicle registration</label>
            <input
              id="vehicle_registration_number"
              type="text"
              value={form.vehicle_registration_number}
              onChange={(e) => setField("vehicle_registration_number", e.target.value)}
              placeholder="e.g. ABC 123 XY"
              className={inputCls()}
            />
          </div>
        </div>

        {/* Operating location */}
        <div>
          <p className="mb-2 text-sm font-semibold text-deep-navy">
            Primary operating state <span className="text-red-500">*</span>
          </p>
          <LocationSelector
            value={form.operating_location}
            onChange={(loc) => { setForm((f) => ({ ...f, operating_location: loc })); setErrors((e) => ({ ...e, operating_location: undefined })); }}
            fields={["country", "region"]}
            labels={{ country: "Country", region: "State" }}
            errors={{ region: errors.operating_location }}
            required={{ region: true }}
            defaultToNigeria
          />
        </div>

        {/* Additional coverage */}
        <div>
          <label htmlFor="additional_states" className="mb-1.5 block text-sm font-semibold text-deep-navy">Additional coverage areas</label>
          <input
            id="additional_states"
            type="text"
            value={form.additional_states}
            onChange={(e) => setField("additional_states", e.target.value)}
            placeholder="e.g. Kaduna, Nasarawa"
            className={inputCls()}
          />
          <p className="mt-1 text-xs text-deep-navy/45">List other states or regions you can serve</p>
        </div>

        {/* Capacity description */}
        <div>
          <label htmlFor="capacity_description" className="mb-1.5 block text-sm font-semibold text-deep-navy">Capacity &amp; service description</label>
          <textarea
            id="capacity_description"
            rows={3}
            value={form.capacity_description}
            onChange={(e) => setField("capacity_description", e.target.value)}
            placeholder="Describe your vehicle capacity, typical loads and service area…"
            className={[inputCls(), "resize-none"].join(" ")}
          />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-deep-navy">
            Password <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setField("password", e.target.value)}
              placeholder="Minimum 8 characters"
              className={[inputCls(errors.password), "pr-11"].join(" ")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-deep-navy/40 hover:text-deep-navy"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword
                ? <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                : <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>}
            </button>
          </div>
          <FieldError msg={errors.password} />
        </div>

        <div>
          <label htmlFor="password_confirm" className="mb-1.5 block text-sm font-semibold text-deep-navy">
            Confirm password <span className="text-red-500">*</span>
          </label>
          <input
            id="password_confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={form.password_confirm}
            onChange={(e) => setField("password_confirm", e.target.value)}
            placeholder="Repeat your password"
            className={inputCls(errors.password_confirm)}
          />
          <FieldError msg={errors.password_confirm} />
        </div>

        {/* Terms */}
        <div className="flex items-start gap-3">
          <input
            id="terms"
            type="checkbox"
            checked={form.terms}
            onChange={(e) => { setForm((f) => ({ ...f, terms: e.target.checked })); setErrors((e2) => ({ ...e2, terms: undefined })); }}
            className="mt-1 h-4 w-4 rounded border-deep-navy/30 accent-agro-green"
          />
          <label htmlFor="terms" className="cursor-pointer text-sm text-deep-navy/70">
            I agree to AgroConnect&apos;s <span className="font-semibold text-agro-green">terms of service</span> and understand my transporter profile requires admin approval.
          </label>
        </div>
        <FieldError msg={errors.terms} />

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-agro-green py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-deep-navy disabled:cursor-not-allowed disabled:opacity-55"
        >
          {submitting ? "Creating account…" : "Create Transporter Account"}
        </button>

        <p className="text-center text-xs text-deep-navy/45">
          <Link href="/register" className="hover:text-agro-green">← Back to registration options</Link>
        </p>
      </form>
    </div>
  );
}

