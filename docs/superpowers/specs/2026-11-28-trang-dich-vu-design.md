# 3 trang dịch vụ: Nhiếp ảnh · Quay dựng · Thiết kế website — bản thiết kế (NHÁP, chờ anh Hào duyệt)

## Vì sao làm
Menu "Dịch vụ" có 3 mục con nhưng chỉ nhảy tới các khối trang chủ (`#nhiep-anh`, `#quay-dung`, `#front-end`). Các khối đó gây ấn tượng nhưng chưa giúp khách **chốt**: thiếu "bạn nhận gì", quy trình, giá và nút đặt lịch ngay tại chỗ; giá nằm riêng ở /bang-gia/; Google chỉ thấy 1 trang. Mục tiêu: mỗi dịch vụ một trang để khách đọc xong là nhắn Zalo / đặt lịch.

Điều anh Hào cho biết về khách chụp ảnh (nguồn: anh nói 28.11): khách ngại chính mình hơn ngại giá. Họ hỏi: chụp ở đâu, không biết tạo dáng, bị đơ, ngại, không biết diễn, chụp style nào cho đẹp, có make up không, giá thế nào. → Trang phải **gỡ nỗi lo trước, giá sau**.

## Mục tiêu / không phải mục tiêu
- Mục tiêu: 3 trang `/nhiep-anh/`, `/quay-dung/`, `/thiet-ke-website/` (+ `/en/`, `/ja/`), đồng bộ style web (hướng B pill/ống kính, token `tokens.css`), nội dung marketing chốt khách, giá lấy tự động từ Bảng giá (không nhập hai nơi).
- Không làm: đổi giá, đổi trang chủ ngoài việc trỏ menu + thêm nút "Xem chi tiết", thêm plugin, dịch tự động trả phí, hiệu ứng gắn vào cuộn (đã bỏ vì giật iPhone), nền tối riêng từng section.
- Thất bại dù chạy được: chữ chung chung, bố cục tràn/chồng ở 1 cỡ màn, AF bị bo cong, số liệu bịa.

## Các hướng đã cân nhắc (anh chọn A)
- **A. 3 trang riêng** — mỗi dịch vụ một URL; trang chủ giữ khối cũ làm "trailer". Chốt khách + SEO tốt; công làm gấp ít khi dùng chung 1 khung. ✅ chọn.
- B. 1 trang `/dich-vu/` dài 3 phần neo — nhanh nhưng yếu chốt khách/SEO, khách phải cuộn qua dịch vụ không cần.
- C. Chỉ làm giàu /bang-gia/ — ít việc nhất nhưng không có chỗ kể chuyện từng dịch vụ.

## Khung chung mỗi trang (chốt khách)
1. **Hero**: lời hứa 1 câu + ảnh/video thật + nút "Nhận tư vấn miễn phí" (Zalo) + "Xem bảng giá".
2. **Bạn đang lo điều này?**: thẻ nỗi lo → lời đáp (phần quan trọng nhất của trang).
3. **Quy trình 4 bước**.
4. **Gói & "Giá từ"** — đọc từ `xh_plan` theo nhóm; kèm Không gồm / phụ phí / cọc.
5. **Sản phẩm thật** (ảnh/video/trang web).
6. **Hỏi đáp** 5–6 câu.
7. **Chốt**: "Chưa chắc chụp gì? Cứ nhắn mình" + form đặt lịch chọn sẵn dịch vụ (form hiện nằm ở trang chủ, nút "Đặt lịch" ở /bang-gia/ đã mở form với dịch vụ + gói chọn sẵn — dùng lại cơ chế này; builder quyết nhúng hay trỏ).

## Chữ trang Nhiếp ảnh (nháp VI, anh đã duyệt hướng; duyệt lại từng câu khi lên trang)
- Hero: "Không biết tạo dáng? Không sao. Cứ đứng đó, mình lo phần còn lại." / "Chân dung · Áo dài Tết · Gia đình · Tiệc & cưới. Ánh sáng đẹp, phông tối giản, tập trung vào gương mặt bạn."
- 6 thẻ nỗi lo:
  1. Chụp ở đâu? — Mình gợi ý địa điểm hợp concept và trang phục, trong nội thành HCM. Gói trong nhà: tại nhà bạn, quán cà phê hoặc studio thuê giờ.
  2. Không biết tạo dáng — Trước buổi chụp mình gửi ảnh mẫu dáng; trong buổi chụp mình hướng dẫn từng chút.
  3. Ngại, bị đơ — "Mình có cách xoá khoảng cách ngay từ đầu, bạn không cần lo gì cả." Mình nói chuyện trước, bấm máy sau. Rủ bạn thân hoặc người nhà đi cùng cho đỡ ngại — thoải mái.
  4. Không biết diễn — Không cần diễn; mình chụp lúc bạn cười thật, đi, chỉnh tóc, nhìn ra xa.
  5. Chụp style nào cho đẹp? — Tư vấn trước phông, địa điểm, trang phục (miễn phí); bạn gửi vài ảnh bạn thích.
  6. Có make up không? — Có: gói "trọn gói" đã gồm make up & tóc (cộng tác viên quen); chụp riêng thì thêm **500.000/người** (khớp `pricing-seed.php`).
- Quy trình: Nhắn Zalo → tư vấn miễn phí (concept, địa điểm, trang phục, ảnh mẫu dáng) → buổi chụp, mình dẫn từng dáng → chọn ảnh; giao ảnh chỉnh màu sau 5 ngày, ảnh sửa kỹ sau 7 ngày, **gửi qua Zalo hoặc link** (không nêu tên nền tảng).
- Giá (tự lấy): Beauty từ 1.700.000 · Ngoại cảnh từ 2.000.000 · Áo dài Tết từ 1.800.000 · Tiệc từ 1.800.000 · Cưới từ 3.500.000. Sự thật gốc: `docs/bang-gia-de-xuat.md`.
- Kết: "Chưa chắc chụp gì? Cứ nhắn mình, tư vấn miễn phí."

## Quay dựng & Thiết kế website (anh giao em tự nghĩ nội dung, 28.11)
**Quay dựng — trang NGẮN, nhẹ** (anh: ít làm, ít khách hỏi, đa số là chụp). Không làm khung đầy đủ 7 khối; chỉ: hero (showreel) → "Mình quay gì" 3 loại (reel dọc bán hàng/Tết, video giới thiệu 30–60s, reel cảm xúc cưới — đúng thứ có trong Bảng giá) → quy trình 3 bước → giá tham chiếu lấy từ gói có reel (Quà Tết + Reel 5.000.000 · Món/Sản phẩm + Reel 6.500.000 · Reel cảm xúc cưới +2.000.000 · video 30–60s nằm trong web Cao cấp) + "Muốn video riêng? Nhắn mình báo giá" → nút Zalo. Không tạo nhóm giá "Quay dựng" mới. Không bịa số dự án.
- Hero nháp: "Một đoạn video ngắn, đủ để người ta dừng lại xem." / phụ đề: "Reel dọc, video giới thiệu, khoảnh khắc cưới. Quay và dựng gọn, đúng nhịp, giữ màu thật."

**Thiết kế website — kiểu "hỏi nhu cầu trước khi báo giá"** (anh: khách hay hỏi "web bao nhiêu tiền?", anh hỏi lại nhu cầu rồi giới thiệu). Trang đi theo đúng cách anh tư vấn:
1. Hero: "Làm web bao nhiêu tiền? Tuỳ bạn cần gì. Nói mình nghe trước, báo giá sau." + nút Zalo.
2. **"Bạn cần web để làm gì?"** — 3 thẻ chọn nhu cầu: *Giới thiệu nhanh một việc / một dịch vụ* → Landing từ 5.000.000 · *Có website đầy đủ, ảnh thật, người ta tin* → Website + ảnh thật từ 15.000.000 · *Thương hiệu riêng, hiệu ứng, nhiều ngôn ngữ* → Cao cấp từ 25.000.000. Bấm thẻ → hiện gói + "bạn nhận gì / không gồm". (Bán hàng/giỏ hàng: báo giá riêng, ghi rõ.)
3. "Mình làm việc thế nào": nghe bạn kể → bản thiết kế xem trước → bạn duyệt → làm → chạy thử → sửa → bàn giao (đúng quy trình trong Bảng giá).
4. Thanh trượt Thiết kế ↔ Trang thật làm bằng chứng ("Chính trang này là một sản phẩm") + câu "9 năm viết code… lệch 1px… soát từng chi tiết".
5. Không gồm / hosting–tên miền / chăm sóc 500.000/tháng (tuỳ chọn) / hỏi đáp (tên miền & hosting ai trả, tự sửa được không, mất bao lâu, sửa mấy lần, có bán hàng không).
6. Chốt: "Chưa biết cần gì? Cứ nhắn mình, mình hỏi vài câu là rõ."
Giá Website lấy tự động từ nhóm Website trong Bảng giá.

## Thiết kế "wow", đồng bộ (mỗi trang giữ chất của khối trên trang chủ)
- **Nhiếp ảnh**: khung ngắm + HUD máy ảnh; khung AF (luôn VUÔNG) nhảy theo thẻ nỗi lo đang rê/chạm; ảnh thật full-bleed không bo.
- **Quay dựng**: giao diện timeline dựng phim; 4 bước quy trình là các clip trên timeline.
- **Website**: thanh trượt "Thiết kế ↔ Trang thật" (dùng lại `frontend.js`); quy trình như bản vẽ kỹ thuật.
- Quy tắc: tự chạy khi cuộn tới (không ghim/tua), chạy lại mỗi lần cuộn tới; glow rose-gold dịu; nút `.btn` pill; thẻ 20px/ảnh 14px; khoảng cách lưới đều; điện thoại không dựa hover.

## Ràng buộc kỹ thuật (builder đọc README "BẪY ĐÃ GẶP")
- Trang mới: thêm `XH_PAGES` (`inc/routing.php`), sitemap, `input` của `vite.config.js`, template trong `templates/`, entry `src/<trang>.js`, CSS trong `src/styles/`.
- Chữ cố định mới → `i18n/en.json` + `ja.json`; kiểm /en/ /ja/ không sót chữ Việt. Chữ sửa được trong wp-admin theo mô hình ô VI/EN/JA như Trang Bảng giá (`XH_PRICING_DEFAULTS`) — builder chọn mức (đơn giản nhất: mặc định trong code + i18n).
- Menu `parts/header.html`: 3 mục con trỏ tới trang mới (hiện là `/#...`); thêm `data-nav`. Trang chủ thêm nút "Xem chi tiết" ở 3 khối.
- Vùng tự cuộn trong lớp phủ: `data-lenis-prevent`. `border-radius: inherit` trên lớp phủ KHÔNG áp cho AF. Sau mỗi sửa CSS bằng script kiểm số `/*` = `*/`.
- Đo 1746/1440/1180/920/520/390 (cột, số dòng tiêu đề, chồng chữ, tràn ngang); tiêu đề VI line-height ≥ 1.32; không `max-width` lên `.section`.
- Không up host cho tới khi anh bảo; ảnh mới trong `public/img` phải up riêng qua FTP.

## Thứ tự làm đề xuất (hỏi anh từng bước)
1. Khung chung + trang Nhiếp ảnh (VI) → anh xem trên dev 5173.
2. EN/JA cho trang Nhiếp ảnh, menu trỏ trang mới.
3. Quay dựng (sau khi anh kể khách hỏi gì + chốt giá).
4. Thiết kế website.
5. Up host khi anh bảo.

## Còn mở (chỉ anh trả lời được)
- (Đã xong 28.11) Quay dựng và Website: anh giao em tự nghĩ, cách làm ở mục trên.
- Ảnh hero cho từng trang: dùng ảnh có sẵn trong `public/img/photo` hay anh chọn ảnh riêng?
