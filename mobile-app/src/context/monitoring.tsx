import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { toMessage } from '../api/client';
import * as api from '../api/endpoints';
import { useSwiftletSocket, type ConnectionState } from '../hooks/useSwiftletSocket';
import {
  CONTROLLABLE_DEVICES,
  type ControllableDevice,
  type ControlPayload,
  type DeviceChannels,
  type DeviceStateEvent,
  type DeviceStatusEvent,
  type House,
  type Telemetry,
  type Zone,
  type ZoneDevice,
} from '../types/api';
import { useAuth } from './auth';

/** Node gửi telemetry mỗi 2 giây; im lặng quá mức này thì không còn chắc là Online. */
const SIGNAL_TIMEOUT_MS = 15_000;
const CONFIRM_TIMEOUT_MS = 10_000;

export type OnlineState = 'online' | 'offline' | 'unknown';

interface Signal {
  online: boolean;
  at: number;
}

interface DeviceStateEntry {
  channels: DeviceChannels;
  receivedAt: number;
}

export interface PendingCommand extends ControlPayload {
  id: number;
}

interface MonitoringState {
  connection: ConnectionState;
  isLoading: boolean;
  error: string | null;
  houses: House[];
  zones: Zone[];
  house: House | null;
  zone: Zone | null;
  telemetry: Telemetry | null;
  selectHouse: (houseId: string) => void;
  selectZone: (zoneId: string) => void;
  refresh: () => Promise<void>;
  getOnlineState: (device: ZoneDevice) => OnlineState;
  getDeviceState: (deviceId: string) => DeviceStateEntry | null;
  getPending: (deviceId: string, device: ControllableDevice) => PendingCommand | null;
  getControlError: (deviceId: string, device: ControllableDevice) => string | null;
  sendControl: (deviceId: string, payload: ControlPayload) => Promise<void>;
}

const MonitoringContext = createContext<MonitoringState | null>(null);

const zoneKey = (houseId: string, zoneId: string) => `${houseId}/${zoneId}`;
const commandKey = (deviceId: string, device: ControllableDevice) => `${deviceId}/${device}`;

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}

export function MonitoringProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [houses, setHouses] = useState<House[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [houseId, setHouseId] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [telemetryByZone, setTelemetryByZone] = useState<Record<string, Telemetry>>({});
  const [signals, setSignals] = useState<Record<string, Signal>>({});
  const [deviceStates, setDeviceStates] = useState<Record<string, DeviceStateEntry>>({});
  const [pending, setPending] = useState<Record<string, PendingCommand>>({});
  const [controlErrors, setControlErrors] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());

  const commandId = useRef(0);
  // Nguồn chuẩn của lệnh đang chờ; state `pending` chỉ là bản sao để vẽ giao diện.
  const pendingRef = useRef<Record<string, PendingCommand>>({});
  const confirmTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  // Chỉ nhận kết quả của lần tải mới nhất khi người dùng đổi nhà liên tục.
  const loadId = useRef(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000);
    const timers = confirmTimers.current;
    return () => {
      clearInterval(timer);
      timers.forEach(clearTimeout);
    };
  }, []);

  const updatePending = useCallback((next: Record<string, PendingCommand>) => {
    pendingRef.current = next;
    setPending(next);
  }, []);

  const load = useCallback(async (wantedHouseId: string | null, wantedZoneId: string | null) => {
    const current = ++loadId.current;
    const isStale = () => current !== loadId.current;
    setIsLoading(true);
    setError(null);
    try {
      const nextHouses = await api.getHouses();
      if (isStale()) return;
      setHouses(nextHouses);
      const nextHouse = nextHouses.find((h) => h.houseId === wantedHouseId) ?? nextHouses.at(0);
      setHouseId(nextHouse?.houseId ?? null);

      const nextZones = nextHouse ? await api.getZones(nextHouse.houseId) : [];
      if (isStale()) return;
      setZones(nextZones);
      const nextZone = nextZones.find((z) => z.zoneId === wantedZoneId) ?? nextZones.at(0);
      setZoneId(nextZone?.zoneId ?? null);
    } catch (e) {
      if (!isStale()) setError(toMessage(e));
    } finally {
      if (!isStale()) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(null, null);
  }, [load]);

  // Hiện số đo gần nhất ngay khi chọn tầng, không phải chờ bản tin realtime đầu tiên.
  useEffect(() => {
    if (!houseId || !zoneId) return;
    api
      .getLatestTelemetry(houseId, zoneId)
      .then((latest) => {
        if (!latest) return;
        const key = zoneKey(houseId, zoneId);
        // Bản tin realtime đến trước luôn mới hơn bản đọc từ database.
        setTelemetryByZone((prev) => (prev[key] ? prev : { ...prev, [key]: latest }));
      })
      .catch((e) => console.warn('[monitoring] Không tải được số đo gần nhất:', toMessage(e)));
  }, [houseId, zoneId]);

  const houseIds = useMemo(() => houses.map((h) => h.houseId), [houses]);

  // Backend hiện phát telemetry:update cho mọi client nên phải tự lọc theo nhà của mình.
  const isMine = (event: { houseId: string }) => houseIds.includes(event.houseId);

  const markSignal = (deviceId: string, online: boolean) =>
    setSignals((prev) => ({ ...prev, [deviceId]: { online, at: Date.now() } }));

  const connection = useSwiftletSocket(token, houseIds, {
    onTelemetry: (event: Telemetry) => {
      if (!isMine(event)) return;
      setTelemetryByZone((prev) => ({ ...prev, [zoneKey(event.houseId, event.zoneId)]: event }));
      markSignal(event.deviceId, true);
    },
    onDeviceStatus: (event: DeviceStatusEvent) => {
      if (isMine(event)) markSignal(event.deviceId, event.online);
    },
    onDeviceState: (event: DeviceStateEvent) => {
      if (!isMine(event)) return;
      const { mist, fan, heater, audio } = event;
      const channels: DeviceChannels = { mist, fan, heater, audio };
      // Dùng giờ nhận trên điện thoại vì ts của firmware hiện là thời gian từ lúc bật mạch.
      setDeviceStates((prev) => ({
        ...prev,
        [event.deviceId]: { channels, receivedAt: Date.now() },
      }));
      let next = pendingRef.current;
      for (const device of CONTROLLABLE_DEVICES) {
        const key = commandKey(event.deviceId, device);
        const command = next[key];
        const actual = channels[device];
        if (command && actual.state === command.state && actual.mode === command.mode) {
          next = omit(next, key);
        }
      }
      updatePending(next);
    },
    // Có thể đã lỡ bản tin Offline trong lúc mất kết nối nên không giữ trạng thái cũ.
    onDisconnect: () => setSignals({}),
  });

  const selectHouse = useCallback(
    (id: string) => {
      setHouseId(id);
      setZones([]);
      setZoneId(null);
      void load(id, null);
    },
    [load],
  );

  const refresh = useCallback(() => load(houseId, zoneId), [load, houseId, zoneId]);

  const sendControl = useCallback(async (deviceId: string, payload: ControlPayload) => {
    const key = commandKey(deviceId, payload.device);
    const id = ++commandId.current;
    // Ghi nhận trước khi gọi API vì device:state có thể về trước phản hồi HTTP.
    updatePending({ ...pendingRef.current, [key]: { ...payload, id } });
    setControlErrors((prev) => omit(prev, key));

    const fail = (message: string) => {
      // Đã được xác nhận hoặc đã có lệnh mới hơn thì bỏ qua.
      if (pendingRef.current[key]?.id !== id) return;
      updatePending(omit(pendingRef.current, key));
      setControlErrors((prev) => ({ ...prev, [key]: message }));
    };

    try {
      await api.controlDevice(deviceId, payload);
    } catch (e) {
      fail(toMessage(e));
      return;
    }
    const timer = setTimeout(() => {
      confirmTimers.current.delete(timer);
      fail('Đã gửi lệnh nhưng thiết bị chưa xác nhận.');
    }, CONFIRM_TIMEOUT_MS);
    confirmTimers.current.add(timer);
  }, [updatePending]);

  const getOnlineState = (device: ZoneDevice): OnlineState => {
    const signal = signals[device.deviceId];
    if (!signal) return 'unknown';
    if (!signal.online) return 'offline';
    // Camera không gửi telemetry nên chỉ dựa vào device:status.
    if (device.type !== 'camera' && now - signal.at > SIGNAL_TIMEOUT_MS) return 'unknown';
    return 'online';
  };

  const value: MonitoringState = {
    connection,
    isLoading,
    error,
    houses,
    zones,
    house: houses.find((h) => h.houseId === houseId) ?? null,
    zone: zones.find((z) => z.zoneId === zoneId) ?? null,
    telemetry: houseId && zoneId ? (telemetryByZone[zoneKey(houseId, zoneId)] ?? null) : null,
    selectHouse,
    selectZone: setZoneId,
    refresh,
    getOnlineState,
    getDeviceState: (deviceId) => deviceStates[deviceId] ?? null,
    getPending: (deviceId, device) => pending[commandKey(deviceId, device)] ?? null,
    getControlError: (deviceId, device) => controlErrors[commandKey(deviceId, device)] ?? null,
    sendControl,
  };

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) throw new Error('useMonitoring phải dùng bên trong MonitoringProvider');
  return ctx;
}
