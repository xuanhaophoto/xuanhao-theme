<?php
// Theme Xuân Hào — giao diện chuyển nguyên từ xuanhao-landing.
if (!defined('ABSPATH')) exit;

require __DIR__ . '/inc/vite.php';     // nạp CSS/JS do Vite đóng gói (dev / bản build)
require __DIR__ . '/inc/i18n.php';     // VI gốc → EN/JA bằng từ điển i18n/*.json
require __DIR__ . '/inc/routing.php';  // đường dẫn /, /en/, /ja/, /about/, /portfolio/…
require __DIR__ . '/inc/parts.php';    // menu + footer dùng chung
require __DIR__ . '/inc/cleanup.php';  // bỏ những thứ WordPress tự chèn làm lệch giao diện
require __DIR__ . '/inc/admin.php';    // trang quản trị: logo, màu, menu gọn
require __DIR__ . '/inc/settings.php'; // Thông tin chung (liên hệ, mạng xã hội, con số)
require __DIR__ . '/inc/pricing.php';  // Bảng giá
require __DIR__ . '/inc/reviews.php';  // Cảm nhận khách hàng
require __DIR__ . '/inc/portfolio.php'; // cỡ ảnh + EXIF
require __DIR__ . '/inc/album.php';    // Portfolio dạng album + thể loại
require __DIR__ . '/inc/pf-sync.php';  // Album → Đồng bộ từ máy (đưa thay đổi Portfolio lên host, không chép database)
require __DIR__ . '/inc/resources.php'; // Tài nguyên: preset, font, brush… chia sẻ
require __DIR__ . '/inc/podcast.php';  // Podcast: từng tập + trang /podcast/
require __DIR__ . '/inc/seo.php';      // thẻ chia sẻ, dữ liệu có cấu trúc, chặn trang rác
require __DIR__ . '/inc/security.php'; // bịt cửa mặc định WordPress, chống dò mật khẩu
require __DIR__ . '/inc/sitemap.php';  // /sitemap.xml tự động
require __DIR__ . '/inc/leads.php';    // Khách đặt lịch (form)
require __DIR__ . '/inc/gallery.php';  // Giao ảnh: khách chọn + tải ảnh bản web

add_action('after_setup_theme', function () {
  add_theme_support('post-thumbnails');
  add_theme_support('html5', ['search-form', 'gallery', 'caption', 'style', 'script']);
});
