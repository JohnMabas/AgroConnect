"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";
export default function CoopAssignmentsPage(){
  const {token,loading}=useDashboardAuth("cooperative"); const [coop,setCoop]=useState<any>(null); const [items,setItems]=useState<any[]>([]);
  useEffect(()=>{ if(!token) return; (async()=>{ const me:any=await cooperativeApi.getMe(token); const c=me.data?.cooperative; setCoop(c); if(c?.id){ const r:any=await agentManagementApi.listAssignments(token,c.id); setItems(r.data?.assignments??[]);} })(); },[token]);
  if(loading) return <div className="p-6">Loading…</div>;
  return <div className="p-4 md:p-6 space-y-4"><h1 className="text-2xl font-semibold text-[#18324B]">Assigned Farmers</h1>
    {items.map((a:any)=><div key={a.id} className="rounded border bg-white p-3 text-sm"><div className="font-medium">Agent {a.agent_user_id} → Farmer {a.farmer_user_id}</div><div className="text-gray-500">Status: {a.status} · Consent: {a.consent_method} · Required: {String(a.consent_required ?? true)}</div></div>)}
    {!items.length && <div className="text-sm text-gray-500">No assignments.</div>}
  </div>;
}
