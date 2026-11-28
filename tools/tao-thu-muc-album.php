<?php
// Tạo thư mục thêm ảnh cho từng album: Source/album/<Thể loại>/<Tên album> [slug]
$root = 'F:/Claude AI phim/XuanHao-Website/Source/album';
$safe = fn($s) => trim(preg_replace('/[\\\\\/:*?"<>|]+/', '-', $s), " .");
$n = 0;
foreach (get_terms(['taxonomy' => 'xh_pf_cat', 'hide_empty' => false]) as $t) @mkdir("$root/" . $safe($t->name), 0777, true);
foreach (get_posts(['post_type' => 'xh_album', 'post_status' => ['publish', 'draft'], 'numberposts' => -1]) as $p) {
  $cat = xh_album_cat($p->ID);
  $d = "$root/" . $safe($cat ? $cat->name : 'Khác') . '/' . $safe($p->post_title) . ' [' . $p->post_name . ']';
  if (!is_dir($d)) { mkdir($d, 0777, true); $n++; }
}
echo "Tạo $n thư mục album trong $root\n";
