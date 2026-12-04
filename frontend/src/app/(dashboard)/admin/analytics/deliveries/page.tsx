"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { formatNumber, formatPercentage, type DateRangePreset } from "@/lib/analytics-api";
import { buildApiUrl } from "@/lib/api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, DoughnutChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, DataTable, ExportButton } from "@/components/analytics/page-shell";

interface DeliveryAnalytics {
  total_deliveries: number;
  completed_deliveries: number;
  pending_deliveries: number;
  failed_deliveries: number;
  cancelled_deliveries: number;
  status_distribution: Array<{ status: string; count: number; percentage: number }>;
  delivery_success_rate: number;
  average_delivery_time: number;
  on_time_delivery_rate: number;
  total_transporters: number;
  active_transporters: number;
  top_transporters: Array<{ transporter_id: string; business_name: string; completed_deliveries: number; success_rate: number }>;
  delivery_trend: Array<{ date: string; value: number }>;
}

const STATUS_COLORS: Record<string, string> = {
  completed: "#176B45",
  in_transit: "#3b82f6",
  picked_up: "#6366f1",
  accepted: "#8b5cf6",
  assigned: "#E9A23B",
  pending: "#9ca3af",
  failed: "#ef4444",
  cancelled: "#dc2626",
};

export default function DeliveryAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<DeliveryAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const res = await fetch(
          buildApiUrl(`/admin/analytics/deliveries?preset=${preset}`),
          { credentials: "include", headers: { Authorization: `Bearer ${token}` } }
        );
        const json = await res.json() as { success: boolean; data: DeliveryAnalytics; error?: { message: string } };
        if (!cancelled) {
          if (!json.success) throw new Error(json.error?.message ?? "Failed");
          setData(json.data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load analytics");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchData();
    return () => { cancelled = true; };
  }, [authLoading, token, preset]);

  return (
    <AnalyticsPageShell
      title="Delivery Analytics"
      subtitle="Delivery performance, transporter rankings and completion rates"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="delivery_performance" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">← Back to Analytics</a>

          <div>
            <SectionHeading title="Delivery Status" />
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <StatCard title="Total" value={formatNumber(data.total_deliveries)} icon="🚛" />
              <StatCard title="Completed" value={formatNumber(data.completed_deliveries)} icon="✅" variant="success" />
              <StatCard title="Pending" value={formatNumber(data.pending_deliveries)} icon="⏳" variant="warning" />
              <StatCard title="Failed" value={formatNumber(data.failed_deliveries)} icon="❌" variant="danger" />
              <StatCard title="Cancelled" value={formatNumber(data.cancelled_deliveries)} icon="🚫" />
            </div>
          </div>

          <div>
            <SectionHeading title="Performance" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Success Rate" value={formatPercentage(data.delivery_success_rate)} icon="🎯" variant={data.delivery_success_rate >= 70 ? "success" : "warning"} />
              <StatCard title="Avg Completion Time" value={`${data.average_delivery_time.toFixed(1)} hrs`} icon="⏱️" />
              <StatCard title="Total / Active Transporters" value={`${formatNumber(data.total_transporters)} / ${formatNumber(data.active_transporters)}`} icon="🚚" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.delivery_trend} title="Deliveries Over Time" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <SectionHeading title="Status Distribution" />
              <DoughnutChart
                slices={data.status_distribution.map(s => ({
                  label: s.status.replace(/_/g, " "),
                  value: s.count,
                  color: STATUS_COLORS[s.status] ?? "#9ca3af",
                }))}
              />
            </div>
          </div>

          <div>
            <SectionHeading title="Top Transporters" />
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <DataTable
                columns={[
                  { key: "business_name", header: "Business Name" },
                  { key: "completed_deliveries", header: "Completed", align: "right", render: (r) => formatNumber(r.completed_deliveries as number) },
                  { key: "success_rate", header: "Success Rate", align: "right", render: (r) => formatPercentage(r.success_rate as number) },
                ]}
                rows={data.top_transporters as Record<string, unknown>[]}
                emptyMessage="No transporter data available"
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
