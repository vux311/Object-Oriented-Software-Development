# Tài liệu SRS (LaTeX) — SwiftletCare (`SCRUM-14`)

Thư mục này chứa mã nguồn LaTeX cho báo cáo **Đặc tả Yêu cầu Phần mềm (SRS)** theo chuẩn IEEE 830.

## Cấu trúc thư mục
```text
docs/srs/
├── main.tex                       # File gốc (trang bìa, mục lục, cấu hình)
├── chapters/
│   ├── 01_gioi_thieu.tex                  # Chương 1: Giới thiệu
│   ├── 02_mo_ta_tong_quan.tex             # Chương 2: Mô tả tổng quan & Kiến trúc
│   ├── 03_yeu_cau_cu_the.tex              # Chương 3: Yêu cầu cụ thể (SRS)
│   ├── 04_thiet_ke_he_thong.tex           # Chương 4: Thiết kế hệ thống (SDD)
│   ├── 05_kiem_thu.tex                    # Chương 5: Kiểm thử phần mềm
│   └── 06_trien_khai_va_huong_dan.tex     # Chương 6: Đóng gói & Hướng dẫn sử dụng
├── images/                        # Thư mục lưu hình ảnh (ảnh chụp UI, kết quả test)
└── README.md
```

## Cách biên dịch ra PDF

### Cách 1: Dùng Overleaf (Khuyên dùng, không cần cài đặt)
1. Nén toàn bộ thư mục `docs/srs/` thành file `.zip` (hoặc đồng bộ qua GitHub trên Overleaf).
2. Upload lên [Overleaf](https://www.overleaf.com/), chọn **Menu -> Compiler: `pdfLaTeX`** (hoặc `XeLaTeX`) -> **Main document: `main.tex`**.
3. Bấm **Recompile** để xuất file PDF.

### Cách 2: Biên dịch trên máy (MiKTeX / TeX Live)
```powershell
cd docs\srs
pdflatex main.tex
pdflatex main.tex
```
*(Chạy 2 lần để LaTeX cập nhật đầy đủ Mục lục, Danh mục hình và Danh mục bảng. Không commit các file tạm `*.aux`, `*.log`, `*.toc`, `*.out` lên GitHub.)*
