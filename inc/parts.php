<?php
// Menu + footer dùng chung (parts/header.html, parts/footer.html) — chép nguyên logic scripts/partials.mjs cũ.
// $dir = '' (trang chủ) | 'about/' | 'portfolio/'. Trang 404: xh_part_header('', false) — link menu về trang chủ.
if (!defined('ABSPATH')) exit;

function xh_read_part(string $f): string {
  $h = file_get_contents(get_stylesheet_directory() . "/parts/$f");
  return preg_replace('/^<!--[\s\S]*?-->\n/', '', str_replace("\r\n", "\n", $h), 1); // bỏ ghi chú đầu file
}

function xh_part_header(string $dir = '', ?bool $home = null): void {
  $h = str_replace('{{P}}', $dir, xh_read_part('header.html'));
  if ($home ?? $dir === '') {
    // trang chủ: link mục trong trang cuộn mượt, không tải lại
    $h = str_replace('data-l href="/#', 'href="#', $h);
  } else {
    $h = str_replace('data-l href="/#top" aria-label="Xuân Hào, về đầu trang"', 'data-l href="/" aria-label="Về trang chủ"', $h);
    // mục menu của trang đang xem: theo đoạn đầu đường dẫn (portfolio/abc/ → portfolio/)
    $top = $dir === '' ? '' : strtok($dir, '/') . '/';
    if ($top !== '') $h = str_replace("data-l href=\"/$top\"", "aria-current=\"page\" data-l href=\"/$top\"", $h);
  }
  echo rtrim($h) . "\n";
}

function xh_part_footer(): void {
  echo rtrim(xh_read_part('footer.html')) . "\n";
}
