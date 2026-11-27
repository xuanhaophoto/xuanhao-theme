<?php /* Trang Nhiếp ảnh: /nhiep-anh/ (+ /en/, /ja/). Khung dùng lại trang Bảng giá (bg-*); khối riêng sv-* ở src/styles/service.css. Gói giá lấy từ "Bảng giá" (nhóm chụp ảnh). Thiết kế: docs/superpowers/specs/2026-11-28-trang-dich-vu-design.md */
$desc = 'Chụp ảnh chân dung, áo dài Tết, gia đình, tiệc và cưới ở TP.HCM. Không biết tạo dáng, hay ngại, vẫn chụp đẹp: Xuân Hào hướng dẫn từng chút, tư vấn miễn phí, giá ghi rõ.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Nhiếp ảnh · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/nhiep-anh/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Nhiếp ảnh · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/nhiep-anh/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/nhiep-anh/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/nhiep-anh/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/nhiep-anh/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/nhiep-anh/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/nhiep-anh.js'); wp_head(); ?>
</head>
<body class="bg-page">
<?php xh_part_header('nhiep-anh/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <!-- khung ngắm 4 góc bay theo thẻ gói đang rê chuột (core/viewfinder.js, giống trang chủ) -->
  <div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <!-- nền sáng dùng chung với About (lightbg.css) -->
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="bg sv">
    <!-- 1. Đầu trang: khung ngắm khoá nét quanh lời hứa -->
    <header class="bg-hero sv-hero">
      <div class="bg-hero__frame" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <span class="bg-hud bg-hud--tl"><b class="bg-rec"></b>REC · PHOTO</span>
        <span class="bg-hud bg-hud--tr">ISO 100 · 1/125 · f/2.8</span>
        <span class="bg-hud bg-hud--bl">XH STUDIO</span>
        <span class="bg-hud bg-hud--br bg-tc">00:00:00:00</span>
        <span class="bg-hero__af"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="bg-hero__in">
        <p class="label bg-hero__label">NHIẾP ẢNH</p>
        <h1 class="bg-hero__title">Không biết tạo dáng?<br />Không sao.</h1>
        <p class="sub bg-hero__lead">Cứ đứng đó, mình lo phần còn lại.<br />Chân dung · Áo dài Tết · Gia đình · Tiệc &amp; cưới.</p>
        <div class="sv-hero__btns">
          <a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhận tư vấn miễn phí</a>
          <a class="btn" href="#gia"><span data-icon="camera"></span>Xem bảng giá</a>
        </div>
        <a class="bg-hero__cue" href="#lo" aria-label="Cuộn xuống"><span data-icon="arrow-down"></span></a>
      </div>
    </header>

    <!-- 2. Nỗi lo của khách -->
    <section class="sv-worries bg-block" id="lo">
      <div class="sec-head"><p class="label">BẠN ĐANG LO ĐIỀU NÀY?</p><h2 class="h2">Ai cũng từng lo như vậy.<br />Mình lo hết.</h2></div>
      <div class="sv-worries__grid">
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="p-outdoor"></span><h3>Chụp ở đâu?</h3><p>Mình gợi ý địa điểm hợp với concept và trang phục của bạn, trong nội thành TP.HCM. Gói trong nhà thì chụp tại nhà bạn, quán cà phê hoặc studio thuê giờ.</p></article>
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="p-portrait"></span><h3>Mình không biết tạo dáng.</h3><p>Trước buổi chụp mình gửi ảnh mẫu dáng. Trong buổi chụp mình hướng dẫn từng chút, từ tay để đâu đến nhìn về đâu.</p></article>
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="spark"></span><h3>Mình ngại, bị đơ.</h3><p>Mình có cách xoá khoảng cách ngay từ đầu, bạn không cần lo gì cả. Mình nói chuyện trước, bấm máy sau. Rủ bạn thân hay người nhà đi cùng cho đỡ ngại cũng thoải mái.</p></article>
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="p-family"></span><h3>Mình không biết diễn.</h3><p>Không cần diễn. Mình chụp lúc bạn cười thật, lúc đi, lúc chỉnh tóc, lúc nhìn ra xa.</p></article>
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="p-catalog"></span><h3>Chụp style nào cho đẹp?</h3><p>Mình tư vấn trước phông, địa điểm và trang phục, hoàn toàn miễn phí. Bạn chỉ cần gửi vài tấm bạn thích.</p></article>
        <article class="sv-worry"><span class="sv-worry__ico" data-icon="p-blossom"></span><h3>Có make up không?</h3><p>Có. Gói "trọn gói" đã gồm make up và làm tóc do cộng tác viên quen của mình làm. Chụp riêng thì bạn tự chuẩn bị, hoặc thêm 500.000₫ mỗi người.</p></article>
      </div>
    </section>

    <!-- 3. Ảnh mẫu -->
    <section class="sv-ref bg-block" id="anh-mau">
      <div class="sv-ref__in">
        <div class="sec-head"><p class="label">ẢNH MẪU</p><h2 class="h2">Thích kiểu nào, cứ gửi ảnh mẫu.</h2>
          <p class="sv-ref__p">Nhiều bạn nhắn mình: "Mình muốn chụp kiểu này", rồi gửi ảnh cho mình xem. Rất tốt, vì đó là cách nhanh nhất để mình hiểu bạn thích gì.</p>
          <a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Gửi ảnh mẫu qua Zalo</a>
        </div>
        <ol class="sv-ref__steps">
          <li><span class="sv-ref__no">01</span><b>Gửi vài tấm bạn thích</b><span>Qua Zalo. Không cần giống y hệt, chỉ cần cùng cảm giác.</span></li>
          <li><span class="sv-ref__no">02</span><b>Mình xem và nói thật</b><span>Cái nào làm được ngay, cái nào cần đổi ánh sáng, địa điểm hay trang phục, mình nói rõ trước buổi chụp.</span></li>
          <li><span class="sv-ref__no">03</span><b>Chốt concept</b><span>Mình gợi ý địa điểm, dáng và trang phục hợp với bạn. Bạn gật đầu rồi mới chụp.</span></li>
        </ol>
      </div>
    </section>

    <!-- 4. Thể loại (nói sơ, chi tiết ở trang chủ + Portfolio) -->
    <section class="sv-genres bg-block" id="the-loai">
      <div class="sec-head"><p class="label">THỂ LOẠI MÌNH CHỤP</p><h2 class="h2">Chụp nhiều kiểu, một cách nhìn.</h2></div>
      <div class="sv-genres__grid">
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#portrait" tabindex="-1" aria-hidden="true"><img src="/img/photo/portrait-800.webp" alt="Ảnh chân dung cô gái trong nắng chiều" loading="lazy" width="800" height="533" /></a><div class="sv-genre__body"><h3>Chân dung</h3><p>Ánh sáng tìm đúng gương mặt.</p><a class="btn btn--sm" data-l href="/portfolio/#portrait"><span data-icon="camera"></span>Xem album</a></div></article>
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#kids" tabindex="-1" aria-hidden="true"><img src="/img/photo/kids-800.webp" alt="Bé gái đội vòng hoa, váy trắng" loading="lazy" width="800" height="1200" /></a><div class="sv-genre__body"><h3>Trẻ em</h3><p>Hồn nhiên không cần tạo dáng.</p><a class="btn btn--sm" data-l href="/portfolio/#kids"><span data-icon="camera"></span>Xem album</a></div></article>
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#wedding" tabindex="-1" aria-hidden="true"><img src="/img/photo/wedding-800.webp" alt="Cô dâu chú rể nằm trên sân cỏ cùng đội bóng chày" loading="lazy" width="800" height="533" /></a><div class="sv-genre__body"><h3>Cưới</h3><p>Ngày đẹp nhất, giữ lại trọn vẹn.</p><a class="btn btn--sm" data-l href="/portfolio/#wedding"><span data-icon="camera"></span>Xem album</a></div></article>
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#product" tabindex="-1" aria-hidden="true"><img src="/img/photo/product-800.webp" alt="Chai vang trên giá sắt, bàn tiệc phản chiếu" loading="lazy" width="800" height="470" /></a><div class="sv-genre__body"><h3>Sản phẩm</h3><p>Để sản phẩm tự kể giá trị.</p><a class="btn btn--sm" data-l href="/portfolio/#product"><span data-icon="camera"></span>Xem album</a></div></article>
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#food" tabindex="-1" aria-hidden="true"><img src="/img/photo/food2-800.webp" alt="Tô mì tôm tempura nhìn từ trên xuống" loading="lazy" width="800" height="533" /></a><div class="sv-genre__body"><h3>Ẩm thực</h3><p>Ngon từ ánh nhìn đầu tiên.</p><a class="btn btn--sm" data-l href="/portfolio/#food"><span data-icon="camera"></span>Xem album</a></div></article>
        <article class="sv-genre" data-vf-hover><a class="sv-genre__img" data-l href="/portfolio/#event" tabindex="-1" aria-hidden="true"><img src="/img/photo/event-800.webp" alt="Nhóm vũ công tại sự kiện My Hồng Fitness" loading="lazy" width="800" height="534" /></a><div class="sv-genre__body"><h3>Sự kiện</h3><p>Khoảnh khắc chung, năng lượng thật.</p><a class="btn btn--sm" data-l href="/portfolio/#event"><span data-icon="camera"></span>Xem album</a></div></article>
      </div>
      <div class="sv-more"><a class="btn" data-l href="/portfolio/"><span data-icon="camera"></span>Xem toàn bộ album</a></div>
    </section>

    <!-- 5. Quy trình -->
    <section class="bg-steps bg-block">
      <div class="sec-head"><p class="label">QUY TRÌNH</p><h2 class="h2">Từ tin nhắn đầu tiên đến tấm ảnh bạn thích.</h2></div>
      <ol class="bg-steps__list">
        <li><span class="bg-steps__no">01</span><b>Nhắn mình qua Zalo</b><span>Nói bạn muốn chụp gì, dịp nào. Chưa rõ cũng không sao.</span></li>
        <li><span class="bg-steps__no">02</span><b>Tư vấn miễn phí</b><span>Chọn phông hoặc địa điểm, trang phục, ảnh mẫu dáng.</span></li>
        <li><span class="bg-steps__no">03</span><b>Buổi chụp</b><span>Mình dẫn bạn từng dáng, bạn chỉ việc thoải mái.</span></li>
        <li><span class="bg-steps__no">04</span><b>Chọn ảnh, nhận ảnh</b><span>Chỉnh màu sau 5 ngày, ảnh sửa kỹ sau 7 ngày, gửi qua Zalo hoặc link.</span></li>
      </ol>
    </section>

    <!-- 6. Chọn dịp -> sang trang Bảng giá đúng mục (không lặp nội dung Bảng giá; "Giá từ" tự lấy từ gói rẻ nhất của nhóm) -->
    <section class="sv-price bg-block" id="gia">
      <div class="sec-head"><p class="label">GIÁ</p><h2 class="h2">Chụp dịp nào?<br />Bấm vào để xem giá.</h2></div>
      <div class="sv-picks">
<?php
$pickDesc = ['tet' => 'Áo dài, gia đình, quà Tết cho shop. Giao nhanh trước Tết.', 'canhan' => 'Chân dung và beauty, chụp trong nhà hoặc ngoại cảnh.', 'tiec' => 'Sinh nhật, thôi nôi, lễ gia tiên, ngày cưới.', 'dn' => 'Món ăn, sản phẩm, profile nhân viên.'];
foreach (xh_plan_groups() as $g => $list) {
  [$gid, $gico, , $gsvc] = XH_PRICING_GROUP_META[$g];
  if ($gsvc !== 'photo') continue;
  $prices = array_filter(array_map(fn($p) => trim(xh_meta_lang($p->ID, 'unit')) === '' ? (int) get_post_meta($p->ID, 'price', true) : 0, $list)); // bỏ gói tính theo đơn vị (vd. 300.000/món) để "Giá từ" không gây hiểu lầm
  printf('        <a class="sv-pick" data-l href="/bang-gia/#%s" data-vf-hover><span class="sv-pick__ico" data-icon="%s"></span><h3>%s</h3><p class="sv-pick__d">%s</p>%s<span class="sv-pick__go">Xem bảng giá<span data-icon="arrow"></span></span></a>' . "
",
    esc_attr($gid), esc_attr($gico), xh_text(XH_PLAN_GROUPS[$g]), xh_text($pickDesc[$g] ?? ''),
    $prices ? '<p class="sv-pick__price"><span>Giá từ</span> <b>' . number_format(min($prices), 0, ',', '.') . '</b><sup>₫</sup></p>' : '<p class="sv-pick__price"><b>Báo giá riêng</b></p>');
}
?>
      </div>
    </section>

    <!-- 8. Chốt -->
    <section class="bg-cta bg-block">
      <div class="bg-cta__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="label">CÙNG CHỤP NHÉ</p>
      <h2 class="bg-cta__title">Chưa chắc chụp gì?<br />Cứ nhắn mình.</h2>
      <p class="sub">Tư vấn trước buổi chụp hoàn toàn miễn phí.</p>
      <div class="bg-cta__btns">
        <a class="btn btn--solid" data-l href="/?dv=photo#lien-he"><span data-icon="calendar"></span>Đặt lịch tư vấn</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
      </div>
    </section>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/nhiep-anh.js'); wp_footer(); ?>
</body>
</html>
