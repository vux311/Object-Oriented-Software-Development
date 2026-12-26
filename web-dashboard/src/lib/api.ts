import { apiRequest } from "@/lib/apiClient";
import type {
  ControlCommandResult,
  ControlDevicePayload,
  CreateHousePayload,
  CreateZonePayload,
  House,
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  TelemetryRecord,
  UserProfile,
  Zone,
} from "@/types/api";

export function loginRequest(payload: LoginPayload): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: payload,
    requireAuth: false,
  });
}

export function registerRequest(payload: RegisterPayload): Promise<UserProfile> {
  return apiRequest<UserProfile>("/auth/register", {
    method: "POST",
    body: payload,
    requireAuth: false,
  });
}

export function getMeRequest(): Promise<UserProfile> {
  return apiRequest<UserProfile>("/auth/me", { method: "GET" });
}

export function getHousesRequest(): Promise<House[]> {
  return apiRequest<House[]>("/houses", { method: "GET" });
}

export function createHouseRequest(payload: CreateHousePayload): Promise<House> {
  const cleanPayload: CreateHousePayload = {
    name: payload.name.trim(),
    location: payload.location.trim(),
    ...(payload.houseId?.trim() ? { houseId: payload.houseId.trim() } : {}),
  };

  return apiRequest<House>("/houses", {
    method: "POST",
    body: cleanPayload,
  });
}

export function getHouseZonesRequest(houseId: string): Promise<Zone[]> {
  return apiRequest<Zone[]>(`/houses/${encodeURIComponent(houseId)}/zones`, {
    method: "GET",
  });
}

export function createHouseZoneRequest(
  houseId: string,
  payload: CreateZonePayload
): Promise<Zone> {
  const cleanDevices = payload.devices
    ?.filter((device) => device.deviceId.trim() && device.name.trim())
    .map((device) => ({
      deviceId: device.deviceId.trim(),
      name: device.name.trim(),
      type: device.type,
    }));

  const cleanPayload: CreateZonePayload = {
    name: payload.name.trim(),
    ...(payload.zoneId?.trim() ? { zoneId: payload.zoneId.trim() } : {}),
    ...(cleanDevices && cleanDevices.length > 0 ? { devices: cleanDevices } : {}),
  };

  return apiRequest<Zone>(`/houses/${encodeURIComponent(houseId)}/zones`, {
    method: "POST",
    body: cleanPayload,
  });
}

export function getHouseTelemetryRequest(
  houseId: string,
  options: { zoneId?: string; limit?: number } = {}
): Promise<TelemetryRecord[]> {
  const params = new URLSearchParams();
  if (options.zoneId) {
    params.set("zoneId", options.zoneId);
  }
  if (options.limit) {
    params.set("limit", String(options.limit));
  }
  const query = params.toString();
  const path = `/houses/${encodeURIComponent(houseId)}/telemetry${query ? `?${query}` : ""}`;
  return apiRequest<TelemetryRecord[]>(path, { method: "GET" });
}

export function controlDeviceRequest(
  deviceId: string,
  payload: ControlDevicePayload
): Promise<ControlCommandResult> {
  return apiRequest<ControlCommandResult>(
    `/devices/${encodeURIComponent(deviceId)}/control`,
    {
      method: "POST",
      body: payload,
    }
  );
}
