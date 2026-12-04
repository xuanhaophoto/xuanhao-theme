<?php /* Chuyển từ xuanhao-landing/index.html. Chữ tiếng Việt; EN/JA dịch tự động bằng i18n/*.json (inc/i18n.php). */ ?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Xuân Hào · Chụp ảnh, Quay phim, Thiết kế website ở TP.HCM</title>
  <meta name="description" content="Xuân Hào kể chuyện bằng khung hình: chụp ảnh chân dung, trẻ em, cưới, sản phẩm, ẩm thực; quay dựng phóng sự cưới, gia tiên; và hơn 9 năm làm front-end." />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Xuân Hào · Người kể chuyện bằng khung hình" />
  <meta property="og:description" content="Nhiếp ảnh · Quay dựng · Website. Giữ trọn khoảnh khắc, kể trọn câu chuyện." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">
  {"@context":"https://schema.org","@graph":[
    {"@type":"WebSite","@id":"https://xuanhaophoto.com/#website","name":"Xuân Hào","alternateName":["XH Studio","Xuan Hao Photo","xuanhaophoto"],"url":"https://xuanhaophoto.com/","inLanguage":["vi","en","ja"],"publisher":{"@id":"https://xuanhaophoto.com/#person"}},
    {"@type":"Person","@id":"https://xuanhaophoto.com/#person","name":"Xuân Hào","alternateName":"Xuan Hao","jobTitle":"Nhiếp ảnh gia, Quay dựng, Front-end developer","url":"https://xuanhaophoto.com/","image":"https://xuanhaophoto.com/img/avatar-800.webp","telephone":"+84772529177","email":"xuanhaophoto@gmail.com","knowsAbout":["Chụp ảnh chân dung","Chụp ảnh trẻ em","Chụp ảnh cưới","Chụp ảnh sản phẩm","Chụp ảnh món ăn","Quay phim cưới","Thiết kế website","Front-end"],"sameAs":["https://www.facebook.com/xuanhaophoto/","https://www.tiktok.com/@xuanhaophoto"]},
    {"@type":"LocalBusiness","@id":"https://xuanhaophoto.com/#business","name":"XH Studio · Xuân Hào","description":"Chụp ảnh chân dung, trẻ em, cưới, sự kiện, sản phẩm, ẩm thực; quay phim cưới, gia tiên; thiết kế website.","url":"https://xuanhaophoto.com/","telephone":"+84772529177","email":"xuanhaophoto@gmail.com","image":"https://xuanhaophoto.com/img/og.jpg","logo":"https://xuanhaophoto.com/img/logo.svg","priceRange":"₫₫","areaServed":{"@type":"Country","name":"Việt Nam"},"founder":{"@id":"https://xuanhaophoto.com/#person"},"sameAs":["https://www.facebook.com/xuanhaophoto/","https://www.tiktok.com/@xuanhaophoto","https://zalo.me/0772529177"]}
  ]}
  </script>
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/main.js'); wp_head(); ?>
</head>
<body>
  <a class="skip" href="#gioi-thieu">Bỏ qua phần mở đầu</a>

  <!-- Nền phông giấy + vòng ống kính -->
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"><g fill="none" stroke="currentColor" stroke-width="1">
      <circle r="480"/><circle r="400" stroke-dasharray="2 10"/><circle r="310"/><circle r="220" stroke-dasharray="40 8"/></g></svg>
  </div>

  <!-- Lớp nền tảng -->

  <div class="hud" aria-hidden="true">
    <div class="hud__tl"><span data-hud="iso">ISO 100</span> · <span data-hud="ss">1/250</span> · <span data-hud="f">f/1.8</span> · <span data-hud="mm">50mm</span></div>
    <div class="hud__tr"><i class="hud__rec"></i> REC <span data-hud="tc">00:00:00:00</span></div>
    <div class="hud__bl"><div class="meter"><span>-2</span><b>·</b><b>·</b><b>·</b><span>0</span><b>·</b><b>·</b><b>·</b><span>+2</span><i class="meter__needle"></i></div></div>
    <div class="hud__br">SCENE <span data-hud="scene">01</span> / 08 · <span data-hud="name">MỞ ĐẦU</span></div>
  </div>

  <div class="viewfinder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>

  <!-- Header -->
<?php xh_part_header(''); ?>

  <main id="top">
    <!-- 01 HERO -->
    <section class="hero" id="hero" data-scene="01" data-name="MỞ ĐẦU" data-hud="100|1/250|1.8|50mm">
      <div class="hero__pin">
        <div class="hero__stage">
          <canvas class="hero__canvas" aria-hidden="true"></canvas>
          <div class="hero__fallback" aria-hidden="true"></div>
          <div class="hero__af" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="hero__lensbox" aria-hidden="true"></div>
        <p class="label hero__label">NHIẾP ẢNH · QUAY DỰNG · WEBSITE</p>
        <h1 class="hero__title">
          <span class="hero__l1">Có những khoảnh khắc…</span>
          <span class="hero__l2">…chỉ đến một lần.</span>
        </h1>
        <div class="hero__foot">
          <strong>Xuân Hào</strong>
          <a href="#gioi-thieu" class="hero__scroll">Cuộn để lấy nét <span data-icon="arrow-down"></span><i></i></a>
        </div>
        <div class="hero__whiteout" aria-hidden="true"></div>
      </div>
    </section>

    <!-- 02 GIỚI THIỆU -->
    <section class="about section" id="gioi-thieu" data-scene="02" data-name="GIỚI THIỆU" data-hud="200|1/125|2.8|85mm">
      <!-- Về Xuân Hào (bản gọn): chân dung + những câu hay nhất của trang /about/, nút dẫn sang trang About. Chữ dùng lại câu của trang About → có sẵn bản dịch EN/JA -->
      <figure class="ab2__photo">
        <div class="ab2__frame">
          <img src="/img/about/anh-goc-xuan-hao-800.webp" srcset="/img/about/anh-goc-xuan-hao-800.webp 800w, /img/about/anh-goc-xuan-hao-1600.webp 1600w" sizes="(max-width: 900px) 92vw, 38vw" alt="Chân dung Xuân Hào cầm máy quay" width="800" height="1200" loading="lazy" />
          <!-- khung AF ôm khuôn mặt: ảnh 800×1200, mặt ở x 205–372, y 440–630; khung 4:5 hiện y 120–1120 (object-position 50% 60%) -->
          <span class="ab2__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="ab2__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </div>
        <figcaption class="ab2__hud" aria-hidden="true"><span><b></b>AF LOCKED</span><span>XH STUDIO · SINCE 2017</span></figcaption>
      </figure>
      <div class="ab2__text">
        <p class="label ab2__label"><span class="sec-icon" data-icon="aperture"></span>VỀ XUÂN HÀO</p>
        <p class="ab2__hello">Xin chào, mình là Hào.</p>
        <h2 class="ab2__title"><span>Một người</span> <span>viết code.</span> <span>cầm máy.</span> <span>kể chuyện.</span></h2>
        <div class="ab2__code">
          <p class="ab2__code-t"><span>9 năm viết code</span> <span class="st-acc">cho các công ty Nhật.</span></p>
          <p class="ab2__pixel"><span>Ở đó, lệch</span> <span class="st-px"><span>một pixel</span><em aria-hidden="true">1px</em></span> <span>cũng là lỗi.</span></p>
          <p class="ab2__habit">Thói quen ấy theo mình đến hôm nay: soát từng chi tiết trước khi giao.</p>
        </div>
        <ul class="stats ab2__stats">
          <li><b data-count="9">9</b><sup>+</sup><span>năm front-end</span></li>
          <li><b data-count="7">7</b><sup>+</sup><span>năm cầm máy</span></li>
          <li><b data-count="117">117</b><sup>+</sup><span>khách hàng &amp; đối tác</span></li>
          <li><b data-count="500">500</b><sup>+</sup><span>dự án website</span></li>
        </ul>
        <div class="chips ab2__chips">
          <a class="chip" href="#nhiep-anh"><span data-icon="camera"></span>Nhiếp ảnh</a>
          <a class="chip" href="#quay-dung"><span data-icon="film"></span>Quay dựng</a>
          <a class="chip" href="#front-end"><span data-icon="code"></span>Website</a>
          <span class="chip"><span data-icon="spark"></span>Claude AI</span>
        </div>
        <a class="btn btn--solid afbtn" data-l href="/about/"><span class="afbtn__t">Xem thêm về mình</span><span class="afbtn__go" aria-hidden="true"><span data-icon="arrow"></span></span></a>
      </div>
    </section>

    <!-- PODCAST "Lời tự sự" — đặt ngay sau Về Xuân Hào (mạch: anh là ai → tiếng nói của anh → 3 cách kể chuyện) -->
    <section class="podcast section" id="podcast" data-scene="06" data-name="PODCAST" data-hud="1600|1/50|2.8|50mm">
      <canvas class="podcast__wave" aria-hidden="true"></canvas>
      <div class="sec-head podcast__head">
        <span class="sec-icon" data-icon="mic"></span>
        <p class="label">PODCAST</p>
        <h2 class="h2 reveal">Lời tự sự</h2>
        <p class="sub reveal">Những góc khuất trong tình yêu và các mối quan hệ, kể bằng giọng thật.</p>
      </div>
      <div class="episodes">
<?php echo xh_ep_home_cards(); ?><?php echo xh_ep_playlist(); ?>      </div>
      <div class="podcast__links" data-rise="children"><a class="btn btn--solid" data-l href="/podcast/"><span data-icon="arrow"></span>Xem tất cả tập</a></div>
    </section>

    <!-- CÂU CHỐT -->
    <section class="finale" id="cau-chot" data-scene="02" data-name="CÂU CHUYỆN" data-hud="100|1/250|1.8|85mm">
      <!-- Cuộn bình thường (2026-11-29): cuộn tới → số 3 + "cách khác nhau," → 3 thẻ bay vào dàn hàng → khung AF khoá nét vào "một câu chuyện." (src/sections/finale.js) -->
      <div class="finale__pin">
        <p class="finale__lead"><span class="finale__num">3</span><span class="finale__lead-t">cách khác nhau,</span></p>
        <div class="finale__stage">
          <div class="finale__cards">
          <div class="finale__card"><img class="finale__card-img" src="/img/finale/photo.webp" alt="" width="540" height="720" loading="lazy" style="object-position:50% 20%"><span class="finale__card-chip"><span data-icon="camera"></span>PHOTO</span><span class="finale__card-txt"><span class="label">NHIẾP ẢNH</span><small>PHOTO · ISO 100</small></span></div>
          <div class="finale__card"><img class="finale__card-img" src="/img/finale/film.webp" alt="" width="540" height="720" loading="lazy" style="object-position:50% 50%"><span class="finale__card-chip"><span data-icon="film"></span>FILM</span><span class="finale__card-txt"><span class="label">QUAY DỰNG</span><small>FILM · 4K 25P</small></span></div>
          <div class="finale__card"><img class="finale__card-img" src="/img/finale/web.webp" alt="" width="540" height="720" loading="lazy" style="object-position:0% 0%"><span class="finale__card-chip"><span data-icon="code"></span>WEB</span><span class="finale__card-txt"><span class="label">WEBSITE</span><small>WEB · HTML/CSS/JS</small></span></div>
          </div>
          <div class="finale__focus">
            <span class="finale__frame" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <p class="finale__big">một câu chuyện.<i class="finale__under"></i></p>
            <p class="finale__lock" aria-hidden="true"><b></b>AF LOCKED</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 03 NHIẾP ẢNH — lưới bento 6 thể loại (gộp Album nổi bật, 2026-11-29) -->
    <section class="photo section" id="nhiep-anh" data-scene="03" data-name="NHIẾP ẢNH" data-hud="250|1/160|4|85mm">
      <div class="photo__head"><p class="photo__meta"><span class="sec-icon" data-icon="camera"></span><span class="label">NHIẾP ẢNH</span></p><h2 class="h2 photo__title">Những điều đẹp nhất thường rất bình thường.</h2><p class="photo__sub">Mỗi khung hình, một câu chuyện.</p></div>
<?php
// Ảnh lấy từ album Portfolio (2026-11-29): ảnh bìa các album (nổi bật trước, mới → cũ) + ảnh rải đều trong album cho đủ 4.
// Chỉ lấy ảnh đúng chiều ô (ô Trẻ em dọc → ảnh dọc; ô ngang → ảnh ngang) để không phóng to ảnh bị nhoè. Bỏ album menu (ảnh có chữ).
$xh_pg_line = ['portrait' => 'Đẹp theo cách của riêng bạn.', 'kids' => 'Lớn nhanh lắm, chụp ngay thôi.', 'wedding' => 'Ngày đẹp nhất, giữ lại trọn vẹn.', 'food' => 'Ngon từ ánh nhìn đầu tiên.', 'product' => 'Để sản phẩm tự kể giá trị.', 'event' => 'Không bỏ lỡ khoảnh khắc nào.'];
$xh_pg_term = [];
foreach (xh_pf_cats() as $t) $xh_pg_term[$t->slug] = $t;
$xh_pg_by = array_fill_keys(array_keys($xh_pg_line), []);
foreach (xh_albums() as $a) {
  $c = xh_album_cat($a->ID);
  if ($c && isset($xh_pg_by[$c->slug]) && stripos($a->post_title, 'menu') === false) $xh_pg_by[$c->slug][] = $a->ID;
}
$xh_pg = [];
foreach ($xh_pg_by as $cat => $albums) {
  $ok = fn($p) => $cat === 'portrait' ? true : ($cat === 'kids' ? $p['h'] > $p['w'] : $p['w'] > $p['h']);
  $shots = []; $used = [];
  $add = function ($p) use (&$shots, &$used, $ok) { if ($p && empty($used[$p['id']]) && $ok($p)) { $shots[] = $p; $used[$p['id']] = 1; } };
  foreach ($albums as $aid) { if (count($shots) >= 5) break; $add(xh_album_cover($aid)); }
  for ($k = 1; count($shots) < 4 && $k <= 8; $k++) foreach ($albums as $aid) { // thiếu: lấy ảnh rải đều trong album
    if (count($shots) >= 4) break;
    $ids = xh_album_live_ids($aid); $n = count($ids);
    if ($n > 1) $add(xh_photo($ids[(int) floor($n * $k / 9)], xh_album_alt($aid)));
  }
  if ($shots) $xh_pg[] = [$cat, xh_pf_cat_name($xh_pg_term[$cat] ?? null), $xh_pg_line[$cat], $shots];
}
?>
      <div class="pg">
<?php foreach ($xh_pg as [$cat, $name, $line, $shots]) : $big = $cat === 'portrait' || $cat === 'event' || $cat === 'product'; ?>
        <article class="pg__tile pg__tile--<?= $cat ?>" data-cat="<?= $cat ?>">
          <button class="pg__shots" type="button" aria-label="<?= esc_attr($name) ?>">
<?php foreach ($shots as $k => $p) : $af = $p['h'] > $p['w'] ? '0.5,0.3' : '0.5,0.45'; ?>
            <img class="pg__img<?= $k === 0 ? ' is-on' : '' ?>" src="<?= esc_url($p['src']) ?>" srcset="<?= esc_url($p['src']) ?> 800w, <?= esc_url($p['full']) ?> 1600w<?= $p['xl'] ? ', ' . esc_url($p['xl']) . ' 2560w' : '' ?>" sizes="<?= $big ? '(max-width: 999px) 100vw, 55vw' : '(max-width: 999px) 60vw, 30vw' ?>" width="<?= $p['w'] ?>" height="<?= $p['h'] ?>" alt="<?= esc_attr($p['alt']) ?>" data-full="<?= esc_url($p['full']) ?>"<?= $p['zoom'] ? ' data-zoom="' . esc_url($p['zoom']) . '"' : '' ?> data-meta="<?= esc_attr($p['meta']) ?>" data-af="<?= $af ?>" loading="lazy" decoding="async" />
<?php endforeach; ?>
          </button>
          <i class="pg__shade" aria-hidden="true"></i>
          <i class="pg__blade pg__blade--t" aria-hidden="true"></i><i class="pg__blade pg__blade--b" aria-hidden="true"></i>
          <span class="pg__corners" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="pg__focus" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <p class="pg__hud pg__hud--tl" aria-hidden="true"><b>M</b><span>RAW</span><span>AF-S</span><?php if (count($shots) > 1) : ?><span class="pg__count">1/<?= count($shots) ?></span><?php endif; ?></p>
          <p class="pg__hud pg__hud--tr" aria-hidden="true"><span class="pg__rec"></span><span class="pg__exp"><?= esc_html($shots[0]['meta']) ?></span></p>
          <div class="pg__cap"><h3><?= esc_html($name) ?></h3><p><?= $line ?></p></div>
          <i class="pg__power" aria-hidden="true"></i>
        </article>
<?php endforeach; ?>
      </div>
      <div class="photo__more" data-rise><a class="btn btn--solid" data-l href="/nhiep-anh/"><span data-icon="camera"></span>Xem dịch vụ chụp ảnh</a><a class="btn" data-l href="/portfolio/"><span data-icon="camera"></span>Xem toàn bộ album</a></div>
    </section>

    <!-- 04 QUAY DỰNG -->
    <section class="video" id="quay-dung" data-scene="04" data-name="QUAY DỰNG" data-hud="800|1/50|2.0|35mm · 4K 25p">
      <div class="video__pin">
        <div class="sec-head video__head">
          <span class="sec-icon" data-icon="film"></span>
          <p class="label">QUAY · DỰNG</p>
          <h2 class="h2 reveal">Mỗi khung hình đều có lý do để ở lại.</h2>
        </div>
        <div class="video__monitor">
          <video class="video__clip" muted playsinline preload="none" poster="/img/thumb/poster.webp">
            <source src="/video/reel-scrub.webm" type="video/webm" />
            <source src="/video/reel-scrub.mp4" type="video/mp4" />
          </video>
          <span class="video__tc">00:00:00:00</span>
          <button class="btn btn--solid video__reel" type="button"><span data-icon="play"></span>Xem showreel</button>
        </div>
        <div class="tl" data-vf>
          <div class="tl__ruler"></div>
          <div class="tl__track tl__track--v2"><span class="tl__name">V2</span><div class="tl__lane"></div></div>
          <div class="tl__track tl__track--v1"><span class="tl__name">V1</span><div class="tl__lane"></div></div>
          <div class="tl__track tl__track--a1"><span class="tl__name">A1</span><div class="tl__lane"><svg class="tl__wave" preserveAspectRatio="none"></svg></div></div>
          <i class="tl__playhead"></i>
        </div>
        <div class="video__more" data-rise><a class="btn btn--solid" data-l href="/quay-dung/"><span data-icon="film"></span>Xem dịch vụ quay dựng</a></div>
      </div>
    </section>

    <!-- 05 FRONT-END -->
    <section class="fe" id="front-end" data-scene="05" data-name="WEBSITE" data-hud="100|1/60|4|24mm">
      <div class="sec-head">
        <span class="sec-icon" data-icon="code"></span>
        <p class="label">THIẾT KẾ WEBSITE</p>
        <h2 class="h2 reveal">Hơn 9 năm biến ý tưởng thành trải nghiệm.</h2>
        <p class="fe__note" data-rise>Chính trang bạn đang xem là một sản phẩm.</p>
      </div>
      <!-- Kéo thả mảnh ghép (2026-11-29, anh chọn hướng B): trang Portfolio thu nhỏ dựng bằng HTML; 3 con trỏ nhặt từng mảnh kéo vào đúng chỗ (src/sections/webbuild.js) -->
      <div class="wb" role="img" aria-label="Trang Portfolio của Xuân Hào: chân dung cô gái trong nắng, tiêu đề Những khung hình mình giữ lại">
        <div class="wb__frame">
          <div class="browser__bar"><i></i><i></i><i></i><span class="browser__url">xuanhaophoto.com/portfolio</span></div>
          <div class="wb__view" aria-hidden="true">
            <span class="wb__grid"></span>
            <div class="wb__p wb__p--photo" data-by="0"><img src="/img/photo/portrait-1600.webp" alt="" loading="lazy" width="1600" height="1067" /></div>
            <div class="wb__p wb__p--logo" data-by="2"><img src="/img/logo-light.svg" alt="" width="40" height="56" /></div>
            <div class="wb__p wb__p--nav" data-by="1"><span>Về mình</span><span>Podcast</span><span>Dịch vụ</span><span class="is-on">Portfolio</span><span>Bảng giá</span></div>
            <div class="wb__p wb__p--btn" data-by="1">Đặt lịch</div>
            <div class="wb__p wb__p--label" data-by="0">PORTFOLIO</div>
            <div class="wb__p wb__p--h1" data-by="0">Những khung hình mình giữ lại.</div>
            <div class="wb__p wb__p--para" data-by="1">Khoảnh khắc đắt giá nhất của nhiếp ảnh không được tạo ra từ những dáng đứng chỉn chu, mà từ giây phút bạn hoàn toàn là chính mình.</div>
            <div class="wb__p wb__p--hud" data-by="2">PORTRAIT · ISO 100 · 1/500 · f/2 · 85mm</div>
            <span class="wb__af"><i></i><i></i><i></i><i></i></span>
            <span class="wb__lock"><b></b>AF LOCKED · PIXEL-PERFECT</span>
          </div>
        </div>
        <div class="wb__cur wb__cur--a" aria-hidden="true"><svg viewBox="0 0 20 22"><path d="M2 1.5 18 11l-7.2 1.6L7 20z"/></svg><span>Hào · Thiết kế</span></div>
        <div class="wb__cur wb__cur--b" aria-hidden="true"><svg viewBox="0 0 20 22"><path d="M2 1.5 18 11l-7.2 1.6L7 20z"/></svg><span>Hào · Code</span></div>
        <div class="wb__cur wb__cur--c" aria-hidden="true"><svg viewBox="0 0 20 22"><path d="M2 1.5 18 11l-7.2 1.6L7 20z"/></svg><span>Khách</span><em class="wb__bubble">Đẹp quá, chốt nha!</em></div>
      </div>
      <ul class="skills">
        <li>HTML5</li><li>CSS3</li><li>jQuery</li><li>Responsive</li><li>PSD → HTML</li><li>Pixel-perfect</li><li>GSAP</li>
      </ul>
      <div class="fe__more" data-rise><a class="btn btn--solid" data-l href="/thiet-ke-website/"><span data-icon="browser"></span>Xem dịch vụ thiết kế website</a></div>
    </section>

    <!-- 07 BẢNG GIÁ -->
    <section class="pricing section" id="bang-gia" data-scene="07" data-name="BẢNG GIÁ" data-hud="200|1/160|5.6|70mm">
      <div class="sec-head">
        <span class="sec-icon" data-icon="calendar"></span>
        <p class="label">BẢNG GIÁ</p>
        <h2 class="h2 reveal">Chọn gói, giữ câu chuyện.</h2>
      </div>
<?php xh_pricing_tabs(); ?>
      <p class="pricing__swipe" aria-hidden="true">Vuốt ngang để xem thêm gói <i>→</i></p>
      <div class="pricing__panels">
<?php xh_pricing_panels(); ?>
        <div class="pricing__nav" hidden><button class="pricing__arr pricing__arr--prev" type="button" aria-label="Gói trước"><span data-icon="arrow"></span></button><span class="pricing__count">1–3 / 6</span><button class="pricing__arr" type="button" aria-label="Gói sau"><span data-icon="arrow"></span></button></div>
      </div>
      <p class="pricing__note" data-rise>Mỗi câu chuyện một khác, nhắn mình để có báo giá đúng nhất.</p>
      <div class="pricing__btns">
        <a class="btn btn--solid pricing__cta" data-l href="/dat-lich/"><span data-icon="calendar"></span>Đặt lịch tư vấn<span data-icon="arrow"></span></a>
        <a class="btn pricing__cta pricing__all" data-l href="/bang-gia/">Xem tất cả các gói<span data-icon="arrow"></span></a>
      </div>
    </section>

    <!-- 08 LIÊN HỆ -->
    <section class="contact contact--end section" id="lien-he" data-scene="08" data-name="LIÊN HỆ" data-hud="100|1/250|1.8|85mm">
      <div class="contact__who">
        <div class="avatar">
          <svg class="avatar__ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle class="avatar__dash" cx="100" cy="100" r="96"/>
            <circle class="avatar__main" cx="100" cy="100" r="88"/>
            <circle class="avatar__dot" cx="100" cy="12" r="3.5"/>
          </svg>
          <img src="/img/avatar-circle.webp" alt="Xuân Hào" loading="lazy" width="640" height="640" />
        </div>
        <div class="contact__who-t">
          <h2 class="contact__name">Xuân Hào</h2>
          <p class="label">NHIẾP ẢNH · QUAY DỰNG · WEBSITE</p>
        </div>
      </div>
      <div class="contact__shot">
        <span class="contact__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <p class="contact__big">Giữ trọn khoảnh khắc,<br />kể trọn câu chuyện.</p>
      </div>
      <p class="sub contact__lead">Chọn dịch vụ, chọn gói, để lại liên hệ.<br />Mình phản hồi trong 24 giờ.</p>
      <a class="btn btn--solid contact__cta" data-l href="/dat-lich/"><span data-icon="calendar"></span>Đặt lịch ngay<span data-icon="arrow"></span></a>
      <div class="contact__links">
        <a class="btn" href="tel:0772529177"><span data-icon="phone"></span>077 2529 177</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Zalo</a>
        <a class="btn" href="https://m.me/xuanhaophoto" target="_blank" rel="noopener"><span data-icon="messenger"></span>Messenger</a>
      </div>
    </section>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><div class="pfbox__strip"></div><a class="btn btn--book pfbox__book" data-l href="/dat-lich/"><span data-icon="calendar"></span>Đặt lịch chụp</a></div>
  </div>
  <div class="reel-modal" hidden role="dialog" aria-modal="true" aria-label="Showreel">
    <video controls playsinline preload="none" src="/video/showreel.mp4"></video>
    <button class="reel-modal__close" aria-label="Đóng">×</button>
  </div>

  <?php xh_vite_js('src/main.js'); wp_footer(); ?>
</body>
</html>
