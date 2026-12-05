<?php
// /sitemap.xml do theme tạo: các trang cố định + mọi album đã Đăng, đủ 3 ngôn ngữ (hreflang).
// Tắt sitemap mặc định của WordPress (/wp-sitemap.xml). File public/sitemap.xml cũ chỉ còn làm tư liệu — KHÔNG up lên host.
if (!defined('ABSPATH')) exit;

add_filter('wp_sitemaps_enabled', '__return_false');
add_action('init', fn() => add_rewrite_rule('^sitemap\.xml$', 'index.php?xh_sitemap=1', 'top'), 9);
add_filter('query_vars', fn($v) => array_merge($v, ['xh_sitemap']));
add_filter('redirect_canonical', fn($to) => get_query_var('xh_sitemap') ? false : $to);

add_action('template_redirect', function () {
  if (!get_query_var('xh_sitemap')) return;
  $SITE = 'https://xuanhaophoto.com';
  // [đường dẫn, ưu tiên bản VI, ưu tiên bản EN/JA, ngày sửa]
  // ngày sửa trang cố định = lần sửa gần nhất của file mẫu trang / bản dịch; Portfolio tính cả album mới nhất
  $mt = fn(...$f) => max(array_map(fn($x) => (int) @filemtime(get_template_directory() . "/$x"), $f));
  $albums = [];
  $pfMod = $mt('templates/portfolio.php', 'i18n/en.json', 'i18n/ja.json');
  foreach (get_posts(['post_type' => 'xh_album', 'post_status' => 'publish', 'numberposts' => -1]) as $a) {
    if (!xh_album_live_ids($a->ID)) continue; // album mà mọi ảnh đã bị xoá: không đưa vào
    $m = (int) get_post_modified_time('U', true, $a);
    $pfMod = max($pfMod, $m);
    $imgs = array_filter(array_map('wp_get_attachment_url', array_slice(xh_album_live_ids($a->ID), 0, 1000)));
    $albums[] = ["portfolio/{$a->post_name}/", '0.7', '0.5', gmdate('Y-m-d', $m), $imgs];
  }
  $res = [];
  $rsMod = $mt('templates/tai-nguyen.php', 'i18n/en.json', 'i18n/ja.json');
  foreach (get_posts(['post_type' => 'xh_res', 'post_status' => 'publish', 'numberposts' => -1]) as $r) {
    $m = (int) get_post_modified_time('U', true, $r);
    $rsMod = max($rsMod, $m);
    $res[] = ["tai-nguyen/{$r->post_name}/", '0.6', '0.4', gmdate('Y-m-d', $m)];
  }
  $pcMod = $mt('templates/podcast.php', 'i18n/en.json', 'i18n/ja.json');
  foreach (get_posts(['post_type' => 'xh_ep', 'post_status' => 'publish', 'numberposts' => -1]) as $e) $pcMod = max($pcMod, (int) get_post_modified_time('U', true, $e));
  $bgMod = $mt('templates/bang-gia.php', 'inc/pricing.php', 'i18n/en.json', 'i18n/ja.json');
  foreach (get_posts(['post_type' => 'xh_plan', 'post_status' => 'publish', 'numberposts' => -1]) as $p) $bgMod = max($bgMod, (int) get_post_modified_time('U', true, $p));
  $d = fn($t) => gmdate('Y-m-d', $t ?: time());
  $pages = array_merge([['', '1.0', '0.8', $d($mt('templates/home.php', 'i18n/en.json', 'i18n/ja.json'))],
    ['portfolio/', '0.9', '0.7', $d($pfMod)], ['about/', '0.8', '0.6', $d($mt('templates/about.php', 'i18n/en.json', 'i18n/ja.json'))],
    ['tai-nguyen/', '0.8', '0.6', $d($rsMod)], ['podcast/', '0.8', '0.6', $d($pcMod)], ['bang-gia/', '0.8', '0.6', $d($bgMod)], ['nhiep-anh/', '0.9', '0.7', $d($mt('templates/nhiep-anh.php', 'inc/pricing.php', 'i18n/en.json', 'i18n/ja.json'))], ['quay-dung/', '0.8', '0.6', $d($mt('templates/quay-dung.php', 'inc/pricing.php', 'i18n/en.json', 'i18n/ja.json'))], ['thiet-ke-website/', '0.8', '0.6', $d($mt('templates/thiet-ke-website.php', 'inc/pricing.php', 'i18n/en.json', 'i18n/ja.json'))], ['dat-lich/', '0.8', '0.6', $d($mt('templates/dat-lich.php', 'inc/pricing.php', 'i18n/en.json', 'i18n/ja.json'))], ['miracle-glow/', '0.8', '0.6', $d($mt('templates/miracle-glow.php', 'i18n/en.json', 'i18n/ja.json'))], ['game/', '0.7', '0.5', $d($mt('templates/game.php', 'i18n/en.json', 'i18n/ja.json')), ["$SITE/img/og-game.jpg"]]], $albums, $res);
  status_header(200);
  header('Content-Type: application/xml; charset=UTF-8');
  header('X-Robots-Tag: noindex');
  echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . "\n";
  foreach ($pages as $row) {
    [$p, $prVi, $prOther, $mod] = $row;
    $alt = '';
    foreach (['vi' => '', 'en' => 'en/', 'ja' => 'ja/', 'x-default' => ''] as $hl => $pre) $alt .= '<xhtml:link rel="alternate" hreflang="' . $hl . '" href="' . esc_url("$SITE/$pre$p") . '"/>';
    foreach (['', 'en/', 'ja/'] as $pre) {
      echo '  <url><loc>' . esc_url("$SITE/$pre$p") . "</loc><lastmod>$mod</lastmod><priority>" . ($pre === '' ? $prVi : $prOther) . "</priority>\n    $alt";
      if ($pre === '') foreach ($row[4] ?? [] as $u) echo '<image:image><image:loc>' . esc_url(str_starts_with($u, 'http') ? preg_replace('~^https?://[^/]+~', $SITE, $u) : $SITE . $u) . '</image:loc></image:image>';
      echo "</url>\n";
    }
  }
  echo "</urlset>\n";
  exit;
}, 0);
