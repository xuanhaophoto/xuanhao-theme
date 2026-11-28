# Trang /dat-lich/ — đặt lịch 3 bước (hướng B, anh chọn 1.12)

## Mục tiêu
Mọi nút "Đặt lịch"/CTA dẫn thẳng tới /dat-lich/ (không về trang chủ cuộn #contact). Giữ nguyên phần gửi: `/send.php` → `xh_lead` trong wp-admin.

## Bố cục
- Hero ngắn: 1 dòng tiêu đề (2 dòng, `<br>` sau dấu phẩy) + nút Zalo / gọi nằm sẵn.
- Thanh tiến độ 3 chấm (pill).
- Bước 1 — Dịch vụ: 3 thẻ lớn (Chụp ảnh / Quay phim / Website), chọn là sang bước 2.
- Bước 2 — Gói + ngày: danh sách gói của dịch vụ đã chọn (lấy từ `xh_plan`, kèm giá "từ"), có lựa chọn "Chưa chắc, cần tư vấn"; ô ngày dự kiến (không bắt buộc).
- Bước 3 — Liên hệ: họ tên*, số điện thoại*, kênh (Zalo/Gọi/Email), email, lời nhắn.
- Thẻ tóm tắt: máy tính = cột phải dính; điện thoại = thanh gọn phía trên. Hiện dịch vụ, gói, giá, ngày. Luôn có nút Zalo + số điện thoại.
- Màn "Đã nhận": tóm tắt yêu cầu + nút Zalo (canh giữa) + "Đặt thêm".

## Luồng vào
- `?dv=photo|video|web` → nhảy bước 2. `&goi=<n>` hoặc nút "Đặt lịch" ở thẻ gói → nhảy thẳng bước 3 (đã chọn gói).
- Giữ tương thích link cũ `/?dv=…#contact` → chuyển sang /dat-lich/?dv=…
- Có thể quay lại bước trước, dữ liệu giữ nguyên. Không cần rê/bấm để thấy nội dung.

## Trang chủ
Mục #contact rút thành khối ngắn: câu mời + nút canh giữa sang /dat-lich/ + Zalo/điện thoại.

## Kỹ thuật
- `templates/dat-lich.php`, `src/dat-lich.js` (tái dùng logic validate/gửi của `contact.js`), CSS trong `src/styles/`.
- Nối `XH_PAGES`, `vite.config.js`, `inc/sitemap.php`, menu (2 chỗ), i18n EN/JA, mọi nút Đặt lịch.
- Luật: chỉ Manrope (+Geist Mono số liệu), nút canh giữa, `nowrap` trong nút, không dải nền đáy điện thoại, theme-color = màu nền.
- Kiểm: 1746/1440/1180/920/520/390, /en/ /ja/ không sót chữ Việt, gửi thử 1 lead trên dev.

## Chưa làm
Cọc VietQR, chọn giờ/lịch trống (phase sau).
