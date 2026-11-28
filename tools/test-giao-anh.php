<?php
// Kiểm tự động phần "Giao ảnh". Chạy: wp eval-file tools/test-giao-anh.php  (xem lệnh WP-CLI trong skill lam-web-xuan-hao, mục 1)
// In PASS/FAIL từng ý, cuối cùng báo tổng. Tự dọn dữ liệu thử.
if (!defined('ABSPATH')) exit;

$fails = 0;
function t(string $name, bool $ok): void { global $fails; echo ($ok ? 'PASS ' : 'FAIL ') . $name . "\n"; if (!$ok) $fails++; }

$token = 'testtoken001';
$dir = ABSPATH . 'giao-anh/' . $token;
@mkdir("$dir/v", 0775, true); @mkdir("$dir/t", 0775, true);
foreach (['IMG_10.jpg', 'IMG_2.jpg', 'Ảnh 01.jpg', 'img_1.JPG'] as $f) { file_put_contents("$dir/v/$f", 'x'); file_put_contents("$dir/t/$f", 'x'); }
file_put_contents("$dir/v/.htaccess", 'x');
file_put_contents("$dir/v/ghi-chu.txt", 'x');

$id = wp_insert_post(['post_type' => 'xh_gallery', 'post_status' => 'publish', 'post_title' => 'Khách thử']);
update_post_meta($id, 'token', $token);
update_post_meta($id, 'quota', 2);
update_post_meta($id, 'allow_dl', '1');

// --- Việc 1: loại nội dung + hàm lõi ---
t('xh_gallery_by_token đúng mã', ($p = xh_gallery_by_token($token)) && $p->ID === $id);
t('xh_gallery_by_token sai mã = null', xh_gallery_by_token('khongcomanay') === null);
t('xh_gallery_by_token mã sai định dạng (../) = null', xh_gallery_by_token('../../wp-conf') === null);
update_post_meta($id, 'expires', date('Y-m-d', strtotime('-1 day')));
t('hết hạn = null', xh_gallery_by_token($token) === null);
update_post_meta($id, 'expires', date('Y-m-d', strtotime('+3 day')));
t('còn hạn = có', xh_gallery_by_token($token) !== null);
delete_post_meta($id, 'expires');
t('xh_gallery_photos sắp tự nhiên, chỉ .jpg', xh_gallery_photos($token) === ['Ảnh 01.jpg', 'img_1.JPG', 'IMG_2.jpg', 'IMG_10.jpg'] || xh_gallery_photos($token) === ['img_1.JPG', 'IMG_2.jpg', 'IMG_10.jpg', 'Ảnh 01.jpg']);
t('xh_gallery_photos không có .htaccess/.txt', !in_array('.htaccess', xh_gallery_photos($token), true) && !in_array('ghi-chu.txt', xh_gallery_photos($token), true));
t('xh_gallery_picks mặc định = []', xh_gallery_picks($id) === []);

// --- dọn ---
wp_delete_post($id, true);
foreach (glob("$dir/{v,t}/{*,.*}", GLOB_BRACE) ?: [] as $f) if (is_file($f)) @unlink($f);
@rmdir("$dir/v"); @rmdir("$dir/t"); @rmdir($dir);

echo $fails ? "\n$fails LỖI\n" : "\nTẤT CẢ ĐẠT\n";
