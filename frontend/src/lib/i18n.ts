/**
 * Phase 14: i18n architecture
 *
 * Centralizes all user-facing strings. English is the only fully implemented
 * language. The structure supports adding Hausa, Yoruba, Igbo and Nigerian
 * Pidgin translations without changing component code.
 *
 * Usage:
 *   import { t, useTranslations } from "@/lib/i18n";
 *   const { t } = useTranslations();  // React hook (future: reads user preference)
 *   t("common.save")  // → "Save"
 *
 * Rules:
 * - Never mark a language as fully supported until its translations are complete.
 * - Never auto-translate agricultural, payment or legal text.
 * - Fallback is always English.
 */

// ─── Supported language codes ─────────────────────────────────────────────

export type LanguageCode = "en" | "ha" | "yo" | "ig" | "pcm";

export const SUPPORTED_LANGUAGES: Array<{ code: LanguageCode; label: string; nativeLabel: string; fullyTranslated: boolean }> = [
  { code: "en",  label: "English",           nativeLabel: "English",    fullyTranslated: true  },
  { code: "ha",  label: "Hausa",             nativeLabel: "Hausa",      fullyTranslated: false },
  { code: "yo",  label: "Yoruba",            nativeLabel: "Yorùbá",     fullyTranslated: false },
  { code: "ig",  label: "Igbo",              nativeLabel: "Igbo",       fullyTranslated: false },
  { code: "pcm", label: "Nigerian Pidgin",   nativeLabel: "Naijá",      fullyTranslated: false },
];

export const DEFAULT_LANGUAGE: LanguageCode = "en";

// ─── Translation keys ─────────────────────────────────────────────────────

export interface Translations {
  common: {
    save: string;
    cancel: string;
    submit: string;
    loading: string;
    search: string;
    close: string;
    back: string;
    next: string;
    confirm: string;
    delete: string;
    edit: string;
    view: string;
    yes: string;
    no: string;
    required: string;
    optional: string;
    error: string;
    success: string;
  };
  location: {
    country: string;
    state: string;
    lga: string;
    community: string;
    selectCountry: string;
    selectState: string;
    selectLGA: string;
    selectCountryFirst: string;
    selectStateFirst: string;
    searchPlaceholder: string;
    noResults: string;
  };
  auth: {
    login: string;
    logout: string;
    register: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    fullName: string;
    forgotPassword: string;
  };
  marketplace: {
    listings: string;
    filters: string;
    location: string;
    priceRange: string;
    category: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    noListings: string;
    contactFarmer: string;
  };
}

// ─── English translations (the only complete set) ─────────────────────────

export const en: Translations = {
  common: {
    save: "Save",
    cancel: "Cancel",
    submit: "Submit",
    loading: "Loading…",
    search: "Search",
    close: "Close",
    back: "Back",
    next: "Next",
    confirm: "Confirm",
    delete: "Delete",
    edit: "Edit",
    view: "View",
    yes: "Yes",
    no: "No",
    required: "Required",
    optional: "Optional",
    error: "Error",
    success: "Success",
  },
  location: {
    country: "Country",
    state: "State / Region",
    lga: "Local Government Area",
    community: "City / Community",
    selectCountry: "Select country",
    selectState: "Select state",
    selectLGA: "Select LGA",
    selectCountryFirst: "Select a country first",
    selectStateFirst: "Select a state first",
    searchPlaceholder: "Search…",
    noResults: "No results",
  },
  auth: {
    login: "Sign in",
    logout: "Sign out",
    register: "Create account",
    email: "Email address",
    phone: "Phone number",
    password: "Password",
    confirmPassword: "Confirm password",
    fullName: "Full name",
    forgotPassword: "Forgot password?",
  },
  marketplace: {
    listings: "Listings",
    filters: "Filters",
    location: "Location",
    priceRange: "Price range",
    category: "Category",
    sortNewest: "Newest first",
    sortPriceAsc: "Price: low to high",
    sortPriceDesc: "Price: high to low",
    noListings: "No listings found",
    contactFarmer: "Contact Farmer",
  },
};

// Partial stubs for future languages — not yet usable in production
export const ha: Partial<Translations> = {};
export const yo: Partial<Translations> = {};
export const ig: Partial<Translations> = {};
export const pcm: Partial<Translations> = {};

const translationMap: Record<LanguageCode, Partial<Translations>> = {
  en,
  ha,
  yo,
  ig,
  pcm,
};

// ─── Translation function ─────────────────────────────────────────────────

/** Synchronous translation lookup with English fallback */
export function t(key: string, lang: LanguageCode = DEFAULT_LANGUAGE): string {
  const parts = key.split(".");
  let value: unknown = translationMap[lang];
  for (const part of parts) {
    if (value && typeof value === "object") {
      value = (value as Record<string, unknown>)[part];
    } else {
      value = undefined;
      break;
    }
  }
  // Fall back to English
  if (typeof value !== "string") {
    value = en as unknown;
    for (const part of parts) {
      if (value && typeof value === "object") {
        value = (value as Record<string, unknown>)[part];
      } else {
        return key; // Key not found — return raw key
      }
    }
  }
  return typeof value === "string" ? value : key;
}
