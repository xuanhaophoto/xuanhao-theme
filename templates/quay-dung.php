<?php /* Trang Quay dựng: /quay-dung/ (+ /en/, /ja/). Khung dùng lại trang Bảng giá (bg-*); khối riêng sv- và qd- ở src/styles/service.css. Giá tham chiếu lấy từ gói có reel trong "Bảng giá". Thiết kế: docs/superpowers/specs/2026-11-29-trang-quay-dung-design.md */
$desc = 'Quay dựng video ngắn ở TP.HCM: reel dọc bán hàng và Tết, video giới thiệu 30–60 giây, reel cảm xúc ngày cưới. Quay và dựng gọn, đúng nhịp, giữ màu thật. Nhắn Xuân Hào để được báo giá.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Quay dựng · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/quay-dung/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Quay dựng · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/quay-dung/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/quay-dung/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/quay-dung/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/quay-dung/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/quay-dung/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/quay-dung.js'); wp_head(); ?>
</head>
<body class="bg-page">
<?php xh_part_header('quay-dung/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <!-- khung ngắm 4 góc bay theo thẻ giá đang rê chuột (core/viewfinder.js, giống trang chủ) -->
  <div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <!-- nền sáng dùng chung với About (lightbg.css) -->
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="bg sv qd">
    <!-- 1. Đầu trang: showreel nền tối + khung ngắm + HUD; menu đổi chữ sáng nhờ data-dark -->
    <header class="bg-hero sv-hero qd-hero" data-dark>
      <video class="qd-hero__vid" src="/video/quay-dung-hero.mp4" poster="/img/quay-dung-hero.webp" autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video>
      <div class="qd-hero__shade" aria-hidden="true"></div>
      <div class="bg-hero__frame" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <span class="bg-hud bg-hud--tl"><b class="bg-rec"></b>REC · FILM</span>
        <span class="bg-hud bg-hud--tr">25 FPS · GIỮ MÀU THẬT</span>
        <span class="bg-hud bg-hud--bl">XH STUDIO</span>
        <span class="bg-hud bg-hud--br bg-tc">00:00:00:00</span>
        <span class="bg-hero__af"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="bg-hero__in">
        <p class="label bg-hero__label">QUAY DỰNG</p>
        <h1 class="bg-hero__title">Một đoạn video ngắn,<br />đủ để người ta dừng lại xem.</h1>
        <p class="sub bg-hero__lead">Reel dọc, video giới thiệu, khoảnh khắc cưới.<br />Quay và dựng gọn, đúng nhịp, giữ màu thật.</p>
        <div class="sv-hero__btns">
          <a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo để báo giá</a>
          <a class="btn" data-l href="#quay-gi"><span data-icon="film"></span>Mình quay gì</a>
        </div>
        <a class="bg-hero__cue" href="#quay-gi" aria-label="Cuộn xuống"><span data-icon="arrow-down"></span></a>
      </div>
    </header>

    <!-- 2. Mình quay gì: timeline dựng phim. Cuộn tới, playhead cam trượt qua, clip nào được lướt tới thì sáng (src/quay-dung.js). Chữ MỞ SẴN, không cần rê/bấm -->
    <section class="qd-tl bg-block" id="quay-gi">
      <div class="sec-head"><p class="label">MÌNH QUAY GÌ</p><h2 class="h2">Ba loại video,<br />đúng thứ bạn cần.</h2></div>
<?php
$clips = [
  ['15–30 giây', 'Reel dọc bán hàng', 'Quà Tết, món ăn, sản phẩm.', 'Dọc 9:16, sẵn sàng đăng TikTok và Reels. Có trong gói Quà Tết và gói Món ăn / Sản phẩm.'],
  ['30–60 giây', 'Video giới thiệu', 'Cho thương hiệu, cho dịch vụ.', 'Một đoạn ngắn nói rõ bạn là ai và làm gì. Nằm trong gói website Cao cấp, hoặc làm riêng theo yêu cầu.'],
  ['60 giây', 'Reel cảm xúc cưới', 'Giữ lại ngày đẹp nhất.', 'Quay ngay lúc chụp ngoại cảnh, dựng thành một đoạn ngắn để cả nhà xem đi xem lại. Thêm vào gói cưới.'],
];
?>
      <div class="qd-tl__box">
        <div class="qd-tl__ruler" aria-hidden="true"><span>00:00</span><span>00:30</span><span>01:00</span><span>01:30</span><span>02:00</span></div>
        <div class="qd-tl__stage">
          <span class="qd-ph" aria-hidden="true"><i></i></span>
          <ol class="qd-tl__track" role="list">
<?php foreach ($clips as $i => [$len, $name, $line, $d]): ?>
            <li class="qd-clip qd-clip--<?php echo $i + 1; ?>">
              <p class="qd-clip__tag"><b>V1</b><span><?php echo $len; ?></span></p>
              <h3 class="qd-clip__name"><?php echo $name; ?></h3>
              <p class="qd-clip__line"><?php echo $line; ?></p>
              <p class="qd-clip__d"><?php echo $d; ?></p>
            </li>
<?php endforeach; ?>
          </ol>
        </div>
      </div>
    </section>

    <!-- 3. Quy trình 3 bước (dùng lại khối quy trình của Bảng giá) -->
    <section class="bg-steps qd-steps bg-block">
      <div class="sec-head"><p class="label">QUY TRÌNH</p><h2 class="h2">Từ ý tưởng đến file bạn đăng được.</h2></div>
      <ol class="bg-steps__list">
        <li><span class="bg-steps__no">01</span><b>Nhắn mình qua Zalo</b><span>Kể bạn cần video để làm gì, đăng ở đâu. Chưa rõ cũng không sao.</span></li>
        <li><span class="bg-steps__no">02</span><b>Quay và dựng bản nháp</b><span>Mình quay, dựng gọn đúng nhịp, giữ màu thật rồi gửi bạn xem.</span></li>
        <li><span class="bg-steps__no">03</span><b>Bạn duyệt, mình sửa, nhận file</b><span>Chỗ nào chưa ưng thì nói, mình chỉnh rồi gửi file sẵn để đăng.</span></li>
      </ol>
    </section>

    <!-- 4. Giá tham chiếu: lấy từ gói có reel trong Bảng giá (không tạo nhóm giá mới, không lặp Bảng giá) -->
    <section class="qd-price sv-price bg-block" id="gia">
      <div class="sec-head"><p class="label">GIÁ THAM CHIẾU</p><h2 class="h2">Reel nằm sẵn trong các gói.<br />Muốn video riêng, nhắn mình.</h2></div>
      <div class="sv-picks qd-picks">
<?php
$byTitle = [];
foreach (xh_plans() as $p) $byTitle[trim($p->post_title)] = $p;
$cards = [
  ['Quà Tết + Reel bán hàng', 'goi-tet', 'p-gift', 'Quà Tết + Reel', 'Chụp quà Tết kèm 1 reel dọc 15–30 giây.'],
  ['Món ăn / Sản phẩm + Reel', 'doanh-nghiep', 'p-dish', 'Món ăn / Sản phẩm + Reel', 'Chụp món hoặc sản phẩm kèm 1 reel dọc.'],
];
foreach ($cards as [$title, $anchor, $ico, $name, $d]) {
  $p = $byTitle[$title] ?? null;
  $price = $p ? (int) get_post_meta($p->ID, 'price', true) : 0;
  printf('        <a class="sv-pick" data-l href="/bang-gia/#%s" data-vf-hover><span class="sv-pick__ico" data-icon="%s"></span><h3>%s</h3><p class="sv-pick__d">%s</p>%s<span class="sv-pick__go">Xem bảng giá<span data-icon="arrow"></span></span></a>' . "\n",
    esc_attr($anchor), esc_attr($ico), $name, $d,
    $price ? '<p class="sv-pick__price"><span>Giá từ</span> <b>' . number_format($price, 0, ',', '.') . '</b><sup>₫</sup></p>' : '<p class="sv-pick__price"><b>Báo giá riêng</b></p>');
}
?>
        <a class="sv-pick" data-l href="/bang-gia/#tiec-cuoi" data-vf-hover><span class="sv-pick__ico" data-icon="p-glass"></span><h3>Reel cảm xúc cưới</h3><p class="sv-pick__d">Thêm vào gói cưới, quay lúc chụp ngoại cảnh.</p><p class="sv-pick__price"><span>Thêm</span> <b>2.000.000</b><sup>₫</sup></p><span class="sv-pick__go">Xem bảng giá<span data-icon="arrow"></span></span></a>
        <a class="sv-pick" href="https://zalo.me/0772529177" target="_blank" rel="noopener" data-vf-hover><span class="sv-pick__ico" data-icon="zalo"></span><h3>Video riêng</h3><p class="sv-pick__d">Video giới thiệu hoặc reel theo ý bạn.</p><p class="sv-pick__price"><b>Báo giá riêng</b></p><span class="sv-pick__go">Nhắn Zalo<span data-icon="arrow"></span></span></a>
      </div>
    </section>

    <!-- 5. Chốt -->
    <section class="bg-cta bg-block">
      <div class="bg-cta__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="label">CÙNG QUAY NHÉ</p>
      <h2 class="bg-cta__title">Có ý tưởng video?<br />Cứ nhắn mình.</h2>
      <p class="sub">Tư vấn trước khi quay hoàn toàn miễn phí.</p>
      <div class="bg-cta__btns">
        <a class="btn btn--solid" data-l href="/dat-lich/?dv=video"><span data-icon="calendar"></span>Đặt lịch tư vấn</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
      </div>
    </section>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/quay-dung.js'); wp_footer(); ?>
</body>
</html>
