"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";
export default function Page(){
  const {token,loading}=useDashboardAuth("cooperative"); const [coop,setCoop]=useState<any>(null); const [items,setItems]=useState<any[]>([]);
  const load=async()=>{ if(!token) return; const me:any=await cooperativeApi.getMe(token); const c=me.data?.cooperative; setCoop(c); if(c?.id){ const r:any=await agentManagementApi.listAssistedRegistrations(token,c.id); setItems(r.data?.registrations??[]);} };
  useEffect(()=>{ load(); },[token]); if(loading) return <div className="p-6">Loading…</div>;
  return <div className="p-4 md:p-6 space-y-4"><h1 className="text-2xl font-semibold text-[#18324B]">Assisted Farmer Registrations</h1>
    {items.map((r:any)=><div key={r.id} className="rounded border bg-white p-3 text-sm flex justify-between gap-2"><div><div className="font-medium">{r.registration_data?.full_name||r.id}</div><div className="text-gray-500">{r.status} · agent {r.agent_user_id.slice(0,8)}</div></div>{r.status==="PENDING_REVIEW"&&<div className="flex gap-2"><button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.reviewAssistedRegistration(token!,coop.id,r.id,true); await load();}}>Approve</button><button className="rounded bg-red-600 px-2 py-1 text-white" onClick={async()=>{const notes=prompt("Notes")||undefined; await agentManagementApi.reviewAssistedRegistration(token!,coop.id,r.id,false,notes); await load();}}>Reject</button></div>}</div>)}
    {!items.length && <div className="text-sm text-gray-500">No assisted registrations.</div>}
  </div>;
}
