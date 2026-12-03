"use client";

import { useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { agentManagementApi } from "@/lib/api";
import { useEffect } from "react";

interface AgentInvitation {
  id: string;
  full_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  status: string;
  cooperative_id: string;
  message?: string | null;
}

export default function AgentInvitationsPage() {
  const { token, loading } = useDashboardAuth();
  const [items, setItems] = useState<AgentInvitation[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      const r = await agentManagementApi.listMyInvitations(token!);
      setItems((r as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? []);
    }
    void load();
  }, [token]);

  async function act(id: string, accept: boolean) {
    if (!token) return;
    try {
      if (accept) {
        await agentManagementApi.acceptInvitation(token, id);
      } else {
        await agentManagementApi.declineInvitation(token, id);
      }
      setMsg(accept ? "Invitation accepted. Pending cooperative approval." : "Invitation declined.");
      const r = await agentManagementApi.listMyInvitations(token);
      setItems((r as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? []);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Action failed.");
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Agent Invitations</h1>
      {msg && (
        <div className="rounded-xl bg-agro-green/10 p-3 text-sm text-agro-green">{msg}</div>
      )}
      {items.map((i) => (
        <div
          key={i.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm"
        >
          <div>
            <div className="font-medium text-deep-navy">
              {i.full_name ?? i.email ?? i.phone_number ?? "Cooperative invitation"}
            </div>
            <div className="mt-0.5 text-sm text-deep-navy/60">
              Status: {i.status} · Cooperative: {i.cooperative_id}
            </div>
            {i.message && (
              <div className="mt-1 text-sm text-deep-navy/60">{i.message}</div>
            )}
          </div>
          {i.status === "INVITED" && (
            <div className="flex gap-2">
              <button
                className="rounded-full bg-agro-green px-3 py-1.5 text-sm font-semibold text-white"
                onClick={() => void act(i.id, true)}
              >
                Accept
              </button>
              <button
                className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
                onClick={() => void act(i.id, false)}
              >
                Decline
              </button>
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
