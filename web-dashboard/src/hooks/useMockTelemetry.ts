"use client";

import { useEffect, useState } from "react";
import type {
  Telemetry,
  TelemetryPoint,
} from "@/types/telemetry";

const initialTelemetry: Telemetry = {
  temp: 29.4,
  hum: 78.5,
  light: 1.2,
  co2: 450,
  soundDb: 68,
};

function randomChange(value: number, range: number) {
  return value + (Math.random() - 0.5) * range;
}

function createNextTelemetry(previous: Telemetry): Telemetry {
  return {
    temp: Number(
      Math.max(25, Math.min(34, randomChange(previous.temp, 0.8))).toFixed(1)
    ),
    hum: Number(
      Math.max(65, Math.min(90, randomChange(previous.hum, 1.5))).toFixed(1)
    ),
    light: Number(
      Math.max(0, Math.min(8, randomChange(previous.light, 0.4))).toFixed(2)
    ),
    co2: Math.round(
      Math.max(300, Math.min(1200, randomChange(previous.co2, 25)))
    ),
    soundDb: Math.round(
      Math.max(30, Math.min(90, randomChange(previous.soundDb, 4)))
    ),
  };
}

function createPoint(data: Telemetry): TelemetryPoint {
  const now = Date.now();

  return {
    ...data,
    timestamp: now,
    time: new Date(now).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  };
}

export default function useMockTelemetry() {
  const [telemetry, setTelemetry] =
    useState<Telemetry>(initialTelemetry);

  const [history, setHistory] = useState<TelemetryPoint[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry((previous) => {
        const next = createNextTelemetry(previous);

        setHistory((oldHistory) => [
          ...oldHistory,
          createPoint(next),
        ].slice(-450));

        return next;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return { telemetry, history };
}
