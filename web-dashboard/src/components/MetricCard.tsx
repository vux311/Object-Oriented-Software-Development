import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { SensorStatus } from "@/types/telemetry";

interface MetricCardProps {
  title: string;
  value: number;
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
  const isWarning = status === "warning";

  return (
    <article className={`metric-card ${isWarning ? "warning" : ""}`}>
      <div className="metric-card-header">
        <span className="metric-icon">{icon}</span>
        <span className="metric-title">{title}</span>
      </div>

      <div className="metric-value">
        {value}
        <span>{unit}</span>
      </div>

      <div className="metric-footer">
        {isWarning ? (
          <AlertTriangle size={15} />
        ) : (
          <CheckCircle2 size={15} />
        )}
        <span>
          {isWarning ? "Vượt ngưỡng" : "Trong ngưỡng"}: {warningLabel}
        </span>
      </div>
    </article>
  );
}
