export type ControllableDevice = "mist" | "fan" | "heater" | "audio";
export type RelayState = "ON" | "OFF";
export type ControlMode = "AUTO" | "MANUAL";
export type DeviceType = "controller" | "camera" | "sensor";

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
}

export interface UserProfile extends UserSummary {
  phone: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

export interface House {
  _id?: string;
  houseId: string;
  name: string;
  location: string;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateHousePayload {
  name: string;
  location: string;
  houseId?: string;
}

export interface ZoneDevice {
  deviceId: string;
  name: string;
  type: DeviceType;
}

export interface ZoneThresholds {
  tempMax: number;
  humMin: number;
  lightMax: number;
  co2Max: number;
  soundMin: number;
}

export interface Zone {
  _id?: string;
  houseId: string;
  zoneId: string;
  name: string;
  devices: ZoneDevice[];
  thresholds: ZoneThresholds;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateZonePayload {
  name: string;
  zoneId?: string;
  devices?: ZoneDevice[];
}

export interface DeviceChannelState {
  state: RelayState;
  mode: ControlMode;
}

export type DeviceChannels = Record<ControllableDevice, DeviceChannelState>;

export interface ControlDevicePayload {
  device: ControllableDevice;
  state: RelayState;
  mode: ControlMode;
}

export interface ControlCommandResult extends ControlDevicePayload {
  requestId: string;
  houseId: string;
  zoneId: string;
  deviceId: string;
}

export interface TelemetryRecord {
  _id?: string;
  houseId: string;
  zoneId: string;
  deviceId: string;
  temp: number;
  hum: number;
  light: number;
  co2: number;
  soundDb: number;
  ts: number;
}

export type TelemetryUpdateEvent = TelemetryRecord;

export interface DeviceStateEvent extends DeviceChannels {
  houseId: string;
  zoneId: string;
  deviceId: string;
  ts: number;
}

export interface DeviceStatusEvent {
  houseId: string;
  zoneId: string;
  deviceId: string;
  online: boolean;
  ts: number;
}

export interface VisionCountRecord {
  _id?: string;
  houseId: string;
  zoneId: string;
  deviceId?: string;
  in: number;
  out: number;
  totalInToday: number;
  totalOutToday: number;
  ts: number;
}

export type VisionCountEvent = VisionCountRecord;

export type AlertType =
  | "THRESHOLD_BREACH"
  | "PREDATOR_DETECTED"
  | "AUDIO_FAILURE"
  | "DEVICE_OFFLINE"
  | "FLOCK_DROP";

export type AlertSeverity = "low" | "medium" | "high" | "critical" | string;

export interface AlertItem {
  id?: string;
  _id?: string;
  houseId: string;
  zoneId?: string;
  alertType: AlertType;
  severity: AlertSeverity;
  message: string;
  imageUrl?: string | null;
  label?: string;
  confidence?: number;
  read?: boolean;
  isRead?: boolean;
  ts: number;
}

export type AlertNewEvent = AlertItem;

export type UpdateThresholdsPayload = ZoneThresholds;
