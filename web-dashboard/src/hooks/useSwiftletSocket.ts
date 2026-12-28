"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { getSocketUrl } from "@/lib/config";
import type {
  AlertNewEvent,
  DeviceStateEvent,
  DeviceStatusEvent,
  TelemetryUpdateEvent,
  VisionCountEvent,
} from "@/types/api";

export type SocketConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

interface UseSwiftletSocketOptions {
  token: string | null;
  houseId: string | null;
  onTelemetryUpdate?: (event: TelemetryUpdateEvent) => void;
  onDeviceState?: (event: DeviceStateEvent) => void;
  onDeviceStatus?: (event: DeviceStatusEvent) => void;
  onVisionCount?: (event: VisionCountEvent) => void;
  onAlertNew?: (event: AlertNewEvent) => void;
}

export default function useSwiftletSocket({
  token,
  houseId,
  onTelemetryUpdate,
  onDeviceState,
  onDeviceStatus,
  onVisionCount,
  onAlertNew,
}: UseSwiftletSocketOptions) {
  const [connectionState, setConnectionState] =
    useState<SocketConnectionState>("idle");
  const [lastError, setLastError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const houseIdRef = useRef<string | null>(houseId);
  const telemetryHandlerRef = useRef(onTelemetryUpdate);
  const deviceStateHandlerRef = useRef(onDeviceState);
  const deviceStatusHandlerRef = useRef(onDeviceStatus);
  const visionCountHandlerRef = useRef(onVisionCount);
  const alertNewHandlerRef = useRef(onAlertNew);

  useEffect(() => {
    houseIdRef.current = houseId;
  }, [houseId]);

  useEffect(() => {
    telemetryHandlerRef.current = onTelemetryUpdate;
  }, [onTelemetryUpdate]);

  useEffect(() => {
    deviceStateHandlerRef.current = onDeviceState;
  }, [onDeviceState]);

  useEffect(() => {
    deviceStatusHandlerRef.current = onDeviceStatus;
  }, [onDeviceStatus]);

  useEffect(() => {
    visionCountHandlerRef.current = onVisionCount;
  }, [onVisionCount]);

  useEffect(() => {
    alertNewHandlerRef.current = onAlertNew;
  }, [onAlertNew]);

  useEffect(() => {
    if (!token) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    let socketUrl: string;
    try {
      socketUrl = getSocketUrl();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Thiếu cấu hình WebSocket URL";
      console.error("Socket URL config error:", error);
      queueMicrotask(() => {
        setLastError(message);
        setConnectionState("error");
      });
      return;
    }

    queueMicrotask(() => {
      setConnectionState("connecting");
      setLastError(null);
    });

    const socket = io(socketUrl, {
      auth: { token },
      query: houseIdRef.current ? { houseId: houseIdRef.current } : undefined,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnectionState("connected");
      setLastError(null);
      if (houseIdRef.current) {
        socket.emit("joinHouse", houseIdRef.current);
      }
    });

    socket.on("disconnect", (reason) => {
      console.warn("SwiftletCare WebSocket disconnected:", reason);
      setConnectionState("disconnected");
    });

    socket.on("connect_error", (error) => {
      console.error("SwiftletCare WebSocket connection error:", error);
      setConnectionState("error");
      setLastError(error.message || "Không thể kết nối WebSocket");
    });

    socket.on("telemetry:update", (payload: TelemetryUpdateEvent) => {
      telemetryHandlerRef.current?.(payload);
    });

    socket.on("device:state", (payload: DeviceStateEvent) => {
      deviceStateHandlerRef.current?.(payload);
    });

    socket.on("device:status", (payload: DeviceStatusEvent) => {
      deviceStatusHandlerRef.current?.(payload);
    });

    socket.on("vision:count", (payload: VisionCountEvent) => {
      visionCountHandlerRef.current?.(payload);
    });

    socket.on("alert:new", (payload: AlertNewEvent) => {
      alertNewHandlerRef.current?.(payload);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected || !houseId) {
      return;
    }
    socket.emit("joinHouse", houseId);
  }, [houseId]);

  return {
    connectionState: token ? connectionState : "idle",
    lastError: token ? lastError : null,
  };
}
