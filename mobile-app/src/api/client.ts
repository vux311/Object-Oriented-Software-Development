import { getApiBaseUrl } from '../config';

const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(
    message: string,
    /** Mã HTTP; 0 nghĩa là không nhận được phản hồi từ server. */
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Được gọi khi backend từ chối token đang dùng (hết hạn hoặc không hợp lệ). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  auth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, auth = true }: RequestOptions = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const token = auth ? accessToken : null;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();

    if (!response.ok) {
      // Chỉ đăng xuất nếu token bị từ chối vẫn là token hiện tại,
      // tránh request cũ trả về muộn làm mất phiên vừa đăng nhập.
      if (response.status === 401 && token && token === accessToken) onUnauthorized?.();
      throw new ApiError(errorMessage(response.status, text), response.status);
    }
    return JSON.parse(text) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(`[api] ${method} ${path} thất bại:`, error);
    if (error instanceof SyntaxError) {
      throw new ApiError('Server trả về dữ liệu không hợp lệ. Hãy kiểm tra EXPO_PUBLIC_API_URL.', 0);
    }
    throw new ApiError(
      'Không kết nối được server. Hãy kiểm tra mạng và địa chỉ EXPO_PUBLIC_API_URL.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

function errorMessage(status: number, text: string): string {
  switch (status) {
    case 401:
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return 'Bạn không có quyền truy cập nhà yến này.';
    case 503:
      return 'Backend chưa kết nối được MQTT Broker nên chưa gửi được lệnh.';
  }
  // NestJS trả { message: string | string[] }.
  try {
    const { message } = JSON.parse(text) as { message?: string | string[] };
    if (message) return Array.isArray(message) ? message.join('\n') : message;
  } catch {
    console.warn(`[api] Phản hồi lỗi ${status} không phải JSON`);
  }
  return `Server báo lỗi ${status}.`;
}

export function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Đã có lỗi xảy ra.';
}
