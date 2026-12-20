# SwiftletCare – Mobile App (SW-5 Hello World)

App React Native (Expo SDK 58) gồm 2 màn: **Đăng nhập** và **Trang chủ** (Nhiệt/Ẩm, số chim Vào/Ra, danh sách Cảnh báo). Hiện dùng dữ liệu giả trong `src/data/mock.ts`.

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
src/app/_layout.tsx      # Stack + chặn màn theo trạng thái đăng nhập (Stack.Protected)
src/app/index.tsx        # "/" → chuyển sang /home
src/app/login.tsx        # Màn Đăng nhập
src/app/home.tsx         # Màn Trang chủ
src/context/auth.tsx     # Trạng thái đăng nhập giả
src/data/mock.ts         # Dữ liệu giả
scripts/send-telegram-test.mjs
```
