"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  | "suspended"
  | "deactivated";

interface CooperativeData {
  id: string;
  cooperative_name: string;
  application_reference: string | null;
  verification_status: CoopStatus;
  additional_info_request: string | null;
  additional_info_requested_at: string | null;
  approval_notes: string | null;
  suspension_reason: string | null;
  suspended_at: string | null;
  resubmitted_at: string | null;
  submitted_at: string | null;
  created_at: string;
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
  new_status: string;
  notes: string | null;
  actor_user_id: string | null;
  created_at: string;
}

// ─── Status config ─────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<CoopStatus, { label: string; badge: string; description: string }> = {
  pending: {
    label: "Pending Review",
    badge: "bg-harvest-gold/10 text-harvest-gold",
    description: "Your application has been submitted and is awaiting admin review. We will notify you when the review begins.",
  },
  under_review: {
    label: "Under Review",
    badge: "bg-blue-100 text-blue-700",
    description: "Your application is currently being reviewed by our team. No action is needed from you at this stage.",
  },
  more_info_required: {
    label: "More Information Required",
    badge: "bg-amber-100 text-amber-700",
    description: "An administrator has requested additional information or documents from you.",
  },
  resubmitted: {
    label: "Resubmitted",
    badge: "bg-purple-100 text-purple-700",
    description: "Your updated application has been resubmitted and is awaiting admin review.",
  },
  approved: {
    label: "Approved",
    badge: "bg-green-100 text-green-700",
    description: "Your cooperative is approved and authorized to operate on AgroConnect.",
  },
  rejected: {
    label: "Rejected",
    badge: "bg-red-100 text-red-700",
    description: "Your cooperative application was not approved.",
  },
  suspended: {
    label: "Suspended",
    badge: "bg-gray-100 text-gray-600",
    description: "Your cooperative has been temporarily suspended.",
  },
  deactivated: {
    label: "Deactivated",
    badge: "bg-gray-100 text-gray-500",
    description: "Your cooperative account has been deactivated. Please contact support.",
  },
};

const ACTION_LABELS: Record<string, string> = {
  submitted: "Application submitted",
  approved: "Application approved",
  rejected: "Application rejected",
  suspended: "Cooperative suspended",
  reactivated: "Cooperative reactivated",
  under_review: "Application under review",
  more_info_required: "More information requested",
  resubmitted: "Application resubmitted",
};

// ─── Main component ───────────────────────────────────────────────────────────

export default function CooperativeApplicationPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const router = useRouter();

  const [coop, setCoop] = useState<CooperativeData | null>(null);
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitError, setResubmitError] = useState("");

  useEffect(() => {
    if (!token) return;
    async function load() {
      try {
        const meRes = (await cooperativeApi.getMe(token!)) as {
          data: { cooperative: CooperativeData };
        };
        const resolved: CooperativeData = meRes.data.cooperative;
        setCoop(resolved);

        // If approved, redirect to dashboard
        if (resolved.verification_status === "approved") {
          router.replace("/cooperatives/dashboard");
          return;
        }

        // Load documents and history in parallel
        const [docRes, histRes] = await Promise.allSettled([
          cooperativeApi.listDocuments(token!, resolved.id),
          cooperativeApi.getHistory(token!, resolved.id),
        ]);

        if (docRes.status === "fulfilled") {
          setDocuments((docRes.value as any).data?.documents ?? []);
        }
        if (histRes.status === "fulfilled") {
          setHistory((histRes.value as any).data?.history ?? []);
        }
      } catch (err) {
        const e = err as ApiError;
        if (e.status === 404) {
          router.replace("/cooperatives/register");
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [token, router]);

  async function handleResubmit() {
    if (!token || !coop) return;
    setResubmitting(true);
    setResubmitError("");
    try {
      await cooperativeApi.resubmit(token);
      router.push("/cooperatives/application");
      setCoop((prev) => prev ? { ...prev, verification_status: "resubmitted" } : prev);
    } catch (err) {
      setResubmitError((err as ApiError).message ?? "Resubmission failed.");
    } finally {
      setResubmitting(false);
    }
  }

  if (authLoading || loading) return <Skeleton />;
  if (authError) return <ErrCard message={authError} />;
  if (!coop) return <ErrCard message="No cooperative found." />;

  const cfg = STATUS_CONFIG[coop.verification_status] ?? STATUS_CONFIG.pending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Application Status</h1>
        <p className="mt-1 text-sm text-deep-navy/60">
          Track your cooperative application progress.
        </p>
      </div>

      {/* Application summary card */}
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-heading text-xl font-bold text-deep-navy">{coop.cooperative_name}</h2>
            {coop.application_reference && (
              <p className="text-sm text-deep-navy/60">
                Reference: <span className="font-mono font-semibold text-deep-navy">{coop.application_reference}</span>
              </p>
            )}
            <p className="text-sm text-deep-navy/60">
              Submitted: {new Date(coop.submitted_at ?? coop.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <span className={`self-start rounded-full px-4 py-1.5 text-sm font-semibold ${cfg.badge}`}>
            {cfg.label}
          </span>
        </div>
      </section>

      {/* Status explanation */}
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
        <h3 className="font-heading text-base font-bold text-deep-navy">What happens next</h3>

        {coop.verification_status === "more_info_required" && coop.additional_info_request ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm font-semibold text-amber-800">Information requested by admin</p>
              <p className="mt-1 text-sm text-amber-700">{coop.additional_info_request}</p>
              {coop.additional_info_requested_at && (
                <p className="mt-1 text-xs text-amber-600">
                  Requested on {new Date(coop.additional_info_requested_at).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/cooperatives/register"
                className="rounded-full bg-agro-green px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-deep-navy"
              >
                Update Application
              </Link>
              <button
                type="button"
                disabled={resubmitting}
                onClick={handleResubmit}
                className="rounded-full border border-agro-green px-5 py-2 text-sm font-semibold text-agro-green transition-colors hover:bg-agro-green/10 disabled:opacity-60"
              >
                {resubmitting ? "Resubmitting…" : "Resubmit Without Changes"}
              </button>
            </div>
            {resubmitError && <p className="text-xs text-red-600">{resubmitError}</p>}
          </div>
        ) : coop.verification_status === "rejected" ? (
          <div className="space-y-3">
            <p className="text-sm text-deep-navy/70">{cfg.description}</p>
            {coop.approval_notes && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-sm font-semibold text-red-800">Rejection reason</p>
                <p className="mt-1 text-sm text-red-700">{coop.approval_notes}</p>
              </div>
            )}
            <p className="text-sm text-deep-navy/60">
              To appeal or apply again, please contact AgroConnect support.
            </p>
          </div>
        ) : coop.verification_status === "suspended" ? (
          <div className="space-y-3">
            <p className="text-sm text-deep-navy/70">{cfg.description}</p>
            {coop.suspension_reason && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                <p className="text-sm font-semibold text-gray-700">Suspension reason</p>
                <p className="mt-1 text-sm text-gray-600">{coop.suspension_reason}</p>
              </div>
            )}
            {coop.suspended_at && (
              <p className="text-xs text-gray-500">
                Suspended on {new Date(coop.suspended_at).toLocaleDateString()}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-deep-navy/70">{cfg.description}</p>
        )}
      </section>

      {/* Documents */}
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-heading text-base font-bold text-deep-navy">Submitted Documents</h3>
          {coop.verification_status === "more_info_required" && (
            <Link
              href="/cooperatives/register"
              className="text-xs font-semibold text-agro-green hover:underline"
            >
              Upload documents →
            </Link>
          )}
        </div>
        {documents.length === 0 ? (
          <p className="text-sm text-deep-navy/50">No documents uploaded yet.</p>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center gap-3 rounded-xl border border-deep-navy/10 bg-soft-bg px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-deep-navy">{doc.original_file_name}</p>
                  <p className="text-xs text-deep-navy/50">
                    {doc.document_type.replace(/_/g, " ")} · {Math.round(doc.file_size_bytes / 1024)} KB · {new Date(doc.created_at).toLocaleDateString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* History timeline */}
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm space-y-4">
        <h3 className="font-heading text-base font-bold text-deep-navy">Application History</h3>
        {history.length === 0 ? (
          <p className="text-sm text-deep-navy/50">No history available.</p>
        ) : (
          <ol className="relative border-l border-deep-navy/10 space-y-5 pl-5">
            {history.map((entry, i) => (
              <li key={entry.id} className="relative">
                <span className={`absolute -left-[21px] top-1 h-3 w-3 rounded-full border-2 border-white ${i === 0 ? "bg-agro-green" : "bg-deep-navy/20"}`} />
                <p className="text-sm font-semibold text-deep-navy">
                  {ACTION_LABELS[entry.action] ?? entry.action}
                </p>
                {entry.previous_status && (
                  <p className="text-xs text-deep-navy/50">
                    {entry.previous_status} → {entry.new_status}
                  </p>
                )}
                {entry.notes && (
                  <p className="mt-0.5 text-xs text-deep-navy/70 italic">"{entry.notes}"</p>
                )}
                <p className="text-xs text-deep-navy/40">
                  {new Date(entry.created_at).toLocaleString("en-NG", {
                    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                  })}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-xl bg-deep-navy/10" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl bg-white shadow-sm p-6 space-y-3">
          <div className="h-5 w-48 rounded bg-deep-navy/10" />
          <div className="h-4 w-full rounded bg-deep-navy/5" />
        </div>
      ))}
    </div>
  );
}

function ErrCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-red-700">{message}</p>
      <a href="/cooperatives/register" className="mt-4 block text-sm font-semibold text-agro-green hover:underline">
        Return to registration
      </a>
    </div>
  );
}
