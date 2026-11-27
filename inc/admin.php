<?php
// Trang quản trị: logo + màu XH, dọn menu cho gọn, trang chào có lối tắt.
if (!defined('ABSPATH')) exit;

// Tiện ích chung cho các màn hình nhập liệu 3 thứ tiếng
const XH_LANGS = ['vi' => 'Tiếng Việt', 'en' => 'English', 'ja' => '日本語'];

// Chữ do anh nhập ở trang quản trị → in ra trang: chỉ chặn thẻ HTML, giữ nguyên "&" như bản HTML cũ
// (để khớp từ điển dịch i18n/*.json).
function xh_text(?string $s): string {
  return str_replace(['<', '>'], ['&lt;', '&gt;'], (string) $s);
}

// Giá trị theo ngôn ngữ đang xem; trống thì dùng tiếng Việt (bản EN/JA khi đó tự dịch bằng từ điển nếu có)
function xh_meta_lang(int $id, string $key): string {
  $lang = function_exists('xh_lang') ? xh_lang() : 'vi';
  $v = $lang === 'vi' ? '' : (string) get_post_meta($id, "{$key}_{$lang}", true);
  return $v !== '' ? $v : (string) get_post_meta($id, "{$key}_vi", true);
}

add_action('admin_enqueue_scripts', function () {
  wp_add_inline_style('common', <<<CSS
    #adminmenu, #adminmenuback, #adminmenuwrap { background: #2a2118; }
    #adminmenu a { color: #f4ebdc; }
    #adminmenu .wp-submenu { background: #3a2e22 !important; }
    #adminmenu li.menu-top:hover, #adminmenu li > a.menu-top:focus { background: #3a2e22; color: #e49c23; }
    #adminmenu li.current a.menu-top, #adminmenu li.wp-has-current-submenu a.wp-has-current-submenu { background: #e49c23 !important; color: #2a2118 !important; }
    #adminmenu li.current div.wp-menu-image:before, #adminmenu li.wp-has-current-submenu div.wp-menu-image:before { color: #2a2118 !important; }
    #adminmenu div.wp-menu-image:before { color: #c9b796; }
    #wpadminbar { background: #2a2118; }
    .wp-core-ui .button-primary { background: #e49c23; border-color: #c8841a; color: #2a2118; }
    .wp-core-ui .button-primary:hover, .wp-core-ui .button-primary:focus { background: #f0ad3c; border-color: #c8841a; color: #2a2118; }
    .xh-langs { width: 100%; border-collapse: collapse; }
    .xh-langs th, .xh-langs td { padding: 8px 10px; vertical-align: top; text-align: left; }
    .xh-langs thead th { background: #f4ebdc; font-weight: 600; }
    .xh-langs tbody th { width: 130px; font-weight: 600; }
    .xh-langs input[type=text], .xh-langs textarea { width: 100%; }
    .xh-langs textarea { min-height: 110px; }
    .xh-help { color: #7f4a0e; margin: 6px 0 12px; }
    .xh-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px 24px; }
    .xh-grid label { display: block; font-weight: 600; margin-bottom: 4px; }
    .xh-grid input, .xh-grid select { width: 100%; }
CSS);
});

// Màn hình đăng nhập
add_action('login_enqueue_scripts', function () {
  $logo = esc_url(home_url('/img/logo.svg'));
  echo "<style>
    body.login { background: #f4ebdc; }
    #login h1 a { background: url('$logo') center/contain no-repeat; width: 80px; height: 112px; }
    .login form { border: 1px solid #b79d78; border-radius: 12px; box-shadow: none; }
    .wp-core-ui .button-primary { background: #e49c23; border-color: #c8841a; color: #2a2118; }
    .login #backtoblog a, .login #nav a { color: #7f4a0e; }
  </style>";
});
add_filter('login_headerurl', fn() => home_url('/'));
add_filter('login_headertext', fn() => 'Xuân Hào');

// Dọn menu: ẩn những mục chưa dùng (Bài viết, Bình luận, Công cụ). Tin tức làm sau sẽ bật lại Bài viết.
add_action('admin_menu', function () {
  remove_menu_page('edit.php');
  remove_menu_page('edit-comments.php');
  remove_menu_page('tools.php');
}, 99);
add_action('wp_before_admin_bar_render', function () {
  global $wp_admin_bar;
  $wp_admin_bar->remove_node('comments');
  $wp_admin_bar->remove_node('new-post');
  $wp_admin_bar->remove_node('wp-logo');
});

// Trang chào: lối tắt tới các mục hay dùng
add_action('wp_dashboard_setup', function () {
  foreach (['dashboard_primary', 'dashboard_quick_press', 'dashboard_site_health', 'dashboard_activity', 'dashboard_right_now'] as $w) {
    remove_meta_box($w, 'dashboard', 'normal');
    remove_meta_box($w, 'dashboard', 'side');
  }
  remove_action('welcome_panel', 'wp_welcome_panel');
  wp_add_dashboard_widget('xh_welcome', 'Xin chào anh Hào 👋', function () {
    $links = apply_filters('xh_dashboard_links', [
      ['Thông tin chung', admin_url('admin.php?page=xh-settings'), 'Số điện thoại, mạng xã hội, các con số'],
    ]);
    echo '<p>Sửa nội dung web ở các mục bên trái. Xem web: <a href="' . esc_url(home_url('/')) . '" target="_blank">' . esc_html(home_url('/')) . '</a></p><ul>';
    foreach ($links as [$t, $u, $d]) echo '<li><a href="' . esc_url($u) . '"><b>' . esc_html($t) . '</b></a> — ' . esc_html($d) . '</li>';
    echo '</ul>';
  });
});
add_filter('admin_footer_text', fn() => 'Quản trị xuanhaophoto.com');
