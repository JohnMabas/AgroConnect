"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { formatNumber, type DateRangePreset } from "@/lib/analytics-api";
import { buildApiUrl } from "@/lib/api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart, SimpleBarChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, ExportButton } from "@/components/analytics/page-shell";

interface ReviewAnalytics {
  total_reviews: number;
  average_rating: number;
  average_farmer_rating: number;
  average_buyer_rating: number;
  average_transporter_rating: number;
  rating_distribution: Array<{ rating: number; count: number; percentage: number }>;
  reported_reviews: number;
  moderated_reviews: number;
  review_trend: Array<{ date: string; value: number }>;
}

export default function ReviewAnalyticsPage() {
  const { token, loading: authLoading } = useDashboardAuth("admin");
  const [data, setData] = useState<ReviewAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const res = await fetch(buildApiUrl(`/admin/analytics/reviews?preset=${preset}`), {
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json() as { success: boolean; data: ReviewAnalytics; error?: { message: string } };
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

  function stars(n: number) {
    return "⭐".repeat(Math.round(n));
  }

  return (
    <AnalyticsPageShell
      title="Review Analytics"
      subtitle="Platform ratings, review trends and moderation activity"
      preset={preset} onPresetChange={setPreset}
      loading={loading} error={error} onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="review_report" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">← Back to Analytics</a>

          <div>
            <SectionHeading title="Review Overview" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Total Reviews" value={formatNumber(data.total_reviews)} icon="📝" />
              <StatCard title="Avg Rating" value={`${data.average_rating.toFixed(1)} / 5`} subtitle={stars(data.average_rating)} icon="⭐" />
              <StatCard title="Reported" value={formatNumber(data.reported_reviews)} icon="🚩" variant={data.reported_reviews > 0 ? "warning" : "default"} />
              <StatCard title="Moderated" value={formatNumber(data.moderated_reviews)} icon="🛡️" />
            </div>
          </div>

          <div>
            <SectionHeading title="Ratings by Role" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Farmer Rating" value={`${data.average_farmer_rating.toFixed(1)} / 5`} subtitle={stars(data.average_farmer_rating)} icon="🧑‍🌾" />
              <StatCard title="Buyer Rating" value={`${data.average_buyer_rating.toFixed(1)} / 5`} subtitle={stars(data.average_buyer_rating)} icon="🛒" />
              <StatCard title="Transporter Rating" value={`${data.average_transporter_rating.toFixed(1)} / 5`} subtitle={stars(data.average_transporter_rating)} icon="🚚" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <TrendChart data={data.review_trend} title="Reviews Over Time" formatValue={formatNumber} />
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <SimpleBarChart
                title="Rating Distribution"
                items={data.rating_distribution.map(r => ({
                  label: "⭐".repeat(r.rating),
                  value: r.count,
                }))}
                formatValue={formatNumber}
                color="#E9A23B"
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
