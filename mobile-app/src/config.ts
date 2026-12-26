// Expo chỉ thay thế biến khi viết đúng dạng process.env.EXPO_PUBLIC_..., không destructure.
function readServerOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error(
      'Thiếu EXPO_PUBLIC_API_URL. Hãy copy .env.example thành .env, điền IP LAN của máy chạy Backend rồi khởi động lại Expo.',
    );
  }
  // Chấp nhận cả http://host:port lẫn http://host:port/api, giống Web Dashboard.
  return raw.replace(/\/+$/, '').replace(/\/api$/, '');
}

export const getApiBaseUrl = () => `${readServerOrigin()}/api`;
export const getSocketUrl = () => readServerOrigin();
