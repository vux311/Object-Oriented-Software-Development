# SwiftletCare – Mobile App

App React Native (Expo SDK 58) cho chủ nhà yến: đăng nhập/đăng ký, chọn nhà yến và tầng, xem số đo cảm biến realtime, điều khiển phun sương, quạt, sưởi và loa. Số chim và Cảnh báo ở Trang chủ vẫn là dữ liệu mẫu (`src/data/mock.ts`).

## Cấu hình địa chỉ Backend
Copy `.env.example` thành `.env` rồi điền `EXPO_PUBLIC_API_URL` bằng IP LAN của máy chạy Backend, ví dụ `http://192.168.1.10:3000`. Không dùng `localhost` vì trên điện thoại/emulator đó là chính thiết bị. Đổi `.env` xong cần tải lại app (Reload).

Backend cần có Auth, Houses và Devices (SW-6, SW-7). Nhà yến, tầng và thiết bị `controller` được tạo trên Web Dashboard.

## Chạy trên điện thoại bằng Expo Go
1. Cài **Expo Go** (App Store / CH Play). Bản Expo Go phải hỗ trợ SDK 58.
2. Máy tính và điện thoại cùng mạng Wi‑Fi.
3. ```bash
   npm install
   npx expo start        # nếu khác mạng: npx expo start --tunnel
   ```
4. Quét mã QR (Android: trong app Expo Go; iOS: bằng Camera).

## Test cảnh báo Telegram
1. Trên Telegram, chat với `@BotFather` → `/newbot` → đặt tên → nhận **token**.
2. Mở bot vừa tạo, bấm **Start** và gửi 1 tin bất kỳ.
3. Mở `https://api.telegram.org/bot<TOKEN>/getUpdates`, lấy `result[0].message.chat.id` → **chat_id**.
4. Copy `.env.example` thành `.env`, điền 2 giá trị (file `.env` không được commit).
5. ```bash
   node --env-file=.env scripts/send-telegram-test.mjs
   # hoặc: TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run telegram:test
   ```
   Điện thoại sẽ nhận: `⚠️ Cảnh báo mẫu từ SwiftletCare`.


## Cấu trúc (Expo Router)
```
src/app/_layout.tsx        # Chặn màn theo trạng thái đăng nhập (Stack.Protected)
src/app/login.tsx, register.tsx
src/app/(app)/index.tsx    # Trang chủ: chọn nhà/tầng, cảm biến, Online/Offline
src/app/(app)/control.tsx  # Điều khiển 4 thiết bị
src/context/auth.tsx       # Phiên đăng nhập (token lưu bằng expo-secure-store)
src/context/monitoring.tsx # Nhà/tầng đang chọn, dữ liệu realtime, gửi lệnh
src/hooks/useSwiftletSocket.ts
src/api/                   # Gọi REST, tự gắn Bearer token
src/config.ts              # Đọc EXPO_PUBLIC_API_URL
```
