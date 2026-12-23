"use client";

import { AlertCircle, Droplets, Fan, Flame, Loader2, Music2 } from "lucide-react";
import type {
  ControllableDevice,
  ControlMode,
  DeviceChannels,
  RelayState,
} from "@/types/api";

const devices: {
  id: ControllableDevice;
  name: string;
  description: string;
  icon: typeof Droplets;
}[] = [
  {
    id: "mist",
    name: "Máy phun sương",
    description: "Điều chỉnh độ ẩm",
    icon: Droplets,
  },
  {
    id: "fan",
    name: "Quạt thông gió",
    description: "Lưu thông không khí",
    icon: Fan,
  },
  {
    id: "heater",
    name: "Máy sưởi",
    description: "Điều chỉnh nhiệt độ",
    icon: Flame,
  },
  {
    id: "audio",
    name: "Loa ru",
    description: "Phát âm thanh nhà yến",
    icon: Music2,
  },
];

const DEFAULT_CHANNELS: DeviceChannels = {
  mist: { state: "OFF", mode: "AUTO" },
  fan: { state: "OFF", mode: "AUTO" },
  heater: { state: "OFF", mode: "AUTO" },
  audio: { state: "OFF", mode: "AUTO" },
};

interface DeviceControlsProps {
  controllerDeviceId: string | null;
  controllerOnline: boolean | null;
  channels: DeviceChannels | null;
  pendingDevice: ControllableDevice | null;
  errorMessage: string | null;
  lastUpdatedLabel: string | null;
  onControl: (
    device: ControllableDevice,
    state: RelayState,
    mode: ControlMode
  ) => Promise<void>;
}

export default function DeviceControls({
  controllerDeviceId,
  controllerOnline,
  channels,
  pendingDevice,
  errorMessage,
  lastUpdatedLabel,
  onControl,
}: DeviceControlsProps) {
  const activeChannels = channels ?? DEFAULT_CHANNELS;
  const activeCount = devices.filter(
    (device) => activeChannels[device.id].state === "ON"
  ).length;
  const canControl = Boolean(controllerDeviceId);

  return (
    <section className="device-section" id="controls">
      <div className="section-heading">
        <div>
          <h2>Điều khiển thiết bị</h2>
          <p>
            {controllerDeviceId
              ? `Bộ điều khiển: ${controllerDeviceId}${
                  lastUpdatedLabel ? ` · Đồng bộ lúc ${lastUpdatedLabel}` : ""
                }`
              : "Tầng này chưa có thiết bị điều khiển (type: controller)"}
          </p>
        </div>

        <div className="device-heading-badges">
          {controllerDeviceId && (
            <span
              className={`online-badge ${
                controllerOnline === true
                  ? "online"
                  : controllerOnline === false
                    ? "offline"
                    : "unknown"
              }`}
            >
              <span className="status-dot" />
              {controllerOnline === true
                ? "Online"
                : controllerOnline === false
                  ? "Offline"
                  : "Chờ trạng thái"}
            </span>
          )}
          <span className="device-count">{activeCount}/4 đang bật</span>
        </div>
      </div>

      {errorMessage && (
        <div className="inline-alert error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {!controllerDeviceId && (
        <div className="inline-alert info">
          <AlertCircle size={16} />
          <span>
            Hãy chọn tầng khác hoặc thêm thiết bị loại{" "}
            <strong>controller</strong> trong mục Quản lý nhà yến để điều khiển
            4 thiết bị.
          </span>
        </div>
      )}

      <div className="device-grid">
        {devices.map((device) => {
          const Icon = device.icon;
          const channel = activeChannels[device.id];
          const isOn = channel.state === "ON";
          const isAuto = channel.mode === "AUTO";
          const isPending = pendingDevice === device.id;
          const isDisabled = !canControl || isPending;

          return (
            <article className="device-card" key={device.id}>
              <div className="device-card-top">
                <span className={`device-icon ${isOn ? "active" : ""}`}>
                  <Icon size={22} />
                </span>

                <span className={`mode-pill ${isAuto ? "auto" : "manual"}`}>
                  {isAuto ? "AUTO" : "MANUAL"}
                </span>
              </div>

              <h3>{device.name}</h3>
              <p>{device.description}</p>

              <div className="device-status">
                <span className={`status-dot ${isOn ? "on" : "off"}`} />
                <span>{isOn ? "Đang hoạt động" : "Đang tắt"}</span>
                {isPending && <Loader2 size={14} className="spin-icon" />}
              </div>

              <div className="control-group">
                <span className="control-label">Trạng thái</span>
                <div className="segmented-control">
                  <button
                    type="button"
                    disabled={isDisabled}
                    className={isOn ? "active-on" : ""}
                    onClick={() => void onControl(device.id, "ON", channel.mode)}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    disabled={isDisabled}
                    className={!isOn ? "active-off" : ""}
                    onClick={() =>
                      void onControl(device.id, "OFF", channel.mode)
                    }
                  >
                    OFF
                  </button>
                </div>
              </div>

              <div className="control-group">
                <span className="control-label">Chế độ</span>
                <div className="segmented-control">
                  <button
                    type="button"
                    disabled={isDisabled}
                    className={isAuto ? "active-mode" : ""}
                    onClick={() =>
                      void onControl(device.id, channel.state, "AUTO")
                    }
                  >
                    AUTO
                  </button>
                  <button
                    type="button"
                    disabled={isDisabled}
                    className={!isAuto ? "active-mode" : ""}
                    onClick={() =>
                      void onControl(device.id, channel.state, "MANUAL")
                    }
                  >
                    MANUAL
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
