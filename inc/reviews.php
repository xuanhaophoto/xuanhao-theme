<?php
// Cảm nhận khách hàng: mỗi lời khách là một mục trong "Cảm nhận".
// Đã đăng (Publish) → hiện trên web. Bản nháp (Draft) → chỉ hiện khi xem dev trên máy (giống data-draft cũ).
// Chưa có lời nào được đăng → cả phần Cảm nhận không xuất hiện trên web.
if (!defined('ABSPATH')) exit;

add_action('init', function () {
  register_post_type('xh_review', [
    'labels' => [
      'name' => 'Cảm nhận', 'singular_name' => 'Cảm nhận', 'add_new' => 'Thêm cảm nhận', 'add_new_item' => 'Thêm cảm nhận mới',
      'edit_item' => 'Sửa cảm nhận', 'all_items' => 'Tất cả cảm nhận', 'not_found' => 'Chưa có cảm nhận nào',
    ],
    'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'menu_position' => 5, 'menu_icon' => 'dashicons-format-quote',
    'supports' => ['title', 'page-attributes'],
  ]);
});

add_filter('enter_title_here', fn($t, $post) => $post->post_type === 'xh_review' ? 'Tên khách (vd. Chị Minh Anh)' : $t, 10, 2);
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Cảm nhận', admin_url('edit.php?post_type=xh_review'), 'Lời khách hàng — Đăng để hiện, Nháp để ẩn']]));

add_action('admin_notices', function () {
  $s = get_current_screen();
  if (!$s || $s->id !== 'edit-xh_review') return;
  echo '<div class="notice notice-info"><p><b>Bản nháp</b> chỉ hiện khi xem thử trên máy, không lên web thật. Thay bằng lời khách thật rồi bấm <b>Đăng</b> để hiện. Chưa có lời nào được đăng thì web ẩn cả phần Cảm nhận.</p></div>';
});

add_action('add_meta_boxes_xh_review', function () {
  add_meta_box('xh_review_box', 'Nội dung cảm nhận', 'xh_review_box', 'xh_review', 'normal', 'high');
});

function xh_review_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  wp_nonce_field('xh_review', 'xh_review_nonce');
  printf('<div class="xh-grid"><p><label>Năm</label><input type="text" name="xh_year" value="%s" placeholder="2025" /></p></div>', esc_attr($m('year')));
  echo '<p class="xh-help">Ô EN/JP để trống thì web tự dùng bản dịch có sẵn (nếu có), không có thì hiện tiếng Việt.</p>';
  echo '<table class="xh-langs xh-langs--cards"><thead><tr><th></th>';
  foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
  echo '</tr></thead><tbody>';
  $rows = ['tag' => ['Nhãn nhỏ', 'vd. CƯỚI'], 'svc' => ['Dịch vụ', 'vd. Phóng sự cưới'], 'quote' => ['Lời nhận xét', '']];
  foreach ($rows as $k => [$label, $ph]) {
    echo '<tr><th>' . esc_html($label) . '</th>';
    foreach (array_keys(XH_LANGS) as $l) {
      $v = $m("{$k}_$l");
      echo $k === 'quote'
        ? sprintf('<td><textarea name="xh_%s_%s">%s</textarea></td>', $k, $l, esc_textarea($v))
        : sprintf('<td><input type="text" name="xh_%s_%s" value="%s" placeholder="%s" /></td>', $k, $l, esc_attr($v), $l === 'vi' ? esc_attr($ph) : '');
    }
    echo '</tr>';
  }
  echo '</tbody></table>';
}

add_action('save_post_xh_review', function ($id) {
  if (!isset($_POST['xh_review_nonce']) || !wp_verify_nonce($_POST['xh_review_nonce'], 'xh_review') || !current_user_can('edit_post', $id)) return;
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  $in = wp_unslash($_POST);
  update_post_meta($id, 'year', preg_replace('/\D/', '', (string) ($in['xh_year'] ?? '')));
  foreach (['tag', 'svc', 'quote'] as $k) foreach (array_keys(XH_LANGS) as $l) {
    $v = (string) ($in["xh_{$k}_$l"] ?? '');
    update_post_meta($id, "{$k}_$l", $k === 'quote' ? sanitize_textarea_field($v) : sanitize_text_field($v));
  }
});

add_filter('manage_xh_review_posts_columns', fn($c) => ['cb' => $c['cb'], 'title' => 'Khách', 'xh_svc' => 'Dịch vụ', 'xh_year' => 'Năm', 'date' => $c['date']]);
add_action('manage_xh_review_posts_custom_column', function ($col, $id) {
  if ($col === 'xh_svc') echo esc_html(get_post_meta($id, 'svc_vi', true));
  if ($col === 'xh_year') echo esc_html(get_post_meta($id, 'year', true));
}, 10, 2);

// Ngoài web: phần Cảm nhận (khung HTML y như bản cũ)
function xh_reviews_section(): void {
  $live = get_posts(['post_type' => 'xh_review', 'post_status' => 'publish', 'numberposts' => -1, 'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC']]);
  $list = xh_is_dev() ? get_posts(['post_type' => 'xh_review', 'post_status' => ['publish', 'draft'], 'numberposts' => -1, 'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC']]) : $live;
  if (!$list) return;
  // chưa có lời nào được đăng → đánh dấu nháp (bản build tự cắt cả phần)
  echo '    <section class="reviews section" id="cam-nhan"' . ($live ? '' : ' data-draft') . ">\n";
  echo <<<HTML
      <div class="sec-head">
        <span class="sec-icon" data-icon="spark"></span>
        <p class="label">KHÁCH NÓI GÌ</p>
        <h2 class="h2 reveal">Những lời <span class="st-acc">được giữ lại.</span></h2>
      </div>
      <ul class="reviews__list">

HTML;
  foreach ($list as $p) {
    $tag = xh_meta_lang($p->ID, 'tag');
    $year = (string) get_post_meta($p->ID, 'year', true);
    echo "        <li class=\"rv\">\n"
      . '          <p class="rv__exif" aria-hidden="true"><b></b>' . xh_text(trim($tag . ($year !== '' ? ' · ' . $year : ''))) . "</p>\n"
      . '          <blockquote class="rv__quote">' . xh_text(xh_meta_lang($p->ID, 'quote')) . "</blockquote>\n"
      . '          <p class="rv__who"><span class="rv__name">' . xh_text($p->post_title) . '</span><span class="rv__svc">' . xh_text(xh_meta_lang($p->ID, 'svc')) . "</span></p>\n"
      . "        </li>\n";
  }
  echo "      </ul>\n    </section>\n";
}
