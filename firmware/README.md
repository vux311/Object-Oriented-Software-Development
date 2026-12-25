# Firmware — SwiftletCare (`SW-1` & `SW-9`)

Code cho nút điều khiển **Arduino UNO R4 WiFi** (đọc 5 cảm biến thật, điều khiển 4 Relay qua MQTT 2 chiều, lưu ngưỡng EEPROM chạy Offline, LWT Online/Offline, Đèn 3 màu + Ma trận LED 12x8).

## 1. Cài đặt trên Arduino IDE
1. Mở **Boards Manager** → cài gói **`Arduino UNO R4 Boards`**.
2. Cắm bo qua cáp USB → vào **`Tools → Firmware Updater`** để cập nhật firmware Wi-Fi mới nhất (nếu chưa cập nhật).
3. Mở **Library Manager** → cài 4 thư viện:
   - **`PubSubClient`** (by Nick O'Leary)
   - **`ArduinoJson`** (by Benoit Blanchon)
   - **`Adafruit SHT31 Library`** (by Adafruit, kèm `Adafruit BusIO`)
   - **`BH1750`** (by Christopher Laws)

## 2. Cấu hình & Nạp code
1. Copy file `firmware/swiftlet_node/secrets.h.example` thành `firmware/swiftlet_node/secrets.h`.
2. Điền tên Wi-Fi (2.4GHz), mật khẩu và `MQTT_HOST` (IP máy chạy Docker EMQX).
3. Mở `firmware/swiftlet_node/swiftlet_node.ino` → chọn Board **Arduino UNO R4 WiFi** và đúng cổng COM → bấm **Upload (`Ctrl + U`)**.
4. Mở **Serial Monitor (`115200 baud`)**.

## 3. Kiểm thử (`SW-9` Acceptance Criteria)
- **Điều khiển 4 Relay (`.../control`):**
  ```json
  {"device": "fan", "state": "ON", "mode": "MANUAL"}
  ```
  *(Hỗ trợ `mist`, `fan`, `heater`, `audio` với `ON`/`OFF` và `AUTO`/`MANUAL`).*
- **Cập nhật ngưỡng (`.../config`):**
  ```json
  {"tempMax": 31.0, "humMin": 75.0, "lightMax": 5.0, "co2Max": 1000, "soundMin": 40}
  ```
- **Kiểm tra `.../state`:** Tự động cập nhật với `retain = true` mỗi khi khởi động hoặc thay đổi trạng thái Relay.
- **Kiểm tra LWT `.../status`:** Khi rút nguồn mạch, EMQX tự phát `{"online":false}` sau thời gian keepalive (~15s).
