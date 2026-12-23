import type { LoginResponse, UserSummary } from "@/types/api";

const ACCESS_TOKEN_KEY = "swiftletcare_access_token";
const REFRESH_TOKEN_KEY = "swiftletcare_refresh_token";
const USER_KEY = "swiftletcare_user";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function saveAuthSession(session: LoginResponse): void {
  if (!isBrowser()) {
    return;
  }
  window.localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function saveStoredUser(user: UserSummary): void {
  if (!isBrowser()) {
    return;
  }
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getAccessToken(): string | null {
  if (!isBrowser()) {
    return null;
  }
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredUser(): UserSummary | null {
  if (!isBrowser()) {
    return null;
  }
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as UserSummary;
  } catch (error) {
    console.error("Failed to parse stored user:", error);
    return null;
  }
}

export function clearAuthSession(): void {
  if (!isBrowser()) {
    return;
  }
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}
