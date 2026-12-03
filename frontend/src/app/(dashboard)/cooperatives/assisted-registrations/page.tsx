"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

interface AssistedRegistration {
  id: string;
  status: string;
  agent_user_id: string;
  registration_data?: { full_name?: string | null } | null;
}

interface CoopData {
  id: string;
  cooperative_name: string;
}

export default function AssistedRegistrationsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [coop, setCoop] = useState<CoopData | null>(null);
  const [items, setItems] = useState<AssistedRegistration[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      const me = await cooperativeApi.getMe(token!);
      const c = (me as { data: { cooperative: CoopData } }).data?.cooperative;
      setCoop(c);
      if (c?.id) {
        const r = await agentManagementApi.listAssistedRegistrations(token!, c.id);
        setItems(
          (r as { data: { registrations: AssistedRegistration[] } }).data?.registrations ?? [],
        );
      }
    }
    void load();
  }, [token]);

  async function refresh(coopId: string) {
    if (!token) return;
    const r = await agentManagementApi.listAssistedRegistrations(token, coopId);
    setItems(
      (r as { data: { registrations: AssistedRegistration[] } }).data?.registrations ?? [],
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
        Assisted Farmer Registrations
      </h1>
      {msg && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg}</div>
      )}
      {items.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm text-sm"
        >
          <div>
            <div className="font-medium text-deep-navy">
              {r.registration_data?.full_name ?? r.id}
            </div>
            <div className="mt-0.5 text-deep-navy/60">
              {r.status} · agent {r.agent_user_id.slice(0, 8)}
            </div>
          </div>
          {r.status === "PENDING_REVIEW" && coop && (
            <div className="flex gap-2">
              <button
                className="rounded-full bg-agro-green px-3 py-1.5 text-sm font-semibold text-white"
                onClick={async () => {
                  try {
                    await agentManagementApi.reviewAssistedRegistration(
                      token!,
                      coop.id,
                      r.id,
                      true,
                    );
                    await refresh(coop.id);
                  } catch (e) {
                    setMsg(e instanceof Error ? e.message : "Failed.");
                  }
                }}
              >
                Approve
              </button>
              <button
                className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
                onClick={async () => {
                  const notes = window.prompt("Notes (optional)") ?? undefined;
                  try {
                    await agentManagementApi.reviewAssistedRegistration(
                      token!,
                      coop.id,
                      r.id,
                      false,
                      notes,
                    );
                    await refresh(coop.id);
                  } catch (e) {
                    setMsg(e instanceof Error ? e.message : "Failed.");
                  }
                }}
              >
                Reject
              </button>
            </div>
          )}
        </div>
      ))}
      {items.length === 0 && (
        <div className="text-sm text-deep-navy/60">No assisted registrations.</div>
      )}
    </div>
  );
}
