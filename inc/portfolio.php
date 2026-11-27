<?php
// Ảnh Portfolio: cỡ ảnh 800/1600 (WebP) + đọc thông số EXIF. Album, thể loại, trang quản trị: inc/album.php
if (!defined('ABSPATH')) exit;

add_action('after_setup_theme', function () {
  add_image_size('xh-800', 800, 0);
  add_image_size('xh-1600', 1600, 0);
  add_image_size('xh-2560', 2560, 0); // ảnh bìa tràn màn hình (màn hình lớn)
});
add_filter('big_image_size_threshold', '__return_false'); // ảnh gốc đã chuẩn bị sẵn (rộng ≤ 2560): WP không tạo bản -scaled
// Ảnh JPG/PNG up lên: các bản thu nhỏ lưu dạng WebP (nhẹ hơn, giống ảnh cũ); file gốc giữ nguyên
add_filter('image_editor_output_format', fn($f) => array_merge($f, ['image/jpeg' => 'image/webp', 'image/png' => 'image/webp']));
add_filter('wp_editor_set_quality', fn($q, $mime) => $mime === 'image/webp' ? 84 : $q, 10, 2);

function xh_pf_exif(int $id): string {
  $m = wp_get_attachment_metadata($id)['image_meta'] ?? [];
  if (empty($m['iso'])) return '';
  $s = (float) ($m['shutter_speed'] ?? 0);
  $ss = $s >= 1 ? rtrim(rtrim(number_format($s, 1, '.', ''), '0'), '.') . 's' : ($s > 0 ? '1/' . round(1 / $s) : '');
  $f = rtrim(rtrim(number_format((float) ($m['aperture'] ?? 0), 1, '.', ''), '0'), '.');
  return implode(' · ', array_filter(['ISO ' . $m['iso'], $ss, $f ? "f/$f" : '', !empty($m['focal_length']) ? round((float) $m['focal_length']) . 'mm' : '']));
}
