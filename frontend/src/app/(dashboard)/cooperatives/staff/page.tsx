"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeStaffApi,
  type CooperativeStaffMember,
  type CooperativeStaffRole,
  type CooperativeStaffStatus,
  type StaffPagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

// ─── Static data ──────────────────────────────────────────────────────────────

const ROLE_LABEL: Record<CooperativeStaffRole, string> = {
  cooperative_admin: "Cooperative Admin",
  farmer_registration_officer: "Farmer Registration Officer",
  produce_inventory_officer: "Produce & Inventory Officer",
  sales_marketplace_officer: "Sales & Marketplace Officer",
  finance_officer: "Finance Officer",
  delivery_officer: "Delivery Officer",
};

const STATUS_LABEL: Record<CooperativeStaffStatus, string> = {
  pending_invitation: "Pending Invitation",
  active: "Active",
  suspended: "Suspended",
  deactivated: "Deactivated",
};

const STATUS_STYLE: Record<CooperativeStaffStatus, string> = {
  pending_invitation: "bg-amber-100 text-amber-700",
  active: "bg-green-100 text-green-700",
  suspended: "bg-gray-200 text-gray-600",
  deactivated: "bg-red-100 text-red-500",
};

// ─── Confirm dialog ───────────────────────────────────────────────────────────

interface ConfirmDialogProps {
  title: string;
  description: string;
  requireReason?: boolean;
  reasonLabel?: string;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
  confirmLabel?: string;
  confirmVariant?: "danger" | "primary";
  submitting: boolean;
}

function ConfirmDialog({
  title,
  description,
  requireReason,
  reasonLabel = "Reason",
  onConfirm,
  onCancel,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  submitting,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h3 className="mb-2 font-heading text-lg font-semibold text-deep-navy">{title}</h3>
        <p className="mb-4 text-sm text-deep-navy/70">{description}</p>
        {requireReason && (
          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-deep-navy/80">{reasonLabel}</label>
            <textarea
              className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason..."
            />
          </div>
        )}
        <div className="flex gap-3 justify-end">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            onClick={() => onConfirm(reason || undefined)}
            loading={submitting}
            disabled={requireReason && reason.trim().length < 1}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Invite form ──────────────────────────────────────────────────────────────

interface InviteFormProps {
  onInvited: (token: string, staff: CooperativeStaffMember) => void;
  onCancel: () => void;
  coopId: string;
  token: string;
}

function InviteForm({ onInvited, onCancel, coopId, token }: InviteFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<CooperativeStaffRole>("farmer_registration_officer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!fullName.trim()) { setError("Full name is required."); return; }
    if (!email.trim() && !phone.trim()) { setError("At least one of email or phone number is required."); return; }

    setSubmitting(true);
    try {
      const res = await cooperativeStaffApi.inviteStaff(
        coopId,
        { full_name: fullName.trim(), email: email.trim() || undefined, phone_number: phone.trim() || undefined, staff_role: role },
        token,
      );
      onInvited(res.data.invitation_token, res.data.staff);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Failed to send invitation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-deep-navy/10 bg-soft-bg p-5 mb-6">
      <h3 className="mb-4 font-heading text-base font-semibold text-deep-navy">Invite Staff Member</h3>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-deep-navy/80">Full Name *</label>
          <input
            className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
            value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Amina Ibrahim" required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-deep-navy/80">Email</label>
          <input
            type="email"
            className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@example.com"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-deep-navy/80">Phone Number</label>
          <input
            className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
            value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234..."
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-deep-navy/80">Role *</label>
          <select
            className="w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
            value={role} onChange={(e) => setRole(e.target.value as CooperativeStaffRole)}
          >
            {(Object.entries(ROLE_LABEL) as [CooperativeStaffRole, string][]).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 flex gap-3 justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" loading={submitting}>Send Invitation</Button>
        </div>
      </form>
    </div>
  );
}

// ─── Token reveal ─────────────────────────────────────────────────────────────

function TokenReveal({ token, staffName, onDone }: { token: string; staffName: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard.writeText(token).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 mb-6">
      <div className="flex items-start gap-3">
        <span className="text-2xl">⚠️</span>
        <div className="flex-1">
          <p className="font-semibold text-amber-800 mb-1">Share this invitation token with {staffName}</p>
          <p className="text-sm text-amber-700 mb-3">This token will <strong>not</strong> be shown again. It expires in 72 hours and can only be used once.</p>
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-deep-navy break-all">
            <span className="flex-1">{token}</span>
            <button
              onClick={copy}
              className="ml-2 shrink-0 rounded px-2 py-1 text-xs font-semibold text-agro-green hover:bg-agro-green/10"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <p className="mt-3 text-sm text-amber-700">
            The staff member should visit: <strong>/cooperatives/staff/accept-invitation?token=…</strong> after logging in.
          </p>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button variant="outline" size="sm" onClick={onDone}>I have shared the token</Button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function CooperativeStaffPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [staff, setStaff] = useState<CooperativeStaffMember[]>([]);
  const [pagination, setPagination] = useState<StaffPagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Invite panel
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [invitedToken, setInvitedToken] = useState<{ token: string; name: string } | null>(null);

  // Confirm dialogs
  type DialogType = { type: "suspend" | "deactivate" | "cancel_invitation" | "reactivate"; staffId: string; name: string };
  const [dialog, setDialog] = useState<DialogType | null>(null);
  const [dialogSubmitting, setDialogSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  // Load cooperative ID first
  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const data = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(data?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load your cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setLoading(true);
    setError("");
    cooperativeStaffApi.listStaff(
      coopId,
      { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined },
      token,
    ).then((res) => {
      setStaff(res.data.staff);
      setPagination(res.data.pagination);
    }).catch((err: { message?: string; status?: number }) => {
      if (err.status === 403 || err.status === 404) setError("Your cooperative must be approved to manage staff.");
      else setError(err.message ?? "Failed to load staff.");
    }).finally(() => setLoading(false));
  }, [token, coopId, currentPage, debouncedSearch, statusFilter]);

  async function handleDialogConfirm(reason?: string) {
    if (!dialog || !token || !coopId) return;
    setDialogSubmitting(true);
    setActionError("");
    try {
      if (dialog.type === "suspend") {
        await cooperativeStaffApi.suspendStaff(coopId, dialog.staffId, reason ?? "", token);
      } else if (dialog.type === "deactivate") {
        await cooperativeStaffApi.deactivateStaff(coopId, dialog.staffId, reason, token);
      } else if (dialog.type === "cancel_invitation") {
        await cooperativeStaffApi.cancelInvitation(coopId, dialog.staffId, token);
      } else if (dialog.type === "reactivate") {
        await cooperativeStaffApi.reactivateStaff(coopId, dialog.staffId, token);
      }
      setDialog(null);
      // Refresh list
      const res = await cooperativeStaffApi.listStaff(coopId, { page: currentPage, limit: 20, search: debouncedSearch || undefined, status: statusFilter || undefined }, token);
      setStaff(res.data.staff);
      setPagination(res.data.pagination);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setActionError(e.message ?? "Action failed.");
    } finally {
      setDialogSubmitting(false);
    }
  }

  if (authLoading) {
    return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  }
  if (authError) {
    return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-deep-navy">Staff Management</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Invite and manage your cooperative's staff members.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/cooperatives/staff/audit">
            <Button variant="outline" size="sm">Audit Log</Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => { setShowInviteForm(true); setInvitedToken(null); }}>
            + Invite Staff
          </Button>
        </div>
      </div>

      {/* Token reveal after invite */}
      {invitedToken && (
        <TokenReveal
          token={invitedToken.token}
          staffName={invitedToken.name}
          onDone={() => setInvitedToken(null)}
        />
      )}

      {/* Invite form */}
      {showInviteForm && !invitedToken && coopId && token && (
        <InviteForm
          coopId={coopId}
          token={token}
          onCancel={() => setShowInviteForm(false)}
          onInvited={(rawToken, s) => {
            setShowInviteForm(false);
            setInvitedToken({ token: rawToken, name: s.full_name });
            setStaff((prev) => [s, ...prev]);
          }}
        />
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="flex-1 rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          placeholder="Search by name, email or phone…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
        />
        <select
          className="rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending_invitation">Pending Invitation</option>
          <option value="suspended">Suspended</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </div>

      {/* Action error */}
      {actionError && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="rounded-xl bg-red-50 px-5 py-4 text-sm text-red-700">{error}</div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-soft-bg animate-pulse" />
          ))}
        </div>
      )}

      {/* Table */}
      {!loading && !error && (
        <>
          {staff.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
              <p className="text-sm text-deep-navy/50">No staff members yet. Use the Invite Staff button to get started.</p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-hidden rounded-xl border border-deep-navy/10">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Contact</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Date Added</th>
                      <th className="px-5 py-3">Last Login</th>
                      <th className="px-5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-navy/5 bg-white">
                    {staff.map((s) => (
                      <tr key={s.id} className="hover:bg-soft-bg/50 transition-colors">
                        <td className="px-5 py-3 font-medium text-deep-navy">{s.full_name}</td>
                        <td className="px-5 py-3 text-deep-navy/70">{s.email ?? s.phone_number ?? "—"}</td>
                        <td className="px-5 py-3 text-deep-navy/70">{ROLE_LABEL[s.staff_role]}</td>
                        <td className="px-5 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[s.status]}`}>
                            {STATUS_LABEL[s.status]}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-deep-navy/60">{new Date(s.created_at).toLocaleDateString()}</td>
                        <td className="px-5 py-3 text-deep-navy/60">{s.last_login_at ? new Date(s.last_login_at).toLocaleDateString() : "—"}</td>
                        <td className="px-5 py-3">
                          <StaffActions staff={s} onAction={setDialog} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {staff.map((s) => (
                  <div key={s.id} className="rounded-xl border border-deep-navy/10 bg-white p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="font-semibold text-deep-navy">{s.full_name}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[s.status]}`}>
                        {STATUS_LABEL[s.status]}
                      </span>
                    </div>
                    <p className="text-xs text-deep-navy/60 mb-1">{s.email ?? s.phone_number ?? "No contact"}</p>
                    <p className="text-xs text-deep-navy/60 mb-3">{ROLE_LABEL[s.staff_role]}</p>
                    <StaffActions staff={s} onAction={setDialog} />
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {pagination.total_pages > 1 && (
                <div className="mt-6 flex items-center justify-between text-sm text-deep-navy/60">
                  <span>Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => setCurrentPage((p) => p - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={pagination.page >= pagination.total_pages} onClick={() => setCurrentPage((p) => p + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Confirm dialog */}
      {dialog && (
        <ConfirmDialog
          title={
            dialog.type === "suspend" ? `Suspend ${dialog.name}?` :
            dialog.type === "deactivate" ? `Deactivate ${dialog.name}?` :
            dialog.type === "cancel_invitation" ? "Cancel Invitation?" :
            `Reactivate ${dialog.name}?`
          }
          description={
            dialog.type === "suspend" ? "This will immediately revoke their access. You can reactivate them later." :
            dialog.type === "deactivate" ? "This will permanently remove their access. Historical activity is preserved." :
            dialog.type === "cancel_invitation" ? "The invitation link will no longer be valid." :
            "This will restore their access to the cooperative."
          }
          requireReason={dialog.type === "suspend"}
          reasonLabel="Reason for suspension"
          confirmLabel={
            dialog.type === "suspend" ? "Suspend" :
            dialog.type === "deactivate" ? "Deactivate" :
            dialog.type === "cancel_invitation" ? "Cancel Invitation" :
            "Reactivate"
          }
          confirmVariant={dialog.type === "reactivate" ? "primary" : "danger"}
          onConfirm={handleDialogConfirm}
          onCancel={() => setDialog(null)}
          submitting={dialogSubmitting}
        />
      )}
    </div>
  );
}

function StaffActions({
  staff,
  onAction,
}: {
  staff: CooperativeStaffMember;
  onAction: (d: { type: "suspend" | "deactivate" | "cancel_invitation" | "reactivate"; staffId: string; name: string }) => void;
}) {
  if (staff.status === "pending_invitation") {
    return (
      <button
        onClick={() => onAction({ type: "cancel_invitation", staffId: staff.id, name: staff.full_name })}
        className="text-xs font-medium text-red-600 hover:underline"
      >
        Cancel Invitation
      </button>
    );
  }
  if (staff.status === "active") {
    return (
      <div className="flex flex-wrap gap-2">
        <button onClick={() => onAction({ type: "suspend", staffId: staff.id, name: staff.full_name })} className="text-xs font-medium text-amber-600 hover:underline">Suspend</button>
        <button onClick={() => onAction({ type: "deactivate", staffId: staff.id, name: staff.full_name })} className="text-xs font-medium text-red-600 hover:underline">Deactivate</button>
      </div>
    );
  }
  if (staff.status === "suspended") {
    return (
      <div className="flex flex-wrap gap-2">
        <button onClick={() => onAction({ type: "reactivate", staffId: staff.id, name: staff.full_name })} className="text-xs font-medium text-agro-green hover:underline">Reactivate</button>
        <button onClick={() => onAction({ type: "deactivate", staffId: staff.id, name: staff.full_name })} className="text-xs font-medium text-red-600 hover:underline">Deactivate</button>
      </div>
    );
  }
  return <span className="text-xs text-deep-navy/40">—</span>;
}
