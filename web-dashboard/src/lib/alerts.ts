import type { AlertItem, AlertType } from "@/types/api";

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  THRESHOLD_BREACH: "Vượt ngưỡng môi trường",
  PREDATOR_DETECTED: "Phát hiện thiên địch",
  AUDIO_FAILURE: "Lỗi âm thanh loa ru",
  DEVICE_OFFLINE: "Thiết bị mất kết nối",
  FLOCK_DROP: "Đàn chim giảm đột ngột",
};

export const PREDATOR_LABELS: Record<string, string> = {
  rat: "Chuột",
  snake: "Rắn",
  owl: "Cú mèo",
};

export function getAlertId(alert: AlertItem): string {
  return alert.id ?? alert._id ?? `${alert.alertType}_${alert.ts}`;
}

export function isAlertRead(alert: AlertItem): boolean {
  return Boolean(alert.read ?? alert.isRead);
}

export function getAlertTypeLabel(type: AlertType): string {
  return ALERT_TYPE_LABELS[type] ?? type;
}
