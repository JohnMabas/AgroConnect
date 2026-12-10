"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import {
  cooperativeApi,
  cooperativeProduceApi,
  cooperativeListingsApi,
  type InventoryBatchData,
} from "@/lib/api";
import { Button } from "@/components/ui";

const inputCls =
  "w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green";

interface BatchSelection {
  batch: InventoryBatchData;
  quantity: string;
  agreed_price: string;
  pricing_model: "fixed" | "commission" | "agreed_margin";
  authorization_method: string;
  authorization_notes: string;
}

export default function NewCoopListingPage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const router = useRouter();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [batches, setBatches] = useState<InventoryBatchData[]>([]);
  const [batchSearch, setBatchSearch] = useState("");
  const [batchesLoading, setBatchesLoading] = useState(false);

  // Listing fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [produce_name, setProduceName] = useState("");
  const [produce_category, setProduceCategory] = useState("");
  const [variety, setVariety] = useState("");
  const [grade, setGrade] = useState("");
  const [price_per_unit, setPricePerUnit] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [unit, setUnit] = useState("kg");
  const [state_or_region, setStateOrRegion] = useState("");
  const [local_government_area, setLga] = useState("");
  const [collection_location, setCollectionLocation] = useState("");
  const [expiry_date, setExpiryDate] = useState("");

  // Selected batch allocations
  const [selections, setSelections] = useState<BatchSelection[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const d = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(d?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setBatchesLoading(true);
    cooperativeProduceApi.listBatches(coopId, { limit: 100, status: "active" }, token)
      .then((res) => setBatches(res.data.batches))
      .catch(() => {})
      .finally(() => setBatchesLoading(false));
  }, [token, coopId]);

  const filteredBatches = batches.filter((b) =>
    !batchSearch ||
    b.produce_name.toLowerCase().includes(batchSearch.toLowerCase()) ||
    b.batch_reference.includes(batchSearch) ||
    (b.farmer?.full_name ?? "").toLowerCase().includes(batchSearch.toLowerCase()),
  );

  function toggleBatch(batch: InventoryBatchData) {
    const exists = selections.find((s) => s.batch.id === batch.id);
    if (exists) {
      setSelections((prev) => prev.filter((s) => s.batch.id !== batch.id));
    } else {
      setSelections((prev) => [
        ...prev,
        {
          batch,
          quantity: String(batch.available_quantity),
          agreed_price: "",
          pricing_model: "fixed",
          authorization_method: "verbal",
          authorization_notes: "",
        },
      ]);
      // Auto-fill produce name from first batch
      if (!produce_name) setProduceName(batch.produce_name);
      if (!produce_category && batch.produce_category) setProduceCategory(batch.produce_category);
      if (!grade && batch.grade) setGrade(batch.grade);
      if (!unit) setUnit(batch.unit);
      if (!state_or_region && batch.farmer?.state_or_region) setStateOrRegion(batch.farmer.state_or_region ?? "");
    }
  }

  function updateSelection(batchId: string, field: keyof Omit<BatchSelection, "batch">, value: string) {
    setSelections((prev) => prev.map((s) => s.batch.id === batchId ? { ...s, [field]: value } : s));
  }

  const totalQty = selections.reduce((sum, s) => sum + (parseFloat(s.quantity) || 0), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!title.trim()) errors.title = "Title is required.";
    if (!produce_name.trim()) errors.produce_name = "Produce name is required.";
    if (!price_per_unit || parseFloat(price_per_unit) <= 0) errors.price_per_unit = "A positive price is required.";
    if (selections.length === 0) errors.batches = "Select at least one inventory batch.";
    for (const s of selections) {
      const q = parseFloat(s.quantity);
      if (!q || q <= 0) errors[`qty_${s.batch.id}`] = "Quantity must be positive.";
      if (q > Number(s.batch.available_quantity)) errors[`qty_${s.batch.id}`] = `Max available: ${s.batch.available_quantity} ${s.batch.unit}.`;
    }

    if (Object.keys(errors).length > 0) { setFieldErrors(errors); return; }

    setSubmitting(true);
    try {
      const batch_allocations = selections.map((s) => ({
        batch_id: s.batch.id,
        quantity: parseFloat(s.quantity),
        agreed_price_per_unit: s.agreed_price ? parseFloat(s.agreed_price) : undefined,
        pricing_model: s.pricing_model,
        authorization_method: s.authorization_method,
        authorization_notes: s.authorization_notes || undefined,
      }));

      await cooperativeListingsApi.create(coopId!, {
        title: title.trim(),
        description: description.trim() || undefined,
        produce_name: produce_name.trim(),
        produce_category: produce_category.trim() || undefined,
        variety: variety.trim() || undefined,
        grade: grade.trim() || undefined,
        price_per_unit: parseFloat(price_per_unit),
        currency,
        unit,
        state_or_region: state_or_region.trim() || undefined,
        local_government_area: local_government_area.trim() || undefined,
        collection_location: collection_location.trim() || undefined,
        expiry_date: expiry_date || undefined,
        batch_allocations,
      }, token!);
      router.push("/cooperatives/listings");
    } catch (err: unknown) {
      setError((err as { message?: string }).message ?? "Failed to create listing.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-1 font-heading text-2xl font-bold text-deep-navy">Create Marketplace Listing</h1>
      <p className="mb-6 text-sm text-deep-navy/60">
        List cooperative-managed produce on the unified AgroConnect marketplace.
      </p>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Product information */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">1. Product Information</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Listing Title *</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Premium Plateau Maize — 45 bags" />
              {fieldErrors.title && <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Produce Name *</label>
              <input className={inputCls} value={produce_name} onChange={(e) => setProduceName(e.target.value)} placeholder="e.g. Maize" />
              {fieldErrors.produce_name && <p className="mt-1 text-xs text-red-600">{fieldErrors.produce_name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Category</label>
              <input className={inputCls} value={produce_category} onChange={(e) => setProduceCategory(e.target.value)} placeholder="e.g. Cereals" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Variety</label>
              <input className={inputCls} value={variety} onChange={(e) => setVariety(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Grade / Quality</label>
              <input className={inputCls} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g. Grade A" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Price per Unit *</label>
              <div className="flex gap-2">
                <select className="rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy w-20 focus:border-agro-green focus:outline-none" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option>NGN</option><option>USD</option><option>GHS</option>
                </select>
                <input type="number" min="0" step="any" className={inputCls} value={price_per_unit} onChange={(e) => setPricePerUnit(e.target.value)} placeholder="0.00" />
              </div>
              {fieldErrors.price_per_unit && <p className="mt-1 text-xs text-red-600">{fieldErrors.price_per_unit}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Unit</label>
              <select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)}>
                {["kg", "tonnes", "bags", "crates", "litres", "baskets", "pieces", "other"].map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">State / Region</label>
              <input className={inputCls} value={state_or_region} onChange={(e) => setStateOrRegion(e.target.value)} placeholder="Plateau" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">LGA</label>
              <input className={inputCls} value={local_government_area} onChange={(e) => setLga(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Collection Location</label>
              <input className={inputCls} value={collection_location} onChange={(e) => setCollectionLocation(e.target.value)} placeholder="Cooperative warehouse address" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Expiry Date</label>
              <input type="date" className={inputCls} value={expiry_date} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Description</label>
              <textarea className={`${inputCls} resize-none`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Quality notes, packaging, collection arrangement…" />
            </div>
          </div>
        </section>

        {/* 2. Select inventory batches */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-1 font-heading text-base font-semibold text-deep-navy">2. Select Inventory Batches</h2>
          <p className="mb-3 text-xs text-deep-navy/50">Only verified batches are shown. Each batch traces back to its source farmer.</p>
          <input
            className={`${inputCls} mb-3`}
            placeholder="Search by produce, batch ref, or farmer…"
            value={batchSearch}
            onChange={(e) => setBatchSearch(e.target.value)}
          />
          {fieldErrors.batches && <p className="mb-2 text-xs text-red-600">{fieldErrors.batches}</p>}
          {batchesLoading ? (
            <p className="text-sm text-deep-navy/50">Loading batches…</p>
          ) : filteredBatches.length === 0 ? (
            <p className="text-sm text-deep-navy/50">No active verified batches found. Verify an intake to create a batch.</p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-deep-navy/10 divide-y divide-deep-navy/5">
              {filteredBatches.map((b) => {
                const selected = selections.some((s) => s.batch.id === b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBatch(b)}
                    className={`w-full px-4 py-3 text-left text-sm transition-colors hover:bg-soft-bg ${selected ? "bg-agro-green/10" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-medium text-deep-navy">{b.produce_name}</span>
                        {b.grade && <span className="ml-1 text-xs text-deep-navy/50">({b.grade})</span>}
                        <span className="ml-2 font-mono text-xs text-deep-navy/50">{b.batch_reference}</span>
                      </div>
                      <span className="text-xs text-agro-green font-semibold shrink-0">{b.available_quantity} {b.unit} avail.</span>
                    </div>
                    <p className="mt-0.5 text-xs text-deep-navy/50">{b.farmer?.full_name} · {b.farmer?.state_or_region ?? "—"}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Configure selected allocations */}
        {selections.length > 0 && (
          <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
            <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">
              3. Configure Allocations
              <span className="ml-2 text-sm font-normal text-deep-navy/60">Total: {totalQty.toFixed(3)} {unit}</span>
            </h2>
            <div className="space-y-5">
              {selections.map((s) => (
                <div key={s.batch.id} className="rounded-lg border border-deep-navy/10 bg-soft-bg p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <p className="font-semibold text-deep-navy">{s.batch.produce_name}</p>
                      <p className="text-xs text-deep-navy/50">{s.batch.farmer?.full_name} · {s.batch.batch_reference}</p>
                      <p className="text-xs text-agro-green">{s.batch.available_quantity} {s.batch.unit} available</p>
                    </div>
                    <button type="button" onClick={() => setSelections((prev) => prev.filter((x) => x.batch.id !== s.batch.id))} className="text-xs text-red-500 hover:underline">Remove</button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-deep-navy/70">Quantity to allocate *</label>
                      <input type="number" min="0" step="any" className={inputCls} value={s.quantity} onChange={(e) => updateSelection(s.batch.id, "quantity", e.target.value)} />
                      {fieldErrors[`qty_${s.batch.id}`] && <p className="mt-1 text-xs text-red-600">{fieldErrors[`qty_${s.batch.id}`]}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-deep-navy/70">Farmer's agreed price (optional)</label>
                      <input type="number" min="0" step="any" className={inputCls} value={s.agreed_price} onChange={(e) => updateSelection(s.batch.id, "agreed_price", e.target.value)} placeholder={`min price per ${s.batch.unit}`} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-deep-navy/70">Pricing model</label>
                      <select className={inputCls} value={s.pricing_model} onChange={(e) => updateSelection(s.batch.id, "pricing_model", e.target.value)}>
                        <option value="fixed">Fixed price</option>
                        <option value="commission">Commission model</option>
                        <option value="agreed_margin">Agreed margin</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-deep-navy/70">Farmer authorization method</label>
                      <select className={inputCls} value={s.authorization_method} onChange={(e) => updateSelection(s.batch.id, "authorization_method", e.target.value)}>
                        <option value="verbal">Verbal</option>
                        <option value="signature">Signature</option>
                        <option value="thumbprint">Thumbprint</option>
                        <option value="witnessed">Witnessed</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-deep-navy/70">Authorization notes</label>
                      <input className={inputCls} value={s.authorization_notes} onChange={(e) => updateSelection(s.batch.id, "authorization_notes", e.target.value)} placeholder="Optional witness, context…" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => router.back()} disabled={submitting}>Cancel</Button>
          <Button type="submit" variant="primary" size="md" loading={submitting} disabled={selections.length === 0}>
            Save as Draft
          </Button>
        </div>
      </form>
    </div>
  );
}
