"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatNumber, formatCurrency, formatPercentage, type BuyerAnalytics, type DateRangePreset } from "@/lib/analytics-api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, SimpleBarChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, ExportButton } from "@/components/analytics/page-shell";

export default function BuyerAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<BuyerAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const result = await analyticsApi.getBuyerAnalytics(token!, { preset });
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

  const repeatRate = data
    ? formatPercentage(data.total_buyers > 0 ? (data.repeat_buyers / data.total_buyers) * 100 : 0)
    : "—";

  return (
    <AnalyticsPageShell
      title="Buyer Analytics"
      subtitle="Registration trends, purchase activity, and repeat buyer rates"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="buyer_growth" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">
            ← Back to Analytics
          </a>

          <div>
            <SectionHeading title="Buyer Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard title="Total Buyers" value={formatNumber(data.total_buyers)} icon="🛒" />
              <StatCard title="New Buyers" value={formatNumber(data.new_buyers)} icon="✨" variant="success" />
              <StatCard title="Active Buyers" value={formatNumber(data.active_buyers)} icon="📈" />
              <StatCard title="Repeat Buyers" value={formatNumber(data.repeat_buyers)} subtitle={repeatRate} icon="🔄" />
            </div>
          </div>

          <div>
            <SectionHeading title="Purchase Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Buyers with Orders" value={formatNumber(data.buyers_with_orders)} icon="📋" />
              <StatCard title="Total Purchases" value={formatNumber(data.total_purchases)} icon="✅" variant="success" />
              <StatCard title="Average Order Value" value={formatCurrency(data.average_order_value)} icon="💳" />
            </div>
          </div>

          <div>
            <SectionHeading title="Transaction Value" />
            <div className="grid grid-cols-1 md:grid-cols-1 gap-4">
              <StatCard title="Total Purchase Value" value={formatCurrency(data.total_purchase_value)} icon="💰" large variant="success" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.registration_trend} title="New Buyer Registrations" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <SimpleBarChart 
                items={data.top_regions.map(r => ({ label: r.region, value: r.count }))} 
                title="Top Regions by Buyer Count"
                formatValue={formatNumber}
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
