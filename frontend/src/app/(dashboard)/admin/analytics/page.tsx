"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { analyticsApi, formatCurrency, type PlatformOverview, type DateRangePreset } from "@/lib/analytics-api";

function StatCard({
  title,
  value,
  subtitle,
  icon,
  variant = "default",
  large = false,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: string;
  variant?: "default" | "success" | "warning" | "danger";
  large?: boolean;
}) {
  const styles = {
    default: "bg-white border-gray-200",
    success: "bg-green-50 border-green-200",
    warning: "bg-yellow-50 border-yellow-200",
    danger: "bg-red-50 border-red-200",
  };
  return (
    <div className={`border rounded-lg p-4 ${styles[variant]}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className={`font-semibold text-[#18324B] ${large ? "text-2xl" : "text-xl"}`}>
            {value}
          </p>
          {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
        </div>
        {icon && <span className="text-2xl">{icon}</span>}
      </div>
    </div>
  );
}

function ReportLink({ href, title, icon }: { href: string; title: string; icon: string }) {
  return (
    <a
      href={href}
      className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-lg hover:border-[#176B45] hover:shadow-sm transition-all"
    >
      <span className="text-2xl">{icon}</span>
      <div>
        <p className="font-medium text-[#18324B]">{title}</p>
        <p className="text-xs text-gray-500">View detailed report →</p>
      </div>
    </a>
  );
}

export default function AnalyticsPage() {
  const router = useRouter();
  // useDashboardAuth provides the token from the session (sessionStorage / cookie),
  // not localStorage — this is the correct source of truth for the access token.
  const { token, loading: authLoading } = useDashboardAuth("admin");

  const [data, setData] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DateRangePreset>("last_30_days");

  // Track in-flight abort controller so a preset change cancels the previous request.
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Don't fire while the auth hook is still resolving — prevents the initial
    // null-token call that was causing the 401.
    if (authLoading) return;
    if (!token) {
      // Auth hook resolved but produced no token: redirect to login.
      router.replace("/login");
      return;
    }

    // Cancel any in-flight request before starting a new one.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    async function fetchOverview() {
      try {
        setLoading(true);
        setError(null);
        const result = await analyticsApi.getPlatformOverview(token!, { preset });
        if (controller.signal.aborted) return;
        setData(result);
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "An error occurred";
        // A 401 at this point means the session expired; send the user to login.
        if (message.includes("401")) {
          router.replace("/login");
          return;
        }
        setError(message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void fetchOverview();

    return () => {
      controller.abort();
    };
  }, [authLoading, token, preset, router]);

  // ── Loading skeleton ───────────────────────────────────────────────────────
  if (authLoading || loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="h-8 w-48 bg-gray-200 animate-pulse rounded" />
          <div className="h-9 w-36 bg-gray-200 animate-pulse rounded-lg" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-gray-100 animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold text-[#18324B] mb-6">Analytics Dashboard</h1>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center justify-between">
          <p className="text-red-800 text-sm">{error}</p>
          <button
            onClick={() => setPreset((p) => p)}
            className="ml-4 px-3 py-1 text-sm border border-red-300 text-red-700 rounded hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[#18324B]">Analytics Dashboard</h1>
        <select
          value={preset}
          onChange={(e) => setPreset(e.target.value as DateRangePreset)}
          className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-2 focus:ring-[#176B45] focus:border-transparent"
        >
          <option value="today">Today</option>
          <option value="last_7_days">Last 7 Days</option>
          <option value="last_30_days">Last 30 Days</option>
          <option value="last_90_days">Last 90 Days</option>
          <option value="this_year">This Year</option>
          <option value="last_year">Last Year</option>
          <option value="all_time">All Time</option>
        </select>
      </div>

      {/* Users */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={data.total_users.toLocaleString()} icon="👥" />
        <StatCard
          title="Total Farmers"
          value={data.total_farmers.toLocaleString()}
          subtitle={`${data.verified_farmers} verified`}
          icon="🧑‍🌾"
        />
        <StatCard title="Total Buyers" value={data.total_buyers.toLocaleString()} icon="🛒" />
        <StatCard title="Active Users" value={data.active_users.toLocaleString()} icon="✨" />
      </div>

      {/* Marketplace */}
      <div>
        <h2 className="text-lg font-semibold text-[#18324B] mb-4">Marketplace</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Active Listings"
            value={data.active_listings.toLocaleString()}
            subtitle={`${data.total_listings} total`}
            icon="📦"
          />
          <StatCard title="Cooperatives" value={data.total_cooperatives.toLocaleString()} icon="🤝" />
          <StatCard title="Transporters" value={data.total_transporters.toLocaleString()} icon="🚚" />
        </div>
      </div>

      {/* Transactions */}
      <div>
        <h2 className="text-lg font-semibold text-[#18324B] mb-4">Transactions</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard title="Total Orders" value={data.total_orders.toLocaleString()} icon="📋" />
          <StatCard title="Completed" value={data.completed_orders.toLocaleString()} variant="success" icon="✅" />
          <StatCard title="Pending" value={data.pending_orders.toLocaleString()} variant="warning" icon="⏳" />
          <StatCard title="Cancelled" value={data.cancelled_orders.toLocaleString()} variant="danger" icon="❌" />
        </div>
      </div>

      {/* Financial */}
      <div>
        <h2 className="text-lg font-semibold text-[#18324B] mb-4">Financial Performance</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <StatCard
            title="Transaction Value"
            value={formatCurrency(data.total_transaction_value, data.currency)}
            icon="💰"
            large
          />
          <StatCard
            title="Platform Revenue"
            value={formatCurrency(data.platform_revenue, data.currency)}
            subtitle="Actual commission earned"
            icon="📈"
            variant="success"
            large
          />
        </div>
      </div>

      {/* Operations */}
      <div>
        <h2 className="text-lg font-semibold text-[#18324B] mb-4">Operations</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            title="Total Deliveries"
            value={data.total_deliveries.toLocaleString()}
            subtitle={`${data.completed_deliveries} completed`}
            icon="🚛"
          />
          <StatCard
            title="Pending Complaints"
            value={data.pending_complaints.toLocaleString()}
            variant={data.pending_complaints > 0 ? "warning" : "default"}
            icon="⚠️"
          />
          <StatCard
            title="Active Deliveries"
            value={data.active_deliveries.toLocaleString()}
            icon="🚦"
          />
        </div>
      </div>

      {/* Quick links */}
      <div>
        <h2 className="text-lg font-semibold text-[#18324B] mb-4">Detailed Reports</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ReportLink href="/admin/analytics/farmers" title="Farmer Analytics" icon="🧑‍🌾" />
          <ReportLink href="/admin/analytics/buyers" title="Buyer Analytics" icon="🛒" />
          <ReportLink href="/admin/analytics/marketplace" title="Marketplace Analytics" icon="🏪" />
          <ReportLink href="/admin/analytics/transactions" title="Transaction Analytics" icon="💳" />
          <ReportLink href="/admin/analytics/financial" title="Financial Analytics" icon="💰" />
          <ReportLink href="/admin/analytics/deliveries" title="Delivery Analytics" icon="🚚" />
          <ReportLink href="/admin/analytics/cooperatives" title="Cooperative Analytics" icon="🤝" />
          <ReportLink href="/admin/analytics/reviews" title="Review Analytics" icon="⭐" />
          <ReportLink href="/admin/analytics/disputes" title="Dispute Analytics" icon="⚖️" />
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          All analytics are calculated from real database records. Platform revenue uses
          actual fee disclosure records — not estimates.
        </p>
      </div>
    </div>
  );
}
