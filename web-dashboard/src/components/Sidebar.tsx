import Link from "next/link";
import {
  LayoutDashboard,
  ChartLine,
  SlidersHorizontal,
  LogOut,
} from "lucide-react";

const navigation = [
  {
    label: "Tổng quan",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Điều khiển",
    href: "#controls",
    icon: SlidersHorizontal,
  },
  {
    label: "Biểu đồ",
    href: "#chart",
    icon: ChartLine,
  },
];

export default function Sidebar() {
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
        <div className="connection-card">
          <span className="connection-dot" />
          <div>
            <p className="connection-title">Dữ liệu giả lập</p>
            <p className="connection-description">Đang hoạt động</p>
          </div>
        </div>

        <Link href="/login" className="sidebar-link logout-link">
          <LogOut size={19} />
          <span>Đăng xuất</span>
        </Link>
      </div>
    </aside>
  );
}
