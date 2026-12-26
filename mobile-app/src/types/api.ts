// Khớp với docs/contracts.md và DTO của backend.

export const CONTROLLABLE_DEVICES = ['mist', 'fan', 'heater', 'audio'] as const;
export type ControllableDevice = (typeof CONTROLLABLE_DEVICES)[number];
export type RelayState = 'ON' | 'OFF';
export type ControlMode = 'AUTO' | 'MANUAL';
export type DeviceType = 'controller' | 'camera' | 'sensor';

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

export interface RegisterPayload extends LoginPayload {
  fullName: string;
  phone: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
}

export interface House {
  houseId: string;
  name: string;
  location: string;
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
  houseId: string;
  zoneId: string;
  name: string;
  devices: ZoneDevice[];
  thresholds: ZoneThresholds;
}

interface DeviceRef {
  houseId: string;
  zoneId: string;
  deviceId: string;
}

export interface Telemetry extends DeviceRef {
  temp: number;
  hum: number;
  light: number;
  co2: number;
  soundDb: number;
  ts: number;
}

export interface ChannelState {
  state: RelayState;
  mode: ControlMode;
}

export type DeviceChannels = Record<ControllableDevice, ChannelState>;

export interface DeviceStateEvent extends DeviceRef, DeviceChannels {
  ts: number;
}

export interface DeviceStatusEvent extends DeviceRef {
  online: boolean;
  ts: number;
}

export interface ControlPayload extends ChannelState {
  device: ControllableDevice;
}

export interface ControlResult extends DeviceRef, ControlPayload {
  requestId: string;
}
