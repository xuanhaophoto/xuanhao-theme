<?php
// wp eval-file tools/trang-chia-anh.php → ../chia-anh-album.html. Tạo trang HTML chia lại ảnh giữa các album (ảnh nhỏ lấy từ host, cùng đường dẫn uploads).
$out = 'F:/Claude AI phim/XuanHao-Website/chia-anh-album.html';
$host = 'https://xuanhaophoto.com';
$fix = fn($u) => preg_replace('#^https?://[^/]+#', $host, $u);
$ps = get_posts(['post_type' => 'xh_album', 'post_status' => 'any', 'numberposts' => -1, 'orderby' => 'date', 'order' => 'DESC']);
$albums = [];
foreach ($ps as $p) {
  $cat = xh_album_cat($p->ID);
  $photos = [];
  foreach (xh_album_live_ids($p->ID) as $a) {
    $t = wp_get_attachment_image_src($a, 'xh-800');
    if (!$t) continue;
    $photos[] = ['file' => basename((string) get_attached_file($a)), 't' => $fix($t[0])];
  }
  $albums[] = ['slug' => $p->post_name, 'title' => $p->post_title, 'cat' => $cat ? $cat->slug : '', 'date' => (string) get_post_meta($p->ID, 'date', true), 'photos' => $photos];
}
$cats = array_map(fn($t) => ['slug' => $t->slug, 'name' => $t->name], get_terms(['taxonomy' => 'xh_pf_cat', 'hide_empty' => false]));
$tpl = file_get_contents(__DIR__ . '/chia-anh-tpl.html');
$data = wp_json_encode(['v' => date('Ymd-His'), 'albums' => $albums, 'cats' => $cats], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
file_put_contents($out, str_replace('/*DATA*/{}', $data, $tpl));
echo count($albums) . ' album, ' . array_sum(array_map(fn($a) => count($a['photos']), $albums)) . " ảnh -> $out\n";
