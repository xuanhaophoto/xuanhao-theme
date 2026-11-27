<?php
// Portfolio dạng Album (docs/superpowers/specs/2026-11-26-portfolio-album-design.md)
// - Thể loại: taxonomy xh_pf_cat (tên VI = tên term; term meta name_en, name_ja, order)
// - Album: post type xh_album; meta photos (ID ảnh theo thứ tự), cover, featured, date, title_en/ja, place_*, story_*
// - Ảnh: attachment; meta xh_meta (thông số tự nhập, ghi đè EXIF)
if (!defined('ABSPATH')) exit;

const XH_PF_SEED = [
  ['portrait', 'Chân dung', 'Portrait', 'ポートレート'], ['kids', 'Trẻ em', 'Kids', 'キッズ'], ['product', 'Sản phẩm', 'Product', '商品'],
  ['food', 'Ẩm thực', 'Food', '料理'], ['interior', 'Nội thất', 'Interior', 'インテリア'], ['wedding', 'Cưới', 'Wedding', 'ウェディング'],
  ['event', 'Sự kiện', 'Event', 'イベント'],
];

add_action('init', function () {
  register_taxonomy('xh_pf_cat', 'xh_album', [
    'labels' => ['name' => 'Thể loại', 'singular_name' => 'Thể loại', 'add_new_item' => 'Thêm thể loại', 'edit_item' => 'Sửa thể loại',
      'search_items' => 'Tìm thể loại', 'not_found' => 'Chưa có thể loại'],
    'public' => false, 'show_ui' => true, 'show_admin_column' => true, 'hierarchical' => false, 'rewrite' => false, 'meta_box_cb' => false,
  ]);
  register_post_type('xh_album', [
    'labels' => ['name' => 'Portfolio', 'singular_name' => 'Album', 'menu_name' => 'Portfolio', 'all_items' => 'Album', 'add_new' => 'Thêm album',
      'add_new_item' => 'Thêm album mới', 'edit_item' => 'Sửa album', 'search_items' => 'Tìm album', 'not_found' => 'Chưa có album nào'],
    'public' => true, 'publicly_queryable' => false, 'rewrite' => false, 'query_var' => false, 'show_in_rest' => false,
    'menu_position' => 6, 'menu_icon' => 'dashicons-format-gallery', 'supports' => ['title'],
  ]);
  // tạo sẵn 7 thể loại lần đầu
  if (!get_option('xh_pf_seeded')) {
    foreach (XH_PF_SEED as $i => [$slug, $vi, $en, $ja]) {
      $t = term_exists($slug, 'xh_pf_cat') ?: wp_insert_term($vi, 'xh_pf_cat', ['slug' => $slug]);
      if (is_wp_error($t)) continue;
      update_term_meta($t['term_id'], 'name_en', $en);
      update_term_meta($t['term_id'], 'name_ja', $ja);
      update_term_meta($t['term_id'], 'order', $i + 1);
    }
    update_option('xh_pf_seeded', 1);
  }
});

// ---------- hàm dùng chung ----------
function xh_pf_cats(): array {
  $t = get_terms(['taxonomy' => 'xh_pf_cat', 'hide_empty' => false]);
  if (is_wp_error($t)) return [];
  usort($t, fn($a, $b) => ((int) get_term_meta($a->term_id, 'order', true)) <=> ((int) get_term_meta($b->term_id, 'order', true)) ?: strcmp($a->name, $b->name));
  return $t;
}

function xh_pf_cat_name(?WP_Term $t): string {
  if (!$t) return '';
  $l = xh_lang();
  $v = $l === 'vi' ? '' : (string) get_term_meta($t->term_id, "name_$l", true);
  return html_entity_decode($v !== '' ? $v : $t->name, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function xh_album_cat(int $id): ?WP_Term {
  $t = get_the_terms($id, 'xh_pf_cat');
  return is_array($t) && $t ? $t[0] : null;
}

function xh_album_title(int $id): string {
  $l = xh_lang();
  $v = $l === 'vi' ? '' : (string) get_post_meta($id, "title_$l", true);
  return $v !== '' ? $v : (string) get_post_field('post_title', $id, 'raw'); // thô: không đổi & → &#038;
}

function xh_album_place(int $id): string {
  return xh_meta_lang($id, 'place');
}

// Câu chuyện: ở EN/JA mà chưa dịch → '' (ẩn, không hiện tiếng Việt giữa trang)
function xh_album_story(int $id): string {
  return (string) get_post_meta($id, 'story_' . xh_lang(), true);
}

function xh_album_photo_ids(int $id): array {
  $p = get_post_meta($id, 'photos', true);
  return is_array($p) ? array_values(array_filter(array_map('intval', $p))) : [];
}

// id ảnh còn tồn tại (bỏ ảnh đã xoá khỏi Thư viện)
function xh_album_live_ids(int $id): array {
  return array_values(array_filter(xh_album_photo_ids($id), fn($a) => get_post_type($a) === 'attachment'));
}

// chữ alt chung của ảnh trong album: tiêu đề · thể loại · Xuân Hào
function xh_album_alt(int $id): string {
  return implode(' · ', array_filter([xh_album_title($id), xh_pf_cat_name(xh_album_cat($id)), 'Xuân Hào']));
}

// thông tin 1 ảnh (các cỡ, thông số) hoặc null nếu không đọc được
function xh_photo(int $a, string $alt): ?array {
  $s = wp_get_attachment_image_src($a, 'xh-800');
  if (!$s) return null;
  $f = wp_get_attachment_image_src($a, 'xh-1600') ?: $s;
  $x = wp_get_attachment_image_src($a, 'xh-2560');
  $m = (string) get_post_meta($a, 'xh_meta', true);
  return ['id' => $a, 'dl' => (string) wp_get_attachment_url($a), 'src' => $s[0], 'full' => $f[0], 'xl' => $x && $x[1] > $f[1] ? $x[0] : '', 'w' => (int) $s[1], 'h' => (int) $s[2],
    'meta' => $m !== '' ? $m : xh_pf_exif($a), 'alt' => $alt];
}

function xh_album_photos(int $id): array {
  static $cache = [];
  $key = $id . '|' . xh_lang();
  if (isset($cache[$key])) return $cache[$key];
  _prime_post_caches(xh_album_photo_ids($id), false, true); // đọc mọi ảnh + meta trong 2 truy vấn thay vì từng ảnh
  $ids = xh_album_live_ids($id);
  $n = count($ids);
  $alt0 = xh_album_alt($id);
  $out = [];
  foreach ($ids as $i => $a) if ($p = xh_photo($a, $alt0 . ' · ' . ($i + 1) . '/' . $n)) $out[] = $p;
  return $cache[$key] = $out;
}

// điểm cắt ảnh bìa tràn màn hình (object-position): chọn tay, hoặc tự động — ảnh dọc giữ phần trên (thường là mặt)
function xh_album_cover_pos(int $id, array $cover): string {
  $map = ['top' => '50% 15%', 'center' => '50% 50%', 'bottom' => '50% 85%'];
  $p = (string) get_post_meta($id, 'cover_pos', true);
  return $map[$p] ?? ($cover['h'] > $cover['w'] ? '50% 22%' : '50% 45%');
}

// ảnh bìa: chỉ đọc đúng 1 ảnh (ảnh ★ nếu còn, không thì ảnh đầu)
function xh_album_cover(int $id): ?array {
  $ids = xh_album_live_ids($id);
  if (!$ids) return null;
  $c = (int) get_post_meta($id, 'cover', true);
  if (!in_array($c, $ids, true)) $c = $ids[0];
  return xh_photo($c, xh_album_alt($id)) ?? (count($ids) > 1 ? xh_photo($ids[1], xh_album_alt($id)) : null);
}

// Album hiện ngoài web: Đã đăng (+ Nháp khi xem dev); nổi bật trước, rồi ngày chụp mới → cũ
function xh_albums(): array {
  $list = get_posts(['post_type' => 'xh_album', 'post_status' => xh_is_dev() ? ['publish', 'draft'] : 'publish', 'numberposts' => -1]);
  usort($list, fn($a, $b) => ((int) get_post_meta($b->ID, 'featured', true)) <=> ((int) get_post_meta($a->ID, 'featured', true))
    ?: strcmp((string) get_post_meta($b->ID, 'date', true), (string) get_post_meta($a->ID, 'date', true)) ?: $b->ID <=> $a->ID);
  return $list;
}

function xh_album_by_slug(string $slug): ?WP_Post {
  $p = get_posts(['post_type' => 'xh_album', 'name' => sanitize_title($slug), 'post_status' => xh_is_dev() ? ['publish', 'draft'] : 'publish', 'numberposts' => 1]);
  return $p[0] ?? null;
}

// ---------- trang /portfolio/: lưới album ----------
// album có ảnh (album rỗng không hiện thẻ), kèm bìa + vài ảnh để "lướt" khi rê chuột
function xh_pf_cards(): array {
  static $cards = null;
  if ($cards !== null) return $cards;
  $cards = [];
  $albums = xh_albums();
  // thẻ chỉ cần ảnh bìa + 3 ảnh lướt: nạp sẵn mọi ảnh của mọi album trong vài truy vấn (nhanh dù có hàng nghìn ảnh)
  $all = [];
  foreach ($albums as $p) array_push($all, ...xh_album_photo_ids($p->ID));
  if ($all) _prime_post_caches(array_unique($all), false, true);
  foreach ($albums as $p) {
    $cover = xh_album_cover($p->ID);
    if (!$cover) continue;
    $peek = [];
    foreach (xh_album_live_ids($p->ID) as $a) {
      if (count($peek) === 3) break;
      if ($a !== $cover['id'] && ($s = wp_get_attachment_image_src($a, 'xh-800'))) $peek[] = $s[0];
    }
    $cards[] = ['post' => $p, 'cover' => $cover, 'cat' => xh_album_cat($p->ID), 'peek' => $peek];
  }
  return $cards;
}

function xh_pf_chips(): void {
  $cards = xh_pf_cards();
  $count = []; $cover = [];
  foreach ($cards as $c) {
    if (!$c['cat']) continue;
    $sl = $c['cat']->slug;
    $count[$sl] = ($count[$sl] ?? 0) + 1;
    if (!isset($cover[$sl])) $cover[$sl] = $c['cover']['src']; // ảnh bìa album đầu tiên của thể loại → hiện trong "ống kính"
  }
  $pad = fn($n) => str_pad((string) $n, 2, '0', STR_PAD_LEFT);
  // "Tất cả": ghép 4 ảnh bìa đầu thành một ống kính
  $mos = '';
  foreach (array_slice($cards, 0, 4) as $c) $mos .= '<img src="' . esc_url($c['cover']['src']) . '" alt="" loading="lazy" decoding="async">';
  echo '<button type="button" data-cat="all" aria-pressed="true" class="is-on"><span class="pf-lens"><span class="pf-lens__mos">' . $mos . '</span></span><span class="pf-chip__t">Tất cả <sup>' . $pad(count($cards)) . '</sup></span></button>';
  foreach (xh_pf_cats() as $t) {
    if (empty($count[$t->slug])) continue;
    printf('<button type="button" data-cat="%s" aria-pressed="false"><span class="pf-lens"><img src="%s" alt="" loading="lazy" decoding="async"></span><span class="pf-chip__t">%s <sup>%s</sup></span></button>', esc_attr($t->slug), esc_url($cover[$t->slug] ?? ''), xh_text(xh_pf_cat_name($t)), $pad($count[$t->slug]));
  }
}

function xh_pf_album_cards(): void {
  foreach (xh_pf_cards() as $i => $c) {
    $p = $c['post'];
    $cv = $c['cover'];
    $r = $cv['h'] > 0 ? round($cv['w'] / $cv['h'], 4) : 1.5; // tỉ lệ ảnh bìa → hình dạng thẻ
    echo "\n      " . '<a class="al-card" style="--r:' . $r . '" data-cat="' . esc_attr($c['cat']->slug ?? '') . '" data-l href="/portfolio/' . esc_attr($p->post_name) . '/"'
      . ' data-peek="' . esc_attr(implode('|', $c['peek'])) . '">'
      . '<span class="al-card__media"><img src="' . esc_url($cv['src']) . '" srcset="' . esc_url($cv['src']) . ' 800w, ' . esc_url($cv['full']) . ' 1600w" sizes="(max-width: 479px) 100vw, (max-width: 1023px) 50vw, 33vw" width="' . (int) $cv['w'] . '" height="' . (int) $cv['h'] . '" alt="' . esc_attr($cv['alt']) . '"' . ($i > 1 ? ' loading="lazy"' : '') . ' decoding="async" />'
      . '<span class="pf-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></span>'
      . '<span class="al-card__text"><span class="al-card__title">' . xh_text(xh_album_title($p->ID)) . '</span>'
      . '</span></a>';
  }
  if (!xh_pf_cards()) echo '<p class="al-empty">Các album đang được cập nhật.</p>';
  echo "\n    ";
}

// ngày chụp sớm nhất trong EXIF của các ảnh (Y-m-d) hoặc ''
function xh_album_exif_date(array $ids): string {
  $ts = [];
  foreach ($ids as $a) {
    $t = (int) (wp_get_attachment_metadata($a)['image_meta']['created_timestamp'] ?? 0);
    if ($t > 0) $ts[] = $t;
  }
  return $ts ? gmdate('Y-m-d', min($ts)) : '';
}

// ---------- trang quản trị: thể loại ----------
$xh_term_fields = function ($term = null) {
  $v = fn($k) => $term ? esc_attr((string) get_term_meta($term->term_id, $k, true)) : '';
  foreach (['name_en' => 'Tên tiếng Anh', 'name_ja' => 'Tên tiếng Nhật', 'order' => 'Thứ tự (số nhỏ đứng trước)'] as $k => $label) {
    echo $term
      ? "<tr class=\"form-field\"><th><label for=\"xh-$k\">$label</label></th><td><input id=\"xh-$k\" name=\"xh_$k\" type=\"text\" value=\"{$v($k)}\"></td></tr>"
      : "<div class=\"form-field\"><label for=\"xh-$k\">$label</label><input id=\"xh-$k\" name=\"xh_$k\" type=\"text\"></div>";
  }
};
add_action('xh_pf_cat_add_form_fields', fn() => $xh_term_fields());
add_action('xh_pf_cat_edit_form_fields', fn($t) => $xh_term_fields($t));
$xh_term_save = function ($tid) {
  if (!current_user_can('manage_categories')) return;
  foreach (['name_en', 'name_ja'] as $k) if (isset($_POST["xh_$k"])) update_term_meta($tid, $k, sanitize_text_field(wp_unslash($_POST["xh_$k"])));
  if (isset($_POST['xh_order'])) update_term_meta($tid, 'order', (int) $_POST['xh_order']);
};
add_action('created_xh_pf_cat', $xh_term_save);
add_action('edited_xh_pf_cat', $xh_term_save);
add_filter('manage_edit-xh_pf_cat_columns', fn($c) => ['cb' => $c['cb'], 'name' => 'Tên (VI)', 'xh_en' => 'EN', 'xh_ja' => 'JP', 'xh_order' => 'Thứ tự', 'posts' => 'Số album']);
add_filter('manage_xh_pf_cat_custom_column', function ($out, $col, $tid) {
  $map = ['xh_en' => 'name_en', 'xh_ja' => 'name_ja', 'xh_order' => 'order'];
  return isset($map[$col]) ? esc_html((string) get_term_meta($tid, $map[$col], true)) : $out;
}, 10, 3);

// ---------- trang quản trị: album ----------
add_filter('enter_title_here', fn($t, $post) => $post->post_type === 'xh_album' ? 'Tiêu đề album (tiếng Việt), vd. Kaho · Đà Lạt' : $t, 10, 2);
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Portfolio', admin_url('edit.php?post_type=xh_album'), 'Album ảnh: thêm album, kéo thả ảnh, chọn bìa']]));

add_action('admin_enqueue_scripts', function ($hook) {
  if (!in_array($hook, ['post.php', 'post-new.php'], true) || get_post_type() !== 'xh_album') return;
  wp_enqueue_media();
  wp_enqueue_script('jquery-ui-sortable');
});

add_action('add_meta_boxes_xh_album', function () {
  add_meta_box('xh_album_photos', 'Ảnh trong album', 'xh_album_photos_box', 'xh_album', 'normal', 'high');
  add_meta_box('xh_album_text', 'Chữ theo ngôn ngữ', 'xh_album_text_box', 'xh_album', 'normal', 'default');
  add_meta_box('xh_album_info', 'Thông tin album', 'xh_album_info_box', 'xh_album', 'side', 'high');
});

function xh_album_info_box(WP_Post $p): void {
  wp_nonce_field('xh_album', 'xh_album_nonce');
  $cur = xh_album_cat($p->ID);
  echo '<p><label><b>Thể loại</b></label><br><select name="xh_cat" style="width:100%"><option value="">— chọn —</option>';
  foreach (xh_pf_cats() as $t) printf('<option value="%d"%s>%s</option>', $t->term_id, selected($cur?->term_id, $t->term_id, false), esc_html($t->name));
  echo '</select> <a href="' . esc_url(admin_url('edit-tags.php?taxonomy=xh_pf_cat&post_type=xh_album')) . '">Quản lý thể loại</a></p>';
  printf('<p><label><b>Ngày chụp</b></label><br><input type="date" name="xh_date" value="%s" style="width:100%%"><span class="description">Để trống: tự lấy từ EXIF ảnh</span></p>', esc_attr((string) get_post_meta($p->ID, 'date', true)));
  $pos = (string) get_post_meta($p->ID, 'cover_pos', true);
  echo '<p><label><b>Vị trí cắt ảnh bìa</b></label><br><select name="xh_cover_pos" style="width:100%">';
  foreach (['' => 'Tự động (ảnh dọc: ưu tiên phần trên, chỗ mặt)', 'top' => 'Phần trên', 'center' => 'Giữa', 'bottom' => 'Phần dưới'] as $k => $v) printf('<option value="%s"%s>%s</option>', $k, selected($pos, $k, false), $v);
  echo '</select><span class="description">Bìa tràn màn hình bị cắt bớt: chọn phần giữ lại</span></p>';
  printf('<p><label><input type="checkbox" name="xh_featured" value="1"%s> Album nổi bật (ô to, đứng đầu)</label></p>', checked(get_post_meta($p->ID, 'featured', true), '1', false));
}

function xh_album_text_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  echo '<p class="xh-help">Chỉ cần gõ tiếng Việt. Ô EN/JP để trống thì bản EN/JP hiện tiêu đề và địa điểm tiếng Việt, còn <b>câu chuyện tự ẩn</b>. Muốn dịch, nhắn Maika.</p>';
  echo '<table class="xh-langs"><thead><tr><th></th>';
  foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
  echo '</tr></thead><tbody><tr><th>Tiêu đề</th><td><em>Ô tiêu đề ở trên</em></td>';
  foreach (['en', 'ja'] as $l) printf('<td><input type="text" name="xh_title_%s" value="%s"></td>', $l, esc_attr($m("title_$l")));
  echo '</tr><tr><th>Địa điểm</th>';
  foreach (array_keys(XH_LANGS) as $l) printf('<td><input type="text" name="xh_place_%s" value="%s"%s></td>', $l, esc_attr($m("place_$l")), $l === 'vi' ? ' placeholder="vd. Đà Lạt"' : '');
  echo '</tr><tr><th>Câu chuyện<br><small>2–3 câu</small></th>';
  foreach (array_keys(XH_LANGS) as $l) printf('<td><textarea name="xh_story_%s">%s</textarea></td>', $l, esc_textarea($m("story_$l")));
  echo '</tr></tbody></table>';
}

function xh_album_photos_box(WP_Post $p): void {
  $items = [];
  $cover = (int) get_post_meta($p->ID, 'cover', true);
  foreach (xh_album_photo_ids($p->ID) as $a) {
    $t = wp_get_attachment_image_src($a, 'medium');
    if (!$t) continue;
    $items[] = ['id' => $a, 'thumb' => $t[0], 'meta' => (string) get_post_meta($a, 'xh_meta', true), 'exif' => xh_pf_exif($a)];
  }
  ?>
  <p class="xh-help"><b>Kéo thả ảnh</b> (nhiều ảnh hoặc cả thư mục) vào khung này, hoặc bấm nút. Kéo ảnh để đổi thứ tự · ★ chọn bìa · × bỏ khỏi album. Ô thông số để trống = tự lấy EXIF.</p>
  <div class="xh-al__drop" id="xh-al-drop"><span>Thả ảnh vào đây</span> <button type="button" class="button" id="xh-al-add">+ Thêm ảnh</button> <span class="xh-al__status"></span></div>
  <ul class="xh-al__grid" id="xh-al-grid"></ul>
  <input type="hidden" name="xh_photos" id="xh-al-photos" value="<?php echo esc_attr(wp_json_encode(array_column($items, 'id'))); ?>">
  <input type="hidden" name="xh_cover" id="xh-al-cover" value="<?php echo esc_attr((string) $cover); ?>">
  <input type="hidden" name="xh_metas" id="xh-al-metas">
  <style>
    .xh-al__drop { border: 2px dashed #c9b796; border-radius: 10px; padding: 22px; text-align: center; color: #7f4a0e; background: #fbf7f0; }
    .xh-al__drop.is-over { border-color: #e49c23; background: #fdf0da; }
    .xh-al__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin: 14px 0 0; }
    .xh-al__grid li { position: relative; margin: 0; background: #fff; border: 1px solid #dcd2c2; border-radius: 8px; padding: 5px; cursor: grab; }
    .xh-al__grid li.is-cover { border-color: #e49c23; box-shadow: 0 0 0 2px #e49c23; }
    .xh-al__grid img { width: 100%; height: 130px; object-fit: cover; border-radius: 4px; display: block; }
    .xh-al__grid input { width: 100%; margin-top: 5px; font-size: 11px; }
    .xh-al__grid .n { position: absolute; top: 9px; left: 9px; background: #2a2118; color: #fff; font-size: 11px; padding: 1px 6px; border-radius: 9px; }
    .xh-al__grid button { position: absolute; top: 7px; border: 0; border-radius: 50%; width: 24px; height: 24px; cursor: pointer; line-height: 1; }
    .xh-al__grid .x { right: 7px; background: #b32d2e; color: #fff; }
    .xh-al__grid .star { right: 35px; background: rgba(255,255,255,.9); color: #b79d78; }
    .xh-al__grid .is-cover .star { background: #e49c23; color: #2a2118; }
    .xh-al__grid .ui-sortable-placeholder { border: 2px dashed #e49c23; visibility: visible !important; }
  </style>
  <script>
  jQuery(function ($) {
    let items = <?php echo wp_json_encode($items, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?>;
    const $g = $('#xh-al-grid'), $cover = $('#xh-al-cover'), $st = $('.xh-al__status');
    const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const read = () => { items = $g.children().map(function () { const it = $(this).data('it'); it.meta = $(this).find('input').val(); return it; }).get(); };
    function draw() {
      const cv = +$cover.val() || (items[0] && items[0].id);
      $g.empty();
      items.forEach((it, i) => $('<li>').toggleClass('is-cover', it.id === cv).data('it', it).html(
        `<span class="n">${i + 1}</span><button type="button" class="star" title="Chọn làm ảnh bìa">★</button><button type="button" class="x" title="Bỏ khỏi album">×</button>` +
        `<img src="${esc(it.thumb)}" alt="" loading="lazy"><input type="text" value="${esc(it.meta)}" placeholder="${esc(it.exif || 'Thông số (không có EXIF)')}">`).appendTo($g));
      $('#xh-al-photos').val(JSON.stringify(items.map((x) => x.id)));
      $('#xh-al-metas').val(JSON.stringify(Object.fromEntries(items.map((x) => [x.id, x.meta || '']))));
    }
    const add = (a) => {
      if (items.some((x) => x.id === a.id)) return;
      const im = a.image_meta || {};
      const sp = +im.shutter_speed;
      const ss = sp >= 1 ? sp + 's' : sp > 0 ? '1/' + Math.round(1 / sp) : '';
      const exif = a.xh_exif || (im.iso ? [`ISO ${im.iso}`, ss, im.aperture ? `f/${+(+im.aperture).toFixed(1)}` : '', im.focal_length ? Math.round(im.focal_length) + 'mm' : ''].filter(Boolean).join(' · ') : '');
      items.push({ id: a.id, thumb: (a.sizes && (a.sizes.medium || a.sizes.full) || {}).url || a.url, meta: '', exif });
    };
    $g.sortable({ update: () => { read(); draw(); } });
    $g.on('click', '.x', function () { read(); const id = $(this).closest('li').data('it').id; items = items.filter((x) => x.id !== id); if (+$cover.val() === id) $cover.val(''); draw(); });
    $g.on('click', '.star', function () { read(); $cover.val($(this).closest('li').data('it').id); draw(); });
    $g.on('change', 'input', () => { read(); draw(); });
    // nút: chọn từ Thư viện Media (hoặc tải lên trong hộp thoại)
    let frame;
    $('#xh-al-add').on('click', () => {
      frame = frame || wp.media({ title: 'Chọn ảnh cho album', button: { text: 'Thêm vào album' }, library: { type: 'image' }, multiple: 'add' });
      frame.off('select').on('select', () => { read(); frame.state().get('selection').each((m) => add(m.toJSON())); draw(); });
      frame.open();
    });
    // thả file thẳng vào khung: tải lên bằng uploader của WordPress
    if (window.wp && wp.Uploader) {
      let pending = 0;
      const up = new wp.Uploader({
        browser: $('<span>').appendTo('body').hide(), dropzone: $('#xh-al-drop'),
        params: { post_id: <?php echo (int) $p->ID; ?> },
        plupload: { filters: { mime_types: [{ title: 'Ảnh', extensions: 'jpg,jpeg,png,webp' }] } },
        added: () => { pending++; $st.text(`Đang tải ${pending} ảnh…`); },
        success: (att) => { read(); add(att.toJSON()); draw(); pending--; $st.text(pending ? `Đang tải ${pending} ảnh…` : 'Đã tải xong ✓'); },
        error: (msg) => { pending = Math.max(0, pending - 1); $st.text('Lỗi: ' + msg); },
      });
      $('#xh-al-drop').on('dragenter dragover', function () { $(this).addClass('is-over'); }).on('dragleave drop', function () { $(this).removeClass('is-over'); });
    }
    $('#post').on('submit', () => { read(); draw(); });
    draw();
  });
  </script>
  <?php
}

add_action('save_post_xh_album', function ($id) {
  if (!isset($_POST['xh_album_nonce']) || !wp_verify_nonce($_POST['xh_album_nonce'], 'xh_album') || !current_user_can('edit_post', $id)) return;
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  $in = wp_unslash($_POST);
  // ô ảnh thiếu/trống (vd. JS trang quản trị lỗi) → giữ nguyên danh sách ảnh cũ, không xoá
  $raw = trim((string) ($in['xh_photos'] ?? ''));
  $dec = $raw === '' ? null : json_decode($raw, true);
  if (is_array($dec)) {
    $ids = array_values(array_filter(array_map('intval', $dec), fn($a) => get_post_type($a) === 'attachment'));
    update_post_meta($id, 'photos', $ids);
  } else $ids = xh_album_photo_ids($id);
  foreach ((array) json_decode((string) ($in['xh_metas'] ?? '{}'), true) as $a => $m) {
    if (in_array((int) $a, $ids, true) && current_user_can('edit_post', (int) $a)) update_post_meta((int) $a, 'xh_meta', sanitize_text_field((string) $m));
  }
  $cv = (int) ($in['xh_cover'] ?? 0);
  update_post_meta($id, 'cover', in_array($cv, $ids, true) ? $cv : '');
  update_post_meta($id, 'featured', empty($in['xh_featured']) ? '' : '1');
  update_post_meta($id, 'cover_pos', in_array($in['xh_cover_pos'] ?? '', ['top', 'center', 'bottom'], true) ? $in['xh_cover_pos'] : '');
  $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($in['xh_date'] ?? '')) ? $in['xh_date'] : xh_album_exif_date($ids);
  update_post_meta($id, 'date', $date);
  wp_set_object_terms($id, ($c = (int) ($in['xh_cat'] ?? 0)) ? [$c] : [], 'xh_pf_cat');
  foreach (['en', 'ja'] as $l) update_post_meta($id, "title_$l", sanitize_text_field($in["xh_title_$l"] ?? ''));
  foreach (array_keys(XH_LANGS) as $l) {
    update_post_meta($id, "place_$l", sanitize_text_field($in["xh_place_$l"] ?? ''));
    update_post_meta($id, "story_$l", sanitize_textarea_field($in["xh_story_$l"] ?? ''));
  }
});

// ảnh trả về cho JS quản trị (chọn/tải lên) kèm thông số EXIF đã định dạng
add_filter('wp_prepare_attachment_for_js', function ($r, $att) {
  if (str_starts_with((string) $att->post_mime_type, 'image/')) $r['xh_exif'] = xh_pf_exif($att->ID);
  return $r;
}, 10, 2);

// cột danh sách album
add_filter('manage_xh_album_posts_columns', fn($c) => ['cb' => $c['cb'], 'xh_cover' => '', 'title' => 'Album', 'taxonomy-xh_pf_cat' => 'Thể loại', 'xh_n' => 'Số ảnh', 'xh_date' => 'Ngày chụp', 'xh_feat' => 'Nổi bật']);
add_action('manage_xh_album_posts_custom_column', function ($col, $id) {
  if ($col === 'xh_cover' && ($c = xh_album_cover($id))) {
    $t = wp_get_attachment_image_src($c['id'], 'thumbnail');
    if ($t) echo '<img src="' . esc_url($t[0]) . '" width="60" height="60" style="object-fit:cover;border-radius:4px" alt="">';
  }
  if ($col === 'xh_n') echo count(xh_album_live_ids($id));
  if ($col === 'xh_date' && ($d = (string) get_post_meta($id, 'date', true))) echo esc_html(date_i18n('d/m/Y', strtotime($d)));
  if ($col === 'xh_feat') echo get_post_meta($id, 'featured', true) ? '★' : '';
}, 10, 2);
add_action('admin_head-edit.php', function () {
  if (($_GET['post_type'] ?? '') === 'xh_album') echo '<style>.column-xh_cover{width:70px}</style>';
});
// album Nháp cũng có slug (WordPress mặc định để trống tới khi Đăng) → xem thử được ở dev
add_filter('wp_insert_post_data', function ($d, $arr) {
  // link gọn: chỉ chữ không dấu + số + gạch ngang (bỏ "·", "&"…), cả khi Đăng
  if ($d['post_type'] === 'xh_album' && $d['post_title'] !== '' && $d['post_status'] !== 'auto-draft'
    && ($d['post_name'] === '' || str_contains($d['post_name'], '%'))) {
    $clean = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(remove_accents(wp_unslash($d['post_title'])))), '-') ?: 'album';
    $d['post_name'] = wp_unique_post_slug($clean, (int) ($arr['ID'] ?? 0), 'publish', 'xh_album', 0);
  }
  return $d;
}, 10, 2);
// đường dẫn "Xem" trong quản trị trỏ về trang album
add_filter('post_type_link', fn($url, $post) => $post->post_type === 'xh_album' ? home_url('/portfolio/' . $post->post_name . '/') : $url, 10, 2);
