# Portfolio dạng Album — bản thiết kế

Ngày: 2026-11-26 · Theme: `xuanhao-theme` (WordPress, chạy ở LocalWP `xuanhao.local`) · Người duyệt: anh Hào

## 1. Mục đích và lý do

Anh Hào muốn Portfolio chuyển từ "một lưới tất cả ảnh" sang **album theo từng buổi chụp, kiểu Flickr**: mỗi album có ảnh bìa, tiêu đề, trang riêng. Anh tự thêm/sửa/xoá **thể loại** và **album** trong trang quản trị, thêm ảnh nhanh (kéo thả cả loạt), không phải gõ tay thông số EXIF hay chữ mô tả ảnh.

Lý do: (1) anh tự đăng bài, không phải nhờ sửa code; (2) mỗi album là một trang riêng → Google lập chỉ mục từng buổi chụp (SEO); (3) gửi link một album cho khách xem.

Trang album dùng để **xem một buổi chụp như xem phim ngắn**: ảnh là chính, chữ chỉ 2–3 câu, cuối trang mời đặt lịch nhẹ nhàng. Anh giao toàn quyền thiết kế cho Maika ("thiết kế thật đẹp").

## 2. Mục tiêu / Không làm / Điều tuyệt đối tránh

**Mục tiêu**
- Thể loại ảnh do anh quản lý (thêm/sửa/xoá/đổi thứ tự, tên VI/EN/JP).
- Album: tiêu đề, thể loại, địa điểm, ngày chụp, câu chuyện ngắn, ảnh bìa, danh sách ảnh có thứ tự.
- Trang `/portfolio/` = lưới album + lọc theo thể loại. Trang `/portfolio/<album>/` = trang album. Đủ `/en/…`, `/ja/…`.
- Thêm ảnh: kéo thả nhiều file (cả thư mục) vào thẳng màn hình album; kéo thả để xếp; ★ chọn bìa.
- EXIF (ISO · tốc độ · khẩu · tiêu cự) và ngày chụp tự đọc từ ảnh; alt tự ghép.
- 167 ảnh hiện có được đưa vào và gom thành album nháp theo buổi chụp.
- Sitemap tự có album mới.

**Không làm lần này**
- Album riêng tư có mật khẩu (giao ảnh cho khách) — để sau.
- Dịch tự động bằng dịch vụ trả phí; alt do AI viết — anh không muốn tốn tiền.
- Cửa hàng Preset — giai đoạn sau, sẽ dùng lại khung này.

**Tuyệt đối tránh (anh đã thử và không thích)**: nền Portfolio sáng có lưới, nét vẽ đồ xem ảnh, vòng ống kính, chữ thể loại viền rỗng, parallax ảnh, trợ lực cuộn (snap). Không làm vỡ giao diện các trang khác; không dùng plugin gallery.

## 3. Ràng buộc

- Giữ tinh thần trang Portfolio hiện tại: nền tối "phòng chiếu" (`data-dark`), mảng màu loang theo ảnh (`.pf-ambient`), ánh màu quanh ảnh khi rê chuột, khung xem lớn + filmstrip (`src/core/pfbox.js`), con trỏ AF, motion `data-rise`, font và token màu hiện có (`src/styles/tokens.css`).
- Đa ngôn ngữ theo cách theme đang làm: chữ cố định viết tiếng Việt trong template, EN/JA dịch lúc trả trang bằng `i18n/*.json`; nội dung anh nhập có ô VI/EN/JP cạnh nhau (`XH_LANGS`, `xh_meta_lang`).
- **Quy tắc khi chỉ có tiếng Việt**: ở bản EN/JP, tiêu đề album hiện tiếng Việt; **đoạn câu chuyện tự ẩn** nếu ô EN/JP trống. Tên thể loại Maika dịch sẵn khi tạo. Màn hình quản trị ghi rõ quy tắc này.
- Không plugin mới; host Mắt Bão PHP 8.4, LiteSpeed; trên máy PHP 8.4.4, GD (có WebP).
- Ảnh thu nhỏ lưu WebP (đã có filter trong `inc/portfolio.php`), cỡ `xh-800`, `xh-1600`.
- Không có bước thanh toán/tài khoản nào cần anh tạo.

## 4. Các cách đã cân nhắc

| Cách | Được | Mất | Chọn |
|---|---|---|---|
| **A. Album = loại nội dung WordPress + thể loại = taxonomy, trang do PHP tạo** | Mỗi album có link riêng, Google đọc được; trang quản trị chuẩn WordPress; dùng lại cho Preset | Phải làm template mới | ✅ |
| B. Giữ một khối dữ liệu JSON, JavaScript vẽ album | Ít việc | Album không có link riêng, SEO kém | ✗ |
| C. Plugin gallery (Envira, NextGEN…) | Nhanh | Vỡ thiết kế, nặng, phụ thuộc plugin | ✗ |

Anh giao Maika chọn → **A**.

## 5. Thiết kế

### 5.1 Dữ liệu
- **Taxonomy `xh_pf_cat`** (thể loại): tên VI = tên term; term meta `name_en`, `name_ja`, `order` (số). Slug dùng cho lọc. Tạo sẵn 7 thể loại hiện có: portrait/Chân dung, kids/Trẻ em, product/Sản phẩm, food/Ẩm thực, interior/Nội thất, wedding/Cưới, event/Sự kiện (tên EN/JP lấy theo nhãn đang dùng trong `src/portfolio.js` và từ điển).
- **Post type `xh_album`**, public, slug `/portfolio/<slug>/`: tiêu đề VI = post title; meta `title_en`, `title_ja`, `story_vi/en/ja`, `place_vi/en/ja`, `date` (Y-m-d; tự điền = ngày chụp sớm nhất trong EXIF nếu trống), `photos` (mảng ID ảnh theo thứ tự), `cover` (ID; trống = ảnh đầu), `featured` (bool — album "nổi bật" được ô to trên lưới). Thứ tự album trên lưới: `featured` trước, rồi ngày chụp mới → cũ.
- Mỗi ảnh là attachment trong Thư viện Media; meta `xh_meta` (thông số tự nhập, ghi đè EXIF nếu có). Thông số hiển thị = `xh_meta` ‖ EXIF (`xh_pf_exif`, đã có).
- **Alt tự ghép**: `{tiêu đề album theo ngôn ngữ} · {tên thể loại theo ngôn ngữ} · Xuân Hào` (+ ` · {n}/{tổng}` cho từng ảnh trong album).
- Option `xh_portfolio` cũ và `src/data/portfolio.json` không còn dùng sau khi chuyển (giữ file gốc làm tư liệu).

### 5.2 Đường dẫn
- `/portfolio/`, `/en/portfolio/`, `/ja/portfolio/` → lưới album (template hiện có `templates/portfolio.php`, sửa phần thân).
- `/portfolio/<slug>/` (+ `/en/`, `/ja/`) → `templates/album.php`. Thêm luật vào `inc/routing.php` (và luật tự lành).
- Lọc theo thể loại trên lưới bằng JS (không cần URL riêng cho thể loại lần này).
- Album nháp/không tồn tại → trang 404 hiện có.

### 5.3 Trang `/portfolio/` — lưới album
- Giữ nguyên phần đầu (ảnh bìa lớn, tiêu đề, câu dẫn) và nền phòng chiếu.
- Thanh lọc: `Tất cả` + các thể loại có album (số album nhỏ bên cạnh, kiểu `<sup>` như hiện tại), viên trượt `.pf-filter__pill` như cũ.
- Lưới: album nổi bật chiếm ô 2×2 (bìa ngang), các album khác ô bìa dọc 4:5; 3 cột desktop, 2 cột tablet, 1 cột điện thoại.
- Thẻ album: ảnh bìa; dưới là tiêu đề + dòng thông số kiểu màn máy ảnh (`font-mono`): `THỂ LOẠI · 24 ẢNH · 2025`. Rê chuột: bìa đổi lần lượt qua 3–4 ảnh trong album (crossfade chậm), ánh màu loang theo ảnh như hiện tại. Điện thoại: không đổi ảnh (chế độ nhẹ như đã làm).
- Ảnh vào khung khi cuộn bằng `data-rise` sẵn có. Không parallax.
- Cuối lưới: CTA hiện có ("Xem bảng giá & đặt lịch").

### 5.4 Trang album
1. **Bìa tràn màn hình** (ảnh bìa, lớp tối dịu), tiêu đề lớn, dòng thông số mono: `CHÂN DUNG · 12.03.2025 · ĐÀ LẠT · 24 ẢNH`; nút mũi tên xuống. Nút "← Portfolio" nhỏ góc trên.
2. **Câu chuyện**: 2–3 câu, cột hẹp, căn giữa (ẩn ở EN/JP nếu chưa dịch).
3. **Lưới ảnh kiểu Flickr (justified rows)**: mỗi hàng cao bằng nhau, ảnh giữ đúng tỷ lệ, không cắt; chiều cao hàng ~ 320px desktop / 200px điện thoại; khe 8px. Tính bằng JS theo `w/h` có sẵn trong HTML (HTML vẫn có đủ `<img>` cho Google và khi chưa chạy JS).
4. Bấm ảnh → `pfbox` (khung xem lớn + filmstrip + thông số) như hiện tại.
5. **Album tiếp theo**: dải ảnh bìa lớn của album kế (cùng thứ tự lưới, vòng lại đầu), tiêu đề + "Album tiếp theo →".
6. **Lời mời**: nút "Đặt lịch chụp như thế này" → `/#lien-he`, tự chọn dịch vụ Chụp ảnh.
- SEO: `<title>`, description (câu chuyện hoặc mẫu tự ghép), canonical, hreflang VI/EN/JP, og:image = bìa, JSON-LD `ImageGallery`.

### 5.5 Trang quản trị
- Menu **Portfolio** gồm: *Album* (danh sách: ảnh bìa nhỏ, tiêu đề, thể loại, số ảnh, ngày), *Thêm album*, *Thể loại*.
- **Màn hình album**: tiêu đề (VI); hộp "Thông tin": thể loại (chọn 1), ngày chụp, nổi bật; bảng VI/EN/JP cho tiêu đề, địa điểm, câu chuyện, có ghi chú quy tắc ẩn/hiện; hộp **Ảnh**: vùng kéo thả file (dùng uploader của WordPress, nhiều file một lúc), lưới ảnh kéo thả thứ tự, ★ chọn bìa, × bỏ ảnh, ô thông số nhỏ (chữ mờ = EXIF).
- **Màn hình thể loại**: tên VI/EN/JP, thứ tự.
- Trang mục "Portfolio" cũ (option) bỏ đi.

### 5.6 Chuyển 167 ảnh cũ
- Đưa 167 file `public/img/portfolio/<cat>/*-1600.webp` vào Thư viện Media (giữ thông số `meta` cũ thành `xh_meta`).
- Gom album nháp: trong mỗi thể loại, nhóm ảnh cùng ngày chụp (đọc `DateTimeOriginal` từ file gốc `../Source/portfolio/<cat>/`; ảnh không có ngày → nhóm theo tên file gần nhau / "Khác"). Tên album nháp: `{Thể loại} · {dd.mm.yyyy}`, trạng thái **Nháp** để anh đặt tên rồi Đăng. Ảnh Kaho (`portrait-*.webp`) đứng đầu album của nó và làm bìa.
- Trong lúc tất cả album còn Nháp, trang `/portfolio/` vẫn phải đẹp: hiện album Nháp khi xem dev; bản build hiện các album đã Đăng (sau khi chuyển, Maika để sẵn 1–2 album đã đặt tên để trang không trống — anh duyệt).

### 5.7 Sitemap
- `sitemap.xml` tĩnh thay bằng sitemap do theme tạo (cùng đường dẫn `/sitemap.xml`), gồm các trang hiện có + album đã đăng, có hreflang. Tắt sitemap mặc định của WordPress.

## 5.8 Các quyết định Maika tự chốt (sau bước đọc thử)
- **Một slug cho cả 3 ngôn ngữ**: `/portfolio/<slug>/`, `/en/portfolio/<slug>/`, `/ja/portfolio/<slug>/` (slug lấy từ tiêu đề tiếng Việt, không dấu).
- **"Xem dev"** = như cả theme đang làm: `xh_is_dev()` (Vite dev đang chạy, file `hot` còn mới). Khi đó trang hiện cả album Nháp; ngoài ra chỉ album đã Đăng. Không dựa vào đăng nhập.
- **"Bản build"** chỉ là CSS/JS do Vite đóng gói; mọi trang vẫn do PHP tạo lúc có người mở. Không có trang tĩnh nào.
- **Chuyển 167 ảnh**: một lần, bằng script WP-CLI trên máy (LocalWP), chạy lại không tạo trùng (đánh dấu ảnh đã nhập bằng meta đường dẫn cũ). Lên host: chép nguyên database + thư mục uploads từ máy lên (plugin chuyển web, như kế hoạch chung), không chạy lại script trên host.
- **Nút đặt lịch** ở mọi album chọn sẵn dịch vụ **Chụp ảnh** (Portfolio chỉ có ảnh; form có 3 dịch vụ Chụp ảnh / Quay phim / Website).
- **Khung xem lớn `pfbox`** đang nhận mảng ảnh `{src, full, alt, cat, meta}` từ JS → trang album đọc dữ liệu ảnh từ thuộc tính trên `<img>`/JSON nhỏ trong trang rồi đưa vào, không phải sửa `pfbox`.

## 6. Để người làm tự quyết
- Chi tiết thời gian/đường cong chuyển động, khoảng cách, cỡ chữ (theo token hiện có).
- Cách tính hàng justified, ngưỡng chiều cao.
- Cấu trúc file `inc/`/`src/` mới, tên hàm.
- Cách gom nhóm khi thiếu ngày chụp.

## 7. Kiểm tra trước khi báo anh
- Trang chủ, About và 404 vẫn khớp bản cũ (script so sánh).
- `/portfolio/` và trang album chạy cả 3 ngôn ngữ, không lỗi console, không ảnh hỏng; xem trên khổ điện thoại.
- Thử: tạo thể loại, tạo album, kéo thả ảnh, đổi bìa, Đăng/Nháp, EN trống → câu chuyện ẩn.
