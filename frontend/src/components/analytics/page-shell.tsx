/**
 * Phase 13: Analytics Page Shell
 * Shared layout for every analytics page
 */

"use client";

import { type ReactNode } from "react";
import { DateRangeSelector } from "./date-range-selector";
import type { DateRangePreset } from "@/lib/analytics-api";

interface AnalyticsPageShellProps {
  title: string;
  subtitle?: string;
  preset: DateRangePreset;
  onPresetChange: (p: DateRangePreset) => void;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function AnalyticsPageShell({
  title,
  subtitle,
  preset,
  onPresetChange,
  loading,
  error,
  onRetry,
  actions,
  children,
}: AnalyticsPageShellProps) {
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#18324B]">{title}</h1>
          {subtitle && (
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {actions}
          <DateRangeSelector value={preset} onChange={onPresetChange} />
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-gray-100 animate-pulse rounded-lg"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center justify-between">
          <p className="text-red-800 text-sm">{error}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-3 py-1 text-sm text-red-700 border border-red-300 rounded hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {!loading && !error && children}
    </div>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────

export function SectionHeading({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-lg font-semibold text-[#18324B]">{title}</h2>
      {actions}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <span className="text-4xl mb-3">📊</span>
      <p className="text-sm">{message}</p>
    </div>
  );
}

// ─── Data Table ───────────────────────────────────────────────────────────────

interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
}

interface DataTableProps<T extends Record<string, unknown>> {
  columns: Column<T>[];
  rows: T[];
  emptyMessage?: string;
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  emptyMessage = "No data",
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            {columns.map((col) => (
              <th
                key={String(col.key)}
                className={`pb-2 font-medium text-gray-600 ${
                  col.align === "right"
                    ? "text-right pr-2"
                    : col.align === "center"
                    ? "text-center"
                    : "text-left"
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              className="border-b border-gray-100 hover:bg-gray-50"
            >
              {columns.map((col) => (
                <td
                  key={String(col.key)}
                  className={`py-2 ${
                    col.align === "right"
                      ? "text-right pr-2"
                      : col.align === "center"
                      ? "text-center"
                      : "text-left"
                  }`}
                >
                  {col.render
                    ? col.render(row)
                    : (row[col.key as keyof T] as ReactNode)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Export Button ────────────────────────────────────────────────────────────

interface ExportButtonProps {
  reportType: string;
  preset: DateRangePreset;
  token: string;
  disabled?: boolean;
}

export function ExportButton({ reportType, preset, token, disabled }: ExportButtonProps) {
  async function handleExport() {
    try {
      const { analyticsApi, downloadCSV } = await import("@/lib/analytics-api");
      const blob = await analyticsApi.exportCSV(token, reportType, { preset });
      downloadCSV(blob, `${reportType}-${preset}-${Date.now()}.csv`);
    } catch {
      alert("Export failed. Please try again.");
    }
  }

  return (
    <button
      onClick={handleExport}
      disabled={disabled}
      className="flex items-center gap-1 px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      ⬇ Export CSV
    </button>
  );
}
