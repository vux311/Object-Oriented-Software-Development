"use client";

import Sidebar from "@/components/Sidebar";
import MetricCard from "@/components/MetricCard";
import TelemetryChart from "@/components/TelemetryChart";
import useMockTelemetry from "@/hooks/useMockTelemetry";
import type { SensorConfig } from "@/types/telemetry";
import DeviceControls from "@/components/DeviceControls";

import {
  Thermometer,
  Droplets,
  Sun,
  Wind,
} from "lucide-react";

const sensors: SensorConfig[] = [
  {
    key: "temp",
    title: "Nhiệt độ",
    unit: "°C",
    warningLabel: "Tối đa 31°C",
    getStatus: (value) => value > 31 ? "warning" : "normal",
  },
  {
    key: "hum",
    title: "Độ ẩm",
    unit: "%",
    warningLabel: "Tối thiểu 75%",
    getStatus: (value) => value < 75 ? "warning" : "normal",
  },
  {
    key: "light",
    title: "Ánh sáng",
    unit: "Lux",
    warningLabel: "Tối đa 5 Lux",
    getStatus: (value) => value > 5 ? "warning" : "normal",
  },
  {
    key: "co2",
    title: "CO2",
    unit: "ppm",
    warningLabel: "Tối đa 1000 ppm",
    getStatus: (value) => value > 1000 ? "warning" : "normal",
  },
];

const sensorIcons = {
  temp: <Thermometer size={21} />,
  hum: <Droplets size={21} />,
  light: <Sun size={21} />,
  co2: <Wind size={21} />,
};

export default function Home() {
  const { telemetry, history } = useMockTelemetry();

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="main-content">
        <header className="page-header">
          <div>
            <h1>Nhà yến house_01</h1>
            <p>Khu vực zone_floor1</p>
          </div>

          <div className="header-status">
            <span className="status-dot" />
            Dữ liệu giả lập
          </div>
        </header>

        <section className="metric-grid">
          {sensors.map((sensor) => (
            <MetricCard
              key={sensor.key}
              title={sensor.title}
              value={telemetry[sensor.key]}
              unit={sensor.unit}
              warningLabel={sensor.warningLabel}
              status={sensor.getStatus(telemetry[sensor.key])}
              icon={sensorIcons[sensor.key]}
            />
          ))}
        </section>

        <TelemetryChart history={history} />
        <DeviceControls />
      </main>
    </div>
  );
}
