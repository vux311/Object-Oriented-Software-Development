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

import type {
  Telemetry,
  TelemetryPoint,
  TimeRange,
} from "@/types/telemetry";

type SensorKey = keyof Telemetry;

const sensorOptions: {
  key: SensorKey;
  label: string;
  unit: string;
  color: string;
  threshold: number;
  thresholdLabel: string;
}[] = [
  {
    key: "temp",
    label: "Nhiệt độ",
    unit: "°C",
    color: "#b94c42",
    threshold: 31,
    thresholdLabel: "Tối đa 31°C",
  },
  {
    key: "hum",
    label: "Độ ẩm",
    unit: "%",
    color: "#3477b9",
    threshold: 75,
    thresholdLabel: "Tối thiểu 75%",
  },
  {
    key: "light",
    label: "Ánh sáng",
    unit: "Lux",
    color: "#b17a20",
    threshold: 5,
    thresholdLabel: "Tối đa 5 Lux",
  },
  {
    key: "co2",
    label: "CO2",
    unit: "ppm",
    color: "#66747d",
    threshold: 1000,
    thresholdLabel: "Tối đa 1000 ppm",
  },
];

interface TelemetryChartProps {
  history: TelemetryPoint[];
}

const timeRanges: TimeRange[] = [1, 3, 15];

export default function TelemetryChart({
  history,
}: TelemetryChartProps) {
  const [selectedSensor, setSelectedSensor] =
    useState<SensorKey>("temp");

  const [timeRange, setTimeRange] =
    useState<TimeRange>(1);

  const sensor = sensorOptions.find(
    (item) => item.key === selectedSensor
  )!;

  const chartData = useMemo(() => {
    return history.slice(-timeRange * 30);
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
            onClick={() => setSelectedSensor(item.key)}
            className={
              selectedSensor === item.key ? "selected" : ""
            }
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
            <CartesianGrid
              stroke="#e7eeeb"
              strokeDasharray="3 3"
            />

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
      </div>
    </section>
  );
}
