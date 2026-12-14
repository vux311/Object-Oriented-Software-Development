# SwiftletCare

**Hệ thống tự động hóa điều khiển môi trường và giám sát sức khỏe nhà yến đa phương thức**  
*(An Automated Environmental Control and Multi-Modal Health Monitoring System for Swiftlet Farming)*

---

## Cấu trúc Monorepo (5 thành viên)

```text
.
├── docs/
│   ├── contracts.md       # Hợp đồng dữ liệu (MQTT, REST API, WebSocket)
│   └── coding-rules.md    # Quy tắc code, đặt tên & Git workflow
├── scripts/
│   └── mock_edge.py       # Script giả lập cảm biến & AI bắn dữ liệu qua MQTT
├── docker-compose.yml     # Khởi chạy EMQX, MongoDB, Redis, MinIO
├── .env.example           # Biến môi trường mẫu
├── firmware/              # [TV1] Nhánh: feat/firmware-iot (UNO R4 WiFi / ESP32)
├── ai-edge/               # [TV2] Nhánh: feat/ai-vision (Python YOLOv8 + ByteTrack)
├── backend/               # [TV3] Nhánh: feat/backend-core (NestJS + MQTT + WebSocket)
├── web-dashboard/         # [TV4] Nhánh: feat/web-dashboard (Next.js / React + TailwindCSS)
└── mobile-app/            # [TV5] Nhánh: feat/mobile-app (React Native / Expo)
```

---

## Bắt đầu nhanh (Quick Start)

1. **Sao chép file biến môi trường:**
   ```bash
   cp .env.example .env
   ```
2. **Khởi chạy hạ tầng (MQTT Broker, MongoDB, Redis, MinIO):**
   ```bash
   docker compose up -d
   ```
   - **EMQX Dashboard:** `http://localhost:18083` (user: `admin`, pass: `public`)
   - **MinIO Console:** `http://localhost:9001` (user/pass trong `.env`)
3. **Chạy dữ liệu giả lập (để Backend/Web/Mobile test trước khi có mạch thật):**
   ```bash
   pip install paho-mqtt
   python scripts/mock_edge.py
   ```

---

## Quy trình Git cho nhóm 5 người
- Đọc kỹ [`docs/contracts.md`](docs/contracts.md) và [`docs/coding-rules.md`](docs/coding-rules.md) trước khi code.
- Tách nhánh riêng từ **`develop`**:
  ```bash
  git checkout develop
  git pull origin develop
  git checkout -b feat/ten-tinh-nang
  ```
- Không push trực tiếp vào `main` hoặc `develop`. Cuối tuần tạo **Pull Request** vào `develop` để cả nhóm review và ghép nối.
