"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";
export default function Page(){
  const {token,loading}=useDashboardAuth("cooperative"); const [coop,setCoop]=useState<any>(null); const [items,setItems]=useState<any[]>([]); const [msg,setMsg]=useState("");
  const load=async()=>{ if(!token) return; const me:any=await cooperativeApi.getMe(token); const c=me.data?.cooperative; setCoop(c); if(c?.id){ const r:any=await agentManagementApi.listApplications(token,c.id); setItems(r.data?.applications??[]);} };
  useEffect(()=>{ load().catch(e=>setMsg(e.message)); },[token]); if(loading) return <div className="p-6">Loading…</div>;
  return <div className="p-4 md:p-6 space-y-4"><h1 className="text-2xl font-semibold text-[#18324B]">Agent Applications</h1>{msg&&<div className="text-sm text-red-600">{msg}</div>}
    {items.map((a:any)=><div key={a.id} className="rounded border bg-white p-3 text-sm flex justify-between gap-2"><div><div className="font-medium">{a.agent_user_id}</div><div className="text-gray-500">{a.status}</div>{a.message&&<div className="text-gray-600">{a.message}</div>}</div>{a.status==="PENDING"&&<div className="flex gap-2"><button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.reviewApplication(token!,coop.id,a.id,true); await load();}}>Approve</button><button className="rounded bg-red-600 px-2 py-1 text-white" onClick={async()=>{const reason=prompt("Reason")||undefined; await agentManagementApi.reviewApplication(token!,coop.id,a.id,false,reason); await load();}}>Reject</button></div>}</div>)}
    {!items.length && <div className="text-sm text-gray-500">No applications.</div>}
  </div>;
}
