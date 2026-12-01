"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { farmerAgentConsentApi } from "@/lib/api";

export default function FarmerAgentAccessPage() {
  const { token, loading } = useDashboardAuth("farmer");
  const [items, setItems] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => { if (!token) return; const r:any = await farmerAgentConsentApi.listRelationships(token); setItems(r.data?.relationships ?? []); };
  useEffect(()=>{ load().catch((e)=>setMsg(e.message)); }, [token]);
  if (loading) return <div className="p-6">Loading…</div>;

  const act = async (id:string, approve:boolean) => {
    if (!token) return;
    try {
      if (approve) await farmerAgentConsentApi.grantConsent(token, id, { permissions: ["assist_profile","create_listings","upload_photos","update_inventory","view_offers","coordinate_collection","assist_delivery","general_support"], method: "in_app" });
      else await farmerAgentConsentApi.revoke(token, id, "Farmer revoked/declined access");
      await load();
      setMsg(approve ? "Consent granted." : "Access revoked/declined.");
    } catch(e:any){ setMsg(e.message); }
  };

  return <div className="space-y-4 p-4 md:p-6">
    <h1 className="text-2xl font-semibold text-[#18324B]">Agent Access & Consent</h1>
    <p className="text-sm text-gray-600">You control your data. Agents can only assist with permissions you approve.</p>
    {msg && <div className="rounded bg-[#F5F7F2] p-3 text-sm text-[#176B45]">{msg}</div>}
    <div className="space-y-3">
      {items.map((r:any)=> (
        <div key={r.id} className="rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><div className="font-medium text-[#18324B]">Agent: {r.agent_user_id}</div><div className="text-sm text-gray-500">Status: {r.status} · Cooperative: {r.cooperative_id}</div></div>
            <div className="flex gap-2">
              {r.status === "pending" && <button className="rounded bg-[#176B45] px-3 py-1.5 text-white" onClick={()=>act(r.id,true)}>Accept</button>}
              {["pending","active"].includes(r.status) && <button className="rounded bg-red-600 px-3 py-1.5 text-white" onClick={()=>act(r.id,false)}>{r.status==="pending"?"Reject":"Revoke"}</button>}
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-500">Permissions: {(r.permissions||[]).filter((p:any)=>p.is_granted).map((p:any)=>p.permission_key).join(", ") || "None granted yet"}</div>
        </div>
      ))}
      {!items.length && <div className="text-sm text-gray-500">No agent assignment requests.</div>}
    </div>
  </div>;
}
