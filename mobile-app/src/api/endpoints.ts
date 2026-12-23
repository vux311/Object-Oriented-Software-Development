import type {
  ControlPayload,
  ControlResult,
  House,
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  Telemetry,
  UserProfile,
  Zone,
} from '../types/api';
import { apiRequest } from './client';

const id = encodeURIComponent;

export const login = (body: LoginPayload) =>
  apiRequest<LoginResponse>('/auth/login', { method: 'POST', body, auth: false });

export const register = (body: RegisterPayload) =>
  apiRequest<UserProfile>('/auth/register', { method: 'POST', body, auth: false });

export const getMe = () => apiRequest<UserProfile>('/auth/me');

export const getHouses = () => apiRequest<House[]>('/houses');

export const getZones = (houseId: string) => apiRequest<Zone[]>(`/houses/${id(houseId)}/zones`);

export const getLatestTelemetry = async (houseId: string, zoneId: string) => {
  const rows = await apiRequest<Telemetry[]>(
    `/houses/${id(houseId)}/telemetry?zoneId=${id(zoneId)}&limit=1`,
  );
  return rows.at(0) ?? null;
};

export const controlDevice = (deviceId: string, body: ControlPayload) =>
  apiRequest<ControlResult>(`/devices/${id(deviceId)}/control`, { method: 'POST', body });
