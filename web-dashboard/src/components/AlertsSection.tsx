"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Eye,
  ImageOff,
  Loader2,
  X,
} from "lucide-react";
import {
  getAlertId,
  getAlertTypeLabel,
  isAlertRead,
  PREDATOR_LABELS,
} from "@/lib/alerts";
import type { AlertItem } from "@/types/api";

function formatDateTime(tsSeconds: number): string {
  const millis = tsSeconds > 1_000_000_000_000 ? tsSeconds : tsSeconds * 1000;
  return new Date(millis).toLocaleString("vi-VN");
}

function getSeverityClass(severity: string): string {
  const normalized = severity.toLowerCase();
  if (normalized === "critical" || normalized === "high") {
    return "high";
  }
  if (normalized === "medium" || normalized === "warning") {
    return "medium";
  }
  return "low";
}

interface AlertsSectionProps {
  alerts: AlertItem[];
  unreadCount: number;
  filter: "all" | "unread";
  isLoading: boolean;
  errorMessage: string | null;
  markingAlertId: string | null;
  selectedAlert: AlertItem | null;
  onChangeFilter: (next: "all" | "unread") => void;
  onMarkRead: (alertId: string) => Promise<void>;
  onSelectAlert: (alert: AlertItem | null) => void;
}

export default function AlertsSection({
  alerts,
  unreadCount,
  filter,
  isLoading,
  errorMessage,
  markingAlertId,
  selectedAlert,
  onChangeFilter,
  onMarkRead,
  onSelectAlert,
}: AlertsSectionProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const selectedImageFailed =
    Boolean(selectedAlert?.imageUrl) &&
    failedImageUrl === selectedAlert?.imageUrl;

  useEffect(() => {
    if (!selectedAlert) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onSelectAlert(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSelectAlert, selectedAlert]);

  return (
    <section className="section-card" id="alerts">
      <div className="section-heading">
        <div>
          <h2 className="heading-with-badge">
            <Bell size={19} />
            <span>Cảnh báo hệ thống</span>
            {unreadCount > 0 && (
              <span className="unread-badge">{unreadCount} chưa đọc</span>
            )}
          </h2>
          <p>
            Theo dõi sự cố vượt ngưỡng, mất kết nối và ảnh chụp thiên địch từ
            MinIO
          </p>
        </div>

        <div className="chart-range">
          <button
            type="button"
            className={filter === "all" ? "selected" : ""}
            onClick={() => onChangeFilter("all")}
          >
            Tất cả
          </button>
          <button
            type="button"
            className={filter === "unread" ? "selected" : ""}
            onClick={() => onChangeFilter("unread")}
          >
            Chưa đọc ({unreadCount})
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="inline-alert error" role="alert">
          <AlertTriangle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="alerts-empty">
          <Loader2 size={18} className="spin-icon" />
          <span>Đang tải danh sách cảnh báo...</span>
        </div>
      ) : alerts.length === 0 ? (
        <div className="alerts-empty">
          <span>
            {filter === "unread"
              ? "Không có cảnh báo nào chưa đọc."
              : "Chưa có cảnh báo nào cho nhà yến này."}
          </span>
        </div>
      ) : (
        <div className="alerts-list">
          {alerts.map((alert) => {
            const id = getAlertId(alert);
            const read = isAlertRead(alert);
            const severityClass = getSeverityClass(alert.severity);
            const typeLabel = getAlertTypeLabel(alert.alertType);
            const predatorText = alert.label
              ? PREDATOR_LABELS[alert.label] ?? alert.label
              : null;
            const isMarking = markingAlertId === id;

            return (
              <article
                key={id}
                className={`alert-row ${read ? "read" : "unread"} ${severityClass}`}
              >
                <div className="alert-row-main">
                  <div className="alert-row-top">
                    <span className={`alert-severity-pill ${severityClass}`}>
                      {alert.severity.toUpperCase()}
                    </span>
                    <span className="alert-type-label">{typeLabel}</span>
                    {predatorText && (
                      <span className="alert-predator-chip">
                        {predatorText}
                        {typeof alert.confidence === "number"
                          ? ` (${Math.round(alert.confidence * 100)}%)`
                          : ""}
                      </span>
                    )}
                    {!read && <span className="unread-dot-label">Mới</span>}
                  </div>

                  <p className="alert-message">{alert.message}</p>

                  <p className="alert-meta">
                    {formatDateTime(alert.ts)}
                    {alert.zoneId ? ` · Tầng: ${alert.zoneId}` : ""}
                  </p>
                </div>

                <div className="alert-row-actions">
                  {(alert.alertType === "PREDATOR_DETECTED" ||
                    alert.imageUrl) && (
                    <button
                      type="button"
                      className="action-btn secondary small-btn"
                      onClick={() => onSelectAlert(alert)}
                    >
                      <Eye size={14} />
                      <span>Xem chi tiết</span>
                    </button>
                  )}

                  {!read && (
                    <button
                      type="button"
                      className="action-btn primary small-btn"
                      disabled={isMarking}
                      onClick={() => void onMarkRead(id)}
                    >
                      {isMarking ? (
                        <Loader2 size={14} className="spin-icon" />
                      ) : (
                        <CheckCheck size={14} />
                      )}
                      <span>Đánh dấu đã đọc</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedAlert && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Chi tiết cảnh báo"
          onClick={() => onSelectAlert(null)}
        >
          <div
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>{getAlertTypeLabel(selectedAlert.alertType)}</h3>
                <p>
                  {formatDateTime(selectedAlert.ts)}
                  {selectedAlert.zoneId
                    ? ` · Tầng: ${selectedAlert.zoneId}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => onSelectAlert(null)}
                aria-label="Đóng chi tiết cảnh báo"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <p className="modal-alert-message">{selectedAlert.message}</p>

              {selectedAlert.imageUrl ? (
                selectedImageFailed ? (
                  <div className="snapshot-fallback">
                    <ImageOff size={24} />
                    <span>Không thể tải ảnh snapshot từ MinIO.</span>
                    <a
                      href={selectedAlert.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Mở đường dẫn ảnh trực tiếp
                    </a>
                  </div>
                ) : (
                  <div className="snapshot-wrapper">
                    {/* Dynamic MinIO snapshot URLs cannot be statically configured for next/image */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedAlert.imageUrl}
                      alt={`Ảnh chụp cảnh báo ${selectedAlert.alertType}`}
                      className="snapshot-image"
                      onError={() =>
                        setFailedImageUrl(selectedAlert.imageUrl ?? null)
                      }
                    />
                  </div>
                )
              ) : (
                <div className="snapshot-fallback">
                  <ImageOff size={22} />
                  <span>Cảnh báo này không kèm ảnh chụp.</span>
                </div>
              )}
            </div>

            <div className="modal-footer">
              {!isAlertRead(selectedAlert) && (
                <button
                  type="button"
                  className="action-btn primary"
                  disabled={markingAlertId === getAlertId(selectedAlert)}
                  onClick={() => void onMarkRead(getAlertId(selectedAlert))}
                >
                  <CheckCheck size={15} />
                  <span>Đánh dấu đã đọc</span>
                </button>
              )}
              <button
                type="button"
                className="action-btn secondary"
                onClick={() => onSelectAlert(null)}
              >
                Đóng (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
