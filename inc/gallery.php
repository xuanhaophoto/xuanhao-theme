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
  $dir = xh_gallery_dir($token);
  // chỉ ảnh có đủ bản xem (v/) + ảnh nhỏ (t/), tên UTF-8 hợp lệ (tên hỏng làm JSON của trang rỗng → cả trang không chạy)
  foreach (@scandir("$dir/v") ?: [] as $f) if (preg_match('/\.jpe?g$/i', $f) && $f[0] !== '.' && mb_check_encoding($f, 'UTF-8') && is_file("$dir/t/$f")) $out[] = $f;
  natcasesort($out);
  return array_values($out);
}

// Ảnh bìa: tấm anh chọn trong admin (nếu còn trong bộ), không thì tấm đầu tiên. '' nếu bộ chưa có ảnh.
function xh_gallery_cover(int $id, ?array $photos = null): string {
  $photos ??= xh_gallery_photos((string) get_post_meta($id, 'token', true));
  $c = (string) get_post_meta($id, 'cover', true);
  return in_array($c, $photos, true) ? $c : ($photos[0] ?? '');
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
    $m = function ($k, $d = '') use ($p) { $v = (string) get_post_meta($p->ID, $k, true); return $v === '' ? $d : $v; }; // '0' là giá trị thật, không phải trống
    $token = $m('token');
    $url = $token ? home_url("/giao-anh/$token/") : '';
    echo '<table class="form-table"><tbody>';
    echo '<tr><th>Link gửi khách</th><td>' . ($token
      ? '<input type="text" readonly class="large-text" id="xh-gal-url" value="' . esc_attr($url) . '" onclick="this.select()"> <button type="button" class="button" onclick="navigator.clipboard.writeText(document.getElementById(\'xh-gal-url\').value);this.textContent=\'Đã copy\'">Copy</button>'
      : '<em>Bấm "Đăng" để tạo link riêng cho khách.</em>') . '</td></tr>';
    echo '<tr><th><label for="xh_quota">Số ảnh trong gói</label></th><td><input type="number" min="0" id="xh_quota" name="xh_quota" value="' . esc_attr($m('quota', '0')) . '"> <span class="description">Số ảnh trong gói (0 = không giới hạn). Khách vẫn chọn thêm được; ảnh vượt số này hiện "ngoài gói" để anh báo phí.</span></td></tr>';
    echo '<tr><th><label for="xh_drive">Link tải ảnh gốc (Google Drive)</label></th><td><input type="url" class="large-text" id="xh_drive" name="xh_drive" value="' . esc_attr($m('drive_url')) . '"><p class="description">Để trống thì nút "Tải ảnh gốc" ẩn. Dán link sau khi khách chốt hoặc thanh toán.</p></td></tr>';
    $allow = $p->post_status === 'auto-draft' || $m('allow_dl', '1') === '1';
    echo '<tr><th>Tải bản web</th><td><label><input type="checkbox" name="xh_allow_dl" value="1"' . ($allow ? ' checked' : '') . '> Cho khách tải từng ảnh (bản 1920px)</label></td></tr>';
    echo '<tr><th><label for="xh_expires">Hạn xem</label></th><td><input type="date" id="xh_expires" name="xh_expires" value="' . esc_attr($m('expires')) . '"> <span class="description">Quá hạn, link báo không tìm thấy. Để trống = không hạn.</span></td></tr>';
    $photos = $token ? xh_gallery_photos($token) : [];
    $n = count($photos);
    if ($photos) { // chọn ảnh bìa bằng hình (anh không đọc tên file khi chọn ảnh)
      $cur = (string) get_post_meta($p->ID, 'cover', true);
      $cur = in_array($cur, $photos, true) ? $cur : '';
      echo '<tr><th>Ảnh bìa</th><td><p class="description">Bấm chọn 1 tấm làm bìa trang khách (tràn cả màn hình). Không chọn = tự lấy tấm đầu tiên. Ảnh ngang hợp màn máy tính hơn, ảnh dọc hợp điện thoại.</p>'
        . '<div style="display:flex;flex-wrap:wrap;gap:8px;max-height:340px;overflow:auto;padding:4px">'
        . '<label style="width:110px;height:110px;display:grid;place-items:center;text-align:center;border:3px solid ' . ($cur === '' ? '#e8a948' : '#ddd') . ';border-radius:10px;cursor:pointer;font-size:12px"><input type="radio" name="xh_cover" value=""' . ($cur === '' ? ' checked' : '') . ' style="display:none" onchange="xhCover(this)">Tự động<br>(tấm đầu)</label>';
      foreach ($photos as $ph) {
        $on = $ph === $cur;
        echo '<label title="' . esc_attr($ph) . '" style="width:110px;height:110px;border:3px solid ' . ($on ? '#e8a948' : 'transparent') . ';border-radius:10px;overflow:hidden;cursor:pointer;position:relative"><input type="radio" name="xh_cover" value="' . esc_attr($ph) . '"' . ($on ? ' checked' : '') . ' style="display:none" onchange="xhCover(this)"><img src="' . esc_url(home_url('/anh-giao/' . $token . '/t/' . rawurlencode($ph))) . '" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block" alt="">'
          . '<button type="button" class="xh-del" data-name="' . esc_attr($ph) . '" title="Xoá ảnh này khỏi bộ" style="position:absolute;right:4px;top:4px;width:24px;height:24px;border:0;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font-size:16px;line-height:24px;cursor:pointer;padding:0">×</button></label>';
      }
      echo '</div><script>function xhCover(r){r.closest("div").querySelectorAll("label").forEach(function(l){l.style.borderColor=l.contains(r)?"#e8a948":(l.querySelector("img")?"transparent":"#ddd")})}</script></td></tr>';
    }
    echo '<tr><th>Ảnh trên host</th><td>' . ($token ? "<b>$n</b> ảnh" : '—') . '</td></tr>';
    echo '</tbody></table>';
  }, 'xh_gallery', 'normal', 'high');
  // ô kéo thả thêm ảnh (inc/giao-anh-admin.js)
  add_meta_box('xh_gallery_up', 'Thêm ảnh vào bộ', function (WP_Post $p) {
    $token = (string) get_post_meta($p->ID, 'token', true);
    if (!$token) { echo '<p><b>Bấm "Đăng" trước</b> để bộ ảnh có mã, rồi mới thêm ảnh.</p>'; return; }
    echo '<div id="xh-gal-up" data-id="' . $p->ID . '" data-nonce="' . esc_attr(wp_create_nonce("xh_gallery_up_{$p->ID}")) . '" data-ajax="' . esc_url(admin_url('admin-ajax.php')) . '" data-existing="' . esc_attr(wp_json_encode(xh_gallery_photos($token), JSON_UNESCAPED_UNICODE)) . '">'
      . '<style>#xh-gal-up .xh-drop{display:grid;place-items:center;gap:6px;min-height:150px;padding:20px;border:2px dashed #c9b28d;border-radius:14px;background:#fbf7f0;text-align:center;cursor:pointer;font-size:15px;transition:background .2s,border-color .2s}#xh-gal-up .xh-drop.is-over{background:#f4e3c3;border-color:#e8a948}#xh-gal-up .xh-drop b{font-size:17px}#xh-gal-up.is-busy .xh-drop{opacity:.5;pointer-events:none}#xh-gal-up progress{width:100%;height:12px;margin-top:10px}#xh-gal-up .xh-up-state{font-weight:600;margin:10px 0 0}#xh-gal-up .xh-up-err{color:#b32d2e;margin:8px 0 0 18px;list-style:disc}</style>'
      . '<label class="xh-drop"><b>Kéo thả ảnh hoặc cả thư mục ảnh vào đây</b><span>hoặc bấm để chọn ảnh (chọn được nhiều tấm cùng lúc)</span><span style="color:#8a7558;font-size:13px">Máy tính của anh tự thu nhỏ ảnh (1920px) rồi mới gửi lên, giữ nguyên tên file. Ảnh đã có trong bộ sẽ tự bỏ qua.</span>'
      . '<input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden></label>'
      . '<progress hidden></progress><p class="xh-up-state" aria-live="polite"></p><ul class="xh-up-err"></ul>'
      . '<p><button type="button" class="button button-primary xh-up-reload" hidden>Tải lại trang để thấy ảnh mới</button></p></div>';
  }, 'xh_gallery', 'normal', 'high');
});
add_action('admin_enqueue_scripts', function ($hook) {
  if (!in_array($hook, ['post.php', 'post-new.php'], true) || get_post_type() !== 'xh_gallery') return;
  $f = get_stylesheet_directory() . '/inc/giao-anh-admin.js';
  wp_enqueue_script('xh-giao-anh-admin', get_stylesheet_directory_uri() . '/inc/giao-anh-admin.js', [], (string) @filemtime($f), true);
});

add_action('save_post_xh_gallery', function (int $id, WP_Post $p) {
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  if (!current_user_can('edit_post', $id)) return;
  if (isset($_POST['xh_gallery_nonce']) && wp_verify_nonce($_POST['xh_gallery_nonce'], 'xh_gallery_save')) {
    update_post_meta($id, 'quota', max(0, (int) ($_POST['xh_quota'] ?? 0)));
    update_post_meta($id, 'drive_url', esc_url_raw((string) ($_POST['xh_drive'] ?? '')));
    update_post_meta($id, 'allow_dl', empty($_POST['xh_allow_dl']) ? '0' : '1');
    if (isset($_POST['xh_cover'])) update_post_meta($id, 'cover', wp_slash(mb_substr(wp_unslash((string) $_POST['xh_cover']), 0, 200))); // xh_gallery_cover() chỉ nhận tên có trong bộ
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
add_filter('manage_xh_gallery_posts_columns', fn($c) => ['cb' => $c['cb'], 'xh_cover' => '', 'title' => 'Khách', 'xh_n' => 'Ảnh', 'xh_picked' => 'Khách đã chọn', 'xh_exp' => 'Hạn xem', 'xh_link' => 'Link']);
add_action('manage_xh_gallery_posts_custom_column', function ($col, $id) {
  $token = (string) get_post_meta($id, 'token', true);
  if ($col === 'xh_cover' && $token && ($cv = xh_gallery_cover($id))) echo '<img class="xhc-img" src="' . esc_url(home_url('/anh-giao/' . $token . '/t/' . rawurlencode($cv))) . '" loading="lazy" alt="">';
  if ($col === 'xh_n') echo $token ? count(xh_gallery_photos($token)) : '—';
  if ($col === 'xh_picked') {
    $n = count(xh_gallery_picks($id)); $at = (string) get_post_meta($id, 'submitted_at', true);
    $ov = xh_gallery_over($id, $n);
    echo ($at ? '<b style="color:#2e7d32">' . $n . ' ảnh · đã gửi</b>' : ($n ? $n . ' ảnh (nháp)' : '—')) . ($ov ? ' <b style="color:#b32d2e">+' . $ov . ' ngoài gói</b>' : '');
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
  $bad = 0;
  foreach ($picks as $name => $note) {
    $name = (string) $name;
    if (!isset($valid[$name])) { $bad++; continue; } // ảnh không (còn) trong bộ → bỏ qua, không làm hỏng cả lần lưu
    $clean[$name] = is_scalar($note) ? mb_substr(trim(wp_strip_all_tags((string) $note)), 0, 200) : '';
  }
  if ($bad && !$clean && $picks) return new WP_Error('ten_la', 'Ảnh không có trong bộ này', ['status' => 400]);
  // giới hạn MỀM (anh chọn 29.11): khách chọn quá số ảnh của gói vẫn được, ảnh ngoài gói anh báo phí riêng
  $changed = $clean !== xh_gallery_picks($g->ID);
  if ($changed) {
    update_post_meta($g->ID, 'picks', wp_slash($clean)); // wp_slash: giữ nguyên dấu \ trong ghi chú
    delete_post_meta($g->ID, 'submitted_at'); // đổi lựa chọn sau khi gửi → thành nháp, khách phải bấm Gửi lại
    delete_post_meta($g->ID, 'seen');
  }
  return ['count' => count($clean), 'ignored' => $bad, 'changed' => $changed, 'over' => xh_gallery_over($g->ID, count($clean))];
}

// số ảnh khách chọn vượt gói (0 nếu không giới hạn hoặc chưa vượt)
function xh_gallery_over(int $id, ?int $count = null): int {
  $q = (int) get_post_meta($id, 'quota', true);
  $n = $count ?? count(xh_gallery_picks($id));
  return $q > 0 ? max(0, $n - $q) : 0;
}

// Bấm Gửi: đánh dấu + email báo anh.
function xh_gallery_submit(WP_Post $g) {
  $picks = xh_gallery_picks($g->ID);
  if (!$picks) return new WP_Error('chua_chon', 'Bạn chưa chọn ảnh nào', ['status' => 400]);
  $at = current_time('mysql');
  update_post_meta($g->ID, 'submitted_at', $at);
  delete_post_meta($g->ID, 'seen');
  // chống ngập hộp thư: danh sách giống lần gửi trước → không gửi email nữa; tối đa 1 email / 2 phút / bộ ảnh
  $hash = md5(wp_json_encode($picks));
  if (get_post_meta($g->ID, 'mail_hash', true) === $hash || get_transient('xh_galmail_' . $g->ID)) return ['submitted_at' => $at, 'mailed' => false];
  update_post_meta($g->ID, 'mail_hash', $hash);
  set_transient('xh_galmail_' . $g->ID, 1, 120);
  $lines = []; $q = (int) get_post_meta($g->ID, 'quota', true); $i = 0;
  foreach ($picks as $n => $note) $lines[] = $n . ($q > 0 && ++$i > $q ? '  [ngoài gói]' : '') . ($note !== '' ? "  — $note" : '');
  $over = xh_gallery_over($g->ID, count($picks));
  $body = 'Khách ' . $g->post_title . ' vừa gửi ' . count($picks) . ' ảnh đã chọn' . ($over ? " (gói $q ảnh, THÊM $over ảnh ngoài gói)" : '') . ":\n\n" . implode("\n", $lines)
    . "\n\nXem + copy tên file: " . admin_url("post.php?post={$g->ID}&action=edit");
  wp_mail(apply_filters('xh_gallery_notify_email', get_option('admin_email')), '[Giao ảnh] ' . $g->post_title . ' · ' . count($picks) . ' ảnh' . ($over ? " (+$over ngoài gói)" : ''), $body);
  return ['submitted_at' => $at, 'mailed' => true];
}

// giới hạn tần suất theo IP: tối đa 40 lần/phút
function xh_gallery_rate_ok(): bool {
  $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0'); // không tin header do khách gửi (giả được để né giới hạn)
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

// ---------- quản trị: anh nhận danh sách khách chọn ----------
// 'IMG_1234.jpg' => '', 'IMG_1250.jpg' => 'x'  →  "IMG_1234, IMG_1250" (dán được vào ô lọc tên file của Lightroom)
function xh_gallery_names_line(array $picks): string {
  return implode(', ', array_map(fn($n) => preg_replace('/\.jpe?g$/i', '', (string) $n), array_keys($picks)));
}

// Xoá cả thư mục ảnh của một bộ (chỉ trong ABSPATH/anh-giao/<mã>). true nếu hết hoặc đã không còn.
function xh_gallery_delete_dir(string $token): bool {
  if (!preg_match(XH_GALLERY_TOKEN_RE, $token)) return false;
  $dir = xh_gallery_dir($token);
  if (!is_dir($dir)) return true;
  $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
  foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
  @rmdir($dir);
  return !is_dir($dir);
}

add_action('add_meta_boxes_xh_gallery', function () {
  add_meta_box('xh_gallery_picks', 'Khách đã chọn', function (WP_Post $p) {
    $picks = xh_gallery_picks($p->ID);
    $at = (string) get_post_meta($p->ID, 'submitted_at', true);
    update_post_meta($p->ID, 'seen', '1'); // anh đã xem → hết số "mới"
    if (!$picks) { echo '<p>Khách chưa chọn ảnh nào.</p>'; return; }
    echo '<p>' . ($at ? '<b style="color:#2e7d32">Đã gửi lúc ' . esc_html(date_i18n('d/m/Y H:i', strtotime($at))) . '</b>' : '<b>Chưa bấm Gửi</b> (đây là bản nháp khách đang chọn)') . ' · ' . count($picks) . ' ảnh' . (($ov = xh_gallery_over($p->ID, count($picks))) ? ' · <b style="color:#b32d2e">' . $ov . ' ảnh ngoài gói</b> (gói ' . (int) get_post_meta($p->ID, 'quota', true) . ' ảnh, tính theo thứ tự khách chọn)' : '') . '</p>';
    $line = xh_gallery_names_line($picks);
    echo '<p><input type="text" readonly class="large-text" id="xh-gal-names" value="' . esc_attr($line) . '" onclick="this.select()"></p>';
    echo '<p><button type="button" class="button button-primary" onclick="navigator.clipboard.writeText(document.getElementById(\'xh-gal-names\').value);this.textContent=\'Đã copy ✓\'">Copy tên file</button> ';
    echo '<a class="button" href="' . esc_url(wp_nonce_url(admin_url("admin-post.php?action=xh_gallery_csv&id={$p->ID}"), "xh_gallery_csv_{$p->ID}")) . '">Tải CSV</a></p>';
    echo '<table class="widefat striped"><thead><tr><th style="width:40%">Tên file</th><th>Ghi chú của khách</th></tr></thead><tbody>';
    $q = (int) get_post_meta($p->ID, 'quota', true); $i = 0;
    foreach ($picks as $n => $note) echo '<tr><td><code>' . esc_html($n) . '</code>' . ($q > 0 && ++$i > $q ? ' <b style="color:#b32d2e">ngoài gói</b>' : '') . '</td><td>' . esc_html($note) . '</td></tr>';
    echo '</tbody></table>';
  }, 'xh_gallery', 'normal', 'default');
  add_meta_box('xh_gallery_clean', 'Dọn bộ ảnh', function (WP_Post $p) {
    $t = (string) get_post_meta($p->ID, 'token', true);
    echo '<p>Khách tải xong rồi thì xoá ảnh trên host cho nhẹ. Tên khách và danh sách đã chọn vẫn giữ.</p>';
    if (!$t) { echo '<p><em>Chưa có mã.</em></p>'; return; }
    $url = wp_nonce_url(admin_url("admin-post.php?action=xh_gallery_clean&id={$p->ID}"), "xh_gallery_clean_{$p->ID}");
    echo '<p><a class="button" href="' . esc_url($url) . '" onclick="return confirm(\'Xoá toàn bộ ảnh của bộ này trên host? Không hoàn tác được.\')">Xoá ảnh bộ này</a></p>';
    if (!empty($_GET['xh_cleaned'])) echo '<p><b>' . ($_GET['xh_cleaned'] === '1' ? 'Đã xoá ảnh.' : 'Không xoá được bằng web (host không cho). Hãy chạy: <code>python -X utf8 tools/up-giao-anh.py - ' . esc_html($t) . ' --xoa</code>') . '</b></p>';
  }, 'xh_gallery', 'side', 'default');
});

add_action('admin_post_xh_gallery_csv', function () {
  $id = (int) ($_GET['id'] ?? 0);
  if (!$id || get_post_type($id) !== 'xh_gallery' || !current_user_can('edit_post', $id) || !wp_verify_nonce($_GET['_wpnonce'] ?? '', "xh_gallery_csv_$id")) wp_die('Không được phép');
  nocache_headers();
  header('Content-Type: text/csv; charset=utf-8');
  header('Content-Disposition: attachment; filename="anh-chon-' . sanitize_title(get_the_title($id)) . '.csv"');
  $o = fopen('php://output', 'w');
  fwrite($o, "\xEF\xBB\xBF"); // để Excel đọc đúng tiếng Việt
  fputcsv($o, ['file', 'note']);
  $safe = fn($v) => preg_match('/^[=+\-@	]/', (string) $v) ? "'" . $v : $v; // chặn công thức Excel trong chữ khách gõ
  foreach (xh_gallery_picks($id) as $n => $note) fputcsv($o, [$safe($n), $safe($note)]);
  exit;
});

add_action('admin_post_xh_gallery_clean', function () {
  $id = (int) ($_GET['id'] ?? 0);
  if (!$id || get_post_type($id) !== 'xh_gallery' || !current_user_can('edit_post', $id) || !wp_verify_nonce($_GET['_wpnonce'] ?? '', "xh_gallery_clean_$id")) wp_die('Không được phép');
  $ok = xh_gallery_delete_dir((string) get_post_meta($id, 'token', true));
  wp_safe_redirect(add_query_arg('xh_cleaned', $ok ? '1' : '0', admin_url("post.php?post=$id&action=edit")));
  exit;
});

// số bộ ảnh khách đã gửi mà anh chưa xem, cạnh tên mục (giống Khách đặt lịch)
add_action('admin_menu', function () {
  global $menu;
  $n = count(get_posts(['post_type' => 'xh_gallery', 'numberposts' => 99, 'fields' => 'ids', 'meta_query' => [['key' => 'submitted_at', 'compare' => 'EXISTS'], ['key' => 'seen', 'compare' => 'NOT EXISTS']]]));
  if (!$n) return;
  foreach ($menu as &$m) if (($m[2] ?? '') === 'edit.php?post_type=xh_gallery') $m[0] .= " <span class=\"awaiting-mod\">$n</span>";
}, 99);

// xoá hẳn bộ ảnh (dọn Thùng rác) → xoá luôn thư mục ảnh trên host, không để ảnh mồ côi
add_action('before_delete_post', function (int $id) {
  if (get_post_type($id) === 'xh_gallery') xh_gallery_delete_dir((string) get_post_meta($id, 'token', true));
});

// ---------- anh tự thêm ảnh trong wp-admin (kéo thả) ----------
// Trình duyệt của anh tự thu nhỏ ảnh (1920 + 600, inc/giao-anh-admin.js) rồi mới gửi lên → host nhẹ, không cần chạy công cụ trên máy.
function xh_gallery_valid_name(string $n): bool {
  return $n !== '' && mb_strlen($n) <= 150 && mb_check_encoding($n, 'UTF-8') && $n[0] !== '.' && basename($n) === $n
    && !preg_match('#[%/\\\\<>:"|?*\x00-\x1f]#', $n) && (bool) preg_match('/\.jpg$/', $n);
}

// Lưu 1 ảnh (đã thu nhỏ) vào bộ. $vFile/$tFile: đường dẫn file tạm. Trả true hoặc WP_Error.
function xh_gallery_store_photo(string $token, string $name, string $vFile, string $tFile) {
  if (!preg_match(XH_GALLERY_TOKEN_RE, $token)) return new WP_Error('ma_sai', 'Mã bộ ảnh sai');
  if (!xh_gallery_valid_name($name)) return new WP_Error('ten_sai', "Tên file không dùng được: $name");
  foreach ([[$vFile, 1930], [$tFile, 610]] as [$f, $max]) {
    $i = @getimagesize($f);
    if (!$i || $i[2] !== IMAGETYPE_JPEG || max($i[0], $i[1]) > $max) return new WP_Error('anh_sai', "File không phải ảnh JPG đã thu nhỏ: $name");
  }
  $dir = xh_gallery_dir($token);
  foreach (xh_gallery_photos($token) as $old) if ($old !== $name && strtolower($old) === strtolower($name)) return new WP_Error('trung_ten', "Trùng tên (chỉ khác hoa/thường) với $old");
  foreach (["$dir/v", "$dir/t"] as $d) if (!is_dir($d) && !wp_mkdir_p($d)) return new WP_Error('thu_muc', 'Không tạo được thư mục ảnh trên host');
  foreach ([dirname($dir), $dir] as $d) if (!is_file("$d/index.html")) @file_put_contents("$d/index.html", ''); // chặn liệt kê thư mục (/anh-giao/ và /anh-giao/<mã>/)
  if (!@copy($vFile, "$dir/v/$name") || !@copy($tFile, "$dir/t/$name")) return new WP_Error('luu', 'Không lưu được file');
  $t = getimagesize("$dir/t/$name");
  $fh = fopen("$dir/manifest.json", 'c+'); // khoá file: nhiều ảnh up cùng lúc
  if ($fh && flock($fh, LOCK_EX)) {
    $m = json_decode(stream_get_contents($fh), true) ?: [];
    $m[$name] = [$t[0], $t[1]];
    ftruncate($fh, 0); rewind($fh); fwrite($fh, wp_json_encode($m, JSON_UNESCAPED_UNICODE)); fflush($fh); flock($fh, LOCK_UN);
  }
  if ($fh) fclose($fh);
  return true;
}

function xh_gallery_delete_photo(string $token, string $name): bool {
  if (!preg_match(XH_GALLERY_TOKEN_RE, $token) || !xh_gallery_valid_name($name)) return false;
  $dir = xh_gallery_dir($token);
  @unlink("$dir/v/$name"); @unlink("$dir/t/$name");
  $m = json_decode((string) @file_get_contents("$dir/manifest.json"), true);
  if (is_array($m) && isset($m[$name])) { unset($m[$name]); @file_put_contents("$dir/manifest.json", wp_json_encode($m, JSON_UNESCAPED_UNICODE)); }
  return !is_file("$dir/v/$name");
}

function xh_gallery_ajax_guard(): WP_Post {
  $id = (int) ($_POST['id'] ?? 0);
  $p = get_post($id);
  if (!$p || $p->post_type !== 'xh_gallery' || !current_user_can('edit_post', $id) || !check_ajax_referer("xh_gallery_up_$id", 'nonce', false)) wp_send_json_error('Không được phép', 403);
  if (!get_post_meta($id, 'token', true)) wp_send_json_error('Bấm Đăng bộ ảnh trước để có mã', 400);
  return $p;
}
add_action('wp_ajax_xh_gallery_upload', function () {
  $p = xh_gallery_ajax_guard();
  $f = $_FILES;
  if (empty($f['v']['tmp_name']) || empty($f['t']['tmp_name']) || !is_uploaded_file($f['v']['tmp_name']) || !is_uploaded_file($f['t']['tmp_name'])) wp_send_json_error('Thiếu file', 400);
  $r = xh_gallery_store_photo((string) get_post_meta($p->ID, 'token', true), wp_unslash((string) ($_POST['name'] ?? '')), $f['v']['tmp_name'], $f['t']['tmp_name']);
  is_wp_error($r) ? wp_send_json_error($r->get_error_message(), 400) : wp_send_json_success();
});
add_action('wp_ajax_xh_gallery_delphoto', function () {
  $p = xh_gallery_ajax_guard();
  xh_gallery_delete_photo((string) get_post_meta($p->ID, 'token', true), wp_unslash((string) ($_POST['name'] ?? ''))) ? wp_send_json_success() : wp_send_json_error('Không xoá được', 400);
});
