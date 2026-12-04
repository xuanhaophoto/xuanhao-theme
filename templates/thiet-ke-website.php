<?php /* Trang Thiết kế website: /thiet-ke-website/ (+ /en/, /ja/). Khung dùng lại trang Bảng giá (bg-*); khối riêng sv- và qd- ở src/styles/service.css. Giá, số ngày, ý chính 3 bậc lấy từ nhóm Website trong "Bảng giá". Thiết kế: docs/superpowers/specs/2026-11-29-trang-thiet-ke-website-design.md */
$desc = 'Thiết kế website ở TP.HCM: landing page từ 5 triệu, website kèm ảnh thật từ 15 triệu, website cao cấp từ 25 triệu. Nói Xuân Hào nghe bạn cần gì trước, báo giá sau.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Thiết kế website, landing page ở TP.HCM · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/thiet-ke-website/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Thiết kế website, landing page ở TP.HCM · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/thiet-ke-website/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/thiet-ke-website/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/thiet-ke-website/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/thiet-ke-website/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/thiet-ke-website/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/thiet-ke-website.js'); wp_head(); ?>
</head>
<body class="bg-page">
<?php xh_part_header('thiet-ke-website/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <!-- khung ngắm 4 góc bay theo thẻ đang rê chuột (core/viewfinder.js, giống trang chủ) -->
  <div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <!-- nền sáng dùng chung với About (lightbg.css) -->
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="bg sv ws">
    <!-- 1. Đầu trang: khung ngắm khoá nét quanh câu khách hay hỏi -->
    <header class="bg-hero sv-hero">
      <div class="bg-hero__frame" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <span class="bg-hud bg-hud--tl"><b class="bg-rec"></b>REC · WEB</span>
        <span class="bg-hud bg-hud--tr">RESPONSIVE · 390 → 1920</span>
        <span class="bg-hud bg-hud--bl">XH STUDIO</span>
        <span class="bg-hud bg-hud--br bg-tc">00:00:00:00</span>
        <span class="bg-hero__af"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="bg-hero__in">
        <p class="label bg-hero__label">THIẾT KẾ WEBSITE</p>
        <h1 class="bg-hero__title">Làm web bao nhiêu tiền?<br />Tuỳ bạn cần gì.</h1>
        <p class="sub bg-hero__lead">Nói mình nghe trước,<br />báo giá sau.</p>
        <div class="sv-hero__btns">
          <a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
          <a class="btn" data-l href="#can-gi"><span data-icon="browser"></span>Bạn cần web để làm gì?</a>
        </div>
        <a class="bg-hero__cue" href="#can-gi" aria-label="Cuộn xuống"><span data-icon="arrow-down"></span></a>
      </div>
    </header>

    <!-- 2. Bạn cần web để làm gì? 3 bậc thang cao dần, MỞ SẴN. Hình phác tự vẽ khi cuộn tới (src/thiet-ke-website.js). Giá, số ngày, ý chính lấy từ nhóm Website trong Bảng giá -->
    <section class="ws-tiers bg-block" id="can-gi">
      <div class="sec-head"><p class="label">NHU CẦU CỦA BẠN</p><h2 class="h2">Bạn cần web để làm gì?</h2></div>
<?php
$byTitle = [];
foreach (xh_plans() as $p) if (get_post_meta($p->ID, 'group', true) === 'web') $byTitle[trim($p->post_title)] = $p;
$wires = [
  // 1 trang dài
  '<svg class="ws-wire" viewBox="0 0 200 220" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ws-draw" d="M14 10h172a6 6 0 0 1 6 6v198a0 0 0 0 1 0 0H8V16a6 6 0 0 1 6-6z"/><path class="ws-draw" d="M8 30h184"/><circle class="ws-draw" cx="20" cy="20" r="2"/><circle class="ws-draw" cx="29" cy="20" r="2"/><path class="ws-draw ws-acc" d="M22 42h156v42H22z"/><path class="ws-draw" d="M22 96h96M22 106h70"/><path class="ws-draw" d="M22 122h44v30H22zM78 122h44v30H78zM134 122h44v30h-44z"/><path class="ws-draw" d="M22 166h156v22H22z"/><path class="ws-draw" d="M22 200h60"/></svg>',
  // 5–7 trang
  '<svg class="ws-wire" viewBox="0 0 200 300" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ws-draw" d="M10 150h110v130H10z"/><path class="ws-draw" d="M10 168h110M22 184h60M22 196h84M22 220h40v30H22zM70 220h40v30H70z"/><path class="ws-draw" d="M45 100h110v130H45z" transform="translate(0 -10)"/><path class="ws-draw" d="M45 108h110M57 124h60M57 136h84"/><path class="ws-draw ws-acc" d="M80 20h110v130H80z"/><path class="ws-draw" d="M80 38h110M92 54h50M92 66h84M92 86h38v36H92zM140 86h38v36h-38z"/><circle class="ws-draw" cx="150" cy="270" r="14"/><path class="ws-draw" d="M142 270l6 6 11-12"/></svg>',
  // nhiều trang + chuyển động + nhiều ngôn ngữ
  '<svg class="ws-wire" viewBox="0 0 200 380" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ws-draw" d="M10 250h90v110H10z"/><path class="ws-draw" d="M10 266h90M20 282h50M20 294h66M20 316h32v28H20z"/><path class="ws-draw" d="M40 190h90v110H40z" transform="translate(0 -20)"/><path class="ws-draw" d="M40 186h90M50 202h46M50 214h64"/><path class="ws-draw" d="M70 110h90v110H70z"/><path class="ws-draw" d="M70 126h90M80 142h46M80 154h64"/><path class="ws-draw ws-acc" d="M100 20h90v110h-90z"/><path class="ws-draw" d="M100 36h90M110 52h40M110 64h64M110 86h30v30h-30z"/><path class="ws-draw ws-acc" d="M170 150c18 20 18 60 0 84"/><circle class="ws-draw ws-acc" cx="170" cy="150" r="4"/><circle class="ws-draw" cx="160" cy="330" r="22"/><path class="ws-draw" d="M138 330h44M160 308c-12 14-12 30 0 44M160 308c12 14 12 30 0 44"/><path class="ws-draw" d="M120 372h22M150 372h14M172 372h18"/></svg>',
];
$tiers = [
  ['Landing page', 'Giới thiệu nhanh một việc,<br />một dịch vụ.'],
  ['Website + ảnh thật', 'Có website đầy đủ,<br />ảnh thật, để người ta tin.'],
  ['Website cao cấp', 'Thương hiệu riêng,<br />hiệu ứng, nhiều ngôn ngữ.'],
];
?>
      <div class="ws-tiers__grid">
<?php foreach ($tiers as $i => [$title, $ask]):
  $p = $byTitle[$title] ?? null;
  $price = $p ? (int) get_post_meta($p->ID, 'price', true) : 0;
  $feats = $p ? array_slice(array_filter(array_map('trim', explode("\n", xh_meta_lang($p->ID, 'feats')))), 0, 3) : [];
  $time = $p ? trim(xh_meta_lang($p->ID, 'time')) : '';
  $name = $title; if ($p && xh_lang() !== 'vi') { $tl = (string) get_post_meta($p->ID, 'title_' . xh_lang(), true); if ($tl !== '') $name = $tl; } ?>
        <article class="ws-tier ws-tier--<?php echo $i + 1; ?>" data-vf-hover>
          <?php echo $wires[$i]; ?>
          <p class="ws-tier__ask"><?php echo $ask; ?></p>
          <h3 class="ws-tier__name"><?php echo esc_html($name); ?></h3>
          <?php echo $price ? '<p class="sv-pick__price"><span>Giá từ</span> <b>' . number_format($price, 0, ',', '.') . '</b><sup>₫</sup></p>' : '<p class="sv-pick__price"><b>Báo giá riêng</b></p>'; ?>
          <?php if ($time): ?><p class="ws-tier__time"><?php echo esc_html($time); ?></p><?php endif; ?>
          <ul class="ws-tier__list">
<?php foreach ($feats as $f): ?>
            <li><?php echo esc_html($f); ?></li>
<?php endforeach; ?>
          </ul>
          <a class="btn btn--solid btn--sm" data-l href="/bang-gia/#website"><span data-icon="browser"></span>Xem bảng giá</a>
        </article>
<?php endforeach; ?>
      </div>
    </section>

    <!-- 3. Quy trình 6 bước (dùng lại khối quy trình của Bảng giá) -->
    <section class="bg-steps ws-steps bg-block">
      <div class="sec-head"><p class="label">MÌNH LÀM VIỆC THẾ NÀO</p><h2 class="h2">Bạn thấy trước, rồi mới duyệt.</h2></div>
      <ol class="bg-steps__list">
        <li><span class="bg-steps__no">01</span><b>Nghe bạn kể</b><span>Bạn làm gì, khách của bạn là ai, cần web để làm gì.</span></li>
        <li><span class="bg-steps__no">02</span><b>Bản thiết kế xem trước</b><span>Bạn thấy hình dáng web trước khi mình bắt tay làm.</span></li>
        <li><span class="bg-steps__no">03</span><b>Bạn duyệt</b><span>Ưng thì chốt, chưa ưng thì chỉnh ngay trên bản thiết kế.</span></li>
        <li><span class="bg-steps__no">04</span><b>Mình làm</b><span>Dựng thành trang thật, chạy mượt trên điện thoại.</span></li>
        <li><span class="bg-steps__no">05</span><b>Chạy thử, góp ý</b><span>Bạn xem bản chạy thử, chỗ nào cần sửa thì nói.</span></li>
        <li><span class="bg-steps__no">06</span><b>Sửa, bàn giao</b><span>Mình sửa xong, bàn giao toàn quyền quản trị cho bạn.</span></li>
      </ol>
    </section>

    <!-- 4. Bằng chứng: thanh trượt Thiết kế ↔ Trang thật (dùng lại khối .fx + sections/frontend.js của trang chủ) -->
    <section class="ws-proof bg-block" id="bang-chung">
      <div class="sec-head ws-proof__head"><p class="label">BẰNG CHỨNG</p><h2 class="h2">Chính trang này<br />là một sản phẩm.</h2>
        <p class="ws-proof__p">9 năm viết code, lệch 1px là mình thấy ngay.<br />Mình soát từng chi tiết trước khi giao.</p></div>
      <div class="fx">
        <div class="browser__bar"><i></i><i></i><i></i><span class="browser__url">xuanhaophoto.com/portfolio</span></div>
        <div class="fx__view" style="--p:50">
          <img class="fx__live" src="/img/web/fe-live-1440.webp" alt="Trang Portfolio của Xuân Hào: chân dung cô gái trong nắng, tiêu đề Những khung hình mình giữ lại" loading="lazy" width="1440" height="900" />
          <div class="fx__design" aria-hidden="true">
            <img src="/img/web/fe-live-1440.webp" alt="" loading="lazy" width="1440" height="900" />
            <span class="fx__grid"></span>
            <i class="fx__dim" style="left:0;top:0;width:99%;height:9.8%"><b>header · 72px</b></i>
            <i class="fx__dim fx__dim--sm fx__dim--b" style="left:86%;top:2.4%;width:8%;height:4.9%"><b>h 40</b></i>
            <i class="fx__dim fx__dim--x" style="left:5%;top:35.4%;width:6.3%;height:1.9%"><b>ls .24em</b></i>
            <i class="fx__dim fx__dim--sm fx__dim--r" style="left:5%;top:38.9%;width:44.4%;height:19%"><b>h1 · 78px / 1.04</b></i>
            <i class="fx__dim fx__dim--sm fx__dim--r" style="left:5%;top:62.6%;width:35.4%;height:9.9%"><b>30em · 1.75</b></i>
            <i class="fx__dim fx__dim--x" style="left:56.5%;top:17%;width:10.5%;height:38%"><b>AF · eye</b></i>
            <i class="fx__rule" style="left:0;top:48.4%;width:5%"><b>72px</b></i>
          </div>
          <span class="fx__tag fx__tag--l" aria-hidden="true">THIẾT KẾ · PSD</span>
          <span class="fx__tag fx__tag--r" aria-hidden="true">TRANG THẬT · HTML</span>
          <div class="fx__handle" role="slider" tabindex="0" aria-label="Kéo để so sánh bản thiết kế với trang thật" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><span class="fx__knob"><i></i><i></i><i></i><i></i></span></div>
        </div>
      </div>
      <div class="ws-proof__hint"><p class="fe__hint"><span class="fe__hint-ico" aria-hidden="true"></span>Kéo thanh để so bản thiết kế với trang thật.</p></div>
    </section>

    <!-- 5. Không gồm và chăm sóc: mở sẵn, không bấm -->
    <section class="ws-ex bg-block" id="khong-gom">
      <div class="sec-head"><p class="label">NÓI RÕ TRƯỚC</p><h2 class="h2">Không gồm gì,<br />tính thế nào.</h2></div>
      <ul class="ws-ex__list" role="list">
        <li class="ws-ex__row"><p class="ws-ex__k">Tên miền và hosting</p><p class="ws-ex__v">Bạn đứng tên và trả hằng năm, giá tuỳ nhà cung cấp. Mình đăng ký giúp miễn phí.</p></li>
        <li class="ws-ex__row"><p class="ws-ex__k">Bán hàng, giỏ hàng, thanh toán online</p><p class="ws-ex__v">Báo giá riêng, mình nói rõ trước khi làm.</p></li>
        <li class="ws-ex__row"><p class="ws-ex__k">Viết bài SEO, chạy quảng cáo</p><p class="ws-ex__v">Không gồm trong các gói.</p></li>
        <li class="ws-ex__row"><p class="ws-ex__k">Thêm trang ngoài gói</p><p class="ws-ex__v"><b>+1.000.000₫</b> <span>mỗi trang.</span></p></li>
        <li class="ws-ex__row ws-ex__row--care"><p class="ws-ex__k">Chăm sóc hằng tháng, tuỳ chọn</p><p class="ws-ex__v"><b>500.000₫</b> <span>mỗi tháng: sao lưu, cập nhật bảo mật, đổi ảnh, giá, chữ giúp bạn.</span></p></li>
      </ul>
    </section>

    <!-- 6. Chốt -->
    <section class="bg-cta bg-block">
      <div class="bg-cta__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="label">CÙNG LÀM NHÉ</p>
      <h2 class="bg-cta__title">Chưa biết cần gì?<br />Cứ nhắn mình.</h2>
      <p class="sub">Mình hỏi vài câu là rõ.</p>
      <div class="bg-cta__btns">
        <a class="btn btn--solid" data-l href="/dat-lich/?dv=web"><span data-icon="calendar"></span>Đặt lịch tư vấn</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
      </div>
    </section>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/thiet-ke-website.js'); wp_footer(); ?>
</body>
</html>
