<?php
// Bịt các cửa mặc định của WordPress mà web này không dùng (rà soát 4.12).
if (!defined('ABSPATH')) exit;

// không cho sửa mã theme/plugin ngay trong wp-admin (lỡ lộ mật khẩu thì kẻ lạ cũng không chèn được mã ở đó)
if (!defined('DISALLOW_FILE_EDIT')) define('DISALLOW_FILE_EDIT', true);

// XML-RPC, mật khẩu ứng dụng, bình luận, pingback: web không dùng
add_filter('xmlrpc_enabled', '__return_false');
add_filter('xmlrpc_methods', fn() => []);
add_filter('wp_is_application_passwords_available', '__return_false');
add_filter('comments_open', '__return_false', 99);
add_filter('pings_open', '__return_false', 99);
add_filter('wp_headers', function ($h) { unset($h['X-Pingback']); return $h; });

// không lộ tên đăng nhập: API người dùng chỉ cho người đã đăng nhập, ?author=1 không chuyển sang /author/<tên>/
add_filter('rest_endpoints', function ($e) {
  if (is_user_logged_in()) return $e;
  foreach (array_keys($e) as $route) if (str_starts_with($route, '/wp/v2/users') || str_starts_with($route, '/wp/v2/comments')) unset($e[$route]);
  return $e;
});
add_filter('redirect_canonical', fn($to) => isset($_GET['author']) || is_author() ? false : $to);
add_filter('oembed_response_data', function ($d) { unset($d['author_name'], $d['author_url']); return $d; });

// đăng nhập: báo lỗi chung chung + sai 8 lần trong 15 phút thì khoá địa chỉ đó 15 phút
add_filter('login_errors', fn($m) => str_contains((string) $m, 'Sai quá nhiều lần') ? $m : 'Tên đăng nhập hoặc mật khẩu chưa đúng.');
function xh_login_key(): string { return 'xh_login_' . md5((string) ($_SERVER['REMOTE_ADDR'] ?? '0')); }
add_filter('authenticate', function ($user, $name) {
  if ($name !== '' && (int) get_transient(xh_login_key()) >= 8) return new WP_Error('xh_locked', 'Sai quá nhiều lần, thử lại sau 15 phút.');
  return $user;
}, 99, 2);
add_action('wp_login_failed', function () {
  $n = (int) get_transient(xh_login_key());
  if ($n < 8) set_transient(xh_login_key(), $n + 1, 15 * MINUTE_IN_SECONDS);
});
add_action('wp_login', fn() => delete_transient(xh_login_key()));

// tiêu đề bảo mật cho trình duyệt
function xh_security_headers(): void {
  if (headers_sent()) return;
  header('X-Content-Type-Options: nosniff');
  header('X-Frame-Options: SAMEORIGIN');
  header('Referrer-Policy: strict-origin-when-cross-origin');
  header('Permissions-Policy: geolocation=(), payment=(), usb=()');
  if (is_ssl()) header('Strict-Transport-Security: max-age=15552000');
  header_remove('X-Powered-By');
}
add_action('send_headers', 'xh_security_headers');
add_action('login_init', 'xh_security_headers');

// thư mục chứa file tải lên: không bao giờ được chạy mã PHP
add_action('admin_init', function () {
  $rule = "<FilesMatch \"\\.(php[0-9]?|phtml|phar)$\">\n  Require all denied\n</FilesMatch>\n";
  foreach ([wp_upload_dir()['basedir'], rtrim(ABSPATH, '/\\') . '/anh-giao'] as $dir) {
    if (is_dir($dir) && !file_exists("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", $rule);
  }
});
