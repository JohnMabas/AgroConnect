"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { formatNumber, formatPercentage, type DateRangePreset } from "@/lib/analytics-api";
import { buildApiUrl } from "@/lib/api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, DoughnutChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, DataTable, ExportButton } from "@/components/analytics/page-shell";

interface DisputeAnalytics {
  total_disputes: number;
  open_disputes: number;
  resolved_disputes: number;
  rejected_disputes: number;
  dispute_categories: Array<{ category: string; count: number; percentage: number }>;
  average_resolution_time: number;
  resolution_rate: number;
  dispute_trend: Array<{ date: string; value: number }>;
}

const CAT_COLORS = ["#ef4444","#176B45","#E9A23B","#3b82f6","#8b5cf6","#ec4899","#6b7280","#0ea5e9"];

export default function DisputeAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");
  const [data, setData] = useState<DisputeAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const res = await fetch(buildApiUrl(`/admin/analytics/disputes?preset=${preset}`), {
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json() as { success: boolean; data: DisputeAnalytics; error?: { message: string } };
        if (!cancelled) {
          if (!json.success) throw new Error(json.error?.message ?? "Failed");
          setData(json.data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchData();
    return () => { cancelled = true; };
  }, [authLoading, token, preset]);

  return (
    <AnalyticsPageShell
      title="Dispute Analytics"
      subtitle="Complaint trends, resolution rates and category breakdown"
      preset={preset} onPresetChange={setPreset}
      loading={loading} error={error} onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="dispute_report" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">← Back to Analytics</a>

          <div>
            <SectionHeading title="Dispute Status" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Total" value={formatNumber(data.total_disputes)} icon="⚖️" />
              <StatCard title="Open" value={formatNumber(data.open_disputes)} icon="🔴" variant={data.open_disputes > 0 ? "warning" : "default"} />
              <StatCard title="Resolved" value={formatNumber(data.resolved_disputes)} icon="✅" variant="success" />
              <StatCard title="Rejected" value={formatNumber(data.rejected_disputes)} icon="❌" />
            </div>
          </div>

          <div>
            <SectionHeading title="Resolution Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StatCard
                title="Resolution Rate"
                value={formatPercentage(data.resolution_rate)}
                subtitle="Resolved / total disputes"
                icon="🎯"
                large
                variant={data.resolution_rate >= 70 ? "success" : "warning"}
              />
              <StatCard
                title="Avg Resolution Time"
                value={`${data.average_resolution_time.toFixed(1)} hrs`}
                subtitle="From submission to resolution"
                icon="⏱️"
                large
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.dispute_trend} title="Disputes Over Time" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <SectionHeading title="Categories" />
              <DoughnutChart
                slices={data.dispute_categories.map((c, i) => ({
                  label: c.category.replace(/_/g, " "),
                  value: c.count,
                  color: CAT_COLORS[i % CAT_COLORS.length] ?? "#9ca3af",
                }))}
              />
            </div>
          </div>

          <div>
            <SectionHeading title="Dispute Category Breakdown" />
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <DataTable
                columns={[
                  { key: "category", header: "Category", render: (r) => String(r.category).replace(/_/g, " ") },
                  { key: "count", header: "Count", align: "right", render: (r) => formatNumber(r.count as number) },
                  { key: "percentage", header: "Share", align: "right", render: (r) => formatPercentage(r.percentage as number) },
                ]}
                rows={data.dispute_categories as Record<string, unknown>[]}
                emptyMessage="No dispute data"
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
