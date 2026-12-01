"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

export default function CooperativeAgentsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [coop, setCoop] = useState<any>(null);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [assisted, setAssisted] = useState<any[]>([]);
  const [form, setForm] = useState({ full_name: "", email: "", phone_number: "", message: "", responsibilities: "" });
  const [members, setMembers] = useState<any[]>([]);
  const [assign, setAssign] = useState({ agent_user_id: "", farmer_user_ids: "", permissions: "assist_profile,create_listings,upload_photos,update_inventory,view_offers,coordinate_collection,assist_delivery,general_support", assignment_note: "" });
  const [msg, setMsg] = useState("");

  const load = async (t: string, coopId: string) => {
    const [i, a, asg, ar, m] = await Promise.all([
      agentManagementApi.listInvitations(t, coopId),
      agentManagementApi.listApplications(t, coopId),
      agentManagementApi.listAssignments(t, coopId),
      agentManagementApi.listAssistedRegistrations(t, coopId),
      cooperativeApi.getMembers(t, coopId),
    ]);
    setInvitations((i as any).data?.invitations ?? []);
    setApplications((a as any).data?.applications ?? []);
    setAssignments((asg as any).data?.assignments ?? []);
    setAssisted((ar as any).data?.registrations ?? []);
    setMembers(((m as any).data?.memberships ?? []).filter((x:any)=>x.status==="active"));
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      const me: any = await cooperativeApi.getMe(token);
      const c = me.data?.cooperative;
      setCoop(c);
      if (c?.id) await load(token, c.id);
    })().catch((e) => setMsg(e.message));
  }, [token]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!coop) return <div className="p-6">No cooperative found.</div>;

  const invite = async () => {
    if (!token) return;
    setMsg("");
    await agentManagementApi.inviteAgent(token, coop.id, { ...form, expires_in_days: 7 });
    setForm({ full_name: "", email: "", phone_number: "", message: "", responsibilities: "" });
    await load(token, coop.id);
    setMsg("Invitation sent.");
  };

  const doAssign = async () => {
    if (!token) return;
    setMsg("");
    await agentManagementApi.assignFarmers(token, coop.id, {
      agent_user_id: assign.agent_user_id,
      farmer_user_ids: assign.farmer_user_ids.split(",").map(s => s.trim()).filter(Boolean),
      permissions: assign.permissions.split(",").map(s => s.trim()).filter(Boolean),
      assignment_note: assign.assignment_note,
    });
    await load(token, coop.id);
    setMsg("Assignment submitted. Farmer consent is required.");
  };

  return <div className="space-y-6 p-4 md:p-6">
    <h1 className="text-2xl font-semibold text-[#18324B]">Agent Management</h1>
    {msg && <div className="rounded-md bg-[#F5F7F2] p-3 text-sm text-[#176B45]">{msg}</div>}

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Invite Agent</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {(["full_name","email","phone_number","responsibilities"] as const).map(k => (
          <input key={k} className="rounded border p-2" placeholder={k.replaceAll("_"," ")} value={(form as any)[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
        ))}
        <textarea className="rounded border p-2 md:col-span-2" placeholder="message" value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/>
      </div>
      <button className="mt-3 rounded bg-[#176B45] px-4 py-2 text-white" onClick={invite}>Send Invite</button>
    </section>

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Invitations</h2>
      <div className="space-y-2">
        {invitations.map((i:any)=> <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-sm">
          <div><div className="font-medium">{i.full_name || i.email || i.phone_number}</div><div className="text-gray-500">{i.status}</div></div>
          <div className="flex gap-2">
            {i.status==="ACCEPTED_PENDING_APPROVAL" && <button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.approveInvitation(token!, coop.id, i.id); await load(token!, coop.id);}}>Approve</button>}
            {["INVITED","ACCEPTED_PENDING_APPROVAL"].includes(i.status) && <button className="rounded bg-[#E9A23B] px-2 py-1 text-white" onClick={async()=>{const reason=prompt("Reason")||undefined; await agentManagementApi.rejectInvitation(token!, coop.id, i.id, reason); await load(token!, coop.id);}}>Reject</button>}
          </div>
        </div>)}
        {!invitations.length && <div className="text-sm text-gray-500">No invitations.</div>}
      </div>
    </section>

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Agent Applications</h2>
      {applications.map((a:any)=> <div key={a.id} className="flex items-center justify-between rounded border p-2 text-sm">
        <div><div className="font-medium">{a.agent_user_id}</div><div className="text-gray-500">{a.status}</div></div>
        {a.status==="PENDING" && <div className="flex gap-2">
          <button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.reviewApplication(token!, coop.id, a.id, true); await load(token!, coop.id);}}>Approve</button>
          <button className="rounded bg-red-600 px-2 py-1 text-white" onClick={async()=>{const reason=prompt("Reason")||undefined; await agentManagementApi.reviewApplication(token!, coop.id, a.id, false, reason); await load(token!, coop.id);}}>Reject</button>
        </div>}
      </div>)}
      {!applications.length && <div className="text-sm text-gray-500">No applications.</div>}
    </section>

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Assign Farmer to Agent</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <input className="rounded border p-2" placeholder="agent user id" value={assign.agent_user_id} onChange={e=>setAssign({...assign,agent_user_id:e.target.value})}/>
        <select className="rounded border p-2" value="" onChange={e=>{ const id=e.target.value; if(!id) return; const set=new Set(assign.farmer_user_ids.split(',').map(s=>s.trim()).filter(Boolean)); set.add(id); setAssign({...assign,farmer_user_ids:Array.from(set).join(',')}); }}>
          <option value="">Select active cooperative farmer</option>
          {members.map((m:any)=><option key={m.farmer_user_id} value={m.farmer_user_id}>{m.farmer?.display_name || m.farmer_user_id} ({m.farmer_user_id.slice(0,8)})</option>)}
        </select>
        <input className="rounded border p-2" placeholder="farmer user ids, comma separated" value={assign.farmer_user_ids} onChange={e=>setAssign({...assign,farmer_user_ids:e.target.value})}/>
        <input className="rounded border p-2 md:col-span-2" placeholder="permissions comma separated" value={assign.permissions} onChange={e=>setAssign({...assign,permissions:e.target.value})}/>
        <div className="md:col-span-2 text-xs text-gray-500">No response does not grant access. Assignment stays pending until farmer consent.</div>
        <textarea className="rounded border p-2 md:col-span-2" placeholder="assignment note" value={assign.assignment_note} onChange={e=>setAssign({...assign,assignment_note:e.target.value})}/>
      </div>
      <p className="mt-2 text-xs text-gray-500">Cooperative assignment does not grant access until farmer consent is recorded.</p>
      <button className="mt-3 rounded bg-[#176B45] px-4 py-2 text-white" onClick={doAssign}>Assign</button>
    </section>

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Assignments</h2>
      {assignments.map((a:any)=> <div key={a.id} className="rounded border p-2 text-sm"><div className="font-medium">Agent {a.agent_user_id} → Farmer {a.farmer_user_id}</div><div className="text-gray-500">{a.status}</div></div>)}
      {!assignments.length && <div className="text-sm text-gray-500">No assignments.</div>}
    </section>

    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <h2 className="mb-3 font-semibold text-[#18324B]">Assisted Farmer Registrations</h2>
      {assisted.map((r:any)=> <div key={r.id} className="flex items-center justify-between rounded border p-2 text-sm">
        <div><div className="font-medium">{r.registration_data?.full_name || r.id}</div><div className="text-gray-500">{r.status}</div></div>
        {r.status==="PENDING_REVIEW" && <div className="flex gap-2">
          <button className="rounded bg-[#176B45] px-2 py-1 text-white" onClick={async()=>{await agentManagementApi.reviewAssistedRegistration(token!, coop.id, r.id, true); await load(token!, coop.id);}}>Approve</button>
          <button className="rounded bg-red-600 px-2 py-1 text-white" onClick={async()=>{const notes=prompt("Notes")||undefined; await agentManagementApi.reviewAssistedRegistration(token!, coop.id, r.id, false, notes); await load(token!, coop.id);}}>Reject</button>
        </div>}
      </div>)}
      {!assisted.length && <div className="text-sm text-gray-500">No assisted registrations.</div>}
    </section>
  </div>;
}
