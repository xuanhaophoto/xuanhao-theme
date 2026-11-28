<?php
// Đồng bộ Portfolio từ máy (LocalWP) lên host mà KHÔNG chép database:
// - Máy: `wp eval-file tools/xuat-dong-bo.php` ghi uploads/xh-sync/portfolio.json (album: tên VI/EN/JA, thể loại, trạng thái, ảnh theo TÊN FILE;
//   ảnh mới: đường dẫn + metadata các cỡ đã tạo sẵn) → FTP file json + file ảnh lên host.
// - Host: wp-admin → Album → "Đồng bộ từ máy" → Xem trước → Áp dụng. Ảnh mới chỉ ghi vào Thư viện (không xử lý ảnh trên host).
if (!defined('ABSPATH')) exit;

add_action('admin_menu', function () {
  add_submenu_page('edit.php?post_type=xh_album', 'Đồng bộ từ máy', 'Đồng bộ từ máy', 'manage_options', 'xh-pf-sync', 'xh_pf_sync_page');
});

function xh_pf_sync_file(): string { return wp_upload_dir()['basedir'] . '/xh-sync/portfolio.json'; }

// chạy (hoặc xem trước) đồng bộ; trả về các dòng báo cáo
function xh_pf_sync_run(array $in, bool $apply): array {
  global $wpdb;
  $log = [];
  $byFile = [];
  foreach ($wpdb->get_results("SELECT post_id, meta_value FROM $wpdb->postmeta WHERE meta_key = '_wp_attached_file'") as $r) $byFile[$r->meta_value] = (int) $r->post_id;
  $base = wp_upload_dir()['basedir'];

  // 1) ảnh mới: ghi vào Thư viện (file đã up sẵn qua FTP)
  $newAtt = 0; $missing = [];
  foreach ($in['attachments'] ?? [] as $a) {
    if (isset($byFile[$a['file']])) continue;
    if (!file_exists("$base/{$a['file']}")) { $missing[] = $a['file']; continue; }
    $newAtt++;
    if (!$apply) continue;
    $id = wp_insert_attachment(['post_mime_type' => $a['mime'] ?? 'image/webp', 'post_title' => $a['title'] ?? basename($a['file']), 'post_status' => 'inherit'], "$base/{$a['file']}");
    if (is_wp_error($id) || !$id) { $log[] = "Lỗi ghi ảnh {$a['file']}"; continue; }
    wp_update_attachment_metadata($id, $a['meta']);
    if (!empty($a['xh_meta'])) update_post_meta($id, 'xh_meta', $a['xh_meta']);
    $byFile[$a['file']] = $id;
  }
  $log[] = "Ảnh mới ghi vào Thư viện: $newAtt" . ($missing ? ' — THIẾU FILE trên host (' . count($missing) . '): ' . implode(', ', array_slice($missing, 0, 8)) : '');

  // 2) album: tìm theo slug (kể cả trong Thùng rác), tạo nếu chưa có, cập nhật tên/ảnh/trạng thái
  $slug2id = [];
  foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft', 'pending', 'private', 'trash'], 'numberposts' => -1]) as $p)
    $slug2id[preg_replace('/__trashed$/', '', $p->post_name)] = $p->ID;
  $seen = [];
  foreach ($in['albums'] ?? [] as $al) {
    $slug = $al['slug']; $id = $slug2id[$slug] ?? 0; $seen[$slug] = 1;
    $ids = []; $lost = [];
    foreach ($al['photos'] as $f) { if (isset($byFile[$f])) $ids[] = $byFile[$f]; else $lost[] = $f; }
    if ($id) {
      $old = array_map(fn($a) => (string) get_post_meta($a, '_wp_attached_file', true), xh_album_photo_ids($id));
      $drop = array_diff($old, $al['photos']);
      $chg = [];
      if (get_post_field('post_title', $id) !== $al['title']) $chg[] = 'tên → ' . $al['title'];
      if ($old !== $al['photos']) $chg[] = 'ảnh ' . count($old) . ' → ' . count($ids) . ($drop ? ' (bỏ ' . count($drop) . ')' : '');
      $st = get_post_status($id); if ($st !== $al['status']) $chg[] = "trạng thái $st → {$al['status']}";
      if ($chg) $log[] = "• $slug: " . implode('; ', $chg);
    } else {
      $log[] = "• TẠO album mới $slug: {$al['title']} (" . count($ids) . ' ảnh)';
    }
    if ($lost) $log[] = "  ! $slug thiếu ảnh trên host: " . implode(', ', array_slice($lost, 0, 6));
    if (!$apply) continue;
    if (!$id) {
      $id = wp_insert_post(['post_type' => 'xh_album', 'post_status' => 'publish', 'post_title' => $al['title'], 'post_name' => $slug]);
      if (is_wp_error($id) || !$id) { $log[] = "Lỗi tạo album $slug"; continue; }
    }
    if (get_post_status($id) === 'trash' && $al['status'] !== 'trash') wp_untrash_post($id);
    wp_update_post(['ID' => $id, 'post_title' => $al['title'], 'post_name' => $slug, 'post_status' => $al['status'] === 'trash' ? 'publish' : $al['status']]);
    if (!empty($al['cat'])) wp_set_object_terms($id, $al['cat'], 'xh_pf_cat');
    foreach (['title_en', 'title_ja', 'date'] as $k) if (isset($al[$k])) update_post_meta($id, $k, $al[$k]);
    update_post_meta($id, 'photos', $ids);
    $cover = isset($al['cover'], $byFile[$al['cover']]) ? $byFile[$al['cover']] : '';
    update_post_meta($id, 'cover', $cover);
    if ($al['status'] === 'trash') wp_trash_post($id);
  }
  foreach ($slug2id as $slug => $id) if (!isset($seen[$slug]) && get_post_status($id) !== 'trash') $log[] = "• (không có trong file, giữ nguyên) $slug";
  $log[] = $apply ? 'ĐÃ ÁP DỤNG.' : 'Đây là bản XEM TRƯỚC — chưa đổi gì.';
  return $log;
}

function xh_pf_sync_page(): void {
  if (!current_user_can('manage_options')) return;
  $f = xh_pf_sync_file();
  echo '<div class="wrap"><h1>Đồng bộ Portfolio từ máy</h1>';
  $in = file_exists($f) ? json_decode((string) file_get_contents($f), true) : null;
  if (!$in) { echo '<p>Chưa có file <code>' . esc_html(str_replace(ABSPATH, '/', $f)) . '</code> (Maika up qua FTP).</p></div>'; return; }
  printf('<p>File từ máy: tạo lúc <b>%s</b> — %d album, %d ảnh mới.</p>', esc_html($in['created'] ?? '?'), count($in['albums'] ?? []), count($in['attachments'] ?? []));
  $mode = $_POST['xh_sync'] ?? '';
  if ($mode && check_admin_referer('xh_pf_sync')) {
    @set_time_limit(300);
    $log = xh_pf_sync_run($in, $mode === 'apply');
    echo '<pre style="background:#fff;border:1px solid #ccd0d4;padding:12px;max-height:60vh;overflow:auto;white-space:pre-wrap">' . esc_html(implode("\n", $log)) . '</pre>';
  }
  echo '<form method="post">';
  wp_nonce_field('xh_pf_sync');
  echo '<p><button class="button" name="xh_sync" value="preview">Xem trước</button> ';
  echo '<button class="button button-primary" name="xh_sync" value="apply" onclick="return confirm(\'Áp dụng thay đổi Portfolio từ máy lên web?\')">Áp dụng</button></p></form></div>';
}
