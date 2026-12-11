"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, enquiriesApi } from "@/lib/api";

const STATUSES = ["all", "new", "open", "responded", "negotiating", "converted_to_offer", "converted_to_order", "closed"] as const;

export default function CooperativeEnquiriesPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const [coopId, setCoopId] = useState<string | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (t: string) => {
    setLoading(true);
    setError("");
    try {
      const me = (await cooperativeApi.getMe(t)) as { data: { cooperative: { id: string } } };
      const id = me.data.cooperative.id;
      setCoopId(id);
      const res = await enquiriesApi.listForCooperative(t, id, status === "all" ? undefined : { status });
      setItems((res.data?.enquiries ?? []) as unknown as Array<Record<string, unknown>>);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unable to load enquiries.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => { if (!cancelled) await load(token); })();
    return () => { cancelled = true; };
  }, [token, load]);

  const updateStatus = async (enquiryId: string, next: string) => {
    if (!token || !coopId) return;
    setBusyId(enquiryId);
    try {
      await enquiriesApi.updateStatus(token, coopId, enquiryId, next);
      await load(token);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unable to update enquiry.");
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || loading) return <p className="p-6 text-sm text-deep-navy/60">Loading enquiries…</p>;
  if (authError) return <p className="p-6 text-sm text-red-700">{authError}</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-deep-navy">Buyer Enquiries</h1>
          <p className="mt-1 text-sm text-deep-navy/60">Respond to buyer interest in cooperative listings and move it to negotiation.</p>
        </div>
        <Link href="/cooperatives/dashboard" className="rounded-full border border-deep-navy/20 px-4 py-2 text-sm font-semibold text-deep-navy/70">Back</Link>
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
        {items.length === 0 ? <p className="text-sm text-deep-navy/60">No enquiries found.</p> : (
          <ul className="space-y-3">
            {items.map((raw) => {
              const e = raw as Record<string, unknown>;
              const id = String(e.id ?? "");
              const listing = e.listing as { title?: string } | undefined;
              const buyer = e.buyer as { display_name?: string | null } | undefined;
              const requestedQty = e.requested_quantity as string | number | null | undefined;
              const preferredPrice = e.preferred_price as string | number | null | undefined;
              return (
              <li key={id} className="rounded-xl border border-deep-navy/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-deep-navy">{String(listing?.title ?? "Listing enquiry")} <span className="text-deep-navy/40">· {String(e.enquiry_reference ?? "")}</span></p>
                    <p className="mt-1 text-xs text-deep-navy/55">Buyer: {buyer?.display_name ?? String(e.buyer_user_id ?? "")} · Status: {String(e.status ?? "").replaceAll("_", " ")}</p>
                    <p className="mt-2 text-sm text-deep-navy/75 whitespace-pre-wrap">{String(e.message ?? "")}</p>
                    {(requestedQty || preferredPrice) && <p className="mt-2 text-xs text-deep-navy/55">Requested: {requestedQty ?? "—"} {String(e.unit ?? "")} · Preferred price: {preferredPrice ?? "—"}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {typeof e.conversation_id === "string" && e.conversation_id && <Link href={`/messages/${e.conversation_id}`} className="rounded-full border border-deep-navy/20 px-3 py-1.5 text-xs font-semibold text-deep-navy/70">Open chat</Link>}
                    {typeof e.listing_id === "string" && e.listing_id && <Link href={`/marketplace/${e.listing_id}`} className="rounded-full border border-deep-navy/20 px-3 py-1.5 text-xs font-semibold text-deep-navy/70">View listing</Link>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["responded", "negotiating", "converted_to_offer", "closed"].map((next) => (
                    <button key={next} type="button" disabled={busyId === id || e.status === next} onClick={() => void updateStatus(id, next)} className="rounded-full border border-agro-green/25 px-3 py-1.5 text-xs font-semibold text-agro-green disabled:opacity-50">
                      {busyId === id ? "Saving…" : `Mark ${next.replaceAll("_", " ")}`}
                    </button>
                  ))}
                </div>
              </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
