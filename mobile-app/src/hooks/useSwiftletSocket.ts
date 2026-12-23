import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';

import { toMessage } from '../api/client';
import { getMe } from '../api/endpoints';
import { getSocketUrl } from '../config';
import type { DeviceStateEvent, DeviceStatusEvent, Telemetry } from '../types/api';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

const SERVER_KICK_RETRY_MS = 5_000;

interface Handlers {
  onTelemetry: (event: Telemetry) => void;
  onDeviceState: (event: DeviceStateEvent) => void;
  onDeviceStatus: (event: DeviceStatusEvent) => void;
  onDisconnect: () => void;
}

export function useSwiftletSocket(token: string | null, houseIds: string[], handlers: Handlers) {
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const socketRef = useRef<Socket | null>(null);
  const handlersRef = useRef(handlers);
  const houseIdsRef = useRef(houseIds);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!token) return;

    let url: string;
    try {
      url = getSocketUrl();
    } catch (error) {
      console.error('[socket] Chưa cấu hình server:', toMessage(error));
      setConnection('disconnected');
      return;
    }

    setConnection('connecting');
    const socket = io(url, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1_000,
      reconnectionDelayMax: 10_000,
    });
    socketRef.current = socket;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    socket.on('connect', () => {
      setConnection('connected');
      houseIdsRef.current.forEach((houseId) => socket.emit('joinHouse', houseId));
    });
    socket.on('disconnect', (reason) => {
      setConnection('disconnected');
      handlersRef.current.onDisconnect();
      if (reason === 'io server disconnect') {
        // Socket.IO không tự kết nối lại khi server chủ động ngắt. Gọi /auth/me để
        // đăng xuất nếu token hết hạn, còn không thì thử lại.
        getMe().catch((error) => console.warn('[socket] Kiểm tra phiên lỗi:', toMessage(error)));
        retryTimer = setTimeout(() => socket.connect(), SERVER_KICK_RETRY_MS);
      }
    });
    socket.on('connect_error', (error) => {
      console.warn('[socket] Lỗi kết nối:', error.message);
      setConnection('disconnected');
    });
    socket.on('telemetry:update', (event: Telemetry) => handlersRef.current.onTelemetry(event));
    socket.on('device:state', (event: DeviceStateEvent) => handlersRef.current.onDeviceState(event));
    socket.on('device:status', (event: DeviceStatusEvent) =>
      handlersRef.current.onDeviceStatus(event),
    );

    // Hệ điều hành ngắt socket khi app chạy nền; nối lại ngay khi mở lại app.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !socket.connected) socket.connect();
    });

    return () => {
      appState.remove();
      clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    houseIdsRef.current = houseIds;
    const socket = socketRef.current;
    // Khi chưa kết nối, handler 'connect' sẽ join sau.
    if (socket?.connected) houseIds.forEach((houseId) => socket.emit('joinHouse', houseId));
  }, [houseIds]);

  return connection;
}
