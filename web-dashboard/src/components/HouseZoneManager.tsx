"use client";

import { useState } from "react";
import { Building2, Layers, Plus, Trash2, X } from "lucide-react";
import type {
  CreateHousePayload,
  CreateZonePayload,
  DeviceType,
  House,
  Zone,
  ZoneDevice,
} from "@/types/api";

interface HouseZoneManagerProps {
  houses: House[];
  selectedHouseId: string | null;
  zones: Zone[];
  selectedZoneId: string | null;
  deviceStatusMap: Record<string, { online: boolean; ts: number }>;
  isLoadingHouses: boolean;
  isLoadingZones: boolean;
  onSelectHouse: (houseId: string) => void;
  onSelectZone: (zoneId: string) => void;
  onCreateHouse: (payload: CreateHousePayload) => Promise<void>;
  onCreateZone: (houseId: string, payload: CreateZonePayload) => Promise<void>;
}

const DEFAULT_DEVICE_ROW: ZoneDevice = {
  deviceId: "",
  name: "",
  type: "controller",
};

export default function HouseZoneManager({
  houses,
  selectedHouseId,
  zones,
  selectedZoneId,
  deviceStatusMap,
  isLoadingHouses,
  isLoadingZones,
  onSelectHouse,
  onSelectZone,
  onCreateHouse,
  onCreateZone,
}: HouseZoneManagerProps) {
  const [activeForm, setActiveForm] = useState<"none" | "house" | "zone">(
    "none"
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [houseName, setHouseName] = useState("");
  const [houseLocation, setHouseLocation] = useState("");
  const [houseIdInput, setHouseIdInput] = useState("");

  const [zoneName, setZoneName] = useState("");
  const [zoneIdInput, setZoneIdInput] = useState("");
  const [zoneDevices, setZoneDevices] = useState<ZoneDevice[]>([
    { ...DEFAULT_DEVICE_ROW },
  ]);

  const selectedZone = zones.find((z) => z.zoneId === selectedZoneId) ?? null;

  function openHouseForm() {
    setFormError(null);
    setActiveForm((prev) => (prev === "house" ? "none" : "house"));
  }

  function openZoneForm() {
    setFormError(null);
    setActiveForm((prev) => (prev === "zone" ? "none" : "zone"));
  }

  function closeForm() {
    setFormError(null);
    setActiveForm("none");
  }

  function updateDeviceRow(
    index: number,
    field: keyof ZoneDevice,
    value: string
  ) {
    setZoneDevices((prev) =>
      prev.map((row, i) =>
        i === index
          ? {
              ...row,
              [field]: field === "type" ? (value as DeviceType) : value,
            }
          : row
      )
    );
  }

  function addDeviceRow() {
    setZoneDevices((prev) => [...prev, { ...DEFAULT_DEVICE_ROW }]);
  }

  function removeDeviceRow(index: number) {
    setZoneDevices((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleHouseSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!houseName.trim() || !houseLocation.trim()) {
      setFormError("Vui lòng nhập đầy đủ tên nhà yến và địa điểm.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onCreateHouse({
        name: houseName.trim(),
        location: houseLocation.trim(),
        houseId: houseIdInput.trim() || undefined,
      });
      setHouseName("");
      setHouseLocation("");
      setHouseIdInput("");
      setActiveForm("none");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Không thể tạo nhà yến."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleZoneSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedHouseId) {
      setFormError("Vui lòng chọn hoặc tạo nhà yến trước.");
      return;
    }
    if (!zoneName.trim()) {
      setFormError("Vui lòng nhập tên tầng/khu vực.");
      return;
    }

    const partiallyFilled = zoneDevices.some(
      (device) =>
        (device.deviceId.trim() && !device.name.trim()) ||
        (!device.deviceId.trim() && device.name.trim())
    );
    if (partiallyFilled) {
      setFormError(
        "Mỗi thiết bị cần nhập đầy đủ cả Mã thiết bị và Tên thiết bị."
      );
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onCreateZone(selectedHouseId, {
        name: zoneName.trim(),
        zoneId: zoneIdInput.trim() || undefined,
        devices: zoneDevices.filter(
          (device) => device.deviceId.trim() && device.name.trim()
        ),
      });
      setZoneName("");
      setZoneIdInput("");
      setZoneDevices([{ ...DEFAULT_DEVICE_ROW }]);
      setActiveForm("none");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Không thể tạo tầng/thiết bị mới."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="selector-card" id="houses">
      <div className="selector-toolbar">
        <div className="selector-fields">
          <div className="selector-field">
            <label htmlFor="house-select">
              <Building2 size={15} />
              <span>Nhà yến</span>
            </label>
            <select
              id="house-select"
              value={selectedHouseId ?? ""}
              disabled={isLoadingHouses || houses.length === 0}
              onChange={(event) => onSelectHouse(event.target.value)}
            >
              {houses.length === 0 ? (
                <option value="">
                  {isLoadingHouses ? "Đang tải..." : "Chưa có nhà yến"}
                </option>
              ) : (
                houses.map((house) => (
                  <option key={house.houseId} value={house.houseId}>
                    {house.name} ({house.houseId})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="selector-field">
            <label htmlFor="zone-select">
              <Layers size={15} />
              <span>Tầng / Khu vực</span>
            </label>
            <select
              id="zone-select"
              value={selectedZoneId ?? ""}
              disabled={
                !selectedHouseId || isLoadingZones || zones.length === 0
              }
              onChange={(event) => onSelectZone(event.target.value)}
            >
              {zones.length === 0 ? (
                <option value="">
                  {isLoadingZones ? "Đang tải..." : "Chưa có tầng/khu vực"}
                </option>
              ) : (
                zones.map((zone) => (
                  <option key={zone.zoneId} value={zone.zoneId}>
                    {zone.name} ({zone.zoneId})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="selector-actions">
          <button
            type="button"
            className="action-btn secondary"
            onClick={openHouseForm}
          >
            <Plus size={15} />
            <span>Thêm nhà yến</span>
          </button>
          <button
            type="button"
            className="action-btn primary"
            onClick={openZoneForm}
            disabled={!selectedHouseId}
          >
            <Plus size={15} />
            <span>Thêm tầng / thiết bị</span>
          </button>
        </div>
      </div>

      {selectedZone && (
        <div className="zone-devices-strip">
          <span className="strip-label">Thiết bị trong tầng:</span>
          {selectedZone.devices.length === 0 ? (
            <span className="strip-empty">Chưa gắn thiết bị nào</span>
          ) : (
            selectedZone.devices.map((device) => {
              const status = deviceStatusMap[device.deviceId];
              const statusClass =
                status?.online === true
                  ? "online"
                  : status?.online === false
                    ? "offline"
                    : "unknown";
              const statusText =
                status?.online === true
                  ? "Online"
                  : status?.online === false
                    ? "Offline"
                    : "Chờ LWT";

              return (
                <span
                  key={device.deviceId}
                  className={`device-chip ${statusClass}`}
                >
                  <span className="status-dot" />
                  <strong>{device.deviceId}</strong>
                  <span className="device-chip-meta">
                    {device.type} · {statusText}
                  </span>
                </span>
              );
            })
          )}
        </div>
      )}

      {activeForm === "house" && (
        <form className="inline-create-form" onSubmit={handleHouseSubmit}>
          <div className="inline-form-header">
            <h3>Tạo nhà yến mới</h3>
            <button
              type="button"
              className="icon-close-btn"
              onClick={closeForm}
              aria-label="Đóng biểu mẫu"
            >
              <X size={16} />
            </button>
          </div>

          {formError && <p className="form-error">{formError}</p>}

          <div className="inline-form-grid">
            <div className="form-field">
              <label htmlFor="new-house-name">Tên nhà yến *</label>
              <input
                id="new-house-name"
                type="text"
                placeholder="Ví dụ: Nhà Yến Bình Phước 01"
                value={houseName}
                onChange={(event) => setHouseName(event.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="new-house-location">Địa điểm *</label>
              <input
                id="new-house-location"
                type="text"
                placeholder="Ví dụ: Đồng Xoài, Bình Phước"
                value={houseLocation}
                onChange={(event) => setHouseLocation(event.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="new-house-id">Mã nhà yến (tùy chọn)</label>
              <input
                id="new-house-id"
                type="text"
                placeholder="Ví dụ: house_01 (để trống tự tạo)"
                value={houseIdInput}
                onChange={(event) => setHouseIdInput(event.target.value)}
              />
            </div>
          </div>

          <div className="inline-form-footer">
            <button
              type="button"
              className="action-btn secondary"
              onClick={closeForm}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="action-btn primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Đang tạo..." : "Lưu nhà yến"}
            </button>
          </div>
        </form>
      )}

      {activeForm === "zone" && (
        <form className="inline-create-form" onSubmit={handleZoneSubmit}>
          <div className="inline-form-header">
            <h3>Thêm tầng / thiết bị vào nhà yến {selectedHouseId}</h3>
            <button
              type="button"
              className="icon-close-btn"
              onClick={closeForm}
              aria-label="Đóng biểu mẫu"
            >
              <X size={16} />
            </button>
          </div>

          {formError && <p className="form-error">{formError}</p>}

          <div className="inline-form-grid two-col">
            <div className="form-field">
              <label htmlFor="new-zone-name">Tên tầng / khu vực *</label>
              <input
                id="new-zone-name"
                type="text"
                placeholder="Ví dụ: Tầng 1"
                value={zoneName}
                onChange={(event) => setZoneName(event.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="new-zone-id">Mã tầng (tùy chọn)</label>
              <input
                id="new-zone-id"
                type="text"
                placeholder="Ví dụ: zone_floor1 (để trống tự tạo)"
                value={zoneIdInput}
                onChange={(event) => setZoneIdInput(event.target.value)}
              />
            </div>
          </div>

          <div className="devices-editor">
            <div className="devices-editor-header">
              <span>Danh sách thiết bị (tùy chọn)</span>
              <button
                type="button"
                className="link-action-btn"
                onClick={addDeviceRow}
              >
                <Plus size={14} /> Thêm thiết bị
              </button>
            </div>

            {zoneDevices.map((device, index) => (
              <div className="device-editor-row" key={index}>
                <input
                  type="text"
                  placeholder="Mã thiết bị (vd: node_r4_01)"
                  value={device.deviceId}
                  onChange={(event) =>
                    updateDeviceRow(index, "deviceId", event.target.value)
                  }
                />
                <input
                  type="text"
                  placeholder="Tên thiết bị (vd: Bộ điều khiển tầng 1)"
                  value={device.name}
                  onChange={(event) =>
                    updateDeviceRow(index, "name", event.target.value)
                  }
                />
                <select
                  value={device.type}
                  onChange={(event) =>
                    updateDeviceRow(index, "type", event.target.value)
                  }
                >
                  <option value="controller">controller</option>
                  <option value="sensor">sensor</option>
                  <option value="camera">camera</option>
                </select>
                {zoneDevices.length > 1 && (
                  <button
                    type="button"
                    className="icon-close-btn"
                    onClick={() => removeDeviceRow(index)}
                    aria-label="Xóa dòng thiết bị"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="inline-form-footer">
            <button
              type="button"
              className="action-btn secondary"
              onClick={closeForm}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="action-btn primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Đang tạo..." : "Lưu tầng & thiết bị"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
