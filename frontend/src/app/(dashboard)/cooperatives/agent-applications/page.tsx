"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

interface AgentApplication {
  id: string;
  agent_user_id: string;
  status: string;
  message?: string | null;
}

interface CoopData {
  id: string;
  cooperative_name: string;
}

export default function AgentApplicationsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [coop, setCoop] = useState<CoopData | null>(null);
  const [items, setItems] = useState<AgentApplication[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      const me = await cooperativeApi.getMe(token!);
      const c = (me as { data: { cooperative: CoopData } }).data?.cooperative;
      setCoop(c);
      if (c?.id) {
        const r = await agentManagementApi.listApplications(token!, c.id);
        setItems(
          (r as { data: { applications: AgentApplication[] } }).data?.applications ?? [],
        );
      }
    }
    void load();
  }, [token]);

  async function refresh(coopId: string) {
    if (!token) return;
    const r = await agentManagementApi.listApplications(token, coopId);
    setItems(
      (r as { data: { applications: AgentApplication[] } }).data?.applications ?? [],
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Agent Applications</h1>
      {msg && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg}</div>
      )}
      {items.map((a) => (
        <div
          key={a.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm text-sm"
        >
          <div>
            <div className="font-medium text-deep-navy">{a.agent_user_id}</div>
            <div className="mt-0.5 text-deep-navy/60">{a.status}</div>
            {a.message && <div className="mt-1 text-deep-navy/60">{a.message}</div>}
          </div>
          {a.status === "PENDING" && coop && (
            <div className="flex gap-2">
              <button
                className="rounded-full bg-agro-green px-3 py-1.5 text-sm font-semibold text-white"
                onClick={async () => {
                  try {
                    await agentManagementApi.reviewApplication(token!, coop.id, a.id, true);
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
                  const reason = window.prompt("Reason (optional)") ?? undefined;
                  try {
                    await agentManagementApi.reviewApplication(
                      token!,
                      coop.id,
                      a.id,
                      false,
                      reason,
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
        <div className="text-sm text-deep-navy/60">No applications.</div>
      )}
    </div>
  );
}
