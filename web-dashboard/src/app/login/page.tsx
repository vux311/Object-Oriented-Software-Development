
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bird, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push("/");
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-logo">
          <Bird size={30} />
        </div>

        <h1>SwiftletCare</h1>
        <p className="login-subtitle">
          Hệ thống giám sát và quản lý nhà yến
        </p>

        <div className="login-divider" />

        <h2>Đăng nhập</h2>
        <p className="login-description">
          Đăng nhập để tiếp tục quản lý hệ thống
        </p>

        <form onSubmit={handleLogin}>
          <label htmlFor="email">Email</label>
          <div className="login-input-wrapper">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              placeholder="Nhập email của bạn"
              required
            />
          </div>

          <label htmlFor="password">Mật khẩu</label>
          <div className="login-input-wrapper">
            <LockKeyhole size={18} />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Nhập mật khẩu"
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <button type="submit" className="login-submit">
            Đăng nhập
          </button>
        </form>

        <p className="login-note">
          SwiftletCare · Environmental Monitoring System
        </p>
      </section>
    </main>
  );
}
