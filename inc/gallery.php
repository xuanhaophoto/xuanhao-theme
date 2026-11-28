<?php
// Giao ảnh cho khách chọn ảnh: mỗi bộ ảnh = 1 mục "Giao ảnh" trong wp-admin + thư mục ảnh ABSPATH/anh-giao/<mã>/{v,t}/*.jpg (khác đường dẫn trang /giao-anh/<mã>/: thư mục trùng đường dẫn trang thì máy chủ trả 403, không chạy WordPress)
// (v = bản xem/tải 1920px, t = ảnh nhỏ cho lưới; NGOÀI Thư viện WordPress). Danh sách ảnh = quét thư mục, không ghi database.
// Trang khách: /giao-anh/<mã>/ (xem routing.php + templates/giao-anh.php). Thiết kế: docs/superpowers/specs/2026-11-29-giao-anh-khach-chon-design.md
if (!defined('ABSPATH')) exit;

const XH_GALLERY_TOKEN_RE = '/^[a-z0-9]{12}$/';

add_action('init', function () {
  register_post_type('xh_gallery', [
    'labels' => ['name' => 'Giao ảnh', 'singular_name' => 'Bộ ảnh giao khách', 'add_new' => 'Thêm bộ ảnh', 'add_new_item' => 'Thêm bộ ảnh cho khách',
      'edit_item' => 'Sửa bộ ảnh', 'all_items' => 'Tất cả bộ ảnh', 'search_items' => 'Tìm bộ ảnh', 'not_found' => 'Chưa có bộ ảnh nào'],
    'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'menu_position' => 8, 'menu_icon' => 'dashicons-images-alt2',
    'supports' => ['title'],
  ]);
});
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Giao ảnh', admin_url('edit.php?post_type=xh_gallery'), 'Bộ ảnh cho khách chọn + tải']]));

// ---------- hàm lõi ----------
function xh_gallery_dir(string $token): string { return rtrim(ABSPATH, '/\\') . '/anh-giao/' . $token; }

// Bộ ảnh theo mã: null nếu sai mã, không phải Đã đăng, hoặc hết hạn.
function xh_gallery_by_token(string $token): ?WP_Post {
  if (!preg_match(XH_GALLERY_TOKEN_RE, $token)) return null;
  $q = get_posts(['post_type' => 'xh_gallery', 'post_status' => 'publish', 'numberposts' => 1, 'meta_key' => 'token', 'meta_value' => $token]);
  $p = $q[0] ?? null;
  if (!$p) return null;
  $exp = (string) get_post_meta($p->ID, 'expires', true);
  if ($exp !== '' && $exp < current_time('Y-m-d')) return null;
  return $p;
}

// Tên file trong v/ (chỉ .jpg/.jpeg, không phân biệt hoa/thường), sắp theo thứ tự tự nhiên không phân biệt hoa/thường.
function xh_gallery_photos(string $token): array {
  if (!preg_match(XH_GALLERY_TOKEN_RE, $token)) return [];
  $out = [];
  foreach (@scandir(xh_gallery_dir($token) . '/v') ?: [] as $f) if (preg_match('/\.jpe?g$/i', $f) && $f[0] !== '.') $out[] = $f;
  natcasesort($out);
  return array_values($out);
}

// Ảnh khách đã chọn: ['IMG_1.jpg' => 'ghi chú']
function xh_gallery_picks(int $id): array {
  $v = get_post_meta($id, 'picks', true);
  return is_array($v) ? $v : [];
}

// ---------- quản trị: ô thông tin bộ ảnh ----------
add_action('add_meta_boxes_xh_gallery', function () {
  add_meta_box('xh_gallery_box', 'Thông tin bộ ảnh', function (WP_Post $p) {
    wp_nonce_field('xh_gallery_save', 'xh_gallery_nonce');
    $m = fn($k, $d = '') => (string) (get_post_meta($p->ID, $k, true) ?: $d);
    $token = $m('token');
    $url = $token ? home_url("/giao-anh/$token/") : '';
    echo '<table class="form-table"><tbody>';
    echo '<tr><th>Link gửi khách</th><td>' . ($token
      ? '<input type="text" readonly class="large-text" id="xh-gal-url" value="' . esc_attr($url) . '" onclick="this.select()"> <button type="button" class="button" onclick="navigator.clipboard.writeText(document.getElementById(\'xh-gal-url\').value);this.textContent=\'Đã copy\'">Copy</button>'
      : '<em>Bấm "Đăng" để tạo link riêng cho khách.</em>') . '</td></tr>';
    echo '<tr><th><label for="xh_quota">Số ảnh khách được chọn</label></th><td><input type="number" min="0" id="xh_quota" name="xh_quota" value="' . esc_attr($m('quota', '0')) . '"> <span class="description">0 = không giới hạn</span></td></tr>';
    echo '<tr><th><label for="xh_drive">Link tải ảnh gốc (Google Drive)</label></th><td><input type="url" class="large-text" id="xh_drive" name="xh_drive" value="' . esc_attr($m('drive_url')) . '"><p class="description">Để trống thì nút "Tải ảnh gốc" ẩn. Dán link sau khi khách chốt hoặc thanh toán.</p></td></tr>';
    $allow = $p->post_status === 'auto-draft' || $m('allow_dl', '1') === '1';
    echo '<tr><th>Tải bản web</th><td><label><input type="checkbox" name="xh_allow_dl" value="1"' . ($allow ? ' checked' : '') . '> Cho khách tải từng ảnh (bản 1920px)</label></td></tr>';
    echo '<tr><th><label for="xh_expires">Hạn xem</label></th><td><input type="date" id="xh_expires" name="xh_expires" value="' . esc_attr($m('expires')) . '"> <span class="description">Quá hạn, link báo không tìm thấy. Để trống = không hạn.</span></td></tr>';
    $n = $token ? count(xh_gallery_photos($token)) : 0;
    echo '<tr><th>Ảnh trên host</th><td>' . ($token ? "<b>$n</b> ảnh trong <code>/anh-giao/$token/v/</code>" . ($n ? '' : ' — chưa có, hãy chạy <code>tools/them-anh-giao.py</code> rồi <code>tools/up-giao-anh.py</code> với mã này') : '—') . '</td></tr>';
    echo '</tbody></table>';
  }, 'xh_gallery', 'normal', 'high');
});

add_action('save_post_xh_gallery', function (int $id, WP_Post $p) {
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  if (!current_user_can('edit_post', $id)) return;
  if (isset($_POST['xh_gallery_nonce']) && wp_verify_nonce($_POST['xh_gallery_nonce'], 'xh_gallery_save')) {
    update_post_meta($id, 'quota', max(0, (int) ($_POST['xh_quota'] ?? 0)));
    update_post_meta($id, 'drive_url', esc_url_raw((string) ($_POST['xh_drive'] ?? '')));
    update_post_meta($id, 'allow_dl', empty($_POST['xh_allow_dl']) ? '0' : '1');
    $e = (string) ($_POST['xh_expires'] ?? '');
    update_post_meta($id, 'expires', preg_match('/^\d{4}-\d{2}-\d{2}$/', $e) ? $e : '');
  }
  // mã link riêng: tự sinh một lần, không đổi nữa (đổi sẽ làm hỏng link đã gửi khách)
  if (!get_post_meta($id, 'token', true) && $p->post_status !== 'auto-draft') {
    do { $t = strtolower(wp_generate_password(12, false)); } while (!preg_match(XH_GALLERY_TOKEN_RE, $t) || xh_gallery_by_token($t));
    update_post_meta($id, 'token', $t);
  }
}, 10, 2);

// danh sách: Khách · Ảnh · Đã chọn · Hạn · Trạng thái
add_filter('manage_xh_gallery_posts_columns', fn($c) => ['cb' => $c['cb'], 'title' => 'Khách', 'xh_n' => 'Ảnh', 'xh_picked' => 'Khách đã chọn', 'xh_exp' => 'Hạn xem', 'xh_link' => 'Link']);
add_action('manage_xh_gallery_posts_custom_column', function ($col, $id) {
  $token = (string) get_post_meta($id, 'token', true);
  if ($col === 'xh_n') echo $token ? count(xh_gallery_photos($token)) : '—';
  if ($col === 'xh_picked') {
    $n = count(xh_gallery_picks($id)); $at = (string) get_post_meta($id, 'submitted_at', true);
    echo $at ? '<b style="color:#2e7d32">' . $n . ' ảnh · đã gửi</b>' : ($n ? $n . ' ảnh (nháp)' : '—');
  }
  if ($col === 'xh_exp') echo esc_html((string) get_post_meta($id, 'expires', true) ?: '—');
  if ($col === 'xh_link' && $token) echo '<a href="' . esc_url(home_url("/giao-anh/$token/")) . '" target="_blank">Mở trang khách</a>';
}, 10, 2);

// ---------- kích thước ảnh nhỏ (cho lưới xếp khít) ----------
// Công cụ tools/them-anh-giao.py ghi manifest.json {"IMG_1.jpg":[w,h],…}; thiếu thì đọc từng file (chậm hơn, vẫn đúng).
function xh_gallery_sizes(string $token, array $names): array {
  $dir = xh_gallery_dir($token);
  $man = json_decode((string) @file_get_contents("$dir/manifest.json"), true);
  $man = is_array($man) ? $man : [];
  $out = [];
  foreach ($names as $n) {
    $wh = $man[$n] ?? null;
    if (!is_array($wh) || count($wh) < 2) { $i = @getimagesize("$dir/t/$n"); $wh = $i ? [$i[0], $i[1]] : [3, 2]; }
    $out[$n] = [max(1, (int) $wh[0]), max(1, (int) $wh[1])];
  }
  return $out;
}

// ---------- khách lưu nháp / gửi (REST, không cần đăng nhập: mã link là chìa khoá) ----------
// Lưu lựa chọn. $picks: ['IMG_1.jpg' => 'ghi chú']. Trả ['count'=>n] hoặc WP_Error (400 tên lạ · 403 vượt số ảnh).
function xh_gallery_save_picks(WP_Post $g, array $picks) {
  $valid = array_flip(xh_gallery_photos((string) get_post_meta($g->ID, 'token', true)));
  $clean = [];
  foreach ($picks as $name => $note) {
    $name = (string) $name;
    if (!isset($valid[$name])) return new WP_Error('ten_la', 'Ảnh không có trong bộ này', ['status' => 400]);
    $clean[$name] = mb_substr(trim(wp_strip_all_tags((string) $note)), 0, 200);
  }
  $quota = (int) get_post_meta($g->ID, 'quota', true);
  if ($quota > 0 && count($clean) > $quota) return new WP_Error('vuot_so_luong', "Chỉ được chọn tối đa $quota ảnh", ['status' => 403]);
  update_post_meta($g->ID, 'picks', $clean);
  delete_post_meta($g->ID, 'seen'); // có thay đổi mới → báo anh
  return ['count' => count($clean)];
}

// Bấm Gửi: đánh dấu + email báo anh.
function xh_gallery_submit(WP_Post $g) {
  $picks = xh_gallery_picks($g->ID);
  if (!$picks) return new WP_Error('chua_chon', 'Bạn chưa chọn ảnh nào', ['status' => 400]);
  $at = current_time('mysql');
  update_post_meta($g->ID, 'submitted_at', $at);
  delete_post_meta($g->ID, 'seen');
  $lines = [];
  foreach ($picks as $n => $note) $lines[] = $n . ($note !== '' ? "  — $note" : '');
  $body = 'Khách ' . $g->post_title . ' vừa gửi ' . count($picks) . " ảnh đã chọn:\n\n" . implode("\n", $lines)
    . "\n\nXem + copy tên file: " . admin_url("post.php?post={$g->ID}&action=edit");
  wp_mail(apply_filters('xh_gallery_notify_email', get_option('admin_email')), '[Giao ảnh] ' . $g->post_title . ' · ' . count($picks) . ' ảnh', $body);
  return ['submitted_at' => $at];
}

// giới hạn tần suất theo IP: tối đa 40 lần/phút
function xh_gallery_rate_ok(): bool {
  $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0');
  $k = 'xh_galrl_' . md5($ip);
  $n = (int) get_transient($k);
  if ($n >= 40) return false;
  set_transient($k, $n + 1, 60);
  return true;
}

add_action('rest_api_init', function () {
  foreach (['picks' => 'xh_gallery_rest_picks', 'submit' => 'xh_gallery_rest_submit'] as $route => $cb) {
    register_rest_route('xh/v1', "/gallery/(?P<token>[a-z0-9]{12})/$route", ['methods' => 'POST', 'callback' => $cb, 'permission_callback' => '__return_true']);
  }
});
function xh_gallery_rest_guard(WP_REST_Request $r) {
  if (!xh_gallery_rate_ok()) return new WP_Error('qua_nhieu', 'Thao tác quá nhanh, thử lại sau ít phút', ['status' => 429]);
  $g = xh_gallery_by_token((string) $r['token']);
  return $g ?: new WP_Error('khong_tim_thay', 'Không tìm thấy bộ ảnh', ['status' => 404]);
}
function xh_gallery_rest_picks(WP_REST_Request $r) {
  $g = xh_gallery_rest_guard($r);
  if (is_wp_error($g)) return $g;
  $p = $r->get_json_params()['picks'] ?? [];
  if (!is_array($p) || array_is_list($p) && $p) return new WP_Error('sai_dinh_dang', 'Dữ liệu không đúng', ['status' => 400]);
  $res = xh_gallery_save_picks($g, $p);
  return is_wp_error($res) ? $res : ['ok' => true] + $res;
}
function xh_gallery_rest_submit(WP_REST_Request $r) {
  $g = xh_gallery_rest_guard($r);
  if (is_wp_error($g)) return $g;
  $res = xh_gallery_submit($g);
  return is_wp_error($res) ? $res : ['ok' => true] + $res;
}
