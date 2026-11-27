# Tài nguyên — kế hoạch làm

> Làm thẳng trong phiên (anh Hào không dùng trợ lý con). Spec: `docs/superpowers/specs/2026-11-26-tai-nguyen-design.md`.

**Mục tiêu:** cửa hàng chia sẻ `/tai-nguyen/` (lưới 3 cột) + trang món `/tai-nguyen/<slug>/`, quản trị tự đăng.
**Cách làm:** chép mẫu Portfolio album: `inc/resources.php` (post type + 2 taxonomy + hộp nhập), `templates/resources.php` + `templates/resource.php`, `src/resources.js` + `src/styles/resources.css` (một entry Vite cho cả 2 trang), khung tối `core/pfshell.js`, lightbox `core/pfbox.js`.

## Ràng buộc chung
- Không plugin. PHP 8.4. Chữ tĩnh tiếng Việt trong template → EN/JA qua `i18n/*.json`. Ô quản trị EN/JP: tiêu đề trống → VI; mô tả trống → ẩn.
- Nháp chỉ hiện khi `xh_is_dev()`; ngoài ra 404. Giá trống/0 → "FREE".
- Không đụng phần khác ngoài: `functions.php` (require), `inc/routing.php` (luật đường dẫn), `inc/i18n.php` (`$dir` cho trang món), `inc/sitemap.php`, `parts/header.html` (mục menu cuối), `vite.config.js` (entry), `i18n/*.json` (câu mới).

## Cần soi kỹ
1. Món không có file lẫn link → không hiện nút Tải, hiện "Đang cập nhật".
2. Món có giá, link mua trống → nút Mua mở `https://zalo.me/<zalo>`.
3. Ảnh đại diện bị xoá khỏi Thư viện → thẻ vẫn hiện (khung trống), không lỗi PHP.
4. Đường dẫn `/tai-nguyen/<slug>/tai/` của món Nháp/không có file → 404, không lộ file.
5. Tên dài + tag nhiều trên thẻ 3 cột → xuống dòng gọn, không tràn.

## Việc
1. **Quản trị** `inc/resources.php`: `xh_res`, `xh_res_type` (Preset, Font, Brush, Phần mềm, LUT), `xh_res_app` (Lightroom/LR, Photoshop/PS, Premiere/PR, After Effects/AE, DaVinci/DR, Camera Raw/ACR) với meta `name_en`, `name_ja`, `short`, `order`. Meta món: `price`, `file` (attachment id), `link`, `buy`, `source`, `source_url`, `gallery` (ids), `title_en/ja`, `desc_vi/en/ja`, `dl` (lượt tải). Ảnh đại diện = featured image. Kiểm: tạo món trong quản trị, lưu đủ ô.
2. **Đường dẫn + sitemap + menu**: `/(en|ja/)tai-nguyen/`, `/tai-nguyen/<slug>/`, `/tai-nguyen/<slug>/tai/` (đếm +1 rồi 302 sang file/link). Menu "Tài nguyên"/Resources cuối, mobile 08. Kiểm: curl 200/404/302.
3. **Trang danh sách + trang món** (template, JS, CSS), câu dịch EN/JA. Kiểm: curl HTML đủ thẻ, 3 ngôn ngữ.
4. **3 món mẫu Nháp**, `npm run build`, kiểm http://xuanhao.local (dev cho Nháp), 1 ảnh chụp cho anh.
