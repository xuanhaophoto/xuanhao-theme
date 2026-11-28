<?php
// Đổi tên album hàng loạt từ CSV (slug, ten_moi_vi, ten_en, ten_ja). Chạy bằng WP-CLI trên LocalWP:
//   wp eval-file tools/doi-ten-album.php <đường dẫn csv>
// Ô trống thì giữ nguyên. Không đổi slug (link album giữ nguyên).
$csv = $args[0] ?? 'F:/Claude AI phim/XuanHao-Website/ten-album-moi-day-du.csv';
$f = fopen($csv, 'r');
$head = fgetcsv($f);
$head[0] = preg_replace('/^\xEF\xBB\xBF/', '', $head[0]);
$n = 0; $miss = [];
while (($r = fgetcsv($f)) !== false) {
  $row = array_combine($head, array_pad($r, count($head), ''));
  $p = get_page_by_path(trim($row['slug']), OBJECT, 'xh_album');
  if (!$p) { $miss[] = $row['slug']; continue; }
  if (trim($row['ten_moi_vi']) !== '') wp_update_post(['ID' => $p->ID, 'post_title' => trim($row['ten_moi_vi'])]);
  foreach (['en', 'ja'] as $l) if (trim($row["ten_$l"]) !== '') update_post_meta($p->ID, "title_$l", trim($row["ten_$l"]));
  $n++;
}
echo "Đã cập nhật $n album" . ($miss ? '; không thấy: ' . implode(', ', $miss) : '') . "\n";
