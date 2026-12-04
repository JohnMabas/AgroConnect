/**
 * Phase 14: Centralized agricultural measurement units
 *
 * Farmers can list produce in any supported unit.
 * Buyers see the same unit that the seller selected.
 * Conversions are only performed when a valid conversion factor exists.
 * Bag/basket/crate sizes are not assumed — no silent conversion.
 */

export interface UnitConfig {
  code: string;       // The stored value, e.g. "kg"
  label: string;      // Display label, e.g. "Kilogram (kg)"
  short: string;      // Short display, e.g. "kg"
  category: "weight" | "volume" | "count" | "custom";
  /** SI base conversion factor (units per 1 kg or 1 litre where applicable) */
  siConversionFactor?: number;
}

export const AGRICULTURAL_UNITS: Readonly<Record<string, UnitConfig>> = {
  // Weight
  kg: {
    code: "kg",
    label: "Kilogram (kg)",
    short: "kg",
    category: "weight",
    siConversionFactor: 1,
  },
  g: {
    code: "g",
    label: "Gram (g)",
    short: "g",
    category: "weight",
    siConversionFactor: 0.001,
  },
  tonne: {
    code: "tonne",
    label: "Metric Tonne (tonne)",
    short: "tonne",
    category: "weight",
    siConversionFactor: 1000,
  },
  lb: {
    code: "lb",
    label: "Pound (lb)",
    short: "lb",
    category: "weight",
    siConversionFactor: 0.453592,
  },

  // Volume
  litre: {
    code: "litre",
    label: "Litre (L)",
    short: "L",
    category: "volume",
    siConversionFactor: 1,
  },

  // Count
  piece: {
    code: "piece",
    label: "Piece",
    short: "pc",
    category: "count",
  },
  dozen: {
    code: "dozen",
    label: "Dozen (12)",
    short: "doz",
    category: "count",
    siConversionFactor: 12,
  },

  // Agricultural custom units (no assumed weight conversion)
  bag: {
    code: "bag",
    label: "Bag",
    short: "bag",
    category: "custom",
    // No siConversionFactor — bag size varies by region and produce
  },
  crate: {
    code: "crate",
    label: "Crate",
    short: "crate",
    category: "custom",
  },
  basket: {
    code: "basket",
    label: "Basket",
    short: "basket",
    category: "custom",
  },
  bundle: {
    code: "bundle",
    label: "Bundle",
    short: "bundle",
    category: "custom",
  },
  tuber: {
    code: "tuber",
    label: "Tuber",
    short: "tuber",
    category: "custom",
  },
  head: {
    code: "head",
    label: "Head (livestock)",
    short: "head",
    category: "custom",
  },
};

/** Ordered list for dropdowns */
export const UNIT_OPTIONS: UnitConfig[] = Object.values(AGRICULTURAL_UNITS);

/** All supported unit codes */
export const SUPPORTED_UNITS = Object.keys(AGRICULTURAL_UNITS);

export function getUnit(code: string): UnitConfig | undefined {
  return AGRICULTURAL_UNITS[code];
}

/**
 * Convert amount from one unit to another.
 * Only valid when both units have known siConversionFactors.
 * Returns null when conversion is not defined.
 */
export function convertUnits(
  amount: number,
  fromCode: string,
  toCode: string,
): number | null {
  if (fromCode === toCode) return amount;
  const from = AGRICULTURAL_UNITS[fromCode];
  const to = AGRICULTURAL_UNITS[toCode];
  if (
    !from?.siConversionFactor ||
    !to?.siConversionFactor ||
    from.category !== to.category
  ) {
    return null; // Cannot convert — different categories or unknown factors
  }
  return (amount * from.siConversionFactor) / to.siConversionFactor;
}
