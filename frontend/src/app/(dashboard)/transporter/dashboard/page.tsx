"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  transporterApi,
  deliveriesApi,
  type DeliveryData,
  type MyDeliveryStatsData,
} from "@/lib/api";
import { mapNotificationActionUrl } from "@/lib/messaging";
import { useNotifications } from "@/components/notifications/notification-provider";
import { StatCard } from "@/components/dashboard/stat-card";
import { ProfileCompletion } from "@/components/dashboard/profile-completion";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/dashboard/page-header";

type ApprovalStatus = "pending" | "approved" | "rejected" | "suspended";
type AvailabilityStatus = "available" | "unavailable" | "suspended";

interface TransporterProfile {
  id: string;
  business_name: string | null;
  contact_phone: string | null;
  operating_location: string | null;
  coverage_areas: string[] | null;
  produce_types: string[] | null;
  vehicle_type: string | null;
  availability_status: AvailabilityStatus;
  approval_status: ApprovalStatus;
  suspended_reason: string | null;
}

interface DeliveryStats {
  awaitingAcceptance: number;
  accepted: number;
  active: number;
  completed: number;
  failed: number;
  cancelled: number;
  total: number;
}

const EMPTY_DELIVERY_STATS: DeliveryStats = {
  awaitingAcceptance: 0,
  accepted: 0,
  active: 0,
  completed: 0,
  failed: 0,
  cancelled: 0,
  total: 0,
};

const APPROVAL_INFO: Record<ApprovalStatus, { badge: string; message: string }> = {
  pending: {
    badge: "bg-amber-100 text-amber-700",
    message:
      "Your transporter profile is under review. You will be notified by SMS or email when approved.",
  },
  approved: {
    badge: "bg-green-100 text-green-700",
    message: "Your profile is approved. You can now receive delivery assignments.",
  },
  rejected: {
    badge: "bg-red-100 text-red-700",
    message:
      "Your transporter application was not approved. Please contact support for assistance.",
  },
  suspended: {
    badge: "bg-gray-100 text-gray-600",
    message: "Your account has been suspended. Contact support to resolve this.",
  },
};

export default function TransporterDashboardPage() {
  const { token, user, loading: authLoading, error: authError } = useDashboardAuth("transporter");
  const { recentNotifications: recent } = useNotifications();
  // The shared provider fetches a full page (10) to seed the notifications
  // page; the dashboard card shows only the latest five.
  const recentNotifications = recent ? recent.slice(0, 5) : null;

  const [profile, setProfile] = useState<TransporterProfile | null>(null);
  const [deliveryStats, setDeliveryStats] = useState<DeliveryStats>(EMPTY_DELIVERY_STATS);
  const [earnings, setEarnings] = useState<MyDeliveryStatsData["earnings"]>([]);
  const [recentDeliveries, setRecentDeliveries] = useState<DeliveryData[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    if (!token) return;

    async function load() {
      try {
        const [profileRes, recentRes, statsRes] = await Promise.all([
          transporterApi
            .getMe(token!)
            .catch(() => null) as Promise<{ data: { profile: TransporterProfile } } | null>,
          deliveriesApi.getMyDeliveries(token!, { limit: 5 }).catch(() => null),
          deliveriesApi.getMyStats(token!).catch(() => null),
        ]);

        if (profileRes) {
          setProfile(profileRes.data.profile);
        }
        if (recentRes) {
          setRecentDeliveries(recentRes.data.deliveries.slice(0, 5));
        }
        if (statsRes) {
          const {
            total_deliveries,
            awaiting_acceptance,
            accepted,
            active,
            completed,
            failed,
            cancelled,
            earnings: earningsData,
          } = statsRes.data.stats;
          setDeliveryStats({
            total: total_deliveries,
            awaitingAcceptance: awaiting_acceptance,
            accepted,
            active,
            completed,
            failed,
            cancelled,
          });
          setEarnings(earningsData);
        }
      } finally {
        setDataLoading(false);
      }
    }

    void load();
  }, [token]);

  if (authLoading || dataLoading) return <PageSkeleton />;
  if (authError) return <ErrorCard message={authError} />;
  if (!user) return null;

  const displayName =
    profile?.business_name ??
    user.display_name ??
    user.email ??
    user.phone_number ??
    "Transporter";

  const approval = profile?.approval_status ?? "pending";
  const approvalInfo = APPROVAL_INFO[approval];
  const isApproved = approval === "approved";

  const completionItems = [
    { label: "Phone verified", done: user.phone_verified },
    { label: "Email verified", done: user.email_verified },
    { label: "Business name set", done: !!profile?.business_name },
    { label: "Contact phone set", done: !!profile?.contact_phone },
    { label: "Operating location set", done: !!profile?.operating_location },
    { label: "Coverage areas set", done: !!(profile?.coverage_areas?.length) },
    { label: "Vehicle type set", done: !!profile?.vehicle_type },
    { label: "Profile approved", done: isApproved },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${displayName}`}
        description="Your AgroConnect transporter dashboard"
        action={
          <Link
            href="/transporter/profile"
            className="rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-deep-navy"
          >
            Edit profile
          </Link>
        }
      />

      {/* Approval status banner */}
      <section
        className={`rounded-xl border px-4 py-4 text-sm ${
          isApproved
            ? "border-green-200 bg-green-50"
            : approval === "rejected" || approval === "suspended"
            ? "border-red-200 bg-red-50"
            : "border-amber-200 bg-amber-50"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${approvalInfo.badge}`}>
            {approval.charAt(0).toUpperCase() + approval.slice(1)}
          </span>
          {isApproved && profile && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                profile.availability_status === "available"
                  ? "bg-green-100 text-green-700"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {profile.availability_status === "available" ? "Available" : "Unavailable"}
            </span>
          )}
        </div>
        <p
          className={`mt-1.5 text-xs ${
            isApproved
              ? "text-green-700"
              : approval === "rejected" || approval === "suspended"
              ? "text-red-700"
              : "text-amber-700"
          }`}
        >
          {approvalInfo.message}
          {approval === "suspended" && profile?.suspended_reason
            ? ` Reason: ${profile.suspended_reason}`
            : ""}
        </p>
        {isApproved && (
          <div className="mt-2">
            <Link
              href="/transporter/profile"
              className="text-xs font-semibold text-agro-green hover:underline"
            >
              Update availability →
            </Link>
          </div>
        )}
      </section>

      {/* Delivery stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total deliveries"
          value={deliveryStats.total}
          accentColor="text-deep-navy"
        />
        <StatCard
          label="Awaiting acceptance"
          value={deliveryStats.awaitingAcceptance}
          accentColor="text-harvest-gold"
        />
        <StatCard
          label="Accepted"
          value={deliveryStats.accepted}
          accentColor="text-amber-700"
        />
        <StatCard
          label="Active"
          value={deliveryStats.active}
          accentColor="text-agro-green"
        />
        <StatCard
          label="Completed"
          value={deliveryStats.completed}
          accentColor="text-deep-navy"
        />
        <StatCard
          label="Failed / cancelled"
          value={deliveryStats.failed + deliveryStats.cancelled}
          accentColor="text-red-600"
        />
      </div>

      {/* Earnings */}
      {earnings.length > 0 && (
        <div className="rounded-2xl border border-deep-navy/8 bg-white p-5 shadow-sm">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
            Earnings from completed deliveries
          </p>
          <div className="flex flex-wrap gap-4">
            {earnings.map((entry) => {
              const exponent = entry.currency === "NGN" || entry.currency === "GHS" || entry.currency === "ZAR" || entry.currency === "USD" ? 2 : 2;
              const major = entry.amount_minor / Math.pow(10, exponent);
              try {
                return (
                  <p key={entry.currency} className="font-heading text-2xl font-extrabold text-agro-green">
                    {new Intl.NumberFormat("en-NG", { style: "currency", currency: entry.currency, maximumFractionDigits: 0 }).format(major)}
                  </p>
                );
              } catch {
                return <p key={entry.currency} className="font-heading text-2xl font-extrabold text-agro-green">{entry.currency} {major.toLocaleString()}</p>;
              }
            })}
          </div>
        </div>
      )}

      {/* Profile completion */}
      <ProfileCompletion items={completionItems} title="Transport profile completion" />

      {/* Quick actions */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
          Quick actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              href: "/transporter/deliveries",
              label: "My deliveries",
              color: "bg-agro-green/10 text-agro-green border-agro-green/20",
            },
            {
              href: "/transporter/profile",
              label: "Transport profile",
              color: "bg-harvest-gold/10 text-amber-700 border-harvest-gold/20",
            },
            {
              href: "/settings/notifications",
              label: "Notification settings",
              color: "bg-deep-navy/5 text-deep-navy border-deep-navy/15",
            },
          ].map(({ href, label, color }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center justify-center rounded-xl border px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-80 ${color}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </section>

      {/* Recent deliveries */}
      {recentDeliveries.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
            Recent deliveries
          </h2>
          <div className="rounded-2xl border border-deep-navy/10 bg-white shadow-sm">
            <ul className="divide-y divide-deep-navy/5">
              {recentDeliveries.map((d) => (
                <li key={d.id} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/deliveries/${d.id}`}
                      className="block truncate text-sm font-medium text-deep-navy transition-colors hover:text-agro-green hover:underline"
                    >
                      {d.delivery_reference}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-deep-navy/60">
                      {d.delivery_location ?? "Location not set"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                      d.status === "completed" || d.status === "delivered"
                        ? "bg-green-100 text-green-700"
                        : d.status === "in_transit" || d.status === "picked_up"
                        ? "bg-agro-green/10 text-agro-green"
                        : d.status === "cancelled" || d.status === "failed"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {d.status.replace(/_/g, " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
          Delivery tools
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/transporter/deliveries"
            className="rounded-2xl border border-agro-green/20 bg-agro-green/5 p-5 transition-colors hover:bg-agro-green/10"
          >
            <h3 className="font-heading text-sm font-bold text-agro-green">
              Assigned deliveries
            </h3>
            <p className="mt-1 text-xs leading-5 text-deep-navy/55">
              Accept assignments, update pickup and transit status, and review
              delivery history.
            </p>
          </Link>
          <Link
            href="/notifications"
            className="rounded-2xl border border-harvest-gold/20 bg-harvest-gold/5 p-5 transition-colors hover:bg-harvest-gold/10"
          >
            <h3 className="font-heading text-sm font-bold text-amber-700">
              Notification centre
            </h3>
            <p className="mt-1 text-xs leading-5 text-deep-navy/55">
              Review new assignments and delivery updates in one place.
            </p>
          </Link>
        </div>
      </section>

      {/* Recent notifications */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-deep-navy/50">
          Recent notifications
        </h2>
        <div className="rounded-2xl border border-deep-navy/10 bg-white shadow-sm">
          {recentNotifications === null ? (
            <div className="p-6">
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-deep-navy/5" />
                ))}
              </div>
            </div>
          ) : recentNotifications.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Delivery assignments and updates will appear here."
            />
          ) : (
            <ul className="divide-y divide-deep-navy/5">
              {recentNotifications.map((n) => {
                const href = mapNotificationActionUrl(n.action_url);
                const body = (
                  <>
                    <span
                      className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                        n.is_read ? "bg-deep-navy/20" : "bg-agro-green"
                      }`}
                      aria-label={n.is_read ? "read" : "unread"}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-deep-navy">{n.title}</p>
                      <p className="mt-0.5 truncate text-xs text-deep-navy/60">{n.message}</p>
                    </div>
                    <time className="shrink-0 text-xs text-deep-navy/40">
                      {new Date(n.created_at).toLocaleDateString()}
                    </time>
                  </>
                );
                return (
                  <li key={n.id} className="px-5 py-3">
                    {href ? (
                      <Link href={href} className="flex items-start gap-3 hover:opacity-75">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* AI Assistant */}
      <section>
        <div className="rounded-2xl border border-agro-green/15 bg-agro-green/5 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-agro-green/10">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5 text-agro-green" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="font-heading text-sm font-bold text-deep-navy">AgroConnect AI Assistant</h3>
              <p className="mt-0.5 text-xs text-deep-navy/60">Get help with delivery assignments, status updates, and platform guidance.</p>
              <a href="/messages/assistant" className="mt-2 inline-block rounded-full bg-agro-green px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-deep-navy">
                Open AI Assistant
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-8 w-64 rounded-xl bg-deep-navy/10" />
      <div className="h-16 rounded-xl bg-amber-50" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white shadow-sm" />
        ))}
      </div>
      <div className="h-32 rounded-2xl bg-white shadow-sm" />
    </div>
  );
}

function ErrorCard({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm text-red-700">{message}</p>
      <a href="/login" className="mt-4 block text-sm font-semibold text-agro-green hover:underline">
        Return to login
      </a>
    </div>
  );
}
