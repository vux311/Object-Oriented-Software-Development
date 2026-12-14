# SwiftletCare — Quy tắc Coding & Làm việc nhóm (Coding Rules)

---

## 1. Quy tắc Git & Bảo mật (Bắt buộc)

### 1.1. Phân vùng thư mục (Chống Merge Conflict)
- Mỗi thành viên chỉ chỉnh sửa code trong thư mục mình phụ trách (`firmware/`, `ai-edge/`, `backend/`, `web-dashboard/`, `mobile-app/`).
- Không tự ý sửa file trong thư mục của thành viên khác nếu chưa trao đổi trước.

### 1.2. Nhánh & Pull Request (PR)
- **Không bao giờ** `git push` trực tiếp vào nhánh `main` hoặc `develop`.
- Tạo nhánh từ `develop` theo định dạng:
  - Tính năng mới: `feat/<ten-ngan-gon>` (vd: `feat/firmware-mqtt`, `feat/ai-counting`)
  - Sửa lỗi: `fix/<ten-loi>` (vd: `fix/websocket-auth`)
- Mọi thay đổi muốn đưa vào `develop` phải tạo **Pull Request** và có **ít nhất 1 thành viên khác Review & Approve**.

### 1.3. Chuẩn Commit Message (Conventional Commits + Mã Task Jira)
Viết ngắn gọn theo cấu trúc `<type>: [SW-<số>] <Tên task trên Jira / nội dung>`:
- `feat:` thêm tính năng mới (vd: `feat: [SW-1] Firmware UNO R4 WiFi (Hello World)`)
- `fix:` sửa lỗi (vd: `fix: [SW-2] Sửa lỗi mất kết nối MQTT`)
- `docs:` cập nhật tài liệu (vd: `docs: [SW-1] Cập nhật hướng dẫn nối dây`)
- `refactor:` tối ưu code không đổi tính năng (vd: `refactor: [SW-3] Tách hàm đếm chim qua vạch`)
- `chore:` cài thư viện, cấu hình Docker, `.gitignore` (vd: `chore: [SW-3] Thêm ultralytics vào requirements.txt`)

### 1.4. Tuyệt đối KHÔNG commit lên GitHub
- File chứa mật khẩu / key bí mật: `.env`, `secrets.h` (chỉ commit file mẫu `.env.example`, `secrets.h.example`).
- Thư mục thư viện & cache: `node_modules/`, `.next/`, `venv/`, `__pycache__/`, `dist/`, `build/`.
- File video test nặng hoặc file weights AI quá lớn (> 50MB) — lưu trên Google Drive chung của nhóm và ghi link vào `README.md`.

---

## 2. Quy tắc đặt tên (Naming Conventions)

### 2.1. Dữ liệu giao tiếp (JSON / API)
- **Key JSON:** Luôn dùng `camelCase` (`houseId`, `soundDb`, `totalInToday`), khớp 100% với `docs/contracts.md`.
- **URL REST API:** Dùng `kebab-case` (vd: `/api/houses/:houseId/harvest-logs`).

### 2.2. TypeScript (Backend NestJS, Web Next.js, Mobile React Native)
- **Biến & Hàm:** `camelCase` (vd: `getLatestTelemetry`, `isOnline`).
- **Class / Interface / Type / React Component:** `PascalCase` (vd: `HouseService`, `SensorCard.tsx`).
- **Hằng số:** `UPPER_SNAKE_CASE` (vd: `DEFAULT_TEMP_MAX = 31`).
- **Tên file:**
  - NestJS: `kebab-case.<role>.ts` (vd: `house.controller.ts`, `telemetry.service.ts`).
  - Next.js / React Native: Component dùng `PascalCase.tsx`, Hooks/Utils dùng `camelCase.ts` (`useWebSocket.ts`).
- Dùng **ESLint + Prettier** để format tự động khi lưu file (`Format On Save`).

### 2.3. Python (Edge AI - `ai-edge/`)
- Tuân thủ chuẩn **PEP 8**:
  - Tên file, biến, hàm: `snake_case` (vd: `line_counter.py`, `detect_predator()`).
  - Class: `PascalCase` (vd: `SwiftletTracker`).
  - Hằng số: `UPPER_SNAKE_CASE` (vd: `CONFIDENCE_THRESHOLD = 0.7`).
- Mọi thư viện cài thêm phải cập nhật ngay vào `ai-edge/requirements.txt`.

### 2.4. C++ / Arduino (Firmware - `firmware/`)
- Tên biến & hàm: `camelCase` (vd: `readSensors()`, `controlRelaysOffline()`).
- Chân GPIO & hằng số: `UPPER_SNAKE_CASE` (vd: `#define PIN_RELAY_MIST 4`).
- **Không dùng `delay()`** trong vòng lặp chính `loop()` (trừ lúc khởi tạo `setup()`); bắt buộc dùng `millis()` để đọc cảm biến và gửi MQTT không bị treo mạch.
- Toàn bộ thông tin Wi-Fi (`WIFI_SSID`, `WIFI_PASS`, `MQTT_HOST`) phải đặt trong file `secrets.h` (không ghi thẳng vào file `.ino`/`.cpp`).

---

## 3. Quy tắc Chất lượng Code & Xử lý lỗi

1. **Không Hardcode cấu hình:** Không ghi cứng `localhost`, IP, Port, Token hay ngưỡng cố định rải rác trong code — luôn gom vào `.env` hoặc file cấu hình riêng.
2. **Kiểm tra dữ liệu rác trước khi gửi/lưu:**
   - *Firmware:* Nếu cảm biến trả về `NaN` hoặc giá trị vô lý (vd: `temp < -10` hoặc `hum > 100`), **không** publish lên MQTT và ghi log cảnh báo lỗi cảm biến.
   - *Backend:* Validate mọi Request Body bằng DTO (`class-validator` trong NestJS); từ chối ngay nếu sai định dạng.
   - *AI Edge:* Chỉ bắn cảnh báo thiên địch khi phát hiện liên tiếp ít nhất `3` frame có `confidence >= 0.7` để tránh báo giả.
3. **Không nuốt lỗi im lặng:** Khi dùng `try / catch`, bắt buộc phải in log lỗi rõ ràng (kèm ngữ cảnh đang làm gì) để dễ debug khi ghép hệ thống.
4. **Comment đúng chỗ:** Không cần comment những dòng code hiển nhiên; chỉ viết comment ngắn giải thích **tại sao** ở các đoạn logic quan trọng (công thức PID, tọa độ vạch đếm chim, xử lý mất kết nối).
