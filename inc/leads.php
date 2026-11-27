<?php
// Khách đặt lịch: mỗi lần khách gửi form, /send.php (gốc web) lưu thêm một mục vào đây — vẫn gửi mail + lưu file dự phòng như cũ.
// Trang quản trị: danh sách khách, đánh dấu "Đã liên hệ", số khách mới hiện cạnh tên mục.
if (!defined('ABSPATH')) exit;

const XH_LEAD_FIELDS = ['phone' => 'Điện thoại', 'email' => 'Email', 'service' => 'Dịch vụ', 'package' => 'Gói', 'date' => 'Ngày muốn chụp/làm',
  'via' => 'Liên hệ qua', 'lang' => 'Ngôn ngữ trang', 'ip' => 'IP'];

add_action('init', function () {
  register_post_type('xh_lead', [
    'labels' => ['name' => 'Khách đặt lịch', 'singular_name' => 'Khách đặt lịch', 'edit_item' => 'Chi tiết khách', 'all_items' => 'Khách đặt lịch',
      'search_items' => 'Tìm khách', 'not_found' => 'Chưa có khách nào gửi form'],
    'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'menu_position' => 7, 'menu_icon' => 'dashicons-calendar-alt',
    'supports' => ['title'], 'capabilities' => ['create_posts' => 'do_not_allow'], 'map_meta_cap' => true,
  ]);
});
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Khách đặt lịch', admin_url('edit.php?post_type=xh_lead'), 'Khách gửi form trên web']]));

// Gọi từ send.php
function xh_save_lead(array $f): int {
  $id = wp_insert_post(['post_type' => 'xh_lead', 'post_status' => 'publish',
    'post_title' => trim(($f['name'] ?? '') . ' · ' . ($f['phone'] ?? '')), 'post_content' => (string) ($f['message'] ?? '')]);
  if (is_wp_error($id) || !$id) return 0;
  foreach (array_keys(XH_LEAD_FIELDS) as $k) update_post_meta($id, $k, (string) ($f[$k] ?? ''));
  return (int) $id;
}

// số khách chưa liên hệ cạnh tên mục
add_action('admin_menu', function () {
  global $menu;
  $n = count(get_posts(['post_type' => 'xh_lead', 'numberposts' => 99, 'fields' => 'ids', 'meta_query' => [['key' => 'contacted', 'compare' => 'NOT EXISTS']]]));
  if (!$n) return;
  foreach ($menu as &$m) if (($m[2] ?? '') === 'edit.php?post_type=xh_lead') $m[0] .= " <span class=\"awaiting-mod\">$n</span>";
}, 99);

add_filter('manage_xh_lead_posts_columns', fn($c) => ['cb' => $c['cb'], 'title' => 'Khách', 'xh_what' => 'Dịch vụ · Gói', 'xh_date' => 'Ngày muốn', 'xh_via' => 'Liên hệ qua', 'xh_done' => 'Trạng thái', 'date' => 'Gửi lúc']);
add_action('manage_xh_lead_posts_custom_column', function ($col, $id) {
  $m = fn($k) => esc_html((string) get_post_meta($id, $k, true));
  if ($col === 'xh_what') echo $m('service') . ' · ' . $m('package');
  if ($col === 'xh_date') echo $m('date');
  if ($col === 'xh_via') echo $m('via');
  if ($col === 'xh_done') {
    $done = get_post_meta($id, 'contacted', true);
    $url = wp_nonce_url(admin_url("admin-post.php?action=xh_lead_toggle&id=$id"), "xh_lead_$id");
    echo $done ? '<span style="color:#2e7d32">✓ Đã liên hệ</span> · <a href="' . esc_url($url) . '">bỏ đánh dấu</a>'
      : '<b style="color:#b32d2e">Mới</b> · <a href="' . esc_url($url) . '">Đánh dấu đã liên hệ</a>';
  }
}, 10, 2);
add_filter('post_row_actions', function ($a, $p) {
  if ($p->post_type === 'xh_lead') { unset($a['inline hide-if-no-js']); $a['edit'] = str_replace('Sửa', 'Xem', $a['edit'] ?? ''); }
  return $a;
}, 10, 2);

add_action('admin_post_xh_lead_toggle', function () {
  $id = (int) ($_GET['id'] ?? 0);
  if (!$id || !current_user_can('edit_post', $id) || !wp_verify_nonce($_GET['_wpnonce'] ?? '', "xh_lead_$id")) wp_die('Không được phép');
  get_post_meta($id, 'contacted', true) ? delete_post_meta($id, 'contacted') : update_post_meta($id, 'contacted', current_time('mysql'));
  wp_safe_redirect(wp_get_referer() ?: admin_url('edit.php?post_type=xh_lead'));
  exit;
});

// màn hình xem chi tiết một khách
add_action('add_meta_boxes_xh_lead', function () {
  remove_meta_box('submitdiv', 'xh_lead', 'side');
  add_meta_box('xh_lead_box', 'Thông tin khách gửi', function (WP_Post $p) {
    echo '<table class="widefat striped"><tbody>';
    foreach (XH_LEAD_FIELDS as $k => $label) {
      $v = (string) get_post_meta($p->ID, $k, true);
      if ($k === 'phone' && $v !== '') $v = '<a href="tel:' . esc_attr(preg_replace('/[^0-9+]/', '', $v)) . '">' . esc_html($v) . '</a> · <a href="https://zalo.me/' . esc_attr(preg_replace('/\D/', '', $v)) . '" target="_blank">Zalo</a>';
      elseif ($k === 'email' && $v !== '') $v = '<a href="mailto:' . esc_attr($v) . '">' . esc_html($v) . '</a>';
      else $v = esc_html($v);
      echo '<tr><th style="width:170px">' . esc_html($label) . '</th><td>' . $v . '</td></tr>';
    }
    echo '<tr><th>Lời nhắn</th><td>' . nl2br(esc_html($p->post_content)) . '</td></tr>';
    echo '<tr><th>Gửi lúc</th><td>' . esc_html(get_the_date('d/m/Y H:i', $p)) . '</td></tr></tbody></table>';
    $done = get_post_meta($p->ID, 'contacted', true);
    $url = wp_nonce_url(admin_url("admin-post.php?action=xh_lead_toggle&id={$p->ID}"), "xh_lead_{$p->ID}");
    echo '<p><a class="button ' . ($done ? '' : 'button-primary') . '" href="' . esc_url($url) . '">' . ($done ? 'Bỏ đánh dấu đã liên hệ' : 'Đánh dấu đã liên hệ') . '</a></p>';
  }, 'xh_lead', 'normal', 'high');
});
// trang chi tiết: không cho sửa tiêu đề
add_action('admin_head-post.php', function () {
  if (get_post_type() === 'xh_lead') echo '<style>#titlediv, #post-body-content > #postdivrich { display:none }</style>';
});
