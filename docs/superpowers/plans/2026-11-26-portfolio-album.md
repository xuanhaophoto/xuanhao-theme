# Portfolio dạng Album — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portfolio thành lưới album (thể loại tự quản lý) + trang riêng từng album kiểu Flickr, quản lý hoàn toàn trong wp-admin.

**Architecture:** Taxonomy `xh_pf_cat` + post type `xh_album` (inc/album.php), trang do PHP tạo (`templates/portfolio.php` sửa thân, `templates/album.php` mới), JS/CSS qua Vite (`src/portfolio.js` viết lại, `src/album.js` mới). EN/JA theo cơ chế sẵn có (`xh_lang()`, `xh_meta_lang()`, từ điển `i18n/*.json` dịch lúc trả trang).

**Tech Stack:** WordPress 7.1 (PHP 8.4), Vite 8, GSAP/Lenis sẵn có, WP media uploader (plupload) + jquery-ui-sortable trong admin.

**Spec:** `docs/superpowers/specs/2026-11-26-portfolio-album-design.md`

## Global Constraints
- Không plugin mới. Không đổi giao diện trang chủ / About / 404 (script so sánh `cmp.mjs --build` phải GIỐNG cho `/`, `/about/` × 3 ngôn ngữ).
- Tránh: nền sáng có lưới, nét vẽ đồ xem ảnh, vòng ống kính, chữ viền rỗng, parallax, scroll snap.
- Một slug cho 3 ngôn ngữ: `/portfolio/<slug>/`, `/en/portfolio/<slug>/`, `/ja/portfolio/<slug>/`.
- Album Nháp chỉ hiện khi `xh_is_dev()`; ngoài ra chỉ `publish`.
- EN/JP trống: tiêu đề/địa điểm dùng VI; **câu chuyện ẩn**.
- Alt: `{tiêu đề} · {thể loại} · Xuân Hào` (+ ` · n/tổng` cho ảnh trong album), theo ngôn ngữ trang.
- Ảnh thu nhỏ WebP, cỡ `xh-800`, `xh-1600` (đã có trong `inc/portfolio.php`).
- Nút đặt lịch album → dịch vụ `photo`.
- Không có git: "commit" = cập nhật README theme ở cuối.
- Kiểm bằng WP-CLI: `powershell -NoProfile -ExecutionPolicy Bypass -File <scratchpad>/wp.ps1 eval-file <file.php>`; trang bằng `curl http://xuanhao.local/...`.

## Review Focus
1. Album không có ảnh nào → lưới bỏ qua album đó, trang album vẫn mở (không lỗi), không chia cho 0.
2. Ảnh trong album đã bị xoá khỏi Thư viện Media → bỏ qua ảnh đó, không lỗi, bìa rơi về ảnh còn lại đầu tiên.
3. Slug không tồn tại hoặc album Nháp (không dev) → trả 404 (mã 404, trang 404 sẵn có).
4. Thể loại bị xoá trong khi còn album → album vẫn hiện, nhãn thể loại để trống, không lỗi.
5. Tiêu đề có `&`, dấu ngoặc kép, tiếng Nhật → HTML hợp lệ (`xh_text` cho chữ, `esc_attr` cho thuộc tính), JSON-LD hợp lệ.

---

### Task 1: Dữ liệu + trang quản trị (inc/album.php)

**Files:**
- Create: `inc/album.php`; Modify: `functions.php` (require), `inc/portfolio.php` (bỏ trang admin option cũ + `xh_pf_items`/`xh_pf_data_script`; giữ cỡ ảnh, filter WebP, `xh_pf_exif`).
- Test: `<scratchpad>/t-album.php`

**Interfaces — Produces:**
- `xh_pf_cats(): WP_Term[]` (theo term meta `order` tăng dần) · `xh_pf_cat_name(WP_Term $t): string` (theo `xh_lang()`, rơi về tên VI)
- `xh_albums(): WP_Post[]` (publish; + draft nếu `xh_is_dev()`; `featured` trước, rồi meta `date` giảm dần)
- `xh_album_photos(int $id): array` mỗi phần tử `['id'=>int,'src'=>string,'full'=>string,'w'=>int,'h'=>int,'meta'=>string,'alt'=>string]` (bỏ ID không còn)
- `xh_album_cover(int $id): ?array` (một phần tử như trên; `cover` meta nếu còn trong album, không thì ảnh đầu; null nếu rỗng)
- `xh_album_title(int $id): string`, `xh_album_place(int $id): string`, `xh_album_story(int $id): string` ('' ở EN/JA khi chưa dịch), `xh_album_cat(int $id): ?WP_Term`
- Post meta: `photos` (int[]), `cover` (int), `featured` ('1'|''), `date` (Y-m-d), `title_en/ja`, `place_vi/en/ja`, `story_vi/en/ja`; attachment meta `xh_meta`, `xh_src_legacy` (Task 5). Term meta `name_en`, `name_ja`, `order`.

- [ ] **Step 1: Test** — `t-album.php` tạo term "Test cat" (name_en "Test EN"), album nháp có 2 ảnh (sideload 1 JPG có EXIF + 1 webp), rồi in: `count(xh_album_photos($id))===2`, `xh_album_cover($id)['id']===` ảnh đầu, sau `update_post_meta($id,'cover',$id2)` → bìa = ảnh 2; xoá ảnh 2 khỏi Media → `count===1` và bìa = ảnh 1; album 0 ảnh → `xh_album_cover===null`; `xh_album_story` ở lang `en` khi story_en trống === ''. Cuối file dọn sạch (xoá term, album, ảnh).
- [ ] **Step 2:** Chạy → lỗi "Call to undefined function".
- [ ] **Step 3: Viết `inc/album.php`**: đăng ký taxonomy (`show_ui`, `show_admin_column`, `hierarchical`=false, `public`=false, `rewrite`=false) và CPT (`public`=true, `rewrite`=false — URL do routing tự làm, `supports` title, menu "Portfolio" icon `dashicons-format-gallery`, submenu Thể loại); màn hình thể loại có ô name_en/name_ja/order; metabox "Thông tin" (thể loại 1 lựa chọn dạng select, ngày, nổi bật), bảng VI/EN/JP (tiêu đề EN/JP, địa điểm, câu chuyện) + ghi chú "EN/JP để trống: tiêu đề hiện tiếng Việt, câu chuyện ẩn"; metabox "Ảnh": nút + vùng thả file dùng `wp.media` uploader (`wp.Uploader`/`plupload` với dropzone là metabox), lưới sortable, ★ bìa, ×, ô thông số (placeholder = EXIF); lưu `photos` JSON → int[]; `date` trống thì = ngày chụp sớm nhất (`image_meta.created_timestamp`). Cột danh sách: bìa nhỏ, thể loại, số ảnh, ngày. Thêm link vào `xh_dashboard_links`. Seed 7 term (slug/VI/EN/JA/order): portrait Chân dung Portrait ポートレート 1 · kids Trẻ em Kids キッズ 2 · product Sản phẩm Product 商品 3 · food Ẩm thực Food 料理 4 · interior Nội thất Interior インテリア 5 · wedding Cưới Wedding ウェディング 6 · event Sự kiện Event イベント 7 (chạy một lần khi chưa có term nào).
- [ ] **Step 4:** Chạy test → tất cả dòng OK; `php -l` sạch; render metabox qua `wp eval-file` không lỗi.

### Task 2: Đường dẫn + trang album

**Files:** Modify `inc/routing.php`, `inc/i18n.php` (`$dir` cho album = `portfolio/<slug>/`), `vite.config.js` (entry `src/album.js`); Create `templates/album.php`, `src/album.js`, `src/styles/album.css`; Modify `src/sections/contact.js` (đọc `?dv=photo` khi vào `#lien-he` → `bookPlan('photo')`).

**Interfaces:** Consumes Task 1 helpers. Produces query var `xh_album` (slug); hàm `xh_album_by_slug(string $slug): ?WP_Post` (tôn trọng quy tắc Nháp/dev). Luật: `^(?:(en|ja)/)?portfolio/([^/]+)/?$` → `index.php?xh_album=$matches[2]&xh_lang=$matches[1]`.

- [ ] **Step 1: Test** — tạo album đã Đăng 3 ảnh slug `test-album`; `curl` `/portfolio/test-album/`, `/en/…`, `/ja/…` → HTTP 200, có `<title>` chứa tiêu đề, `<link rel="canonical" href="https://xuanhaophoto.com/en/portfolio/test-album/">` ở bản en, 3 `<img`, alt dạng `… · 1/3`; `/portfolio/khong-co/` → 404; chuyển album sang Nháp → 404 (dev tắt); story_en trống → bản en không có `album__story`; đổi tiêu đề thành `Minh & Lan "Hội An" 東京` → trang 200, `<h1>` hiện đúng chữ, JSON-LD `json_decode` được.
- [ ] **Step 2:** Chạy → 404 ở mọi URL.
- [ ] **Step 3: Viết template + JS/CSS** theo spec 5.4: bìa tràn màn hình (`.al-hero`, `data-dark`, ảnh bìa `fetchpriority="high"`), dòng mono `THỂ LOẠI · dd.mm.yyyy · ĐỊA ĐIỂM · N ẢNH`, nút "← Portfolio" (`data-l href="/portfolio/"`), câu chuyện, lưới `<div class="al-grid">` chứa `<button class="pf-item" data-i><img src w h alt loading=lazy></button>` (HTML đầy đủ), `<script id="al-data" type="application/json">` mảng `{src,full,alt,cat,meta}` cho `pfbox`; album tiếp theo (vòng lại đầu theo `xh_albums()`); nút `href="/?dv=photo#lien-he"` (`data-l`). Head: title/description/canonical/hreflang/og:image/JSON-LD `ImageGallery`, `xh_vite_css('src/album.js')`. `src/album.js`: dùng lại cách xếp hàng justified của `src/portfolio.js` (tách hàm `justify(items, width, rowH, gap)` ra `src/core/justify.js`, cả hai trang dùng), chiều cao hàng 320/200px (≥/< 768px), khe 8px; `createPfbox` để mở ảnh; hiệu ứng vào khung bằng `data-rise`; nền `.pf-ambient` như Portfolio.
- [ ] **Step 4:** Chạy test → đạt; mở trình duyệt `/portfolio/test-album/` desktop + mobile: không lỗi console, hàng ảnh khít, bấm ảnh mở pfbox; nút đặt lịch về trang chủ, form đã chọn "Chụp ảnh".

### Task 3: Trang /portfolio/ thành lưới album

**Files:** Modify `templates/portfolio.php` (thân: thanh lọc + lưới thẻ album do PHP in, bỏ `xh_pf_data_script`), `src/portfolio.js` (lọc thẻ theo `data-cat`, đếm, viên trượt; rê chuột đổi bìa qua tối đa 4 ảnh `data-peek` crossfade ~0.9s/ảnh; tắt trên `(hover: none)`; ánh màu theo bìa), `src/styles/portfolio.css`.

**Interfaces:** Consumes `xh_pf_cats`, `xh_albums`, `xh_album_cover`, `xh_album_photos`, `xh_pf_cat_name`. Thẻ: `<a class="al-card[ al-card--big]" data-cat="<slug>" data-l href="/portfolio/<slug>/" data-peek="url1|url2|url3">` + `<img>` bìa (`xh-800`, thẻ lớn `xh-1600`) + tiêu đề + mono `THỂ LOẠI · N ẢNH · YYYY`.

- [ ] **Step 1: Test** — với album test Task 2 (nổi bật) + 1 album thường: `curl /portfolio/` có 2 `al-card`, thẻ đầu có `al-card--big`, nút lọc chỉ có thể loại có album; album 0 ảnh không có thẻ; `/en/portfolio/` nhãn thể loại tiếng Anh; xoá thể loại của album thường → `/portfolio/` vẫn 200, thẻ vẫn có, nhãn thể loại trống.
- [ ] **Step 2:** Chạy → chưa có `al-card`.
- [ ] **Step 3:** Viết theo spec 5.3: lưới 3/2/1 cột (≥1024 / ≥640 / nhỏ hơn), thẻ thường bìa 4:5 `object-fit: cover`, thẻ lớn chiếm 2×2; giữ hero, `.pf-ambient`, `.pf-beams`, CTA cuối.
- [ ] **Step 4:** Test đạt; trình duyệt desktop + mobile: lọc chạy, rê chuột đổi bìa, không lỗi console; `cmp.mjs --build` các trang khác vẫn GIỐNG.

### Task 4: Chuyển 167 ảnh cũ thành album nháp

**Files:** Create `<scratchpad>/migrate-albums.mjs` (node: đọc `DateTimeOriginal` file gốc `../Source/portfolio/<cat>/` bằng `exifr` của `../xuanhao-landing/node_modules`, khớp với ảnh webp theo cách đặt tên của `xuanhao-landing/scripts/portfolio.mjs` → ghi `albums-plan.json`) và `<scratchpad>/migrate-albums.php` (WP-CLI: sideload `public/img/portfolio/<cat>/<base>-1600.webp`, meta `xh_meta` = meta cũ, `xh_src_legacy` = đường dẫn cũ để không nhập trùng; tạo album Nháp).

- [ ] **Step 1:** Chạy node → in số nhóm mỗi thể loại; tổng ảnh = 167.
- [ ] **Step 2:** Quy tắc gom: cùng thể loại + cùng ngày chụp → một album; không có ngày → gom theo tiền tố tên file (bỏ số cuối) → còn lẻ thì vào album "{Thể loại} · Khác". Tên nháp `{Thể loại} · dd.mm.yyyy`, `date` = ngày đó. Ảnh `portrait-1600.webp` (Kaho) đứng đầu và là bìa album của nó; album đó `featured`.
- [ ] **Step 3:** Chạy PHP → in số album, tổng ảnh 167; chạy lần 2 → "0 ảnh mới".
- [ ] **Step 4:** Đặt tên + Đăng 2 album (album Kaho: "Kaho · Chân dung"; 1 album Sản phẩm lớn nhất) để trang không trống; báo anh danh sách album nháp.
- [ ] **Step 5:** Xoá option `xh_portfolio` cũ.

### Task 5: Sitemap động

**Files:** Create `inc/sitemap.php`; xoá bản chép `app/public/sitemap.xml` trên máy (nguồn `public/sitemap.xml` giữ làm tư liệu, ghi chú README: KHÔNG up file tĩnh này nữa).

- [ ] **Step 1: Test** — `curl /sitemap.xml` → `Content-Type: application/xml`, có `<loc>https://xuanhaophoto.com/portfolio/<slug-đã-đăng>/</loc>` + `xhtml:link hreflang="en"`, không có album Nháp, vẫn có 9 URL cũ (lấy danh sách từ `public/sitemap.xml`); `/wp-sitemap.xml` → 404.
- [ ] **Step 2:** Viết: luật `^sitemap\.xml$` → `xh_sitemap=1`, in XML; `add_filter('wp_sitemaps_enabled','__return_false')`.
- [ ] **Step 3:** Test đạt.

### Task 6: Kiểm tra cuối + bàn giao
- [ ] `cmp.mjs --build`: `/`, `/about/` × 3 ngôn ngữ GIỐNG; 404 ok.
- [ ] Trình duyệt: `/portfolio/`, 2 album đã Đăng × VI/EN/JA, khổ 375px; console sạch; ảnh không hỏng.
- [ ] Thử trong admin (qua `wp eval-file` render metabox) không lỗi; log PHP không lỗi mới.
- [ ] Cập nhật `README.md` theme + bộ nhớ; báo anh.
