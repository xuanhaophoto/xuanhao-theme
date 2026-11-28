# Giao ảnh cho khách + khách chọn ảnh (Phase A) và Đặt lịch + cọc (Phase B)

Ngày 2026-11-29. Trạng thái: CHỜ ANH DUYỆT. Chưa viết code.

## Vì sao làm
Anh gửi ảnh cho khách qua Zalo, khách nhắn lại "lấy tấm này, tấm kia", anh phải tự dò tên file từng tấm — mất thời gian, dễ nhầm. Anh cũng không có chỗ chứa ảnh khách (host ~6GB, web chính đã dùng một phần). Hiện CHƯA có khách thật vì web đang xây; anh xoá ảnh sau ~1 tuần giao, không lưu lâu; muốn giải pháp KHÔNG tốn tiền.

## Mục tiêu
- Khách mở link riêng, xem ảnh nhỏ, bấm chọn ảnh mình thích, (tuỳ chọn) ghi chú từng ảnh, bấm Gửi.
- Anh nhận danh sách ĐÚNG TÊN FILE (vd IMG_1234, IMG_1250) + ghi chú, copy 1 lần dán vào Lightroom/tìm file là xong.
- Khách tải NGAY từng ảnh (bản web ~1920px, JPG) để khoe/đăng; ảnh gốc chất lượng cao giao riêng qua Google Drive.
- Giao ảnh gốc cho khách tải mà không để ảnh gốc nặng trên host.
- 0 đồng: dùng host hiện tại + Google Drive của anh.

## Không làm (non-goals)
- Không lưu ảnh gốc trên host. Không cần tài khoản/đăng nhập cho khách. Không thanh toán trong Phase A.
- Không báo Zalo tự động (Zalo OA phải duyệt/có phí) — báo bằng email + số mới trong wp-admin.
- Không kho R2/B2 bây giờ (đường nâng cấp để sẵn, xem Cách 2).

## Anti-goal (coi như hỏng dù chạy được)
- Khách thấy được ảnh của khách khác. Ảnh bản nhỏ bị Google lập chỉ mục. Anh phải làm tay nhiều hơn hôm nay.

## Các cách đã cân nhắc
1. **Host lo phần xem + chọn (bản nhỏ), Google Drive lo phần giao bản gốc — ANH CHỌN.** 0 đồng, ~80MB/bộ 300 ảnh.
2. Kho Cloudflare R2 (~10GB miễn phí, cần thẻ đăng ký) giữ bản gốc, web tạo nút Tải. ANH CHỌN LÀM ĐƯỜNG NÂNG CẤP khi có nhiều khách: giữ nguyên phần chọn ảnh, chỉ đổi nguồn nút "Tải ảnh gốc".
3. Chỉ host hiện tại cho cả ảnh gốc — loại (đầy host sau vài bộ).

## Thiết kế Phase A (các quyết định do Maika đề xuất, anh sửa được)
**Ở đâu:** trong theme/web chính, trang `/giao-anh/<mã-dài>/` (không lập web thứ hai: dùng chung giao diện, không cần tên miền mới; sau này tách subdomain được).

**Anh tạo bộ ảnh:** mục wp-admin "Giao ảnh" (loại nội dung `xh_gallery`, giống cách `xh_lead`/`xh_album` đang làm): tên khách, ngày chụp, số ảnh khách được chọn (để trống = không giới hạn), link tải ảnh gốc (dán link Google Drive; để trống thì nút Tải ẩn — anh dán sau khi khách chốt/thanh toán), hạn xem. Link riêng gồm mã ngẫu nhiên ~12 ký tự, không đoán được.

**Đưa ảnh lên:** công cụ giống `them-anh-album.py`: anh bỏ JPG vào `Source/giao-anh/<tên khách>/` → script làm bản xem WebP cạnh dài 1600 (~200KB) + ảnh nhỏ 600 cho lưới, GIỮ NGUYÊN TÊN FILE. (Cập nhật theo ý anh: bản xem/tải là JPG cạnh dài 1920 q82, ~350KB — JPG vì Zalo/Facebook/Instagram nhận chắc hơn WebP; ~105MB/bộ 300 ảnh.) → up FTP vào `/anh-giao/<mã>/` (KHÔNG trùng đường dẫn trang `/giao-anh/<mã>/`, nếu trùng máy chủ trả 403) (ngoài Thư viện WordPress cho DB nhẹ). Ảnh gốc ở lại máy anh/Drive.

**Khách thấy gì:** lưới ảnh, bấm tim để chọn, bấm ảnh để xem lớn (dùng lại khung xem `pfbox`), tên file nhỏ dưới ảnh, nút **Tải ảnh** trên từng ảnh (cả trong khung xem lớn; tải đúng tên file gốc, vd `IMG_1234.jpg`), bộ đếm "đã chọn 23/30", ô ghi chú ngắn cho từng ảnh (vd "làm da mịn hơn"), nút Gửi cho Hào. Tự lưu nháp (khách đóng điện thoại mở lại không mất). Sau khi Gửi vẫn sửa được đến hạn. Giao diện theo gu: ống kính tròn, nút canh giữa, tiếng Việt (EN/JA nếu anh muốn sau), điện thoại là ưu tiên vì khách mở từ Zalo.

**Tải bản web:** mỗi bộ có công tắc "Cho khách tải bản web" (mặc định BẬT, theo ý anh); tắt được nếu muốn chốt tiền trước khi khách tải. Tuỳ chọn watermark mờ cho bản tải: để sau, mặc định tắt. Nút "tải tất cả ảnh đã chọn" (zip): KHÔNG làm đợt đầu vì tốn tài nguyên host; chỉ tải từng ảnh.

**Anh nhận gì:** email báo (dùng đường gửi mail sẵn có của `send.php`) + số "mới" cạnh tên mục như Khách đặt lịch. Trang chi tiết bộ ảnh trong wp-admin: danh sách ảnh đã chọn kèm ghi chú, nút "Copy tên file" (dạng `IMG_1234, IMG_1250`, dán được vào ô lọc tên file của Lightroom) và nút tải CSV.

**Dọn dẹp:** nút "Dọn bộ ảnh" xoá file ảnh nhỏ trên host + đánh dấu đã xong. Tự động xoá theo hạn: CHƯA chắc quyền xoá file FTP từ PHP trên host Mắt Bão — kiểm khi làm; nếu không được thì anh bấm tay hoặc công cụ xoá qua FTP.

**An toàn:** trang gắn noindex, không vào sitemap; thư mục ảnh tên ngẫu nhiên; giới hạn thử mã/lưu chọn (chống spam); không đưa ảnh khách vào Thư viện WP. Chặn chuột phải/kéo ảnh chỉ để cản bớt, không phải bảo mật tuyệt đối (bản xem nhỏ nên chấp nhận được).

**Dung lượng ước tính:** ~105MB/bộ 300 ảnh (bản 1920 + ảnh nhỏ); 10 bộ cùng lúc ~1GB; xoá sau 1–2 tuần nên không đầy host. Số này em tính từ dung lượng ảnh album đã làm; chưa đo lại trên host.

**Kiểm:** thử vòng đầy đủ trên LocalWP bằng bộ ảnh mẫu (không khách thật): tạo bộ ảnh → up → khách chọn trên điện thoại giả lập 390 và máy tính → anh nhận danh sách đúng tên → dọn. Đo 6 cỡ màn như các trang trước. Chưa thử iPhone thật cho tới khi anh thử.

## Phase B — Đặt lịch + cọc (thiết kế riêng, làm SAU A)
Hướng đề xuất (chưa chốt): mở rộng form `xh_lead` hiện có thêm chọn ngày; anh đánh dấu ngày bận trong wp-admin để khách thấy ngày còn trống; cọc hiện mã VietQR tĩnh kèm nội dung chuyển khoản có mã đơn, anh xác nhận tay (tự động SePay để sau, tránh phí và rủi ro). Có thể gắn bước "đã cọc" vào bộ ảnh của Phase A. Sẽ brainstorm riêng khi A xong.

## Việc để người dựng quyết
Tên mục menu quản trị, màu/chi tiết giao diện trong khung gu đã có, cách giới hạn thử mã, định dạng email.

## Các điều Maika tự quyết (anh kiểm)
1. Làm trong web chính, không lập web thứ hai. 2. Link riêng ngẫu nhiên, không dùng mật khẩu. 3. Không watermark mặc định. 4. Chỉ tiếng Việt lúc đầu. 5. Báo bằng email, không Zalo tự động. 6. Có nút Tải ảnh từng tấm (bản web 1920, anh yêu cầu, có công tắc tắt). Nút "Tải ảnh gốc" (Drive) riêng, chỉ hiện khi anh dán link.
