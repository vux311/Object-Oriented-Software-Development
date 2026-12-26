# Báo cáo Tổng hợp Sprint 1: Hello World

- **Thời gian:** 14/12/2026 – 20/12/2026
- **Epic:** `SCRUM-11` (`[Sprint 1] Hello World - SwiftletCare`) — **Done**
- **Mục tiêu:** Dựng Monorepo 5 phân hệ, hạ tầng Docker Compose và chạy thông luồng Telemetry cơ bản từ thiết bị/giả lập qua MQTT -> Backend -> MongoDB -> Web/Mobile.

---

## 1. Tiến độ công việc trên Jira (5/5 Done)

| Mã Jira | Nội dung công việc | Thành viên | Trạng thái |
| :--- | :--- | :--- | :--- |
| `SCRUM-6` | `[SW-1] Firmware UNO R4 WiFi (Hello World)` | Vũ Thuận | Done |
| `SCRUM-7` | `[SW-2] Backend & Hạ tầng (Hello World)` | Nguyễn Phạm | Done |
| `SCRUM-8` | `[SW-3] AI Vision (Hello World)` | Nguyễn Thái Khang | Done |
| `SCRUM-9` | `[SW-4] Web Dashboard (Hello World)` | Khoa Ngô Minh Đăng | Done |
| `SCRUM-10` | `[SW-5] Mobile App & Cảnh báo (Hello World)` | Ngọc Trần Tô Như | Done |

---

## 2. Pull Requests đã hoàn tất
- **PR #1** (`feat/backend-core` -> `develop`): Backend NestJS + MQTT Telemetry + MongoDB + Swagger.
- **PR #2** (`feat/ai-vision` -> `develop`): Khung AI Edge YOLOv8 + đếm chim qua vạch ảo.
- **PR #3** (`feat/web-dashboard` -> `develop`): Khung giao diện Web Dashboard Next.js.
- **PR #4** (`feat/mobile-app` -> `develop`): Khung ứng dụng Mobile Expo/React Native.
- **PR #5** (`feat/firmware-iot` -> `develop`): Firmware UNO R4 WiFi đọc cảm biến & publish MQTT.

---

## 3. Kết quả đạt được & Bài học rút ra
- Thống nhất thành công hợp đồng dữ liệu `docs/contracts.md` và quy tắc code/Git `docs/coding-rules.md`.
- Khắc phục vấn đề image MinIO trong `docker-compose.yml` bằng `chainguard/minio:latest`.
- Chuẩn hóa quy trình tạo PR vào nhánh `develop` (tránh tạo nhầm vào `main`).
