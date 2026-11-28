# Trang chủ · khối Website → "kéo thả mảnh ghép" (anh chọn hướng B, 2026-11-29)
- Thay thanh trượt Thiết kế ↔ Trang thật (chỉ ở trang chủ; /thiet-ke-website/ giữ nguyên, frontend.js/css không đổi).
- Khung trình duyệt + trang Portfolio thu nhỏ dựng bằng HTML thật (logo, menu, nút Đặt lịch, nhãn PORTFOLIO, tiêu đề, đoạn chữ, ảnh, dải thông số).
- Ban đầu các mảnh nằm lộn xộn, nghiêng quanh khung, trong khung là lưới + ô chờ nét đứt.
- 3 con trỏ có nhãn (Hào · Thiết kế cam, Hào · Code nâu, Khách kem) lần lượt nhặt mảnh, kéo vào đúng chỗ; thả xuống thì "hít" vào lưới + vạch canh lề cam loé.
- Xong: lưới tắt, khung AF khoá vào mặt người mẫu, nhãn "AF LOCKED · PIXEL-PERFECT", con trỏ Khách để lại bong bóng "Đẹp quá, chốt nha!".
- Tự chạy khi cuộn tới (~6 giây), ra khỏi hẳn thì trả về đầu → lần sau chạy lại. Không rê/bấm. Giảm chuyển động: hiện trang hoàn chỉnh.
- Điện thoại: mảnh bay gần hơn, ẩn menu chữ + đoạn chữ, không blur.
- Giữ dải kỹ năng + nút "Xem dịch vụ thiết kế website"; bỏ dòng "Kéo thanh để so…".
- File: templates/home.php, src/sections/webbuild.js, src/styles/sections/webbuild.css, src/main.js, i18n.
