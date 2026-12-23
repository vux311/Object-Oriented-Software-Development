"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ZoneThresholds } from "@/types/api";
import type {
  Telemetry,
  TelemetryPoint,
  TimeRange,
} from "@/types/telemetry";

type SensorKey = keyof Telemetry;

interface TelemetryChartProps {
  history: TelemetryPoint[];
  thresholds?: ZoneThresholds | null;
}

const DEFAULT_THRESHOLDS: ZoneThresholds = {
  tempMax: 31,
  humMin: 75,
  lightMax: 5,
  co2Max: 1000,
  soundMin: 40,
};

const timeRanges: TimeRange[] = [1, 3, 15];

export default function TelemetryChart({
  history,
  thresholds,
}: TelemetryChartProps) {
  const activeThresholds = thresholds ?? DEFAULT_THRESHOLDS;

  const sensorOptions = useMemo<
    {
      key: SensorKey;
      label: string;
      unit: string;
      color: string;
      threshold: number;
      thresholdLabel: string;
    }[]
  >(
    () => [
      {
        key: "temp",
        label: "Nhiệt độ",
        unit: "°C",
        color: "#b94c42",
        threshold: activeThresholds.tempMax,
        thresholdLabel: `Tối đa ${activeThresholds.tempMax}°C`,
      },
      {
        key: "hum",
        label: "Độ ẩm",
        unit: "%",
        color: "#3477b9",
        threshold: activeThresholds.humMin,
        thresholdLabel: `Tối thiểu ${activeThresholds.humMin}%`,
      },
      {
        key: "light",
        label: "Ánh sáng",
        unit: "Lux",
        color: "#b17a20",
        threshold: activeThresholds.lightMax,
        thresholdLabel: `Tối đa ${activeThresholds.lightMax} Lux`,
      },
      {
        key: "co2",
        label: "CO2",
        unit: "ppm",
        color: "#66747d",
        threshold: activeThresholds.co2Max,
        thresholdLabel: `Tối đa ${activeThresholds.co2Max} ppm`,
      },
      {
        key: "soundDb",
        label: "Âm thanh",
        unit: "dB",
        color: "#137f6e",
        threshold: activeThresholds.soundMin,
        thresholdLabel: `Tối thiểu ${activeThresholds.soundMin} dB`,
      },
    ],
    [activeThresholds]
  );

  const [selectedSensor, setSelectedSensor] = useState<SensorKey>("temp");
  const [timeRange, setTimeRange] = useState<TimeRange>(1);

  const sensor =
    sensorOptions.find((item) => item.key === selectedSensor) ??
    sensorOptions[0];

  const chartData = useMemo(() => {
    if (history.length === 0) {
      return [];
    }
    const maxPoints = timeRange * 30;
    const latestTimestamp = history[history.length - 1].timestamp;
    const cutoff = latestTimestamp - timeRange * 60 * 1000;
    const inWindow = history.filter((point) => point.timestamp >= cutoff);
    return (inWindow.length > 0 ? inWindow : history).slice(-maxPoints);
  }, [history, timeRange]);

  return (
    <section className="chart-card" id="chart">
      <div className="chart-header">
        <div>
          <h2>Biểu đồ môi trường</h2>
          <p>
            {sensor.label} trong {timeRange} phút gần nhất
          </p>
        </div>

        <div className="chart-range">
          {timeRanges.map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setTimeRange(range)}
              className={timeRange === range ? "selected" : ""}
            >
              {range} phút
            </button>
          ))}
        </div>
      </div>

      <div className="chart-sensors">
        {sensorOptions.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setSelectedSensor(item.key)}
            className={selectedSensor === item.key ? "selected" : ""}
          >
            <span
              className="chart-legend-dot"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </button>
        ))}
      </div>

      <div className="chart-container">
        {chartData.length === 0 ? (
          <div className="chart-empty">
            Chưa có dữ liệu cảm biến cho tầng/khu vực này.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{
                top: 12,
                right: 15,
                left: 5,
                bottom: 5,
              }}
            >
              <CartesianGrid stroke="#e7eeeb" strokeDasharray="3 3" />

              <XAxis
                dataKey="time"
                tick={{ fontSize: 11, fill: "#68766f" }}
                minTickGap={35}
              />

              <YAxis
                domain={["auto", "auto"]}
                tick={{ fontSize: 12, fill: "#68766f" }}
                width={45}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #e3ebe7",
                  fontSize: 13,
                }}
                formatter={(value) => [
                  `${value} ${sensor.unit}`,
                  sensor.label,
                ]}
                labelFormatter={(label) => `Thời gian: ${label}`}
              />

              <ReferenceLine
                y={sensor.threshold}
                stroke="#c75b50"
                strokeDasharray="6 4"
                label={{
                  value: sensor.thresholdLabel,
                  position: "insideTopRight",
                  fill: "#b94c42",
                  fontSize: 11,
                }}
              />

              <Line
                type="monotone"
                dataKey={selectedSensor}
                stroke={sensor.color}
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
