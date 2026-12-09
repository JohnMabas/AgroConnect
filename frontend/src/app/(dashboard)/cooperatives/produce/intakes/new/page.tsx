"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDashboardAuth } from "@/hooks/useDashboardAuth";
import { cooperativeApi, cooperativeProduceApi, cooperativeFarmerApi, type CooperativeFarmerData } from "@/lib/api";
import { Button } from "@/components/ui";

const UNITS = ["kg", "tonnes", "bags", "crates", "litres", "baskets", "pieces", "other"] as const;

function today(): string {
  return new Date().toISOString().split("T")[0]!;
}

const inputCls =
  "w-full rounded-lg border border-deep-navy/20 px-3 py-2 text-sm text-deep-navy placeholder-deep-navy/40 focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green";

export default function NewIntakePage() {
  const { token, loading: authLoading, error: authError } = useDashboardAuth();
  const router = useRouter();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [farmers, setFarmers] = useState<CooperativeFarmerData[]>([]);
  const [farmersLoading, setFarmersLoading] = useState(false);

  const [farmerId, setFarmerId] = useState("");
  const [selectedFarmer, setSelectedFarmer] = useState<CooperativeFarmerData | null>(null);
  const [farmerSearch, setFarmerSearch] = useState("");

  const [produceName, setProduceName] = useState("");
  const [category, setCategory] = useState("");
  const [variety, setVariety] = useState("");
  const [grade, setGrade] = useState("");
  const [declaredQty, setDeclaredQty] = useState("");
  const [receivedQty, setReceivedQty] = useState("");
  const [unit, setUnit] = useState<string>("kg");
  const [harvestDate, setHarvestDate] = useState("");
  const [intakeDate, setIntakeDate] = useState(today());
  const [collectionLocation, setCollectionLocation] = useState("");
  const [storageLocation, setStorageLocation] = useState("");
  const [storageArrangement, setStorageArrangement] = useState<"cooperative_warehouse" | "farm_based">("cooperative_warehouse");
  const [condition, setCondition] = useState("");
  const [notes, setNotes] = useState("");
  const [discrepancyExplanation, setDiscrepancyExplanation] = useState("");

  // Farmer confirmation
  const [recordConfirmation, setRecordConfirmation] = useState(false);
  const [confirmMethod, setConfirmMethod] = useState("verbal");
  const [confirmNotes, setConfirmNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!token) return;
    cooperativeApi.getMe(token).then((res: unknown) => {
      const data = res as { data?: { cooperative?: { id?: string } } };
      setCoopId(data?.data?.cooperative?.id ?? null);
    }).catch(() => setError("Could not load cooperative."));
  }, [token]);

  useEffect(() => {
    if (!token || !coopId) return;
    setFarmersLoading(true);
    cooperativeFarmerApi.list(token, { limit: 100, status: "active" }).then((res) => {
      setFarmers(res.data.farmers);
    }).catch(() => {}).finally(() => setFarmersLoading(false));
  }, [token, coopId]);

  const filteredFarmers = farmers.filter((f) =>
    !farmerSearch || f.full_name.toLowerCase().includes(farmerSearch.toLowerCase()) || f.farmer_id.includes(farmerSearch),
  );

  const declared = parseFloat(declaredQty) || 0;
  const received = parseFloat(receivedQty) || 0;
  const hasDiscrepancy = declared > 0 && received > 0 && declared !== received;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!farmerId) errors.farmer = "Please select a farmer.";
    if (!produceName.trim()) errors.produce_name = "Produce name is required.";
    if (!declaredQty || declared <= 0) errors.declared_quantity = "Declared quantity must be positive.";
    if (!receivedQty || received <= 0) errors.received_quantity = "Received quantity must be positive.";
    if (!intakeDate) errors.intake_date = "Intake date is required.";
    if (hasDiscrepancy && !discrepancyExplanation.trim()) errors.discrepancy_explanation = "Explanation required when quantities differ.";

    if (Object.keys(errors).length > 0) { setFieldErrors(errors); return; }

    setSubmitting(true);
    try {
      await cooperativeProduceApi.createIntake(
        coopId!,
        {
          farmer_id: farmerId,
          produce_name: produceName.trim(),
          produce_category: category.trim() || undefined,
          variety: variety.trim() || undefined,
          grade: grade.trim() || undefined,
          declared_quantity: declared,
          received_quantity: received,
          unit,
          harvest_date: harvestDate || undefined,
          intake_date: intakeDate,
          collection_location: collectionLocation.trim() || undefined,
          storage_location: storageLocation.trim() || undefined,
          storage_arrangement: storageArrangement,
          produce_condition: condition.trim() || undefined,
          notes: notes.trim() || undefined,
          discrepancy_explanation: discrepancyExplanation.trim() || undefined,
          farmer_confirmation: recordConfirmation ? { method: confirmMethod, notes: confirmNotes.trim() || undefined } : undefined,
        },
        token!,
      );
      router.push("/cooperatives/produce");
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? "Failed to record intake.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) return <div className="p-8 text-center text-sm text-deep-navy/50">Loading…</div>;
  if (authError) return <div className="p-8 text-center text-sm text-red-600">{authError}</div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-1 font-heading text-2xl font-bold text-deep-navy">Record Produce Intake</h1>
      <p className="mb-6 text-sm text-deep-navy/60">Record produce received from a registered farmer member.</p>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Farmer selection */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">1. Select Farmer</h2>
          <input
            className={inputCls}
            placeholder="Search farmer by name or ID…"
            value={farmerSearch}
            onChange={(e) => setFarmerSearch(e.target.value)}
          />
          {farmersLoading ? (
            <p className="mt-3 text-sm text-deep-navy/50">Loading farmers…</p>
          ) : filteredFarmers.length === 0 ? (
            <p className="mt-3 text-sm text-deep-navy/50">No active farmers found.</p>
          ) : (
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-deep-navy/10 divide-y divide-deep-navy/5">
              {filteredFarmers.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { setFarmerId(f.id); setSelectedFarmer(f); setFarmerSearch(f.full_name); }}
                  className={`w-full px-4 py-2 text-left text-sm transition-colors hover:bg-soft-bg ${farmerId === f.id ? "bg-agro-green/10" : ""}`}
                >
                  <span className="font-medium text-deep-navy">{f.full_name}</span>
                  <span className="ml-2 font-mono text-xs text-deep-navy/50">{f.farmer_id}</span>
                  {f.village && <span className="ml-2 text-xs text-deep-navy/40">· {f.village}</span>}
                </button>
              ))}
            </div>
          )}
          {fieldErrors.farmer && <p className="mt-1 text-xs text-red-600">{fieldErrors.farmer}</p>}

          {selectedFarmer && (
            <div className="mt-3 rounded-lg bg-soft-bg px-4 py-3 text-sm text-deep-navy/70">
              <span className="font-semibold text-deep-navy">{selectedFarmer.full_name}</span>
              {selectedFarmer.state_or_region && ` · ${selectedFarmer.state_or_region}`}
              {selectedFarmer.phone_number && ` · ${selectedFarmer.phone_number}`}
            </div>
          )}
        </section>

        {/* Produce information */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">2. Produce Details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Produce Name *</label>
              <input className={inputCls} value={produceName} onChange={(e) => setProduceName(e.target.value)} placeholder="e.g. Maize, Tomatoes" />
              {fieldErrors.produce_name && <p className="mt-1 text-xs text-red-600">{fieldErrors.produce_name}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Category</label>
              <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Cereals" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Variety</label>
              <input className={inputCls} value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="e.g. Hybrid 614" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Grade / Quality</label>
              <input className={inputCls} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g. Grade A" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Condition</label>
              <input className={inputCls} value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="e.g. Good" />
            </div>
          </div>
        </section>

        {/* Quantities */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">3. Quantities</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Farmer Declared *</label>
              <input type="number" min="0" step="any" className={inputCls} value={declaredQty} onChange={(e) => setDeclaredQty(e.target.value)} placeholder="0" />
              {fieldErrors.declared_quantity && <p className="mt-1 text-xs text-red-600">{fieldErrors.declared_quantity}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Physically Received *</label>
              <input type="number" min="0" step="any" className={inputCls} value={receivedQty} onChange={(e) => setReceivedQty(e.target.value)} placeholder="0" />
              {fieldErrors.received_quantity && <p className="mt-1 text-xs text-red-600">{fieldErrors.received_quantity}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Unit *</label>
              <select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          {hasDiscrepancy && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-sm font-semibold text-amber-800">
                ⚠ Discrepancy: Declared {declaredQty} but received {receivedQty} {unit} (difference: {(received - declared).toFixed(3)})
              </p>
              <p className="mt-1 text-xs text-amber-700">An explanation is required.</p>
              <textarea
                className="mt-2 w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-deep-navy focus:border-agro-green focus:outline-none focus:ring-1 focus:ring-agro-green"
                rows={2}
                value={discrepancyExplanation}
                onChange={(e) => setDiscrepancyExplanation(e.target.value)}
                placeholder="Explain the discrepancy…"
              />
              {fieldErrors.discrepancy_explanation && <p className="mt-1 text-xs text-red-600">{fieldErrors.discrepancy_explanation}</p>}
            </div>
          )}
        </section>

        {/* Dates and location */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">4. Dates & Location</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Intake Date *</label>
              <input type="date" className={inputCls} value={intakeDate} onChange={(e) => setIntakeDate(e.target.value)} max={today()} />
              {fieldErrors.intake_date && <p className="mt-1 text-xs text-red-600">{fieldErrors.intake_date}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Harvest Date</label>
              <input type="date" className={inputCls} value={harvestDate} onChange={(e) => setHarvestDate(e.target.value)} max={today()} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Collection Location</label>
              <input className={inputCls} value={collectionLocation} onChange={(e) => setCollectionLocation(e.target.value)} placeholder="Farm or village name" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Storage Location</label>
              <input className={inputCls} value={storageLocation} onChange={(e) => setStorageLocation(e.target.value)} placeholder="Warehouse or store name" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-deep-navy/80">Storage Arrangement</label>
              <select className={inputCls} value={storageArrangement} onChange={(e) => setStorageArrangement(e.target.value as "cooperative_warehouse" | "farm_based")}>
                <option value="cooperative_warehouse">Cooperative Warehouse (physically delivered)</option>
                <option value="farm_based">Farm-Based (recorded at farm, not yet collected)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Farmer confirmation */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <div className="mb-3 flex items-center gap-3">
            <input
              id="recordConfirm"
              type="checkbox"
              className="h-4 w-4 rounded border-deep-navy/30 accent-agro-green"
              checked={recordConfirmation}
              onChange={(e) => setRecordConfirmation(e.target.checked)}
            />
            <label htmlFor="recordConfirm" className="cursor-pointer font-heading text-base font-semibold text-deep-navy">
              5. Record Farmer Confirmation Now
            </label>
          </div>
          <p className="mb-3 text-xs text-deep-navy/50">
            The farmer has confirmed the quantity at the time of recording. You can also confirm separately after submission.
          </p>
          {recordConfirmation && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-deep-navy/80">Confirmation Method</label>
                <select className={inputCls} value={confirmMethod} onChange={(e) => setConfirmMethod(e.target.value)}>
                  <option value="verbal">Verbal</option>
                  <option value="signature">Signature</option>
                  <option value="thumbprint">Thumbprint</option>
                  <option value="witnessed">Witnessed</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-deep-navy/80">Notes</label>
                <input className={inputCls} value={confirmNotes} onChange={(e) => setConfirmNotes(e.target.value)} placeholder="Optional witness, context…" />
              </div>
            </div>
          )}
        </section>

        {/* Additional notes */}
        <section className="rounded-xl border border-deep-navy/10 bg-white p-5">
          <h2 className="mb-4 font-heading text-base font-semibold text-deep-navy">6. Additional Notes</h2>
          <textarea
            className={`${inputCls} resize-none`}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional observations…"
          />
        </section>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => router.back()} disabled={submitting}>Cancel</Button>
          <Button type="submit" variant="primary" size="md" loading={submitting}>Record Intake</Button>
        </div>
      </form>
    </div>
  );
}
