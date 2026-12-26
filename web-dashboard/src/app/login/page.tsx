"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bird,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { loginRequest, registerRequest } from "@/lib/api";
import { getAccessToken, saveAuthSession } from "@/lib/authStorage";

type AuthMode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (getAccessToken()) {
      router.replace("/");
    }
  }, [router]);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "register") {
        await registerRequest({
          email: normalizedEmail,
          password,
          fullName: fullName.trim(),
          phone: phone.trim(),
        });
      }

      const session = await loginRequest({
        email: normalizedEmail,
        password,
      });

      saveAuthSession(session);
      router.replace("/");
    } catch (error) {
      console.error("Authentication error:", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Không thể xác thực tài khoản. Vui lòng thử lại."
      );
    } finally {
      setIsSubmitting(false);
    }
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

        <div className="auth-tabs" role="tablist" aria-label="Chế độ xác thực">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "active" : ""}
            onClick={() => switchMode("login")}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            className={mode === "register" ? "active" : ""}
            onClick={() => switchMode("register")}
          >
            Đăng ký
          </button>
        </div>

        <h2>{mode === "login" ? "Đăng nhập" : "Tạo tài khoản mới"}</h2>
        <p className="login-description">
          {mode === "login"
            ? "Đăng nhập để tiếp tục quản lý hệ thống"
            : "Đăng ký tài khoản chủ nhà yến để bắt đầu giám sát"}
        </p>

        {errorMessage && (
          <div className="inline-alert error auth-alert" role="alert">
            <AlertCircle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label htmlFor="fullName">Họ và tên</label>
              <div className="login-input-wrapper">
                <User size={18} />
                <input
                  id="fullName"
                  type="text"
                  placeholder="Ví dụ: Nguyễn Văn A"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                />
              </div>

              <label htmlFor="phone">Số điện thoại</label>
              <div className="login-input-wrapper">
                <Phone size={18} />
                <input
                  id="phone"
                  type="tel"
                  placeholder="Ví dụ: 0901234567"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
              </div>
            </>
          )}

          <label htmlFor="email">Email</label>
          <div className="login-input-wrapper">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              placeholder="Nhập email của bạn"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <label htmlFor="password">Mật khẩu</label>
          <div className="login-input-wrapper">
            <LockKeyhole size={18} />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder={
                mode === "register" ? "Tối thiểu 6 ký tự" : "Nhập mật khẩu"
              }
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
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

          <button
            type="submit"
            className="login-submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Đang xử lý..."
              : mode === "login"
                ? "Đăng nhập"
                : "Đăng ký & vào Dashboard"}
          </button>
        </form>

        <p className="login-note">
          SwiftletCare · Environmental Monitoring System
        </p>
      </section>
    </main>
  );
}
