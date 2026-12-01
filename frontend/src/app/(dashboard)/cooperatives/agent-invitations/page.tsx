"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";
export default function Page(){
  const {token,loading}=useDashboardAuth("cooperative"); const [coop,setCoop]=useState<any>(null); const [items,setItems]=useState<any[]>([]); const [msg,setMsg]=useState("");
  const load=async()=>{ if(!token) return; const me:any=await cooperativeApi.getMe(token); const c=me.data?.cooperative; setCoop(c); if(c?.id){ const r:any=await agentManagementApi.listInvitations(token,c.id); setItems(r.data?.invitations??[]);} };
  useEffect(()=>{ load().catch(e=>setMsg(e.message)); },[token]); if(loading) return <div className="p-6">Loading…</div>;
  return <div className="p-4 md:p-6 space-y-4"><h1 className="text-2xl font-semibold text-[#18324B]">Agent Invitations</h1>{msg&&<div className="text-sm text-red-600">{msg}</div>}
    {items.map((i:any)=><div key={i.id} className="rounded border bg-white p-3 text-sm flex justify-between gap-2"><div><div className="font-medium">{i.full_name||i.email||i.phone_number}</div><div className="text-gray-500">{i.status}{i.expires_at?` · expires ${new Date(i.expires_at).toLocaleDateString()}`:""}</div></div><div className="flex gap-2">{i.status==="ACCEPTED_PENDING_APPROVAL"&&<button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.approveInvitation(token!,coop.id,i.id); await load();}}>Approve</button>}{["INVITED","ACCEPTED_PENDING_APPROVAL"].includes(i.status)&&<button className="rounded bg-[#E9A23B] px-2 py-1 text-white" onClick={async()=>{const reason=prompt("Reason")||undefined; await agentManagementApi.rejectInvitation(token!,coop.id,i.id,reason); await load();}}>Reject</button>}</div></div>)}
    {!items.length && <div className="text-sm text-gray-500">No invitations.</div>}
  </div>;
}
