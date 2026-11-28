<?php
// Tài nguyên — cửa hàng chia sẻ (docs/superpowers/specs/2026-11-26-tai-nguyen-design.md)
// - Món: post type xh_res; ảnh đại diện = featured image; meta price, file (ID file trong Thư viện), link, buy,
//   source, source_url, gallery (ID ảnh phụ), title_en/ja, desc_vi/en/ja, dl (lượt tải)
// - Loại: taxonomy xh_res_type (1 loại/món) · Dùng cho: xh_res_app (nhiều) — term meta name_en, name_ja, short, order
// - Trang: /tai-nguyen/ (templates/tai-nguyen.php), /tai-nguyen/<slug>/ (templates/resource.php), /tai-nguyen/<slug>/tai/ (đếm + chuyển sang file)
if (!defined('ABSPATH')) exit;

const XH_RES_SEED = [
  'xh_res_type' => [['preset', 'Preset', 'Preset', 'プリセット', ''], ['font', 'Font', 'Font', 'フォント', ''], ['brush', 'Brush', 'Brush', 'ブラシ', ''],
    ['phan-mem', 'Phần mềm', 'Software', 'ソフトウェア', ''], ['lut', 'LUT', 'LUT', 'LUT', '']],
  'xh_res_app' => [['lightroom', 'Lightroom', '', '', 'LR'], ['photoshop', 'Photoshop', '', '', 'PS'], ['camera-raw', 'Camera Raw', '', '', 'ACR'],
    ['premiere', 'Premiere', '', '', 'PR'], ['after-effects', 'After Effects', '', '', 'AE'], ['davinci', 'DaVinci Resolve', '', '', 'DR']],
];

add_action('init', function () {
  $tax = fn($one, $many) => ['labels' => ['name' => $many, 'singular_name' => $one, 'add_new_item' => "Thêm $one", 'edit_item' => "Sửa $one",
    'search_items' => "Tìm $one", 'not_found' => "Chưa có $one"], 'public' => false, 'show_ui' => true, 'show_admin_column' => true,
    'hierarchical' => false, 'rewrite' => false, 'meta_box_cb' => false];
  register_taxonomy('xh_res_type', 'xh_res', $tax('loại', 'Loại'));
  register_taxonomy('xh_res_app', 'xh_res', $tax('phần mềm', 'Dùng cho'));
  register_post_type('xh_res', [
    'labels' => ['name' => 'Tài nguyên', 'singular_name' => 'Món', 'menu_name' => 'Tài nguyên', 'all_items' => 'Tất cả món', 'add_new' => 'Thêm món',
      'add_new_item' => 'Thêm món mới', 'edit_item' => 'Sửa món', 'search_items' => 'Tìm món', 'not_found' => 'Chưa có món nào',
      'featured_image' => 'Ảnh đại diện', 'set_featured_image' => 'Chọn ảnh đại diện', 'remove_featured_image' => 'Bỏ ảnh đại diện', 'use_featured_image' => 'Dùng làm ảnh đại diện'],
    'public' => true, 'publicly_queryable' => false, 'rewrite' => false, 'query_var' => false, 'show_in_rest' => false,
    'menu_position' => 7, 'menu_icon' => 'dashicons-download', 'supports' => ['title', 'thumbnail'],
  ]);
  if (!get_option('xh_res_seeded')) {
    foreach (XH_RES_SEED as $tx => $rows) foreach ($rows as $i => [$slug, $vi, $en, $ja, $short]) {
      $t = term_exists($slug, $tx) ?: wp_insert_term($vi, $tx, ['slug' => $slug]);
      if (is_wp_error($t)) continue;
      foreach (['name_en' => $en, 'name_ja' => $ja, 'short' => $short, 'order' => $i + 1] as $k => $v) update_term_meta($t['term_id'], $k, $v);
    }
    update_option('xh_res_seeded', 1);
  }
});

// ---------- hàm dùng chung ----------
function xh_res_terms(string $tax): array {
  $t = get_terms(['taxonomy' => $tax, 'hide_empty' => false]);
  if (is_wp_error($t)) return [];
  usort($t, fn($a, $b) => ((int) get_term_meta($a->term_id, 'order', true)) <=> ((int) get_term_meta($b->term_id, 'order', true)) ?: strcmp($a->name, $b->name));
  return $t;
}

// tên theo ngôn ngữ đang xem (trống → tên tiếng Việt); $short: tên ngắn cho tag (LR, PS…)
function xh_res_term_name(WP_Term $t, bool $short = false): string {
  $l = xh_lang();
  $v = $short ? (string) get_term_meta($t->term_id, 'short', true) : '';
  if ($v === '' && $l !== 'vi') $v = (string) get_term_meta($t->term_id, "name_$l", true);
  return html_entity_decode($v !== '' ? $v : $t->name, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

function xh_res_type(int $id): ?WP_Term {
  $t = get_the_terms($id, 'xh_res_type');
  return is_array($t) && $t ? $t[0] : null;
}

function xh_res_apps(int $id): array {
  $t = get_the_terms($id, 'xh_res_app');
  if (!is_array($t)) return [];
  usort($t, fn($a, $b) => ((int) get_term_meta($a->term_id, 'order', true)) <=> ((int) get_term_meta($b->term_id, 'order', true)));
  return $t;
}

function xh_res_title(int $id): string {
  $l = xh_lang();
  $v = $l === 'vi' ? '' : (string) get_post_meta($id, "title_$l", true);
  return $v !== '' ? $v : (string) get_post_field('post_title', $id, 'raw');
}

// mô tả: EN/JA chưa dịch → '' (ẩn)
function xh_res_desc(int $id): string {
  return (string) get_post_meta($id, 'desc_' . xh_lang(), true);
}

function xh_res_price(int $id): int {
  return max(0, (int) preg_replace('/\D/', '', (string) get_post_meta($id, 'price', true)));
}

function xh_res_price_label(int $id): string {
  $p = xh_res_price($id);
  return $p === 0 ? 'FREE' : number_format($p, 0, ',', '.') . 'đ';
}

// file tải thẳng: ['url', 'size' (chữ), 'ext'] hoặc null
function xh_res_file(int $id): ?array {
  $a = (int) get_post_meta($id, 'file', true);
  if (!$a || get_post_type($a) !== 'attachment') return null;
  $path = get_attached_file($a);
  $url = (string) wp_get_attachment_url($a);
  if ($url === '') return null;
  $bytes = $path && is_file($path) ? (int) filesize($path) : 0;
  return ['url' => $url, 'size' => $bytes ? size_format($bytes, $bytes >= MB_IN_BYTES ? 1 : 0) : '', 'ext' => strtolower(pathinfo($url, PATHINFO_EXTENSION))];
}

function xh_res_link(int $id): string {
  return esc_url_raw((string) get_post_meta($id, 'link', true));
}

// nút chính: ['kind' => download|buy|none, 'href', 'note'] — món có giá: link mua hoặc Zalo
function xh_res_action(WP_Post $p): array {
  if (xh_res_price($p->ID) > 0) {
    $buy = esc_url_raw((string) get_post_meta($p->ID, 'buy', true));
    return ['kind' => 'buy', 'href' => $buy !== '' ? $buy : 'https://zalo.me/' . xh_setting('zalo'), 'note' => $buy !== '' ? '' : 'zalo'];
  }
  $f = xh_res_file($p->ID);
  if ($f) return ['kind' => 'download', 'href' => '/tai-nguyen/' . $p->post_name . '/tai/', 'note' => trim($f['size'] . ($f['ext'] ? ' · .' . $f['ext'] : ''), ' ·')];
  if (xh_res_link($p->ID) !== '') return ['kind' => 'download', 'href' => '/tai-nguyen/' . $p->post_name . '/tai/', 'note' => 'link'];
  return ['kind' => 'none', 'href' => '', 'note' => ''];
}

// ảnh: ['src' (800), 'full' (1600), 'dl' (gốc), 'w', 'h'] hoặc null
function xh_res_img(int $a): ?array {
  $s = $a ? wp_get_attachment_image_src($a, 'xh-800') : false;
  if (!$s) return null;
  $f = wp_get_attachment_image_src($a, 'xh-1600') ?: $s;
  return ['id' => $a, 'src' => $s[0], 'full' => $f[0], 'dl' => (string) wp_get_attachment_url($a), 'w' => (int) $s[1], 'h' => (int) $s[2]];
}

function xh_res_cover(int $id): ?array {
  return xh_res_img((int) get_post_thumbnail_id($id));
}

function xh_res_gallery_ids(int $id): array {
  $g = get_post_meta($id, 'gallery', true);
  return is_array($g) ? array_values(array_filter(array_map('intval', $g), fn($a) => get_post_type($a) === 'attachment')) : [];
}

// ảnh đại diện + ảnh phụ (cho trang món)
function xh_res_images(int $id): array {
  $ids = array_unique(array_filter(array_merge([(int) get_post_thumbnail_id($id)], xh_res_gallery_ids($id))));
  return array_values(array_filter(array_map('xh_res_img', $ids)));
}

// Món hiện ngoài web: Đã đăng (+ Nháp khi xem dev), mới đăng trước
function xh_res_items(): array {
  static $list = null;
  return $list ??= get_posts(['post_type' => 'xh_res', 'post_status' => xh_is_dev() ? ['publish', 'draft'] : 'publish', 'numberposts' => -1, 'orderby' => 'date', 'order' => 'DESC']);
}

function xh_res_by_slug(string $slug): ?WP_Post {
  $p = get_posts(['post_type' => 'xh_res', 'name' => sanitize_title($slug), 'post_status' => xh_is_dev() ? ['publish', 'draft'] : 'publish', 'numberposts' => 1]);
  return $p[0] ?? null;
}

// ---------- ngoài web ----------
// thẻ món (dùng ở lưới và mục "có thể bạn cũng thích")
function xh_res_card(WP_Post $p, int $i = 9): string {
  $cv = xh_res_cover($p->ID);
  $type = xh_res_type($p->ID);
  $title = xh_res_title($p->ID);
  $free = xh_res_price($p->ID) === 0;
  $tags = '';
  foreach (xh_res_apps($p->ID) as $t) $tags .= '<span>' . xh_text(xh_res_term_name($t, true)) . '</span>';
  return '<a class="rs-card" data-l href="/tai-nguyen/' . esc_attr($p->post_name) . '/" data-type="' . esc_attr($type->slug ?? '') . '">'
    . '<span class="rs-card__media">'
    . ($cv ? '<img src="' . esc_url($cv['src']) . '" srcset="' . esc_url($cv['src']) . ' 800w, ' . esc_url($cv['full']) . ' 1600w" sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 33vw" width="' . $cv['w'] . '" height="' . $cv['h'] . '" alt="' . esc_attr($title) . '"' . ($i > 2 ? ' loading="lazy"' : '') . ' decoding="async" />' : '')
    . '<span class="pf-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
    . '<span class="rs-card__more" aria-hidden="true">Xem chi tiết</span>'
    . '<b class="rs-price' . ($free ? ' is-free' : '') . '">' . xh_res_price_label($p->ID) . '</b></span>'
    . '<span class="rs-card__body">'
    . ($type ? '<span class="rs-card__type">' . xh_text(xh_res_term_name($type)) . '</span>' : '')
    . '<span class="rs-card__title">' . xh_text($title) . '</span>'
    . ($tags !== '' ? '<span class="rs-tags">' . $tags . '</span>' : '')
    . '</span></a>';
}

// nút lọc theo Loại ở đầu trang (chỉ loại đang có món; loại mới anh gõ trong quản trị tự hiện)
function xh_res_type_chips(): void {
  $count = [];
  foreach (xh_res_items() as $p) if ($t = xh_res_type($p->ID)) $count[$t->slug] = ($count[$t->slug] ?? 0) + 1;
  $pad = fn($n) => str_pad((string) $n, 2, '0', STR_PAD_LEFT);
  echo '<button type="button" data-type="all" aria-pressed="true" class="is-on">Tất cả<sup>' . $pad(count(xh_res_items())) . '</sup></button>';
  foreach (xh_res_terms('xh_res_type') as $t) {
    if (empty($count[$t->slug])) continue;
    printf('<button type="button" data-type="%s" aria-pressed="false">%s<sup>%s</sup></button>', esc_attr($t->slug), xh_text(xh_res_term_name($t)), $pad($count[$t->slug]));
  }
}

// 4 món cùng loại (thiếu thì lấy món mới khác)
function xh_res_related(WP_Post $p): array {
  $type = xh_res_type($p->ID);
  $same = $other = [];
  foreach (xh_res_items() as $q) {
    if ($q->ID === $p->ID) continue;
    $t = xh_res_type($q->ID);
    if ($type && $t && $t->term_id === $type->term_id) $same[] = $q; else $other[] = $q;
  }
  return array_slice(array_merge($same, $other), 0, 4);
}

// /tai-nguyen/<slug>/tai/ → +1 lượt tải rồi chuyển sang file / link ngoài
add_action('template_redirect', function () {
  if (!get_query_var('xh_res_dl') || ($slug = get_query_var('xh_res')) === '') return;
  $p = xh_res_by_slug((string) $slug);
  $f = $p && xh_res_price($p->ID) === 0 ? xh_res_file($p->ID) : null;
  $to = $f['url'] ?? ($p && xh_res_price($p->ID) === 0 ? xh_res_link($p->ID) : '');
  if ($to === '') return; // không có gì để tải → để routing trả 404
  update_post_meta($p->ID, 'dl', (int) get_post_meta($p->ID, 'dl', true) + 1);
  nocache_headers();
  header('X-Robots-Tag: noindex');
  wp_redirect($to, 302, 'Xuan Hao');
  exit;
}, 1);

// ---------- quản trị: Loại / Dùng cho ----------
$xh_res_term_fields = function ($term = null) {
  $v = fn($k) => $term ? esc_attr((string) get_term_meta($term->term_id, $k, true)) : '';
  $f = ['name_en' => 'Tên tiếng Anh (trống = như tiếng Việt)', 'name_ja' => 'Tên tiếng Nhật (trống = như tiếng Việt)', 'short' => 'Tên ngắn trên tag (vd. LR) — trống = tên đầy đủ', 'order' => 'Thứ tự (số nhỏ đứng trước)'];
  foreach ($f as $k => $label) {
    echo $term
      ? "<tr class=\"form-field\"><th><label for=\"xh-$k\">$label</label></th><td><input id=\"xh-$k\" name=\"xh_$k\" type=\"text\" value=\"{$v($k)}\"></td></tr>"
      : "<div class=\"form-field\"><label for=\"xh-$k\">$label</label><input id=\"xh-$k\" name=\"xh_$k\" type=\"text\"></div>";
  }
};
$xh_res_term_save = function ($tid) {
  if (!current_user_can('manage_categories')) return;
  foreach (['name_en', 'name_ja', 'short'] as $k) if (isset($_POST["xh_$k"])) update_term_meta($tid, $k, sanitize_text_field(wp_unslash($_POST["xh_$k"])));
  if (isset($_POST['xh_order'])) update_term_meta($tid, 'order', (int) $_POST['xh_order']);
};
foreach (['xh_res_type', 'xh_res_app'] as $tx) {
  add_action("{$tx}_add_form_fields", fn() => $xh_res_term_fields());
  add_action("{$tx}_edit_form_fields", fn($t) => $xh_res_term_fields($t));
  add_action("created_$tx", $xh_res_term_save);
  add_action("edited_$tx", $xh_res_term_save);
  add_filter("manage_edit-{$tx}_columns", fn($c) => ['cb' => $c['cb'], 'name' => 'Tên (VI)', 'xh_short' => 'Tag', 'xh_en' => 'EN', 'xh_ja' => 'JP', 'xh_order' => 'Thứ tự', 'posts' => 'Số món']);
  add_filter("manage_{$tx}_custom_column", function ($out, $col, $tid) {
    $map = ['xh_short' => 'short', 'xh_en' => 'name_en', 'xh_ja' => 'name_ja', 'xh_order' => 'order'];
    return isset($map[$col]) ? esc_html((string) get_term_meta($tid, $map[$col], true)) : $out;
  }, 10, 3);
}

// ---------- quản trị: món ----------
add_filter('enter_title_here', fn($t, $post) => $post->post_type === 'xh_res' ? 'Tên món (tiếng Việt), vd. Preset Film Kodak' : $t, 10, 2);
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Tài nguyên', admin_url('edit.php?post_type=xh_res'), 'Chia sẻ preset, font, brush…: ảnh, giá, file tải']]));

add_action('admin_enqueue_scripts', function ($hook) {
  if (!in_array($hook, ['post.php', 'post-new.php'], true) || get_post_type() !== 'xh_res') return;
  wp_enqueue_media();
  wp_enqueue_script('jquery-ui-sortable');
});

add_action('add_meta_boxes_xh_res', function () {
  add_meta_box('xh_res_get', 'Giá & file tải', 'xh_res_get_box', 'xh_res', 'normal', 'high');
  add_meta_box('xh_res_text', 'Chữ theo ngôn ngữ', 'xh_res_text_box', 'xh_res', 'normal', 'default');
  add_meta_box('xh_res_gallery', 'Ảnh phụ (tuỳ chọn)', 'xh_res_gallery_box', 'xh_res', 'normal', 'default');
  add_meta_box('xh_res_info', 'Phân loại', 'xh_res_info_box', 'xh_res', 'side', 'high');
});

function xh_res_info_box(WP_Post $p): void {
  wp_nonce_field('xh_res', 'xh_res_nonce');
  $cur = xh_res_type($p->ID);
  // gõ tự do: trùng tên loại đã có → dùng loại đó; tên mới → tự tạo loại mới (hiện thành nút lọc ngoài web)
  printf('<p><label for="xh-type"><b>Loại</b></label><br><input id="xh-type" type="text" name="xh_type_name" list="xh-res-types" value="%s" style="width:100%%" placeholder="vd. Preset, Font, Brush…" autocomplete="off"><datalist id="xh-res-types">', esc_attr($cur ? html_entity_decode($cur->name, ENT_QUOTES, 'UTF-8') : ''));
  foreach (xh_res_terms('xh_res_type') as $t) printf('<option value="%s">', esc_attr(html_entity_decode($t->name, ENT_QUOTES, 'UTF-8')));
  echo '</datalist><span class="description">Gõ tên mới là tự thêm loại mới.</span> <a href="' . esc_url(admin_url('edit-tags.php?taxonomy=xh_res_type&post_type=xh_res')) . '">Quản lý loại</a></p>';
  // gõ tự do, cách nhau dấu phẩy; bấm tên gợi ý để thêm nhanh; tên mới → tự tạo phần mềm mới
  $dec = fn($t) => html_entity_decode($t->name, ENT_QUOTES, 'UTF-8');
  printf('<p><label for="xh-apps"><b>Dùng cho</b></label><br><input id="xh-apps" type="text" name="xh_apps_names" value="%s" style="width:100%%" placeholder="vd. Lightroom, Photoshop" autocomplete="off"><span class="description">Cách nhau dấu phẩy. Gõ tên mới là tự thêm.</span><br>',
    esc_attr(implode(', ', array_map($dec, xh_res_apps($p->ID)))));
  foreach (xh_res_terms('xh_res_app') as $t) printf('<button type="button" class="button button-small xh-app-pick" style="margin:4px 4px 0 0">+ %s</button>', esc_html($dec($t)));
  echo '<br><a href="' . esc_url(admin_url('edit-tags.php?taxonomy=xh_res_app&post_type=xh_res')) . '">Quản lý phần mềm</a></p>';
  echo "<script>jQuery(function($){ $('.xh-app-pick').on('click', function () { const v = $(this).text().slice(2), \$i = $('#xh-apps');"
    . " const list = \$i.val().split(',').map((s) => s.trim()).filter(Boolean); if (!list.some((s) => s.toLowerCase() === v.toLowerCase())) list.push(v); \$i.val(list.join(', ')); }); });</script>";
  printf('<p><label><b>Nguồn / tác giả</b></label><br><input type="text" name="xh_source" value="%s" style="width:100%%" placeholder="vd. Google Fonts"></p>', esc_attr((string) get_post_meta($p->ID, 'source', true)));
  printf('<p><label><b>Link nguồn</b></label><br><input type="url" name="xh_source_url" value="%s" style="width:100%%" placeholder="https://"></p>', esc_attr((string) get_post_meta($p->ID, 'source_url', true)));
  if ($n = (int) get_post_meta($p->ID, 'dl', true)) echo '<p>Lượt tải: <b>' . $n . '</b></p>';
}

function xh_res_get_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  $fid = (int) $m('file');
  $fname = $fid && get_post_type($fid) === 'attachment' ? basename((string) get_attached_file($fid)) : '';
  $f = xh_res_file($p->ID);
  ?>
  <p class="xh-help">Giá để <b>trống hoặc 0 = FREE</b> (hiện nút Tải về). Có giá → hiện nút Mua: mở "Link mua", trống thì mở Zalo của anh.<br>
  File nhỏ: chọn/tải file zip lên. File nặng: dán link Google Drive… vào ô "Link tải ngoài". Có cả hai → dùng file.</p>
  <table class="form-table" role="presentation"><tbody>
    <tr><th><label for="xh-price">Giá (đồng)</label></th><td><input id="xh-price" type="text" inputmode="numeric" name="xh_price" value="<?php echo esc_attr($m('price')); ?>" placeholder="trống = FREE" style="width:180px"></td></tr>
    <tr><th>File tải thẳng</th><td>
      <input type="hidden" name="xh_file" id="xh-res-file" value="<?php echo $fid ?: ''; ?>">
      <span id="xh-res-fname" style="margin-right:10px"><?php echo $fname !== '' ? '<b>' . esc_html($fname) . '</b>' . ($f && $f['size'] ? ' · ' . esc_html($f['size']) : '') : '<em>chưa có file</em>'; ?></span>
      <button type="button" class="button" id="xh-res-pick">Chọn / tải file lên</button>
      <button type="button" class="button-link" id="xh-res-unpick" style="color:#b32d2e;margin-left:8px">Bỏ file</button>
    </td></tr>
    <tr><th><label for="xh-link">Link tải ngoài</label></th><td><input id="xh-link" type="url" name="xh_link" value="<?php echo esc_attr($m('link')); ?>" placeholder="https://drive.google.com/…" class="large-text"></td></tr>
    <tr><th><label for="xh-buy">Link mua</label></th><td><input id="xh-buy" type="url" name="xh_buy" value="<?php echo esc_attr($m('buy')); ?>" placeholder="trống = mở Zalo" class="large-text"></td></tr>
  </tbody></table>
  <script>
  jQuery(function ($) {
    let frame;
    $('#xh-res-pick').on('click', () => {
      frame = frame || wp.media({ title: 'Chọn file cho món này', button: { text: 'Dùng file này' }, multiple: false });
      frame.off('select').on('select', () => {
        const a = frame.state().get('selection').first().toJSON();
        $('#xh-res-file').val(a.id);
        $('#xh-res-fname').empty().append($('<b>').text(a.filename), a.filesizeHumanReadable ? ' · ' + a.filesizeHumanReadable : '');
      });
      frame.open();
    });
    $('#xh-res-unpick').on('click', () => { $('#xh-res-file').val(''); $('#xh-res-fname').html('<em>chưa có file</em>'); });
  });
  </script>
  <?php
}

function xh_res_text_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  echo '<p class="xh-help">Chỉ cần gõ tiếng Việt. Ô EN/JP để trống thì bản EN/JP hiện tên tiếng Việt, còn <b>mô tả tự ẩn</b>. Muốn dịch, nhắn Maika.</p>';
  echo '<table class="xh-langs xh-langs--cards"><thead><tr><th></th>';
  foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
  echo '</tr></thead><tbody><tr><th>Tên món</th><td><em>Ô tên ở trên</em></td>';
  foreach (['en', 'ja'] as $l) printf('<td><input type="text" name="xh_title_%s" value="%s"></td>', $l, esc_attr($m("title_$l")));
  echo '</tr><tr><th>Mô tả<br><small>có gì trong file, dùng thế nào</small></th>';
  foreach (array_keys(XH_LANGS) as $l) printf('<td><textarea name="xh_desc_%s" rows="6">%s</textarea></td>', $l, esc_textarea($m("desc_$l")));
  echo '</tr></tbody></table>';
}

function xh_res_gallery_box(WP_Post $p): void {
  $items = [];
  foreach (xh_res_gallery_ids($p->ID) as $a) if ($t = wp_get_attachment_image_src($a, 'medium')) $items[] = ['id' => $a, 'thumb' => $t[0]];
  ?>
  <p class="xh-help">Ảnh mẫu thêm (ngoài ảnh đại diện). Kéo để đổi thứ tự · × để bỏ.</p>
  <p><button type="button" class="button" id="xh-res-gadd">+ Thêm ảnh</button></p>
  <ul class="xh-al__grid" id="xh-res-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px"></ul>
  <input type="hidden" name="xh_gallery" id="xh-res-gallery" value="<?php echo esc_attr(wp_json_encode(array_column($items, 'id'))); ?>">
  <style>#xh-res-grid li{position:relative;margin:0;cursor:grab}#xh-res-grid img{width:100%;height:100px;object-fit:cover;border-radius:4px;display:block}#xh-res-grid .x{position:absolute;top:4px;right:4px;border:0;border-radius:50%;width:22px;height:22px;background:#b32d2e;color:#fff;cursor:pointer}</style>
  <script>
  jQuery(function ($) {
    let items = <?php echo wp_json_encode($items, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG); ?>;
    const $g = $('#xh-res-grid');
    const read = () => { items = $g.children().map(function () { return $(this).data('it'); }).get(); };
    const draw = () => {
      $g.empty();
      items.forEach((it) => $('<li>').data('it', it).append($('<img alt="">').attr('src', it.thumb), '<button type="button" class="x" title="Bỏ">×</button>').appendTo($g));
      $('#xh-res-gallery').val(JSON.stringify(items.map((x) => x.id)));
    };
    $g.sortable({ update: () => { read(); draw(); } });
    $g.on('click', '.x', function () { read(); const id = $(this).closest('li').data('it').id; items = items.filter((x) => x.id !== id); draw(); });
    let frame;
    $('#xh-res-gadd').on('click', () => {
      frame = frame || wp.media({ title: 'Chọn ảnh phụ', button: { text: 'Thêm' }, library: { type: 'image' }, multiple: 'add' });
      frame.off('select').on('select', () => {
        read();
        frame.state().get('selection').each((m) => { const a = m.toJSON(); if (!items.some((x) => x.id === a.id)) items.push({ id: a.id, thumb: (a.sizes && (a.sizes.medium || a.sizes.full) || {}).url || a.url }); });
        draw();
      });
      frame.open();
    });
    draw();
  });
  </script>
  <?php
}

// tên anh gõ → ID loại / phần mềm (không phân biệt hoa/thường, bỏ khoảng trắng thừa; "Dùng cho" nhận cả tên ngắn như LR)
// chưa có thì tạo mới, xếp cuối
function xh_res_term_from_name(string $tax, string $name): int {
  $name = trim(preg_replace('/\s+/u', ' ', sanitize_text_field($name)));
  if ($name === '') return 0;
  $low = mb_strtolower($name);
  $max = 0;
  foreach (xh_res_terms($tax) as $t) {
    if (mb_strtolower(html_entity_decode($t->name, ENT_QUOTES, 'UTF-8')) === $low) return $t->term_id;
    if ($tax === 'xh_res_app' && mb_strtolower((string) get_term_meta($t->term_id, 'short', true)) === $low) return $t->term_id;
    $max = max($max, (int) get_term_meta($t->term_id, 'order', true));
  }
  $r = wp_insert_term($name, $tax);
  if (is_wp_error($r)) return (int) ($r->get_error_data('term_exists') ?: 0);
  update_term_meta($r['term_id'], 'order', $max + 1);
  return (int) $r['term_id'];
}

add_action('save_post_xh_res', function ($id) {
  if (!isset($_POST['xh_res_nonce']) || !wp_verify_nonce($_POST['xh_res_nonce'], 'xh_res') || !current_user_can('edit_post', $id)) return;
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  $in = wp_unslash($_POST);
  update_post_meta($id, 'price', preg_replace('/\D/', '', (string) ($in['xh_price'] ?? '')));
  $fid = (int) ($in['xh_file'] ?? 0);
  update_post_meta($id, 'file', $fid && get_post_type($fid) === 'attachment' ? $fid : '');
  foreach (['link', 'buy', 'source_url'] as $k) update_post_meta($id, $k, esc_url_raw(trim((string) ($in["xh_$k"] ?? ''))));
  update_post_meta($id, 'source', sanitize_text_field($in['xh_source'] ?? ''));
  $g = json_decode((string) ($in['xh_gallery'] ?? ''), true);
  if (is_array($g)) update_post_meta($id, 'gallery', array_values(array_filter(array_map('intval', $g), fn($a) => get_post_type($a) === 'attachment')));
  wp_set_object_terms($id, ($t = xh_res_term_from_name('xh_res_type', (string) ($in['xh_type_name'] ?? ''))) ? [$t] : [], 'xh_res_type');
  $apps = array_map(fn($n) => xh_res_term_from_name('xh_res_app', $n), explode(',', (string) ($in['xh_apps_names'] ?? '')));
  wp_set_object_terms($id, array_values(array_unique(array_filter($apps))), 'xh_res_app');
  foreach (['en', 'ja'] as $l) update_post_meta($id, "title_$l", sanitize_text_field($in["xh_title_$l"] ?? ''));
  foreach (array_keys(XH_LANGS) as $l) update_post_meta($id, "desc_$l", sanitize_textarea_field($in["xh_desc_$l"] ?? ''));
});

// cột danh sách món
add_filter('manage_xh_res_posts_columns', fn($c) => ['cb' => $c['cb'], 'xh_cover' => '', 'title' => 'Món', 'taxonomy-xh_res_type' => 'Loại', 'taxonomy-xh_res_app' => 'Dùng cho', 'xh_price' => 'Giá', 'xh_dl' => 'Lượt tải', 'date' => 'Ngày']);
add_action('manage_xh_res_posts_custom_column', function ($col, $id) {
  if ($col === 'xh_cover' && ($t = wp_get_attachment_image_src((int) get_post_thumbnail_id($id), 'thumbnail'))) echo '<img src="' . esc_url($t[0]) . '" width="60" height="60" style="object-fit:cover;border-radius:4px" alt="">';
  if ($col === 'xh_price') echo esc_html(xh_res_price_label($id));
  if ($col === 'xh_dl') echo (int) get_post_meta($id, 'dl', true);
}, 10, 2);
add_action('admin_head-edit.php', function () {
  if (($_GET['post_type'] ?? '') === 'xh_res') echo '<style>.column-xh_cover{width:70px}</style>';
});
// slug gọn (không dấu) có ngay cả khi còn Nháp → xem thử được ở dev
add_filter('wp_insert_post_data', function ($d, $arr) {
  if ($d['post_type'] === 'xh_res' && $d['post_title'] !== '' && $d['post_status'] !== 'auto-draft'
    && ($d['post_name'] === '' || str_contains($d['post_name'], '%'))) {
    $clean = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(remove_accents(wp_unslash($d['post_title'])))), '-') ?: 'mon';
    $d['post_name'] = wp_unique_post_slug($clean, (int) ($arr['ID'] ?? 0), 'publish', 'xh_res', 0);
  }
  return $d;
}, 10, 2);
add_filter('post_type_link', fn($url, $post) => $post->post_type === 'xh_res' ? home_url('/tai-nguyen/' . $post->post_name . '/') : $url, 10, 2);
