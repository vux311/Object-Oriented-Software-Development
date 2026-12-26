export interface Telemetry {
  temp: number;
  hum: number;
  light: number;
  co2: number;
  soundDb: number;
}

export type SensorStatus = "normal" | "warning";

export interface SensorConfig {
  key: keyof Telemetry;
  title: string;
  unit: string;
  warningLabel: string;
  getStatus: (value: number) => SensorStatus;
}

export interface TelemetryPoint extends Telemetry {
  time: string;
  timestamp: number;
}

export type TimeRange = 1 | 3 | 15;
