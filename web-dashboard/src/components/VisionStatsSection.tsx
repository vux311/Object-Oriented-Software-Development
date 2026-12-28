"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Bird, CalendarCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { VisionCountRecord, Zone } from "@/types/api";

interface VisionStatsSectionProps {
  counts: VisionCountRecord[];
  zones: Zone[];
  selectedZoneId: string;
  isLoading: boolean;
  errorMessage: string | null;
  onChangeZoneFilter: (zoneId: string) => void;
}

type VisionChartMode = "delta" | "cumulative";

function formatShortTime(tsSeconds: number): string {
  const millis = tsSeconds > 1_000_000_000_000 ? tsSeconds : tsSeconds * 1000;
  return new Date(millis).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function VisionStatsSection({
  counts,
  zones,
  selectedZoneId,
  isLoading,
  errorMessage,
  onChangeZoneFilter,
}: VisionStatsSectionProps) {
  const [chartMode, setChartMode] = useState<VisionChartMode>("delta");

  const sortedData = useMemo(() => {
    const filtered =
      selectedZoneId === "all"
        ? counts
        : counts.filter((item) => item.zoneId === selectedZoneId);

    return [...filtered]
      .sort((a, b) => a.ts - b.ts)
      .slice(-60)
      .map((item) => ({
        ...item,
        time: formatShortTime(item.ts),
      }));
  }, [counts, selectedZoneId]);

  const latest = sortedData[sortedData.length - 1] ?? null;

  return (
    <section className="section-card" id="vision">
      <div className="section-heading vision-heading">
        <div>
          <h2>Thống kê chim yến</h2>
          <p>
            Dữ liệu đếm chim ra/vào từ Camera AI (cập nhật realtime qua{" "}
            <code>vision:count</code>)
          </p>
        </div>

        <div className="vision-toolbar">
          <select
            className="vision-zone-select"
            aria-label="Lọc thống kê chim yến theo tầng"
            value={selectedZoneId}
            onChange={(event) => onChangeZoneFilter(event.target.value)}
          >
            <option value="all">Tất cả tầng</option>
            {zones.map((zone) => (
              <option key={zone.zoneId} value={zone.zoneId}>
                {zone.name} ({zone.zoneId})
              </option>
            ))}
          </select>

          <div className="chart-range">
            <button
              type="button"
              className={chartMode === "delta" ? "selected" : ""}
              onClick={() => setChartMode("delta")}
            >
              Lượt vào / ra
            </button>
            <button
              type="button"
              className={chartMode === "cumulative" ? "selected" : ""}
              onClick={() => setChartMode("cumulative")}
            >
              Tổng trong ngày
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="inline-alert error" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="vision-kpi-grid">
        <article className="vision-kpi-card">
          <div className="vision-kpi-icon in">
            <ArrowDownLeft size={19} />
          </div>
          <div>
            <p className="vision-kpi-label">Vào gần nhất</p>
            <p className="vision-kpi-value">{latest ? latest.in : "--"}</p>
          </div>
        </article>

        <article className="vision-kpi-card">
          <div className="vision-kpi-icon out">
            <ArrowUpRight size={19} />
          </div>
          <div>
            <p className="vision-kpi-label">Ra gần nhất</p>
            <p className="vision-kpi-value">{latest ? latest.out : "--"}</p>
          </div>
        </article>

        <article className="vision-kpi-card">
          <div className="vision-kpi-icon total-in">
            <Bird size={19} />
          </div>
          <div>
            <p className="vision-kpi-label">Tổng vào hôm nay</p>
            <p className="vision-kpi-value">
              {latest ? latest.totalInToday : "--"}
            </p>
          </div>
        </article>

        <article className="vision-kpi-card">
          <div className="vision-kpi-icon total-out">
            <CalendarCheck size={19} />
          </div>
          <div>
            <p className="vision-kpi-label">Tổng ra hôm nay</p>
            <p className="vision-kpi-value">
              {latest ? latest.totalOutToday : "--"}
            </p>
          </div>
        </article>
      </div>

      <div className="vision-chart-container">
        {isLoading ? (
          <div className="chart-empty">Đang tải lịch sử đếm chim...</div>
        ) : sortedData.length === 0 ? (
          <div className="chart-empty">
            Chưa có dữ liệu thống kê chim yến cho bộ lọc này.
          </div>
        ) : chartMode === "delta" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sortedData}
              margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid stroke="#e7eeeb" strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 11, fill: "#68766f" }}
                minTickGap={25}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: "#68766f" }}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #e3ebe7",
                  fontSize: 13,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="in"
                name="Chim vào"
                fill="#137f6e"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="out"
                name="Chim ra"
                fill="#c78a2e"
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={sortedData}
              margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid stroke="#e7eeeb" strokeDasharray="3 3" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 11, fill: "#68766f" }}
                minTickGap={25}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: "#68766f" }}
                width={46}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #e3ebe7",
                  fontSize: 13,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="totalInToday"
                name="Tổng vào hôm nay"
                stroke="#137f6e"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="totalOutToday"
                name="Tổng ra hôm nay"
                stroke="#3477b9"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
