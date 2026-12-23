import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ApiError, setAccessToken, setUnauthorizedHandler } from '../api/client';
import * as api from '../api/endpoints';
import { clearSession, loadSession, saveSession, type Session } from '../storage/session';
import type { LoginPayload, RegisterPayload, UserSummary } from '../types/api';

interface AuthState {
  /** true khi đang đọc phiên đã lưu lúc mở app. */
  isLoading: boolean;
  user: UserSummary | null;
  token: string | null;
  /** Lý do bị đăng xuất tự động, để hiện ở màn Đăng nhập. */
  notice: string | null;
  signIn: (payload: LoginPayload) => Promise<void>;
  signUp: (payload: RegisterPayload) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const endSession = useCallback((reason: string | null) => {
    setAccessToken(null);
    setSession(null);
    setNotice(reason);
    void clearSession();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => endSession('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'));
    void loadSession().then((saved) => {
      if (saved) {
        setAccessToken(saved.accessToken);
        setSession(saved);
      }
      setIsLoading(false);
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  const signIn = useCallback(async ({ email, password }: LoginPayload) => {
    let result;
    try {
      result = await api.login({ email: email.trim(), password });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw new ApiError('Email hoặc mật khẩu không đúng.', 401);
      }
      throw error;
    }
    const next: Session = { accessToken: result.accessToken, user: result.user };
    setAccessToken(next.accessToken);
    await saveSession(next);
    setNotice(null);
    setSession(next);
  }, []);

  const signUp = useCallback(
    async (payload: RegisterPayload) => {
      try {
        await api.register({
          email: payload.email.trim(),
          password: payload.password,
          fullName: payload.fullName.trim(),
          phone: payload.phone.trim(),
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          throw new ApiError('Email này đã được đăng ký.', 409);
        }
        throw error;
      }
      // API đăng ký không trả token nên đăng nhập luôn bằng thông tin vừa tạo.
      await signIn({ email: payload.email, password: payload.password });
    },
    [signIn],
  );

  const signOut = useCallback(() => endSession(null), [endSession]);

  const value = useMemo<AuthState>(
    () => ({
      isLoading,
      user: session?.user ?? null,
      token: session?.accessToken ?? null,
      notice,
      signIn,
      signUp,
      signOut,
    }),
    [isLoading, session, notice, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong AuthProvider');
  return ctx;
}
