"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, type ApiError } from "@/lib/api";

// ─── Types ─────────────────────────────────────────────────────────────────────

type CoopStatus =
  | "pending"
  | "under_review"
  | "more_info_required"
  | "resubmitted"
  | "approved"
  | "rejected"
  | "suspended"
  | "deactivated";

interface CooperativeData {
  id: string;
  cooperative_name: string;
  application_reference: string | null;
  registration_number: string | null;
  state_or_region: string | null;
  country: string | null;
  representative_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  verification_status: CoopStatus;
  submitted_at: string | null;
  created_at: string;
}

interface ListResult {
  cooperatives: CooperativeData[];
  total: number;
  counts: Record<string, number>;
  page: number;
  limit: number;
}

// ─── Status config ─────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-harvest-gold/10 text-harvest-gold",
  under_review: "bg-blue-100 text-blue-700",
  more_info_required: "bg-amber-100 text-amber-700",
  resubmitted: "bg-purple-100 text-purple-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  suspended: "bg-gray-100 text-gray-600",
  deactivated: "bg-gray-100 text-gray-500",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  under_review: "Under Review",
  more_info_required: "More Info Required",
  resubmitted: "Resubmitted",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
  deactivated: "Deactivated",
  all: "All",
};

const COUNT_TABS = [
  "all", "pending", "resubmitted", "under_review", "more_info_required",
  "approved", "rejected", "suspended",
];

// ─── Main component ───────────────────────────────────────────────────────────

type ModalType = "reject" | "suspend" | "request_info" | "reactivate" | "under_review" | null;

export default function AdminCooperativesPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth("admin");

  const [result, setResult] = useState<ListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [page, setPage] = useState(1);

  const [modal, setModal] = useState<ModalType>(null);
  const [selected, setSelected] = useState<CooperativeData | null>(null);
  const [modalInput, setModalInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), 500);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = (await cooperativeApi.adminListWithFilters(token, {
        status: statusFilter || undefined,
        search: debouncedSearch || undefined,
        state: stateFilter || undefined,
        page,
        limit: 20,
      })) as { data: ListResult };
      setResult(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, debouncedSearch, stateFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function updateInList(updated: CooperativeData) {
    setResult((prev) =>
      prev ? { ...prev, cooperatives: prev.cooperatives.map((c) => c.id === updated.id ? updated : c) } : prev,
    );
  }

  function openModal(type: ModalType, coop: CooperativeData) {
    setModal(type);
    setSelected(coop);
    setModalInput("");
    setActionError("");
  }

  async function handleApprove(coop: CooperativeData) {
    if (!token) return;
    setActionLoading(true);
    setActionError("");
    setActionSuccess("");
    try {
      const res = (await cooperativeApi.adminApprove(token, coop.id)) as { data: { cooperative: CooperativeData } };
      updateInList(res.data.cooperative);
      setActionSuccess(`"${coop.cooperative_name}" approved.`);
    } catch (err) {
      setActionError((err as ApiError).message ?? "Failed to approve.");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleModalSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !selected || !modal) return;

    const requiresInput = ["reject", "suspend", "request_info", "reactivate"].includes(modal);
    if (requiresInput && !modalInput.trim()) {
      setActionError("This field is required.");
      return;
    }

    setActionLoading(true);
    setActionError("");
    setActionSuccess("");

    try {
      let res: { data: { cooperative: CooperativeData } };
      if (modal === "reject") {
        res = (await cooperativeApi.adminReject(token, selected.id, modalInput.trim())) as typeof res;
      } else if (modal === "suspend") {
        res = (await cooperativeApi.adminSuspend(token, selected.id, modalInput.trim())) as typeof res;
      } else if (modal === "request_info") {
        res = (await cooperativeApi.adminRequestMoreInfo(token, selected.id, modalInput.trim())) as typeof res;
      } else if (modal === "reactivate") {
        res = (await cooperativeApi.adminReactivate(token, selected.id, modalInput.trim())) as typeof res;
      } else {
        // under_review
        res = (await cooperativeApi.adminMarkUnderReview(token, selected.id, modalInput.trim() || undefined)) as typeof res;
      }
      updateInList(res.data.cooperative);
      setActionSuccess(`Action completed for "${selected.cooperative_name}".`);
      setModal(null);
      setSelected(null);
    } catch (err) {
      setActionError((err as ApiError).message ?? "Action failed.");
    } finally {
      setActionLoading(false);
    }
  }

  if (authLoading) return <Skeleton />;
  if (authError) return <ErrCard message={authError} />;

  const counts = result?.counts ?? {};
  const cooperatives = result?.cooperatives ?? [];
  const total = result?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Cooperative Applications</h1>
        <p className="mt-1 text-sm text-deep-navy/60">
          Review, approve, reject and manage cooperative applications.
        </p>
      </div>

      {/* Feedback */}
      {actionError && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>
      )}
      {actionSuccess && (
        <div role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{actionSuccess}</div>
      )}

      {/* Count tabs */}
      <div className="flex flex-wrap gap-2">
        {COUNT_TABS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => { setStatusFilter(s === "all" ? "" : s); setPage(1); }}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              (s === "all" && statusFilter === "") || s === statusFilter
                ? "bg-agro-green text-white"
                : "border border-deep-navy/20 text-deep-navy/60 hover:border-agro-green hover:text-agro-green"
            }`}
          >
            {STATUS_LABEL[s]} {counts[s] != null ? `(${counts[s]})` : ""}
          </button>
        ))}
      </div>

      {/* Search + state filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="Search by name, reference, registration number…"
          value={searchInput}
          onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
          className="flex-1 rounded-xl border border-deep-navy/20 bg-white px-4 py-2.5 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none focus:border-agro-green focus:ring-2 focus:ring-agro-green/30"
        />
        <input
          type="text"
          placeholder="Filter by state…"
          value={stateFilter}
          onChange={(e) => { setStateFilter(e.target.value); setPage(1); }}
          className="w-full rounded-xl border border-deep-navy/20 bg-white px-4 py-2.5 text-sm text-deep-navy placeholder:text-deep-navy/40 outline-none focus:border-agro-green focus:ring-2 focus:ring-agro-green/30 sm:w-48"
        />
      </div>

      {/* Table */}
      <section className="rounded-2xl border border-deep-navy/10 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-deep-navy/40">Loading…</div>
        ) : cooperatives.length === 0 ? (
          <div className="p-8 text-center text-sm text-deep-navy/50">No cooperatives found.</div>
        ) : (
          <ul className="divide-y divide-deep-navy/5">
            {cooperatives.map((coop) => (
              <li key={coop.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/cooperatives/${coop.id}`}
                        className="font-semibold text-deep-navy hover:text-agro-green hover:underline"
                      >
                        {coop.cooperative_name}
                      </Link>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[coop.verification_status] ?? ""}`}>
                        {STATUS_LABEL[coop.verification_status] ?? coop.verification_status}
                      </span>
                    </div>
                    <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs sm:grid-cols-3">
                      {coop.application_reference && (
                        <div className="flex gap-1"><dt className="text-deep-navy/40">Ref:</dt><dd className="font-mono text-deep-navy/70">{coop.application_reference}</dd></div>
                      )}
                      {coop.state_or_region && (
                        <div className="flex gap-1"><dt className="text-deep-navy/40">State:</dt><dd className="text-deep-navy/70">{coop.state_or_region}</dd></div>
                      )}
                      {coop.representative_name && (
                        <div className="flex gap-1"><dt className="text-deep-navy/40">Rep:</dt><dd className="text-deep-navy/70">{coop.representative_name}</dd></div>
                      )}
                      {coop.contact_phone && (
                        <div className="flex gap-1"><dt className="text-deep-navy/40">Phone:</dt><dd className="text-deep-navy/70">{coop.contact_phone}</dd></div>
                      )}
                      <div className="flex gap-1">
                        <dt className="text-deep-navy/40">Submitted:</dt>
                        <dd className="text-deep-navy/70">{new Date(coop.submitted_at ?? coop.created_at).toLocaleDateString()}</dd>
                      </div>
                    </dl>
                  </div>
                  <CoopActions coop={coop} actionLoading={actionLoading} onApprove={handleApprove} onModal={openModal} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-deep-navy/60">
            {total} result{total !== 1 ? "s" : ""}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-full border border-deep-navy/20 px-4 py-1.5 text-sm font-semibold text-deep-navy/70 disabled:opacity-40 hover:border-agro-green hover:text-agro-green"
            >
              ← Previous
            </button>
            <span className="rounded-full bg-agro-green px-4 py-1.5 text-sm font-semibold text-white">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-deep-navy/20 px-4 py-1.5 text-sm font-semibold text-deep-navy/70 disabled:opacity-40 hover:border-agro-green hover:text-agro-green"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {modal && selected && (
        <ModalDialog
          title={MODAL_TITLE[modal]}
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleModalSubmit} className="space-y-4">
            <p className="text-sm text-deep-navy/70">
              {MODAL_DESC[modal]} <strong>{selected.cooperative_name}</strong>.
            </p>
            {actionError && (
              <div className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{actionError}</div>
            )}
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-deep-navy">
                {MODAL_LABEL[modal]}
                {modal !== "under_review" && <span className="text-red-500"> *</span>}
              </label>
              <textarea
                rows={3}
                value={modalInput}
                onChange={(e) => setModalInput(e.target.value)}
                placeholder={MODAL_PLACEHOLDER[modal]}
                className="w-full resize-y rounded-xl border border-deep-navy/20 bg-white px-4 py-3 text-sm text-deep-navy outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-full border border-deep-navy/20 px-5 py-2 text-sm font-semibold text-deep-navy/70 hover:border-deep-navy/40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className={`rounded-full px-5 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${MODAL_BTN_CLASS[modal]}`}
              >
                {actionLoading ? "Processing…" : MODAL_BTN_LABEL[modal]}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
}

// ─── Action buttons per cooperative ────────────────────────────────────────────

function CoopActions({
  coop,
  actionLoading,
  onApprove,
  onModal,
}: {
  coop: CooperativeData;
  actionLoading: boolean;
  onApprove: (c: CooperativeData) => void;
  onModal: (m: ModalType, c: CooperativeData) => void;
}) {
  const s = coop.verification_status;
  const canApprove = ["pending", "resubmitted", "under_review", "more_info_required"].includes(s);
  const canReject = ["pending", "resubmitted", "under_review", "more_info_required"].includes(s);
  const canUnderReview = ["pending", "resubmitted"].includes(s);
  const canRequestInfo = ["pending", "resubmitted", "under_review"].includes(s);
  const canSuspend = s === "approved";
  const canReactivate = s === "suspended";

  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      {canApprove && (
        <button type="button" disabled={actionLoading} onClick={() => onApprove(coop)}
          className="rounded-full bg-agro-green px-3 py-1 text-xs font-semibold text-white hover:bg-deep-navy disabled:opacity-60">
          Approve
        </button>
      )}
      {canUnderReview && (
        <button type="button" disabled={actionLoading} onClick={() => onModal("under_review", coop)}
          className="rounded-full border border-blue-300 px-3 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-60">
          Under Review
        </button>
      )}
      {canRequestInfo && (
        <button type="button" disabled={actionLoading} onClick={() => onModal("request_info", coop)}
          className="rounded-full border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-60">
          Request Info
        </button>
      )}
      {canReject && (
        <button type="button" disabled={actionLoading} onClick={() => onModal("reject", coop)}
          className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">
          Reject
        </button>
      )}
      {canSuspend && (
        <button type="button" disabled={actionLoading} onClick={() => onModal("suspend", coop)}
          className="rounded-full border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60">
          Suspend
        </button>
      )}
      {canReactivate && (
        <button type="button" disabled={actionLoading} onClick={() => onModal("reactivate", coop)}
          className="rounded-full border border-agro-green px-3 py-1 text-xs font-semibold text-agro-green hover:bg-agro-green/10 disabled:opacity-60">
          Reactivate
        </button>
      )}
    </div>
  );
}

// ─── Modal config ──────────────────────────────────────────────────────────────

type ModalKey = NonNullable<ModalType>;

const MODAL_TITLE: Record<ModalKey, string> = {
  reject: "Reject Application",
  suspend: "Suspend Cooperative",
  request_info: "Request More Information",
  reactivate: "Reactivate Cooperative",
  under_review: "Mark Under Review",
};
const MODAL_DESC: Record<ModalKey, string> = {
  reject: "You are about to reject the application for",
  suspend: "You are about to suspend the cooperative",
  request_info: "Request additional information from",
  reactivate: "You are about to reactivate the cooperative",
  under_review: "Mark application as under review for",
};
const MODAL_LABEL: Record<ModalKey, string> = {
  reject: "Reason for rejection",
  suspend: "Reason for suspension",
  request_info: "Information or documents needed",
  reactivate: "Reason for reactivation",
  under_review: "Internal notes (optional)",
};
const MODAL_PLACEHOLDER: Record<ModalKey, string> = {
  reject: "Explain why the application is being rejected…",
  suspend: "Explain why the cooperative is being suspended…",
  request_info: "Describe what information or documents are needed…",
  reactivate: "Explain why the cooperative is being reactivated…",
  under_review: "Optional internal note…",
};
const MODAL_BTN_LABEL: Record<ModalKey, string> = {
  reject: "Confirm Rejection",
  suspend: "Confirm Suspension",
  request_info: "Send Request",
  reactivate: "Confirm Reactivation",
  under_review: "Mark Under Review",
};
const MODAL_BTN_CLASS: Record<ModalKey, string> = {
  reject: "bg-red-600 hover:bg-red-700",
  suspend: "bg-gray-700 hover:bg-gray-800",
  request_info: "bg-amber-600 hover:bg-amber-700",
  reactivate: "bg-agro-green hover:bg-deep-navy",
  under_review: "bg-blue-600 hover:bg-blue-700",
};

// ─── Shared sub-components ────────────────────────────────────────────────────

function ModalDialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/40 px-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-lg font-bold text-deep-navy">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-deep-navy/40 hover:bg-deep-navy/5 hover:text-deep-navy">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-xl bg-deep-navy/10" />
      <div className="flex gap-2">{[1,2,3,4,5].map(i=><div key={i} className="h-7 w-20 rounded-full bg-deep-navy/10"/>)}</div>
      <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
        {[1,2,3].map(i=><div key={i} className="border-b border-deep-navy/5 p-4"><div className="h-5 w-48 rounded bg-deep-navy/10 mb-1"/><div className="h-3 w-full rounded bg-deep-navy/5"/></div>)}
      </div>
    </div>
  );
}

function ErrCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-red-700">{message}</p>
      <a href="/login" className="mt-4 block text-sm font-semibold text-agro-green hover:underline">Return to login</a>
    </div>
  );
}
