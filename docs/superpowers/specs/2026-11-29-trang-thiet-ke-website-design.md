# Trang /thiet-ke-website/ — thiết kế ngắn (chờ anh Hào duyệt)

**Vì sao:** khách hay hỏi "web bao nhiêu tiền?". Anh không báo giá ngay mà hỏi lại nhu cầu rồi giới thiệu gói. Trang đi đúng cách đó: nhu cầu trước, giá sau.
**Không làm:** bấm thẻ mới hiện nội dung, hỏi đáp dạng bấm mở, lặp nguyên Bảng giá, số dự án bịa, hiệu ứng ghim/tua theo cuộn.

## Cách làm (anh chọn hướng B — "ba bậc thang")
Khuôn đúng 2 trang trước: `templates/thiet-ke-website.php`, `src/thiet-ke-website.js` (import `bang-gia.js`, `initFrontend` của `sections/frontend.js`), khối `ws-*` cuối `src/styles/service.css`. Nối `XH_PAGES`, `vite.config.js`, `inc/sitemap.php`, menu `parts/header.html` (2 chỗ `/#front-end` → `/thiet-ke-website/`), i18n EN/JA, README. Đã loại: A (hàng hội thoại, giống khối nỗi lo Nhiếp ảnh), C (bảng cột, khô và lặp Bảng giá).

## Khối (chữ mở sẵn, chạy khi cuộn tới, chạy lại mỗi lần)
1. **Hero** (khung ngắm + HUD "REC · WEB", timecode): "Làm web bao nhiêu tiền?<br>Tuỳ bạn cần gì." / "Nói mình nghe trước,<br>báo giá sau." Nút giữa: Nhắn Zalo · Xem bảng giá.
2. **"Bạn cần web để làm gì?"** — 3 thẻ BẬC THANG cao dần (Landing thấp, Website + ảnh thật vừa, Cao cấp cao nhất), cả ba mở sẵn. Mỗi thẻ: hình phác nét vẽ tự vẽ khi cuộn tới (1 trang dài / 5–7 trang / nhiều trang + chuyển động), câu khách nói ("Giới thiệu nhanh một việc, một dịch vụ" · "Có website đầy đủ, ảnh thật, để người ta tin" · "Thương hiệu riêng, hiệu ứng, nhiều ngôn ngữ"), tên gói, Giá từ, số ngày, 3 ý "bạn nhận gì", nút canh giữa → `/bang-gia/#website`. Giá, số ngày, ý chính đọc từ nhóm Website trong Bảng giá (không gõ cứng); câu khách nói gõ trong trang.
3. **Mình làm việc thế nào** — quy trình 6 bước kiểu bản vẽ: nghe bạn kể · bản thiết kế xem trước · bạn duyệt · làm · chạy thử góp ý · sửa rồi bàn giao.
4. **Bằng chứng:** thanh trượt Thiết kế ↔ Trang thật (dùng lại nguyên khối `.fx` + `frontend.js` của trang chủ) + "Chính trang này là một sản phẩm" + câu "9 năm viết code… lệch 1px… soát từng chi tiết".
5. **Không gồm và chăm sóc** (mở sẵn, thay Hỏi đáp): Tên miền + hosting khách đứng tên, mình đăng ký giúp miễn phí · Bán hàng, giỏ hàng, thanh toán online: báo giá riêng · Viết bài SEO hằng tháng, chạy quảng cáo không gồm · Thêm trang ngoài gói +1.000.000₫/trang · Chăm sóc hằng tháng (tuỳ chọn) 500.000₫/tháng: sao lưu, cập nhật bảo mật, đổi ảnh/giá/chữ giúp.
6. **Chốt:** "Chưa biết cần gì?<br>Cứ nhắn mình." / "Mình hỏi vài câu là rõ." + Zalo, Đặt lịch (`/?dv=web#lien-he`).

## Quy tắc áp dụng
`<br>` chỉ sau dấu phẩy/chấm, tiêu đề đúng 2 dòng đo 6 cỡ; nút canh giữa; khung AF vuông; thẻ 20px; trạng thái "chưa chạy" đặt ngay từ đầu; điện thoại 3 thẻ xếp dọc, không dựa hover.

## Em tự quyết, anh sửa được
- 3 câu khách nói, 6 bước quy trình, phần không gồm: lấy từ `docs/bang-gia-de-xuat.md` và spec cũ, anh đọc lại giúp em.
- 500.000₫/tháng và +1.000.000₫/trang gõ cứng trong trang (không nằm trong dữ liệu gói); đổi giá thì sửa tay `templates/thiet-ke-website.php`.
- Chưa có ảnh hero riêng; hero dùng nền kem như trang Nhiếp ảnh.
