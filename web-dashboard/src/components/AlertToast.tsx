"use client";

import { AlertTriangle, Eye, X } from "lucide-react";
import type { AlertItem } from "@/types/api";

interface AlertToastProps {
  alert: AlertItem | null;
  onDismiss: () => void;
  onViewDetail: (alert: AlertItem) => void;
}

export default function AlertToast({
  alert,
  onDismiss,
  onViewDetail,
}: AlertToastProps) {
  if (!alert) {
    return null;
  }

  return (
    <div className="alert-toast" role="alert" aria-live="assertive">
      <div className="alert-toast-icon">
        <AlertTriangle size={18} />
      </div>

      <div className="alert-toast-content">
        <p className="alert-toast-title">
          Cảnh báo mới · {alert.alertType}
        </p>
        <p className="alert-toast-message">{alert.message}</p>
        <div className="alert-toast-actions">
          <button
            type="button"
            className="toast-view-btn"
            onClick={() => onViewDetail(alert)}
          >
            <Eye size={13} />
            <span>Xem chi tiết</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        className="icon-close-btn"
        onClick={onDismiss}
        aria-label="Đóng thông báo cảnh báo"
      >
        <X size={16} />
      </button>
    </div>
  );
}
