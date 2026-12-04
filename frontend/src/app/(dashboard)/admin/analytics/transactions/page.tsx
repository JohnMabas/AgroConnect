"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatNumber, formatCurrency, formatPercentage, type TransactionAnalytics, type DateRangePreset } from "@/lib/analytics-api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, DoughnutChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, ExportButton } from "@/components/analytics/page-shell";

const STATUS_COLORS: Record<string, string> = {
  completed: "#176B45",
  paid: "#8BC34A",
  processing: "#3b82f6",
  ready_for_delivery: "#6366f1",
  in_transit: "#8b5cf6",
  delivered: "#0ea5e9",
  pending_payment: "#E9A23B",
  cancelled: "#ef4444",
  payment_failed: "#dc2626",
  refunded: "#6b7280",
};

export default function TransactionAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<TransactionAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const result = await analyticsApi.getTransactionAnalytics(token!, { preset });
        if (!cancelled) { setData(result); setError(null); }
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
      title="Transaction Analytics"
      subtitle="Order volumes, completion rates, and financial performance"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="transaction_report" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">
            ← Back to Analytics
          </a>

          <div>
            <SectionHeading title="Order Counts" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard title="Total Orders" value={formatNumber(data.total_orders)} icon="📋" />
              <StatCard title="Completed" value={formatNumber(data.completed_orders)} icon="✅" variant="success" />
              <StatCard title="Pending" value={formatNumber(data.pending_orders)} icon="⏳" variant="warning" />
              <StatCard title="Cancelled" value={formatNumber(data.cancelled_orders)} icon="❌" variant="danger" />
            </div>
          </div>

          <div>
            <SectionHeading title="Order Values" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Total Order Value" value={formatCurrency(data.total_order_value)} icon="💰" large />
              <StatCard title="Average Order Value" value={formatCurrency(data.average_order_value)} icon="📊" />
              <StatCard title="Median Order Value" value={formatCurrency(data.median_order_value)} icon="📐" />
            </div>
          </div>

          <div>
            <SectionHeading title="Performance Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard
                title="Success Rate"
                value={formatPercentage(data.order_success_rate)}
                subtitle="Completed / total orders"
                icon="🎯"
                variant={data.order_success_rate >= 70 ? "success" : "warning"}
              />
              <StatCard
                title="Avg Completion Time"
                value={`${data.average_completion_time.toFixed(1)} hrs`}
                subtitle="Pending to completed"
                icon="⏱️"
              />
              <StatCard
                title="Repeat Transaction Rate"
                value={formatPercentage(data.repeat_transaction_rate)}
                subtitle="Buyers with 2+ orders"
                icon="🔄"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.order_trend} title="Orders Over Time" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart
                data={data.value_trend}
                title="Transaction Value Over Time"
                color="#E9A23B"
                formatValue={(v) => formatCurrency(v)}
              />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <SectionHeading title="Order Status Distribution" />
            <DoughnutChart
              slices={data.status_distribution.map((s) => ({
                label: s.status.replace(/_/g, " "),
                value: s.count,
                color: STATUS_COLORS[s.status] ?? "#9ca3af",
              }))}
            />
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
