"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { agentApi, agentManagementApi } from "@/lib/api";

interface AssignmentData {
  cooperative_id: string;
}

interface RegistrationForm {
  full_name: string;
  phone_number: string;
  email: string;
  phone_ownership: string;
  village: string;
  community: string;
  ward: string;
  local_government_area: string;
  state_or_region: string;
  country: string;
  main_crops: string;
  preferred_language: string;
  requires_assisted_support: boolean;
  registration_method: string;
  consent_confirmed: boolean;
  consent_statement: string;
}

const INITIAL_FORM: RegistrationForm = {
  full_name: "",
  phone_number: "",
  email: "",
  phone_ownership: "none",
  village: "",
  community: "",
  ward: "",
  local_government_area: "",
  state_or_region: "Plateau",
  country: "Nigeria",
  main_crops: "",
  preferred_language: "en",
  requires_assisted_support: true,
  registration_method: "agent_assisted",
  consent_confirmed: false,
  consent_statement: "",
};

const TEXT_FIELDS: (keyof RegistrationForm)[] = [
  "full_name",
  "phone_number",
  "email",
  "village",
  "community",
  "ward",
  "local_government_area",
  "state_or_region",
  "preferred_language",
  "main_crops",
];

export default function AssistedRegistrationPage() {
  const { token, loading } = useDashboardAuth("cooperative_agent");
  const [coopId, setCoopId] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState<RegistrationForm>(INITIAL_FORM);

  useEffect(() => {
    if (!token) return;
    async function loadAssignment() {
      const a = await agentApi.getAssignments(token!);
      const first = (
        a as { data: { assignments: AssignmentData[] } }
      ).data?.assignments?.[0];
      if (first?.cooperative_id) setCoopId(first.cooperative_id);
    }
    void loadAssignment();
  }, [token]);

  const setField = <K extends keyof RegistrationForm>(key: K, value: RegistrationForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async () => {
    if (!token || !coopId) {
      setMsg("No active cooperative assignment found.");
      return;
    }
    try {
      await agentManagementApi.submitAssistedRegistration(token, coopId, {
        ...form,
        main_crops: form.main_crops
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        consent_confirmed: !!form.consent_confirmed,
      });
      setMsg("Submitted for cooperative review. No fake contact details were created.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Submission failed.");
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
        Assisted Farmer Registration
      </h1>
      <p className="text-sm text-deep-navy/60">
        Register farmers without phones or email. The farmer owns the account; you only assist.
      </p>
      {msg && (
        <div className="rounded-xl bg-agro-green/10 p-3 text-sm text-agro-green">{msg}</div>
      )}
      <div className="grid gap-3 rounded-xl border border-deep-navy/10 bg-white p-4 md:grid-cols-2">
        {TEXT_FIELDS.map((k) => (
          <input
            key={k}
            className="rounded-lg border border-deep-navy/20 p-2 text-sm text-deep-navy"
            placeholder={k.replaceAll("_", " ")}
            value={form[k] as string}
            onChange={(e) => setField(k, e.target.value)}
          />
        ))}
        <select
          className="rounded-lg border border-deep-navy/20 p-2 text-sm text-deep-navy"
          value={form.phone_ownership}
          onChange={(e) => setField("phone_ownership", e.target.value)}
        >
          <option value="none">No phone</option>
          <option value="shared_family">Shared family phone</option>
          <option value="personal">Personal phone</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-deep-navy">
          <input
            type="checkbox"
            checked={form.requires_assisted_support}
            onChange={(e) => setField("requires_assisted_support", e.target.checked)}
          />
          Requires assisted support
        </label>
        <textarea
          className="rounded-lg border border-deep-navy/20 p-2 text-sm text-deep-navy md:col-span-2"
          placeholder="Consent statement — what was explained to the farmer"
          value={form.consent_statement}
          onChange={(e) => setField("consent_statement", e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm text-deep-navy md:col-span-2">
          <input
            type="checkbox"
            checked={form.consent_confirmed}
            onChange={(e) => setField("consent_confirmed", e.target.checked)}
          />
          I confirm the farmer freely agreed and understood the registration.
        </label>
      </div>
      <button
        className="rounded-full bg-agro-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-deep-navy"
        onClick={() => void submit()}
      >
        Submit for Cooperative Review
      </button>
    </div>
  );
}
