"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, ordersApi, type OrderData } from "@/lib/api";

const STATUSES = ["all", "pending_payment", "paid", "processing", "ready_for_delivery", "in_transit", "delivered", "completed", "cancelled", "payment_failed", "refunded"] as const;
const money = (v: number | string, c?: string | null) => `${c ?? "NGN"} ${Number(v).toLocaleString()}`;

export default function CooperativeOrdersPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const [items, setItems] = useState<OrderData[]>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true); setError("");
      try {
        const me = (await cooperativeApi.getMe(token)) as { data: { cooperative: { id: string } } };
        const coopId = me.data.cooperative.id;
        const res = await ordersApi.listForCooperative(token, coopId, status === "all" ? undefined : { status });
        setItems(res.data.orders ?? []);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Unable to load cooperative orders.");
      } finally { setLoading(false); }
    })();
  }, [token, status]);

  if (authLoading || loading) return <p className="text-sm text-deep-navy/60">Loading orders…</p>;
  if (authError) return <p className="text-sm text-red-700">{authError}</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Cooperative Orders</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Track buyer orders fulfilled by your cooperative and the underlying farmer allocations.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/cooperatives/dashboard/deliveries" className="rounded-full bg-agro-green px-4 py-2 text-sm font-semibold text-white">Arrange deliveries</Link>
          <Link href="/cooperatives/dashboard" className="rounded-full border border-deep-navy/20 px-4 py-2 text-sm font-semibold text-deep-navy/70">Back</Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${status === s ? "bg-agro-green text-white" : "border border-deep-navy/15 text-deep-navy/70"}`}>
            {s.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
        {items.length === 0 ? <p className="text-sm text-deep-navy/60">No cooperative orders found.</p> : (
          <ul className="space-y-3">
            {items.map((o) => (
              <li key={o.id} className="rounded-xl border border-deep-navy/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-deep-navy">{o.listing?.title ?? o.order_number} <span className="text-deep-navy/40">· {o.order_number}</span></p>
                    <p className="mt-1 text-xs text-deep-navy/55">Buyer: {o.buyer?.display_name ?? o.buyer_id} · Status: {o.status.replaceAll("_", " ")} · Payment: {o.payment_status}</p>
                    <p className="mt-2 text-sm text-deep-navy/75">{o.quantity} {o.unit} · {money(o.total_amount, o.currency)}</p>
                    {o.farmer_allocations && o.farmer_allocations.length > 0 && (
                      <p className="mt-2 text-xs text-deep-navy/55">Farmer allocations: {o.farmer_allocations.map((a) => `${a.farmer_display_name} (${a.quantity}${a.unit})`).join(", ")}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {o.payment_status === "paid" && !["cancelled","refunded","completed","delivered"].includes(o.status) && (
                      <Link href={`/cooperatives/dashboard/deliveries/arrange?orderId=${o.id}`} className="rounded-full border border-agro-green/25 px-3 py-1.5 text-xs font-semibold text-agro-green">Arrange delivery</Link>
                    )}
                    <Link href={`/orders/${o.id}`} className="rounded-full bg-agro-green px-3 py-1.5 text-xs font-semibold text-white">Open order</Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
