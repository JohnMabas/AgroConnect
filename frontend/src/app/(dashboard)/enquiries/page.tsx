"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { enquiriesApi } from "@/lib/api";

export default function MyEnquiriesPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    (async () => {
      setLoading(true); setError("");
      try {
        const res = await enquiriesApi.listMine(token) as { data?: { enquiries?: Array<Record<string, unknown>> } | Array<Record<string, unknown>> };
        const data = res.data;
        const enquiries = Array.isArray(data) ? data : (data?.enquiries ?? []);
        setItems(enquiries as Array<Record<string, unknown>>);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Unable to load enquiries.");
      } finally { setLoading(false); }
    })();
  }, [token]);

  if (authLoading || loading) return <p className="p-6 text-sm text-deep-navy/60">Loading enquiries…</p>;
  if (authError) return <p className="p-6 text-sm text-red-700">{authError}</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-deep-navy">My Enquiries</h1>
        <p className="mt-1 text-sm text-deep-navy/60">Track enquiries you sent to cooperatives.</p>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <section className="rounded-2xl border border-deep-navy/10 bg-white p-6 shadow-sm">
        {items.length === 0 ? <p className="text-sm text-deep-navy/60">No enquiries yet.</p> : (
          <ul className="space-y-3">
            {items.map((raw) => { const e = raw as Record<string, unknown>; const listing = e.listing as { title?: string } | undefined; const createdAt = typeof e.created_at === 'string' ? e.created_at : ''; const id = String(e.id ?? ''); return (
              <li key={id} className="rounded-xl border border-deep-navy/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-deep-navy">{String(listing?.title ?? "Listing enquiry")} <span className="text-deep-navy/40">· {String(e.enquiry_reference ?? "")}</span></p>
                    <p className="mt-1 text-xs text-deep-navy/55">Status: {String(e.status ?? "").replaceAll("_", " ")} · {createdAt ? new Date(createdAt).toLocaleString() : "—"}</p>
                    <p className="mt-2 text-sm text-deep-navy/75 whitespace-pre-wrap">{String(e.message ?? "")}</p>
                  </div>
                  <div className="flex gap-2">
                    {typeof e.conversation_id === 'string' && <Link href={`/messages/${e.conversation_id}`} className="rounded-full border border-deep-navy/20 px-3 py-1.5 text-xs font-semibold text-deep-navy/70">Open chat</Link>}
                    {typeof e.listing_id === 'string' && <Link href={`/marketplace/${e.listing_id}`} className="rounded-full border border-deep-navy/20 px-3 py-1.5 text-xs font-semibold text-deep-navy/70">View listing</Link>}
                  </div>
                </div>
              </li>
            ); })}
          </ul>
        )}
      </section>
    </div>
  );
}
