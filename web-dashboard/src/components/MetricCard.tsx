import { AlertTriangle, CheckCircle2, MinusCircle } from "lucide-react";
import type { SensorStatus } from "@/types/telemetry";

interface MetricCardProps {
  title: string;
  value: number | null;
  unit: string;
  warningLabel: string;
  status: SensorStatus;
  icon: React.ReactNode;
}

export default function MetricCard({
  title,
  value,
  unit,
  warningLabel,
  status,
  icon,
}: MetricCardProps) {
  const hasValue = value !== null && Number.isFinite(value);
  const isWarning = hasValue && status === "warning";

  return (
    <article className={`metric-card ${isWarning ? "warning" : ""}`}>
      <div className="metric-card-header">
        <span className="metric-icon">{icon}</span>
        <span className="metric-title">{title}</span>
      </div>

      <div className="metric-value">
        {hasValue ? value : "--"}
        <span>{unit}</span>
      </div>

      <div className="metric-footer">
        {!hasValue ? (
          <MinusCircle size={15} />
        ) : isWarning ? (
          <AlertTriangle size={15} />
        ) : (
          <CheckCircle2 size={15} />
        )}
        <span>
          {!hasValue
            ? `Chờ dữ liệu · ${warningLabel}`
            : `${isWarning ? "Vượt ngưỡng" : "Trong ngưỡng"}: ${warningLabel}`}
        </span>
      </div>
    </article>
  );
}
