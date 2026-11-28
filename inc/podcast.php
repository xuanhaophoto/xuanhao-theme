<?php
// Podcast "Lời tự sự" — mỗi tập: post type xh_ep; ảnh bìa dọc = featured image; ngày đăng = ngày của bài
// meta: no (số tập), yt (YouTube), yt_v (YouTube dọc), fb, tt (link Facebook / TikTok), title_en/ja, quote_vi/en/ja, desc_vi/en/ja
// Trang /podcast/ (templates/podcast.php) + 3 tập mới nhất ở mục #podcast trang chủ (xh_ep_home_cards). Bấm tập → xem ngay trên trang (khung phát src/core/epplayer.js): ưu tiên YouTube → Facebook → TikTok.
if (!defined('ABSPATH')) exit;

add_action('init', function () {
  register_post_type('xh_ep', [
    'labels' => ['name' => 'Podcast', 'singular_name' => 'Tập', 'menu_name' => 'Podcast', 'all_items' => 'Tất cả tập', 'add_new' => 'Thêm tập',
      'add_new_item' => 'Thêm tập mới', 'edit_item' => 'Sửa tập', 'search_items' => 'Tìm tập', 'not_found' => 'Chưa có tập nào',
      'featured_image' => 'Ảnh bìa dọc (9:16)', 'set_featured_image' => 'Chọn ảnh bìa', 'remove_featured_image' => 'Bỏ ảnh bìa', 'use_featured_image' => 'Dùng làm ảnh bìa'],
    'public' => true, 'publicly_queryable' => false, 'rewrite' => false, 'query_var' => false, 'show_in_rest' => false,
    'menu_position' => 6, 'menu_icon' => 'dashicons-microphone', 'supports' => ['title', 'thumbnail'],
  ]);
});

// ---------- hàm dùng chung ----------
// Tập hiện ngoài web: Đã đăng (+ Nháp khi xem dev), số tập lớn trước (cùng số → mới đăng trước)
function xh_ep_items(): array {
  static $list = null;
  if ($list !== null) return $list;
  $list = get_posts(['post_type' => 'xh_ep', 'post_status' => xh_is_dev() ? ['publish', 'draft'] : 'publish', 'numberposts' => -1, 'orderby' => 'date', 'order' => 'DESC']);
  usort($list, fn($a, $b) => xh_ep_no($b->ID) <=> xh_ep_no($a->ID) ?: strcmp($b->post_date, $a->post_date));
  return $list;
}

function xh_ep_no(int $id): int {
  return (int) preg_replace('/\D/', '', (string) get_post_meta($id, 'no', true));
}

function xh_ep_title(int $id): string {
  $l = xh_lang();
  $v = $l === 'vi' ? '' : (string) get_post_meta($id, "title_$l", true);
  return $v !== '' ? $v : xh_dict((string) get_post_field('post_title', $id, 'raw')); // ô EN/JA trống → tra từ điển i18n
}

// câu trích / lời dẫn: EN/JA chưa dịch → '' (ẩn)
function xh_ep_text(int $id, string $k): string {
  return trim((string) get_post_meta($id, $k . '_' . xh_lang(), true));
}

// "TẬP 12" / "EP 12" / "第12話"
function xh_ep_label(int $id): string {
  $n = xh_ep_no($id);
  if (!$n) return '';
  return ['vi' => "TẬP $n", 'en' => "EP $n", 'ja' => "第{$n}話"][xh_lang()] ?? "TẬP $n";
}

// link nghe: [['facebook', url], ['tiktok', url]] — chỉ ô có điền
function xh_ep_links(int $id): array {
  $out = [];
  foreach (['fb' => 'facebook', 'tt' => 'tiktok'] as $k => $icon) {
    $u = esc_url_raw((string) get_post_meta($id, $k, true));
    if ($u !== '') $out[] = [$icon, $u];
  }
  return $out;
}

// trình phát nhúng: ['src', 'ratio'] hoặc null — ưu tiên YouTube (kể cả Không công khai) → Facebook → TikTok
function xh_ep_player(int $id): ?array {
  // video tự lưu trên web (/video/podcast/tap-N.mp4, + tap-N.m4a cho chế độ nghe): có file là dùng trình phát riêng, khỏi nhập gì
  $n = xh_ep_no($id);
  if ($n && file_exists(ABSPATH . "video/podcast/tap-$n.mp4")) {
    $v = (string) filemtime(ABSPATH . "video/podcast/tap-$n.mp4");
    return ['kind' => 'mp4', 'src' => site_url("/video/podcast/tap-$n.mp4?v=$v"), 'ratio' => '9/16',
      'audio' => file_exists(ABSPATH . "video/podcast/tap-$n.m4a") ? site_url("/video/podcast/tap-$n.m4a?v=$v") : ''];
  }
  $yt = (string) get_post_meta($id, 'yt', true);
  if ($yt !== '' && preg_match('~(?:v=|youtu\.be/|shorts/|embed/|live/)([\w-]{11})~', $yt, $m))
    return ['kind' => 'yt', 'src' => 'https://www.youtube-nocookie.com/embed/' . $m[1] . '?autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1',
      'ratio' => str_contains($yt, '/shorts/') || get_post_meta($id, 'yt_v', true) ? '9/16' : '16/9'];
  $fb = (string) get_post_meta($id, 'fb', true);
  if ($fb !== '') return ['kind' => 'fb', 'src' => 'https://www.facebook.com/plugins/video.php?href=' . rawurlencode($fb) . '&show_text=false&autoplay=true&width=560',
    'ratio' => preg_match('~/reel/|/shorts?/~', $fb) ? '9/16' : '16/9'];
  $tt = (string) get_post_meta($id, 'tt', true);
  if ($tt !== '' && preg_match('~/video/(\d+)~', $tt, $m)) return ['kind' => 'tt', 'src' => 'https://www.tiktok.com/embed/v2/' . $m[1], 'ratio' => '9/16'];
  return null;
}

// thuộc tính cho thẻ bấm xem: data-play + data-ratio (JS mở khung phát; không có JS thì vẫn theo href)
function xh_ep_play_attr(int $id): string {
  $p = xh_ep_player($id);
  if (!$p) return '';
  return ' data-play="' . esc_url($p['src']) . '" data-ratio="' . esc_attr($p['ratio']) . '" data-kind="' . $p['kind'] . '"'
    . ($p['kind'] === 'fb' ? ' data-fb="' . esc_url((string) get_post_meta($id, 'fb', true)) . '"' : '')
    . ' data-ep="' . xh_ep_no($id) . '" data-label="' . esc_attr(xh_ep_label($id)) . '" data-title="' . esc_attr(xh_ep_title($id)) . '"';
}

// danh sách đủ mọi tập cho khung xem (src/core/epplayer.js đọc <script id="ep-list">) — để trang chủ chỉ hiện 4 tập vẫn vuốt được hết album
function xh_ep_playlist(): string {
  $out = [];
  foreach (xh_ep_items() as $p) {
    $pl = xh_ep_player($p->ID);
    if (!$pl) continue;
    $out[] = ['play' => $pl['src'], 'ratio' => $pl['ratio'], 'kind' => $pl['kind'], 'fb' => $pl['kind'] === 'fb' ? (string) get_post_meta($p->ID, 'fb', true) : '',
      'ep' => (string) xh_ep_no($p->ID), 'label' => xh_ep_label($p->ID), 'title' => xh_ep_title($p->ID),
      'audio' => $pl['audio'] ?? '', 'cover' => xh_ep_cover($p->ID)['src'] ?? '', 'quote' => xh_ep_text($p->ID, 'quote')];
  }
  return '<script id="ep-list" type="application/json">' . wp_json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . '</script>';
}

// link khi không có JS: YouTube → Facebook → TikTok
function xh_ep_href(int $id): string {
  $yt = esc_url_raw((string) get_post_meta($id, 'yt', true));
  return $yt !== '' ? $yt : (xh_ep_links($id)[0][1] ?? '');
}

// ảnh bìa: ['src', 'w', 'h'] hoặc null
function xh_ep_cover(int $id): ?array {
  $s = wp_get_attachment_image_src((int) get_post_thumbnail_id($id), 'xh-800');
  return $s ? ['src' => $s[0], 'w' => (int) $s[1], 'h' => (int) $s[2]] : null;
}

// 4 tập mới nhất cho trang chủ — giữ đúng HTML cũ của mục #podcast
function xh_ep_home_cards(): string {
  $out = '';
  foreach (array_slice(xh_ep_items(), 0, 4) as $i => $p) {
    $cv = xh_ep_cover($p->ID);
    $title = xh_ep_title($p->ID);
    $href = xh_ep_href($p->ID) ?: '/podcast/';
    $no = xh_ep_label($p->ID); // anh Hào bỏ thời lượng: chỉ số tập + tên
    $out .= '        <a class="ep" href="' . esc_url($href) . '"' . (str_starts_with($href, 'http') ? ' target="_blank" rel="noopener"' : '') . xh_ep_play_attr($p->ID) . '>'
      . '<div class="ep__cover ep__cover--' . ($i + 1) . '"' . ($cv ? ' style="--bg:url(' . esc_url($cv['src']) . ')"' : '') . '>'
      . ($cv ? '<img src="' . esc_url($cv['src']) . '" alt="' . esc_attr($title) . '" width="' . $cv['w'] . '" height="' . $cv['h'] . '" loading="lazy" />' : '')
      . '<span data-icon="play"></span></div>'
      . ($no !== '' ? '<p class="ep__no">' . xh_text($no) . '</p>' : '')
      . '<h3>' . xh_text($title) . '</h3></a>' . "\n";
  }
  return $out;
}

// ---------- quản trị ----------
add_filter('enter_title_here', fn($t, $post) => $post->post_type === 'xh_ep' ? 'Tên tập (tiếng Việt), vd. Cảm ơn vì đã làm tôi tổn thương' : $t, 10, 2);
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Podcast', admin_url('edit.php?post_type=xh_ep'), 'Đăng tập mới: ảnh bìa, link Facebook/TikTok, câu trích']]));

add_action('add_meta_boxes_xh_ep', function () {
  add_meta_box('xh_ep_info', 'Thông tin tập', 'xh_ep_info_box', 'xh_ep', 'normal', 'high');
  add_meta_box('xh_ep_text', 'Chữ theo ngôn ngữ', 'xh_ep_text_box', 'xh_ep', 'normal', 'default');
});

function xh_ep_info_box(WP_Post $p): void {
  wp_nonce_field('xh_ep', 'xh_ep_nonce');
  $m = fn($k) => esc_attr((string) get_post_meta($p->ID, $k, true));
  $next = $p->post_status === 'auto-draft' && $m('no') === '' ? (string) (max(array_merge([0], array_map(fn($q) => xh_ep_no($q->ID), get_posts(['post_type' => 'xh_ep', 'post_status' => 'any', 'numberposts' => -1])))) + 1) : $m('no');
  ?>
  <p class="xh-help">Ảnh bìa dọc chọn ở ô <b>Ảnh bìa dọc</b> bên phải. Ngày đăng = ngày ở ô <b>Đăng</b> (bấm "Chỉnh sửa" cạnh ngày để đổi). Bấm tập ngoài web sẽ <b>xem ngay trên trang</b>: có YouTube thì phát YouTube (để chế độ Không công khai được, nhớ bật "Cho phép nhúng"), không có thì phát Facebook (video phải Công khai), rồi tới TikTok.</p>
  <table class="form-table" role="presentation"><tbody>
    <tr><th><label for="xh-no">Số tập</label></th><td><input id="xh-no" type="text" inputmode="numeric" name="xh_no" value="<?php echo esc_attr($next); ?>" style="width:90px"></td></tr>
    <tr><th><label for="xh-yt">Link YouTube</label></th><td><input id="xh-yt" type="url" name="xh_yt" value="<?php echo $m('yt'); ?>" placeholder="https://youtu.be/… hoặc youtube.com/watch?v=…" class="large-text">
      <label style="display:block;margin-top:6px"><input type="checkbox" name="xh_yt_v" value="1" <?php checked((bool) get_post_meta($p->ID, 'yt_v', true)); ?>> Video dọc 9:16 (link /shorts/ tự hiểu là dọc)</label></td></tr>
    <tr><th><label for="xh-fb">Link Facebook</label></th><td><input id="xh-fb" type="url" name="xh_fb" value="<?php echo $m('fb'); ?>" placeholder="https://www.facebook.com/reel/…" class="large-text"></td></tr>
    <tr><th><label for="xh-tt">Link TikTok</label></th><td><input id="xh-tt" type="url" name="xh_tt" value="<?php echo $m('tt'); ?>" placeholder="https://www.tiktok.com/@xuanhaophoto/video/…" class="large-text"></td></tr>
  </tbody></table>
  <?php
}

function xh_ep_text_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  echo '<p class="xh-help">Chỉ cần gõ tiếng Việt. Ô EN/JP để trống thì bản EN/JP hiện tên tiếng Việt, còn <b>câu trích và lời dẫn tự ẩn</b>. Muốn dịch, nhắn Maika.</p>';
  echo '<table class="xh-langs"><thead><tr><th></th>';
  foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
  echo '</tr></thead><tbody><tr><th>Tên tập</th><td><em>Ô tên ở trên</em></td>';
  foreach (['en', 'ja'] as $l) printf('<td><input type="text" name="xh_title_%s" value="%s"></td>', $l, esc_attr($m("title_$l")));
  echo '</tr><tr><th>Câu trích<br><small>1–2 câu hay nhất, in to</small></th>';
  foreach (array_keys(XH_LANGS) as $l) printf('<td><textarea name="xh_quote_%s" rows="3">%s</textarea></td>', $l, esc_textarea($m("quote_$l")));
  echo '</tr><tr><th>Lời dẫn<br><small>tập này kể về gì</small></th>';
  foreach (array_keys(XH_LANGS) as $l) printf('<td><textarea name="xh_desc_%s" rows="5">%s</textarea></td>', $l, esc_textarea($m("desc_$l")));
  echo '</tr></tbody></table>';
}

add_action('save_post_xh_ep', function ($id) {
  if (!isset($_POST['xh_ep_nonce']) || !wp_verify_nonce($_POST['xh_ep_nonce'], 'xh_ep') || !current_user_can('edit_post', $id)) return;
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  $in = wp_unslash($_POST);
  update_post_meta($id, 'no', preg_replace('/\D/', '', (string) ($in['xh_no'] ?? '')));
  foreach (['yt', 'fb', 'tt'] as $k) update_post_meta($id, $k, esc_url_raw(trim((string) ($in["xh_$k"] ?? ''))));
  update_post_meta($id, 'yt_v', empty($in['xh_yt_v']) ? '' : '1');
  foreach (['en', 'ja'] as $l) update_post_meta($id, "title_$l", sanitize_text_field($in["xh_title_$l"] ?? ''));
  foreach (array_keys(XH_LANGS) as $l) {
    update_post_meta($id, "quote_$l", sanitize_textarea_field($in["xh_quote_$l"] ?? ''));
    update_post_meta($id, "desc_$l", sanitize_textarea_field($in["xh_desc_$l"] ?? ''));
  }
});

// cột danh sách tập
add_filter('manage_xh_ep_posts_columns', fn($c) => ['cb' => $c['cb'], 'xh_cover' => '', 'xh_no' => 'Tập', 'title' => 'Tên tập', 'xh_links' => 'Link', 'date' => 'Ngày']);
add_action('manage_xh_ep_posts_custom_column', function ($col, $id) {
  if ($col === 'xh_cover' && ($t = wp_get_attachment_image_src((int) get_post_thumbnail_id($id), 'thumbnail'))) echo '<img src="' . esc_url($t[0]) . '" width="45" height="60" style="object-fit:cover;border-radius:4px" alt="">';
  if ($col === 'xh_no') echo xh_ep_no($id) ?: '';
  if ($col === 'xh_links') echo esc_html(implode(' · ', array_merge(get_post_meta($id, 'yt', true) ? ['YouTube'] : [], array_map(fn($l) => $l[0] === 'facebook' ? 'Facebook' : 'TikTok', xh_ep_links($id)))));
}, 10, 2);
add_action('admin_head-edit.php', function () {
  if (($_GET['post_type'] ?? '') === 'xh_ep') echo '<style>.column-xh_cover{width:55px}.column-xh_no{width:50px}</style>';
});
