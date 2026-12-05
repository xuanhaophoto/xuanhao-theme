<?php
// Đường dẫn giữ y như web cũ: / · /en/ · /ja/ · /about/ · /portfolio/ (+ bản /en/, /ja/).
if (!defined('ABSPATH')) exit;

const XH_PAGES = ['about', 'portfolio', 'tai-nguyen', 'podcast', 'bang-gia', 'nhiep-anh', 'quay-dung', 'thiet-ke-website', 'dat-lich', 'chinh-anh', 'miracle-glow', 'game'];

add_action('init', function () {
  add_rewrite_rule('^(en|ja)/?$', 'index.php?xh_page=home&xh_lang=$matches[1]', 'top');
  add_rewrite_rule('^(?:(en|ja)/)?(' . implode('|', XH_PAGES) . ')/?$', 'index.php?xh_page=$matches[2]&xh_lang=$matches[1]', 'top');
  add_rewrite_rule('^(?:(en|ja)/)?portfolio/([^/]+)/?$', 'index.php?xh_album=$matches[2]&xh_lang=$matches[1]', 'top');
  add_rewrite_rule('^giao-anh/([a-z0-9]{12})/?$', 'index.php?xh_gallery=$matches[1]', 'top');
  add_rewrite_rule('^(?:(en|ja)/)?tai-nguyen/([^/]+)/tai/?$', 'index.php?xh_res=$matches[2]&xh_res_dl=1&xh_lang=$matches[1]', 'top');
  add_rewrite_rule('^(?:(en|ja)/)?tai-nguyen/([^/]+)/?$', 'index.php?xh_res=$matches[2]&xh_lang=$matches[1]', 'top');
}, 9);

// Tự lành: bộ luật đường dẫn lưu trong database có thể bị tạo lại thiếu luật của theme
// (đổi bản PHP, bật/tắt plugin…) → thiếu thì tạo lại ngay.
add_action('init', function () {
  $rules = get_option('rewrite_rules');
  if (is_array($rules) && (!isset($rules['^(en|ja)/?$']) || !isset($rules['^(?:(en|ja)/)?(' . implode('|', XH_PAGES) . ')/?$']) || !isset($rules['^(?:(en|ja)/)?portfolio/([^/]+)/?$']) || !isset($rules['^(?:(en|ja)/)?tai-nguyen/([^/]+)/?$']) || !isset($rules['^giao-anh/([a-z0-9]{12})/?$']) || !isset($rules['^sitemap\.xml$']))) flush_rewrite_rules(false);
}, 99);

add_filter('query_vars', fn($v) => array_merge($v, ['xh_page', 'xh_lang', 'xh_album', 'xh_res', 'xh_res_dl', 'xh_gallery']));

// Đổi bộ luật đường dẫn thì chạy lại: bật lại theme, hoặc vào Cài đặt → Đường dẫn tĩnh → Lưu.
add_action('after_switch_theme', 'flush_rewrite_rules');

// Trang chủ / trang riêng → mẫu trong templates/
add_filter('template_include', function ($tpl) {
  global $wp_query;
  // trang album: /portfolio/<slug>/ — không có hoặc còn Nháp (khi không xem dev) → 404
  if (($slug = get_query_var('xh_album')) !== '') {
    $album = xh_album_by_slug((string) $slug);
    if (!$album) {
      $wp_query->set_404();
      status_header(404);
      nocache_headers();
      return get_404_template() ?: $tpl;
    }
    $GLOBALS['xh_album_post'] = $album;
    $wp_query->is_404 = false;
    status_header(200);
    return get_stylesheet_directory() . '/templates/album.php';
  }
  // trang giao ảnh cho khách: /giao-anh/<mã>/ — sai mã / hết hạn / chưa đăng → 404 (không cho Google lập chỉ mục)
  if (($tok = get_query_var('xh_gallery')) !== '') {
    $g = xh_gallery_by_token((string) $tok);
    if (!$g) {
      $wp_query->set_404();
      status_header(404);
      nocache_headers();
      return get_404_template() ?: $tpl;
    }
    $GLOBALS['xh_gallery_post'] = $g;
    $wp_query->is_404 = false;
    status_header(200);
    nocache_headers();
    header('X-Robots-Tag: noindex, nofollow');
    return get_stylesheet_directory() . '/templates/giao-anh.php';
  }
  // trang món tài nguyên: /tai-nguyen/<slug>/ — không có / Nháp (khi không xem dev) / link tải không dùng được → 404
  if (($slug = get_query_var('xh_res')) !== '') {
    $res = get_query_var('xh_res_dl') ? null : xh_res_by_slug((string) $slug);
    if (!$res) {
      $wp_query->set_404();
      status_header(404);
      nocache_headers();
      return get_404_template() ?: $tpl;
    }
    $GLOBALS['xh_res_post'] = $res;
    $wp_query->is_404 = false;
    status_header(200);
    return get_stylesheet_directory() . '/templates/resource.php';
  }
  $page = get_query_var('xh_page');
  if (!$page && is_front_page() && !is_paged()) $page = 'home';
  if ($page && in_array($page, array_merge(['home'], XH_PAGES), true)) {
    global $wp_query;
    $wp_query->is_404 = false;
    status_header(200);
    return get_stylesheet_directory() . "/templates/$page.php";
  }
  return $tpl;
});

// Trang của theme không phải bài viết → đừng để WordPress tự chuyển hướng lung tung
add_filter('redirect_canonical', fn($to) => get_query_var('xh_page') || get_query_var('xh_album') || get_query_var('xh_res') ? false : $to);
