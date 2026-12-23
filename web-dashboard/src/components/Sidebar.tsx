"use client";

import Link from "next/link";
import {
  Building2,
  ChartLine,
  LayoutDashboard,
  LogOut,
  SlidersHorizontal,
} from "lucide-react";
import type { SocketConnectionState } from "@/hooks/useSwiftletSocket";
import type { UserSummary } from "@/types/api";

const navigation = [
  {
    label: "Tổng quan",
    href: "#overview",
    icon: LayoutDashboard,
  },
  {
    label: "Nhà yến",
    href: "#houses",
    icon: Building2,
  },
  {
    label: "Biểu đồ",
    href: "#chart",
    icon: ChartLine,
  },
  {
    label: "Điều khiển",
    href: "#controls",
    icon: SlidersHorizontal,
  },
];

interface SidebarProps {
  user: UserSummary | null;
  connectionState: SocketConnectionState;
  onLogout: () => void;
}

const connectionLabels: Record<
  SocketConnectionState,
  { title: string; description: string; dotClass: string }
> = {
  idle: {
    title: "Chưa kết nối",
    description: "Đang chờ xác thực",
    dotClass: "offline",
  },
  connecting: {
    title: "Đang kết nối",
    description: "Khởi tạo Socket.IO...",
    dotClass: "connecting",
  },
  connected: {
    title: "Realtime đã kết nối",
    description: "Đang nhận dữ liệu trực tiếp",
    dotClass: "on",
  },
  disconnected: {
    title: "Mất kết nối",
    description: "Đang tự động kết nối lại",
    dotClass: "offline",
  },
  error: {
    title: "Lỗi kết nối",
    description: "Không thể kết nối Backend",
    dotClass: "offline",
  },
};

export default function Sidebar({
  user,
  connectionState,
  onLogout,
}: SidebarProps) {
  const connection = connectionLabels[connectionState];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">S</div>
        <span>SwiftletCare</span>
      </div>

      <nav className="sidebar-nav">
        {navigation.map((item, index) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              href={item.href}
              className={`sidebar-link ${index === 0 ? "active" : ""}`}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        {user && (
          <div className="sidebar-user-card">
            <p className="sidebar-user-name">{user.fullName}</p>
            <p className="sidebar-user-email">{user.email}</p>
          </div>
        )}

        <div className="connection-card">
          <span className={`connection-dot ${connection.dotClass}`} />
          <div>
            <p className="connection-title">{connection.title}</p>
            <p className="connection-description">{connection.description}</p>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-link logout-link logout-button"
          onClick={onLogout}
        >
          <LogOut size={19} />
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
