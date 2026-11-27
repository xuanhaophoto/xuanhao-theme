<?php /* Chuyển từ xuanhao-landing/index.html. Chữ tiếng Việt; EN/JA dịch tự động bằng i18n/*.json (inc/i18n.php). */ ?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Xuân Hào · Nhiếp ảnh, Quay dựng, Front-end</title>
  <meta name="description" content="Xuân Hào kể chuyện bằng khung hình: chụp ảnh chân dung, trẻ em, cưới, sản phẩm, ẩm thực; quay dựng phóng sự cưới, gia tiên; và hơn 9 năm làm front-end." />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Xuân Hào · Người kể chuyện bằng khung hình" />
  <meta property="og:description" content="Nhiếp ảnh · Quay dựng · Front-end. Giữ trọn khoảnh khắc, kể trọn câu chuyện." />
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
        <p class="label hero__label">NHIẾP ẢNH · QUAY DỰNG · FRONT-END</p>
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
      <div class="sec-head about__head">
        <span class="sec-icon" data-icon="aperture"></span>
        <p class="label">VỀ XUÂN HÀO</p>
        <h2 class="h2 reveal">Kể chuyện bằng code, hình ảnh và giọng nói.</h2>
      </div>
      <!-- Dòng thời gian: line cam tự vẽ theo cuộn (chỉ scaleY → nhẹ máy); tới cảnh nào cảnh đó lấy nét hiện ra (src/sections/about.js) -->
      <ol class="atl">
        <li class="atl__track" aria-hidden="true"><i class="atl__fill"></i><i class="atl__tip"></i></li>
        <li class="atl__ch">
          <span class="atl__dot" aria-hidden="true"><i></i></span>
          <div class="atl__txt">
            <p class="atl__meta" aria-hidden="true">SCENE 01 · CODE</p>
            <h3 class="atl__t reveal">Hơn 9 năm viết code cho công ty Nhật.</h3>
            <p class="atl__d">Nơi lệch một pixel cũng là lỗi. Mình học sự kỹ tính từ đó.</p>
          </div>
          <figure class="atl__media"><pre class="atl__code" aria-label="Đoạn code mẫu"><code><span class="p">&lt;</span><span class="t">section</span> <span class="a">class</span>=<span class="s">"story"</span><span class="p">&gt;</span>
  <span class="p">&lt;</span><span class="t">h1</span><span class="p">&gt;</span>Xuân Hào<span class="p">&lt;/</span><span class="t">h1</span><span class="p">&gt;</span>
  <span class="p">&lt;</span><span class="t">p</span><span class="p">&gt;</span>pixel-perfect<span class="p">&lt;/</span><span class="t">p</span><span class="p">&gt;</span>
<span class="p">&lt;/</span><span class="t">section</span><span class="p">&gt;</span></code><i class="code__caret"></i></pre><span class="atl__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><figcaption aria-hidden="true">CODE · 01/05</figcaption></figure>
        </li>
        <li class="atl__ch">
          <span class="atl__dot" aria-hidden="true"><i></i></span>
          <div class="atl__txt">
            <p class="atl__meta" aria-hidden="true">SCENE 02 · PHOTO</p>
            <h3 class="atl__t reveal">Cầm máy, mang sự chỉn chu vào từng khung hình.</h3>
            <p class="atl__d">Sản phẩm cho thương hiệu trên Amazon, nhà hàng Thái, trang sức đá phong thuỷ, đám cưới và khoảnh khắc gia đình.</p>
          </div>
          <figure class="atl__media"><img src="/img/about/img-9933-800.webp" alt="Xuân Hào quỳ một gối chụp ảnh tại sự kiện" loading="lazy" style="object-position:50% 40%" /><span class="atl__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><figcaption aria-hidden="true">PHOTO · 02/05</figcaption></figure>
        </li>
        <li class="atl__ch">
          <span class="atl__dot" aria-hidden="true"><i></i></span>
          <div class="atl__txt">
            <p class="atl__meta" aria-hidden="true">SCENE 03 · FILM</p>
            <h3 class="atl__t reveal">Ghi hình, hậu kỳ: một người lo trọn.</h3>
            <p class="atl__d">Từ lúc bấm máy đến bản dựng cuối, câu chuyện không bị đứt đoạn.</p>
          </div>
          <figure class="atl__media"><img src="/img/about/anh-goc-xuan-hao-800.webp" alt="Xuân Hào cầm gimbal quay phim bên khung cửa" loading="lazy" style="object-position:50% 20%" /><span class="atl__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><figcaption aria-hidden="true">FILM · 03/05</figcaption></figure>
        </li>
        <li class="atl__ch">
          <span class="atl__dot" aria-hidden="true"><i></i></span>
          <div class="atl__txt">
            <p class="atl__meta" aria-hidden="true">SCENE 04 · WEB</p>
            <h3 class="atl__t reveal">Website kể nốt câu chuyện.</h3>
            <p class="atl__d">Từ khung hình đầu tiên đến dòng code cuối cùng, liền một mạch.</p>
          </div>
          <figure class="atl__media"><img src="/img/web/website-light-1920.webp" alt="Trang web do Xuân Hào thiết kế và viết code" loading="lazy" style="object-position:0% 0%" /><span class="atl__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><figcaption aria-hidden="true">WEB · 04/05</figcaption></figure>
        </li>
        <li class="atl__ch">
          <span class="atl__dot" aria-hidden="true"><i></i></span>
          <div class="atl__txt">
            <p class="atl__meta" aria-hidden="true">SCENE 05 · PODCAST</p>
            <h3 class="atl__t reveal">Và khi có điều khó nói thành lời…</h3>
            <p class="atl__d">Mình kể bằng giọng thật, qua podcast Lời tự sự.</p>
          </div>
          <figure class="atl__media"><img src="/img/podcast/ep1-full.webp" alt="Xuân Hào thu podcast Lời tự sự" loading="lazy" style="object-position:50% 30%" /><span class="atl__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span><figcaption aria-hidden="true">PODCAST · 05/05</figcaption></figure>
        </li>
      </ol>
      <div class="about__end" data-rise="children">
        <p class="about__ai">Trọn bộ Adobe cùng AI, trong đó có Claude Code: nhanh hơn, mà vẫn kỹ như cũ.</p>
        <ul class="stats">
          <li><b data-count="9">9</b><sup>+</sup><span>năm front-end</span></li>
          <li><b data-count="117">117</b><sup>+</sup><span>khách hàng &amp; đối tác</span></li>
          <li><b data-count="500">500</b><sup>+</sup><span>dự án website</span></li>
        </ul>
        <a class="link-arrow about__more" data-l href="/about/">Xem thêm về mình<span data-icon="arrow"></span></a>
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
      <!-- 3 thẻ (ảnh · phim · web) bay vào, xếp thẳng hàng rồi gộp làm một → khung AF nở ra, khoá nét vào câu "một câu chuyện." (src/sections/finale.js) -->
      <div class="finale__pin">
        <div class="finale__vignette" aria-hidden="true"></div>
        <p class="finale__lead"><span class="finale__num">3</span><span class="finale__lead-t">cách khác nhau,</span></p>
        <div class="finale__stage">
          <div class="finale__card"><span class="finale__card-ico" data-icon="camera"></span><span class="label">NHIẾP ẢNH</span><small>PHOTO · ISO 100</small><i class="finale__card-vf" aria-hidden="true"></i></div>
          <div class="finale__card"><span class="finale__card-ico" data-icon="film"></span><span class="label">QUAY DỰNG</span><small>FILM · 4K 25P</small><i class="finale__card-vf" aria-hidden="true"></i></div>
          <div class="finale__card"><span class="finale__card-ico" data-icon="code"></span><span class="label">FRONT-END</span><small>WEB · HTML/CSS/JS</small><i class="finale__card-vf" aria-hidden="true"></i></div>
          <span class="finale__frame" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <p class="finale__big">một câu chuyện.<i class="finale__under"></i></p>
          <p class="finale__lock" aria-hidden="true"><b></b>AF LOCKED</p>
        </div>
      </div>
    </section>

    <!-- 03 NHIẾP ẢNH -->
    <section class="photo" id="nhiep-anh" data-scene="03" data-name="NHIẾP ẢNH" data-hud="250|1/160|4|85mm">
      <div class="photo__pin">
        <div class="photo__head"><p class="photo__meta"><span class="sec-icon" data-icon="camera"></span><span class="label">NHIẾP ẢNH</span></p><h2 class="h2 photo__title">Những điều đẹp nhất thường rất bình thường.</h2></div>
        <div class="photo__stage">
          <div class="photo__frame" data-vf>
            <figure class="slide" data-af="0.62,0.42" data-exif="portrait"><img src="/img/photo/portrait-800.webp" srcset="/img/photo/portrait-800.webp 800w, /img/photo/portrait-slide.webp 2560w" sizes="(max-width: 900px) 100vw, 60vw" alt="Ảnh chân dung cô gái trong nắng chiều" /></figure>
            <figure class="slide slide--tall" data-af="0.49,0.5" data-exif="kids"><img src="/img/photo/kids-800.webp" srcset="/img/photo/kids-800.webp 800w, /img/photo/kids-slide.webp 1400w" sizes="(max-width: 900px) 100vw, 40vw" alt="Bé gái đội vòng hoa, váy trắng" loading="lazy" /><img class="slide__bg" src="/img/photo/kids-800.webp" alt="" aria-hidden="true" /></figure>
            <figure class="slide" data-af="0.5,0.55" data-exif="wedding"><img src="/img/photo/wedding-800.webp" srcset="/img/photo/wedding-800.webp 800w, /img/photo/wedding-slide.webp 2048w" sizes="(max-width: 900px) 100vw, 60vw" alt="Cô dâu chú rể nằm trên sân cỏ cùng đội bóng chày" loading="lazy" /></figure>
            <figure class="slide" data-af="0.5,0.55" data-exif="product"><img src="/img/photo/product-800.webp" srcset="/img/photo/product-800.webp 800w, /img/photo/product-slide.webp 2048w" sizes="(max-width: 900px) 100vw, 60vw" alt="Chai vang trên giá sắt, bàn tiệc phản chiếu" loading="lazy" /></figure>
            <figure class="slide" data-af="0.48,0.49" data-exif="food2"><img src="/img/photo/food2-800.webp" srcset="/img/photo/food2-800.webp 800w, /img/photo/food2-slide.webp 2400w" sizes="(max-width: 900px) 100vw, 60vw" alt="Tô mì tôm tempura nhìn từ trên xuống" loading="lazy" /></figure>
            <figure class="slide" data-af="0.5,0.3" data-exif="event"><img src="/img/photo/event-800.webp" srcset="/img/photo/event-800.webp 800w, /img/photo/event-slide.webp 2048w" sizes="(max-width: 900px) 100vw, 60vw" alt="Nhóm vũ công tại sự kiện My Hồng Fitness" loading="lazy" /></figure>
            <div class="photo__fx" aria-hidden="true"><i class="fx-blade fx-blade--t"></i><i class="fx-blade fx-blade--b"></i><i class="fx-sweep"></i></div>
            <div class="af-point" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
            <div class="photo__lcd" aria-hidden="true">
              <p class="lcd__tl"><b>M</b><span>RAW</span><span>AF-S</span></p>
              <p class="lcd__tr"><span class="lcd__shot">01/06</span><i class="lcd__bat"></i></p>
              <p class="lcd__bl"><span class="lcd__cam"></span><span class="lcd__exp"></span></p>
              <i class="lcd__grid"></i>
            </div>
          </div>
        </div>
        <div class="photo__info">
          <ol class="photo__index" aria-hidden="true"><li><span>01</span>Portrait</li><li><span>02</span>Kids</li><li><span>03</span>Wedding</li><li><span>04</span>Product</li><li><span>05</span>Food</li><li><span>06</span>Event</li></ol>
          <div class="photo__counter" aria-hidden="true"><div class="photo__num"><div class="photo__numtrack"><span>01</span><span>02</span><span>03</span><span>04</span><span>05</span><span>06</span></div></div><i class="photo__rule"></i><span class="photo__of">06</span></div>
          <div class="photo__genres">
          <article class="genre"><h3>Portrait</h3><em>Chân dung</em><p>Ánh sáng tìm đúng gương mặt.</p></article>
          <article class="genre"><h3>Kids</h3><em>Trẻ em</em><p>Hồn nhiên không cần tạo dáng.</p></article>
          <article class="genre"><h3>Wedding</h3><em>Cưới</em><p>Ngày đẹp nhất, giữ lại trọn vẹn.</p></article>
          <article class="genre"><h3>Product</h3><em>Sản phẩm</em><p>Để sản phẩm tự kể giá trị.</p></article>
          <article class="genre"><h3>Food</h3><em>Ẩm thực</em><p>Ngon từ ánh nhìn đầu tiên.</p></article>
          <article class="genre"><h3>Event</h3><em>Sự kiện</em><p>Khoảnh khắc chung, năng lượng thật.</p></article>
          </div>
        </div>
      </div>
    </section>

    <section class="album section" aria-label="Album nổi bật" data-scene="03" data-name="NHIẾP ẢNH" data-hud="250|1/160|4|130mm">
      <div class="sec-head album__head"><span class="sec-icon" data-icon="shutter"></span><p class="label">ALBUM NỔI BẬT</p><h2 class="h2 reveal">Mỗi khung hình, một câu chuyện.</h2></div>
      <div class="album__feat">
        <figure class="feat"><button class="shot" data-cat="portrait" data-full="/img/photo/portrait-1600.webp" data-meta="Portrait · 85mm"><img style="object-position:72% 38%" src="/img/photo/portrait-800.webp" alt="Chân dung cô gái trong nắng" loading="lazy" width="800" height="533"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>02</b><span>Portrait</span><small>Portrait · 85mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="kids" data-full="/img/photo/b9163-1600.webp" data-meta="ISO 400 · 1/125 · f/4 · 115mm"><img src="/img/photo/b9163-800.webp" alt="Bé gái váy trắng bên bóng bay hồng" loading="lazy" width="800" height="1200"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>01</b><span>Kids</span><small>ISO 400 · 1/125 · f/4 · 115mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="event" data-full="/img/photo/event-1600.webp" data-meta="ISO 400 · 1/125 · f/1.6 · 35mm"><img src="/img/photo/event-800.webp" alt="Nhóm vũ công tại sự kiện My Hồng Fitness" loading="lazy" width="800" height="534"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>07</b><span>Event</span><small>ISO 400 · 1/125 · f/1.6 · 35mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="kids" data-full="/img/photo/i8460-1600.webp" data-meta="ISO 100 · 1/125 · f/5.6 · 175mm"><img src="/img/photo/i8460-800.webp" alt="Bé gái áo đỏ ngày Tết" loading="lazy" width="800" height="1200"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>05</b><span>Kids</span><small>ISO 100 · 1/125 · f/5.6 · 175mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="kids" data-full="/img/photo/b0672-1600.webp" data-meta="Kids · Studio"><img src="/img/photo/b0672-800.webp" alt="Bé gái đội bánh kem trên đầu, nền hồng" loading="lazy" width="800" height="534"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>08</b><span>Kids</span><small>Kids · Studio</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="food" data-full="/img/photo/food2-1600.webp" data-meta="ISO 160 · 1/60 · f/10 · 70mm"><img src="/img/photo/food2-800.webp" alt="Tô mì tôm tempura" loading="lazy" width="800" height="533"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>04</b><span>Food</span><small>ISO 160 · 1/60 · f/10 · 70mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="kids" data-full="/img/photo/a0416-1600.webp" data-meta="ISO 250 · 1/160 · f/4 · 105mm"><img src="/img/photo/a0416-800.webp" alt="Bé gái đứng tạo dáng váy trắng" loading="lazy" width="800" height="1200"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>09</b><span>Kids</span><small>ISO 250 · 1/160 · f/4 · 105mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="product" data-full="/img/photo/i8276-1600.webp" data-meta="ISO 200 · 1/125 · f/2.8 · 70mm"><img src="/img/photo/i8276-800.webp" alt="Nơ đỏ trên nền lụa" loading="lazy" width="800" height="534"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>06</b><span>Product</span><small>ISO 200 · 1/125 · f/2.8 · 70mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="wedding" data-full="/img/photo/wedding-1600.webp" data-meta="Wedding · 35mm"><img src="/img/photo/wedding-800.webp" alt="Đám cưới trên sân bóng chày" loading="lazy" width="800" height="533"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>03</b><span>Wedding</span><small>Wedding · 35mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="kids" data-full="/img/photo/i8530-1600.webp" data-meta="Kids · Studio"><img src="/img/photo/i8530-800.webp" alt="Bé gái áo dài đỏ cầm máy ảnh đồ chơi" loading="lazy" width="800" height="1200"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>10</b><span>Kids</span><small>Kids · Studio</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="food" data-full="/img/photo/food-1600.webp" data-meta="ISO 200 · 1/125 · f/11 · 70mm"><img src="/img/photo/food-800.webp" alt="Đĩa rau thơm và giá đỗ" loading="lazy" width="800" height="533"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>12</b><span>Food</span><small>ISO 200 · 1/125 · f/11 · 70mm</small></figcaption></figure>
        <figure class="feat"><button class="shot" data-cat="product" data-full="/img/photo/product-1600.webp" data-meta="Product · 24mm"><img src="/img/photo/product-800.webp" alt="Bàn tiệc và chai vang" loading="lazy" width="800" height="470"/><span class="shot__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button><figcaption><b>11</b><span>Product</span><small>Product · 24mm</small></figcaption></figure>
      </div>
      <div class="album__more" data-rise><a class="btn" data-l href="/portfolio/"><span data-icon="camera"></span>Xem toàn bộ album</a></div>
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
      </div>
    </section>

    <!-- 05 FRONT-END -->
    <section class="fe" id="front-end" data-scene="05" data-name="FRONT-END" data-hud="100|1/60|4|24mm">
      <div class="fe__pin">
        <div class="fe__text">
          <div class="sec-head sec-head--left">
            <span class="sec-icon" data-icon="code"></span>
            <p class="label">FRONT-END</p>
            <h2 class="h2 reveal">Hơn 9 năm biến ý tưởng thành trải nghiệm.</h2>
          </div>
          <ul class="skills">
            <li>HTML5</li><li>CSS3</li><li>jQuery</li><li>Responsive</li><li>PSD → HTML</li><li>Pixel-perfect</li><li>GSAP</li>
          </ul>
          <p class="fe__note" data-rise>Kéo để so sánh: từ bản thiết kế đến trang chạy thật.</p>
        </div>
        <div class="browser" data-vf>
          <div class="browser__bar"><i></i><i></i><i></i><span class="browser__url">1920 × 1080</span></div>
          <div class="cmp" style="--p:100%">
            <div class="cmp__after"><img src="/img/web/website-light-1920.webp" alt="Trang web hoàn thiện do Xuân Hào viết code" decoding="async" loading="lazy" width="1904" height="1060" /></div>
            <div class="cmp__before" aria-hidden="true">
              <i class="w w--guide" style="left:18.4%"></i><i class="w w--guide" style="left:81%"></i>
              <i class="w w--img w--round" style="left:47.5%;top:5.5%;width:5%"></i><b class="w__t" style="left:53%;top:6%">logo · 40px</b>
              <i class="w w--line" style="left:38.6%;top:16%;width:22.7%;height:2.6%"></i><b class="w__t" style="left:62%;top:16.4%">H1 · 48/56</b>
              <i class="w w--line" style="left:47.1%;top:21.8%;width:5.9%;height:1.2%"></i>
              <i class="w w--line" style="left:18.4%;top:39%;width:22.4%;height:2.2%"></i>
              <i class="w w--line w--thin" style="left:18.4%;top:44.7%;width:27%"></i><i class="w w--line w--thin" style="left:18.4%;top:47.5%;width:36%"></i><i class="w w--line w--thin" style="left:18.4%;top:50.2%;width:16%"></i>
              <i class="w w--line w--thin" style="left:18.4%;top:54.8%;width:37%"></i><i class="w w--line w--thin" style="left:18.4%;top:57.6%;width:34%"></i><i class="w w--line w--thin" style="left:18.4%;top:60.4%;width:22%"></i>
              <i class="w w--img" style="left:57.1%;top:27.2%;width:23.9%;height:44.1%"></i><b class="w__t" style="left:57.4%;top:22.6%">hero img · 1:1</b>
              <i class="w w--img" style="left:0;top:77.9%;width:19.8%;height:22.1%"></i><i class="w w--img" style="left:20%;top:77.9%;width:19.8%;height:22.1%"></i><i class="w w--img" style="left:40%;top:77.9%;width:19.8%;height:22.1%"></i><i class="w w--img" style="left:60%;top:77.9%;width:19.8%;height:22.1%"></i><i class="w w--img" style="left:80%;top:77.9%;width:20%;height:22.1%"></i>
              <b class="w__t" style="left:1%;top:73.8%">grid · 5 col · gap 0</b>
              <span class="cmp__tag cmp__tag--l">BẢN THIẾT KẾ</span>
            </div>
            <span class="cmp__tag cmp__tag--r">TRANG CHẠY THẬT</span>
            <button class="cmp__knob" type="button" role="slider" aria-label="Kéo để so sánh bản thiết kế và trang chạy thật" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          </div>
        </div>
      </div>
    </section>

    <!-- 07 BẢNG GIÁ -->
    <section class="pricing section" id="bang-gia" data-scene="07" data-name="BẢNG GIÁ" data-hud="200|1/160|5.6|70mm">
      <div class="sec-head">
        <span class="sec-icon" data-icon="calendar"></span>
        <p class="label">BẢNG GIÁ</p>
        <h2 class="h2 reveal">Chọn gói, giữ câu chuyện.</h2>
      </div>
<?php xh_pricing_tabs(); ?>
      <div class="pricing__panels">
<?php xh_pricing_panels(); ?>
      </div>
      <p class="pricing__note" data-rise>Mỗi câu chuyện một khác, nhắn mình để có báo giá đúng nhất.</p>
      <div class="pricing__btns">
        <a class="btn btn--solid pricing__cta" href="#lien-he"><span data-icon="calendar"></span>Đặt lịch tư vấn<span data-icon="arrow"></span></a>
        <a class="btn pricing__cta pricing__all" data-l href="/bang-gia/">Xem tất cả các gói<span data-icon="arrow"></span></a>
      </div>
    </section>

    <!-- 08 LIÊN HỆ -->
    <section class="contact section" id="lien-he" data-scene="08" data-name="LIÊN HỆ" data-hud="100|1/250|1.8|85mm">
      <div class="contact__id">
        <div class="avatar" data-vf data-vf-pad="16" data-vf-thin data-vf-corner="16">
          <svg class="avatar__ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle class="avatar__dash" cx="100" cy="100" r="96"/>
            <circle class="avatar__main" cx="100" cy="100" r="88"/>
            <circle class="avatar__dot" cx="100" cy="12" r="3.5"/>
          </svg>
          <img src="/img/avatar-circle.webp" alt="Xuân Hào" loading="lazy" width="640" height="640" />
        </div>
        <h2 class="contact__name">Xuân Hào</h2>
        <p class="sub">Giữ trọn khoảnh khắc, kể trọn câu chuyện.</p>
        <p class="label">ĐẶT LỊCH CHỤP · QUAY</p>
        <div class="contact__links">
          <a class="btn btn--solid" href="tel:0772529177"><span data-icon="phone"></span>077 2529 177</a>
          <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Zalo</a>
          <a class="btn" href="https://m.me/xuanhaophoto" target="_blank" rel="noopener"><span data-icon="messenger"></span>Messenger</a>
        </div>
        <a class="contact__mail" href="mailto:xuanhaophoto@gmail.com">xuanhaophoto@gmail.com</a>
      </div>
      <form class="form" action="/send.php" method="post" novalidate data-rise="children">
        <div class="form__head">
          <p class="label">ĐẶT LỊCH</p>
          <h3 class="form__title">Kể mình nghe câu chuyện của bạn.</h3>
          <p class="form__hint"><span class="form__dot"></span>Phản hồi trong 24 giờ</p>
        </div>

        <fieldset class="form__group form__group--full">
          <legend>Bạn cần</legend>
          <div class="svc">
            <label class="svc__tile"><input type="radio" name="service" value="photo" required /><span data-icon="camera"></span><b>Chụp ảnh</b><small>Chân dung, sản phẩm, cưới</small></label>
            <label class="svc__tile"><input type="radio" name="service" value="video" /><span data-icon="film"></span><b>Quay phim</b><small>Reel, phóng sự, combo</small></label>
            <label class="svc__tile"><input type="radio" name="service" value="web" /><span data-icon="browser"></span><b>Website</b><small>Landing page, giới thiệu</small></label>
          </div>
        </fieldset>

        <div class="field field--select field--full"><select id="f-package" name="package"><option value="">Chưa chắc, cần tư vấn</option></select><label for="f-package">Gói quan tâm</label><i></i></div>
        <p class="pick" hidden><span data-icon="calendar"></span><span class="pick__name"></span><b class="pick__price"></b></p>

        <div class="field"><input id="f-name" name="name" required autocomplete="name" placeholder=" " maxlength="80" /><label for="f-name">Họ tên *</label><i></i></div>
        <div class="field"><input id="f-phone" name="phone" required inputmode="tel" autocomplete="tel" placeholder=" " pattern="[0-9 +.]{9,15}" /><label for="f-phone">Số điện thoại *</label><i></i></div>
        <div class="field"><input id="f-email" name="email" type="email" autocomplete="email" placeholder=" " maxlength="120" /><label for="f-email">Email (không bắt buộc)</label><i></i></div>
        <div class="field"><input id="f-date" name="date" type="date" placeholder=" " /><label for="f-date">Ngày dự kiến</label><i></i></div>

        <fieldset class="form__group form__group--full">
          <legend>Liên hệ lại qua</legend>
          <div class="via">
            <label><input type="radio" name="via" value="Zalo" checked /><span data-icon="zalo"></span>Zalo</label>
            <label><input type="radio" name="via" value="Gọi điện" /><span data-icon="phone"></span>Gọi điện</label>
            <label><input type="radio" name="via" value="Email" /><span data-icon="messenger"></span>Email</label>
          </div>
        </fieldset>

        <div class="field field--full"><textarea id="f-msg" name="message" rows="3" placeholder=" " maxlength="2000"></textarea><label for="f-msg">Lời nhắn: địa điểm, phong cách bạn thích…</label><i></i></div>
        <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off" /></label></div>
        <input type="hidden" name="ts" /><input type="hidden" name="lang" />

        <button class="btn btn--solid form__send" type="submit"><span data-icon="shutter"></span><span class="form__send-t">Gửi yêu cầu</span></button>
        <p class="form__msg" role="status" aria-live="polite"></p>
        <p class="form__privacy">Thông tin chỉ dùng để liên hệ lại với bạn.</p>

        <div class="form__done" hidden>
          <span class="form__done-icon" data-icon="shutter"></span>
          <h3>Đã nhận!</h3>
          <p class="form__done-text"></p>
          <button class="btn form__again" type="button">Gửi yêu cầu khác</button>
        </div>
      </form>
    </section>
  </main>

<?php xh_part_footer(); ?>

  <div class="pfbox" hidden role="dialog" aria-modal="true" aria-label="Xem ảnh lớn">
    <div class="pfbox__top"><span class="pfbox__rec"></span><b class="pfbox__cat"></b><span class="pfbox__meta"></span><span class="pfbox__count"></span><button class="pfbox__close" aria-label="Đóng">×</button></div>
    <div class="pfbox__stage"><img alt="" /><div class="pfbox__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
    <button class="pfbox__prev" aria-label="Ảnh trước"><span data-icon="arrow"></span></button>
    <button class="pfbox__next" aria-label="Ảnh sau"><span data-icon="arrow"></span></button>
    <div class="pfbox__bottom"><div class="pfbox__strip"></div><a class="btn btn--book pfbox__book" data-l href="/#lien-he"><span data-icon="calendar"></span>Đặt lịch chụp</a></div>
  </div>
  <div class="reel-modal" hidden role="dialog" aria-modal="true" aria-label="Showreel">
    <video controls playsinline preload="none" src="/video/showreel.mp4"></video>
    <button class="reel-modal__close" aria-label="Đóng">×</button>
  </div>

  <?php xh_vite_js('src/main.js'); wp_footer(); ?>
</body>
</html>
