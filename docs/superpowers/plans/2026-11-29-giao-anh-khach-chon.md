# Giao ảnh cho khách chọn ảnh (Phase A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách mở link riêng, chọn/tải ảnh bản web, gửi danh sách; anh nhận danh sách đúng tên file; ảnh gốc giao qua link Drive.

**Architecture:** Loại nội dung `xh_gallery` (VI, trong wp-admin) + thư mục ảnh `ABSPATH/anh-giao/<token>/{v,t}/*.jpg` NGOÀI Thư viện WP (danh sách ảnh = quét thư mục, không ghi DB). Trang `/giao-anh/<token>/` render lưới + JS; lưu nháp/gửi qua 2 endpoint REST. Công cụ Python tạo bản xem + up FTP như `them-anh-album.py` / `up-portfolio.py`.

**Tech Stack:** WordPress theme PHP 8.4, Vite JS/CSS (theme hiện có), Python 3.10 + Pillow, `tools/deploy.py` FTP, WP-CLI `eval-file` để kiểm (theme chưa có bộ test tự động → "test" là script `tools/test-giao-anh.php` chạy bằng WP-CLI, in PASS/FAIL).

**Spec:** `docs/superpowers/specs/2026-11-29-giao-anh-khach-chon-design.md`

## Global Constraints
- Chỉ tiếng Việt đợt đầu; KHÔNG vào `XH_PAGES`/sitemap/i18n; trang gửi `X-Robots-Tag: noindex, nofollow` + `<meta name="robots">`.
- Token 12 ký tự `[a-z0-9]`, sinh bằng `wp_generate_password(12, false)` chữ thường; thư mục ảnh tên = token.
- Bản xem/tải: JPG cạnh dài 1920 q82 trong `v/`; lưới: JPG cạnh dài 600 trong `t/`; GIỮ NGUYÊN TÊN FILE gốc (đổi đuôi thành `.jpg`), sửa xoay theo EXIF.
- Ảnh khách KHÔNG vào Thư viện WP; KHÔNG chép DB máy lên host (bộ ảnh tạo trực tiếp trên host).
- Gu: nút canh giữa, pill, ảnh bo 14px, AF vuông, `<br>` chỉ sau dấu phẩy/chấm, đo 1746/1440/1180/920/520/390 trước khi báo xong; điện thoại là ưu tiên.
- Công tắc "Cho khách tải bản web" mặc định BẬT; nút "Tải ảnh gốc" (Drive) chỉ hiện khi có link; KHÔNG làm zip tất cả ảnh.
- Tiếng Việt trong file: Edit/Write hoặc Python `-X utf8`; không có `*/` trong ghi chú `/* */`; mỗi task một commit + `git push`.

## Review Focus
- Tên file lạ (dấu cách, tiếng Việt, hoa/thường, trùng tên `IMG_1.jpg`/`img_1.JPG`) → vẫn chọn/tải/xuất đúng tên gốc.
- Khách (hoặc kẻ gõ URL) gửi tên file không thuộc bộ ảnh (`../../wp-config.php`) → bị từ chối, không đọc/ghi ngoài thư mục.
- Bộ ảnh 0 ảnh, hết hạn, token sai, bản nháp → 404 hoặc thông báo thân thiện, không lộ lỗi PHP.
- Vượt số ảnh được chọn / gửi 2 lần / sửa sau khi gửi → hành vi rõ ràng theo spec (sửa được đến hạn; số lượng bị chặn ở máy chủ, không chỉ ở JS).
- Bộ 800+ ảnh trên điện thoại → tải lười (lazy), không treo; ảnh dọc/ngang đúng chiều.
- Dò mã/spam gửi → giới hạn tần suất theo IP.

---

### Task 1: Loại nội dung `xh_gallery` + quản trị + hàm lõi

**Files:**
- Create: `inc/gallery.php` (nạp từ `functions.php` cạnh `leads.php`)
- Test: `tools/test-giao-anh.php`

**Interfaces:**
- Produces: `xh_gallery_by_token(string $t): ?WP_Post` (null nếu sai/nháp/hết hạn); `xh_gallery_dir(string $token): string` (= `ABSPATH . 'giao-anh/' . $token`); `xh_gallery_photos(string $token): string[]` (tên file trong `v/`, sắp theo tên, tự nhiên); `xh_gallery_picks(int $id): array` (`['IMG_1.jpg' => 'ghi chú', ...]`).
- Meta: `token`, `quota` (int, 0 = không giới hạn), `drive_url`, `allow_dl` ('1' mặc định/'0'), `expires` (Y-m-d, rỗng = không hạn), `picks` (mảng), `submitted_at`, `seen` (cho số "mới").

- [ ] **Step 1: Viết `tools/test-giao-anh.php`** (WP-CLI `eval-file`): tạo bộ ảnh mẫu bằng `wp_insert_post`, assert `xh_gallery_by_token` trả đúng bài; trả `null` với token sai; trả `null` khi `expires` là hôm qua; `xh_gallery_photos` trả `['IMG_2.jpg','IMG_10.jpg']` (sắp tự nhiên) từ thư mục mẫu có `v/IMG_10.jpg`, `v/IMG_2.jpg`, `v/.htaccess` (bỏ file không phải `.jpg`).
- [ ] **Step 2: Chạy để thấy FAIL** — lệnh WP-CLI trong skill `lam-web-xuan-hao` mục 1: `... eval-file tools/test-giao-anh.php`; mong đợi: lỗi hàm chưa định nghĩa.
- [ ] **Step 3: Cài `inc/gallery.php`:** `register_post_type('xh_gallery')` (không public, `show_ui`, hỗ trợ `title`, menu "Giao ảnh", icon `dashicons-images-alt2`, không tự tạo bài mới ngoài UI → có), metabox các meta trên (ô token chỉ đọc, tự sinh khi lưu lần đầu, hiện link đầy đủ `home_url('/giao-anh/<token>/')` + nút copy), sắp xếp cột danh sách: Khách · Số ảnh · Đã chọn · Hạn · Trạng thái. Dùng khuôn `inc/leads.php`.
- [ ] **Step 4: Chạy test → PASS**; `php -l inc/gallery.php`.
- [ ] **Step 5: Commit** `feat(giao-anh): loại nội dung xh_gallery + hàm lõi`.

### Task 2: Đường dẫn + trang khách (khung, chưa tương tác)

**Files:**
- Modify: `inc/routing.php` (thêm luật `^giao-anh/([a-z0-9]{12})/?$` → `xh_gallery`; thêm `xh_gallery` vào `query_vars`; nhánh `template_include` giống `xh_album`; luật tự lành kiểm thêm luật mới)
- Create: `templates/giao-anh.php`, `src/giao-anh.js`, `src/styles/giao-anh.css`
- Modify: `vite.config.js` (input `giao-anh`), `inc/vite.php` nếu cần nạp entry theo trang

**Interfaces:**
- Consumes: `xh_gallery_by_token`, `xh_gallery_photos`, `xh_gallery_picks`.
- Produces: trang in `<script type="application/json" id="gal-data">` với `{token, title, photos:[name,...], picks:{name:note}, quota, allowDl, driveUrl, submitted, endpoint}` (JS Task 3–4 đọc).

- [ ] **Step 1: Test** (thêm vào `tools/test-giao-anh.php`): `curl` nội bộ `wp_remote_get` tới 3 URL: token đúng → 200 + chứa `noindex` + chứa tên file mẫu trong JSON; token sai → 404; bộ hết hạn → 404 (hoặc trang "hết hạn" thân thiện — chọn 404 cho gọn).
- [ ] **Step 2: Chạy → FAIL.**
- [ ] **Step 3: Cài luật + template.** Template dùng `xh_part_header()/footer` hiện có (dùng đúng khuôn `templates/album.php`), gửi header `X-Robots-Tag`. Hero ngắn: "Ảnh của <tên khách>", dòng hướng dẫn 1 câu, nút Tải ảnh gốc (nếu có `drive_url`) canh giữa; lưới `<img loading=lazy>` từ `t/`.
- [ ] **Step 4: Chạy → PASS**; mở `localhost:5174/giao-anh/<token>/` thấy lưới; không tràn ngang ở 390.
- [ ] **Step 5: Commit** `feat(giao-anh): trang khách /giao-anh/<mã>/`.

### Task 3: Công cụ làm ảnh + up FTP

**Files:**
- Create: `tools/them-anh-giao.py`, `tools/up-giao-anh.py`, `Source/giao-anh/HUONG-DAN.txt`

**Interfaces:**
- `them-anh-giao.py <thư mục khách> <token>` → ghi `<thư mục khách>/_web/<token>/v/*.jpg` và `t/*.jpg`; in số ảnh, tổng MB, danh sách tên trùng sau khi đổi đuôi (dừng nếu trùng).
- `up-giao-anh.py <token> [--dry] [--xoa]` → up `v/` + `t/` + một `.htaccess` (`Options -Indexes`) vào FTP `/anh-giao/<token>/` (dùng `deploy.read_env()` + `deploy.connect()`, `cwd('/')`, tự nối lại khi host ngắt như `up-portfolio.py`); `--xoa` xoá đệ quy thư mục đó.

- [ ] **Step 1: Test** (script nhỏ trong scratchpad hoặc `tools/test-them-anh-giao.py`): tạo 2 ảnh giả (một ảnh có EXIF xoay 90°, một tên `Ảnh 01.JPG`) → chạy tool → assert `v/Ảnh 01.jpg` cạnh dài ≤ 1920, `t/` ≤ 600, ảnh xoay đúng chiều (cao > rộng sau xoay), không có file EXIF GPS.
- [ ] **Step 2: Chạy → FAIL. Step 3: Cài `them-anh-giao.py`** (Pillow, `ImageOps.exif_transpose`, JPEG q82 / q78 cho `t/`, bỏ metadata). **Step 4: Chạy → PASS.**
- [ ] **Step 5: Cài `up-giao-anh.py`** theo `tools/up-portfolio.py`; chạy `--dry` in số file; chạy thật thử lên host một token thử rồi `--xoa` (xác nhận xoá được qua FTP + PHP đọc được thư mục — bước này kiểm quyền thật trên host, ghi kết quả vào README).
- [ ] **Step 6: Commit** `feat(giao-anh): công cụ tạo bản xem + up FTP`.

### Task 4: Chọn ảnh, tải ảnh, lưu nháp, gửi (phía khách + máy chủ)

**Files:**
- Modify: `inc/gallery.php` (REST), `templates/giao-anh.php`, `src/giao-anh.js`, `src/styles/giao-anh.css`

**Interfaces:**
- REST `POST /wp-json/xh/v1/gallery/<token>/picks` body `{picks:{name:note}}` → `{ok, count}`; `POST .../submit` → `{ok, submitted_at}`. Lỗi: `400` tên file không thuộc `xh_gallery_photos`, `403` quá `quota` hoặc `allow_dl` không liên quan, `429` quá 30 lần/phút/IP (transient).
- Tải ảnh: `<a download="NAME.jpg" href=".../v/NAME.jpg">`, chỉ in khi `allow_dl = 1`.

- [ ] **Step 1: Test** (PHP, thêm vào `test-giao-anh.php`, gọi trực tiếp hàm xử lý REST): picks hợp lệ lưu được; `../../wp-config.php` → 400; vượt quota=2 khi gửi 3 tên → 403; tên khác hoa/thường (`img_1.JPG`) → 400; ghi chú >200 ký tự bị cắt 200; submit gửi `wp_mail` 1 lần (lọc `wp_mail` để đếm) và đặt `submitted_at`; gọi picks sau submit vẫn lưu được đến hạn.
- [ ] **Step 2: Chạy → FAIL. Step 3: Cài REST + sanitize** (so khớp tên với danh sách quét thư mục, so sánh chính xác). **Step 4: PASS.**
- [ ] **Step 5: JS khách:** tim chọn trên từng ảnh + đếm "đã chọn n/quota", bấm ảnh mở khung xem lớn (dùng lại `src/core/pfbox.js` nếu API đủ; nếu không, lightbox riêng trong `giao-anh.js`) có nút Tải ảnh + tim + ô ghi chú; tự lưu nháp sau 800ms ngừng thao tác (debounce) + `localStorage` dự phòng; nút Gửi cho Hào canh giữa, hiện trạng thái "Đã gửi, sửa được đến …". Nút tim khoá khi chạm quota.
- [ ] **Step 6: Kiểm tay:** thử vòng chọn → gửi trên khung 390 và 1440; không tràn ngang; 800 ảnh giả vẫn cuộn mượt (lazy).
- [ ] **Step 7: Commit** `feat(giao-anh): khách chọn, tải, lưu nháp, gửi`.

### Task 5: Anh nhận danh sách trong wp-admin + dọn ảnh

**Files:**
- Modify: `inc/gallery.php`

**Interfaces:**
- Metabox "Khách đã chọn": bảng tên file + ghi chú; nút **Copy tên file** (chuỗi `IMG_1234, IMG_1250`, bỏ đuôi); nút **Tải CSV** (`admin-post.php?action=xh_gallery_csv&id=`, cột `file,note`, kiểm nonce + `current_user_can('edit_posts')`); nút **Dọn bộ ảnh** (`admin-post` xoá đệ quy `xh_gallery_dir`, báo kết quả; nếu PHP không xoá được hiện hướng dẫn `up-giao-anh.py <token> --xoa`).
- Số "mới" cạnh tên menu giống `xh_lead` (bộ đã gửi mà `seen` trống).

- [ ] **Step 1: Test:** hàm `xh_gallery_names_line(array $picks): string` trả `IMG_1234, IMG_1250` từ `['IMG_1234.jpg'=>'','IMG_1250.jpg'=>'x']`; CSV escape đúng dấu phẩy/ngoặc kép trong ghi chú; xoá bộ ảnh mẫu xoá đúng thư mục và từ chối token ngoài mẫu `^[a-z0-9]{12}$`.
- [ ] **Step 2: FAIL → Step 3: cài → Step 4: PASS.** Step 5: xem tay trong wp-admin local (có số mới, nút copy chạy). Step 6: Commit `feat(giao-anh): danh sách chọn, CSV, dọn bộ ảnh`.

### Task 6: Vòng thử đầy đủ + lên host + bàn giao

- [ ] **Step 1: Vòng thử local:** bộ ảnh mẫu 20 ảnh → `them-anh-giao.py` → bỏ thư mục vào `public/giao-anh/<token>/` của LocalWP (junction/copy) → khách giả chọn 5 ảnh ở khung 390 + 1440 → anh thấy danh sách đúng tên → Dọn. Đo 1746/1440/1180/920/520/390 (không tràn ngang, 1 cột/nhiều cột hợp lý).
- [ ] **Step 2: Hook `kiem-truoc-up.py`:** thêm `/giao-anh/` vào kiểm 404 token sai; chạy `python -X utf8 tools/kiem-truoc-up.py`.
- [ ] **Step 3: README (CẬP NHẬT đầu file) + skill `lam-web-xuan-hao` (mục 5c "Giao ảnh khách"):** quy trình anh dùng hằng ngày (tạo bộ ảnh trên host → `them-anh-giao.py` → `up-giao-anh.py` → gửi link cho khách → nhận email → Copy tên file → dán Drive link → Dọn sau 1–2 tuần); ghi kết quả thử quyền xoá FTP/PHP. Commit + push.
- [ ] **Step 4 (CHỈ khi anh bảo "up đi"):** `deploy.py --dry` → `deploy.py` → anh tạo bộ ảnh thử trên host → Maika kiểm `curl` token đúng 200/sai 404, ảnh `v/` 200, `.htaccess` chặn liệt kê thư mục, `robots` noindex; xoá bộ thử.

---

## Self-review
- **Spec coverage:** link ngẫu nhiên (T1–2), tạo bộ ảnh + công tắc tải + số ảnh + link Drive + hạn (T1), đưa ảnh lên (T3), chọn/ghi chú/tải/nháp/gửi (T4), email + danh sách + CSV + số mới + dọn (T5), noindex/bảo mật/rate limit (T2,T4), dung lượng + thử (T6). Phase B: ngoài kế hoạch này (spec riêng sau).
- **Chưa chắc, ghi rõ:** quyền xoá file FTP từ PHP trên host Mắt Bão (T3 bước 5 kiểm thật; T5 có đường lùi); khung `pfbox.js` có dùng lại được không (T4 bước 5 có phương án thay).
- **Nhất quán tên:** `xh_gallery_by_token`, `xh_gallery_dir`, `xh_gallery_photos`, `xh_gallery_picks`, `xh_gallery_names_line` dùng giống nhau ở mọi task.
