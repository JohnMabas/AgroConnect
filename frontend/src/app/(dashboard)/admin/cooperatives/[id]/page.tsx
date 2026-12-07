"use client";

import { useEffect, useState, useCallback, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, type ApiError } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type CoopStatus =
  | "pending"
  | "under_review"
  | "more_info_required"
  | "resubmitted"
  | "approved"
  | "rejected"
  | "suspended";

interface CooperativeDetail {
  id: string;
  cooperative_name: string;
  trading_name: string | null;
  registration_number: string | null;
  date_of_registration: string | null;
  cooperative_type: string | null;
  description: string | null;
  member_count: number | null;
  main_activities: string[] | null;
  main_produce: string[] | null;
  contact_phone: string | null;
  contact_email: string | null;
  alt_contact_phone: string | null;
  website: string | null;
  country: string | null;
  state_or_region: string | null;
  local_government_area: string | null;
  community: string | null;
  address: string | null;
  postal_address: string | null;
  representative_name: string | null;
  representative_position: string | null;
  representative_phone: string | null;
  representative_email: string | null;
  verification_status: CoopStatus;
  approval_notes: string | null;
  created_at: string;
  approved_at: string | null;
}

interface DocumentData {
  id: string;
  original_file_name: string;
  document_type: string;
  file_size_bytes: number;
  created_at: string;
}

interface HistoryEntry {
  id: string;
  action: string;
  previous_status: string | null;
  new_status: string | null;
  notes: string | null;
  actor_display_name: string | null;
  created_at: string;
}

type ModalKind =
  | "approve"
  | "reject"
  | "suspend"
  | "request_info"
  | "reactivate"
  | "under_review";

// ─── Constants ────────────────────────────────────────────────────────────────

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

const STATUS_STYLES: Record<CoopStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  under_review: "bg-blue-100 text-blue-700",
  more_info_required: "bg-orange-100 text-orange-700",
  resubmitted: "bg-purple-100 text-purple-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
  suspended: "bg-gray-100 text-gray-600",
};

const STATUS_LABELS: Record<CoopStatus, string> = {
  pending: "Pending",
  under_review: "Under Review",
  more_info_required: "More Info Required",
  resubmitted: "Resubmitted",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: CoopStatus }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? "bg-gray-100 text-gray-600"}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function InfoField({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-deep-navy/40 uppercase tracking-wide">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-deep-navy">
        {value != null && value !== "" ? String(value) : (
          <span className="text-deep-navy/30 italic">Not provided</span>
        )}
      </dd>
    </div>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
      <h2 className="mb-4 font-heading text-base font-bold text-deep-navy">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-lg font-bold text-deep-navy">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-deep-navy/40 transition-colors hover:bg-deep-navy/5 hover:text-deep-navy"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-80 rounded-xl bg-deep-navy/10" />
      <div className="h-5 w-48 rounded bg-deep-navy/10" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl bg-white shadow-sm p-6 space-y-3">
          <div className="h-5 w-40 rounded bg-deep-navy/10" />
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((j) => (
              <div key={j} className="h-8 rounded bg-deep-navy/5" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminCooperativeDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : (params.id?.[0] ?? "");

  const { token, loading: authLoading, error: authError } = useDashboardAuth("admin");

  const [coop, setCoop] = useState<CooperativeDetail | null>(null);
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [modal, setModal] = useState<ModalKind | null>(null);
  const [noteText, setNoteText] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const loadCoop = useCallback(async () => {
    if (!token || !id) return;
    try {
      const res = (await cooperativeApi.getById(id)) as {
        data: { cooperative: CooperativeDetail };
      };
      setCoop(res.data.cooperative);
    } catch (err) {
      const e = err as ApiError;
      if (e.status === 404) setNotFound(true);
    }
  }, [token, id]);

  const loadSideData = useCallback(async () => {
    if (!token || !id) return;
    const [docsRes, histRes] = await Promise.allSettled([
      cooperativeApi.listDocuments(token, id) as Promise<{
        data: { documents: DocumentData[] };
      }>,
      cooperativeApi.getHistory(token, id) as Promise<{
        data: { history: HistoryEntry[] };
      }>,
    ]);
    if (docsRes.status === "fulfilled") setDocuments(docsRes.value.data.documents ?? []);
    if (histRes.status === "fulfilled") setHistory(histRes.value.data.history ?? []);
  }, [token, id]);

  useEffect(() => {
    if (!token) return;
    async function init() {
      await loadCoop();
      await loadSideData();
      setPageLoading(false);
    }
    void init();
  }, [token, loadCoop, loadSideData]);

  function openModal(kind: ModalKind) {
    setNoteText("");
    setActionError("");
    setModal(kind);
  }

  function closeModal() {
    setModal(null);
    setNoteText("");
    setActionError("");
  }

  async function reload() {
    await loadCoop();
    await loadSideData();
  }

  async function handleAction(e: FormEvent) {
    e.preventDefault();
    if (!token || !coop) return;
    setActionLoading(true);
    setActionError("");
    setActionSuccess("");

    try {
      const requiresNote = modal !== "approve" && modal !== "under_review";
      if (requiresNote && !noteText.trim()) {
        setActionError("This field is required.");
        return;
      }

      switch (modal) {
        case "approve":
          await cooperativeApi.adminApprove(token, coop.id);
          setActionSuccess(`"${coop.cooperative_name}" has been approved.`);
          break;
        case "reject":
          await cooperativeApi.adminReject(token, coop.id, noteText.trim());
          setActionSuccess(`"${coop.cooperative_name}" has been rejected.`);
          break;
        case "suspend":
          await cooperativeApi.adminSuspend(token, coop.id, noteText.trim());
          setActionSuccess(`"${coop.cooperative_name}" has been suspended.`);
          break;
        case "request_info":
          await cooperativeApi.adminRequestMoreInfo(token, coop.id, noteText.trim());
          setActionSuccess("More information has been requested.");
          break;
        case "reactivate":
          await cooperativeApi.adminReactivate(token, coop.id, noteText.trim());
          setActionSuccess(`"${coop.cooperative_name}" has been reactivated.`);
          break;
        case "under_review":
          await cooperativeApi.adminMarkUnderReview(token, coop.id, noteText.trim() || undefined);
          setActionSuccess(`"${coop.cooperative_name}" is now under review.`);
          break;
      }

      closeModal();
      await reload();
    } catch (err) {
      setActionError((err as ApiError).message ?? "Action failed. Please try again.");
    } finally {
      setActionLoading(false);
    }
  }

  if (authLoading || pageLoading) return <PageSkeleton />;

  if (authError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-red-700">{authError}</p>
        <Link href="/login" className="mt-4 block text-sm font-semibold text-agro-green hover:underline">
          Return to login
        </Link>
      </div>
    );
  }

  if (notFound || !coop) {
    return (
      <div className="rounded-2xl border border-deep-navy/10 bg-white p-10 text-center shadow-sm">
        <p className="text-sm font-semibold text-deep-navy">Cooperative not found.</p>
        <p className="mt-1 text-xs text-deep-navy/50">
          The application may have been removed or the ID is incorrect.
        </p>
        <Link
          href="/admin/cooperatives"
          className="mt-4 inline-block text-sm font-semibold text-agro-green hover:underline"
        >
          ← Back to cooperative review
        </Link>
      </div>
    );
  }

  const status = coop.verification_status;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/admin/cooperatives"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-deep-navy/50 hover:text-agro-green transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
        Back to Cooperative Review
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-extrabold text-deep-navy">
              {coop.cooperative_name}
            </h1>
            <StatusBadge status={status} />
          </div>
          {coop.registration_number && (
            <p className="mt-1 text-sm text-deep-navy/50">
              Ref: <span className="font-mono">{coop.registration_number}</span>
            </p>
          )}
          <p className="mt-0.5 text-xs text-deep-navy/40">
            Submitted {new Date(coop.created_at).toLocaleDateString("en-NG", { dateStyle: "long" })}
            {coop.approved_at && (
              <> · Approved {new Date(coop.approved_at).toLocaleDateString("en-NG", { dateStyle: "long" })}</>
            )}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2">
          {(status === "pending" || status === "resubmitted") && (
            <>
              <ActionButton onClick={() => openModal("under_review")} variant="outline">
                Mark Under Review
              </ActionButton>
              <ActionButton onClick={() => openModal("request_info")} variant="outline">
                Request Info
              </ActionButton>
              <ActionButton onClick={() => openModal("reject")} variant="danger">
                Reject
              </ActionButton>
              <ActionButton onClick={() => openModal("approve")} variant="primary">
                Approve
              </ActionButton>
            </>
          )}
          {status === "under_review" && (
            <>
              <ActionButton onClick={() => openModal("request_info")} variant="outline">
                Request Info
              </ActionButton>
              <ActionButton onClick={() => openModal("reject")} variant="danger">
                Reject
              </ActionButton>
              <ActionButton onClick={() => openModal("approve")} variant="primary">
                Approve
              </ActionButton>
            </>
          )}
          {status === "more_info_required" && (
            <>
              <ActionButton onClick={() => openModal("reject")} variant="danger">
                Reject
              </ActionButton>
              <ActionButton onClick={() => openModal("approve")} variant="primary">
                Approve
              </ActionButton>
            </>
          )}
          {status === "approved" && (
            <ActionButton onClick={() => openModal("suspend")} variant="outline">
              Suspend
            </ActionButton>
          )}
          {status === "suspended" && (
            <ActionButton onClick={() => openModal("reactivate")} variant="primary">
              Reactivate
            </ActionButton>
          )}
        </div>
      </div>

      {/* Feedback banners */}
      {actionError && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
          {actionSuccess}
        </div>
      )}
      {coop.approval_notes && (
        <div className="rounded-xl bg-harvest-gold/10 px-4 py-3 text-sm text-deep-navy/70">
          <span className="font-semibold">Admin notes: </span>{coop.approval_notes}
        </div>
      )}

      {/* Section 1 — Cooperative Information */}
      <SectionCard title="Cooperative Information">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoField label="Cooperative Name" value={coop.cooperative_name} />
          <InfoField label="Trading Name" value={coop.trading_name} />
          <InfoField label="Registration Number" value={coop.registration_number} />
          <InfoField
            label="Date of Registration"
            value={
              coop.date_of_registration
                ? new Date(coop.date_of_registration).toLocaleDateString()
                : null
            }
          />
          <InfoField label="Cooperative Type" value={coop.cooperative_type} />
          <InfoField label="Member Count" value={coop.member_count} />
          <div className="sm:col-span-2 lg:col-span-3">
            <InfoField label="Description" value={coop.description} />
          </div>
          <div>
            <dt className="text-xs font-medium text-deep-navy/40 uppercase tracking-wide">
              Main Activities
            </dt>
            <dd className="mt-0.5 text-sm text-deep-navy">
              {coop.main_activities?.length
                ? coop.main_activities.join(", ")
                : <span className="text-deep-navy/30 italic">Not provided</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-deep-navy/40 uppercase tracking-wide">
              Main Produce
            </dt>
            <dd className="mt-0.5 text-sm text-deep-navy">
              {coop.main_produce?.length
                ? coop.main_produce.join(", ")
                : <span className="text-deep-navy/30 italic">Not provided</span>}
            </dd>
          </div>
        </dl>
      </SectionCard>

      {/* Section 2 — Contact Information */}
      <SectionCard title="Contact Information">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoField label="Contact Phone" value={coop.contact_phone} />
          <InfoField label="Contact Email" value={coop.contact_email} />
          <InfoField label="Alt Contact Phone" value={coop.alt_contact_phone} />
          <InfoField label="Website" value={coop.website} />
        </dl>
      </SectionCard>

      {/* Section 3 — Location */}
      <SectionCard title="Location">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoField label="Country" value={coop.country} />
          <InfoField label="State / Region" value={coop.state_or_region} />
          <InfoField label="Local Government Area" value={coop.local_government_area} />
          <InfoField label="Community" value={coop.community} />
          <div className="sm:col-span-2">
            <InfoField label="Address" value={coop.address} />
          </div>
          <div className="sm:col-span-2">
            <InfoField label="Postal Address" value={coop.postal_address} />
          </div>
        </dl>
      </SectionCard>

      {/* Section 4 — Representative */}
      <SectionCard title="Representative">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoField label="Name" value={coop.representative_name} />
          <InfoField label="Position" value={coop.representative_position} />
          <InfoField label="Phone" value={coop.representative_phone} />
          <InfoField label="Email" value={coop.representative_email} />
        </dl>
      </SectionCard>

      {/* Section 5 — Verification Documents */}
      <SectionCard title="Verification Documents">
        {documents.length === 0 ? (
          <p className="text-sm text-deep-navy/40 italic">No documents uploaded.</p>
        ) : (
          <ul className="divide-y divide-deep-navy/5">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-deep-navy">
                    {doc.original_file_name}
                  </p>
                  <p className="mt-0.5 text-xs text-deep-navy/50">
                    <span className="capitalize">{doc.document_type.replace(/_/g, " ")}</span>
                    {" · "}
                    {(doc.file_size_bytes / 1024).toFixed(1)} KB
                    {" · "}
                    {new Date(doc.created_at).toLocaleDateString()}
                  </p>
                </div>
                <a
                  href={`${API_BASE}/cooperatives/${coop.id}/documents/${doc.id}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-full border border-deep-navy/20 px-3 py-1 text-xs font-semibold text-deep-navy/70 transition-colors hover:border-agro-green hover:text-agro-green"
                >
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Section 6 — Application History */}
      <SectionCard title="Application History">
        {history.length === 0 ? (
          <p className="text-sm text-deep-navy/40 italic">No history recorded.</p>
        ) : (
          <ol className="relative border-l border-deep-navy/10 pl-6 space-y-6">
            {history.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[25px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-deep-navy/10 ring-2 ring-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-agro-green" />
                </span>
                <p className="text-sm font-semibold capitalize text-deep-navy">
                  {entry.action.replace(/_/g, " ")}
                </p>
                {(entry.previous_status || entry.new_status) && (
                  <p className="mt-0.5 text-xs text-deep-navy/50">
                    {entry.previous_status && (
                      <span className="capitalize">{entry.previous_status.replace(/_/g, " ")}</span>
                    )}
                    {entry.previous_status && entry.new_status && " → "}
                    {entry.new_status && (
                      <span className="capitalize font-medium text-deep-navy/70">
                        {entry.new_status.replace(/_/g, " ")}
                      </span>
                    )}
                  </p>
                )}
                {entry.notes && (
                  <p className="mt-1 text-xs text-deep-navy/60 italic">"{entry.notes}"</p>
                )}
                <p className="mt-1 text-xs text-deep-navy/40">
                  {entry.actor_display_name ?? "System"}
                  {" · "}
                  {new Date(entry.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ol>
        )}
      </SectionCard>

      {/* Modals */}
      {modal === "approve" && (
        <ConfirmModal
          title="Approve Cooperative"
          confirmLabel="Confirm Approval"
          confirmClass="bg-agro-green hover:bg-deep-navy text-white"
          error={actionError}
          loading={actionLoading}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Approve <strong>{coop.cooperative_name}</strong>? This grants them full access to the platform.
          </p>
        </ConfirmModal>
      )}

      {modal === "under_review" && (
        <NoteModal
          title="Mark Under Review"
          fieldLabel="Notes (optional)"
          placeholder="Internal notes about this review…"
          required={false}
          confirmLabel="Mark Under Review"
          confirmClass="bg-blue-600 hover:bg-blue-700 text-white"
          error={actionError}
          loading={actionLoading}
          value={noteText}
          onChange={setNoteText}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Move <strong>{coop.cooperative_name}</strong> to under review.
          </p>
        </NoteModal>
      )}

      {modal === "request_info" && (
        <NoteModal
          title="Request More Information"
          fieldLabel="Request message"
          placeholder="Describe what additional information is needed…"
          required
          confirmLabel="Send Request"
          confirmClass="bg-orange-600 hover:bg-orange-700 text-white"
          error={actionError}
          loading={actionLoading}
          value={noteText}
          onChange={setNoteText}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Request more information from <strong>{coop.cooperative_name}</strong>.
          </p>
        </NoteModal>
      )}

      {modal === "reject" && (
        <NoteModal
          title="Reject Cooperative"
          fieldLabel="Reason for rejection"
          placeholder="Explain why this application is being rejected…"
          required
          confirmLabel="Confirm Rejection"
          confirmClass="bg-red-600 hover:bg-red-700 text-white"
          error={actionError}
          loading={actionLoading}
          value={noteText}
          onChange={setNoteText}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Reject <strong>{coop.cooperative_name}</strong>. This action is communicated to the applicant.
          </p>
        </NoteModal>
      )}

      {modal === "suspend" && (
        <NoteModal
          title="Suspend Cooperative"
          fieldLabel="Reason for suspension"
          placeholder="Explain why this cooperative is being suspended…"
          required
          confirmLabel="Confirm Suspension"
          confirmClass="bg-gray-700 hover:bg-gray-800 text-white"
          error={actionError}
          loading={actionLoading}
          value={noteText}
          onChange={setNoteText}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Suspend <strong>{coop.cooperative_name}</strong>. Their access will be restricted immediately.
          </p>
        </NoteModal>
      )}

      {modal === "reactivate" && (
        <NoteModal
          title="Reactivate Cooperative"
          fieldLabel="Reason for reactivation"
          placeholder="Explain why this cooperative is being reactivated…"
          required
          confirmLabel="Confirm Reactivation"
          confirmClass="bg-agro-green hover:bg-deep-navy text-white"
          error={actionError}
          loading={actionLoading}
          value={noteText}
          onChange={setNoteText}
          onClose={closeModal}
          onSubmit={handleAction}
        >
          <p className="text-sm text-deep-navy/70">
            Reactivate <strong>{coop.cooperative_name}</strong> and restore their platform access.
          </p>
        </NoteModal>
      )}
    </div>
  );
}

// ─── Shared modal helpers ─────────────────────────────────────────────────────

function ActionButton({
  onClick,
  variant,
  children,
  disabled,
}: {
  onClick: () => void;
  variant: "primary" | "danger" | "outline";
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const cls =
    variant === "primary"
      ? "bg-agro-green text-white hover:bg-deep-navy"
      : variant === "danger"
        ? "border border-red-200 text-red-600 hover:bg-red-50"
        : "border border-deep-navy/20 text-deep-navy/70 hover:border-deep-navy/40";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${cls}`}
    >
      {children}
    </button>
  );
}

function ConfirmModal({
  title,
  confirmLabel,
  confirmClass,
  error,
  loading,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  confirmLabel: string;
  confirmClass: string;
  error: string;
  loading: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        {children}
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}
        <div className="flex justify-end gap-3">
          <CancelButton onClose={onClose} />
          <button
            type="submit"
            disabled={loading}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${confirmClass}`}
          >
            {loading ? "Processing…" : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function NoteModal({
  title,
  fieldLabel,
  placeholder,
  required,
  confirmLabel,
  confirmClass,
  error,
  loading,
  value,
  onChange,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  fieldLabel: string;
  placeholder: string;
  required: boolean;
  confirmLabel: string;
  confirmClass: string;
  error: string;
  loading: boolean;
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        {children}
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-deep-navy">
            {fieldLabel}{required && <span className="ml-0.5 text-red-500">*</span>}
          </label>
          <textarea
            required={required}
            rows={3}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full resize-y rounded-xl border border-deep-navy/20 bg-white px-4 py-3 text-sm text-deep-navy outline-none transition-colors focus:border-agro-green focus:ring-2 focus:ring-agro-green/30"
          />
        </div>
        <div className="flex justify-end gap-3">
          <CancelButton onClose={onClose} />
          <button
            type="submit"
            disabled={loading}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${confirmClass}`}
          >
            {loading ? "Processing…" : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function CancelButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      className="rounded-full border border-deep-navy/20 px-5 py-2 text-sm font-semibold text-deep-navy/70 hover:border-deep-navy/40"
    >
      Cancel
    </button>
  );
}
