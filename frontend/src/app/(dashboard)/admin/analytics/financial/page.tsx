"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatNumber, formatCurrency, formatPercentage, type FinancialAnalytics, type DateRangePreset } from "@/lib/analytics-api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, ExportButton } from "@/components/analytics/page-shell";

export default function FinancialAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<FinancialAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const result = await analyticsApi.getFinancialAnalytics(token!, { preset });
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
      title="Financial Analytics"
      subtitle="Revenue, payments, refunds and fee breakdown"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="financial_report" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">
            ← Back to Analytics
          </a>

          {/* Admin-only warning */}
          <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 text-sm text-yellow-800">
            🔒 Financial data is restricted to administrators. All figures sourced from actual fee disclosure records — not estimates.
          </div>

          <div>
            <SectionHeading title="Payment Performance" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard title="Successful Payments" value={formatNumber(data.successful_payments)} icon="✅" variant="success" />
              <StatCard title="Failed Payments" value={formatNumber(data.failed_payments)} icon="❌" variant="danger" />
              <StatCard title="Pending Payments" value={formatNumber(data.pending_payments)} icon="⏳" variant="warning" />
              <StatCard title="Success Rate" value={formatPercentage(data.payment_success_rate)} icon="🎯" variant={data.payment_success_rate >= 80 ? "success" : "warning"} />
            </div>
          </div>

          <div>
            <SectionHeading title="Transaction Values" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Gross Transaction Value" value={formatCurrency(data.gross_transaction_value, data.currency)} icon="💵" large />
              <StatCard title="Total Refunds" value={formatCurrency(data.total_refunds, data.currency)} icon="↩️" large variant="warning" />
              <StatCard title="Net Transaction Value" value={formatCurrency(data.net_transaction_value, data.currency)} icon="💰" large variant="success" />
            </div>
          </div>

          <div>
            <SectionHeading title="Platform Revenue (Actual Commission)" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard
                title="Platform Commission"
                value={formatCurrency(data.platform_commission, data.currency)}
                subtitle="From OrderFeeDisclosure records"
                icon="📈"
                large
                variant="success"
              />
              <StatCard
                title="Cooperative Fees"
                value={formatCurrency(data.cooperative_fees, data.currency)}
                subtitle="Cooperative service charges"
                icon="🤝"
                large
              />
              <StatCard
                title="Agent Fees"
                value={formatCurrency(data.agent_fees, data.currency)}
                subtitle="Agent service charges"
                icon="👤"
                large
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart
                data={data.revenue_trend}
                title="Platform Commission Trend"
                color="#E9A23B"
                formatValue={(v) => formatCurrency(v, data.currency)}
              />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart
                data={data.payment_success_trend}
                title="Successful Payments Over Time"
                formatValue={formatNumber}
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
