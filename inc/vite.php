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

function xh_dev_origin(): string {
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

// Dev: xem qua localhost:5174 (Vite chuyển tiếp sang xuanhao.local) → link trong trang trỏ về đúng localhost:5174
if (is_file(dirname(__DIR__) . '/hot') && filemtime(dirname(__DIR__) . '/hot') > time() - 15 && ($_SERVER['HTTP_X_FORWARDED_HOST'] ?? '') === 'localhost:5174') {
  $xh_dev = fn() => 'http://localhost:5174';
  add_filter('option_home', $xh_dev);
  add_filter('option_siteurl', $xh_dev);
}
