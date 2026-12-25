# SwiftletCare `[SW-10]` — Báo cáo Tìm kiếm & Đánh giá Dataset Thiên địch (`rat`, `snake`, `owl`)

> **Trạng thái:** Chỉ khảo sát & đánh giá nguồn dữ liệu. **Chưa tải, chưa gộp và chưa huấn luyện** — chờ xác nhận từ chủ nhiệm task trước khi tạo notebook Colab training.
>
> **Lưu ý về tính chính xác số liệu:** Các số liệu dưới đây được tổng hợp từ thông tin công khai truy cập được trên Roboflow Universe và Kaggle. Với các chỉ số không hiển thị trực tiếp qua trang tóm tắt (như số lượng bounding box chi tiết từng lớp, tỷ lệ trùng lặp ảnh, hoặc giấy phép chưa hiển thị), báo cáo ghi rõ **"Cần kiểm tra trực tiếp trên Roboflow Health Check / trang nguồn"** và tuyệt đối không ước đoán.

---

## 1. Mục tiêu & Tiêu chí đánh giá

- **Đúng 3 lớp đầu ra theo `docs/contracts.md` (Mục 2.4):**
  - `0`: `rat` (chuột)
  - `1`: `snake` (rắn)
  - `2`: `owl` (cú mèo)
- **Loại bài toán:** Bắt buộc là **Object Detection** (bounding box), loại bỏ dataset Classification.
- **Định dạng đích:** Hỗ trợ export **YOLOv8** (`images/`, `labels/*.txt`, `data.yaml`) hoặc có thể chuyển đổi chuẩn sang YOLOv8.
- **Đặc thù nhà yến:** Ưu tiên ảnh camera giám sát (CCTV), góc nhìn xa/trên cao, môi trường thiếu sáng / hồng ngoại (IR / monochrome).

---

## 2. Danh sách Dataset khảo sát

### 2.1. Nhóm dataset đa lớp gắn với bối cảnh nhà yến / đa loài

| Tên dataset | URL nguồn | License | Tổng ảnh & số ảnh từng lớp | Class names & định dạng | Chất lượng annotation | Các vấn đề cần lưu ý |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Swiftlet-and-Predators-Detection** (Roboflow Universe) | https://universe.roboflow.com/new-workspace-29w3s/swiftlet-and-predators-detection | *Chưa xác minh được từ kết quả tìm kiếm — cần mở trực tiếp trang nguồn để kiểm tra License* | ~4,290 ảnh tổng cộng; *số ảnh & số bbox chi tiết từng lớp (`rat`, `snake`, `owl`, `swiftlet`) cần kiểm tra trên tab Health Check* | 4 lớp: `snake`, `owl`, `rat`, `swiftlet`. Object Detection, hỗ trợ export **YOLOv8** | Có bounding box đúng domain nhà yến; cần soi mẫu trực tiếp để kiểm tra độ khít box và tỷ lệ ảnh augment sẵn | **Rất sát bài toán SwiftletCare**, nhưng bắt buộc lọc bỏ lớp `swiftlet` (hoặc giữ ảnh chứa `swiftlet` làm negative/background samples để giảm báo nhầm yến thành cú) và kiểm tra License + ảnh trùng lặp trước khi dùng |
| **WALET GUARD V1** (Roboflow Universe) | https://universe.roboflow.com/waletguard-qtflx/walet-guard-v1 | **CC BY 4.0** | ~3,000 ảnh tổng cộng; *số ảnh riêng lớp `burung_hantu` cần kiểm tra trên tab Health Check* | 4 lớp: `burung_hantu` (owl), `kelalawar` (bat), `tokek` (gecko), `walet` (swiftlet). Object Detection, hỗ trợ export **YOLOv8** | Có bounding box đúng bối cảnh nhà yến (walet) | Không có `rat` và `snake`; chỉ hữu ích để **lọc lấy riêng lớp `burung_hantu` → map thành `owl`** (và lấy thêm ảnh `walet` làm hard-negative không gắn nhãn thiên địch) |
| **Animals Detection Images Dataset** (`antoreepjana`, Kaggle) | https://www.kaggle.com/datasets/antoreepjana/animals-detection-images-dataset | **CC0: Public Domain** | *Tổng ảnh và số ảnh từng lớp `Owl`, `Snake`, `Mouse` cần kiểm tra trực tiếp trên Kaggle* | Nguồn từ Open Images V6+, nhiều lớp động vật trong đó có `Owl`, `Snake`, `Mouse`. Bounding box (không phải định dạng YOLO sẵn, cần script chuyển đổi) | Box theo chuẩn Open Images tương đối sạch nhưng đa số là **ảnh chụp ban ngày, cận cảnh / ảnh tự nhiên**, ít ảnh CCTV/thiếu sáng | Không có nhãn riêng `Rat` (chỉ có `Mouse`), dung lượng toàn bộ dataset rất lớn do chứa nhiều loài không liên quan; cần lọc lớp và chuyển đổi tọa độ sang YOLOv8 |

---

### 2.2. Nhóm dataset chuyên biệt cho lớp `rat`

| Tên dataset | URL nguồn | License | Tổng ảnh & số ảnh từng lớp | Class names & định dạng | Chất lượng annotation | Các vấn đề cần lưu ý |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **rat detection** (`vit-uht5q`, Roboflow Universe) | https://universe.roboflow.com/vit-uht5q/rat-detection-lhvm7 | **CC BY 4.0** | ~1,078 ảnh (~1.1k ảnh); *số annotation chi tiết cần kiểm tra trên Health Check* | `rat` / `rats` (cần kiểm tra tên chính xác và chuẩn hóa về `rat`). Object Detection, hỗ trợ export **YOLOv8** | Có bounding box, đã có model YOLOv8 kiểm chứng trên Roboflow | Cần kiểm tra tỷ lệ ảnh augment sẵn trong phiên bản public và bổ sung augmentation tối/grayscale cho camera nhà yến |
| **Rodent Detection and Repulsion** (Roboflow Universe) | https://universe.roboflow.com/rodent-detection-6ctxr/rodent-detection-and-repulsion | **CC BY 4.0** *(ghi nhận trên bản cùng tên của `john-snow-rptfg`; cần đối chiếu lại trực tiếp URL workspace này)* | ~1,000 ảnh; *số annotation chi tiết cần kiểm tra trực tiếp* | `Rats-and-Mice` hoặc `Rats` (cần map về `rat`). Object Detection, hỗ trợ export **YOLOv8** | Hướng tới kịch bản camera giám sát / Raspberry Pi phát hiện chuột | Có thể gộp cả chuột nhắt và chuột cống trong cùng 1 nhãn; cần kiểm tra góc quay và độ phân giải thực tế |
| **Rat-detection** (`rat-fyp`, Roboflow Universe) | https://universe.roboflow.com/rat-fyp/rat-detection-6jdis | *Chưa xác minh được từ kết quả tìm kiếm — cần kiểm tra trực tiếp* | *Chưa xác minh được số lượng ảnh — cần kiểm tra trực tiếp* | Object Detection cho chuột trong bối cảnh giám sát; hỗ trợ export **YOLOv8** | Chưa kiểm định được mẫu ảnh & mật độ box từ trang tóm tắt | Chỉ dùng làm nguồn dự phòng sau khi kiểm tra License và loại ảnh trùng với `vit-uht5q/rat-detection-lhvm7` |
| **Rat Dataset YOLOv5** (Kaggle) | https://www.kaggle.com/datasets/rat-dataset-yolov5 *(cần xác nhận slug chính xác khi đăng nhập Kaggle)* | **CC0 1.0** | *Số lượng ảnh & bbox cần kiểm tra trực tiếp trên trang Kaggle* | Định dạng YOLO `.txt` (tương thích cấu trúc YOLOv8) | Chưa kiểm định được trực tiếp phân bố split train/val | Ưu điểm là License CC0 rất thoáng, cần kiểm tra xem có bị trùng lặp ảnh với các bộ Roboflow ở trên không |

---

### 2.3. Nhóm dataset chuyên biệt cho lớp `snake`

| Tên dataset | URL nguồn | License | Tổng ảnh & số ảnh từng lớp | Class names & định dạng | Chất lượng annotation | Các vấn đề cần lưu ý |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Snake Detection** (`amir-pdcee`, Roboflow Universe) | https://universe.roboflow.com/amir-pdcee/snake-detection-gat5j | **CC BY 4.0** | ~500 ảnh cho 1 lớp duy nhất (`Snake`); *số bbox cần kiểm tra trên Health Check* | 1 lớp: `Snake` (cần chuẩn hóa chữ thường thành `snake`). Object Detection, hỗ trợ export **YOLOv8** | Cấu trúc 1 lớp sạch, không bị lẫn nhãn đa ngôn ngữ | Số lượng ảnh (~500) ở mức vừa phải; phù hợp để kết hợp cùng nguồn nhà yến hoặc Open Images để tăng đa dạng góc nhìn xa/thiếu sáng |
| **Snake Detection** (`project-rh1jo`, Roboflow Universe) | https://universe.roboflow.com/project-rh1jo/snake-detection | **CC BY 4.0** | ~10,000 ảnh; *số ảnh từng nhãn con cần kiểm tra trên Health Check* | 3 nhãn bị trùng nghĩa: `Snake`, `snakes`, và `ง` (tiếng Thái). Object Detection, hỗ trợ export **YOLOv8** | **Cảnh báo chất lượng nhãn:** có nhãn trùng nghĩa/đa ngôn ngữ (`Snake` / `snakes` / `ง`) — dấu hiệu của dataset gộp nhiều nguồn chưa làm sạch | Nếu dùng, **bắt buộc** gộp 3 nhãn về duy nhất `snake`, lọc ảnh trùng (perceptual hash / Roboflow deduplication) và kiểm tra ảnh augment nhân bản làm phình số lượng ~10k |
| **Snake Dataset (for Object Detection Annotation)** (`phixxiv`, Roboflow Universe) | https://universe.roboflow.com/phixxiv/snake-dataset-for-object-detection-annotation | *Chưa xác minh được từ kết quả tìm kiếm — cần kiểm tra trực tiếp* | Hàng nghìn ảnh (*con số chính xác cần kiểm tra trực tiếp*) | Đa lớp theo loài rắn hoặc nhãn rắn tổng quát. Object Detection, hỗ trợ export **YOLOv8** | Cần kiểm tra kỹ vì một số dataset đa loài rắn có thể bị mất cân bằng nặng | Nếu sử dụng cần gộp toàn bộ các lớp rắn về 1 nhãn `snake` duy nhất và xác minh License |
| **Snakes-only-dataset-object-detection-yolo** (Kaggle, Khush Agarwal) | Tìm trên https://www.kaggle.com/datasets với từ khóa `snakes-only-dataset-object-detection-yolo` | **CC BY-ND 4.0 (NoDerivatives)** | *Không ưu tiên sử dụng do ràng buộc License* | YOLO bounding box | Không khuyến nghị đưa vào bộ gộp | **KHÔNG NÊN DÙNG:** Giấy phép `CC BY-ND 4.0` cấm phân phối sản phẩm phái sinh/chỉnh sửa từ dataset, gây rủi ro pháp lý khi gộp vào project chung |

---

### 2.4. Nhóm dataset chuyên biệt cho lớp `owl`

| Tên dataset | URL nguồn | License | Tổng ảnh & số ảnh từng lớp | Class names & định dạng | Chất lượng annotation | Các vấn đề cần lưu ý |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Owl Computer Vision Model** (`test-nuhba`, Roboflow Universe) | https://universe.roboflow.com/test-nuhba/owl-0vswv | **CC BY 4.0** | ~809 ảnh (đã chia Train/Valid); *số bbox cần kiểm tra trên Health Check* | 1 lớp: `owl`. Object Detection, hỗ trợ export **YOLOv8** | 1 lớp chuẩn xác tên `owl`, phù hợp export YOLOv8 ngay | Đa phần ảnh cú ngoài tự nhiên/ban ngày; cần kiểm tra tỷ lệ ảnh ban đêm/góc xa và bổ sung thêm ảnh `burung_hantu` từ `WALET GUARD V1` |
| **owl Dataset** (`team-mrys5`, Roboflow Universe) | https://universe.roboflow.com/team-mrys5/owl-8sxev | **CC BY 4.0** | ~547 ảnh; *số bbox cần kiểm tra trên Health Check* | 1 lớp: `owl`. Object Detection, hỗ trợ export **YOLOv8** | 1 lớp chuẩn tên `owl` | **Cảnh báo trùng lặp:** Số ảnh (~547) gần như trùng khớp với `owl-kb7jn/owl-ljwf6` (~546 ảnh) — **nguy cơ rất cao hai dataset là bản fork/trùng ảnh của nhau**. Tuyệt đối không gộp cả hai cùng lúc |
| **owl Dataset** (`owl-kb7jn`, Roboflow Universe) | https://universe.roboflow.com/owl-kb7jn/owl-ljwf6 | **CC BY 4.0** | ~546 ảnh; *số bbox cần kiểm tra trên Health Check* | 1 lớp: `owl`. Object Detection, hỗ trợ export **YOLOv8** | 1 lớp chuẩn tên `owl` | Trùng nghi vấn với `team-mrys5/owl-8sxev` (546 vs 547 ảnh); chỉ chọn tối đa 1 trong 2 nếu dùng |

---

## 3. Tổng hợp các vấn đề phát hiện (Data Hygiene & Domain Gap)

1. **Nguy cơ ảnh trùng lặp giữa các project Roboflow:**
   - `team-mrys5/owl-8sxev` (~547 ảnh) và `owl-kb7jn/owl-ljwf6` (~546 ảnh) có kích thước gần như giống hệt nhau → khả năng cao là fork/copy của cùng một nguồn. Nếu gộp chung sẽ gây **data leakage** giữa tập `train` và `val/test`.
   - Các dataset Roboflow có thể đã chạy sẵn augmentation (3x–5x) trước khi publish. Khi tải về để gộp, cần chọn **raw / unaugmented version** (nếu có) hoặc kiểm tra tên file `*.rf.<hash>.jpg` để tránh rò rỉ ảnh biến thể giữa `train` và `val`.
2. **Nhãn không đồng nhất / không phù hợp:**
   - `project-rh1jo/snake-detection` chứa 3 nhãn lẫn lộn `Snake`, `snakes`, `ง` (tiếng Thái) → bắt buộc remap về `snake`.
   - `WALET GUARD V1` dùng tiếng Indonesia (`burung_hantu`, `walet`, `tokek`, `kelalawar`) → chỉ lấy `burung_hantu` → `owl`, loại bỏ `tokek`, `kelalawar`.
   - `Swiftlet-and-Predators-Detection` có thêm lớp `swiftlet` → bỏ nhãn `swiftlet` (nhưng nên giữ một phần ảnh chỉ có chim yến làm **background / hard-negative images** để model không nhận nhầm chim yến thành `owl`!).
3. **Ràng buộc License:**
   - Loại bỏ `Snakes-only-dataset-object-detection-yolo` (Kaggle) vì giấy phép **CC BY-ND 4.0** (NoDerivatives).
   - Ưu tiên các nguồn **CC BY 4.0** hoặc **CC0 1.0** để tự do gộp, chuẩn hóa nhãn và huấn luyện.
4. **Khoảng cách miền dữ liệu (Domain Gap — CCTV nhà yến):**
   - Phần lớn ảnh công khai của `snake` và `owl` là ảnh chụp ban ngày, đủ sáng, cận cảnh. Trong khi đó camera nhà yến thường **thiếu sáng, bật hồng ngoại (ảnh xám/IR), góc quay rộng và xa**.
   - Giải pháp đề xuất khi huấn luyện trên Colab: bật augmentation mô phỏng nhà yến (grayscale/IR conversion, giảm độ sáng `hsv_v`, motion blur nhẹ, scale nhỏ để mô phỏng đối tượng ở xa) và bổ sung ảnh nền trống (background images) trích từ chính video nhà yến thực tế của nhóm.

---

## 4. Đề xuất phương án gộp Dataset cho SW-10 (3 lớp: `rat`, `snake`, `owl`)

### Phương án khuyến nghị (Ưu tiên 1 — Cân bằng độ sát domain & License rõ ràng)

Tạo 1 project gộp mới (trên Roboflow hoặc script gộp cục bộ trên Colab) với đúng 3 lớp chuẩn theo `docs/contracts.md`:
```yaml
names:
  0: rat
  1: snake
  2: owl
```

1. **Nguồn lõi đa lớp (kiểm tra License trước khi chốt):**
   - `new-workspace-29w3s/swiftlet-and-predators-detection` (Roboflow Universe, ~4.29k ảnh): nếu xác minh được License mở (`CC BY 4.0` / `MIT` / `CC0`) và Health Check cân bằng, dùng làm xương sống cho cả 3 lớp `rat`, `snake`, `owl` (bỏ nhãn `swiftlet`, giữ một phần ảnh yến làm background).
2. **Nguồn bổ sung từng lớp (tất cả đều `CC BY 4.0` hoặc `CC0`, dùng làm nguồn chính nếu nguồn lõi ở trên không rõ License):**
   - **Lớp `rat`:**
     - `vit-uht5q/rat-detection-lhvm7` (`CC BY 4.0`, ~1,078 ảnh)
     - Bổ sung góc CCTV từ `rodent-detection-6ctxr/rodent-detection-and-repulsion` (sau khi xác minh License & khử trùng lặp).
   - **Lớp `snake`:**
     - `amir-pdcee/snake-detection-gat5j` (`CC BY 4.0`, ~500 ảnh — nhãn sạch)
     - Bổ sung từ `project-rh1jo/snake-detection` (`CC BY 4.0`, lọc mẫu sạch + remap `Snake`/`snakes`/`ง` → `snake` + khử trùng lặp, giới hạn số lượng để cân bằng với `rat` và `owl`, tránh mất cân bằng lớp).
   - **Lớp `owl`:**
     - `test-nuhba/owl-0vswv` (`CC BY 4.0`, ~809 ảnh)
     - Kết hợp ảnh lớp `burung_hantu` (remap → `owl`) từ `waletguard-qtflx/walet-guard-v1` (`CC BY 4.0`, bối cảnh nhà yến thực tế).
3. **Checklist kiểm định bắt buộc trước khi train (chờ xác nhận):**
   - Mở từng link trên trình duyệt để chốt chính xác **License**, **số ảnh/bbox từng lớp** trên Roboflow Health Check.
   - Chạy deduplication (hash ảnh) trước khi chia lại `train / val / test` (khuyến nghị `70% / 20% / 10%`) để đảm bảo không rò rỉ dữ liệu.
   - Cân bằng số lượng ảnh/annotation giữa 3 lớp (mục tiêu ban đầu khoảng **800 – 1,500 ảnh gốc/lớp** + **5%–10% ảnh nền nhà yến không có thiên địch**).

---

## 5. Bước tiếp theo (Chờ xác nhận của bạn)

Vui lòng xác nhận:
1. Bạn muốn chốt theo **Phương án khuyến nghị** (kiểm tra License của `swiftlet-and-predators-detection` hay đi thẳng theo bộ 3 nguồn `CC BY 4.0` độc lập: `vit-uht5q/rat-detection-lhvm7` + `amir-pdcee/snake-detection-gat5j` + `test-nuhba/owl-0vswv` & `walet-guard-v1`)?
2. Sau khi bạn chốt nguồn dữ liệu, bước tiếp theo sẽ tạo notebook Colab training YOLOv8 (`yolov8n.pt` / `yolov8s.pt`) kèm script gộp, remap nhãn về đúng `0: rat, 1: snake, 2: owl`, và xuất file weights (lưu trên Google Drive, không commit `.pt` lên GitHub).
