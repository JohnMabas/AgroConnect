/**
 * Phase 13: Stat Card Component
 */

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: string;
  variant?: "default" | "success" | "warning" | "danger";
  large?: boolean;
  trend?: "up" | "down" | "stable";
  trendValue?: string;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  variant = "default",
  large = false,
  trend,
  trendValue,
}: StatCardProps) {
  const variantStyles = {
    default: "bg-white border-gray-200",
    success: "bg-green-50 border-green-200",
    warning: "bg-yellow-50 border-yellow-200",
    danger: "bg-red-50 border-red-200",
  };

  const trendIcons = {
    up: "↑",
    down: "↓",
    stable: "→",
  };

  const trendColors = {
    up: "text-green-600",
    down: "text-red-600",
    stable: "text-gray-600",
  };

  return (
    <div className={`border rounded-lg p-4 ${variantStyles[variant]}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p
            className={`font-semibold text-[#18324B] ${
              large ? "text-2xl" : "text-xl"
            }`}
          >
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
          )}
          {trend && trendValue && (
            <p className={`text-xs mt-2 ${trendColors[trend]}`}>
              <span className="font-bold">{trendIcons[trend]}</span> {trendValue}
            </p>
          )}
        </div>
        {icon && <span className="text-2xl">{icon}</span>}
      </div>
    </div>
  );
}
