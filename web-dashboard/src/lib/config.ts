export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error(
      "Thiếu biến môi trường NEXT_PUBLIC_API_URL. Vui lòng cấu hình trong file .env.local."
    );
  }

  // Allow either http://host:port or http://host:port/api in .env.local
  const normalized = raw.replace(/\/+$/, "");
  return normalized.endsWith("/api")
    ? normalized
    : `${normalized}/api`;
}

export function getSocketUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error(
      "Thiếu biến môi trường NEXT_PUBLIC_API_URL. Vui lòng cấu hình trong file .env.local."
    );
  }

  const normalized = raw.replace(/\/+$/, "");
  return normalized.endsWith("/api")
    ? normalized.slice(0, -4)
    : normalized;
}
