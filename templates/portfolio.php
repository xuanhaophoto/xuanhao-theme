<?php /* Chuyển từ xuanhao-landing/portfolio/index.html. Chữ tiếng Việt; EN/JA dịch tự động bằng i18n/*.json (inc/i18n.php). */ ?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Bộ sưu tập ảnh chân dung, cưới, sản phẩm · Xuân Hào</title>
  <meta name="description" content="Những khung hình Xuân Hào chọn giữ lại: chân dung, trẻ em, cưới, sản phẩm, ẩm thực." />
  <meta name="theme-color" content="#120d09" /><!-- trang nền tối: màu kem ở đây làm Safari iPhone tô dải kem dưới thanh địa chỉ -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/portfolio/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Bộ sưu tập ảnh chân dung, cưới, sản phẩm · Xuân Hào" />
  <meta property="og:description" content="Những khung hình Xuân Hào chọn giữ lại: chân dung, trẻ em, cưới, sản phẩm, ẩm thực." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/portfolio/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/portfolio/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/portfolio/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/portfolio/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/portfolio/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/portfolio.js'); wp_head(); ?>
</head>
<body class="pf-page">
<?php xh_part_header('portfolio/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg>
  </div>


  <!-- Nền động: mảng màu nhoè lấy từ chính ảnh, trôi chậm + hạt phim (JS điều khiển) -->
  <div class="pf-ambient" aria-hidden="true"><i></i><i></i><i></i><span class="pf-ambient__grain"></span></div>
  <div class="pf-beams" aria-hidden="true"><i class="pf-beam"></i><i class="pf-beam"></i><i class="pf-beam"></i></div>

  <!-- 1. Hero: 1 ảnh tiêu biểu toàn màn hình + chữ chuyển động cảm xúc (từng chữ hiện ra như được lấy nét trong nắng) -->
  <section class="pf-hero" data-dark>
    <div class="pf-hero__media"><img src="/img/photo/portrait-slide.webp" alt="Cô gái tóc ngắn cười trong nắng chiều" width="2560" height="1707" fetchpriority="high" /></div>
    <div class="pf-hero__text">
      <p class="label pf-hero__label">BỘ SƯU TẬP</p>
      <h1 class="pf-hero__title">Những khung hình mình giữ lại.</h1>
      <i class="pf-hero__line" aria-hidden="true"></i>
      <p class="pf-hero__lead">Khoảnh khắc đắt giá nhất của nhiếp ảnh không được tạo ra từ những dáng đứng chỉn chu, mà từ giây phút bạn hoàn toàn là chính mình.</p>
    </div>
    <p class="pf-hero__exif" aria-hidden="true">PORTRAIT · ISO 100 · 1/500 · f/2 · 85mm</p>
    <a class="pf-hero__down" href="#album" aria-label="Xem album"><span data-icon="arrow-down"></span></a>
  </section>

  <main class="pf" id="album" data-dark>
    <!-- 2. Thanh lọc thể loại (dính trên đầu khi cuộn) -->
    <div class="pf-filter" role="toolbar" aria-label="Lọc theo thể loại">
      <div class="pf-filter__chips"><i class="pf-filter__pill" aria-hidden="true"></i><?php xh_pf_chips(); ?></div>
      <p class="pf-filter__count" aria-live="polite"><b><?php echo str_pad((string) count(xh_pf_cards()), 2, '0', STR_PAD_LEFT); ?></b> album</p>
    </div>
    <!-- 3. Lưới album (inc/album.php → xh_pf_album_cards): album nổi bật ô to, còn lại bìa dọc 4:5 -->
    <div class="al-cards"><?php xh_pf_album_cards(); ?></div>
    <div class="pf-cta">
      <p class="sub">Thích phong cách này? Mình cùng kể câu chuyện của bạn.</p>
      <a class="btn btn--solid" data-l href="/#bang-gia"><span data-icon="calendar"></span>Xem bảng giá &amp; đặt lịch</a>
    </div>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><div class="pfbox__strip"></div><a class="btn btn--book pfbox__book" data-l href="/dat-lich/?dv=photo"><span data-icon="calendar"></span>Đặt lịch chụp</a></div>
  </div>

  <?php xh_vite_js('src/portfolio.js'); wp_footer(); ?>
</body>
</html>
