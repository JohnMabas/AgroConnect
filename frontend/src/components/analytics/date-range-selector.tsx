/**
 * Phase 13: Date Range Selector Component
 */

import type { DateRangePreset } from "@/lib/analytics-api";

interface DateRangeSelectorProps {
  value: DateRangePreset;
  onChange: (preset: DateRangePreset) => void;
  className?: string;
}

export function DateRangeSelector({
  value,
  onChange,
  className = "",
}: DateRangeSelectorProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as DateRangePreset)}
      className={`px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-2 focus:ring-[#176B45] focus:border-transparent ${className}`}
    >
      <option value="today">Today</option>
      <option value="last_7_days">Last 7 Days</option>
      <option value="last_30_days">Last 30 Days</option>
      <option value="last_90_days">Last 90 Days</option>
      <option value="this_year">This Year</option>
      <option value="last_year">Last Year</option>
      <option value="all_time">All Time</option>
    </select>
  );
}
