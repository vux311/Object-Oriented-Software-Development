"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Save, Sliders } from "lucide-react";
import type { Zone, ZoneThresholds } from "@/types/api";

interface ThresholdsFormProps {
  zone: Zone | null;
  onSave: (zoneId: string, thresholds: ZoneThresholds) => Promise<void>;
}

const DEFAULT_THRESHOLDS: ZoneThresholds = {
  tempMax: 31,
  humMin: 75,
  lightMax: 5,
  co2Max: 1000,
  soundMin: 40,
};

const FIELD_META: {
  key: keyof ZoneThresholds;
  label: string;
  unit: string;
  step: string;
  min: number;
  max: number;
  hint: string;
}[] = [
  {
    key: "tempMax",
    label: "Nhiệt độ tối đa",
    unit: "°C",
    step: "0.1",
    min: 0,
    max: 60,
    hint: "0 – 60°C · Vượt ngưỡng bật làm mát",
  },
  {
    key: "humMin",
    label: "Độ ẩm tối thiểu",
    unit: "%",
    step: "0.1",
    min: 0,
    max: 100,
    hint: "0 – 100% · Thấp hơn bật phun sương",
  },
  {
    key: "lightMax",
    label: "Ánh sáng tối đa",
    unit: "Lux",
    step: "0.1",
    min: 0,
    max: 10000,
    hint: "0 – 10000 Lux · Giữ nhà yến đủ tối",
  },
  {
    key: "co2Max",
    label: "CO₂ tối đa",
    unit: "ppm",
    step: "1",
    min: 0,
    max: 10000,
    hint: "0 – 10000 ppm · Vượt ngưỡng thông gió",
  },
  {
    key: "soundMin",
    label: "Âm thanh tối thiểu",
    unit: "dB",
    step: "1",
    min: 0,
    max: 150,
    hint: "0 – 150 dB · Thấp hơn báo mất loa ru",
  },
];

export default function ThresholdsForm({ zone, onSave }: ThresholdsFormProps) {
  const initial = zone?.thresholds ?? DEFAULT_THRESHOLDS;
  const [values, setValues] = useState<Record<keyof ZoneThresholds, string>>({
    tempMax: String(initial.tempMax),
    humMin: String(initial.humMin),
    lightMax: String(initial.lightMax),
    co2Max: String(initial.co2Max),
    soundMin: String(initial.soundMin),
  });
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function handleChange(key: keyof ZoneThresholds, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!zone) {
      return;
    }

    const parsed: ZoneThresholds = {
      tempMax: Number(values.tempMax),
      humMin: Number(values.humMin),
      lightMax: Number(values.lightMax),
      co2Max: Number(values.co2Max),
      soundMin: Number(values.soundMin),
    };

    for (const field of FIELD_META) {
      const value = parsed[field.key];
      if (!Number.isFinite(value) || value < field.min || value > field.max) {
        setErrorMessage(
          `${field.label} phải nằm trong khoảng từ ${field.min} đến ${field.max} ${field.unit}.`
        );
        return;
      }
    }

    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await onSave(zone.zoneId, parsed);
      setSuccessMessage(
        `Đã lưu ngưỡng tự động cho ${zone.name} (${zone.zoneId}).`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Không thể lưu cấu hình ngưỡng."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="section-card" id="thresholds">
      <div className="section-heading">
        <div>
          <h2 className="heading-with-badge">
            <Sliders size={19} />
            <span>Cấu hình ngưỡng tự động</span>
          </h2>
          <p>
            {zone
              ? `Thiết lập 5 ngưỡng cho tầng ${zone.name} (${zone.zoneId}) — Backend sẽ đồng bộ config xuống bộ điều khiển`
              : "Chọn một tầng/khu vực để chỉnh sửa ngưỡng tự động"}
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="inline-alert error" role="alert">
          <AlertCircle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="inline-alert success" role="status">
          <CheckCircle2 size={16} />
          <span>{successMessage}</span>
        </div>
      )}

      {!zone ? (
        <div className="alerts-empty">
          Hãy chọn hoặc tạo một tầng/khu vực ở mục Nhà yến để cấu hình ngưỡng.
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="thresholds-grid">
            {FIELD_META.map((field) => (
              <div className="form-field threshold-field" key={field.key}>
                <label htmlFor={`threshold-${field.key}`}>
                  {field.label} ({field.unit})
                </label>
                <input
                  id={`threshold-${field.key}`}
                  type="number"
                  step={field.step}
                  min={field.min}
                  max={field.max}
                  value={values[field.key]}
                  onChange={(event) =>
                    handleChange(field.key, event.target.value)
                  }
                  required
                />
                <span className="threshold-hint">{field.hint}</span>
              </div>
            ))}
          </div>

          <div className="inline-form-footer">
            <button
              type="submit"
              className="action-btn primary"
              disabled={isSaving}
            >
              {isSaving ? (
                <Loader2 size={15} className="spin-icon" />
              ) : (
                <Save size={15} />
              )}
              <span>{isSaving ? "Đang lưu..." : "Lưu ngưỡng tự động"}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
