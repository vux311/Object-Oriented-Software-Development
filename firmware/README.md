# Firmware — SwiftletCare (`SW-1`)

Code cho nút điều khiển **Arduino UNO R4 WiFi**.

## 1. Cài đặt trên Arduino IDE
1. Mở **Boards Manager** → cài gói **`Arduino UNO R4 Boards`** (của Arduino).
2. Cắm bo qua cáp USB → vào **`Tools → Firmware Updater`** để cập nhật firmware Wi-Fi mới nhất cho bo (nếu chưa từng cập nhật).
3. Mở **Library Manager** → cài 2 thư viện:
   - **`PubSubClient`** (by Nick O'Leary)
   - **`ArduinoJson`** (by Benoit Blanchon)

## 2. Cấu hình & Nạp code
1. Copy file `firmware/swiftlet_node/secrets.h.example` thành `firmware/swiftlet_node/secrets.h`.
2. Điền tên Wi-Fi, mật khẩu và `MQTT_HOST` (dùng IP máy chạy Docker hoặc test nhanh với `"broker.emqx.io"`).
3. Mở file `firmware/swiftlet_node/swiftlet_node.ino` bằng Arduino IDE → chọn Board **Arduino UNO R4 WiFi** và đúng cổng COM → bấm **Upload (`Ctrl + U`)**.
4. Mở **Serial Monitor** ở tốc độ **`115200 baud`** để xem log gửi bản tin mỗi 2 giây.

## 3. Cách test nhận lệnh bật/tắt LED trên bo
- Gửi bản tin tới topic `swiftlet/house_01/zone_floor1/node_r4_01/control` (qua MQTTX hoặc EMQX Dashboard):
  ```json
  {"device": "mist", "state": "ON", "mode": "MANUAL"}
  ```
- Đèn `LED_BUILTIN` trên bo UNO R4 WiFi sẽ sáng lên (và tắt khi gửi `"OFF"`).
