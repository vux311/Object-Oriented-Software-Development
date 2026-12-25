# SwiftletCare — AI Vision Edge Demo (`[SW-3]`)

Module demo AI đếm chim bay qua vạch ảo cho hệ thống **SwiftletCare**, sử dụng:
- **Ultralytics YOLOv8 (`yolov8n.pt`)** — phát hiện duy nhất lớp `bird` (tự động tra cứu class ID từ `model.names`) và theo dõi ID liên tục qua nhiều khung hình bằng `model.track(persist=True, ...)`.
- **Supervision (`sv.Detections`, `sv.LineZone`)** — đếm chim băng qua vạch ảo theo cả hai chiều **IN / OUT** (không dùng API `sv.ByteTrack` cũ).
- **OpenCV (`cv2`)** — đọc video mẫu cục bộ, vẽ khung bao, ID chim, vạch đếm ảo, bảng đếm IN/OUT và xuất video kết quả.
- **Paho MQTT (`paho-mqtt`)** — gửi dữ liệu đếm chim tùy chọn lên MQTT Broker theo đúng hợp đồng tại `docs/contracts.md`.

---

## 1. Cấu trúc thư mục `ai-edge/`

```text
ai-edge/
├── main.py             # Điểm vào CLI
├── bird_counter.py     # Pipeline phát hiện, tracking và đếm chim qua vạch ảo
├── daily_counter.py    # Quản lý tổng ngày (persist JSON atomic & reset theo Asia/Ho_Chi_Minh)
├── mqtt_publisher.py   # Module gửi bản tin MQTT tùy chọn (QoS 1, giữ pending khi mất kết nối)
├── config.py           # Đọc biến môi trường (.env) và tham số dòng lệnh
├── tests/              # Unit tests cho vision/count
├── notebooks/          # Notebook Colab huấn luyện model thiên địch (SW-10)
├── dataset_sources.md  # Báo cáo khảo sát & đánh giá dataset thiên địch
├── requirements.txt    # Danh sách thư viện Python cần thiết
├── .env.example        # File cấu hình mẫu (không chứa mật khẩu thật)
├── .gitignore          # Bỏ qua state/, output/, samples/ khỏi Git
└── README.md           # Tài liệu hướng dẫn cài đặt & chạy
```

> **Lưu ý Git:** Không commit các thư mục/tệp `.venv/`, `.env`, `*.pt`, `*.mp4`, `state/`, `output/`, `samples/` lên GitHub (đã được cấu hình trong `.gitignore` và `ai-edge/.gitignore`).

---

## 2. Yêu cầu môi trường

- Windows 10 / 11 với **Windows PowerShell**
- Python **3.10+** (khuyến nghị 3.10 – 3.14)
- Kết nối mạng lần đầu để cài thư viện từ PyPI và tải trọng số pretrained `yolov8n.pt` (tự động tải khi chạy lần đầu).

---

## 3. Cài đặt trên Windows PowerShell

Mở PowerShell tại thư mục gốc của repo (`SwiftletCare`) và chạy lần lượt các lệnh sau:

```powershell
# 1. Di chuyển vào thư mục ai-edge
cd ai-edge

# 2. Tạo môi trường ảo Python (.venv)
python -m venv .venv

# 3. Kích hoạt môi trường ảo (Windows PowerShell)
.\.venv\Scripts\Activate.ps1

# 4. Nâng cấp pip và cài thư viện từ requirements.txt
python -m pip install --upgrade pip
pip install -r requirements.txt
```

> Nếu PowerShell báo lỗi chặn chạy script (`ExecutionPolicy`), chạy lệnh sau cho phiên hiện tại rồi kích hoạt lại:
> ```powershell
> Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
> .\.venv\Scripts\Activate.ps1
> ```

---

## 4. Cấu hình biến môi trường (`.env`)

Sao chép file mẫu `.env.example` thành `.env` (file `.env` đã nằm trong `.gitignore`):

```powershell
Copy-Item .env.example .env
```

Các biến môi trường chính:

| Biến | Mặc định | Mô tả |
| :--- | :--- | :--- |
| `VIDEO_SOURCE` | `samples/birds_sample.mp4` | Đường dẫn video đầu vào |
| `OUTPUT_VIDEO_PATH` | `output/birds_counted.mp4` | Đường dẫn lưu video đầu ra đã vẽ chú thích |
| `MODEL_PATH` | `yolov8n.pt` | Tên hoặc đường dẫn file weights YOLOv8 pretrained |
| `CONFIDENCE_THRESHOLD` | `0.25` | Ngưỡng độ tin cậy phát hiện chim `(0, 1]` |
| `TRACKER_CONFIG` | `bytetrack.yaml` | File cấu hình tracker của Ultralytics |
| `LINE_START` / `LINE_END` | *(trống = giữa khung hình)* | Tọa độ vạch đếm ảo dạng `x,y` (pixel) |
| `HOUSE_ID` | `house_01` | Mã nhà yến theo `docs/contracts.md` |
| `ZONE_ID` | `zone_floor1` | Mã tầng/khu vực theo `docs/contracts.md` |
| `DEVICE_ID` | `cam_01` | Mã camera theo `docs/contracts.md` |
| `MQTT_ENABLED` | `false` | Bật (`true`) hoặc tắt (`false`) gửi dữ liệu MQTT |
| `MQTT_BROKER_HOST` | *(trống)* | Địa chỉ MQTT Broker (không hardcode trong code) |
| `MQTT_BROKER_PORT` | `1883` | Cổng MQTT Broker |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | *(trống)* | Thông tin xác thực Broker (nếu có) |
| `MQTT_USE_TLS` | `false` | Bật TLS (`true`) khi dùng cổng bảo mật (ví dụ `8883`) |
| `MQTT_PUBLISH_INTERVAL_SEC` | `30` | Chu kỳ gửi MQTT định kỳ (giây) |
| `TIMEZONE` | `Asia/Ho_Chi_Minh` | Múi giờ reset tổng đếm chim hàng ngày |
| `DAILY_STATE_PATH` | `state/daily_count_state.json` | Đường dẫn lưu file trạng thái đếm ngày cục bộ (bị ignore khỏi Git) |

---

## 5. Cách chạy demo

### 5.1. Chạy cơ bản với video cục bộ (tắt MQTT)

Đặt một video có chim vào `ai-edge/samples/birds_sample.mp4` (hoặc truyền bất kỳ đường dẫn nào qua `--source`):

```powershell
python main.py --source .\samples\birds_sample.mp4 --output .\output\birds_counted.mp4
```

### 5.2. Tùy chỉnh tọa độ vạch ảo và xem trực tiếp cửa sổ video

```powershell
python main.py `
  --source .\samples\birds_sample.mp4 `
  --output .\output\birds_counted.mp4 `
  --line-start 320,0 `
  --line-end 320,480 `
  --conf 0.3 `
  --show
```

- Nhấn `q` hoặc `Esc` để dừng sớm khi bật `--show`.
- Nếu bỏ qua `--line-start` và `--line-end`, chương trình tự động đặt vạch thẳng đứng ở chính giữa khung hình.

### 5.3. Chạy kèm xuất bản MQTT (tùy chọn)

Cập nhật `MQTT_ENABLED=true` và `MQTT_BROKER_HOST` trong file `.env`, hoặc truyền biến môi trường trực tiếp trên PowerShell:

```powershell
$env:MQTT_ENABLED = "true"
$env:MQTT_BROKER_HOST = "broker.example.local"
$env:MQTT_BROKER_PORT = "1883"
$env:HOUSE_ID = "house_01"
$env:ZONE_ID = "zone_floor1"
$env:DEVICE_ID = "cam_01"

python main.py --source .\samples\birds_sample.mp4 --output .\output\birds_counted.mp4 --enable-mqtt
```

> Nếu không thể kết nối MQTT Broker, chương trình sẽ **in cảnh báo rõ ràng (`[MQTT][WARNING] ...`) và tiếp tục xử lý video cục bộ bình thường**, không làm gián đoạn quá trình đếm chim.

---

## 6. Hợp đồng MQTT (`docs/contracts.md` — Mục 2.4)

- **Topic:** `swiftlet/{houseId}/{zoneId}/{deviceId}/vision/count`
- **QoS:** `1`
- **Tần suất gửi:** Mỗi **30 giây** hoặc **ngay lập tức khi số đếm IN/OUT thay đổi**.
- **Định dạng JSON:**
  ```json
  {
    "in": 1,
    "out": 0,
    "totalInToday": 12,
    "totalOutToday": 7,
    "ts": 1734180030
  }
  ```
  Trong đó:
  - `in`, `out`: số lượng chim vừa vào/ra kể từ bản tin trước.
  - `totalInToday`, `totalOutToday`: tổng số chim vào/ra tích lũy.
  - `ts`: Unix Timestamp tính bằng **giây** (số nguyên).

---

## 7. Danh sách tham số CLI (`python main.py --help`)

- `--source <path>`: Đường dẫn video đầu vào.
- `--output <path>`: Đường dẫn lưu video đầu ra (mặc định `output/birds_counted.mp4`).
- `--model <path>`: File weights YOLO pretrained (mặc định `yolov8n.pt`).
- `--conf <float>`: Ngưỡng confidence (mặc định `0.25`).
- `--tracker <yaml>`: Cấu hình tracker Ultralytics (mặc định `bytetrack.yaml`).
- `--line-start x,y`: Điểm đầu của vạch đếm ảo (pixel).
- `--line-end x,y`: Điểm cuối của vạch đếm ảo (pixel).
- `--show`: Hiển thị cửa sổ preview trực tiếp bằng OpenCV.
- `--enable-mqtt`: Bật gửi MQTT từ dòng lệnh.
- `--env-file <path>`: Chỉ định file `.env` tùy chọn.
- `--state-file <path>`: Chỉ định file JSON lưu trạng thái đếm ngày (mặc định `ai-edge/state/daily_count_state.json`).

---

## 8. Chạy Unit Tests (`vision/count`)

```powershell
cd ai-edge
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

---

## 9. Trọng số Model Thiên địch (`[SW-10]` — `predator_best.pt`)

Theo `docs/coding-rules.md` (Mục 1.4), file trọng số `.pt` không được commit lên GitHub mà lưu trữ trên Google Drive chung:

- **Link tải `predator_best.pt` (Google Drive):** https://drive.google.com/file/d/1m5JUY1y-6mpCG10btzsiC15IQcjDaxuI/view?usp=sharing
- **Notebook huấn luyện Colab:** `ai-edge/notebooks/sw10_predator_training.ipynb`
- **Báo cáo nguồn dữ liệu & giấy phép:** `ai-edge/dataset_sources.md`
- **Lớp phát hiện (`docs/contracts.md` Mục 2.4):** `0: rat`, `1: snake`, `2: owl`
- **Kết quả đánh giá thực tế trên tập Test (401 ảnh, `yolov8n.pt`, 50 epochs, `640x640`, NVIDIA L4):**
  - `mAP50`: **`0.8619`** (đạt mục tiêu `>= 0.75`) | `mAP50-95`: `0.6132`
  - `Precision`: `0.8351` | `Recall`: `0.8175`
  - Theo lớp (`AP50`): `rat = 0.9220`, `snake = 0.7219`, `owl = 0.9418`
