"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatNumber, formatCurrency, type FarmerAnalytics, type DateRangePreset } from "@/lib/analytics-api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, SimpleBarChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, ExportButton } from "@/components/analytics/page-shell";

export default function FarmerAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<FarmerAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const result = await analyticsApi.getFarmerAnalytics(token!, { preset });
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
      title="Farmer Analytics"
      subtitle="Registration trends, activity patterns, and geographic distribution"
      preset={preset}
      onPresetChange={setPreset}
      loading={loading}
      error={error}
      onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="farmer_growth" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">
            ← Back to Analytics
          </a>

          <div>
            <SectionHeading title="Farmer Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard title="Total Farmers" value={formatNumber(data.total_farmers)} icon="🧑‍🌾" />
              <StatCard title="New Farmers" value={formatNumber(data.new_farmers)} icon="✨" variant="success" />
              <StatCard title="Active Farmers" value={formatNumber(data.active_farmers)} icon="📈" />
              <StatCard title="Verified Farmers" value={formatNumber(data.verified_farmers)} icon="✅" />
            </div>
          </div>

          <div>
            <SectionHeading title="Activity Metrics" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Farmers with Listings" value={formatNumber(data.farmers_with_listings)} icon="📦" />
              <StatCard title="Farmers with Sales" value={formatNumber(data.farmers_with_sales)} icon="💰" variant="success" />
              <StatCard title="Avg Listings per Farmer" value={data.average_listings_per_farmer.toFixed(1)} icon="📊" />
            </div>
          </div>

          <div>
            <SectionHeading title="Performance" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Avg Sales per Farmer" value={data.average_sales_per_farmer.toFixed(1)} icon="🎯" />
              <StatCard title="Total Produce Sold" value={formatNumber(data.total_produce_sold)} subtitle="kg" icon="🌾" />
              <StatCard title="Total Sales Value" value={formatCurrency(data.total_sales_value)} icon="💵" large variant="success" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.registration_trend} title="New Farmer Registrations" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <SimpleBarChart 
                items={data.top_regions.map(r => ({ label: r.region, value: r.count }))} 
                title="Top Regions by Farmer Count"
                formatValue={formatNumber}
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
