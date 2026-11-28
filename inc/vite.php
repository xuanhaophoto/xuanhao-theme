<?php
// Dev: `npm run dev` tạo file `hot` → nạp thẳng từ Vite (sửa là thấy ngay).
// Thật: `npm run build` → đọc dist/.vite/manifest.json.
if (!defined('ABSPATH')) exit;

function xh_is_dev(): bool {
  static $dev = null;
  if ($dev === null) {
    $f = get_stylesheet_directory() . '/hot';
    clearstatcache(true, $f);
    $dev = is_file($f) && filemtime($f) > time() - 15; // Vite ghi lại mỗi 3 giây; cũ hơn 15 giây = đã tắt
  }
  return $dev;
}

// địa chỉ đang xem qua Vite: localhost:5174 trên máy, hoặc 192.168.x.x:5174 từ điện thoại cùng Wi-Fi ('' = không qua Vite)
function xh_dev_host(): string {
  $h = (string) ($_SERVER['HTTP_X_XH_DEV_HOST'] ?? '');
  return preg_match('/^(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):5174$/', $h) ? $h : '';
}

function xh_dev_origin(): string {
  if (xh_dev_host() !== '') return 'http://' . xh_dev_host();
  return rtrim(trim((string) @file_get_contents(get_stylesheet_directory() . '/hot')), '/');
}

function xh_manifest(): array {
  static $m = null;
  if ($m === null) {
    $f = get_stylesheet_directory() . '/dist/.vite/manifest.json';
    $m = is_file($f) ? (json_decode(file_get_contents($f), true) ?: []) : [];
  }
  return $m;
}

// CSS của trang (bản build) — gọi trong <head>. Bản dev: CSS do JS tự chèn.
function xh_vite_css(string $entry): void {
  if (xh_is_dev()) return;
  $m = xh_manifest();
  $base = get_stylesheet_directory_uri() . '/dist/';
  $seen = [];
  $walk = function ($key) use (&$walk, &$seen, $m, $base) {
    if (isset($seen[$key]) || empty($m[$key])) return;
    $seen[$key] = true;
    foreach ($m[$key]['imports'] ?? [] as $imp) $walk($imp);
    foreach ($m[$key]['css'] ?? [] as $css) echo '<link rel="stylesheet" href="' . esc_url($base . $css) . '" />' . "\n";
  };
  $walk($entry);
}

// JS của trang — gọi cuối <body>, thay cho <script type="module" src="/src/…">
function xh_vite_js(string $entry): void {
  if (xh_is_dev()) {
    $o = xh_dev_origin();
    echo '<script type="module" src="' . esc_url($o . '/@vite/client') . '"></script>' . "\n";
    echo '<script type="module" src="' . esc_url($o . '/' . $entry) . '"></script>' . "\n";
    return;
  }
  $m = xh_manifest();
  if (empty($m[$entry])) return;
  $base = get_stylesheet_directory_uri() . '/dist/';
  foreach ($m[$entry]['imports'] ?? [] as $imp) {
    if (!empty($m[$imp]['file'])) echo '<link rel="modulepreload" href="' . esc_url($base . $m[$imp]['file']) . '" />' . "\n";
  }
  echo '<script type="module" src="' . esc_url($base . $m[$entry]['file']) . '"></script>' . "\n";
}

// Dev: xem qua Vite (localhost:5174 trên máy, 192.168.x.x:5174 trên điện thoại) → link trong trang trỏ về đúng địa chỉ đang mở
if (is_file(dirname(__DIR__) . '/hot') && filemtime(dirname(__DIR__) . '/hot') > time() - 15 && xh_dev_host() !== '') {
  $xh_dev = fn() => 'http://' . xh_dev_host();
  add_filter('option_home', $xh_dev);
  add_filter('option_siteurl', $xh_dev);
  // ảnh trong Thư viện (uploads) vẫn ghi sẵn http://xuanhao.local → đổi theo địa chỉ đang mở, để điện thoại (không biết xuanhao.local) vẫn tải được
  add_filter('redirect_canonical', '__return_false'); // WP thấy tên máy (xuanhao.local) khác địa chỉ đang mở → tự chuyển hướng sai (/ → xuanhao.local:5174)
  $xh_local = 'http://' . ($_SERVER['HTTP_HOST'] ?? 'xuanhao.local');
  if ($xh_local !== $xh_dev()) add_action('template_redirect', fn() => ob_start(fn($h) => str_replace([$xh_local, str_replace('/', '\/', $xh_local)], [$xh_dev(), str_replace('/', '\/', $xh_dev())], $h)), 0);
}
