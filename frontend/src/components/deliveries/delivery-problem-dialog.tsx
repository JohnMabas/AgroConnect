"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { ReportDeliveryProblemPayload } from "@/lib/api";
import { Button, Select, Textarea } from "@/components/ui";

const CATEGORY_OPTIONS: Array<{
  value: ReportDeliveryProblemPayload["category"];
  label: string;
}> = [
  { value: "produce_not_received", label: "Produce not received" },
  { value: "damaged_produce", label: "Produce damaged" },
  { value: "wrong_quantity", label: "Wrong quantity delivered" },
  { value: "delayed_delivery", label: "Delivery delayed" },
  { value: "transporter_misconduct", label: "Transporter conduct issue" },
  { value: "other", label: "Something else" },
];

interface DeliveryProblemDialogProps {
  busy: boolean;
  error: string;
  onSubmit: (payload: ReportDeliveryProblemPayload) => void;
  onClose: () => void;
}

export function DeliveryProblemDialog({
  busy,
  error,
  onSubmit,
  onClose,
}: DeliveryProblemDialogProps) {
  const [category, setCategory] =
    useState<ReportDeliveryProblemPayload["category"]>("produce_not_received");
  const [description, setDescription] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setValidationError("Describe the problem in at least 10 characters.");
      return;
    }
    setValidationError("");
    onSubmit({ category, description: trimmed });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-navy/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="delivery-problem-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2
          id="delivery-problem-title"
          className="font-heading text-lg font-extrabold text-deep-navy"
        >
          Report a delivery problem
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-deep-navy/60">
          The report is recorded in the delivery history and shared with the
          other participants. This does not change the delivery status.
        </p>

        <div className="mt-5">
          <Select
            id="delivery-problem-category"
            label="What went wrong?"
            value={category}
            onChange={(event) => {
              setCategory(
                event.target.value as ReportDeliveryProblemPayload["category"],
              );
              setValidationError("");
            }}
            options={CATEGORY_OPTIONS}
          />
        </div>

        <div className="mt-4">
          <Textarea
            id="delivery-problem-description"
            label="Details"
            required
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setValidationError("");
            }}
            rows={4}
            placeholder="Describe what happened (at least 10 characters)"
          />
        </div>

        {(validationError || error) && (
          <p role="alert" className="mt-3 text-xs font-semibold text-red-600">
            {validationError || error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Submit report
          </Button>
        </div>
      </form>
    </div>
  );
}
