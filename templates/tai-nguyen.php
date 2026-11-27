<?php /* Trang Tài nguyên: /tai-nguyen/ (+ /en/, /ja/). Chữ tiếng Việt; EN/JA dịch bằng i18n/*.json. Món: inc/resources.php */
$items = xh_res_items();
$tintSrc = array_values(array_filter(array_map(fn($p) => xh_res_cover($p->ID)['src'] ?? '', array_slice($items, 0, 9))));
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Tài nguyên · Xuân Hào</title>
  <meta name="description" content="Preset, font, brush, phần mềm… Xuân Hào sưu tầm và chia sẻ lại cho mọi người." />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/tai-nguyen/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Tài nguyên · Xuân Hào" />
  <meta property="og:description" content="Preset, font, brush, phần mềm… Xuân Hào sưu tầm và chia sẻ lại cho mọi người." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/tai-nguyen/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/tai-nguyen/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/tai-nguyen/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/tai-nguyen/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/tai-nguyen/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/resources.js'); wp_head(); ?>
</head>
<body class="pf-page rs-page">
<?php xh_part_header('tai-nguyen/'); ?>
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
    <!-- 1. Đầu trang: tiêu đề + lời nói rõ "sưu tầm, chia sẻ lại" -->
    <header class="rs-head">
      <p class="rs-head__label">TÀI NGUYÊN</p>
      <h1 class="rs-head__title">Đồ nghề mình dùng, chia sẻ lại cho bạn.</h1>
      <p class="rs-head__lead">Preset, font, brush, phần mềm… những thứ mình sưu tầm trong nhiều năm làm nghề, gom lại một chỗ để mọi người cùng dùng.</p>
      <p class="rs-head__note"><span class="rs-dot" aria-hidden="true"></span>Mình sưu tầm và chia sẻ lại. Bản quyền thuộc về tác giả gốc.</p>
    </header>

<?php if ($items): ?>
    <!-- 2. Lọc theo Loại (src/resources.js) -->
    <div class="rs-types" role="toolbar" aria-label="Các loại tài nguyên"><?php xh_res_type_chips(); ?></div>

    <!-- 3. Lưới món: 3 cột (bảng 2, điện thoại 1), mới đăng trước -->
    <div class="rs-grid">
<?php foreach ($items as $i => $p): ?>
      <?php echo xh_res_card($p, $i) . "\n"; ?>
<?php endforeach; ?>
    </div>
<?php else: ?>
    <!-- 2'. Chưa có món nào: khung ngắm AF đang lấy nét + lời hẹn -->
    <div class="rs-wait">
      <div class="rs-wait__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="rs-wait__rec"><span class="rs-wait__dot" aria-hidden="true"></span>ĐANG CHUẨN BỊ</p>
      <h2 class="rs-wait__title">Kho đồ nghề đang được sắp xếp.</h2>
      <p class="rs-wait__text">Mình đang chọn lọc từng preset, font, brush… dùng thử kỹ rồi mới chia sẻ. Ghé lại sau ít hôm nhé.</p>
      <div class="rs-wait__btns">
        <a class="btn btn--solid" href="https://zalo.me/<?php echo esc_attr(xh_setting('zalo')); ?>" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo để nhận tin sớm</a>
        <a class="btn rs-wait__pf" data-l href="/portfolio/"><span data-icon="camera"></span>Xem Portfolio</a>
      </div>
    </div>
<?php endif; ?>
  </main>

<?php xh_part_footer(); ?>
  <script id="rs-data" type="application/json"><?php echo wp_json_encode(array_map(fn($s) => ['src' => $s], $tintSrc), JSON_UNESCAPED_SLASHES | JSON_HEX_TAG); ?></script>
  <?php xh_vite_js('src/resources.js'); wp_footer(); ?>
</body>
</html>
