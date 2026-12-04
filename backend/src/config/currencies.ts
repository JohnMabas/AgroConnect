/**
 * Phase 14: Centralized currency configuration
 *
 * All supported currencies are defined here.
 * - Paystack currently supports NGN, GHS, ZAR and USD.
 * - Other currencies may be added for display purposes without payment support.
 * - Never silently convert amounts; store the original currency on every record.
 */

export interface CurrencyConfig {
  code: string;        // ISO 4217, e.g. "NGN"
  symbol: string;      // Display symbol, e.g. "₦"
  name: string;        // Display name, e.g. "Nigerian Naira"
  exponent: number;    // Minor-unit exponent (2 = kobo/cent, 0 = whole units)
  paystackSupported: boolean;
  isDefault: boolean;
}

export const CURRENCIES: Readonly<Record<string, CurrencyConfig>> = {
  NGN: {
    code: "NGN",
    symbol: "₦",
    name: "Nigerian Naira",
    exponent: 2,
    paystackSupported: true,
    isDefault: true,
  },
  GHS: {
    code: "GHS",
    symbol: "GH₵",
    name: "Ghanaian Cedi",
    exponent: 2,
    paystackSupported: true,
    isDefault: false,
  },
  ZAR: {
    code: "ZAR",
    symbol: "R",
    name: "South African Rand",
    exponent: 2,
    paystackSupported: true,
    isDefault: false,
  },
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    exponent: 2,
    paystackSupported: true,
    isDefault: false,
  },
};

export const DEFAULT_CURRENCY = "NGN";

/** All supported currency codes */
export const SUPPORTED_CURRENCY_CODES = Object.keys(CURRENCIES);

/** Returns the currency config or throws for unknown codes */
export function getCurrency(code: string): CurrencyConfig {
  const config = CURRENCIES[code.toUpperCase()];
  if (!config) {
    throw new Error(`Unsupported currency code: ${code}`);
  }
  return config;
}

/** Format an amount in major units as a localised string */
export function formatCurrency(
  amount: number | string,
  code: string,
): string {
  const config = getCurrency(code);
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return `${config.symbol}${num.toLocaleString("en-NG", {
    minimumFractionDigits: config.exponent,
    maximumFractionDigits: config.exponent,
  })}`;
}

/** Convert major-unit amount to integer minor units for payment providers */
export function toMinorUnits(amount: number | string, code: string): number {
  const config = getCurrency(code);
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return Math.round(num * Math.pow(10, config.exponent));
}

/** Convert integer minor units to major-unit amount */
export function fromMinorUnits(minorUnits: number, code: string): number {
  const config = getCurrency(code);
  return minorUnits / Math.pow(10, config.exponent);
}
