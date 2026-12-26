"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Droplets,
  Loader2,
  Sun,
  Thermometer,
  Volume2,
  Wind,
} from "lucide-react";
import AlertToast from "@/components/AlertToast";
import AlertsSection from "@/components/AlertsSection";
import DeviceControls from "@/components/DeviceControls";
import HouseZoneManager from "@/components/HouseZoneManager";
import MetricCard from "@/components/MetricCard";
import Sidebar from "@/components/Sidebar";
import TelemetryChart from "@/components/TelemetryChart";
import ThresholdsForm from "@/components/ThresholdsForm";
import VisionStatsSection from "@/components/VisionStatsSection";
import useSwiftletSocket from "@/hooks/useSwiftletSocket";
import { getAlertId, isAlertRead } from "@/lib/alerts";
import {
  controlDeviceRequest,
  createHouseRequest,
  createHouseZoneRequest,
  getAlertsRequest,
  getHousesRequest,
  getHouseTelemetryRequest,
  getHouseZonesRequest,
  getMeRequest,
  getVisionCountsRequest,
  markAlertReadRequest,
  updateZoneThresholdsRequest,
} from "@/lib/api";
import { ApiError } from "@/lib/apiClient";
import {
  clearAuthSession,
  getAccessToken,
  getStoredUser,
  saveStoredUser,
} from "@/lib/authStorage";
import type {
  AlertItem,
  AlertNewEvent,
  ControllableDevice,
  ControlMode,
  CreateHousePayload,
  CreateZonePayload,
  DeviceChannels,
  DeviceStateEvent,
  DeviceStatusEvent,
  House,
  RelayState,
  TelemetryRecord,
  TelemetryUpdateEvent,
  UserSummary,
  VisionCountEvent,
  VisionCountRecord,
  Zone,
  ZoneThresholds,
} from "@/types/api";
import type { SensorConfig, Telemetry, TelemetryPoint } from "@/types/telemetry";

const DEFAULT_THRESHOLDS: ZoneThresholds = {
  tempMax: 31,
  humMin: 75,
  lightMax: 5,
  co2Max: 1000,
  soundMin: 40,
};

const DEFAULT_CHANNELS: DeviceChannels = {
  mist: { state: "OFF", mode: "AUTO" },
  fan: { state: "OFF", mode: "AUTO" },
  heater: { state: "OFF", mode: "AUTO" },
  audio: { state: "OFF", mode: "AUTO" },
};

const sensorIcons = {
  temp: <Thermometer size={21} />,
  hum: <Droplets size={21} />,
  light: <Sun size={21} />,
  co2: <Wind size={21} />,
  soundDb: <Volume2 size={21} />,
};

function formatUnixTime(tsSeconds: number): string {
  const millis = tsSeconds > 1_000_000_000_000 ? tsSeconds : tsSeconds * 1000;
  return new Date(millis).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function recordToPoint(record: TelemetryRecord): TelemetryPoint {
  const timestamp =
    record.ts > 1_000_000_000_000 ? record.ts : record.ts * 1000;
  return {
    temp: record.temp,
    hum: record.hum,
    light: record.light,
    co2: record.co2,
    soundDb: record.soundDb,
    timestamp,
    time: formatUnixTime(record.ts),
  };
}

function buildSensors(thresholds: ZoneThresholds): SensorConfig[] {
  return [
    {
      key: "temp",
      title: "Nhiệt độ",
      unit: "°C",
      warningLabel: `Tối đa ${thresholds.tempMax}°C`,
      getStatus: (value) => (value > thresholds.tempMax ? "warning" : "normal"),
    },
    {
      key: "hum",
      title: "Độ ẩm",
      unit: "%",
      warningLabel: `Tối thiểu ${thresholds.humMin}%`,
      getStatus: (value) => (value < thresholds.humMin ? "warning" : "normal"),
    },
    {
      key: "light",
      title: "Ánh sáng",
      unit: "Lux",
      warningLabel: `Tối đa ${thresholds.lightMax} Lux`,
      getStatus: (value) =>
        value > thresholds.lightMax ? "warning" : "normal",
    },
    {
      key: "co2",
      title: "CO2",
      unit: "ppm",
      warningLabel: `Tối đa ${thresholds.co2Max} ppm`,
      getStatus: (value) => (value > thresholds.co2Max ? "warning" : "normal"),
    },
    {
      key: "soundDb",
      title: "Âm thanh",
      unit: "dB",
      warningLabel: `Tối thiểu ${thresholds.soundMin} dB`,
      getStatus: (value) =>
        value < thresholds.soundMin ? "warning" : "normal",
    },
  ];
}

export default function Home() {
  const router = useRouter();

  const [authReady, setAuthReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSummary | null>(null);

  const [houses, setHouses] = useState<House[]>([]);
  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const [isLoadingHouses, setIsLoadingHouses] = useState(false);
  const [isLoadingZones, setIsLoadingZones] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [latestTelemetry, setLatestTelemetry] = useState<Telemetry | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>([]);

  const [deviceStateMap, setDeviceStateMap] = useState<
    Record<string, { channels: DeviceChannels; ts: number }>
  >({});
  const [deviceStatusMap, setDeviceStatusMap] = useState<
    Record<string, { online: boolean; ts: number }>
  >({});

  const [pendingDevice, setPendingDevice] =
    useState<ControllableDevice | null>(null);
  const [controlError, setControlError] = useState<string | null>(null);

  // Sprint 3: Vision counts with zone filter
  const [visionCounts, setVisionCounts] = useState<VisionCountRecord[]>([]);
  const [visionZoneFilter, setVisionZoneFilter] = useState<string>("all");
  const [isLoadingVision, setIsLoadingVision] = useState(false);
  const [visionError, setVisionError] = useState<string | null>(null);

  // Sprint 3: Alerts (keep known alerts in ref to prevent React 19 Strict Mode updater drift)
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const alertsRef = useRef<AlertItem[]>([]);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [alertsFilter, setAlertsFilter] = useState<"all" | "unread">("all");
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [markingAlertId, setMarkingAlertId] = useState<string | null>(null);
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [toastAlert, setToastAlert] = useState<AlertItem | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  const showAlertToast = useCallback((alert: AlertItem) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastAlert(alert);
    toastTimerRef.current = setTimeout(() => {
      setToastAlert(null);
      toastTimerRef.current = null;
    }, 8000);
  }, []);

  const dismissAlertToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastAlert(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleLogout = useCallback(() => {
    clearAuthSession();
    setToken(null);
    setUser(null);
    router.replace("/login");
  }, [router]);

  const handleAuthError = useCallback(
    (error: unknown): boolean => {
      if (error instanceof ApiError && error.status === 401) {
        clearAuthSession();
        setToken(null);
        router.replace("/login");
        return true;
      }
      return false;
    },
    [router]
  );

  useEffect(() => {
    let cancelled = false;

    async function bootstrapAuth() {
      const accessToken = getAccessToken();
      if (!accessToken) {
        router.replace("/login");
        return;
      }

      const cachedUser = getStoredUser();
      if (cachedUser) {
        setUser(cachedUser);
      }

      try {
        const profile = await getMeRequest();
        if (cancelled) {
          return;
        }
        const summary: UserSummary = {
          id: profile.id,
          email: profile.email,
          fullName: profile.fullName,
        };
        saveStoredUser(summary);
        setUser(summary);
        setToken(accessToken);
        setAuthReady(true);
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error("Failed to verify session:", error);
        if (!handleAuthError(error)) {
          setDashboardError(
            error instanceof Error
              ? error.message
              : "Không thể xác thực phiên đăng nhập."
          );
          setToken(accessToken);
          setAuthReady(true);
        }
      }
    }

    void bootstrapAuth();

    return () => {
      cancelled = true;
    };
  }, [handleAuthError, router]);

  useEffect(() => {
    if (!authReady || !token) {
      return;
    }

    let cancelled = false;

    async function loadHouses() {
      setIsLoadingHouses(true);
      setDashboardError(null);
      try {
        const list = await getHousesRequest();
        if (cancelled) {
          return;
        }
        setHouses(list);
        setSelectedHouseId((prev) =>
          prev && list.some((house) => house.houseId === prev)
            ? prev
            : (list[0]?.houseId ?? null)
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error("Failed to load houses:", error);
        if (!handleAuthError(error)) {
          setDashboardError(
            error instanceof Error
              ? error.message
              : "Không thể tải danh sách nhà yến."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingHouses(false);
        }
      }
    }

    void loadHouses();

    return () => {
      cancelled = true;
    };
  }, [authReady, handleAuthError, token]);

  useEffect(() => {
    if (!authReady || !token || !selectedHouseId) {
      return;
    }

    let cancelled = false;
    const activeHouseId = selectedHouseId;

    async function loadZones() {
      setIsLoadingZones(true);
      setDashboardError(null);
      try {
        const list = await getHouseZonesRequest(activeHouseId);
        if (cancelled) {
          return;
        }
        setZones(list);
        setSelectedZoneId((prev) =>
          prev && list.some((zone) => zone.zoneId === prev)
            ? prev
            : (list[0]?.zoneId ?? null)
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error(`Failed to load zones for ${activeHouseId}:`, error);
        if (!handleAuthError(error)) {
          setDashboardError(
            error instanceof Error
              ? error.message
              : "Không thể tải danh sách tầng/thiết bị."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingZones(false);
        }
      }
    }

    void loadZones();

    return () => {
      cancelled = true;
    };
  }, [authReady, handleAuthError, selectedHouseId, token]);

  useEffect(() => {
    if (!authReady || !token || !selectedHouseId || !selectedZoneId) {
      return;
    }

    let cancelled = false;
    const activeHouseId = selectedHouseId;
    const activeZoneId = selectedZoneId;

    async function loadTelemetryHistory() {
      try {
        const records = await getHouseTelemetryRequest(activeHouseId, {
          zoneId: activeZoneId,
          limit: 100,
        });
        if (cancelled) {
          return;
        }
        const ordered = [...records].reverse();
        setTelemetryHistory(ordered.map(recordToPoint));
        const newest = ordered[ordered.length - 1];
        setLatestTelemetry(
          newest
            ? {
                temp: newest.temp,
                hum: newest.hum,
                light: newest.light,
                co2: newest.co2,
                soundDb: newest.soundDb,
              }
            : null
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error(
          `Failed to load telemetry for ${activeHouseId}/${activeZoneId}:`,
          error
        );
        handleAuthError(error);
      }
    }

    void loadTelemetryHistory();

    return () => {
      cancelled = true;
    };
  }, [authReady, handleAuthError, selectedHouseId, selectedZoneId, token]);

  // Sprint 3: Load vision counts history for selected house & zone filter
  useEffect(() => {
    if (!authReady || !token || !selectedHouseId) {
      return;
    }

    let cancelled = false;
    const activeHouseId = selectedHouseId;

    async function loadVisionCounts() {
      setIsLoadingVision(true);
      setVisionError(null);
      try {
        const records = await getVisionCountsRequest(activeHouseId, {
          zoneId: visionZoneFilter === "all" ? undefined : visionZoneFilter,
        });
        if (cancelled) {
          return;
        }
        setVisionCounts(Array.isArray(records) ? records : []);
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error(`Failed to load vision counts for ${activeHouseId}:`, error);
        if (!handleAuthError(error)) {
          setVisionError(
            error instanceof Error
              ? error.message
              : "Không thể tải dữ liệu thống kê chim yến."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingVision(false);
        }
      }
    }

    void loadVisionCounts();

    return () => {
      cancelled = true;
    };
  }, [authReady, handleAuthError, selectedHouseId, token, visionZoneFilter]);

  // Sprint 3: Load alerts for selected house & active filter
  useEffect(() => {
    if (!authReady || !token || !selectedHouseId) {
      return;
    }

    let cancelled = false;
    const activeHouseId = selectedHouseId;
    const unreadOnly = alertsFilter === "unread";

    async function loadAlerts() {
      setIsLoadingAlerts(true);
      setAlertsError(null);
      try {
        const list = await getAlertsRequest(activeHouseId, { unreadOnly });
        if (cancelled) {
          return;
        }
        const safeList = Array.isArray(list) ? list : [];
        alertsRef.current = safeList;
        setAlerts(safeList);
        setUnreadAlertsCount(
          unreadOnly
            ? safeList.length
            : safeList.filter((item) => !isAlertRead(item)).length
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error(`Failed to load alerts for ${activeHouseId}:`, error);
        if (!handleAuthError(error)) {
          setAlertsError(
            error instanceof Error
              ? error.message
              : "Không thể tải danh sách cảnh báo."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAlerts(false);
        }
      }
    }

    void loadAlerts();

    return () => {
      cancelled = true;
    };
  }, [alertsFilter, authReady, handleAuthError, selectedHouseId, token]);

  const handleTelemetryUpdate = useCallback(
    (event: TelemetryUpdateEvent) => {
      if (!selectedHouseId || event.houseId !== selectedHouseId) {
        return;
      }
      if (selectedZoneId && event.zoneId !== selectedZoneId) {
        return;
      }

      const point = recordToPoint(event);
      setLatestTelemetry({
        temp: event.temp,
        hum: event.hum,
        light: event.light,
        co2: event.co2,
        soundDb: event.soundDb,
      });
      setTelemetryHistory((previous) => [...previous, point].slice(-450));
    },
    [selectedHouseId, selectedZoneId]
  );

  const handleDeviceState = useCallback((event: DeviceStateEvent) => {
    setDeviceStateMap((previous) => ({
      ...previous,
      [event.deviceId]: {
        channels: {
          mist: event.mist,
          fan: event.fan,
          heater: event.heater,
          audio: event.audio,
        },
        ts: event.ts,
      },
    }));
  }, []);

  const handleDeviceStatus = useCallback((event: DeviceStatusEvent) => {
    setDeviceStatusMap((previous) => ({
      ...previous,
      [event.deviceId]: {
        online: event.online,
        ts: event.ts,
      },
    }));
  }, []);

  const handleVisionCount = useCallback(
    (event: VisionCountEvent) => {
      if (!selectedHouseId || event.houseId !== selectedHouseId) {
        return;
      }
      if (visionZoneFilter !== "all" && event.zoneId !== visionZoneFilter) {
        return;
      }

      setVisionCounts((previous) => {
        const exists = previous.some(
          (item) => item.ts === event.ts && item.zoneId === event.zoneId
        );
        if (exists) {
          return previous;
        }
        return [...previous, event].slice(-200);
      });
    },
    [selectedHouseId, visionZoneFilter]
  );

  // Strict Mode-safe: check deduplication against alertsRef outside setState updaters
  const handleAlertNew = useCallback(
    (event: AlertNewEvent) => {
      if (!selectedHouseId || event.houseId !== selectedHouseId) {
        return;
      }

      const incomingId = getAlertId(event);
      const readFlag = isAlertRead(event);
      const normalizedAlert: AlertItem = {
        ...event,
        read: readFlag,
        isRead: readFlag,
      };

      const alreadyExists = alertsRef.current.some(
        (item) => getAlertId(item) === incomingId
      );
      if (alreadyExists) {
        return;
      }

      if (alertsFilter === "all" || !readFlag) {
        const nextAlerts = [normalizedAlert, ...alertsRef.current];
        alertsRef.current = nextAlerts;
        setAlerts(nextAlerts);
      }

      if (!readFlag) {
        setUnreadAlertsCount((prev) => prev + 1);
      }

      showAlertToast(normalizedAlert);
    },
    [alertsFilter, selectedHouseId, showAlertToast]
  );

  const { connectionState, lastError: socketError } = useSwiftletSocket({
    token,
    houseId: selectedHouseId,
    onTelemetryUpdate: handleTelemetryUpdate,
    onDeviceState: handleDeviceState,
    onDeviceStatus: handleDeviceStatus,
    onVisionCount: handleVisionCount,
    onAlertNew: handleAlertNew,
  });

  const selectedHouse = useMemo(
    () => houses.find((house) => house.houseId === selectedHouseId) ?? null,
    [houses, selectedHouseId]
  );

  const selectedZone = useMemo(
    () => zones.find((zone) => zone.zoneId === selectedZoneId) ?? null,
    [zones, selectedZoneId]
  );

  const controllerDevice = useMemo(
    () =>
      selectedZone?.devices.find((device) => device.type === "controller") ??
      null,
    [selectedZone]
  );

  const activeThresholds = selectedZone?.thresholds ?? DEFAULT_THRESHOLDS;
  const sensors = useMemo(
    () => buildSensors(activeThresholds),
    [activeThresholds]
  );

  const controllerStateEntry = controllerDevice
    ? deviceStateMap[controllerDevice.deviceId]
    : undefined;
  const controllerStatusEntry = controllerDevice
    ? deviceStatusMap[controllerDevice.deviceId]
    : undefined;

  const handleSelectHouse = useCallback((houseId: string) => {
    setSelectedHouseId(houseId);
    setSelectedZoneId(null);
    setZones([]);
    setLatestTelemetry(null);
    setTelemetryHistory([]);
    setVisionCounts([]);
    setVisionZoneFilter("all");
    alertsRef.current = [];
    setAlerts([]);
    setUnreadAlertsCount(0);
    setSelectedAlert(null);
    setControlError(null);
    setVisionError(null);
    setAlertsError(null);
  }, []);

  const handleSelectZone = useCallback((zoneId: string) => {
    setSelectedZoneId(zoneId);
    setLatestTelemetry(null);
    setTelemetryHistory([]);
    setControlError(null);
  }, []);

  const handleCreateHouse = useCallback(
    async (payload: CreateHousePayload) => {
      try {
        const created = await createHouseRequest(payload);
        setHouses((previous) => [created, ...previous]);
        setSelectedHouseId(created.houseId);
        setSelectedZoneId(null);
        setZones([]);
        setLatestTelemetry(null);
        setTelemetryHistory([]);
        setVisionCounts([]);
        setVisionZoneFilter("all");
        alertsRef.current = [];
        setAlerts([]);
        setUnreadAlertsCount(0);
      } catch (error) {
        if (handleAuthError(error)) {
          return;
        }
        throw error;
      }
    },
    [handleAuthError]
  );

  const handleCreateZone = useCallback(
    async (houseId: string, payload: CreateZonePayload) => {
      try {
        const created = await createHouseZoneRequest(houseId, payload);
        setZones((previous) => [...previous, created]);
        setSelectedZoneId(created.zoneId);
        setLatestTelemetry(null);
        setTelemetryHistory([]);
      } catch (error) {
        if (handleAuthError(error)) {
          return;
        }
        throw error;
      }
    },
    [handleAuthError]
  );

  const handleControlDevice = useCallback(
    async (
      device: ControllableDevice,
      state: RelayState,
      mode: ControlMode
    ) => {
      if (!controllerDevice) {
        setControlError("Tầng hiện tại chưa có thiết bị điều khiển.");
        return;
      }

      setPendingDevice(device);
      setControlError(null);
      try {
        const result = await controlDeviceRequest(controllerDevice.deviceId, {
          device,
          state,
          mode,
        });

        setDeviceStateMap((previous) => {
          const current =
            previous[result.deviceId]?.channels ?? DEFAULT_CHANNELS;
          return {
            ...previous,
            [result.deviceId]: {
              channels: {
                ...current,
                [result.device]: {
                  state: result.state,
                  mode: result.mode,
                },
              },
              ts: Math.floor(Date.now() / 1000),
            },
          };
        });
      } catch (error) {
        console.error(
          `Failed to control device ${controllerDevice.deviceId} (${device}):`,
          error
        );
        if (!handleAuthError(error)) {
          setControlError(
            error instanceof Error
              ? error.message
              : "Không thể gửi lệnh điều khiển thiết bị."
          );
        }
      } finally {
        setPendingDevice(null);
      }
    },
    [controllerDevice, handleAuthError]
  );

  // Strict Mode-safe: read target state from alertsRef before calling state setters
  const handleMarkAlertRead = useCallback(
    async (alertId: string) => {
      setMarkingAlertId(alertId);
      setAlertsError(null);
      try {
        await markAlertReadRequest(alertId);

        const target = alertsRef.current.find(
          (item) => getAlertId(item) === alertId
        );
        const wasUnread = Boolean(target && !isAlertRead(target));

        const nextAlerts =
          alertsFilter === "unread"
            ? alertsRef.current.filter((item) => getAlertId(item) !== alertId)
            : alertsRef.current.map((item) =>
                getAlertId(item) === alertId
                  ? { ...item, read: true, isRead: true }
                  : item
              );

        alertsRef.current = nextAlerts;
        setAlerts(nextAlerts);

        if (wasUnread) {
          setUnreadAlertsCount((prev) => Math.max(0, prev - 1));
        }

        setSelectedAlert((prev) =>
          prev && getAlertId(prev) === alertId
            ? { ...prev, read: true, isRead: true }
            : prev
        );
      } catch (error) {
        console.error(`Failed to mark alert ${alertId} as read:`, error);
        if (!handleAuthError(error)) {
          setAlertsError(
            error instanceof Error
              ? error.message
              : "Không thể đánh dấu cảnh báo đã đọc."
          );
        }
      } finally {
        setMarkingAlertId(null);
      }
    },
    [alertsFilter, handleAuthError]
  );

  const handleSaveThresholds = useCallback(
    async (zoneId: string, thresholds: ZoneThresholds) => {
      try {
        const updatedZone = await updateZoneThresholdsRequest(
          zoneId,
          thresholds
        );
        setZones((previous) =>
          previous.map((zone) =>
            zone.zoneId === zoneId
              ? {
                  ...zone,
                  thresholds: updatedZone.thresholds ?? thresholds,
                }
              : zone
          )
        );
      } catch (error) {
        console.error(`Failed to update thresholds for ${zoneId}:`, error);
        if (handleAuthError(error)) {
          return;
        }
        throw error;
      }
    },
    [handleAuthError]
  );

  if (!authReady) {
    return (
      <main className="login-page">
        <div className="auth-loading">
          <Loader2 size={24} className="spin-icon" />
          <span>Đang kiểm tra phiên đăng nhập...</span>
        </div>
      </main>
    );
  }

  return (
    <div className="dashboard-layout">
      <Sidebar
        user={user}
        connectionState={connectionState}
        unreadAlertsCount={unreadAlertsCount}
        onLogout={handleLogout}
      />

      <main className="main-content" id="overview">
        <header className="page-header">
          <div>
            <h1>
              {selectedHouse ? selectedHouse.name : "Chưa có nhà yến"}
            </h1>
            <p>
              {selectedHouse
                ? `${selectedHouse.location}${
                    selectedZone ? ` · ${selectedZone.name}` : ""
                  }`
                : "Hãy tạo nhà yến đầu tiên để bắt đầu giám sát môi trường"}
            </p>
          </div>

          <div
            className={`header-status ${
              connectionState === "connected"
                ? "connected"
                : connectionState === "error" ||
                    connectionState === "disconnected"
                  ? "offline"
                  : ""
            }`}
          >
            <span className="status-dot" />
            {connectionState === "connected"
              ? "Realtime trực tuyến"
              : connectionState === "connecting"
                ? "Đang kết nối Socket.IO..."
                : "Mất kết nối realtime"}
          </div>
        </header>

        {(dashboardError || socketError) && (
          <div className="inline-alert error" role="alert">
            <AlertCircle size={16} />
            <span>{dashboardError ?? `WebSocket: ${socketError}`}</span>
          </div>
        )}

        <HouseZoneManager
          houses={houses}
          selectedHouseId={selectedHouseId}
          zones={zones}
          selectedZoneId={selectedZoneId}
          deviceStatusMap={deviceStatusMap}
          isLoadingHouses={isLoadingHouses}
          isLoadingZones={isLoadingZones}
          onSelectHouse={handleSelectHouse}
          onSelectZone={handleSelectZone}
          onCreateHouse={handleCreateHouse}
          onCreateZone={handleCreateZone}
        />

        <section className="metric-grid metric-grid-5">
          {sensors.map((sensor) => {
            const value = latestTelemetry ? latestTelemetry[sensor.key] : null;
            return (
              <MetricCard
                key={sensor.key}
                title={sensor.title}
                value={value}
                unit={sensor.unit}
                warningLabel={sensor.warningLabel}
                status={value !== null ? sensor.getStatus(value) : "normal"}
                icon={sensorIcons[sensor.key]}
              />
            );
          })}
        </section>

        <TelemetryChart
          history={telemetryHistory}
          thresholds={activeThresholds}
        />

        <DeviceControls
          controllerDeviceId={controllerDevice?.deviceId ?? null}
          controllerOnline={controllerStatusEntry?.online ?? null}
          channels={controllerStateEntry?.channels ?? null}
          pendingDevice={pendingDevice}
          errorMessage={controlError}
          lastUpdatedLabel={
            controllerStateEntry
              ? formatUnixTime(controllerStateEntry.ts)
              : null
          }
          onControl={handleControlDevice}
        />

        <VisionStatsSection
          counts={visionCounts}
          zones={zones}
          selectedZoneId={visionZoneFilter}
          isLoading={isLoadingVision}
          errorMessage={visionError}
          onChangeZoneFilter={setVisionZoneFilter}
        />

        <AlertsSection
          alerts={alerts}
          unreadCount={unreadAlertsCount}
          filter={alertsFilter}
          isLoading={isLoadingAlerts}
          errorMessage={alertsError}
          markingAlertId={markingAlertId}
          selectedAlert={selectedAlert}
          onChangeFilter={setAlertsFilter}
          onMarkRead={handleMarkAlertRead}
          onSelectAlert={setSelectedAlert}
        />

        <ThresholdsForm
          key={selectedZone?.zoneId ?? "no-zone"}
          zone={selectedZone}
          onSave={handleSaveThresholds}
        />
      </main>

      <AlertToast
        alert={toastAlert}
        onDismiss={dismissAlertToast}
        onViewDetail={(alert) => {
          dismissAlertToast();
          setSelectedAlert(alert);
        }}
      />
    </div>
  );
}
