<?php
/* Trang giao ảnh cho khách: /giao-anh/<mã>/ — khách xem ảnh nhỏ, bấm tim chọn, tải bản web, gửi danh sách (inc/gallery.php).
   Chỉ tiếng Việt. Không cho Google lập chỉ mục (header X-Robots-Tag ở routing.php + thẻ meta dưới). */
$g = $GLOBALS['xh_gallery_post'];
$id = $g->ID;
$token = (string) get_post_meta($id, 'token', true);
$names = xh_gallery_photos($token);
$sizes = xh_gallery_sizes($token, $names);
$quota = (int) get_post_meta($id, 'quota', true);
$allowDl = get_post_meta($id, 'allow_dl', true) !== '0';
$drive = (string) get_post_meta($id, 'drive_url', true);
$cover = xh_gallery_cover($id, $names); // ảnh bìa: anh chọn trong admin, không thì tấm đầu
$base = '/anh-giao/' . $token; // thư mục ảnh (trang khách là /giao-anh/<mã>/)
$photos = [];
foreach ($names as $i => $n) {
  $u = rawurlencode($n);
  $photos[] = ['n' => $n, 'src' => "$base/t/$u", 'full' => "$base/v/$u", 'dl' => $allowDl ? "$base/v/$u" : '', 'dlName' => $n, 'alt' => $n, 'cat' => '', 'meta' => $n, 'w' => $sizes[$n][0], 'h' => $sizes[$n][1]];
}
$data = ['token' => $token, 'photos' => $photos, 'picks' => (object) xh_gallery_picks($id), 'quota' => $quota, 'allowDl' => $allowDl,
  'cover' => $cover, 'submitted' => (string) get_post_meta($id, 'submitted_at', true) !== '', 'api' => esc_url_raw(rest_url("xh/v1/gallery/$token/"))];
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Ảnh của <?php echo esc_html($g->post_title); ?> · Xuân Hào</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Ảnh của <?php echo esc_attr($g->post_title); ?> · Xuân Hào" />
  <meta property="og:description" content="Ảnh của bạn đã sẵn sàng. Bấm vào để xem và chọn những tấm bạn thích." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og-giao-anh.jpg" />
  <meta property="og:locale" content="vi_VN" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="#120d09" /><!-- trang nền tối: màu kem ở đây làm Safari iPhone tô dải kem dưới thanh địa chỉ -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/giao-anh.js'); wp_head(); ?>
</head>
<body class="pf-page al-page gl-page">
<?php xh_part_header('', false); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg>
  </div>
  <div class="pf-ambient" aria-hidden="true"><i></i><i></i><i></i><span class="pf-ambient__grain"></span></div>
  <div class="pf-beams" aria-hidden="true"><i class="pf-beam"></i><i class="pf-beam"></i><i class="pf-beam"></i></div>

  <section class="gl-hero" data-dark>
<?php if ($cover !== ''): ?>
    <div class="gl-hero__media"><img src="<?php echo esc_url("$base/v/" . rawurlencode($cover)); ?>" alt="" fetchpriority="high" decoding="async" /></div>
    <div class="gl-hero__af" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<?php endif; ?>
    <div class="gl-hero__text">
      <p class="gl-hero__label">Giao ảnh · Xuân Hào</p>
      <h1 class="gl-hero__title"><?php echo esc_html($g->post_title); ?></h1>
      <p class="gl-hero__meta"><?php echo count($photos); ?> ảnh<?php if ($quota): ?> · gói <?php echo $quota; ?> ảnh<?php endif; ?></p>
<?php if ($drive !== ''): ?>
      <a class="btn btn--solid gl-hero__drive" href="<?php echo esc_url($drive); ?>" target="_blank" rel="noopener"><span data-icon="download"></span>Tải ảnh gốc</a>
<?php endif; ?>
    </div>
    <a class="gl-hero__down" href="#anh" aria-label="Xem ảnh"><span data-icon="arrow-down"></span></a>
  </section>

  <main class="al gl" id="anh" data-dark>
    <div class="gl-guide">
      <p class="gl-guide__sub">Bấm ♥ vào những tấm bạn thích,<br>xong bấm "Gửi cho Hào".<?php if ($quota): ?><br>Gói của bạn gồm <b><?php echo $quota; ?></b> ảnh.<br>Thích thêm vẫn chọn được,<br>ảnh ngoài gói Hào sẽ báo phí riêng.<?php endif; ?></p>
<?php if ($allowDl): ?>
      <p class="gl-guide__hint">Muốn lấy ngay để đăng, bấm biểu tượng tải ở góc mỗi ảnh.</p>
<?php endif; ?>
<?php if ($photos): ?>
      <button class="gl-multi" type="button"><span data-icon="check"></span><i class="gl-lbl">Chọn nhiều ảnh</i></button>
      <p class="gl-guide__hint">Hoặc giữ lâu một ảnh rồi kéo qua các ảnh khác để chọn nhanh.<span class="gl-kbd"><br>Trên máy tính: kéo chuột, hoặc giữ Shift để chọn cả dãy.</span></p>
<?php endif; ?>
    </div>
<?php if ($photos): ?>
    <div class="al-grid gl-grid">
<?php foreach ($photos as $i => $p): ?>
      <div class="pf-item gl-item" role="button" tabindex="0" data-i="<?php echo $i; ?>" data-w="<?php echo $p['w']; ?>" data-h="<?php echo $p['h']; ?>" aria-label="Xem ảnh <?php echo esc_attr($p['n']); ?>"><img src="<?php echo esc_url($p['src']); ?>" width="<?php echo $p['w']; ?>" height="<?php echo $p['h']; ?>" alt="<?php echo esc_attr($p['n']); ?>" loading="lazy" decoding="async" />
        <button class="gl-heart" type="button" aria-pressed="false" aria-label="Chọn ảnh <?php echo esc_attr($p['n']); ?>"><span data-icon="heart"></span></button>
<?php if ($allowDl): ?>
        <a class="gl-dl" href="<?php echo esc_url($p['dl']); ?>" download="<?php echo esc_attr($p['n']); ?>" aria-label="Tải ảnh <?php echo esc_attr($p['n']); ?>"><span data-icon="download"></span></a>
<?php endif; ?>
      </div>
<?php endforeach; ?>
    </div>
<?php else: ?>
    <p class="al-empty">Ảnh đang được chuẩn bị, bạn quay lại sau một chút nhé.</p>
<?php endif; ?>

    <div class="gl-bar gl-sel" role="region" aria-label="Chọn nhiều ảnh" hidden>
      <p class="gl-bar__count">Đã đánh dấu <b class="gl-sel__n">0</b> ảnh</p>
      <button class="btn btn--solid gl-sel__like" type="button"><span data-icon="heart"></span>Thích</button>
      <button class="gl-bar__filter gl-sel__unlike" type="button"><i class="gl-lbl">Bỏ thích</i></button>
      <button class="gl-sel__link gl-sel__clear" type="button">Bỏ hết tim</button>
      <button class="gl-sel__link gl-sel__done" type="button">Xong</button>
    </div>
    <div class="gl-bar gl-main" role="region" aria-label="Danh sách ảnh đã chọn">
      <p class="gl-bar__count"><b>0</b><?php echo $quota ? ' / ' . $quota : ''; ?> ảnh đã chọn<span class="gl-bar__over" hidden></span> <span class="gl-bar__state" aria-live="polite"></span></p>
      <button class="gl-bar__filter" type="button" aria-pressed="false"><span data-icon="heart"></span><i class="gl-lbl">Xem ảnh đã chọn</i></button>
      <button class="btn btn--solid gl-bar__send" type="button"><span data-icon="send"></span>Gửi cho Hào</button>
    </div>
    <p class="gl-done" hidden>Đã gửi cho Hào rồi nhé, cảm ơn bạn!<br>Bạn vẫn đổi ý được, chọn lại rồi bấm Gửi lần nữa.</p>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><button class="gl-pick" type="button" aria-pressed="false"><span data-icon="heart"></span><i class="gl-lbl">Chọn</i></button><a class="pfbox__dl" href="#" download aria-label="Tải ảnh về" title="Tải ảnh về"><span data-icon="download"></span></a><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><input class="gl-note" type="text" maxlength="200" placeholder="Ghi chú cho tấm này (không bắt buộc)" aria-label="Ghi chú" /><div class="pfbox__strip"></div><a class="pfbox__book" hidden href="#"></a></div>
  </div>

  <script id="gl-data" type="application/json"><?php echo wp_json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
  <?php xh_vite_js('src/giao-anh.js'); wp_footer(); ?>
</body>
</html>
