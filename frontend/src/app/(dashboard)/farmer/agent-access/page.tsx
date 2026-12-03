"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { farmerAgentConsentApi } from "@/lib/api";

interface PermissionEntry {
  permission_key: string;
  is_granted: boolean;
}

interface AgentRelationship {
  id: string;
  agent_user_id: string;
  cooperative_id: string;
  status: string;
  permissions?: PermissionEntry[];
}

const DEFAULT_PERMISSIONS = [
  "assist_profile",
  "create_listings",
  "upload_photos",
  "update_inventory",
  "view_offers",
  "coordinate_collection",
  "assist_delivery",
  "general_support",
];

export default function FarmerAgentAccessPage() {
  const { token, loading } = useDashboardAuth("farmer");
  const [items, setItems] = useState<AgentRelationship[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      const r = await farmerAgentConsentApi.listRelationships(token!);
      setItems(
        (r as { data: { relationships: AgentRelationship[] } }).data?.relationships ?? [],
      );
    }
    void load();
  }, [token]);

  async function reloadItems() {
    if (!token) return;
    const r = await farmerAgentConsentApi.listRelationships(token);
    setItems(
      (r as { data: { relationships: AgentRelationship[] } }).data?.relationships ?? [],
    );
  }

  async function act(id: string, approve: boolean) {
    if (!token) return;
    try {
      if (approve) {
        await farmerAgentConsentApi.grantConsent(token, id, {
          permissions: DEFAULT_PERMISSIONS,
          method: "in_app",
        });
      } else {
        await farmerAgentConsentApi.revoke(token, id, "Farmer revoked/declined access");
      }
      await reloadItems();
      setMsg(approve ? "Consent granted." : "Access revoked/declined.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Action failed.");
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
        Agent Access &amp; Consent
      </h1>
      <p className="text-sm text-deep-navy/60">
        You control your data. Agents can only assist with permissions you approve.
      </p>
      {msg && (
        <div className="rounded-xl bg-agro-green/10 p-3 text-sm text-agro-green">{msg}</div>
      )}
      <div className="space-y-3">
        {items.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium text-deep-navy">Agent: {r.agent_user_id}</div>
                <div className="mt-0.5 text-sm text-deep-navy/60">
                  Status: {r.status} · Cooperative: {r.cooperative_id}
                </div>
              </div>
              <div className="flex gap-2">
                {r.status === "pending" && (
                  <button
                    className="rounded-full bg-agro-green px-3 py-1.5 text-sm font-semibold text-white"
                    onClick={() => void act(r.id, true)}
                  >
                    Accept
                  </button>
                )}
                {["pending", "active"].includes(r.status) && (
                  <button
                    className="rounded-full bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
                    onClick={() => void act(r.id, false)}
                  >
                    {r.status === "pending" ? "Reject" : "Revoke"}
                  </button>
                )}
              </div>
            </div>
            <div className="mt-2 text-xs text-deep-navy/50">
              Permissions:{" "}
              {(r.permissions ?? [])
                .filter((p) => p.is_granted)
                .map((p) => p.permission_key)
                .join(", ") || "None granted yet"}
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="text-sm text-deep-navy/60">No agent assignment requests.</div>
        )}
      </div>
    </div>
  );
}
