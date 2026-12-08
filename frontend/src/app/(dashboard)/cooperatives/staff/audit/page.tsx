"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeStaffApi,
  type CooperativeStaffAuditEntry,
  type StaffPagination,
} from "@/lib/api";
import { Button } from "@/components/ui";

const ACTION_LABEL: Record<string, string> = {
  staff_invited: "Staff Invited",
  invitation_accepted: "Invitation Accepted",
  invitation_cancelled: "Invitation Cancelled",
  staff_updated: "Role/Permissions Updated",
  staff_suspended: "Staff Suspended",
  staff_reactivated: "Staff Reactivated",
  staff_deactivated: "Staff Deactivated",
};

export default function StaffAuditLogPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const searchParams = useSearchParams();
  const staffIdFilter = searchParams.get("staff_id") ?? undefined;

  const [coopId, setCoopId] = useState<string | null>(null);
  const [logs, setLogs] = useState<CooperativeStaffAuditEntry[]>([]);
  const [pagination, setPagination] = useState<StaffPagination>({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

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
    cooperativeStaffApi.listAuditLogs(
      coopId,
      { staff_id: staffIdFilter, page: currentPage, limit: 20 },
      token,
    ).then((res) => {
      setLogs(res.data.audit_logs);
      setPagination(res.data.pagination);
    }).catch((err: { message?: string }) => {
      setError(err.message ?? "Failed to load audit logs.");
    }).finally(() => setLoading(false));
  }, [token, coopId, staffIdFilter, currentPage]);

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-deep-navy">Staff Audit Log</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Append-only record of all staff management actions.</p>
        </div>
        <Link href="/cooperatives/staff">
          <Button variant="outline" size="sm">← Back to Staff</Button>
        </Link>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-14 rounded-xl bg-soft-bg animate-pulse" />)}
        </div>
      )}

      {!loading && !error && logs.length === 0 && (
        <div className="rounded-xl border-2 border-dashed border-deep-navy/10 py-16 text-center">
          <p className="text-sm text-deep-navy/50">No audit log entries yet.</p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && (
        <>
          <div className="overflow-hidden rounded-xl border border-deep-navy/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-soft-bg text-left text-xs font-semibold uppercase tracking-wide text-deep-navy/60">
                  <th className="px-5 py-3">Date & Time</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-deep-navy/5 bg-white">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-soft-bg/50 transition-colors">
                    <td className="px-5 py-3 text-deep-navy/70 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-medium text-deep-navy">
                      {ACTION_LABEL[log.action] ?? log.action}
                    </td>
                    <td className="px-5 py-3 text-deep-navy/60">
                      {log.reason ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
    </div>
  );
}
