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

// Giao diện quản trị (hướng B): file CSS riêng + font Manrope cạnh nó (inc/admin/). Chỉ font của web.
add_action('admin_enqueue_scripts', function () {
  $f = get_template_directory() . '/inc/admin/admin.css';
  wp_enqueue_style('xh-admin', get_template_directory_uri() . '/inc/admin/admin.css', [], file_exists($f) ? filemtime($f) : null);
});

// Màn hình đăng nhập
add_action('login_enqueue_scripts', function () {
  $f = get_template_directory() . '/inc/admin/login.css';
  wp_enqueue_style('xh-login', get_template_directory_uri() . '/inc/admin/login.css', [], file_exists($f) ? filemtime($f) : null);
  $logo = esc_url(home_url('/img/logo.svg'));
  echo "<style>#login h1 a { background-image: url('$logo'); }</style>";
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

// Trang chào = bảng điều khiển: số liệu nhanh + nút tắt + thẻ lối tắt tới các mục (1 cột cho gọn)
add_filter('get_user_option_screen_layout_dashboard', fn() => 1);
add_action('wp_dashboard_setup', function () {
  foreach (['dashboard_primary', 'dashboard_quick_press', 'dashboard_site_health', 'dashboard_activity', 'dashboard_right_now'] as $w) {
    remove_meta_box($w, 'dashboard', 'normal');
    remove_meta_box($w, 'dashboard', 'side');
  }
  remove_action('welcome_panel', 'wp_welcome_panel');
  wp_add_dashboard_widget('xh_welcome', 'Xin chào anh Hào', 'xh_dashboard_render');
});

function xh_count_pub(string $type): int {
  if (!post_type_exists($type)) return 0;
  return (int) (wp_count_posts($type)->publish ?? 0);
}

function xh_dashboard_render(): void {
  $new_leads = count(get_posts(['post_type' => 'xh_lead', 'numberposts' => 99, 'fields' => 'ids', 'meta_query' => [['key' => 'contacted', 'compare' => 'NOT EXISTS']]]));
  $new_gal = count(get_posts(['post_type' => 'xh_gallery', 'numberposts' => 99, 'fields' => 'ids', 'meta_query' => [['key' => 'submitted_at', 'compare' => 'EXISTS'], ['key' => 'seen', 'compare' => 'NOT EXISTS']]]));
  $u = fn(string $t) => esc_url(admin_url("edit.php?post_type=$t"));
  $n = fn(string $t) => esc_url(admin_url("post-new.php?post_type=$t"));
  $stats = [
    [$new_leads, 'Khách mới đặt lịch', 'chưa liên hệ', $u('xh_lead'), $new_leads > 0],
    [$new_gal, 'Khách vừa chọn ảnh', 'bộ ảnh chưa xem', $u('xh_gallery'), $new_gal > 0],
    [xh_count_pub('xh_ep'), 'Tập podcast', 'đã đăng', $u('xh_ep'), false],
    [xh_count_pub('xh_album'), 'Album Portfolio', 'đã đăng', $u('xh_album'), false],
    [xh_count_pub('xh_plan'), 'Gói trong Bảng giá', 'đang hiển thị', $u('xh_plan'), false],
  ];
  echo '<div class="xhd-hello"><div><h2>Xin chào anh Hào</h2><p>Hôm nay anh muốn làm gì? Sửa nội dung web ở các mục bên trái, hoặc bấm nút tắt bên cạnh.</p></div><div class="xhd-quick">';
  if (post_type_exists('xh_gallery')) echo '<a href="' . $n('xh_gallery') . '">+ Bộ ảnh giao khách</a>';
  if (post_type_exists('xh_ep')) echo '<a href="' . $n('xh_ep') . '">+ Tập podcast</a>';
  if (post_type_exists('xh_album')) echo '<a href="' . $n('xh_album') . '">+ Album</a>';
  echo '<a href="' . esc_url(home_url('/')) . '" target="_blank" rel="noopener">Xem web ↗</a></div></div>';
  echo '<div class="xhd-stats">';
  foreach ($stats as [$num, $label, $sub, $url, $hot]) {
    echo '<a class="xhd-stat' . ($hot ? ' is-new' : '') . '" href="' . $url . '"><b>' . (int) $num . '</b><span>' . esc_html($label) . '</span><small>' . esc_html($sub) . '</small></a>';
  }
  echo '</div>';
  $links = apply_filters('xh_dashboard_links', [
    ['Thông tin chung', admin_url('admin.php?page=xh-settings'), 'Số điện thoại, mạng xã hội, các con số'],
  ]);
  echo '<div class="xhd-h">Lối tắt</div><div class="xhd-tiles">';
  foreach ($links as [$t, $url, $d]) echo '<a class="xhd-tile" href="' . esc_url($url) . '"><b>' . esc_html($t) . '</b><span>' . esc_html($d) . '</span></a>';
  echo '</div>';
}
add_filter('admin_footer_text', fn() => 'Quản trị xuanhaophoto.com');
