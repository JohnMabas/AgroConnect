"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, deliveriesApi, ordersApi, type DeliveryData, type OrderData } from "@/lib/api";
import { DeliveryRequestDialog } from "@/components/deliveries/delivery-request-dialog";

const ELIGIBLE = new Set(["paid", "processing", "ready_for_delivery"]);
const money = (v: number | string, c?: string | null) => `${c ?? "NGN"} ${Number(v).toLocaleString()}`;

export default function CooperativeArrangeDeliveryPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth("cooperative");
  const searchParams = useSearchParams();
  const preselected = searchParams.get("orderId");
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(preselected);
  const [dialogOpen, setDialogOpen] = useState(Boolean(preselected));

  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true); setError("");
      try {
        const me = (await cooperativeApi.getMe(token)) as { data: { cooperative: { id: string } } };
        const coopId = me.data.cooperative.id;
        const [ordersRes, deliveriesRes] = await Promise.all([
          ordersApi.listForCooperative(token, coopId),
          deliveriesApi.list(token, { limit: 100 }),
        ]);
        setOrders(ordersRes.data.orders ?? []);
        setDeliveries(deliveriesRes.data.deliveries ?? []);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Unable to load cooperative orders.");
      } finally { setLoading(false); }
    })();
  }, [token]);

  const busyOrderIds = useMemo(() => new Set(
    deliveries.filter((d) => !["cancelled", "failed"].includes(d.status)).map((d) => d.order_id),
  ), [deliveries]);

  const eligibleOrders = useMemo(() => orders.filter((o) =>
    ELIGIBLE.has(o.status) && o.payment_status === "paid" && !busyOrderIds.has(o.id),
  ), [orders, busyOrderIds]);

  if (authLoading || loading) return <p className="text-sm text-deep-navy/60">Loading…</p>;
  if (authError) return <p className="text-sm text-red-700">{authError}</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Arrange Delivery</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Select a paid cooperative order, find an approved available transporter, and assign delivery.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/cooperatives/dashboard/deliveries" className="rounded-full border border-deep-navy/20 px-4 py-2 text-sm font-semibold text-deep-navy/70">Deliveries</Link>
          <Link href="/cooperatives/dashboard/orders" className="rounded-full border border-deep-navy/20 px-4 py-2 text-sm font-semibold text-deep-navy/70">Orders</Link>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
        <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-deep-navy/55">Eligible paid orders</h2>
        {eligibleOrders.length === 0 ? (
          <p className="mt-4 text-sm text-deep-navy/60">No paid cooperative orders are currently eligible for a new delivery request.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {eligibleOrders.map((o) => (
              <li key={o.id} className="rounded-xl border border-deep-navy/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-deep-navy">{o.listing?.title ?? o.order_number} <span className="text-deep-navy/40">· {o.order_number}</span></p>
                    <p className="mt-1 text-xs text-deep-navy/55">Buyer: {o.buyer?.display_name ?? o.buyer_id} · {o.quantity} {o.unit} · {money(o.total_amount, o.currency)}</p>
                    <p className="mt-1 text-xs text-deep-navy/55">Delivery location: {o.delivery_location || "Not set on order"}</p>
                  </div>
                  <button type="button" onClick={() => { setSelectedOrderId(o.id); setDialogOpen(true); }} className="rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white">
                    Find transporter
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {dialogOpen && token && (
        <DeliveryRequestDialog
          token={token}
          initialOrderId={selectedOrderId}
          onClose={() => setDialogOpen(false)}
          onCreated={() => { setDialogOpen(false); window.location.href = "/cooperatives/dashboard/deliveries"; }}
        />
      )}
    </div>
  );
}
