<?php
// Áp file kết quả của trang chia-anh-album.html vào WordPress (chạy bằng WP-CLI):
//   wp eval-file tools/chia-anh-album.php <file.json>
// JSON: { newAlbums: [{slug:"moi-1", title, cat}], renames: {slug: "tên mới"}, final: [{slug, photos: [tên file ảnh…]}] }
// Ảnh nhận theo TÊN FILE (giống nhau trên máy và host, ID có thể khác). Album hết ảnh → cho vào Thùng rác (khôi phục được).
$in = json_decode(file_get_contents($args[0]), true);
if (!$in || empty($in['final'])) exit("File JSON không đúng\n");

global $wpdb;
$byFile = [];
foreach ($wpdb->get_results("SELECT post_id, meta_value FROM $wpdb->postmeta WHERE meta_key = '_wp_attached_file'") as $r)
  $byFile[basename($r->meta_value)] = (int) $r->post_id;

$slug2id = [];
// gồm cả album trong Thùng rác (WP đổi slug thành "<slug>__trashed") để chuyển ảnh vào lại được
foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft', 'pending', 'private', 'trash'], 'numberposts' => -1]) as $p)
  $slug2id[preg_replace('/__trashed$/', '', $p->post_name)] = $p->ID;

foreach ($in['newAlbums'] ?? [] as $n) {
  $id = wp_insert_post(['post_type' => 'xh_album', 'post_status' => 'publish', 'post_title' => $n['title']]);
  if (is_wp_error($id)) { echo "Lỗi tạo album {$n['title']}\n"; continue; }
  if (!empty($n['cat'])) wp_set_object_terms($id, $n['cat'], 'xh_pf_cat');
  $slug2id[$n['slug']] = $id;
  echo "Tạo album mới: {$n['title']} (" . get_post_field('post_name', $id) . ")\n";
}

foreach ($in['renames'] ?? [] as $slug => $title)
  if (isset($slug2id[$slug]) && trim($title) !== '') wp_update_post(['ID' => $slug2id[$slug], 'post_title' => trim($title)]);

$miss = []; $trash = []; $done = 0;
foreach ($in['final'] as $a) {
  $id = $slug2id[$a['slug']] ?? 0;
  if (!$id) { $miss[] = 'album ' . $a['slug']; continue; }
  $ids = [];
  foreach ($a['photos'] as $f) { if (isset($byFile[$f])) $ids[] = $byFile[$f]; else $miss[] = "ảnh $f"; }
  update_post_meta($id, 'photos', $ids);
  if (!in_array((int) get_post_meta($id, 'cover', true), $ids, true)) update_post_meta($id, 'cover', $ids[0] ?? '');
  if (!$ids && get_post_status($id) !== 'trash') { wp_trash_post($id); $trash[] = $a['slug']; }
  if ($ids && get_post_status($id) === 'trash') { // có ảnh trở lại → lấy khỏi Thùng rác, trả slug cũ
    wp_untrash_post($id); wp_update_post(['ID' => $id, 'post_status' => 'publish', 'post_name' => $a['slug']]);
  }
  $done++;
}
echo "Đã cập nhật $done album" . ($trash ? '; vào Thùng rác (hết ảnh): ' . implode(', ', $trash) : '') . ($miss ? '; KHÔNG THẤY: ' . implode(', ', $miss) : '') . "\n";
