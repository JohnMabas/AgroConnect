"use client";

/**
 * Phase 14: International phone input
 *
 * Phone number input with country calling-code selector.
 * The calling code follows the selected country in the LocationSelector flow.
 * The number is normalized to E.164 (+<code><number>) on submit.
 * Phone is contact information only — verification is via email.
 */

import { useState, useEffect, useId } from "react";
import { locationsApi, type CountryData } from "@/lib/locations-api";

export interface PhoneInputValue {
  calling_code: string;   // e.g. "234"
  national_number: string; // e.g. "8031234567" (no leading zero)
}

export const EMPTY_PHONE: PhoneInputValue = {
  calling_code: "",
  national_number: "",
};

interface PhoneInputProps {
  value: PhoneInputValue;
  onChange: (value: PhoneInputValue) => void;
  /** ISO2 code of the country to default the calling code to */
  countryIso2: string;
  label?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
}

/** Simple digit validation per calling code family */
function isValidNationalNumber(national: string, callingCode: string): boolean {
  const n = national.replace(/\D/g, "");
  if (!n) return false;
  // most African national numbers are 6–10 digits
  if (n.length < 6 || n.length > 10) return false;
  // Egypt and Nigeria allow leading zero — handled by strip below
  return true;
}

/** Convert to E.164 international format */
export function toE164(value: PhoneInputValue): string | null {
  const code = value.calling_code.replace(/\D/g, "");
  const national = value.national_number.replace(/\D/g, "").replace(/^0+/, "");
  if (!code || !national) return null;
  return `+${code}${national}`;
}

export function PhoneInput({
  value,
  onChange,
  countryIso2,
  label = "Phone number",
  placeholder = "803 123 4567",
  error,
  required = false,
  disabled = false,
  id,
}: PhoneInputProps) {
  const autoId = useId();
  const inputId = id ?? `phone-${autoId}`;

  const [countries, setCountries] = useState<CountryData[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Load countries to get calling codes
  useEffect(() => {
    locationsApi
      .listCountries(false)
      .then(setCountries)
      .catch(console.error);
  }, []);

  // When countryIso2 changes, sync the calling code
  useEffect(() => {
    if (!countries.length) return;
    const match = countries.find((c) => c.iso2 === countryIso2);
    if (match?.phone_code && match.phone_code !== value.calling_code) {
      onChange({ ...value, calling_code: match.phone_code });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryIso2, countries]);

  const filtered = search.trim()
    ? countries.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.phone_code?.includes(search),
      )
    : countries;

  const selected = countries.find((c) => c.phone_code === value.calling_code);

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold text-deep-navy">
        {label}
        {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
      </label>

      <div
        className={[
          "flex items-stretch overflow-hidden rounded-xl border transition-colors",
          error
            ? "border-red-400 bg-red-50"
            : "border-deep-navy/20 bg-white focus-within:border-agro-green focus-within:ring-2 focus-within:ring-agro-green/30",
        ].join(" ")}
      >
        {/* Calling-code selector */}
        <div className="relative">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label="Country calling code"
            className="flex h-full items-center gap-1 border-r border-deep-navy/10 bg-gray-50 px-3 text-sm font-medium text-deep-navy hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="text-deep-navy/60">+</span>
            <span>{value.calling_code || "…"}</span>
            <svg
              className={`h-3 w-3 text-deep-navy/40 transition-transform ${open ? "rotate-180" : ""}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {open && (
            <div
              className="absolute left-0 top-full z-50 mt-1 w-72 overflow-hidden rounded-xl border border-deep-navy/15 bg-white shadow-xl"
              role="listbox"
              aria-label="Countries and calling codes"
            >
              <div className="border-b border-deep-navy/10 p-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search country…"
                  autoFocus
                  aria-label="Search country calling code"
                  className="w-full rounded-lg border border-deep-navy/15 bg-gray-50 px-3 py-2 text-sm text-deep-navy placeholder:text-deep-navy/35 outline-none focus:border-agro-green"
                />
              </div>
              <ul className="max-h-60 overflow-y-auto">
                {filtered.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-deep-navy/50">No results</li>
                ) : (
                  filtered.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={c.phone_code === value.calling_code}
                        onClick={() => {
                          onChange({ ...value, calling_code: c.phone_code ?? "" });
                          setOpen(false);
                          setSearch("");
                        }}
                        className={[
                          "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors",
                          c.phone_code === value.calling_code
                            ? "bg-agro-green/10 font-semibold text-agro-green"
                            : "text-deep-navy hover:bg-gray-50",
                        ].join(" ")}
                      >
                        <span className="flex-1 truncate">{c.name}</span>
                        <span className="text-deep-navy/60">+{c.phone_code}</span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        {/* National number input */}
        <input
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          disabled={disabled}
          value={value.national_number}
          onChange={(e) => {
            // digits and spaces only
            const v = e.target.value.replace(/[^\d\s]/g, "");
            onChange({ ...value, national_number: v });
          }}
          placeholder={placeholder}
          aria-invalid={!!error}
          className="w-full bg-transparent px-4 py-3 text-sm text-deep-navy placeholder:text-deep-navy/35 outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <p className="text-xs text-deep-navy/45">
        {selected ? `${selected.name} (+${selected.phone_code})` : "Used for contact only — verification is sent to your email."}
      </p>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}
