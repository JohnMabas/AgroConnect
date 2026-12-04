/**
 * Phase 13: Sparkline Chart Component
 * SVG-based sparkline — no charting library required
 */

import type { TrendDataPoint } from "@/lib/analytics-api";

interface SparklineProps {
  data: TrendDataPoint[];
  width?: number;
  height?: number;
  color?: string;
  fill?: boolean;
  label?: string;
}

export function Sparkline({
  data,
  width = 200,
  height = 50,
  color = "#176B45",
  fill = true,
  label,
}: SparklineProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-12 text-xs text-gray-400">
        No data
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const pad = 4;
  const w = width - pad * 2;
  const h = height - pad * 2;

  const points = data.map((d, i) => {
    const x = pad + (i / Math.max(data.length - 1, 1)) * w;
    const y = pad + h - ((d.value - min) / range) * h;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const polyline = points.join(" ");
  const areaPath = `M${points[0]} L${points.join(" L")} L${(pad + w).toFixed(1)},${pad + h} L${pad},${pad + h} Z`;

  return (
    <div>
      {label && (
        <p className="text-xs text-gray-500 mb-1">{label}</p>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height }}
        aria-label={label}
      >
        {fill && (
          <path
            d={areaPath}
            fill={color}
            fillOpacity={0.12}
          />
        )}
        <polyline
          points={polyline}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Last value dot */}
        {data.length > 0 && (
          <circle
            cx={points[points.length - 1].split(",")[0]}
            cy={points[points.length - 1].split(",")[1]}
            r={3}
            fill={color}
          />
        )}
      </svg>
    </div>
  );
}

// ─── Bar Chart ────────────────────────────────────────────────────────────────

interface BarItem {
  label: string;
  value: number;
  color?: string;
}

interface SimpleBarChartProps {
  items: BarItem[];
  formatValue?: (v: number) => string;
  color?: string;
  title?: string;
}

export function SimpleBarChart({
  items,
  formatValue = (v) => String(v),
  color = "#176B45",
  title,
}: SimpleBarChartProps) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-24 text-sm text-gray-400">
        No data
      </div>
    );
  }

  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <div>
      {title && (
        <p className="text-sm font-medium text-gray-700 mb-2">{title}</p>
      )}
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-2">
            <div className="w-28 text-xs text-gray-600 truncate shrink-0">
              {item.label}
            </div>
            <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${(item.value / max) * 100}%`,
                  backgroundColor: item.color ?? color,
                }}
              />
            </div>
            <div className="w-20 text-xs text-right text-gray-700 shrink-0">
              {formatValue(item.value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Doughnut Chart ───────────────────────────────────────────────────────────

interface DoughnutSlice {
  label: string;
  value: number;
  color: string;
}

interface DoughnutChartProps {
  slices: DoughnutSlice[];
  size?: number;
  title?: string;
}

export function DoughnutChart({
  slices,
  size = 120,
  title,
}: DoughnutChartProps) {
  const nonZero = slices.filter((s) => s.value > 0);
  const total = nonZero.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-24 text-sm text-gray-400">
        No data
      </div>
    );
  }

  const radius = size / 2 - 10;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const paths = nonZero.map((slice) => {
    const pct = slice.value / total;
    const start = cumulativePercent * circumference;
    const dash = pct * circumference;
    cumulativePercent += pct;
    return { ...slice, start, dash };
  });

  return (
    <div>
      {title && (
        <p className="text-sm font-medium text-gray-700 mb-2">{title}</p>
      )}
      <div className="flex items-center gap-4">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          style={{ width: size, height: size, transform: "rotate(-90deg)" }}
        >
          {/* Background circle */}
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#f3f4f6" strokeWidth={18} />
          {paths.map((p) => (
            <circle
              key={p.label}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={p.color}
              strokeWidth={18}
              strokeDasharray={`${p.dash} ${circumference - p.dash}`}
              strokeDashoffset={-p.start}
            />
          ))}
        </svg>
        <div className="space-y-1">
          {nonZero.map((s) => (
            <div key={s.label} className="flex items-center gap-2 text-xs">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-gray-700">
                {s.label}{" "}
                <span className="text-gray-500">
                  ({((s.value / total) * 100).toFixed(1)}%)
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Trend Line Chart (SVG) ───────────────────────────────────────────────────

interface TrendChartProps {
  data: TrendDataPoint[];
  height?: number;
  color?: string;
  title?: string;
  formatValue?: (v: number) => string;
}

export function TrendChart({
  data,
  height = 120,
  color = "#176B45",
  title,
  formatValue = (v) => v.toLocaleString(),
}: TrendChartProps) {
  if (data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-sm text-gray-400 bg-gray-50 rounded-lg"
      >
        No data for this period
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const min = 0;
  const max = Math.max(...values, 1);
  const range = max - min;

  const padX = 4;
  const padY = 8;
  const viewW = 600;
  const plotW = viewW - padX * 2;
  const plotH = height - padY * 2;

  const x = (i: number) =>
    (padX + (i / Math.max(data.length - 1, 1)) * plotW).toFixed(1);
  const y = (v: number) =>
    (padY + plotH - ((v - min) / range) * plotH).toFixed(1);

  const points = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  const areaD = `M${x(0)},${y(data[0]?.value ?? 0)} ${data
    .map((d, i) => `L${x(i)},${y(d.value)}`)
    .join(" ")} L${x(data.length - 1)},${padY + plotH} L${x(0)},${padY + plotH} Z`;

  // Sample every Nth label to avoid overcrowding
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div>
      {title && (
        <p className="text-sm font-medium text-gray-700 mb-1">{title}</p>
      )}
      <svg
        viewBox={`0 0 ${viewW} ${height}`}
        className="w-full"
        style={{ height }}
        aria-label={title}
      >
        {/* Area fill */}
        <path d={areaD} fill={color} fillOpacity={0.1} />
        {/* Line */}
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* X-axis labels */}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text
              key={i}
              x={x(i)}
              y={height - 1}
              textAnchor="middle"
              fontSize={9}
              fill="#9ca3af"
            >
              {d.date.slice(5)} {/* MM-DD */}
            </text>
          ) : null
        )}
      </svg>
      {/* Summary row */}
      <div className="flex justify-between text-xs text-gray-500 mt-1">
        <span>Min: {formatValue(Math.min(...values))}</span>
        <span>Max: {formatValue(Math.max(...values))}</span>
        <span>Latest: {formatValue(values[values.length - 1] ?? 0)}</span>
      </div>
    </div>
  );
}
