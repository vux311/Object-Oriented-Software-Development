# Báo cáo Tổng hợp Sprint 2: Auth, Control & SRS

- **Thời gian:** 21/12/2026 – 27/12/2026
- **Ngày cập nhật:** 26/12/2026
- **Mục tiêu:** Hoàn thiện xác thực JWT, quản lý phân cấp Nhà yến/Tầng/Thiết bị, khép kín vòng điều khiển 2 chiều qua MQTT/WebSocket, chuẩn hóa AI đếm chim + train model thiên địch và dựng khung báo cáo LaTeX SRS.

---

## 1. Tiến độ công việc trên Jira (4 Done, 1 In Review, 2 In Progress)

| Mã Jira | Nội dung công việc | Thành viên | Trạng thái |
| :--- | :--- | :--- | :--- |
| `SCRUM-12` | `[SW-6] Backend: Xác thực JWT & Quản lý Nhà yến / Tầng / Thiết bị` | Nguyễn Phạm | **Done** |
| `SCRUM-13` | `[SW-7] Backend: Điều khiển thiết bị 2 chiều & Trạng thái LWT (MQTT + WebSocket)` | Nguyễn Phạm | **Done** |
| `SCRUM-14` | `[SW-8] Tài liệu: Khởi tạo khung LaTeX SRS & Viết Chương 1-2 (+ Khung 6 chương)` | Nguyễn Phạm | **In Review** |
| `SCRUM-15` | `[SW-9] Firmware: Điều khiển 4 Relay qua MQTT & Trạng thái LWT` | Vũ Thuận | **In Progress** |
| `SCRUM-16` | `[SW-10] AI Edge: Chuẩn hóa đếm chim (vision/count) & Train model thiên địch (Colab)` | Nguyễn Thái Khang | **Done** |
| `SCRUM-17` | `[SW-11] Web Dashboard: Đăng nhập, Quản lý Nhà yến & Điều khiển thiết bị` | Khoa Ngô Minh Đăng | **In Progress** |
| `SCRUM-18` | `[SW-12] Mobile App: Đăng nhập, Theo dõi Realtime & Điều khiển thiết bị` | Ngọc Trần Tô Như | **Done** |

---

## 2. Tổng hợp Pull Requests (GitHub)
- **PR #6** (`feat/backend-auth-houses` -> `develop`): Backend Auth JWT + Houses/Zones/Ownership (`SCRUM-12`).
- **PR #7** (`feat/backend-control-state` -> `develop`): Backend Devices Control, Thresholds, MQTT `state`/`status` & WebSocket (`SCRUM-13`).
- **PR #10** (`docs/srs-init` -> `develop`): Khung báo cáo LaTeX `docs/srs/` (6 chương, trang bìa UTH, Chương 1–2 hoàn chỉnh, sơ đồ TikZ) (`SCRUM-14`).

---

## 3. Vướng mắc & Lưu ý trong tuần
- **Phần cứng sa bàn:** Đang chốt danh sách linh kiện (SHT30, BH1750, MQ-135, MAX9814, Relay 4 kênh 5V, DFPlayer Mini + thẻ MicroSD, bộ tạo sương 5V, nguồn 5V 2A/3A); lưu ý cần hàn chân header cho mạch chuyển mức I2C và loa trước khi lắp.
- **Camera AI:** Có thể tận dụng Webcam laptop hoặc điện thoại cũ làm IP Camera để tiết kiệm chi phí so với mua Camera Tapo (khi demo đảm bảo đủ sáng).
- **Cần hoàn tất trước 27/12:** Đẩy nốt PR cho `SCRUM-15` (Firmware) và `SCRUM-17` (Web Dashboard) và merge toàn bộ PR vào `develop`.

---

## 4. Kế hoạch dự kiến Sprint 3
- **Backend:** API upload ảnh MinIO (`POST /api/media/upload`), lắng nghe `vision/count` & `vision/alert`, kiểm tra vượt ngưỡng sinh cảnh báo `THRESHOLD_BREACH`, phát Socket `alert:new`.
- **Edge AI:** Tích hợp model thiên địch (`rat`, `snake`, `owl`) vào luồng upload ảnh & bắn `vision/alert`.
- **Firmware:** Hoàn thiện chế độ chạy tự động **Offline** theo `config` khi mất kết nối mạng, lắp ráp và kiểm thử trên sa bàn thật.
- **Web & Mobile:** Hiển thị biểu đồ đếm chim, màn hình Cảnh báo kèm ảnh snapshot từ MinIO và cấu hình ngưỡng.
- **Tài liệu SRS:** Viết chi tiết **Chương 3 (Use Case Specification & Business Rules)** kèm sơ đồ Sequence/Activity vẽ bằng Draw.io.
