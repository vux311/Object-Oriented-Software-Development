// Dữ liệu giả cho bản Hello World. Sau này thay bằng API/WebSocket từ backend.

export type AlertLevel = 'critical' | 'warning' | 'info';

export interface FarmAlert {
  id: string;
  level: AlertLevel;
  title: string;
  detail: string;
  time: string;
}

export const mockTelemetry = {
  houseName: 'Nhà yến A - Tầng 2',
  temperature: 29.4, // °C
  humidity: 81, // %
  updatedAt: '19:55',
};

export const mockBirdCount = {
  in: 1284,
  out: 1302,
  date: 'Hôm nay',
};

export const mockAlerts: FarmAlert[] = [
  {
    id: '1',
    level: 'critical',
    title: 'Độ ẩm thấp',
    detail: 'Tầng 3: độ ẩm 72% (< 75%). Đã bật phun sương tự động.',
    time: '19:40',
  },
  {
    id: '2',
    level: 'warning',
    title: 'Phát hiện chuột',
    detail: 'Camera lối vào 1 phát hiện vật thể nghi là chuột.',
    time: '18:12',
  },
  {
    id: '3',
    level: 'info',
    title: 'Loa dẫn dụ hoạt động bình thường',
    detail: 'Kiểm tra âm thanh định kỳ đạt.',
    time: '17:00',
  },
];
