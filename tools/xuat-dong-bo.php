<?php
// Xuất trạng thái Portfolio trên máy → uploads/xh-sync/portfolio.json (cho trang wp-admin "Đồng bộ từ máy" trên host).
//   wp eval-file tools/xuat-dong-bo.php
// Ảnh nhận theo đường dẫn tương đối trong uploads (vd. 2026/11/img-9111.webp) — giống nhau trên máy và host.
$rel = fn($a) => (string) get_post_meta($a, '_wp_attached_file', true);
$albums = []; $att = [];
foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft', 'trash'], 'numberposts' => -1, 'orderby' => 'ID', 'order' => 'ASC']) as $p) {
  $ids = xh_album_live_ids($p->ID);
  $cat = xh_album_cat($p->ID);
  $c = (int) get_post_meta($p->ID, 'cover', true);
  $albums[] = ['slug' => preg_replace('/__trashed$/', '', $p->post_name), 'title' => $p->post_title, 'status' => $p->post_status,
    'title_en' => (string) get_post_meta($p->ID, 'title_en', true), 'title_ja' => (string) get_post_meta($p->ID, 'title_ja', true),
    'date' => (string) get_post_meta($p->ID, 'date', true), 'cat' => $cat ? $cat->slug : '',
    'cover' => $c && in_array($c, $ids, true) ? $rel($c) : '', 'photos' => array_map($rel, $ids)];
  foreach ($ids as $a) $att[$a] = ['file' => $rel($a), 'title' => get_the_title($a), 'mime' => get_post_mime_type($a),
    'meta' => wp_get_attachment_metadata($a), 'xh_meta' => (string) get_post_meta($a, 'xh_meta', true)];
}
$dir = wp_upload_dir()['basedir'] . '/xh-sync';
@mkdir($dir, 0777, true);
file_put_contents("$dir/portfolio.json", wp_json_encode(['created' => current_time('mysql'), 'albums' => $albums, 'attachments' => array_values($att)], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo count($albums) . ' album, ' . count($att) . " ảnh → $dir/portfolio.json\n";
