# SwiftletCare — Hợp đồng dữ liệu (Data Contracts)

> **Quy tắc chung cho cả 5 nhánh:** Không tự ý đổi tên Topic, tên sự kiện WebSocket hoặc tên trường JSON trong tài liệu này. Mọi thay đổi bắt buộc phải tạo Pull Request và thông báo cho cả nhóm.

---

## 1. Quy ước chung
- **Định dạng thời gian (`ts`):** Unix Timestamp tính bằng **giây** (số nguyên, ví dụ: `1734180000`).
- **Định danh phân cấp:**
  - `houseId`: mã nhà yến (ví dụ: `"house_01"`)
  - `zoneId`: mã tầng/khu vực (ví dụ: `"zone_floor1"`)
  - `deviceId`: mã thiết bị (ví dụ: `"node_r4_01"`, `"cam_01"`)
- **Đơn vị đo chuẩn:**
  - `temp`: °C
  - `hum`: %
  - `light`: Lux
  - `co2`: ppm (hoặc giá trị quy đổi từ MQ-135)
  - `soundDb`: dB

---

## 2. Giao thức MQTT (Firmware R4/ESP32 & Edge AI ↔ Backend)

### 2.1. Cảm biến gửi lên (Arduino/ESP32 → Backend)
- **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/telemetry`
- **Chu kỳ:** Mỗi **2 giây** | **QoS:** `0`
```json
{
  "temp": 29.4,
  "hum": 78.5,
  "light": 1.2,
  "co2": 450,
  "soundDb": 68,
  "ts": 1734180000
}
```

### 2.2. Trạng thái thiết bị & Điều khiển Relay (Arduino/ESP32 ↔ Backend)
- **Thiết bị báo trạng thái thực tế lên (Arduino → Backend):**
  - **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/state`
  - **QoS:** `1` | **Retain:** `true`
  ```json
  {
    "mist": { "state": "ON", "mode": "AUTO" },
    "fan": { "state": "OFF", "mode": "AUTO" },
    "heater": { "state": "OFF", "mode": "MANUAL" },
    "audio": { "state": "ON", "mode": "AUTO" },
    "ts": 1734180000
  }
  ```
- **Gửi lệnh điều khiển xuống (Backend → Arduino):**
  - **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/control`
  - **QoS:** `1`
  - Giá trị hợp lệ của `device`: `"mist" | "fan" | "heater" | "audio"`
  - Giá trị hợp lệ của `state`: `"ON" | "OFF"`
  - Giá trị hợp lệ của `mode`: `"AUTO" | "MANUAL"`
  ```json
  {
    "device": "mist",
    "state": "ON",
    "mode": "MANUAL",
    "requestId": "req_98123"
  }
  ```
- **Đồng bộ ngưỡng tự động xuống để chạy Offline (Backend → Arduino):**
  - **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/config`
  - **QoS:** `1` | **Retain:** `true`
  ```json
  {
    "tempMax": 31.0,
    "humMin": 75.0,
    "lightMax": 5.0,
    "co2Max": 1000,
    "soundMin": 40
  }
  ```

### 2.3. Trạng thái Online/Offline (LWT - Last Will and Testament)
- **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/status`
- **QoS:** `1` | **Retain:** `true`
- Khi kết nối thành công gửi: `{"online": true, "ts": 1734180000}`
- Cài đặt MQTT LWT trên thiết bị để Broker tự phát khi mất mạng đột ngột: `{"online": false}`

### 2.4. Dữ liệu AI Camera tại biên (Edge AI → Backend)
- **Đếm chim yến ra/vào:**
  - **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/vision/count`
  - **Chu kỳ:** Mỗi **30 giây** (hoặc khi có biến động) | **QoS:** `1`
  ```json
  {
    "in": 14,
    "out": 3,
    "totalInToday": 245,
    "totalOutToday": 210,
    "ts": 1734180030
  }
  ```
- **Cảnh báo thiên địch (gửi ngay lập tức trong 3–5 giây):**
  - *Quy trình:* Edge AI upload ảnh có khung bao (bounding box) lên Backend/MinIO (`POST /api/media/upload`) để lấy `imageUrl`, sau đó publish bản tin MQTT:
  - **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/vision/alert` | **QoS:** `1`
  - **Nhãn hợp lệ (`label`):** `"rat"` (chuột), `"snake"` (rắn), `"owl"` (cú mèo)
  ```json
  {
    "type": "PREDATOR_DETECTED",
    "label": "rat",
    "confidence": 0.91,
    "imageUrl": "https://storage.swiftletcare.local/alerts/cam01_1734180035.jpg",
    "ts": 1734180035
  }
  ```

---

## 3. REST API & Xác thực JWT (Backend ↔ Web / Mobile)

> **Quy tắc bảo mật:** Tất cả API (trừ `/api/auth/*`) bắt buộc gửi Header `Authorization: Bearer <accessToken>`. Backend kiểm tra quyền sở hữu (`house.ownerId === user.id`) để đảm bảo mỗi chủ nhà yến chỉ xem và thao tác trên nhà của mình.

### 3.1. Xác thực (Auth)
- `POST /api/auth/register` — Đăng ký tài khoản (`email`, `password`, `fullName`, `phone`)
- `POST /api/auth/login` — Trả về `{ accessToken, refreshToken, user: { id, email, fullName } }`
- `GET /api/auth/me` — Lấy thông tin tài khoản hiện tại

### 3.2. Quản lý Nhà yến, Tầng & Thiết bị
- `GET /api/houses` — Danh sách nhà yến thuộc user đang đăng nhập
- `POST /api/houses` — Tạo nhà yến mới (`name`, `location`)
- `GET /api/houses/:houseId/zones` — Danh sách các tầng/khu vực và thiết bị bên trong
- `POST /api/houses/:houseId/zones` — Thêm tầng/thiết bị mới

### 3.3. Dữ liệu, Camera & Thống kê
- `GET /api/houses/:houseId/telemetry?zoneId=...&from=...&to=...` — Lịch sử cảm biến
- `GET /api/houses/:houseId/vision/counts?from=...&to=...` — Thống kê chim vào/ra theo giờ/ngày
- `GET /api/cameras/:deviceId/stream` — Lấy luồng Live View: `{ "streamUrl": "http://...", "protocol": "hls" | "webrtc" | "mjpeg" }`
- `GET /api/houses/:houseId/analytics/yield` — Báo cáo tương quan môi trường & năng suất tổ
- `POST /api/houses/:houseId/harvest-logs` — Ghi nhận nhật ký phát triển tổ & thu hoạch

### 3.4. Điều khiển & Ngưỡng tự động
- `POST /api/devices/:deviceId/control` — Body: `{ "device": "mist", "state": "ON", "mode": "MANUAL" }`
- `PUT /api/zones/:zoneId/thresholds` — Body: `{ "tempMax": 31, "humMin": 75, "lightMax": 5, "co2Max": 1000, "soundMin": 40 }`

### 3.5. Cảnh báo & Upload ảnh
- `GET /api/houses/:houseId/alerts?unreadOnly=true` — Danh sách cảnh báo
- `PATCH /api/alerts/:alertId/read` — Đánh dấu đã đọc
- `POST /api/media/upload` — Upload ảnh snapshot từ Edge AI (trả về `{ "imageUrl": "..." }`)

---

## 4. WebSocket Events (Realtime < 2 giây — Backend → Web / Mobile)

Client kết nối WebSocket kèm `token` JWT, Backend tự động join client vào các room `house:{houseId}` tương ứng với các nhà mà user sở hữu.

| Tên sự kiện (Event) | Payload | Mô tả |
| :--- | :--- | :--- |
| `telemetry:update` | `{ houseId, zoneId, deviceId, temp, hum, light, co2, soundDb, ts }` | Cập nhật biểu đồ cảm biến realtime |
| `device:state` | `{ houseId, zoneId, deviceId, mist, fan, heater, audio, ts }` | Cập nhật trạng thái nút điều khiển |
| `device:status` | `{ houseId, zoneId, deviceId, online, ts }` | Cập nhật thiết bị Online/Offline |
| `vision:count` | `{ houseId, zoneId, in, out, totalInToday, totalOutToday, ts }` | Cập nhật số lượng chim ra/vào |
| `alert:new` | `{ id, houseId, zoneId, alertType, severity, message, imageUrl, ts }` | Bắn cảnh báo tức thì |

**5 giá trị chuẩn của `alertType`:**
1. `THRESHOLD_BREACH` — Vượt ngưỡng nhiệt độ / độ ẩm / ánh sáng / CO2
2. `PREDATOR_DETECTED` — Phát hiện thiên địch (`rat` / `snake` / `owl`)
3. `AUDIO_FAILURE` — Mất âm thanh loa ru hoặc âm thanh bất thường
4. `DEVICE_OFFLINE` — Thiết bị điều khiển hoặc camera mất kết nối
5. `FLOCK_DROP` — Lượng chim quay về giảm đột ngột so với mức bình thường
