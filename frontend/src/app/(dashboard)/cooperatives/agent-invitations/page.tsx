"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

interface AgentInvitation {
  id: string;
  full_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  status: string;
  expires_at?: string | null;
}

interface CoopData {
  id: string;
  cooperative_name: string;
}

export default function AgentInvitationsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [coop, setCoop] = useState<CoopData | null>(null);
  const [items, setItems] = useState<AgentInvitation[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      const me = await cooperativeApi.getMe(token!);
      const c = (me as { data: { cooperative: CoopData } }).data?.cooperative;
      setCoop(c);
      if (c?.id) {
        const r = await agentManagementApi.listInvitations(token!, c.id);
        setItems(
          (r as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? [],
        );
      }
    }
    void load();
  }, [token]);

  async function refreshInvitations(coopId: string) {
    if (!token) return;
    const r = await agentManagementApi.listInvitations(token, coopId);
    setItems(
      (r as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? [],
    );
  }

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Agent Invitations</h1>
      {msg && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg}</div>
      )}
      {items.map((i) => (
        <div
          key={i.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm text-sm"
        >
          <div>
            <div className="font-medium text-deep-navy">
              {i.full_name ?? i.email ?? i.phone_number ?? "Invitation"}
            </div>
            <div className="mt-0.5 text-deep-navy/60">
              {i.status}
              {i.expires_at ? ` · expires ${new Date(i.expires_at).toLocaleDateString()}` : ""}
            </div>
          </div>
          {coop && (
            <div className="flex gap-2">
              {i.status === "ACCEPTED_PENDING_APPROVAL" && (
                <button
                  className="rounded-full bg-agro-green px-3 py-1.5 text-sm font-semibold text-white"
                  onClick={async () => {
                    try {
                      await agentManagementApi.approveInvitation(token!, coop.id, i.id);
                      await refreshInvitations(coop.id);
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : "Failed.");
                    }
                  }}
                >
                  Approve
                </button>
              )}
              {["INVITED", "ACCEPTED_PENDING_APPROVAL"].includes(i.status) && (
                <button
                  className="rounded-full bg-harvest-gold px-3 py-1.5 text-sm font-semibold text-white"
                  onClick={async () => {
                    const reason = window.prompt("Reason (optional)") ?? undefined;
                    try {
                      await agentManagementApi.rejectInvitation(token!, coop.id, i.id, reason);
                      await refreshInvitations(coop.id);
                    } catch (e) {
                      setMsg(e instanceof Error ? e.message : "Failed.");
                    }
                  }}
                >
                  Reject
                </button>
              )}
            </div>
          )}
        </div>
      ))}
      {items.length === 0 && (
        <div className="text-sm text-deep-navy/60">No invitations.</div>
      )}
    </div>
  );
}
