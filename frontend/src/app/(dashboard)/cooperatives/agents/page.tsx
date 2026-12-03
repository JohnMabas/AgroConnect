"use client";

import { useState, useEffect } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, agentManagementApi } from "@/lib/api";

interface AgentInvitation {
  id: string;
  full_name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  status: string;
}

interface AgentApplication {
  id: string;
  agent_user_id: string;
  status: string;
}

interface AgentAssignment {
  id: string;
  agent_user_id: string;
  farmer_user_id: string;
  status: string;
}

interface AssistedRegistration {
  id: string;
  status: string;
  registration_data?: { full_name?: string | null } | null;
}

interface MemberData {
  farmer_user_id: string;
  status: string;
  farmer?: { display_name?: string | null };
}

interface CoopData {
  id: string;
  cooperative_name: string;
}

interface InviteForm {
  full_name: string;
  email: string;
  phone_number: string;
  message: string;
  responsibilities: string;
}

interface AssignForm {
  agent_user_id: string;
  farmer_user_ids: string;
  permissions: string;
  assignment_note: string;
}

const INITIAL_INVITE: InviteForm = {
  full_name: "",
  email: "",
  phone_number: "",
  message: "",
  responsibilities: "",
};

const INITIAL_ASSIGN: AssignForm = {
  agent_user_id: "",
  farmer_user_ids: "",
  permissions:
    "assist_profile,create_listings,upload_photos,update_inventory,view_offers,coordinate_collection,assist_delivery,general_support",
  assignment_note: "",
};

export default function CooperativeAgentsPage() {
  const { token, loading } = useDashboardAuth("cooperative");
  const [coop, setCoop] = useState<CoopData | null>(null);
  const [invitations, setInvitations] = useState<AgentInvitation[]>([]);
  const [applications, setApplications] = useState<AgentApplication[]>([]);
  const [assignments, setAssignments] = useState<AgentAssignment[]>([]);
  const [assisted, setAssisted] = useState<AssistedRegistration[]>([]);
  const [members, setMembers] = useState<MemberData[]>([]);
  const [form, setForm] = useState<InviteForm>(INITIAL_INVITE);
  const [assign, setAssign] = useState<AssignForm>(INITIAL_ASSIGN);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    async function init() {
      const me = await cooperativeApi.getMe(token!);
      const c = (me as { data: { cooperative: CoopData } }).data?.cooperative;
      setCoop(c);
      if (!c?.id) return;
      const [i, a, asg, ar, m] = await Promise.allSettled([
        agentManagementApi.listInvitations(token!, c.id),
        agentManagementApi.listApplications(token!, c.id),
        agentManagementApi.listAssignments(token!, c.id),
        agentManagementApi.listAssistedRegistrations(token!, c.id),
        cooperativeApi.getMembers(token!, c.id),
      ]);
      if (i.status === "fulfilled")
        setInvitations(
          (i.value as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? [],
        );
      if (a.status === "fulfilled")
        setApplications(
          (a.value as { data: { applications: AgentApplication[] } }).data?.applications ?? [],
        );
      if (asg.status === "fulfilled")
        setAssignments(
          (asg.value as { data: { assignments: AgentAssignment[] } }).data?.assignments ?? [],
        );
      if (ar.status === "fulfilled")
        setAssisted(
          (ar.value as { data: { registrations: AssistedRegistration[] } }).data?.registrations ??
            [],
        );
      if (m.status === "fulfilled") {
        const all = (m.value as { data: { memberships: MemberData[] } }).data?.memberships ?? [];
        setMembers(all.filter((x) => x.status === "active"));
      }
    }
    void init();
  }, [token]);

  async function reloadAll(coopId: string) {
    if (!token) return;
    const [i, a, asg, ar] = await Promise.allSettled([
      agentManagementApi.listInvitations(token, coopId),
      agentManagementApi.listApplications(token, coopId),
      agentManagementApi.listAssignments(token, coopId),
      agentManagementApi.listAssistedRegistrations(token, coopId),
    ]);
    if (i.status === "fulfilled")
      setInvitations(
        (i.value as { data: { invitations: AgentInvitation[] } }).data?.invitations ?? [],
      );
    if (a.status === "fulfilled")
      setApplications(
        (a.value as { data: { applications: AgentApplication[] } }).data?.applications ?? [],
      );
    if (asg.status === "fulfilled")
      setAssignments(
        (asg.value as { data: { assignments: AgentAssignment[] } }).data?.assignments ?? [],
      );
    if (ar.status === "fulfilled")
      setAssisted(
        (ar.value as { data: { registrations: AssistedRegistration[] } }).data?.registrations ?? [],
      );
  }

  if (loading) return <div className="p-6 text-sm text-deep-navy/60">Loading…</div>;
  if (!coop) return <div className="p-6 text-sm text-deep-navy/60">No cooperative found.</div>;

  const invite = async () => {
    if (!token) return;
    setMsg("");
    try {
      await agentManagementApi.inviteAgent(token, coop.id, { ...form, expires_in_days: 7 });
      setForm(INITIAL_INVITE);
      await reloadAll(coop.id);
      setMsg("Invitation sent.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to invite.");
    }
  };

  const doAssign = async () => {
    if (!token) return;
    setMsg("");
    try {
      await agentManagementApi.assignFarmers(token, coop.id, {
        agent_user_id: assign.agent_user_id,
        farmer_user_ids: assign.farmer_user_ids
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        permissions: assign.permissions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        assignment_note: assign.assignment_note,
      });
      await reloadAll(coop.id);
      setMsg("Assignment submitted. Farmer consent is required.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to assign.");
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Agent Management</h1>
      {msg && (
        <div className="rounded-xl bg-agro-green/10 p-3 text-sm text-agro-green">{msg}</div>
      )}

      {/* Invite form */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Invite Agent</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {(["full_name", "email", "phone_number", "responsibilities"] as const).map((k) => (
            <input
              key={k}
              className="rounded-lg border border-deep-navy/20 p-2 text-sm"
              placeholder={k.replaceAll("_", " ")}
              value={form[k]}
              onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
            />
          ))}
          <textarea
            className="rounded-lg border border-deep-navy/20 p-2 text-sm md:col-span-2"
            placeholder="message"
            value={form.message}
            onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          />
        </div>
        <button
          className="mt-3 rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white"
          onClick={() => void invite()}
        >
          Send Invite
        </button>
      </section>

      {/* Invitations */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Invitations</h2>
        <div className="space-y-2">
          {invitations.map((i) => (
            <div
              key={i.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-deep-navy/8 p-2 text-sm"
            >
              <div>
                <div className="font-medium text-deep-navy">
                  {i.full_name ?? i.email ?? i.phone_number}
                </div>
                <div className="text-deep-navy/60">{i.status}</div>
              </div>
              <div className="flex gap-2">
                {i.status === "ACCEPTED_PENDING_APPROVAL" && (
                  <button
                    className="rounded-full bg-agro-green px-3 py-1 text-sm font-semibold text-white"
                    onClick={async () => {
                      await agentManagementApi.approveInvitation(token!, coop.id, i.id);
                      await reloadAll(coop.id);
                    }}
                  >
                    Approve
                  </button>
                )}
                {["INVITED", "ACCEPTED_PENDING_APPROVAL"].includes(i.status) && (
                  <button
                    className="rounded-full bg-harvest-gold px-3 py-1 text-sm font-semibold text-white"
                    onClick={async () => {
                      const reason = window.prompt("Reason (optional)") ?? undefined;
                      await agentManagementApi.rejectInvitation(token!, coop.id, i.id, reason);
                      await reloadAll(coop.id);
                    }}
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
          {!invitations.length && (
            <div className="text-sm text-deep-navy/60">No invitations.</div>
          )}
        </div>
      </section>

      {/* Applications */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Agent Applications</h2>
        {applications.map((a) => (
          <div
            key={a.id}
            className="flex items-center justify-between rounded-lg border border-deep-navy/8 p-2 text-sm"
          >
            <div>
              <div className="font-medium text-deep-navy">{a.agent_user_id}</div>
              <div className="text-deep-navy/60">{a.status}</div>
            </div>
            {a.status === "PENDING" && (
              <div className="flex gap-2">
                <button
                  className="rounded-full bg-agro-green px-3 py-1 text-sm font-semibold text-white"
                  onClick={async () => {
                    await agentManagementApi.reviewApplication(token!, coop.id, a.id, true);
                    await reloadAll(coop.id);
                  }}
                >
                  Approve
                </button>
                <button
                  className="rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white"
                  onClick={async () => {
                    const reason = window.prompt("Reason (optional)") ?? undefined;
                    await agentManagementApi.reviewApplication(
                      token!,
                      coop.id,
                      a.id,
                      false,
                      reason,
                    );
                    await reloadAll(coop.id);
                  }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
        {!applications.length && (
          <div className="text-sm text-deep-navy/60">No applications.</div>
        )}
      </section>

      {/* Assign farmer to agent */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Assign Farmer to Agent</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            className="rounded-lg border border-deep-navy/20 p-2 text-sm"
            placeholder="agent user id"
            value={assign.agent_user_id}
            onChange={(e) => setAssign((a) => ({ ...a, agent_user_id: e.target.value }))}
          />
          <select
            className="rounded-lg border border-deep-navy/20 p-2 text-sm"
            value=""
            onChange={(e) => {
              const id = e.target.value;
              if (!id) return;
              const existing = new Set(
                assign.farmer_user_ids
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              );
              existing.add(id);
              setAssign((a) => ({ ...a, farmer_user_ids: Array.from(existing).join(",") }));
            }}
          >
            <option value="">Select active cooperative farmer</option>
            {members.map((m) => (
              <option key={m.farmer_user_id} value={m.farmer_user_id}>
                {m.farmer?.display_name ?? m.farmer_user_id} ({m.farmer_user_id.slice(0, 8)})
              </option>
            ))}
          </select>
          <input
            className="rounded-lg border border-deep-navy/20 p-2 text-sm"
            placeholder="farmer user ids, comma separated"
            value={assign.farmer_user_ids}
            onChange={(e) => setAssign((a) => ({ ...a, farmer_user_ids: e.target.value }))}
          />
          <input
            className="rounded-lg border border-deep-navy/20 p-2 text-sm md:col-span-2"
            placeholder="permissions, comma separated"
            value={assign.permissions}
            onChange={(e) => setAssign((a) => ({ ...a, permissions: e.target.value }))}
          />
          <div className="text-xs text-deep-navy/50 md:col-span-2">
            Assignment stays pending until farmer gives consent.
          </div>
          <textarea
            className="rounded-lg border border-deep-navy/20 p-2 text-sm md:col-span-2"
            placeholder="assignment note"
            value={assign.assignment_note}
            onChange={(e) => setAssign((a) => ({ ...a, assignment_note: e.target.value }))}
          />
        </div>
        <button
          className="mt-3 rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white"
          onClick={() => void doAssign()}
        >
          Assign
        </button>
      </section>

      {/* Assignments */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Assignments</h2>
        {assignments.map((a) => (
          <div key={a.id} className="rounded-lg border border-deep-navy/8 p-2 text-sm">
            <div className="font-medium text-deep-navy">
              Agent {a.agent_user_id} → Farmer {a.farmer_user_id}
            </div>
            <div className="text-deep-navy/60">{a.status}</div>
          </div>
        ))}
        {!assignments.length && (
          <div className="text-sm text-deep-navy/60">No assignments.</div>
        )}
      </section>

      {/* Assisted registrations */}
      <section className="rounded-xl border border-deep-navy/10 bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold text-deep-navy">Assisted Farmer Registrations</h2>
        {assisted.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between rounded-lg border border-deep-navy/8 p-2 text-sm"
          >
            <div>
              <div className="font-medium text-deep-navy">
                {r.registration_data?.full_name ?? r.id}
              </div>
              <div className="text-deep-navy/60">{r.status}</div>
            </div>
            {r.status === "PENDING_REVIEW" && (
              <div className="flex gap-2">
                <button
                  className="rounded-full bg-agro-green px-3 py-1 text-sm font-semibold text-white"
                  onClick={async () => {
                    await agentManagementApi.reviewAssistedRegistration(
                      token!,
                      coop.id,
                      r.id,
                      true,
                    );
                    await reloadAll(coop.id);
                  }}
                >
                  Approve
                </button>
                <button
                  className="rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white"
                  onClick={async () => {
                    const notes = window.prompt("Notes (optional)") ?? undefined;
                    await agentManagementApi.reviewAssistedRegistration(
                      token!,
                      coop.id,
                      r.id,
                      false,
                      notes,
                    );
                    await reloadAll(coop.id);
                  }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
        {!assisted.length && (
          <div className="text-sm text-deep-navy/60">No assisted registrations.</div>
        )}
      </section>
    </div>
  );
}
