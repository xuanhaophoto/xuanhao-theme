<?php
// Kiểm tự động phần "Giao ảnh". Chạy: wp eval-file tools/test-giao-anh.php  (xem lệnh WP-CLI trong skill lam-web-xuan-hao, mục 1)
// In PASS/FAIL từng ý, cuối cùng báo tổng. Tự dọn dữ liệu thử.
if (!defined('ABSPATH')) exit;

$GLOBALS['xh_fails'] = 0; // wp eval-file chạy trong hàm → biến "toàn cục" phải qua $GLOBALS
function t(string $name, bool $ok): void { echo ($ok ? 'PASS ' : 'FAIL ') . $name . "\n"; if (!$ok) $GLOBALS['xh_fails']++; }

$token = 'testtoken001';
$dir = ABSPATH . 'anh-giao/' . $token;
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

// --- Việc 4: lưu nháp + gửi (phía máy chủ) ---
$g = get_post($id);
$r = xh_gallery_save_picks($g, ['IMG_2.jpg' => 'làm da mịn']);
t('lưu picks hợp lệ', is_array($r) && $r['count'] === 1 && xh_gallery_picks($id) === ['IMG_2.jpg' => 'làm da mịn']);
t('tên lạ ../../wp-config.php → 400', ($e = xh_gallery_save_picks($g, ['../../wp-config.php' => ''])) instanceof WP_Error && $e->get_error_data()['status'] === 400);
t('khác hoa/thường img_1.jpg → 400', xh_gallery_save_picks($g, ['img_1.jpg' => '']) instanceof WP_Error);
t('tên lạ không làm mất picks cũ', xh_gallery_picks($id) === ['IMG_2.jpg' => 'làm da mịn']);
t('vượt gói quota=2 (3 tên) → vẫn lưu, over=1', is_array($r = xh_gallery_save_picks($g, ['IMG_2.jpg' => '', 'IMG_10.jpg' => '', 'img_1.JPG' => ''])) && $r['count'] === 3 && $r['over'] === 1);
t('xh_gallery_over đúng', xh_gallery_over($id) === 1);
$r = xh_gallery_save_picks($g, ['Ảnh 01.jpg' => str_repeat('a', 300)]);
t('tên có dấu/dấu cách OK + ghi chú cắt 200', is_array($r) && mb_strlen(xh_gallery_picks($id)['Ảnh 01.jpg']) === 200);
$mails = 0; add_filter('pre_wp_mail', function () use (&$mails) { $mails++; return true; });
t('gửi khi chưa chọn → 400', (function () use ($id) { update_post_meta($id, 'picks', []); return xh_gallery_submit(get_post($id)) instanceof WP_Error; })());
xh_gallery_save_picks($g, ['IMG_2.jpg' => '', 'IMG_10.jpg' => '']);
$r = xh_gallery_submit(get_post($id));
t('gửi → có submitted_at + 1 email', is_array($r) && get_post_meta($id, 'submitted_at', true) !== '' && $mails === 1);
t('sau khi gửi vẫn lưu lại được', is_array(xh_gallery_save_picks($g, ['IMG_2.jpg' => ''])));
t('xh_gallery_sizes đọc được (thiếu manifest → mặc định 3:2 vì file giả)', xh_gallery_sizes($token, ['IMG_2.jpg'])['IMG_2.jpg'] === [3, 2]);

// --- sửa sau rà soát ---
xh_gallery_save_picks($g, ['IMG_2.jpg' => '']);
$r = xh_gallery_save_picks($g, ['IMG_10.jpg' => 'a\b', 'anh-da-xoa.jpg' => '']);
t('lẫn tên lạ: lưu tên hợp lệ, bỏ tên lạ', is_array($r) && $r['ignored'] === 1 && array_keys(xh_gallery_picks($id)) === ['IMG_10.jpg']);
t('ghi chú giữ dấu gạch chéo ngược', xh_gallery_picks($id)['IMG_10.jpg'] === 'a\b');
t('ghi chú dạng mảng → rỗng, không lỗi', is_array(xh_gallery_save_picks($g, ['IMG_10.jpg' => ['x']])) && xh_gallery_picks($id)['IMG_10.jpg'] === '');
$mails = 0;
delete_post_meta($id, 'mail_hash'); delete_transient('xh_galmail_' . $id);
xh_gallery_submit(get_post($id)); xh_gallery_submit(get_post($id));
t('gửi 2 lần cùng danh sách → chỉ 1 email', $mails === 1);
$r = xh_gallery_save_picks($g, ['IMG_2.jpg' => '']);
t('đổi lựa chọn sau khi gửi → về nháp (xoá submitted_at)', $r['changed'] === true && get_post_meta($id, 'submitted_at', true) === '');
$r = xh_gallery_save_picks($g, ['IMG_2.jpg' => '']);
t('lưu lại y hệt → changed=false', $r['changed'] === false);
@unlink("$dir/t/IMG_10.jpg");
t('thiếu ảnh nhỏ t/ → không đưa vào danh sách', !in_array('IMG_10.jpg', xh_gallery_photos($token), true));
file_put_contents("$dir/t/IMG_10.jpg", 'x');

// --- ảnh bìa ---
delete_post_meta($id, 'cover');
t('bìa mặc định = tấm đầu', xh_gallery_cover($id) === xh_gallery_photos($token)[0]);
update_post_meta($id, 'cover', 'IMG_10.jpg');
t('bìa anh chọn', xh_gallery_cover($id) === 'IMG_10.jpg');
update_post_meta($id, 'cover', 'da-xoa.jpg');
t('bìa không còn trong bộ → tấm đầu', xh_gallery_cover($id) === xh_gallery_photos($token)[0]);

// --- anh thêm ảnh trong wp-admin (ảnh đã thu nhỏ trong trình duyệt) ---
$mk = function (int $w, int $h): string { $f = wp_tempnam('xhg'); $im = imagecreatetruecolor($w, $h); imagejpeg($im, $f, 80); imagedestroy($im); return $f; };
$v = $mk(1920, 1280); $th = $mk(600, 400); $big = $mk(4000, 3000); $png = wp_tempnam('xhg'); $im = imagecreatetruecolor(600, 400); imagepng($im, $png);
t('tên hợp lệ: "Ảnh 05.jpg"', xh_gallery_valid_name('Ảnh 05.jpg'));
t('tên xấu bị chặn (../, \\, %, .htaccess, .png, rỗng)', !xh_gallery_valid_name('../x.jpg') && !xh_gallery_valid_name('a\\b.jpg') && !xh_gallery_valid_name('50%.jpg') && !xh_gallery_valid_name('.htaccess') && !xh_gallery_valid_name('a.png') && !xh_gallery_valid_name(''));
t('lưu ảnh mới vào bộ', xh_gallery_store_photo($token, 'Ảnh 05.jpg', $v, $th) === true && in_array('Ảnh 05.jpg', xh_gallery_photos($token), true));
t('manifest có kích thước ảnh nhỏ', xh_gallery_sizes($token, ['Ảnh 05.jpg'])['Ảnh 05.jpg'] === [600, 400]);
t('có index.html chặn liệt kê thư mục', is_file("$dir/index.html"));
t('ảnh chưa thu nhỏ (4000px) bị từ chối', xh_gallery_store_photo($token, 'to.jpg', $big, $th) instanceof WP_Error);
t('file PNG giả JPG bị từ chối', xh_gallery_store_photo($token, 'gia.jpg', $v, $png) instanceof WP_Error);
t('trùng tên chỉ khác hoa/thường bị từ chối', xh_gallery_store_photo($token, 'ẢNH 05.jpg', $v, $th) instanceof WP_Error || xh_gallery_store_photo($token, 'img_2.jpg', $v, $th) instanceof WP_Error);
t('mã sai bị từ chối', xh_gallery_store_photo('../wp-admin', 'a.jpg', $v, $th) instanceof WP_Error);
t('xoá 1 ảnh', xh_gallery_delete_photo($token, 'Ảnh 05.jpg') && !in_array('Ảnh 05.jpg', xh_gallery_photos($token), true) && !isset(json_decode(file_get_contents("$dir/manifest.json"), true)['Ảnh 05.jpg']));
t('xoá tên xấu → false, không đụng file ngoài', xh_gallery_delete_photo($token, '../../wp-config.php') === false && is_file(ABSPATH . 'wp-config.php'));
foreach ([$v, $th, $big, $png] as $f) @unlink($f);
@unlink("$dir/manifest.json"); @unlink("$dir/index.html");

// --- Việc 5: danh sách cho anh + dọn ---
t('xh_gallery_names_line bỏ đuôi, ngăn bằng dấu phẩy', xh_gallery_names_line(['IMG_1234.jpg' => '', 'IMG_1250.JPG' => 'x', 'Ảnh 01.jpg' => '']) === 'IMG_1234, IMG_1250, Ảnh 01');
t('xh_gallery_delete_dir từ chối mã sai (../)', xh_gallery_delete_dir('../wp-content') === false && is_dir(ABSPATH . 'wp-content'));
t('xh_gallery_delete_dir xoá thư mục mẫu', is_dir($dir) && xh_gallery_delete_dir($token) === true && !is_dir($dir));
t('xh_gallery_delete_dir thư mục không còn = true', xh_gallery_delete_dir($token) === true);

// --- dọn ---
wp_delete_post($id, true);
foreach (glob("$dir/{v,t}/{*,.*}", GLOB_BRACE) ?: [] as $f) if (is_file($f)) @unlink($f);
@rmdir("$dir/v"); @rmdir("$dir/t"); @rmdir($dir);

$fails = $GLOBALS['xh_fails'];
echo $fails ? "\n$fails LỖI\n" : "\nTẤT CẢ ĐẠT\n";
