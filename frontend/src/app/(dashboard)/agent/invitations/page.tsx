"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { agentManagementApi } from "@/lib/api";

export default function AgentInvitationsPage() {
  const { token, loading } = useDashboardAuth();
  const [items, setItems] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => { if (!token) return; const r:any = await agentManagementApi.listMyInvitations(token); setItems(r.data?.invitations ?? []); };
  useEffect(()=>{ load().catch(e=>setMsg(e.message)); },[token]);
  if (loading) return <div className="p-6">Loading…</div>;
  const act = async (id:string, accept:boolean) => {
    if (!token) return;
    try { accept ? await agentManagementApi.acceptInvitation(token,id) : await agentManagementApi.declineInvitation(token,id); setMsg(accept?"Invitation accepted. Pending cooperative approval.":"Invitation declined."); await load(); } catch(e:any){ setMsg(e.message); }
  };
  return <div className="space-y-4 p-4 md:p-6">
    <h1 className="text-2xl font-semibold text-[#18324B]">Agent Invitations</h1>
    {msg && <div className="rounded bg-[#F5F7F2] p-3 text-sm text-[#176B45]">{msg}</div>}
    {items.map((i:any)=> <div key={i.id} className="rounded-xl border bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
      <div><div className="font-medium text-[#18324B]">{i.full_name || i.email || i.phone_number || "Cooperative invitation"}</div><div className="text-sm text-gray-500">Status: {i.status} · Cooperative: {i.cooperative_id}</div>{i.message && <div className="text-sm text-gray-600 mt-1">{i.message}</div>}</div>
      <div className="flex gap-2">{i.status==="INVITED" && <><button className="rounded bg-[#176B45] px-3 py-1.5 text-white" onClick={()=>act(i.id,true)}>Accept</button><button className="rounded bg-red-600 px-3 py-1.5 text-white" onClick={()=>act(i.id,false)}>Decline</button></>}</div>
    </div>)}
    {!items.length && <div className="text-sm text-gray-500">No invitations.</div>}
  </div>;
}
