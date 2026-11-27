# Trang /quay-dung/ — thiết kế ngắn (chờ anh Hào duyệt)

**Vì sao:** anh ít nhận quay dựng, ít khách hỏi (đa số là chụp). Trang chỉ cần cho khách hiểu "Hào quay được gì, làm thế nào, giá tham chiếu bao nhiêu" rồi nhắn Zalo. Ngắn, nhẹ.
**Không làm:** nhóm giá "Quay dựng" mới, số dự án/khách bịa, lặp nội dung Bảng giá, hiệu ứng ghim/tua theo cuộn.

## Cách làm (anh chọn hướng A — timeline dựng phim)
Khuôn đúng trang Nhiếp ảnh: `templates/quay-dung.php`, `src/quay-dung.js` (import `bang-gia.js`), thêm khối `.sv-tl*` vào `src/styles/service.css`; nối `XH_PAGES`, `vite.config.js`, `inc/sitemap.php`, menu 2 chỗ (`/#quay-dung` → `/quay-dung/`), i18n EN/JA, README.
Đã loại: B (3 khung điện thoại — cần 3 clip mẫu chưa có), C (chữ karaoke — giống khối nỗi lo trang Nhiếp ảnh).

## Khối (5 khối, chữ mở sẵn, chạy khi cuộn tới, chạy lại mỗi lần)
1. **Hero:** nền `public/video/showreel.mp4` (tắt tiếng, lặp, có ảnh poster), khung ngắm + HUD "REC · FILM", timecode chạy. Tiêu đề: "Một đoạn video ngắn,<br>đủ để người ta dừng lại xem." Phụ đề: "Reel dọc, video giới thiệu, khoảnh khắc cưới.<br>Quay và dựng gọn, đúng nhịp, giữ màu thật." Nút giữa: Nhắn Zalo · Xem bảng giá.
2. **Mình quay gì** (timeline): thước timecode + track V1 có 3 clip dài ngắn khác nhau — Reel dọc bán hàng/Tết (15–30 giây) · Video giới thiệu (30–60 giây) · Reel cảm xúc cưới (60 giây). Cuộn tới, playhead cam trượt qua, clip nào được lướt tới thì sáng lên và hiện chữ lớn + 1 câu. Điện thoại: timeline xoay dọc, vẫn mở sẵn.
3. **Quy trình 3 bước** là 3 clip nối nhau trên track V2: Nhắn mình kể ý · Quay và dựng bản nháp · Bạn duyệt, sửa, nhận file.
4. **Giá tham chiếu:** dải "xuất file" cuối timeline, 3 thẻ nhỏ lấy từ gói có reel trong Bảng giá (Quà Tết + Reel · Món/Sản phẩm + Reel · Reel cảm xúc cưới +2.000.000₫), mỗi thẻ dẫn `/bang-gia/#…`; thêm "Muốn video riêng? Nhắn mình báo giá". Giá đọc từ dữ liệu gói, không gõ cứng.
5. **Chốt:** "Có ý tưởng video?<br>Cứ nhắn mình." + Zalo.

## Quy tắc áp dụng
`<br>` chỉ sau dấu phẩy/chấm, tiêu đề 2 dòng đo 6 cỡ; nút canh giữa; khung AF vuông; ảnh/video full-bleed không bo; trạng thái "chưa chạy" đặt ngay từ đầu; điện thoại không dựa hover.

## Em tự quyết, anh sửa được
- Thời lượng 15–30 / 30–60 / 60 giây lấy từ Bảng giá; số ngày giao, số lần sửa KHÔNG ghi (chưa có số của anh).
- Nếu `showreel.mp4` quá nặng cho hero em sẽ dùng bản nén nhẹ + poster.
