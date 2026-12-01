"use client";
import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { agentApi, agentManagementApi } from "@/lib/api";

export default function AssistedRegistrationPage() {
  const { token, loading } = useDashboardAuth("cooperative_agent");
  const [coopId, setCoopId] = useState("");
  const [msg, setMsg] = useState("");
  const [f, setF] = useState<any>({ full_name:"", phone_number:"", email:"", phone_ownership:"none", village:"", community:"", ward:"", local_government_area:"", state_or_region:"Plateau", country:"Nigeria", main_crops:"", preferred_language:"en", requires_assisted_support:true, registration_method:"agent_assisted", consent_confirmed:false, consent_statement:"" });

  useEffect(()=>{ if(!token) return; (async()=>{ const a:any = await agentApi.getAssignments(token); const first=a.data?.assignments?.[0]; if(first?.cooperative_id) setCoopId(first.cooperative_id); })().catch(()=>{}); },[token]);
  if (loading) return <div className="p-6">Loading…</div>;

  const submit = async () => {
    if (!token || !coopId) { setMsg("No active cooperative assignment found."); return; }
    try {
      await agentManagementApi.submitAssistedRegistration(token, coopId, {
        ...f,
        main_crops: f.main_crops.split(",").map((s:string)=>s.trim()).filter(Boolean),
        consent_confirmed: !!f.consent_confirmed,
      });
      setMsg("Submitted for cooperative review. No fake contact details were created.");
    } catch (e:any) { setMsg(e.message); }
  };

  const set = (k:string,v:any)=>setF((p:any)=>({...p,[k]:v}));
  return <div className="space-y-4 p-4 md:p-6">
    <h1 className="text-2xl font-semibold text-[#18324B]">Assisted Farmer Registration</h1>
    <p className="text-sm text-gray-600">Register farmers without phones/email. Farmer owns the account; agent only assists.</p>
    {msg && <div className="rounded bg-[#F5F7F2] p-3 text-sm text-[#176B45]">{msg}</div>}
    <div className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-2">
      {["full_name","phone_number","email","village","community","ward","local_government_area","state_or_region","preferred_language","main_crops"].map(k=>(
        <input key={k} className="rounded border p-2" placeholder={k.replaceAll("_"," ")} value={f[k]||""} onChange={e=>set(k,e.target.value)} />
      ))}
      <select className="rounded border p-2" value={f.phone_ownership} onChange={e=>set("phone_ownership",e.target.value)}>
        <option value="none">No phone</option><option value="shared_family">Shared family phone</option><option value="personal">Personal phone</option>
      </select>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.requires_assisted_support} onChange={e=>set("requires_assisted_support",e.target.checked)} />Requires assisted support</label>
      <textarea className="rounded border p-2 md:col-span-2" placeholder="Consent statement / what was explained" value={f.consent_statement} onChange={e=>set("consent_statement",e.target.value)} />
      <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={!!f.consent_confirmed} onChange={e=>set("consent_confirmed",e.target.checked)} />I confirm the farmer freely agreed and understood the registration.</label>
    </div>
    <button className="rounded bg-[#176B45] px-4 py-2 text-white" onClick={submit}>Submit for Cooperative Review</button>
  </div>;
}
