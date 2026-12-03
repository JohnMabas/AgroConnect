"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

interface Assignment {
  id: string;
  agent_user_id: string;
  farmer_user_id: string;
  status: string;
  consent_method?: string | null;
  consent_required?: boolean | null;
}

interface CoopData {
  id: string;
  cooperative_name: string;
}

export default function CoopAssignmentsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [items, setItems] = useState<Assignment[]>([]);

  useEffect(() => {
    if (!token) return;
    async function load() {
      const me = await cooperativeApi.getMe(token!);
      const c = (me as { data: { cooperative: CoopData } }).data?.cooperative;
      if (c?.id) {
        const r = await agentManagementApi.listAssignments(token!, c.id);
        setItems(
          (r as { data: { assignments: Assignment[] } }).data?.assignments ?? [],
        );
      }
    }
    void load();
  }, [token]);

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
        Assigned Farmers
      </h1>
      {items.map((a) => (
        <div
          key={a.id}
          className="rounded-xl border border-deep-navy/10 bg-white p-3 text-sm shadow-sm"
        >
          <div className="font-medium text-deep-navy">
            Agent {a.agent_user_id} → Farmer {a.farmer_user_id}
          </div>
          <div className="mt-0.5 text-deep-navy/60">
            Status: {a.status} · Consent: {a.consent_method ?? "—"} · Required:{" "}
            {String(a.consent_required ?? true)}
          </div>
        </div>
      ))}
      {!items.length && (
        <div className="text-sm text-deep-navy/60">No assignments.</div>
      )}
    </div>
  );
}
