# Làm lại phần Front-end trang chủ: "Từ thiết kế đến code"

## Ý định và lý do
Anh Hào thấy phần Front-end hiện tại chưa đủ wow, và hiệu ứng ống kính soi code xấu (khung nhỏ, vòng tròn code rối, chữ đè chữ). Phần này phải cho khách thấy anh làm front-end chuẩn tới từng pixel (PSD → HTML, pixel-perfect), khớp câu "lệch 1px thì soát lại" ở About.

## Mục tiêu
- Một "sân khấu" rộng, gây ấn tượng ngay khi cuộn tới.
- Khách tự kéo được (tương tác), chạy mượt trên điện thoại.
- Đúng gu: máy ảnh (tay cầm là ô lấy nét), nền kem, điểm nhấn vàng #e8a948, Manrope.

## Không làm / tránh
- Không gắn hiệu ứng vào cuộn (ghim, tua) vì giật trên iPhone. Chỉ chạy một lần khi cuộn tới, và khi khách kéo.
- Không đụng các phần khác của trang chủ.
- Không thêm thư viện hay plugin.

## Các hướng đã cân nhắc
- A: ba thiết bị xếp chồng (responsive). Đẹp nhưng không kể được chuyện pixel-perfect.
- **B (anh chọn): thanh trượt Thiết kế ↔ Trang thật.**
- C: kính lúp pixel. Gần hiệu ứng cũ mà anh chê, và kém mượt trên điện thoại.

## Thiết kế
**Bố cục:** bỏ 2 cột. Đầu phần: icon, nhãn FRONT-END, tiêu đề "Hơn 9 năm biến ý tưởng thành trải nghiệm.", câu "Chính trang bạn đang xem là một sản phẩm." Giữ nguyên chữ hiện có. Dưới là khung trình duyệt rộng (tỉ lệ 16:10, bề rộng tối đa 1280px, căn theo `padding-inline: max(var(--pad-x), calc((100% - 1280px)/2))`). Dưới nữa là hàng chip công nghệ và dòng gợi ý.

**Khung trình duyệt:** dùng lại thanh địa chỉ `xuanhaophoto.com/portfolio` và ảnh trang thật `fe-live-1440.webp`.
- Lớp dưới: trang thật (bên phải thanh).
- Lớp trên: cùng ảnh nhưng thành "bản thiết kế": xám phẳng (CSS filter), lưới 8px mờ, đường guide, vài khung đo kiểu Figma với nhãn như `24px`, `padding 48`, `font 64/1.1`. Cắt bằng `clip-path` theo vị trí thanh.
- Hai nhãn góc: "THIẾT KẾ · PSD" (trái) và "TRANG THẬT · HTML" (phải).

**Thanh trượt:** đường dọc màu vàng, tay cầm là ô lấy nét 4 góc.
- Kéo bằng chuột và ngón tay (pointer events, `touch-action: pan-y` để vẫn cuộn dọc được).
- Có `role="slider"` và phím mũi tên.
- Khi cuộn tới lần đầu, thanh tự chạy một vòng (trái → phải → giữa) rồi đứng yên ở giữa. Nếu khách bật giảm chuyển động thì không chạy.

**Điện thoại:** cùng cơ chế, khung rộng hết màn, bớt nhãn đo để khỏi chồng chữ.

**Xoá:** vòng ống kính, ảnh âm bản `fe-xray`, các `fx__box` trong `home.php`, và code tương ứng trong `frontend.js|css`.

## Việc em tự quyết (anh xem lại nếu không hợp)
- Dùng ảnh trang thật có sẵn, làm bản thiết kế bằng CSS/SVG chứ không tạo ảnh mới (nhẹ hơn, không phải dựng thêm ảnh).
- Nhãn đo đặt thủ công theo phần trăm vị trí. Số đo lấy từ CSS thật của trang Portfolio để không bịa.
- Chữ mới (nhãn khung, nhãn đo) được thêm vào `i18n/en.json` và `ja.json`.
- Ảnh `fe-xray-1440.webp` sau khi bỏ dùng thì em để nguyên file, chưa xoá, hỏi anh sau.

## Kiểm tra trước khi báo xong
Đo bằng JS ở 1746 / 1440 / 1180 / 920 / 520 / 390: tràn ngang, chồng chữ, số dòng tiêu đề, kéo thanh bằng chuột và cảm ứng (mô phỏng), xem /en/ và /ja/ không sót chữ Việt. Nói rõ phần chưa thử được (iPhone thật). Xem trên dev 5173, chưa build, chưa up host.
