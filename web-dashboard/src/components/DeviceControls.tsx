
"use client";

import { useState } from "react";
import { Droplets, Fan, Flame, Music2 } from "lucide-react";

const devices = [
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
    id: "bird-sound",
    name: "Loa ru",
    description: "Phát âm thanh nhà yến",
    icon: Music2,
  },
];

export default function DeviceControls() {
  const [deviceStates, setDeviceStates] = useState<Record<string, boolean>>({
    mist: false,
    fan: true,
    heater: false,
    "bird-sound": true,
  });

  function toggleDevice(id: string) {
    setDeviceStates((previous) => ({
      ...previous,
      [id]: !previous[id],
    }));
  }

  return (
    <section className="device-section" id="controls">
      <div className="section-heading">
        <div>
          <h2>Điều khiển thiết bị</h2>
          <p>Quản lý trạng thái các thiết bị trong nhà yến</p>
        </div>
        <span className="device-count">
          {Object.values(deviceStates).filter(Boolean).length}/4 đang bật
        </span>
      </div>

      <div className="device-grid">
        {devices.map((device) => {
          const Icon = device.icon;
          const isOn = deviceStates[device.id];

          return (
            <article className="device-card" key={device.id}>
              <div className="device-card-top">
                <span className={`device-icon ${isOn ? "active" : ""}`}>
                  <Icon size={22} />
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isOn}
                  aria-label={`Bật hoặc tắt ${device.name}`}
                  className={`device-switch ${isOn ? "on" : ""}`}
                  onClick={() => toggleDevice(device.id)}
                >
                  <span />
                </button>
              </div>

              <h3>{device.name}</h3>
              <p>{device.description}</p>

              <div className="device-status">
                <span className={`status-dot ${isOn ? "on" : "off"}`} />
                {isOn ? "Đang hoạt động" : "Đang tắt"}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
