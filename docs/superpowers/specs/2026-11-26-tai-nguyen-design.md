# Tài nguyên (cửa hàng chia sẻ) — thiết kế

Ngày 2026-11-26 · GĐ2 (thay cho "Cửa hàng Preset")

## Ý định
Kho đồ anh Hào sưu tầm và chia sẻ lại: preset, font, brush, phần mềm, LUT… mỗi món là 1 file zip hoặc 1 link. Người xem sẽ ghé thường xuyên, nên trang phải đẹp, nhanh, dễ lướt. Anh tự đăng mọi thứ trong quản trị.

- **Mục tiêu:** trang cửa hàng lưới 3 cột → trang sản phẩm riêng; món FREE và món có giá đều làm sẵn.
- **Không làm lúc này:** thanh toán (WooCommerce/VietQR để GĐ Bán hàng), bộ lọc bấm được (để sau, chỉ hiện hàng tag), ảnh trước/sau.
- **Coi là hỏng nếu:** chữ gãy dòng, lệch phong cách site, anh phải sửa code mới đăng được món mới.

## Cách đã chọn
Đã cân nhắc: A) lưới + trang riêng, B) lưới + bảng trượt, C) kết hợp. **Anh chọn A** (giống trang bán hàng, quen mắt, link gửi được, Google thấy từng món).

## Quản trị (mẫu như `inc/album.php`)
- Loại nội dung `xh_res` ("Tài nguyên"). Đăng → hiện web; Nháp → chỉ hiện khi chạy Vite dev, ngoài ra 404.
- 2 danh mục anh tự thêm/sửa/xoá, có tên EN/JP + thứ tự (term meta như `xh_pf_cat`):
  - **Loại** `xh_res_type`: Preset, Font, Brush, Phần mềm, LUT (tạo sẵn).
  - **Dùng cho** `xh_res_app`: Lightroom (LR), Photoshop (PS), Premiere (PR), After Effects (AE), DaVinci (DR), Camera Raw (ACR) (tạo sẵn). Ô "tên ngắn" để hiện tag gọn.
- Ô nhập mỗi món:
  - Tiêu đề + mô tả VI; ô EN/JP cạnh nhau, trống thì dùng tiếng Việt (tiêu đề) / ẩn (mô tả).
  - **Ảnh đại diện** (bắt buộc) + **ảnh phụ** (tuỳ chọn, kéo thả từ Thư viện Media như album).
  - **Giá**: trống hoặc 0 = FREE; có số = hiện "150.000đ".
  - **File**: up zip vào Thư viện Media (tải thẳng) **hoặc** dán link ngoài (Drive…). Có cả hai thì ưu tiên file.
  - **Link mua** (món có giá): trống → mở Zalo lấy từ Thông tin chung.
  - **Nguồn / tác giả** (tuỳ chọn, có thể kèm link).
- Dung lượng + đuôi file tự đọc từ file đã up. Lượt tải: đếm khi bấm Tải về (đi qua `/tai-nguyen/<slug>/tai/` rồi chuyển hướng).

## Ngoài web
- `/tai-nguyen/` (+ `/en/`, `/ja/`): đầu trang tiêu đề + dòng "Mình sưu tầm và chia sẻ lại — bản quyền thuộc tác giả gốc"; hàng tag Loại (chưa bấm lọc); lưới 3 cột (bảng 2, điện thoại 1), ảnh vuông 1:1, dưới ảnh: tên, tag, giá (FREE nổi bật). Rê chuột: ảnh phóng nhẹ + "Xem chi tiết". Mới nhất trên cùng.
- `/tai-nguyen/<slug>/`: nút Trở lại; trái ảnh lớn + ảnh phụ (bấm mở lightbox dùng lại của album); phải tên, tag, giá, nút **Tải về ↓** (kèm "12 MB · .zip") hoặc **Mua**, mô tả, nguồn; dưới cùng 3 món cùng Loại.
- Màu, font, con trỏ AF, header/footer giữ như site. Chữ tĩnh dịch bằng `i18n/*.json`. Thêm vào `/sitemap.xml`.

## Ràng buộc
- Không plugin thêm, không Polylang. PHP 8.4. Build bằng Vite (`npm run build`), kiểm ở http://xuanhao.local.
- File lớn trên host Mắt Bão bị giới hạn cỡ up → khuyên anh dùng link ngoài cho file nặng.
- Chỉ chia sẻ đồ được phép chia sẻ lại (đã lưu ý anh).

## Menu (anh chốt)
- Thêm "Tài nguyên" (chữ phụ "Resources") vào **cuối menu, bên phải Bảng giá**; menu điện thoại thêm mục **08 Tài nguyên / Resources** sau Bảng giá.

## Để người làm tự quyết
Tên file/hàm, CSS chi tiết, hiệu ứng nhỏ, số món mẫu (tạo 3 món Nháp để xem thử).
