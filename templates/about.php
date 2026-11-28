<?php /* Chuyển từ xuanhao-landing/about/index.html. Chữ tiếng Việt; EN/JA dịch tự động bằng i18n/*.json (inc/i18n.php). */ ?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Về mình · Xuân Hào</title>
  <meta name="description" content="Xuân Hào: 9 năm front-end, 7 năm cầm máy. Nhiếp ảnh, quay dựng và website, một người lo trọn câu chuyện của bạn." />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/about/" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="Về mình · Xuân Hào" />
  <meta property="og:description" content="Xuân Hào: 9 năm front-end, 7 năm cầm máy. Nhiếp ảnh, quay dựng và website, một người lo trọn câu chuyện của bạn." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/about/anh-goc-xuan-hao-1600.webp" />
  <meta property="og:url" content="https://xuanhaophoto.com/about/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/about/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/about/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/about/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/about/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/about.js'); wp_head(); ?>
</head>
<body class="ab-page">
<?php xh_part_header('about/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <!-- nền riêng trang About: vệt sáng ấm trôi chậm + lưới 1/3 khung ngắm + hạt phim (aboutpage.css · .xh-bg) -->
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>


  <main>
    <!-- 1. Mở đầu: ảnh lấy nét + khoá AF -->
    <section class="ab-hero">
      <div class="ab-hero__text">
        <p class="label ab-hero__label">VỀ MÌNH</p>
        <h1 class="ab-hero__name"><span>Xuân</span> <span>Hào</span></h1>
        <p class="ab-hero__roles">Nhiếp ảnh · Quay dựng · Website</p>
        <p class="sub ab-hero__line">Từ dòng code đến khung hình.</p>
        <a class="ab-hero__down" href="#cau-chuyen" aria-label="Cuộn xuống"><span data-icon="arrow-down"></span></a>
      </div>
      <figure class="ab-hero__photo">
        <div class="ab-hero__frame">
          <img src="/img/about/anh-goc-xuan-hao-800.webp" srcset="/img/about/anh-goc-xuan-hao-800.webp 800w, /img/about/anh-goc-xuan-hao-1600.webp 1600w" sizes="(max-width: 900px) 90vw, 40vw" alt="Quay phim bằng gimbal" width="800" height="1200" fetchpriority="high" />
          <div class="ab-hero__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="ab-hero__af af-point" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <p class="ab-hero__rec" aria-hidden="true"><span></span>REC</p>
        </div>
        <figcaption class="ab-hero__hud" aria-hidden="true"><span>XH STUDIO · 4K 25P</span><span class="ab-hero__lock">AF ●</span></figcaption>
      </figure>
    </section>

    <!-- 2. Câu chuyện: 3 chương xen kẽ ảnh trái/phải + câu tính cách. Cuộn bình thường, chữ hiện một lần (src/about.js · initStory) -->
    <section class="ab-story section" id="cau-chuyen">
      <header class="st-head">
        <p class="label">CÂU CHUYỆN</p>
        <p class="st-head__hello">Xin chào, mình là Hào.</p>
        <h2 class="st-head__title"><span>Một người</span> <span>viết code.</span> <span>cầm máy.</span> <span>kể chuyện.</span></h2>
      </header>

      <article class="st-ch">
        <figure class="st-ch__ph">
          <img src="/img/about/img-4874-800.webp" srcset="/img/about/img-4874-800.webp 800w, /img/about/img-4874-1600.webp 1600w" sizes="(max-width: 900px) 92vw, 42vw" alt="Chân dung Xuân Hào" width="800" height="1200" loading="lazy" />
          <span class="st-ch__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <figcaption class="st-ch__exif" aria-hidden="true"><b></b>ISO 160 · 1/125 · f/5 · 73mm</figcaption>
        </figure>
        <div class="st-ch__body">
          <p class="st-ch__tag">FRONT-END · 2017</p>
          <h3 class="st-ch__title"><span>9 năm viết code</span> <span class="st-acc">cho các công ty Nhật.</span></h3>
          <p class="st-ch__pixel"><span>Ở đó, lệch</span> <span class="st-px"><span>một pixel</span><em aria-hidden="true">1px</em></span> <span>cũng là lỗi.</span></p>
          <p class="st-ch__text">Thói quen ấy theo mình đến hôm nay: soát từng chi tiết trước khi giao.</p>
          <ul class="st-ch__skills"><li>HTML5</li><li>CSS3</li><li>jQuery</li><li>Responsive</li><li>Pixel-perfect</li><li>GSAP</li></ul>
        </div>
      </article>

      <article class="st-ch st-ch--rev">
        <figure class="st-ch__ph">
          <img src="/img/about/img-9812-800.webp" srcset="/img/about/img-9812-800.webp 800w, /img/about/img-9812-1600.webp 1600w" sizes="(max-width: 900px) 92vw, 42vw" alt="Chụp sự kiện với đèn flash" width="800" height="534" loading="lazy" />
          <span class="st-ch__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <figcaption class="st-ch__exif" aria-hidden="true"><b></b>ISO 800 · 1/60 · f/2.8 · 70mm</figcaption>
        </figure>
        <div class="st-ch__body">
          <p class="st-ch__tag">PHOTO · FILM · 2019</p>
          <h3 class="st-ch__title"><span>Rồi mình cầm máy ảnh,</span> <span>để giữ lại</span> <span class="st-acc">khoảnh khắc.</span></h3>
          <p class="st-ch__text">Cùng một sự chỉn chu, giờ đặt vào từng khung hình.</p>
          <ul class="st-ch__skills"><li>Chân dung.</li><li>Đám cưới.</li><li>Sự kiện.</li><li>Sản phẩm cho thương hiệu Amazon.</li></ul>
        </div>
      </article>

      <article class="st-ch">
        <figure class="st-ch__ph">
          <img src="/img/about/z7320185126304-4bc68976f-800.webp" srcset="/img/about/z7320185126304-4bc68976f-800.webp 800w, /img/about/z7320185126304-4bc68976f-1600.webp 1600w" sizes="(max-width: 900px) 92vw, 42vw" alt="Chụp sản phẩm trong studio" width="800" height="600" loading="lazy" />
          <span class="st-ch__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <figcaption class="st-ch__exif" aria-hidden="true"><b></b>XH STUDIO · PRODUCT</figcaption>
        </figure>
        <div class="st-ch__body">
          <p class="st-ch__tag">ALL-IN-ONE · TODAY</p>
          <h3 class="st-ch__title"><span>Một người.</span> <span class="st-acc">Lo trọn.</span></h3>
          <p class="st-ch__text">Có AI, trong đó có Claude Code, giúp mình làm nhanh hơn mà vẫn kỹ như cũ.</p>
          <ul class="st-ch__skills"><li>Ghi hình.</li><li>Hậu kỳ.</li><li>Website.</li><li>Claude Code</li></ul>
        </div>
      </article>

      <div class="st-me">
        <p class="st-me__line">Kỹ tính với từng chi tiết.</p>
        <p class="st-me__line st-acc">Nhẹ nhàng với từng con người.</p>
        <div class="st-sign">
          <span class="st-sign__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <p class="st-sign__word">Đó là mình.</p>
          <p class="st-sign__hud" aria-hidden="true"><span><b></b>AF LOCKED</span><span>XH STUDIO · SINCE 2017</span></p>
        </div>
      </div>
    </section>

    <!-- 3. Hành trình: đường thời gian dọc nối tiếp Câu chuyện, kết bằng con số (cuộn bình thường, hiện 1 lần · src/about.js · initJourney) -->
    <section class="ab-journey section" id="hanh-trinh">
      <header class="jr-head">
        <p class="label">HÀNH TRÌNH</p>
        <h2 class="jr-head__title">Mỗi năm, một khung phim.</h2>
        <p class="jr-head__lead">Từ dòng code đầu tiên đến chiếc máy hôm nay, đây là con đường mình đã đi.</p>
      </header>

      <ol class="jr">
        <li class="jr-step">
          <p class="jr-step__year">2017</p>
          <span class="jr-step__dot" aria-hidden="true"></span>
          <div class="jr-step__card">
            <div class="jr-step__ph jr-step__code" aria-hidden="true"><pre><code><b>&lt;section</b> class="story"<b>&gt;</b>
  <b>&lt;h1&gt;</b>Xin chào<b>&lt;/h1&gt;</b>
  <b>&lt;p&gt;</b>pixel-perfect<b>&lt;/p&gt;</b>
<b>&lt;/section&gt;</b><i></i></code></pre></div>
            <div class="jr-step__body">
              <p class="jr-step__gear">CODE · JAPAN</p>
              <h3 class="jr-step__title">Dòng code đầu tiên</h3>
              <p class="jr-step__text">Front-end cho các công ty Nhật. Học sự chỉn chu đến từng chi tiết.</p>
            </div>
          </div>
        </li>
        <li class="jr-step">
          <p class="jr-step__year">2019</p>
          <span class="jr-step__dot" aria-hidden="true"></span>
          <div class="jr-step__card">
            <figure class="jr-step__ph"><img src="/img/about/img-9381-800.webp" style="object-position: 50% 60%" alt="Ngồi thấp tìm góc chụp" width="800" height="1200" loading="lazy" /><span class="jr-step__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span></figure>
            <div class="jr-step__body">
              <p class="jr-step__gear">FIRST CAMERA</p>
              <h3 class="jr-step__title">Chiếc máy đầu tiên: Canon 700D</h3>
              <p class="jr-step__text">Bắt đầu cầm máy, chụp mọi thứ quanh mình và học ánh sáng mỗi ngày.</p>
            </div>
          </div>
        </li>
        <li class="jr-step">
          <p class="jr-step__year">2021</p>
          <span class="jr-step__dot" aria-hidden="true"></span>
          <div class="jr-step__card">
            <figure class="jr-step__ph"><img src="/img/about/img-9800-800.webp" style="object-position: 50% 56%" alt="Quỳ chụp giữa sự kiện" width="800" height="1200" loading="lazy" /><span class="jr-step__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span></figure>
            <div class="jr-step__body">
              <p class="jr-step__gear">WEDDING · EVENT · PORTRAIT</p>
              <h3 class="jr-step__title">Lên full-frame: Canon 6D Mark II</h3>
              <p class="jr-step__text">Sau hai năm làm nghề, nhận chụp cưới, sự kiện và chân dung chuyên nghiệp.</p>
            </div>
          </div>
        </li>
        <li class="jr-step">
          <p class="jr-step__year">2025</p>
          <span class="jr-step__dot" aria-hidden="true"></span>
          <div class="jr-step__card">
            <figure class="jr-step__ph"><img src="/img/about/img-9545-800.webp" style="object-position: 50% 56%" alt="Quay phim bằng gimbal" width="800" height="1200" loading="lazy" /><span class="jr-step__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span></figure>
            <div class="jr-step__body">
              <p class="jr-step__gear">PHOTO + FILM · 4K</p>
              <h3 class="jr-step__title">Canon EOS R6 Mark II</h3>
              <p class="jr-step__text">Chụp và quay trên cùng một máy: phim sự kiện, sản phẩm thương mại, nội thất.</p>
            </div>
          </div>
        </li>
        <li class="jr-step jr-step--now">
          <p class="jr-step__year">Hôm nay</p>
          <span class="jr-step__dot" aria-hidden="true"></span>
          <div class="jr-step__card">
            <figure class="jr-step__ph"><img src="/img/about/img-9848-800.webp" style="object-position: 50% 60%" alt="Quay sân khấu sự kiện" width="800" height="1200" loading="lazy" /><span class="jr-step__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span></figure>
            <div class="jr-step__body">
              <p class="jr-step__gear">ALL-IN-ONE</p>
              <h3 class="jr-step__title">Ảnh · Phim · Web</h3>
              <p class="jr-step__text">Một người lo trọn, có AI hỗ trợ, để câu chuyện của bạn nhất quán từ đầu đến cuối.</p>
            </div>
          </div>
        </li>
      </ol>

      <!-- 4. Con số: tổng kết của hành trình, dạng màn hình thông số máy ảnh -->
      <div class="jr-sum">
        <p class="jr-sum__lead">Và sau chặng đường ấy:</p>
        <div class="jr-lcd">
          <span class="jr-lcd__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <p class="jr-lcd__top" aria-hidden="true"><span><b></b>REC</span><span>XH STUDIO · 2017 → TODAY</span></p>
          <ul class="ab-stats">
            <li><b data-count="9">9</b><sup>+</sup><span>năm front-end</span></li>
            <li><b data-count="7">7</b><sup>+</sup><span>năm cầm máy</span></li>
            <li><b data-count="117">117</b><sup>+</sup><span>khách hàng &amp; đối tác</span></li>
            <li><b data-count="500">500</b><sup>+</sup><span>dự án website</span></li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 5. Túi đồ nghề -->
    <section class="ab-gear section" id="do-nghe" data-dark>
      <div class="ab-gear__bg" aria-hidden="true"><i class="ab-gear__mat"></i><i class="ab-gear__light"></i><i class="ab-gear__scan"></i></div>
      <div class="sec-head">
        <p class="label">TÚI ĐỒ NGHỀ</p>
        <h2 class="h2">Đồ nghề mình tin dùng.</h2>
        <p class="sub">Mỗi món một vai, chọn đúng cho từng câu chuyện.</p>
      </div>

      <div class="ab-kit">
        <p class="ab-kit__group"><span>01</span>Thân máy</p>
        <article class="ab-item ab-item--hero" data-shape="body">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon EOS R6 Mark II</h3>
          <p class="ab-item__spec">Full-frame 24.2MP · 4K 60p</p>
          <p class="ab-item__role">Máy chính cho cả chụp và quay</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>

        <article class="ab-item ab-item--hero" data-shape="body">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon EOS 6D Mark II</h3>
          <p class="ab-item__spec">Full-frame 26.2MP · Máy dự phòng</p>
          <p class="ab-item__role">Luôn sẵn sàng trong túi, show nào cũng có hai máy</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>

        <p class="ab-kit__group"><span>02</span>Ống kính</p>
        <article class="ab-item" data-shape="lens" data-len="1.15" data-front="1.25">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon 16-35mm f/4L IS</h3>
          <p class="ab-item__spec">Góc rộng · chống rung</p>
          <p class="ab-item__role">Nội thất, kiến trúc, toàn cảnh sự kiện</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="lens" data-len="1.05" data-front="1.1">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Sigma 35mm f/1.4 Art</h3>
          <p class="ab-item__spec">Khẩu lớn f/1.4</p>
          <p class="ab-item__role">Phóng sự, đời thường, hậu trường</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="lens" data-len="0.45" data-front="0.85">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon 50mm f/1.8 STM</h3>
          <p class="ab-item__spec">Nhỏ gọn · lấy nét êm</p>
          <p class="ab-item__role">Mang theo mọi lúc, chân dung nhanh</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="lens" data-len="1.2" data-front="0.95">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Sigma 70mm f/2.8 Macro Art</h3>
          <p class="ab-item__spec">Macro tỉ lệ 1:1</p>
          <p class="ab-item__role">Trang sức, sản phẩm, chi tiết món ăn</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="lens" data-len="0.7" data-front="1">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon 85mm f/1.8 USM</h3>
          <p class="ab-item__spec">Chân dung · xoá phông mềm</p>
          <p class="ab-item__role">Chân dung, trẻ em</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="lens" data-len="2" data-front="1.2">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Canon 70-200mm f/2.8L</h3>
          <p class="ab-item__spec">Tele · nén hậu cảnh</p>
          <p class="ab-item__role">Cưới, sự kiện, sân khấu, chân dung</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>

        <div class="ab-kit__pair">
        <div class="ab-kit__sub">
        <p class="ab-kit__group"><span>03</span>Gimbal</p>
        <article class="ab-item" data-shape="gimbal">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Ronin RS 5</h3>
          <p class="ab-item__spec">Gimbal 3 trục</p>
          <p class="ab-item__role">Máy và ống kính lớn, cảnh quay mượt</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="gimbal" data-small="1">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Zhiyun Weebill S</h3>
          <p class="ab-item__spec">Gimbal 3 trục · gọn nhẹ</p>
          <p class="ab-item__role">Di chuyển nhanh, không gian hẹp</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        </div>
        <div class="ab-kit__sub">
        <p class="ab-kit__group"><span>04</span>Ánh sáng</p>
        <article class="ab-item" data-shape="flash">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Godox V860III</h3>
          <p class="ab-item__spec">Đèn flash rời · pin sạc</p>
          <p class="ab-item__role">Sự kiện, cưới, chân dung ngoài trời</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        <article class="ab-item" data-shape="strobe">
          <div class="ab-item__draw"></div>
          <h3 class="ab-item__name">Godox DP600III-V</h3>
          <p class="ab-item__spec">Đèn studio 600Ws</p>
          <p class="ab-item__role">Sản phẩm, chân dung studio</p>
          <span class="ab-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        </article>
        </div>
        </div>
        <p class="ab-kit__note">Cùng nhiều đèn flash, tản sáng và phụ kiện studio khác.</p>
      </div>
    </section>

    <!-- 6. Khách hàng -->
    <section class="ab-clients section">
      <div class="sec-head">
        <p class="label">KHÁCH HÀNG &amp; ĐỐI TÁC</p>
        <h2 class="h2">Những cái tên đã tin mình.</h2>
      </div>
      <div class="ab-marquee" aria-label="Danh sách khách hàng">
        <div class="ab-marquee__row"><ul><li>Amazon</li><li>Bún Bò Nam Giao</li><li>HouseLabels</li><li>CHADA Thái</li></ul></div>
        <div class="ab-marquee__row ab-marquee__row--rev"><ul><li>HanaCrystal</li><li>Uncle Jax</li><li>MDstore</li><li>MyHong Fitness</li></ul></div>
      </div>
      <p class="ab-clients__cats">Thương hiệu trên Amazon · Nhà hàng · Trang sức · Thể hình · Cưới &amp; gia đình</p>
    </section>

    <!-- 7. Liên hệ -->
    <section class="ab-cta section">
      <div class="ab-cta__vf" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="label">CÙNG LÀM VIỆC</p>
      <h2 class="ab-cta__title">Cùng kể câu chuyện của bạn.</h2>
      <p class="sub">Ảnh, phim hay website, mình lắng nghe trước rồi mới bấm máy.</p>
      <div class="ab-cta__btns">
        <a class="btn btn--solid" data-l href="/dat-lich/"><span data-icon="calendar"></span>Đặt lịch</a>
        <a class="btn" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
      </div>
      <a class="link-arrow" data-l href="/portfolio/">Xem Portfolio<span data-icon="arrow"></span></a>
    </section>
  </main>

<?php xh_part_footer(); ?>

  <?php xh_vite_js('src/about.js'); wp_footer(); ?>
</body>
</html>
