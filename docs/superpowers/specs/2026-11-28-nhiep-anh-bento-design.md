# Trang chủ · Khối Nhiếp ảnh → lưới bento 6 thể loại (gộp Album nổi bật)

## Vì sao
Khối hiện tại (1 màn hình ảnh + cột chữ, cuộn đổi từng thể loại) ảnh nhỏ, khung chồng khung, số lặp 3 lần. Anh muốn "ấn tượng và wow", nội dung mở sẵn. Album nổi bật ngay dưới là lưới 12 ảnh → hai lưới liền nhau sẽ lặp → anh chọn GỘP làm một.

## Cách làm (anh đã chọn: hướng C + gộp)
- Giữ đầu khối: icon + "NHIẾP ẢNH" + "Những điều đẹp nhất thường rất bình thường." + dòng phụ "Mỗi khung hình, một câu chuyện." (anh muốn giữ câu của Album).
- Bỏ: màn hình ghim + cột chữ (`.photo__pin` cũ) VÀ khối `.album` (12 ảnh).
- Lưới bento 6 ô, so le (máy tính):
  ```
  ┌──────────────┬───────┬───────┐
  │   PORTRAIT   │ KIDS  │       │
  │   (ô lớn)    ├───────┤WEDDING│
  │              │ FOOD  │ (dọc) │
  ├───────┬──────┴───────┴───────┤
  │PRODUCT│      EVENT (ngang)   │
  └───────┴──────────────────────┘
  ```
- Mỗi ô = khung ngắm: ảnh tràn ô (bo 14px theo luật ảnh), HUD Geist Mono (trên: RAW · AF-S; dưới: ISO · tốc · khẩu · tiêu cự), góc AF VUÔNG đủ 4 góc, tên thể loại EN lớn + tên Việt + 1 câu (chữ cũ giữ nguyên), canh giữa ở đáy ô trên lớp tối mờ.
- Ô có ≥2 ảnh: tự chuyển ảnh ~4s/lần, kiểu chớp màn trập (các ô lệch nhịp nhau, không đổi cùng lúc).
- Bấm ảnh → mở khung xem ảnh lớn dùng chung (`pfbox`, như album cũ: vuốt, zoom).
- Dưới lưới: 2 nút canh giữa "Xem dịch vụ chụp ảnh" (cam) + "Xem toàn bộ album".

## Motion "wow" (chạy lại mỗi lần cuộn tới, không ghim, không tua theo cuộn)
1. 6 ô tối như màn hình tắt.
2. Bật nguồn dây chuyền (lệch ~0.12s): ảnh nhoè → nét, góc AF thu vào điểm lấy nét, chớp trắng màn trập nhẹ, HUD gõ số ra.
3. Máy tính: rê chuột → ô nghiêng 3D nhẹ (thêm vui, nội dung đã hiện sẵn).
4. Điện thoại (≤720px): 2 cột (Portrait + Event tràn 2 cột), không nghiêng 3D, không blur nặng.
- Con trỏ: ô ảnh tối → gắn `data-dark` để con trỏ khung ngắm đổi kem.

## Không làm
- Không ghim/snap, không parallax, không bắt rê/bấm mới thấy chữ, không font ngoài Manrope/Geist Mono, không viền tròn vàng.

## Ảnh
Hiện có: Kids 8 ảnh, Food 2, Product 2; Portrait, Wedding, Event chỉ 1 ảnh → ô đó đứng yên 1 ảnh, trừ khi anh muốn em lấy thêm từ album Portfolio (sẽ làm trang có ảnh cho anh chọn).

## File đụng tới
`templates/home.php` (khối 03 + xoá `.album`), `src/sections/photo.js` (viết lại), `src/styles/sections/photo.css`, i18n EN/JA nếu có chữ mới, README mục CẬP NHẬT. Kiểm 6 cỡ màn 1746/1440/1180/920/520/390.
