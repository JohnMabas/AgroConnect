"use client";

import { useEffect, useState } from "react";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { formatNumber, formatCurrency, type DateRangePreset } from "@/lib/analytics-api";
import { buildApiUrl } from "@/lib/api";
import { StatCard } from "@/components/analytics/stat-card";
import { TrendChart } from "@/components/analytics/charts";
import { AnalyticsPageShell, SectionHeading, DataTable, ExportButton } from "@/components/analytics/page-shell";

interface CoopAnalytics {
  total_cooperatives: number;
  approved_cooperatives: number;
  pending_cooperatives: number;
  active_cooperatives: number;
  total_members: number;
  active_members: number;
  average_members_per_cooperative: number;
  member_listings: number;
  member_orders: number;
  total_transaction_value: number;
  top_cooperatives: Array<{
    cooperative_id: string;
    cooperative_name: string;
    member_count: number;
    listing_count: number;
    order_count: number;
    total_value: number;
  }>;
  cooperative_registration_trend: Array<{ date: string; value: number }>;
}

export default function CooperativeAnalyticsPage() {
  useDashboardAuth("admin");
  const { token, loading: authLoading } = useDashboardAuth("admin");
  const [data, setData] = useState<CoopAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  useEffect(() => {
    if (authLoading || !token) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const res = await fetch(buildApiUrl(`/admin/analytics/cooperatives?preset=${preset}`), {
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json() as { success: boolean; data: CoopAnalytics; error?: { message: string } };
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
      title="Cooperative Analytics"
      subtitle="Member activity, cooperative performance and transaction value"
      preset={preset} onPresetChange={setPreset}
      loading={loading} error={error} onRetry={() => setPreset(preset)}
      actions={<ExportButton reportType="cooperative_performance" preset={preset} token={token ?? ""} disabled={authLoading || loading || !!error || !token} />}
    >
      {data && (
        <div className="space-y-6">
          <a href="/admin/analytics" className="text-sm text-[#176B45] hover:underline inline-block">← Back to Analytics</a>

          <div>
            <SectionHeading title="Cooperative Status" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard title="Total" value={formatNumber(data.total_cooperatives)} icon="🤝" />
              <StatCard title="Approved" value={formatNumber(data.approved_cooperatives)} icon="✅" variant="success" />
              <StatCard title="Pending" value={formatNumber(data.pending_cooperatives)} icon="⏳" variant="warning" />
              <StatCard title="Active" value={formatNumber(data.active_cooperatives)} icon="📈" />
            </div>
          </div>

          <div>
            <SectionHeading title="Membership" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Total Members" value={formatNumber(data.total_members)} icon="👥" />
              <StatCard title="Active Members" value={formatNumber(data.active_members)} icon="✨" variant="success" />
              <StatCard title="Avg Members / Coop" value={data.average_members_per_cooperative.toFixed(1)} icon="📊" />
            </div>
          </div>

          <div>
            <SectionHeading title="Activity" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Member Listings" value={formatNumber(data.member_listings)} icon="📦" />
              <StatCard title="Member Orders" value={formatNumber(data.member_orders)} icon="📋" />
              <StatCard title="Total Value" value={formatCurrency(data.total_transaction_value)} icon="💰" large variant="success" />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <TrendChart data={data.cooperative_registration_trend} title="Cooperative Registrations" formatValue={formatNumber} />
          </div>

          <div>
            <SectionHeading title="Top Cooperatives" />
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <DataTable
                columns={[
                  { key: "cooperative_name", header: "Cooperative" },
                  { key: "member_count", header: "Members", align: "right", render: (r) => formatNumber(r.member_count as number) },
                  { key: "listing_count", header: "Listings", align: "right", render: (r) => formatNumber(r.listing_count as number) },
                  { key: "order_count", header: "Orders", align: "right", render: (r) => formatNumber(r.order_count as number) },
                  { key: "total_value", header: "Value", align: "right", render: (r) => formatCurrency(r.total_value as number) },
                ]}
                rows={data.top_cooperatives as Record<string, unknown>[]}
                emptyMessage="No cooperative data"
              />
            </div>
          </div>
        </div>
      )}
    </AnalyticsPageShell>
  );
}
