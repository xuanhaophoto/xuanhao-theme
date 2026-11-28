<?php
// Bảng giá: mỗi gói là một mục trong "Bảng giá" ở trang quản trị. Ngoài web in ra đúng khung HTML cũ.
// Form đặt lịch tự đọc danh sách gói từ trang (src/sections/contact.js) nên thêm/bớt gói là form đổi theo.
if (!defined('ABSPATH')) exit;

// Nhóm (tab) theo bảng giá chốt 2026-11-27 (docs/bang-gia-de-xuat.md)
const XH_PLAN_GROUPS = ['tet' => 'Gói Tết', 'canhan' => 'Cá nhân', 'tiec' => 'Tiệc & Cưới', 'dn' => 'Doanh nghiệp', 'web' => 'Website'];
const XH_PLAN_ICONS = [
  'p-aodai' => 'Áo dài', 'p-home' => 'Trong nhà', 'p-outdoor' => 'Ngoại cảnh', 'p-catalog' => 'Catalogue', 'p-lantern' => 'Đèn lồng (Tết)', 'p-blossom' => 'Hoa mai (Tết)', 'p-gift' => 'Hộp quà', 'p-family' => 'Gia đình / nhóm', 'p-dish' => 'Món ăn', 'p-glass' => 'Ly tiệc', 'p-building' => 'Doanh nghiệp', 'spark' => 'Lấp lánh', 'camera' => 'Máy ảnh', 'p-portrait' => 'Chân dung', 'p-product' => 'Sản phẩm', 'p-rings' => 'Nhẫn cưới', 'p-reel' => 'Reel dọc',
  'p-camcorder' => 'Máy quay', 'p-clapper' => 'Clapper', 'p-landing' => 'Landing page', 'p-pages' => 'Nhiều trang', 'p-cube' => 'Khối 3D',
];

add_action('init', function () {
  register_post_type('xh_plan', [
    'labels' => [
      'name' => 'Bảng giá', 'singular_name' => 'Gói', 'add_new' => 'Thêm gói', 'add_new_item' => 'Thêm gói mới',
      'edit_item' => 'Sửa gói', 'all_items' => 'Tất cả gói', 'search_items' => 'Tìm gói', 'not_found' => 'Chưa có gói nào',
    ],
    'public' => false, 'show_ui' => true, 'show_in_menu' => true, 'menu_position' => 4, 'menu_icon' => 'dashicons-money-alt',
    'supports' => ['title', 'page-attributes'], 'hierarchical' => false,
  ]);
});

add_filter('enter_title_here', fn($t, $post) => $post->post_type === 'xh_plan' ? 'Tên gói (tiếng Việt)' : $t, 10, 2);
add_filter('xh_dashboard_links', fn($l) => array_merge($l, [['Bảng giá', admin_url('edit.php?post_type=xh_plan'), 'Thêm, sửa gói và giá']]));

add_action('add_meta_boxes_xh_plan', function () {
  add_meta_box('xh_plan_box', 'Nội dung gói', 'xh_plan_box', 'xh_plan', 'normal', 'high');
});

function xh_plan_box(WP_Post $p): void {
  $m = fn($k) => (string) get_post_meta($p->ID, $k, true);
  wp_nonce_field('xh_plan', 'xh_plan_nonce');
  echo '<div class="xh-grid">';
  echo '<p><label>Nhóm (tab)</label><select name="xh_group">';
  foreach (XH_PLAN_GROUPS as $k => $v) printf('<option value="%s"%s>%s</option>', esc_attr($k), selected($m('group'), $k, false), esc_html($v));
  echo '</select></p><p><label>Biểu tượng</label><select name="xh_icon">';
  foreach (XH_PLAN_ICONS as $k => $v) printf('<option value="%s"%s>%s</option>', esc_attr($k), selected($m('icon'), $k, false), esc_html($v));
  printf('</select></p><p><label>Giá từ (₫)</label><input type="text" name="xh_price" value="%s" placeholder="2000000" /><span class="description">Chỉ gõ số. Để trống = "Báo giá riêng"</span></p>', esc_attr($m('price')));
  printf('<p><label>Nổi bật</label><label style="font-weight:400"><input type="checkbox" name="xh_hot" value="1"%s /> Gắn nhãn "Được chọn nhiều"</label></p>', checked($m('hot'), '1', false));
  echo '</div><h3>Chữ theo ngôn ngữ</h3><p class="xh-help">Ô EN/JP để trống thì web tự dùng bản dịch có sẵn (nếu có). Nội dung: mỗi dòng một ý.</p>';
  echo '<table class="xh-langs xh-langs--cards"><thead><tr><th></th>';
  foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
  echo '</tr></thead><tbody><tr><th>Tên gói</th><td><em>Ô tiêu đề ở trên</em></td>';
  foreach (['en', 'ja'] as $l) printf('<td><input type="text" name="xh_title_%s" value="%s" /></td>', $l, esc_attr($m("title_$l")));
  echo '</tr>';
  foreach (XH_PLAN_TEXTS as $k => [$label, $multi]) {
    echo '<tr><th>' . esc_html($label) . '</th>';
    foreach (array_keys(XH_LANGS) as $l) {
      if ($multi) printf('<td><textarea name="xh_%s_%s">%s</textarea></td>', $k, $l, esc_textarea($m("{$k}_$l")));
      else printf('<td><input type="text" name="xh_%s_%s" value="%s" /></td>', $k, $l, esc_attr($m("{$k}_$l")));
    }
    echo '</tr>';
  }
  echo '</tbody></table>';
}

// Các ô chữ theo ngôn ngữ của một gói: khoá meta => [nhãn, nhiều dòng?]
const XH_PLAN_TEXTS = [
  'unit' => ['Đơn vị sau giá (vd. /món)', false],
  'feats' => ['Bạn nhận (mỗi dòng 1 ý; dấu | = xuống dòng)', true],
  'excl' => ['Không gồm (mỗi dòng 1 ý)', true],
  'time' => ['Giao / thời gian (1 dòng)', false],
];

add_action('save_post_xh_plan', function ($id) {
  if (!isset($_POST['xh_plan_nonce']) || !wp_verify_nonce($_POST['xh_plan_nonce'], 'xh_plan') || !current_user_can('edit_post', $id)) return;
  if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
  $in = wp_unslash($_POST);
  update_post_meta($id, 'group', array_key_exists($in['xh_group'] ?? '', XH_PLAN_GROUPS) ? $in['xh_group'] : 'canhan');
  update_post_meta($id, 'icon', array_key_exists($in['xh_icon'] ?? '', XH_PLAN_ICONS) ? $in['xh_icon'] : 'p-portrait');
  update_post_meta($id, 'price', preg_replace('/\D/', '', (string) ($in['xh_price'] ?? '')));
  update_post_meta($id, 'hot', empty($in['xh_hot']) ? '' : '1');
  foreach (['en', 'ja'] as $l) update_post_meta($id, "title_$l", sanitize_text_field($in["xh_title_$l"] ?? ''));
  foreach (XH_PLAN_TEXTS as $k => [, $multi]) foreach (array_keys(XH_LANGS) as $l) {
    $v = $in["xh_{$k}_$l"] ?? '';
    update_post_meta($id, "{$k}_$l", $multi ? sanitize_textarea_field($v) : sanitize_text_field($v));
  }
});

// Cột trong danh sách gói
add_filter('manage_xh_plan_posts_columns', fn($c) => ['cb' => $c['cb'], 'title' => 'Tên gói', 'xh_group' => 'Nhóm', 'xh_price' => 'Giá từ', 'xh_hot' => 'Nổi bật', 'menu_order' => 'Thứ tự']);
add_action('manage_xh_plan_posts_custom_column', function ($col, $id) {
  if ($col === 'xh_group') echo esc_html(XH_PLAN_GROUPS[get_post_meta($id, 'group', true)] ?? '');
  if ($col === 'xh_price') { $pr = (int) get_post_meta($id, 'price', true); echo esc_html($pr ? number_format($pr, 0, ',', '.') . ' ₫' . get_post_meta($id, 'unit_vi', true) : 'Báo giá riêng'); }
  if ($col === 'xh_hot') echo get_post_meta($id, 'hot', true) ? '★' : '';
  if ($col === 'menu_order') echo (int) get_post_field('menu_order', $id);
}, 10, 2);
add_action('pre_get_posts', function ($q) {
  if (is_admin() && $q->is_main_query() && $q->get('post_type') === 'xh_plan' && !$q->get('orderby')) {
    $q->set('meta_key', 'group');
    $q->set('orderby', ['meta_value' => 'ASC', 'menu_order' => 'ASC']);
  }
});

// Danh sách gói đã đăng, xếp theo thứ tự → dùng chung cho trang chủ và trang /bang-gia/
function xh_plans(): array {
  return get_posts(['post_type' => 'xh_plan', 'post_status' => 'publish', 'numberposts' => -1, 'orderby' => ['menu_order' => 'ASC', 'ID' => 'ASC']]);
}

// Một thẻ gói. $href: nút "Đặt lịch" (mọi trang: sang /dat-lich/ chọn sẵn dịch vụ + gói)
function xh_plan_card(WP_Post $p, string $href = 'href="#lien-he"'): string {
  $lang = xh_lang();
  $hot = get_post_meta($p->ID, 'hot', true) === '1';
  $title = $lang === 'vi' ? '' : (string) get_post_meta($p->ID, "title_$lang", true);
  if ($title === '') $title = $p->post_title;
  $lines = fn($k) => array_filter(array_map('trim', explode("\n", xh_meta_lang($p->ID, $k))), 'strlen');
  $li = fn($arr) => implode('', array_map(fn($f) => '<li>' . implode('<br>', array_map(fn($x) => xh_text(trim($x)), explode('|', $f))) . '</li>', $arr)); // dấu | trong 1 ý = xuống dòng
  $feats = $lines('feats');
  $excl = $lines('excl');
  $time = trim(xh_meta_lang($p->ID, 'time'));
  $unit = trim(xh_meta_lang($p->ID, 'unit'));
  $price = (int) get_post_meta($p->ID, 'price', true);
  $priceHtml = $price
    ? '<p class="plan__price"><span class="plan__from">Giá từ</span> <b data-price="' . $price . '">' . number_format($price, 0, ',', '.') . '</b><sup>₫</sup>' . ($unit !== '' ? '<span class="plan__unit">' . xh_text($unit) . '</span>' : '') . '</p>'
    : '<p class="plan__price plan__price--quote"><b>Báo giá riêng</b></p>';
  return '<article class="plan' . ($hot ? ' plan--hot' : '') . '" data-vf-hover>'
    . ($hot ? '<span class="plan__tag">Được chọn nhiều</span>' : '')
    . '<span data-icon="' . esc_attr(get_post_meta($p->ID, 'icon', true)) . '"></span>'
    . xh_plan_title($title, stripos($p->post_title, 'trọn gói') !== false)
    . $priceHtml
    . ($feats ? '<p class="plan__lbl">Bạn nhận</p><ul>' . $li($feats) . '</ul>' : '')
    . ($excl ? '<div class="plan__excl"><p class="plan__lbl">Không gồm</p><ul>' . $li($excl) . '</ul></div>' : '')
    . ($time !== '' ? '<p class="plan__time"><span data-icon="calendar"></span><span>' . xh_text($time) . '</span></p>' : '')
    . '<a class="btn' . ($hot ? ' btn--solid' : '') . '" ' . $href . '>Đặt lịch</a></article>';
}

// Tên gói: phần sau " – " thành nhãn nhỏ dưới tên (giữ chữ " – " ẩn để form đặt lịch đọc đủ tên gói)
function xh_plan_title(string $title, bool $full): string {
  $parts = preg_split('/\s+[–-]\s+/u', $title, 2);
  if (count($parts) < 2) return '<h3>' . xh_text($title) . '</h3>';
  return '<h3>' . xh_text($parts[0]) . '<span class="plan__variant' . ($full ? ' plan__variant--full' : '') . '"><i class="plan__dash"> – </i>' . xh_text($parts[1]) . '</span></h3>';
}

// Nhóm → [id khối trên /bang-gia/, biểu tượng, chữ lớn chạy nền, dịch vụ trong form đặt lịch]
const XH_PRICING_GROUP_META = [
  'tet' => ['goi-tet', 'p-lantern', 'TẾT', 'photo'],
  'canhan' => ['ca-nhan', 'p-portrait', 'PORTRAIT', 'photo'],
  'tiec' => ['tiec-cuoi', 'p-glass', 'EVENT', 'photo'],
  'dn' => ['doanh-nghiep', 'p-building', 'BUSINESS', 'photo'],
  'web' => ['website', 'browser', 'WEB', 'web'],
];

// Nhóm có ít nhất 1 gói đã đăng: [nhóm => [gói…]]
function xh_plan_groups(): array {
  static $cache = null;
  if ($cache !== null) return $cache;
  $out = [];
  foreach (xh_plans() as $p) {
    $g = (string) get_post_meta($p->ID, 'group', true);
    if (isset(XH_PLAN_GROUPS[$g])) $out[$g][] = $p;
  }
  return $cache = array_filter(array_replace(array_fill_keys(array_keys(XH_PLAN_GROUPS), []), $out));
}

// Trang chủ: thanh tab các nhóm
function xh_pricing_tabs(): void {
  echo '      <div class="ptabs" role="tablist" aria-label="Loại dịch vụ"><i class="ptabs__pill" aria-hidden="true"></i>';
  $first = true;
  foreach (xh_plan_groups() as $g => $_) {
    printf('<button class="ptabs__btn" type="button" role="tab" id="ptab-%1$s" aria-controls="ppanel-%1$s" aria-selected="%2$s"><span data-icon="%3$s"></span>%4$s</button>', $g, $first ? 'true' : 'false', XH_PRICING_GROUP_META[$g][1], xh_text(XH_PLAN_GROUPS[$g]));
    $first = false;
  }
  echo "</div>\n";
}

// Trang chủ: mỗi nhóm một khung tab (data-svc = dịch vụ trong form đặt lịch)
function xh_pricing_panels(): void {
  $first = true; $n = [];
  foreach (xh_plan_groups() as $g => $list) {
    printf("        <div class=\"plans\" role=\"tabpanel\" id=\"ppanel-%1\$s\" aria-labelledby=\"ptab-%1\$s\" data-svc=\"%3\$s\"%2\$s>\n", $g, $first ? '' : ' hidden', XH_PRICING_GROUP_META[$g][3]);
    $first = false;
    $svc = XH_PRICING_GROUP_META[$g][3];
    foreach ($list as $p) { $n[$svc] = ($n[$svc] ?? 0) + 1; echo '          ' . xh_plan_card($p, 'data-l href="/dat-lich/?dv=' . $svc . '&amp;goi=' . $n[$svc] . '"') . "\n"; }
    echo "        </div>\n";
  }
}

// ---------- Trang /bang-gia/: các khối chữ sửa ở "Bảng giá → Trang Bảng giá" ----------
// Mỗi khối: mỗi dòng một mục, dạng "Tiêu đề | Mô tả". Ô EN/JP trống thì dùng tiếng Việt.
const XH_PRICING_BLOCKS = [
  'note_tet' => 'Lưu ý dưới nhóm Gói Tết', 'note_canhan' => 'Lưu ý dưới nhóm Cá nhân', 'note_tiec' => 'Lưu ý dưới nhóm Tiệc & Cưới',
  'note_dn' => 'Lưu ý dưới nhóm Doanh nghiệp', 'note_web' => 'Lưu ý dưới nhóm Website',
  'extra' => 'Phụ phí (Tên | Giá)', 'deposit' => 'Cọc & đổi lịch',
  'incl' => 'Gói nào cũng có', 'steps' => 'Quy trình', 'faq' => 'Hỏi đáp (Câu hỏi | Trả lời)',
];
const XH_PRICING_DEFAULTS = [
  'note_tet' => [
    'vi' => "Đặt sớm giữ ngày đẹp | Gói Tết áp dụng từ nay đến Tết 2027. Ngày đẹp cận Tết đi nhanh lắm, bạn nhắn sớm để mình giữ lịch nha.\nGiao ảnh nhanh | Ảnh chỉnh màu sau 3 ngày, ảnh sửa kỹ sau 5 ngày, kịp đăng đón Tết.",
    'en' => "Book early for the best dates | Tết packages run from now until Tết 2027. The good dates before Tết go fast, so message me early to hold yours.\nFast delivery | Colour-graded photos in 3 days, retouched photos in 5 days, in time to post for Tết.",
    'ja' => "お早めのご予約を | テトプランは今から2027年のテトまで。テト前の人気日程はすぐ埋まるので、お早めにご連絡ください。\nスピード納品 | カラー調整済み写真は3日、レタッチ写真は5日でお届け。テトの投稿に間に合います。",
  ],
  'note_canhan' => [
    'vi' => "Gói nào cũng có | Mình tư vấn trước về phông, địa điểm, trang phục và gửi ảnh mẫu tạo dáng; đạo cụ có sẵn: hoa, ghế, vải.\nMuốn decor theo ý | Bạn mang đồ theo, hoặc mình mua giúp: giá đồ + 200.000 công dựng.\nNhận ảnh | Ảnh chỉnh màu sau 5 ngày, ảnh sửa kỹ sau 7 ngày kể từ khi bạn chọn ảnh, gửi ảnh qua link.",
    'en' => "Every package includes | A chat beforehand about backdrop, location and outfits, plus sample poses; props on hand: flowers, chair, fabric.\nWant your own decor? | Bring your items, or I can buy them for you: item cost + 200,000₫ set-up fee.\nDelivery | Colour-graded photos in 5 days, retouched photos 7 days after you pick, via a link.",
    'ja' => "全プラン共通 | 背景・場所・衣装の事前相談とポーズ見本をお送りします。小物（花・椅子・布）もご用意。\n装飾をご希望の場合 | お持ち込み、または代理購入（実費＋設営料200,000₫）。\n納品 | カラー調整済み写真は5日、レタッチ写真はお選びいただいてから7日。リンクでお届けします。",
  ],
  'note_tiec' => [
    'vi' => "Thêm giờ tiệc | +400.000/giờ.\nCưới: cọc 30% | Huỷ lịch thì không hoàn cọc; dời ngày (nếu mình còn trống lịch) vẫn giữ nguyên cọc.\nCưới không gồm | Make up cô dâu, váy áo, album in (báo giá riêng), đi tỉnh xa (tính theo km).",
    'en' => "Extra party time | +400,000₫ per hour.\nWeddings: 30% deposit | Cancellations are non-refundable; if you move the date (and I'm free), the deposit carries over.\nWeddings exclude | Bridal make-up, gowns, printed albums (quoted separately), long-distance travel (by km).",
    'ja' => "パーティーの延長 | 1時間400,000₫。\n結婚式：予約金30% | キャンセル時は返金不可。日程変更（空きがある場合）は予約金をそのまま充当します。\n結婚式に含まれないもの | 新婦メイク、衣装、プリントアルバム（別途見積り）、遠方への出張（距離による）。",
  ],
  'note_dn' => [
    'vi' => "Món / sản phẩm thêm | 300.000/món.\nSửa kỹ theo chuẩn thương hiệu | +200.000/sản phẩm.\nSố lượng lớn | Nhắn mình danh sách, mình báo giá theo số ảnh thành phẩm.",
    'en' => "Extra dish / product | 300,000₫ each.\nRetouching to brand standards | +200,000₫ per product.\nLarge orders | Send me your list and I'll quote by the number of final images.",
    'ja' => "料理・商品の追加 | 1点300,000₫。\nブランド基準のレタッチ | 1商品につき＋200,000₫。\n大量撮影 | リストをお送りいただければ、完成写真の枚数でお見積りします。",
  ],
  'note_web' => [
    'vi' => "Gói nào cũng có | Chạy mượt trên điện thoại, gắn Google Analytics để xem lượt truy cập, bàn giao toàn quyền quản trị, bảo hành lỗi 3 tháng (lỗi do mình làm thì sửa miễn phí), hỗ trợ đăng ký tên miền + hosting.\nLàm trên WordPress | Bạn tự sửa chữ, ảnh, giá bất cứ lúc nào.\nQuy trình | Nghe bạn kể → bản thiết kế xem trước → bạn duyệt → mình làm → bản chạy thử để bạn góp ý → sửa → bàn giao.\nKhông gồm | Tên miền + hosting (bạn đứng tên, tự trả hằng năm; mình đăng ký giúp miễn phí); bán hàng, giỏ hàng, thanh toán online (báo giá riêng); viết bài SEO hằng tháng, chạy quảng cáo.\nNgoài gói | Thêm trang: +1.000.000/trang. Sửa thêm ngoài số lần trong gói: tính theo giờ.\nChăm sóc web 500.000/tháng | Tuỳ chọn: sao lưu, cập nhật bảo mật, đổi ảnh/giá/chữ giúp bạn, sửa nhỏ.\nThanh toán | Landing page & Website: cọc 50%, còn lại khi bàn giao. Cao cấp: 40% khi ký, 30% khi duyệt thiết kế, 30% khi bàn giao.",
    'en' => "Every package includes | Smooth on phones, Google Analytics to see your visitors, full admin access handed over, 3-month bug warranty (my mistakes are fixed free), help registering your domain + hosting.\nBuilt on WordPress | Edit your text, images and prices yourself, any time.\nProcess | I listen → design preview → you approve → I build → test version for your feedback → revisions → handover.\nNot included | Domain + hosting (in your name, paid yearly by you; I register it for free); shop, cart, online payment (quoted separately); monthly SEO articles, ads.\nOutside the package | Extra page: +1,000,000₫ each. Revisions beyond the package: billed hourly.\nWebsite care 500,000₫/month | Optional: backups, security updates, swapping images/prices/text for you, small fixes.\nPayment | Landing page & Website: 50% deposit, the rest on handover. Premium: 40% on signing, 30% on design approval, 30% on handover.",
    'ja' => "全プラン共通 | スマホでもなめらか、Google Analyticsでアクセス確認、管理権限をすべてお渡し、3か月の不具合保証（こちらのミスは無料で修正）、ドメイン・サーバー登録のサポート。\nWordPressで制作 | 文字・写真・価格をいつでもご自身で更新できます。\n流れ | ヒアリング → デザイン案 → ご承認 → 制作 → テスト版でご確認 → 修正 → 納品。\n含まれないもの | ドメイン・サーバー（お客様名義・年額はお客様負担、登録代行は無料）、ショップ・カート・オンライン決済（別途見積り）、毎月のSEO記事・広告運用。\nプラン外 | ページ追加：1ページ1,000,000₫。規定回数を超える修正：時間制。\nWeb保守 月500,000₫ | オプション：バックアップ、セキュリティ更新、写真・価格・文字の差し替え代行、軽微な修正。\nお支払い | ランディングページ・Webサイト：予約金50%、残りは納品時。プレミアム：契約時40%、デザイン承認時30%、納品時30%。",
  ],
  'extra' => [
    'vi' => "Thêm 1 ảnh sửa kỹ | 50.000\nThêm 1 địa điểm | 800.000\nClip dọc hậu trường 15 giây (cá nhân) | 800.000\nChụp ngoài nội thành | Theo km",
    'en' => "Extra retouched photo | 50,000₫\nExtra location | 800,000₫\n15-second vertical behind-the-scenes clip (personal) | 800,000₫\nOutside the city centre | By km",
    'ja' => "レタッチ写真1枚追加 | 50,000₫\nロケ地1か所追加 | 800,000₫\n縦型メイキング動画15秒（個人） | 800,000₫\n市内中心部以外 | 距離による",
  ],
  'deposit' => [
    'vi' => "Cọc 30% giữ lịch | Phần còn lại bạn trả sau buổi chụp.\nĐổi lịch miễn phí 1 lần | Chỉ cần báo mình trước 48 giờ.\nTrời mưa khi chụp ngoại cảnh | Dời lịch miễn phí, giữ nguyên cọc.\nWebsite | Cọc 50%, còn lại khi bàn giao (gói Cao cấp chia 40% · 30% · 30%).",
    'en' => "30% deposit holds your date | The rest is paid after the shoot.\nOne free reschedule | Just tell me 48 hours ahead.\nRain on an outdoor shoot | Free reschedule, deposit kept.\nWebsites | 50% deposit, the rest on handover (Premium: 40% · 30% · 30%).",
    'ja' => "予約金30%で日程確保 | 残りは撮影後にお支払いください。\n日程変更1回無料 | 48時間前までにご連絡ください。\nロケ撮影で雨の場合 | 無料で日程変更、予約金はそのまま。\nWebサイト | 予約金50%、残りは納品時（プレミアムは40%・30%・30%）。",
  ],
  'incl' => [
    'vi' => "Tư vấn kỹ trước buổi chụp | Mình nghe bạn kể rồi gợi ý địa điểm, trang phục và gửi ảnh mẫu tạo dáng. Làm website thì bạn xem bản thiết kế trước.\nChăm chút từng tấm ảnh | Ảnh sửa kỹ được làm tỉ mỉ, ảnh còn lại chỉnh màu đồng bộ, tự nhiên. Mình hướng dẫn tạo dáng suốt buổi, không lo bị đơ.\nGiao đúng hẹn, gửi qua link | Mỗi gói ghi rõ ngày giao. Ảnh gửi qua link tải chất lượng cao; website bàn giao toàn quyền kèm hướng dẫn tự sửa.\nGiá rõ ràng từ đầu | Bạn nhận gì, không gồm gì, phụ phí bao nhiêu đều ghi sẵn. Có gì ngoài gói, mình hỏi bạn trước.",
    'en' => "A proper chat before the shoot | I listen first, then suggest locations and outfits and send sample poses. For websites, you see the design first.\nCare in every frame | Retouched photos get detailed attention; the rest are colour-graded to match, naturally. I guide your poses the whole session.\nOn time, delivered by link | Every package states its delivery time. Photos come via a high-quality download link; websites are handed over with full access and an editing guide.\nClear pricing from the start | What's included, what isn't and every extra are listed up front. Anything outside the package, I ask you first.",
    'ja' => "撮影前のていねいなご相談 | お話を伺い、場所や衣装をご提案、ポーズ見本もお送りします。Webサイトは制作前にデザインをご確認いただけます。\n1枚1枚ていねいに | レタッチ写真は細部まで仕上げ、その他の写真も自然なカラーで統一。撮影中はポーズもしっかりご案内します。\n期日どおりにリンクで納品 | 各プランに納品日を明記。写真は高画質データをリンクでお届け、Webサイトは管理権限と更新ガイド付きでお渡しします。\n最初から明確な料金 | 含まれるもの・含まれないもの・追加料金をすべて明記。プラン外の内容は必ず事前にご相談します。",
  ],
  'steps' => [
    'vi' => "Nhắn tin tư vấn | Kể mình nghe bạn cần chụp Tết, cá nhân, tiệc cưới, cho doanh nghiệp hay làm website. Mình gợi ý gói hợp nhất.\nChốt lịch & đặt cọc | Cọc 30% giữ lịch chụp (website cọc 50%). Cùng thống nhất địa điểm, trang phục, ý tưởng.\nNgày chụp | Buổi chụp nhẹ nhàng, mình hướng dẫn tạo dáng từng chút. Xong buổi, bạn thanh toán phần còn lại.\nChọn ảnh & nhận ảnh | Mình gửi ảnh để bạn chọn tấm sửa kỹ, rồi giao ảnh hoàn thiện qua link đúng hẹn.",
    'en' => "Get in touch | Tell me what you need: Tết, personal, a party or wedding, business photos or a website. I'll suggest the best package.\nBook & deposit | A 30% deposit holds your shoot date (50% for websites). We agree on the location, outfits and ideas.\nShoot day | A relaxed session, with me guiding every pose. Afterwards you pay the rest.\nPick & receive | I send the photos so you can choose the ones to retouch, then deliver the finished set by link, on time.",
    'ja' => "ご相談 | テト、個人撮影、パーティー・結婚式、法人撮影、Webサイトなど、ご希望をお聞かせください。ぴったりのプランをご提案します。\n日程確定・予約金 | 予約金30%で撮影日を確保（Webサイトは50%）。場所・衣装・イメージをすり合わせます。\n撮影当日 | リラックスした雰囲気で、ポーズもていねいにご案内。撮影後に残金をお支払いください。\nセレクト・納品 | お送りした写真からレタッチする写真をお選びいただき、完成データを期日どおりリンクでお届けします。",
  ],
  'faq' => [
    'vi' => "Giá \"Từ\" nghĩa là gì? | Là giá của gói, đã gồm đúng những gì ghi ở mục \"Bạn nhận\". Thêm người, thêm ảnh sửa kỹ, thêm địa điểm hay chụp xa thì tính theo bảng Phụ phí, mình báo trước khi chốt.\nĐặt cọc bao nhiêu? | Chụp ảnh cọc 30% để giữ lịch, phần còn lại trả sau buổi chụp. Website cọc 50%, còn lại khi bàn giao (gói Cao cấp chia 40% · 30% · 30%).\nĐổi lịch, trời mưa thì sao? | Đổi lịch miễn phí 1 lần nếu báo trước 48 giờ. Chụp ngoại cảnh gặp mưa thì dời miễn phí, giữ nguyên cọc.\nBao lâu thì nhận ảnh? | Mỗi gói ghi rõ ngày giao: Tết 3–5 ngày, cá nhân 5–7 ngày, tiệc 5 ngày, cưới 10–21 ngày. Ảnh gửi qua link.\nGói \"tự chuẩn bị\" khác \"trọn gói\" thế nào? | Gói tự chuẩn bị: bạn tự lo make up, tóc và trang phục. Trọn gói: có make up + làm tóc, thêm giờ chụp và thêm ảnh sửa kỹ. Trang phục bạn mang theo.\nChụp cùng gia đình, bạn bè được không? | Được. Thêm 200.000/người, mỗi người 1 bộ, tối đa 5 người. Người đi cùng tự make up, cần make up thì +500.000/người.\nChụp ngoài nội thành, đi tỉnh được không? | Được. Phí đi lại tính theo km, mình báo trước khi chốt.\nLàm website mất bao lâu? | Landing page 7–10 ngày, Website 3 tuần, Cao cấp 4–6 tuần. Bạn xem bản thiết kế trước khi mình làm.\nWebsite có tự sửa được không? | Có. Web làm trên WordPress, bàn giao toàn quyền kèm hướng dẫn tự đổi chữ, ảnh, giá; bảo hành lỗi 3 tháng.",
    'en' => "What does \"From\" mean? | It's the package price, covering exactly what's listed under \"You get\". Extra people, retouched photos, locations or distant shoots follow the Extras table, and I confirm before booking.\nHow much is the deposit? | Photo shoots: 30% to hold the date, the rest after the shoot. Websites: 50% deposit, the rest on handover (Premium: 40% · 30% · 30%).\nRescheduling or rain? | One free reschedule with 48 hours' notice. Rain on an outdoor shoot: free reschedule, deposit kept.\nHow soon do I get my photos? | Each package states it: Tết 3–5 days, personal 5–7 days, parties 5 days, weddings 10–21 days. Delivered by link.\nSelf-styled vs all-in? | Self-styled: you handle make-up, hair and outfits. All-in: make-up + hair included, plus more shooting time and more retouched photos. You bring the outfits.\nCan family or friends join? | Yes. +200,000₫ per person, 1 outfit each, up to 5 people. Companions do their own make-up, or +500,000₫/person if needed.\nDo you shoot outside the city or in other provinces? | Yes. Travel is charged by km, confirmed before booking.\nHow long does a website take? | Landing page 7–10 days, Website 3 weeks, Premium 4–6 weeks. You see the design before I build it.\nCan I edit the website myself? | Yes. It's built on WordPress and handed over with full access and a guide to change text, images and prices; 3-month bug warranty.",
    'ja' => "「〜から」とは? | 各プランの料金で、「含まれるもの」に記載の内容がすべて含まれます。人数・レタッチ枚数・ロケ地の追加や遠方撮影は追加料金表のとおりで、ご予約前にお伝えします。\n予約金はいくらですか? | 撮影は30%で日程を確保し、残りは撮影後にお支払い。Webサイトは予約金50%、残りは納品時（プレミアムは40%・30%・30%）。\n日程変更や雨の場合は? | 48時間前までのご連絡で日程変更1回無料。ロケ撮影で雨の場合は無料で日程変更、予約金はそのままです。\n写真はいつ届きますか? | 各プランに記載：テト3〜5日、個人撮影5〜7日、パーティー5日、結婚式10〜21日。リンクでお届けします。\n「セルフ」と「フルセット」の違いは? | セルフ：メイク・ヘア・衣装はご自身でご用意。フルセット：メイク＋ヘア込みで、撮影時間とレタッチ枚数も増えます。衣装はお持ち込みです。\n家族や友人と一緒に撮れますか? | はい。1名＋200,000₫、お一人1着、最大5名。同行者のメイクはご自身で、ご希望なら1名＋500,000₫。\n市外や地方での撮影は? | 可能です。交通費は距離に応じて、ご予約前にお伝えします。\nWebサイト制作の期間は? | ランディングページ7〜10日、Webサイト3週間、プレミアム4〜6週間。制作前にデザインをご確認いただけます。\nWebサイトは自分で更新できますか? | はい。WordPressで制作し、管理権限と文字・写真・価格の更新ガイド付きでお渡しします。3か月の不具合保証付き。",
  ],
];

function xh_pricing_raw(string $block, string $lang): string {
  $o = get_option('xh_pricing_page', []);
  return isset($o[$block][$lang]) ? (string) $o[$block][$lang] : XH_PRICING_DEFAULTS[$block][$lang];
}

// [[tiêu đề, mô tả], …] theo ngôn ngữ đang xem; EN/JP trống → tiếng Việt
function xh_pricing_items(string $block): array {
  $lang = xh_lang();
  $raw = trim(xh_pricing_raw($block, $lang));
  if ($raw === '' && $lang !== 'vi') $raw = trim(xh_pricing_raw($block, 'vi'));
  $out = [];
  foreach (explode("\n", $raw) as $line) {
    if (trim($line) === '') continue;
    $out[] = array_pad(array_map('trim', explode('|', $line, 2)), 2, '');
  }
  return $out;
}

// Khung "Lưu ý" / danh sách "Tiêu đề | Mô tả" dạng <li><b>…</b><span>…</span></li>
function xh_pricing_li(array $items): string {
  return implode('', array_map(fn($it) => '<li><b>' . xh_text($it[0]) . '</b>' . ($it[1] !== '' ? '<span>' . xh_text($it[1]) . '</span>' : '') . '</li>', $items));
}

// Trang /bang-gia/: mỗi nhóm một khối + khung Lưu ý; nút "Đặt lịch" mở form trang chủ chọn sẵn dịch vụ + gói
// (?dv=…&goi=thứ tự gói trong dịch vụ đó, đếm nối qua các nhóm giống thứ tự ở trang chủ)
function xh_pricing_groups(): void {
  $n = [];
  foreach (xh_plan_groups() as $g => $list) {
    [$id, $ico, $word, $svc] = XH_PRICING_GROUP_META[$g];
    printf("    <section class=\"bg-group\" id=\"%s\">\n      <p class=\"bg-group__word\" aria-hidden=\"true\">%s</p>\n      <header class=\"bg-group__head\"><span class=\"bg-group__ico\" data-icon=\"%s\"></span><h2 class=\"bg-group__title\">%s</h2><i class=\"bg-group__rule\" aria-hidden=\"true\"></i></header>\n", $id, $word, $ico, xh_text(XH_PLAN_GROUPS[$g]));
    if (count($list) > 1) echo "      <p class=\"pricing__swipe bg-group__swipe\" aria-hidden=\"true\">Vuốt ngang để xem thêm gói <i>→</i></p>\n"; // điện thoại: nhắc vuốt (CSS chỉ hiện ≤900px)
    echo "      <div class=\"bg-group__rail\">\n      <div class=\"plans\">\n";
    foreach ($list as $p) { $n[$svc] = ($n[$svc] ?? 0) + 1; echo '        ' . xh_plan_card($p, 'data-l href="/dat-lich/?dv=' . $svc . '&amp;goi=' . $n[$svc] . '"') . "\n"; }
    echo "      </div>\n      <div class=\"pricing__nav\" hidden><button class=\"pricing__arr pricing__arr--prev\" type=\"button\" aria-label=\"Gói trước\"><span data-icon=\"arrow\"></span></button><span class=\"pricing__count\"></span><button class=\"pricing__arr\" type=\"button\" aria-label=\"Gói sau\"><span data-icon=\"arrow\"></span></button></div>\n      </div>\n"; // máy tính: nút ‹ › hai bên (core/plan-rail.js)
    if ($note = xh_pricing_items("note_$g")) echo '      <aside class="bg-note"><p class="bg-note__h"><span data-icon="spark"></span>Lưu ý</p><ul class="bg-note__list">' . xh_pricing_li($note) . "</ul></aside>\n";
    echo "    </section>\n";
  }
}

// Menu các nhóm ở đầu trang /bang-gia/ (chỉ hiện nhóm có gói)
function xh_pricing_nav(): void {
  echo "        <nav class=\"bg-nav\" aria-label=\"Nhóm dịch vụ\">\n";
  foreach (xh_plan_groups() as $g => $_) {
    [$id, $ico, $word] = XH_PRICING_GROUP_META[$g];
    printf("          <a class=\"bg-nav__it\" href=\"#%s\"><i class=\"bg-nav__c\" aria-hidden=\"true\"><i></i><i></i><i></i><i></i></i><span class=\"bg-nav__w\">%s</span><span class=\"bg-nav__ico\" data-icon=\"%s\"></span><b class=\"bg-nav__t\">%s</b><span class=\"bg-nav__go\" data-icon=\"arrow-down\"></span></a>\n", $id, $word, $ico, xh_text(XH_PLAN_GROUPS[$g]));
  }
  echo "        </nav>\n";
}

// id khối của nhóm đầu tiên (mũi tên "Cuộn xuống" ở đầu trang)
function xh_pricing_first_id(): string {
  $g = array_key_first(xh_plan_groups());
  return $g ? XH_PRICING_GROUP_META[$g][0] : 'bg-extra';
}

// Viên menu nổi ở đáy màn hình (hiện khi cuộn qua đầu trang, ẩn ở khối Đặt lịch) — src/bang-gia.js
function xh_pricing_dock(): void {
  echo "  <nav class=\"bg-dock\" aria-label=\"Nhóm dịch vụ\"><span class=\"bg-dock__pill\" aria-hidden=\"true\"></span>\n";
  foreach (xh_plan_groups() as $g => $_) {
    [$id, $ico] = XH_PRICING_GROUP_META[$g];
    printf("    <a class=\"bg-dock__it\" href=\"#%s\"><span data-icon=\"%s\"></span><b>%s</b></a>\n", $id, $ico, xh_text(XH_PLAN_GROUPS[$g]));
  }
  echo "  </nav>\n";
}

// Trang quản trị: Bảng giá → Trang Bảng giá
add_action('admin_menu', function () {
  add_submenu_page('edit.php?post_type=xh_plan', 'Trang Bảng giá', 'Trang Bảng giá', 'edit_posts', 'xh-pricing-page', 'xh_pricing_page_admin');
  add_submenu_page('edit.php?post_type=xh_plan', 'Nhập gói bảng giá', 'Nhập gói bảng giá', 'manage_options', 'xh-pricing-seed', 'xh_pricing_seed_admin');
});

// Bảng giá → Nhập gói bảng giá: 1 nút nhập/cập nhật toàn bộ gói đã chốt (inc/pricing-seed.php) — dùng khi đưa lên host
function xh_pricing_seed_admin(): void {
  if (!current_user_can('manage_options')) return;
  echo '<div class="wrap"><h1>Nhập gói bảng giá</h1>';
  if (isset($_POST['xh_seed_nonce']) && wp_verify_nonce($_POST['xh_seed_nonce'], 'xh_seed')) {
    require_once __DIR__ . '/pricing-seed.php';
    $log = xh_pricing_seed();
    echo '<div class="notice notice-success"><p>Xong ' . count($log) . ' việc. Mở <a href="' . esc_url(home_url('/bang-gia/')) . '" target="_blank">/bang-gia/</a> để xem.</p></div>';
    echo '<pre style="background:#fff;padding:12px;max-height:420px;overflow:auto">' . esc_html(implode("\n", $log)) . '</pre>';
  }
  echo '<p class="xh-help">Bấm 1 lần để đưa các gói của bảng giá chốt vào web: gói trùng tên thì cập nhật, gói mới thì thêm, gói của bảng giá cũ (Chụp ảnh / Quay phim / Website cũ) chuyển vào Thùng rác (khôi phục được). Bấm lại nhiều lần cũng không bị trùng.</p><form method="post">';
  wp_nonce_field('xh_seed', 'xh_seed_nonce');
  submit_button('Nhập gói bảng giá');
  echo '</form></div>';
}

function xh_pricing_page_admin(): void {
  if (!current_user_can('edit_posts')) return;
  $saved = false;
  if (isset($_POST['xh_pp_nonce']) && wp_verify_nonce($_POST['xh_pp_nonce'], 'xh_pp')) {
    $in = wp_unslash($_POST['xh'] ?? []);
    $o = [];
    foreach (XH_PRICING_BLOCKS as $b => $_) foreach (array_keys(XH_LANGS) as $l) $o[$b][$l] = sanitize_textarea_field($in[$b][$l] ?? '');
    update_option('xh_pricing_page', $o);
    $saved = true;
  }
  echo '<div class="wrap"><h1>Trang Bảng giá</h1>';
  if ($saved) echo '<div class="notice notice-success is-dismissible"><p>Đã lưu. Mở <a href="' . esc_url(home_url('/bang-gia/')) . '" target="_blank">/bang-gia/</a> để xem.</p></div>';
  echo '<p class="xh-help">Gói và giá sửa ở <a href="' . esc_url(admin_url('edit.php?post_type=xh_plan')) . '">Tất cả gói</a> (trang chủ và trang Bảng giá dùng chung). Ở đây là các khối chữ bên dưới các gói trên trang <b>/bang-gia/</b>.<br>Mỗi dòng một mục, viết dạng <code>Tiêu đề | Mô tả</code>. Ô EN/JP để trống thì web dùng tiếng Việt. Xoá trống ô tiếng Việt thì khối đó ẩn.</p><form method="post">';
  wp_nonce_field('xh_pp', 'xh_pp_nonce');
  foreach (XH_PRICING_BLOCKS as $b => $label) {
    echo '<h2>' . esc_html($label) . '</h2><table class="xh-langs"><thead><tr>';
    foreach (XH_LANGS as $l) echo '<th>' . esc_html($l) . '</th>';
    echo '</tr></thead><tbody><tr>';
    foreach (array_keys(XH_LANGS) as $l) printf('<td><textarea name="xh[%s][%s]" rows="8">%s</textarea></td>', $b, $l, esc_textarea(xh_pricing_raw($b, $l)));
    echo '</tr></tbody></table>';
  }
  submit_button('Lưu thay đổi');
  echo '</form></div>';
}
