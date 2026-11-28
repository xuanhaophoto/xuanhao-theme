<?php
/* Trang một album: /portfolio/<slug>/ (+ /en/, /ja/). Chữ cố định viết tiếng Việt → EN/JA dịch bằng i18n/*.json.
   Nội dung album (tiêu đề, địa điểm, câu chuyện) theo ngôn ngữ đang xem — inc/album.php */
$album = $GLOBALS['xh_album_post'];
$id = $album->ID;
$slug = $album->post_name;
$photos = xh_album_photos($id);
$cover = xh_album_cover($id);
$cat = xh_album_cat($id);
$catName = xh_pf_cat_name($cat);
$title = xh_album_title($id);
$place = xh_album_place($id);
$story = xh_album_story($id);
$date = (string) get_post_meta($id, 'date', true);
$SITE = 'https://xuanhaophoto.com';
$path = "portfolio/$slug/";
$desc = $story !== '' ? $story : implode(' · ', array_filter([$title, $catName, $place, 'Xuân Hào']));
$desc = wp_html_excerpt($desc, 158, '…');
$og = $cover ? $cover['full'] : $SITE . '/img/og.jpg';
if (str_starts_with($og, '/')) $og = $SITE . $og;
$ld = ['@context' => 'https://schema.org', '@type' => 'ImageGallery', 'name' => $title, 'url' => "$SITE/" . (xh_lang() === 'vi' ? '' : xh_lang() . '/') . $path,
  'description' => $desc, 'inLanguage' => xh_lang(), 'author' => ['@id' => "$SITE/#person"],
  'image' => array_map(fn($p) => str_starts_with($p['full'], '/') ? $SITE . $p['full'] : $p['full'], array_slice($photos, 0, 12))];
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title><?php echo xh_text($title); ?> · <?php echo esc_html(xh_dict('Bộ sưu tập')); ?> · <?php echo esc_html(xh_dict('Xuân Hào')); ?></title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#120d09" /><!-- trang nền tối: màu kem ở đây làm Safari iPhone tô dải kem dưới thanh địa chỉ -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="<?php echo "$SITE/$path"; ?>" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="<?php echo esc_attr($title); ?> · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="<?php echo esc_url($og); ?>" />
  <meta property="og:url" content="<?php echo "$SITE/$path"; ?>" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="<?php echo "$SITE/$path"; ?>" />
  <link rel="alternate" hreflang="en" href="<?php echo "$SITE/en/$path"; ?>" />
  <link rel="alternate" hreflang="ja" href="<?php echo "$SITE/ja/$path"; ?>" />
  <link rel="alternate" hreflang="x-default" href="<?php echo "$SITE/$path"; ?>" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json"><?php echo wp_json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/album.js'); wp_head(); ?>
</head>
<body class="pf-page al-page">
<?php xh_part_header($path, false); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg>
  </div>
  <div class="pf-ambient" aria-hidden="true"><i></i><i></i><i></i><span class="pf-ambient__grain"></span></div>
  <div class="pf-beams" aria-hidden="true"><i class="pf-beam"></i><i class="pf-beam"></i><i class="pf-beam"></i></div>

  <!-- 1. Bìa tràn màn hình -->
  <section class="al-hero" data-dark>
    <div class="al-hero__media"><?php if ($cover): ?><img src="<?php echo esc_url($cover['full']); ?>"style="object-position: <?php echo esc_attr(xh_album_cover_pos($id, $cover)); ?>"<?php if ($cover['xl']): ?> srcset="<?php echo esc_url($cover['full']); ?> 1600w, <?php echo esc_url($cover['xl']); ?> 2560w" sizes="100vw"<?php endif; ?> alt="<?php echo esc_attr($cover['alt']); ?>" width="<?php echo (int) $cover['w']; ?>" height="<?php echo (int) $cover['h']; ?>" fetchpriority="high" /><?php endif; ?></div>
    <a class="al-hero__back" data-l href="/portfolio/"><span data-icon="arrow"></span>Bộ sưu tập</a>
    <div class="al-hero__text">
      <?php if ($catName !== ''): ?><p class="al-hero__label"><?php echo xh_text($catName); ?></p><?php endif; ?>
      <h1 class="al-hero__title"><?php echo xh_text($title); ?></h1>
      <p class="al-hero__meta"><?php
        $bits = [];
        if ($date !== '' && ($t = strtotime($date))) $bits[] = '<span>' . gmdate('d.m.Y', $t) . '</span>';
        if ($place !== '') $bits[] = '<span>' . xh_text($place) . '</span>';
        echo implode('', $bits);
      ?></p>
    </div>
    <a class="al-hero__down" href="#anh" aria-label="Xem ảnh"><span data-icon="arrow-down"></span></a>
  </section>

  <main class="al" id="anh" data-dark>
<?php if ($story !== ''): ?>
    <!-- 2. Câu chuyện -->
    <div class="al-story"><p><?php echo nl2br(xh_text($story)); ?></p></div>
<?php endif; ?>
    <!-- 3. Lưới ảnh kiểu Flickr (JS xếp khít; chưa chạy JS vẫn xem được) -->
<?php if ($photos): ?>
    <div class="al-grid">
<?php foreach ($photos as $i => $p): ?>
      <button class="pf-item" type="button" data-i="<?php echo $i; ?>" data-w="<?php echo (int) $p['w']; ?>" data-h="<?php echo (int) $p['h']; ?>" aria-label="<?php echo esc_attr($p['alt']); ?>"><img src="<?php echo esc_url($p['src']); ?>" width="<?php echo (int) $p['w']; ?>" height="<?php echo (int) $p['h']; ?>" alt="<?php echo esc_attr($p['alt']); ?>" loading="lazy" decoding="async" /><span class="pf-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="pf-item__dl" aria-hidden="true" title="Tải ảnh về"><span data-icon="download"></span></span><?php if ($p['meta'] !== ''): ?><span class="pf-item__cap" aria-hidden="true"><small><?php echo xh_text($p['meta']); ?></small></span><?php endif; ?></button>
<?php endforeach; ?>
    </div>
<?php else: ?>
    <p class="al-empty">Album đang được cập nhật.</p>
<?php endif; ?>

    <div class="pf-cta">
      <p class="sub">Thích phong cách này? Mình cùng kể câu chuyện của bạn.</p>
      <div class="al-cta__btns">
        <a class="btn al-cta__back" data-l href="/portfolio/"><span data-icon="arrow"></span>Trở lại Portfolio</a>
        <a class="btn btn--solid" data-l href="/dat-lich/?dv=photo"><span data-icon="calendar"></span>Đặt lịch chụp như thế này</a>
      </div>
    </div>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><a class="pfbox__dl" href="#" download aria-label="Tải ảnh về" title="Tải ảnh về"><span data-icon="download"></span></a><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><div class="pfbox__strip"></div><a class="btn btn--book pfbox__book" data-l href="/dat-lich/?dv=photo"><span data-icon="calendar"></span>Đặt lịch chụp</a></div>
  </div>

  <script id="al-data" type="application/json"><?php echo wp_json_encode(array_map(fn($p) => ['src' => $p['src'], 'full' => $p['full'], 'dl' => $p['dl'], 'zoom' => $p['zoom'] ?? '', 'alt' => $p['alt'], 'cat' => $catName, 'meta' => $p['meta']], $photos), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
  <?php xh_vite_js('src/album.js'); wp_footer(); ?>
</body>
</html>
