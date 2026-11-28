<?php
// Thêm ảnh từ Source/album — BƯỚC 0 và BƯỚC 2 (chạy bằng WP-CLI trên LocalWP):
//   wp eval-file tools/nhap-anh-album.php xuat   → ghi Source/album/_web/album-hien-tai.json (ảnh đang có từng album)
//   wp eval-file tools/nhap-anh-album.php          → đọc _web/nhap.json (do them-anh-album.py --make tạo), đưa ảnh vào Thư viện + nối vào cuối album
// Chỉ tạo các cỡ theme dùng (thumbnail, medium, xh-800, xh-1600) để đỡ nặng host. Thông số máy (EXIF) lấy từ ảnh JPG gốc.
$web = 'F:/Claude AI phim/XuanHao-Website/Source/album/_web';
global $wpdb;

if (in_array('xuat', $args, true)) {
  $albums = [];
  foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft'], 'numberposts' => -1]) as $p)
    $albums[$p->post_name] = array_map(fn($a) => basename((string) get_attached_file($a)), xh_album_live_ids($p->ID));
  $used = array_map('basename', $wpdb->get_col("SELECT meta_value FROM $wpdb->postmeta WHERE meta_key = '_wp_attached_file'"));
  @mkdir($web, 0777, true);
  file_put_contents("$web/album-hien-tai.json", wp_json_encode(['albums' => $albums, 'used' => array_values($used)], JSON_UNESCAPED_UNICODE));
  echo count($albums) . " album, " . count($used) . " file đã có → $web/album-hien-tai.json\n";
  return;
}

$jobs = json_decode((string) @file_get_contents("$web/nhap.json"), true);
if (!$jobs) exit("Không có _web/nhap.json\n");
$stateFile = "$web/da-nhap.json";
$done = json_decode((string) @file_get_contents($stateFile), true) ?: [];
require_once ABSPATH . 'wp-admin/includes/image.php';
add_filter('intermediate_image_sizes_advanced', fn($s) => array_intersect_key($s, array_flip(['thumbnail', 'medium', 'xh-800', 'xh-1600'])));
add_filter('big_image_size_threshold', '__return_false');

$slug2id = [];
foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft'], 'numberposts' => -1]) as $p) $slug2id[$p->post_name] = $p->ID;
$newIds = []; $add = []; $n = 0;
$up = wp_upload_dir();
foreach ($jobs as $j) {
  if (isset($done[$j['rel']])) continue;
  if ($j['album']) { $aid = $slug2id[$j['album']] ?? 0; }
  else {
    $aid = $newIds[$j['newTitle']] ?? 0;
    if (!$aid) {
      $aid = wp_insert_post(['post_type' => 'xh_album', 'post_status' => 'publish', 'post_title' => $j['newTitle']]);
      if ($j['cat']) wp_set_object_terms($aid, $j['cat'], 'xh_pf_cat');
      $newIds[$j['newTitle']] = $aid;
      echo 'Tạo album mới: ' . $j['newTitle'] . ' (' . get_post_field('post_name', $aid) . ")\n";
    }
  }
  if (!$aid) { echo "Không thấy album {$j['album']} cho {$j['rel']}\n"; continue; }
  $dest = $up['path'] . '/' . $j['name'] . '.webp';
  if (file_exists($dest)) { echo "Đã có file {$j['name']}.webp — bỏ qua\n"; continue; }
  copy("$web/{$j['name']}.webp", $dest);
  copy("$web/{$j['name']}-zoom.webp", $up['path'] . '/' . $j['name'] . '-zoom.webp');
  $att = wp_insert_attachment(['post_mime_type' => 'image/webp', 'post_title' => $j['name'], 'post_status' => 'inherit'], $dest);
  $meta = wp_generate_attachment_metadata($att, $dest);
  $exif = wp_read_image_metadata($j['src']);
  if ($exif) $meta['image_meta'] = array_merge($meta['image_meta'] ?? [], array_filter($exif));
  wp_update_attachment_metadata($att, $meta);
  $add[$aid][] = $att;
  $done[$j['rel']] = $j['name'] . '.webp';
  if (++$n % 25 === 0) { file_put_contents($stateFile, wp_json_encode($done, JSON_UNESCAPED_UNICODE)); echo "… $n ảnh\n"; }
}
foreach ($add as $aid => $ids) {
  $cur = xh_album_photo_ids($aid);
  update_post_meta($aid, 'photos', array_values(array_merge($cur, $ids)));
  if (!$cur) update_post_meta($aid, 'cover', $ids[0]);
  echo get_the_title($aid) . ': +' . count($ids) . " ảnh\n";
}
file_put_contents($stateFile, wp_json_encode($done, JSON_UNESCAPED_UNICODE));
echo "Xong: đã nhập $n ảnh\n";
