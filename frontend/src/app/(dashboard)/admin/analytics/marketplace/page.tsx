"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatNumber, formatCurrency, formatPercentage, type MarketplaceAnalytics, type DateRangePreset } from "@/lib/analytics-api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, DataTable, ExportButton } from "@/components/analytics/page-shell";

export default function MarketplaceAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<MarketplaceAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const result = await analyticsApi.getMarketplaceAnalytics(token!, { preset });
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
      title="Marketplace Analytics"
      subtitle="Listing performance, demand signals and conversion rates"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="marketplace_performance" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">
            ← Back to Analytics
          </a>

          <div>
            <SectionHeading title="Listing Status" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard title="Total Listings" value={formatNumber(data.total_listings)} icon="📦" />
              <StatCard title="Active Listings" value={formatNumber(data.active_listings)} icon="✅" variant="success" />
              <StatCard title="Sold Listings" value={formatNumber(data.sold_listings)} icon="💰" />
              <StatCard title="Expired Listings" value={formatNumber(data.expired_listings)} icon="⏰" variant="warning" />
            </div>
          </div>

          <div>
            <SectionHeading title="Performance Indicators" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StatCard
                title="Listing Conversion Rate"
                value={formatPercentage(data.listing_conversion_rate)}
                subtitle="Listings with ≥1 paid order"
                icon="🎯"
                large
              />
              <StatCard
                title="Avg Time to Sale"
                value={`${data.average_time_to_sale.toFixed(1)} days`}
                subtitle="From listing creation to first paid order"
                icon="⏱️"
                large
              />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <TrendChart data={data.listing_creation_trend} title="Listing Creation Trend" formatValue={formatNumber} />
          </div>

          <div>
            <SectionHeading title="Top Categories" />
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <DataTable
                columns={[
                  { key: "category_name", header: "Category" },
                  { key: "listing_count", header: "Listings", align: "right", render: (r) => formatNumber(r.listing_count as number) },
                  { key: "order_count", header: "Orders", align: "right", render: (r) => formatNumber(r.order_count as number) },
                ]}
                rows={data.top_categories as Record<string, unknown>[]}
                emptyMessage="No category data available"
              />
            </div>
          </div>

          <div>
            <SectionHeading title="Top Produce Types" />
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <DataTable
                columns={[
                  { key: "produce_type_name", header: "Produce Type" },
                  { key: "listing_count", header: "Listings", align: "right", render: (r) => formatNumber(r.listing_count as number) },
                  { key: "order_count", header: "Orders", align: "right", render: (r) => formatNumber(r.order_count as number) },
                  { key: "total_value", header: "Total Value", align: "right", render: (r) => formatCurrency(r.total_value as number) },
                ]}
                rows={data.top_produce_types as Record<string, unknown>[]}
                emptyMessage="No produce type data available"
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
