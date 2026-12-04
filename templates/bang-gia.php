<?php /* Trang Bảng giá: /bang-gia/ (+ /en/, /ja/). Gói = "Bảng giá" trong quản trị (dùng chung trang chủ); khối Gói nào cũng có / Quy trình / Hỏi đáp = "Bảng giá → Trang Bảng giá". Code: inc/pricing.php */
$desc = 'Bảng giá chụp ảnh Tết, chân dung cá nhân, tiệc cưới, doanh nghiệp và làm website của Xuân Hào. Ghi rõ bạn nhận gì, không gồm gì, phụ phí và đặt cọc.';
$incl = xh_pricing_items('incl');
$steps = xh_pricing_items('steps');
$faq = xh_pricing_items('faq');
$extra = xh_pricing_items('extra');
$deposit = xh_pricing_items('deposit');
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Bảng giá chụp ảnh, quay phim, làm website · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/bang-gia/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Bảng giá chụp ảnh, quay phim, làm website · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/bang-gia/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/bang-gia/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/bang-gia/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/bang-gia/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/bang-gia/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/bang-gia.js'); wp_head(); ?>
</head>
<body class="bg-page">
<?php xh_part_header('bang-gia/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <!-- khung ngắm 4 góc bay theo thẻ gói đang rê chuột (core/viewfinder.js, giống trang chủ) -->
  <div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <!-- nền sáng dùng chung với About (lightbg.css) -->
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="bg">
    <!-- 1. Đầu trang: khung ngắm khoá nét quanh tiêu đề, thông số máy ảnh 4 góc, dải chữ PHOTO · FILM · WEB chạy nền -->
    <header class="bg-hero">
      <div class="bg-hero__frame" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <span class="bg-hud bg-hud--tl"><b class="bg-rec"></b>REC · PRICE LIST</span>
        <span class="bg-hud bg-hud--tr">ISO 100 · 1/125 · f/2.8</span>
        <span class="bg-hud bg-hud--bl">XH STUDIO</span>
        <span class="bg-hud bg-hud--br bg-tc">00:00:00:00</span>
        <span class="bg-hero__af"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="bg-hero__in">
        <p class="label bg-hero__label">BẢNG GIÁ</p>
        <h1 class="bg-hero__title">Chọn gói, giữ câu chuyện.</h1>
        <p class="sub bg-hero__lead">Giá khởi điểm cho từng dịch vụ.<br />Mỗi câu chuyện một khác, nhắn mình để có báo giá đúng nhất.</p>
<?php xh_pricing_nav(); ?>
        <a class="bg-hero__cue" href="#<?php echo esc_attr(xh_pricing_first_id()); ?>" aria-label="Cuộn xuống"><span data-icon="arrow-down"></span></a>
      </div>
    </header>

    <!-- 2. Các gói theo nhóm (thẻ giống trang chủ) -->
    <div class="bg-groups">
<?php xh_pricing_groups(); ?>
    </div>

<?php if ($extra || $deposit): ?>
    <!-- 2b. Phụ phí + Cọc & đổi lịch (sửa ở "Bảng giá → Trang Bảng giá") -->
    <section class="bg-terms bg-block" id="bg-extra">
      <div class="sec-head"><p class="label">PHỤ PHÍ &amp; CỌC</p><h2 class="h2">Rõ ràng từ đầu, không phát sinh bất ngờ.</h2></div>
      <div class="bg-terms__grid">
<?php if ($extra): ?>
        <div class="bg-terms__box"><h3 class="bg-terms__h">Phụ phí</h3><ul class="bg-extra"><?php foreach ($extra as [$t, $v]): ?><li><span><?php echo xh_text($t); ?></span><i aria-hidden="true"></i><b><?php echo xh_text($v); ?></b></li><?php endforeach; ?></ul></div>
<?php endif; ?>
<?php if ($deposit): ?>
        <div class="bg-terms__box"><h3 class="bg-terms__h">Cọc &amp; đổi lịch</h3><ul class="bg-note__list"><?php echo xh_pricing_li($deposit); ?></ul></div>
<?php endif; ?>
      </div>
    </section>
<?php endif; ?>

<?php if ($incl): ?>
    <!-- 3. Gói nào cũng có -->
    <!-- Lưới bento sáng: ô đầu lớn, biểu tượng nét tự vẽ (4 biểu tượng lặp theo thứ tự) -->
<?php
$ico = [
  '<path pathLength="1" d="M8 10h32v22H22l-8 7v-7H8z"/><path pathLength="1" d="M15 19h18M15 25h11"/>', // trò chuyện
  '<circle pathLength="1" cx="24" cy="24" r="16"/><path pathLength="1" d="M24 8l7 13M40 24l-14 1M33 37l-8-12M15 37l8-12M8 24l14-2M17 10l6 13"/>', // khẩu độ
  '<path pathLength="1" d="M8 16l16-8 16 8v18l-16 8-16-8z"/><path pathLength="1" d="M8 16l16 8 16-8M24 24v18"/>', // gói hàng
  '<path pathLength="1" d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3z"/><path pathLength="1" d="M18 20l4 4 8-8M18 32h12"/>', // hoá đơn rõ ràng
];
?>
    <section class="bg-incl bg-block">
      <div class="sec-head"><p class="label">GÓI NÀO CŨNG CÓ</p><h2 class="h2">Những điều luôn đi kèm.</h2></div>
      <ul class="bg-bento">
<?php foreach ($incl as $i => [$t, $d]): ?>
          <li class="bg-tile"><svg class="bg-tile__ico" viewBox="0 0 48 48" aria-hidden="true"><?php echo $ico[$i % count($ico)]; ?></svg><b><?php echo xh_text($t); ?></b><?php if ($d !== ''): ?><span class="bg-tile__d"><?php echo xh_text($d); ?></span><?php endif; ?></li>
<?php endforeach; ?>
      </ul>
    </section>
<?php endif; ?>

<?php if ($steps): ?>
    <!-- 4. Quy trình -->
    <section class="bg-steps bg-block">
      <div class="sec-head"><p class="label">QUY TRÌNH</p><h2 class="h2">Từ tin nhắn đầu tiên đến sản phẩm.</h2></div>
      <ol class="bg-steps__list">
<?php foreach ($steps as $i => [$t, $d]): ?>
        <li><span class="bg-steps__no"><?php printf('%02d', $i + 1); ?></span><b><?php echo xh_text($t); ?></b><?php if ($d !== ''): ?><span><?php echo xh_text($d); ?></span><?php endif; ?></li>
<?php endforeach; ?>
      </ol>
    </section>
<?php endif; ?>

<?php if ($faq): ?>
    <!-- 5. Hỏi đáp -->
    <section class="bg-faq bg-block">
      <div class="sec-head"><p class="label">HỎI ĐÁP</p><h2 class="h2">Câu hỏi thường gặp.</h2></div>
      <div class="bg-faq__list">
<?php foreach ($faq as [$q, $a]): ?>
        <details class="bg-faq__item"><summary><?php echo xh_text($q); ?><i aria-hidden="true"></i></summary><div class="bg-faq__a"><p><?php echo xh_text($a); ?></p></div></details>
<?php endforeach; ?>
      </div>
    </section>
<?php endif; ?>

    <!-- 6. Đặt lịch -->
    <section class="bg-cta bg-block">
      <div class="bg-cta__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="label">CÙNG LÀM VIỆC</p>
      <h2 class="bg-cta__title">Cùng kể câu chuyện của bạn.</h2>
      <p class="sub">Chưa biết chọn gói nào? Nhắn mình, mình tư vấn giúp bạn.</p>
      <div class="bg-cta__btns">
        <a class="btn btn--solid" data-l href="/dat-lich/"><span data-icon="calendar"></span>Đặt lịch tư vấn</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
      </div>
    </section>
  </main>
<?php xh_pricing_dock(); ?>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/bang-gia.js'); wp_footer(); ?>
</body>
</html>
