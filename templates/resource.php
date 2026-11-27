<?php
/* Trang một món: /tai-nguyen/<slug>/ (+ /en/, /ja/). Chữ cố định tiếng Việt → EN/JA dịch bằng i18n/*.json.
   Nội dung món (tên, mô tả) theo ngôn ngữ đang xem — inc/resources.php */
$res = $GLOBALS['xh_res_post'];
$id = $res->ID;
$slug = $res->post_name;
$title = xh_res_title($id);
$desc = xh_res_desc($id);
$type = xh_res_type($id);
$apps = xh_res_apps($id);
$imgs = xh_res_images($id);
$act = xh_res_action($res);
$free = xh_res_price($id) === 0;
$source = (string) get_post_meta($id, 'source', true);
$sourceUrl = (string) get_post_meta($id, 'source_url', true);
$dl = (int) get_post_meta($id, 'dl', true);
$related = xh_res_related($res);
$SITE = 'https://xuanhaophoto.com';
$path = "tai-nguyen/$slug/";
$meta = $desc !== '' ? $desc : implode(' · ', array_filter([$title, $type ? xh_res_term_name($type) : '', 'Xuân Hào']));
$meta = wp_html_excerpt($meta, 158, '…');
$og = $imgs ? $imgs[0]['full'] : $SITE . '/img/og.jpg';
if (str_starts_with($og, '/')) $og = $SITE . $og;
$typeName = $type ? xh_res_term_name($type) : '';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title><?php echo xh_text($title); ?> · Tài nguyên · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($meta); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="<?php echo "$SITE/$path"; ?>" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="<?php echo esc_attr($title); ?> · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($meta); ?>" />
  <meta property="og:image" content="<?php echo esc_url($og); ?>" />
  <meta property="og:url" content="<?php echo "$SITE/$path"; ?>" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="<?php echo "$SITE/$path"; ?>" />
  <link rel="alternate" hreflang="en" href="<?php echo "$SITE/en/$path"; ?>" />
  <link rel="alternate" hreflang="ja" href="<?php echo "$SITE/ja/$path"; ?>" />
  <link rel="alternate" hreflang="x-default" href="<?php echo "$SITE/$path"; ?>" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/resources.js'); wp_head(); ?>
</head>
<body class="pf-page rs-page rs-page--one">
<?php xh_part_header($path, false); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg>
  </div>
  <div class="pf-ambient" aria-hidden="true"><i></i><i></i><i></i><span class="pf-ambient__grain"></span></div>
  <div class="pf-beams" aria-hidden="true"><i class="pf-beam"></i><i class="pf-beam"></i><i class="pf-beam"></i></div>
  <!-- Đường line mảnh + tia sáng chạy dọc theo (resources.css) -->
  <div class="rs-bg" aria-hidden="true"><i class="rs-bg__scan rs-bg__scan--h"></i><i class="rs-bg__scan rs-bg__scan--h"></i><i class="rs-bg__scan rs-bg__scan--v"></i><i class="rs-bg__scan rs-bg__scan--v"></i><i class="rs-bg__scan rs-bg__scan--v"></i></div>

  <main class="rs" data-dark>
    <a class="rs-back" data-l href="/tai-nguyen/"><span data-icon="arrow"></span>Tài nguyên</a>

    <article class="rs-one">
      <!-- 1. Ảnh: ảnh lớn + ảnh phụ (bấm → xem ảnh lớn) -->
      <div class="rs-one__media">
<?php if ($imgs): ?>
        <button class="rs-one__main" type="button" data-i="0" aria-label="Xem ảnh lớn"><img src="<?php echo esc_url($imgs[0]['full']); ?>" width="<?php echo $imgs[0]['w']; ?>" height="<?php echo $imgs[0]['h']; ?>" alt="<?php echo esc_attr($title); ?>" fetchpriority="high" /><span class="pf-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>
<?php if (count($imgs) > 1): ?>
        <div class="rs-one__thumbs">
<?php foreach ($imgs as $i => $im): ?>
          <button type="button" data-i="<?php echo $i; ?>"<?php echo $i === 0 ? ' class="is-on"' : ''; ?> aria-label="Ảnh <?php echo $i + 1; ?>"><img src="<?php echo esc_url($im['src']); ?>" width="<?php echo $im['w']; ?>" height="<?php echo $im['h']; ?>" alt="" loading="lazy" decoding="async" /></button>
<?php endforeach; ?>
        </div>
<?php endif; ?>
<?php else: ?>
        <div class="rs-one__main is-empty" aria-hidden="true"></div>
<?php endif; ?>
      </div>

      <!-- 2. Thông tin + nút Tải về / Mua -->
      <div class="rs-one__info">
<?php if ($typeName !== ''): ?>
        <p class="rs-one__type"><?php echo xh_text($typeName); ?></p>
<?php endif; ?>
        <h1 class="rs-one__title"><?php echo xh_text($title); ?></h1>
<?php if ($apps): ?>
        <p class="rs-tags rs-tags--big"><?php foreach ($apps as $t) echo '<span>' . xh_text(xh_res_term_name($t)) . '</span>'; ?></p>
<?php endif; ?>
        <p class="rs-one__price<?php echo $free ? ' is-free' : ''; ?>"><?php echo xh_res_price_label($id); ?></p>
        <div class="rs-one__get">
<?php if ($act['kind'] === 'download'): ?>
          <a class="btn btn--solid rs-btn" href="<?php echo esc_url($act['href']); ?>" rel="nofollow"<?php echo $act['note'] === 'link' ? ' target="_blank"' : ''; ?>><span data-icon="download"></span>Tải về</a>
          <span class="rs-one__file"><?php echo $act['note'] === 'link' ? 'Mở link tải' : esc_html($act['note']); ?></span>
<?php elseif ($act['kind'] === 'buy'): ?>
          <a class="btn btn--solid rs-btn" href="<?php echo esc_url($act['href']); ?>" target="_blank" rel="noopener"><span data-icon="<?php echo $act['note'] === 'zalo' ? 'zalo' : 'spark'; ?>"></span>Mua</a>
<?php if ($act['note'] === 'zalo'): ?>
          <span class="rs-one__file">Nhắn Zalo để mua</span>
<?php endif; ?>
<?php else: ?>
          <span class="rs-one__file">Đang cập nhật file</span>
<?php endif; ?>
        </div>
<?php if ($dl > 0): ?>
        <p class="rs-one__count"><b><?php echo number_format($dl, 0, ',', '.'); ?></b> lượt tải</p>
<?php endif; ?>
<?php if ($desc !== ''): ?>
        <div class="rs-one__desc"><p><?php echo nl2br(xh_text($desc)); ?></p></div>
<?php endif; ?>
<?php if ($source !== ''): ?>
        <p class="rs-one__source">Nguồn: <span><?php echo $sourceUrl !== '' ? '<a href="' . esc_url($sourceUrl) . '" target="_blank" rel="noopener nofollow">' . xh_text($source) . '</a>' : xh_text($source); ?></span></p>
<?php endif; ?>
        <p class="rs-one__note"><span class="rs-dot" aria-hidden="true"></span>Mình sưu tầm và chia sẻ lại. Bản quyền thuộc về tác giả gốc.</p>
      </div>
    </article>

<?php if ($related): ?>
    <!-- 3. Có thể bạn cũng thích -->
    <section class="rs-more">
      <h2 class="rs-more__title">Có thể bạn cũng thích</h2>
      <div class="rs-grid">
<?php foreach ($related as $q): ?>
        <?php echo xh_res_card($q) . "\n"; ?>
<?php endforeach; ?>
      </div>
    </section>
<?php endif; ?>
    <!-- 4. Nút quay về cuối trang -->
    <div class="rs-end"><a class="btn rs-end__back" data-l href="/tai-nguyen/"><span data-icon="arrow"></span>Trở lại Tài nguyên</a></div>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><div class="pfbox__strip"></div><a class="btn btn--book pfbox__book" data-l href="/tai-nguyen/"><span data-icon="arrow"></span>Tài nguyên</a></div>
  </div>

  <script id="rs-data" type="application/json"><?php echo wp_json_encode(array_map(fn($p) => ['src' => $p['src'], 'full' => $p['full'], 'dl' => $p['dl'], 'alt' => $title, 'cat' => $typeName, 'meta' => ''], $imgs), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
  <?php xh_vite_js('src/resources.js'); wp_footer(); ?>
</body>
</html>
