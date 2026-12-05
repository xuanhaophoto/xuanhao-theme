<?php /* Trang giới thiệu Miracle Glow: /miracle-glow/ (+ /en/, /ja/). Hướng A anh duyệt 4.12: nút pha lê Miracle ngay đầu trang, bấm là chạy đúng hiệu ứng trong app. Ảnh ở src/assets/glow/ (Vite đóng gói). */
$desc = 'Miracle Glow: chỉnh ảnh chân dung một chạm ngay trên trình duyệt. Làm đẹp da, chỉnh màu, ghép ảnh trước sau, ảnh không tải lên web.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Miracle Glow · Chỉnh ảnh một chạm · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#0b0818" /><!-- trang nền tối: theme-color = màu nền -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/miracle-glow/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Miracle Glow · Chỉnh ảnh một chạm · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og-glow-2.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/miracle-glow/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/miracle-glow/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/miracle-glow/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/miracle-glow/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/miracle-glow/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/miracle-glow.js'); wp_head(); ?>
</head>
<body class="pf-page glw-page has-glwbar">
<?php xh_part_header('miracle-glow/', false); /* menu web Xuân Hào được ẩn trên trang này (CSS .glw-page), thay bằng thanh Glow nhỏ bên dưới — 6.12 */ ?>
  <!-- màn chờ kiểu Glow (mẫu 2 anh chọn 6.12): thay logo XH khi mở trang; curtain.js chạy % và mờ đi lúc tách màn -->
  <div class="loader__glow" aria-hidden="true"><i class="loader__flash"></i><i class="loader__iris"></i><span class="lg-word"><span class="lg-m">Miracle</span><span class="lg-g">Glow<img class="lg-star" src="/img/glow-stone.png" alt="" width="160" height="160"></span></span><i class="loader__gbar"><b></b></i><span class="loader__pct"><span>ĐANG TẢI</span> · <em>0</em>%</span></div>
  <nav class="glw-bar" aria-label="Miracle Glow">
    <a class="glw-bar__back" data-l href="/"><span aria-hidden="true">←</span> <span>Về Xuân Hào</span></a>
    <a class="glw-bar__mark" href="#" aria-label="Về đầu trang"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></a>
    <a class="glw-bar__open" data-l href="/chinh-anh/">Mở app</a>
  </nav>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="backdrop" aria-hidden="true"><svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg></div>
  <div class="glw-sky" aria-hidden="true"><i></i><i></i><i></i></div>

  <main class="glw" data-dark>
    <!-- Đầu trang: nút pha lê bên trái, ảnh bên phải; bấm nút = chạy hiệu ứng Miracle rồi so trước/sau -->
    <section class="glw-hero">
      <div class="glw-hero__text">
        <h1 aria-label="Miracle Glow"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></h1>
        <p class="glw-hero__sub">Một chạm,<br>ảnh đẹp lên ngay.</p>
        <p class="glw-hero__intro">Phần mềm chỉnh ảnh nhanh, ở mức cơ bản.<br><b>Do Xuân Hào tự nghiên cứu và phát triển.</b><br>Ảnh xử lý ngay trên máy, không tải lên web.</p>
      </div>
      <div class="glw-hero__act">
        <p class="glw-call" aria-live="polite"><span class="glw-hint__a">Chạm vào viên pha lê</span><span class="glw-hint__b" hidden>Kéo thanh trên ảnh để so</span></p>
        <div class="glw-gemwrap"><i class="glw-ripple" aria-hidden="true"></i><i class="glw-ripple" aria-hidden="true"></i><i class="glw-ripple" aria-hidden="true"></i>
          <button type="button" class="glw-gem" aria-label="Bấm viên pha lê để làm đẹp ảnh">
            <canvas class="ce-gemfx ce-gemfx--sau" aria-hidden="true"></canvas><canvas class="ce-xt3d" aria-hidden="true"></canvas><canvas class="ce-gemfx ce-gemfx--truoc" aria-hidden="true"></canvas>
          </button>
        </div>
        <a class="glw-btn" data-l href="/chinh-anh/">Mở Miracle Glow</a>
      </div>
      <div class="glw-stage">
        <div class="glw-fr">
          <div class="glw-cmp glw-cmp--hero is-before">
            <img class="glw-cmp__after" data-img="p2945-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" />
            <img class="glw-cmp__before" data-img="p2945-truoc" alt="Ảnh gốc" width="1000" height="1500" />
            <i class="glw-cmp__line" aria-hidden="true"></i>
            <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
            <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
            <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
          </div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
        <p class="glw-credit">Ảnh minh hoạ do Xuân Hào hoàn thiện,<br>kết quả của nút Miracle có thể khác.</p>
      </div>
    </section>

    <!-- Da: cảnh phim theo cuộn — zoom cận da, vệt sáng pha lê quét qua đổi sang ảnh đã chỉnh -->
    <section class="glw-sec glw-skin">
      <header class="glw-head"><p class="glw-eye">Làm đẹp da</p><h2 class="glw-h"><span class="glw-h__t">Da đẹp,</span><span class="glw-h__b">vẫn là bạn</span></h2><p>Da mịn mà vẫn còn chân lông,<br>không bệt, không giả.</p></header>
      <div class="glw-cine">
        <div class="glw-fr glw-cine__fr">
          <div class="glw-cine__box">
            <div class="glw-cine__cam">
              <img class="glw-cine__a" data-img="p3090-truoc" alt="Cận mặt ảnh gốc" width="2000" height="3000" loading="lazy" />
              <img class="glw-cine__b" data-img="p3090-sau" alt="Cận mặt sau khi chỉnh" width="2000" height="3000" loading="lazy" />
            </div>
            <i class="glw-cine__line" aria-hidden="true"><i class="glw-cine__st glw-cine__st--1"></i><i class="glw-cine__st glw-cine__st--2"></i><i class="glw-cine__st glw-cine__st--3"></i></i>
          </div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
        <div class="glw-cine__side">
          <ol class="glw-cine__caps"><li><span class="glw-cine__big">Nhìn thật gần,</span><span class="glw-cine__small">từng lỗ chân lông.</span></li><li><span class="glw-cine__big">Xoá mụn,</span><span class="glw-cine__small">vết thâm mờ dần.</span></li><li><span class="glw-cine__big">Mịn da,</span><span class="glw-cine__small">vẫn giữ chân lông.</span></li><li><span class="glw-cine__big">Đều màu,</span><span class="glw-cine__small">da sáng trong tự nhiên.</span></li></ol>
          <div class="glw-cine__dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Đồng bộ cả bộ ảnh</p><h2 class="glw-h"><span class="glw-h__t">Một tông màu,</span><span class="glw-h__b">cho cả bộ ảnh</span></h2><p>Màu sáng và trong,<br>ảnh nào cũng đồng bộ.</p></header>
      <div class="glw-trio">
        <div class="glw-fr">
          <div class="glw-cmp">
            <img class="glw-cmp__after" data-img="p2958-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" loading="lazy" />
            <img class="glw-cmp__before" data-img="p2958-truoc" alt="Ảnh gốc" width="1000" height="1500" loading="lazy" />
            <i class="glw-cmp__line" aria-hidden="true"></i>
            <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
            <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
            <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
          </div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
        <div class="glw-fr">
          <div class="glw-cmp">
            <img class="glw-cmp__after" data-img="p3075-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" loading="lazy" />
            <img class="glw-cmp__before" data-img="p3075-truoc" alt="Ảnh gốc" width="1000" height="1500" loading="lazy" />
            <i class="glw-cmp__line" aria-hidden="true"></i>
            <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
            <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
            <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
          </div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
        <div class="glw-fr">
          <div class="glw-cmp">
            <img class="glw-cmp__after" data-img="p3098-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" loading="lazy" />
            <img class="glw-cmp__before" data-img="p3098-truoc" alt="Ảnh gốc" width="1000" height="1500" loading="lazy" />
            <i class="glw-cmp__line" aria-hidden="true"></i>
            <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
            <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
            <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
          </div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
      </div>
    </section>

    <!-- Chỉnh màu: thử trực tiếp, kiểu màu có sẵn tự chạy cho xem -->
    <section class="glw-sec glw-color">
      <header class="glw-head"><p class="glw-eye">Chỉnh màu</p><h2 class="glw-h"><span class="glw-h__t">Chỉnh màu,</span><span class="glw-h__b">theo gu riêng</span></h2><p>Bấm thử một kiểu màu,<br>hoặc tự kéo từng thanh.</p></header>
      <div class="glw-looks" role="group" aria-label="Kiểu màu"><button type="button" data-look="goc" aria-pressed="true">Gốc</button><button type="button" data-look="trong" aria-pressed="false">Trong trẻo</button><button type="button" data-look="am" aria-pressed="false">Nắng ấm</button><button type="button" data-look="phim" aria-pressed="false">Phim cũ</button><button type="button" data-look="lanh" aria-pressed="false">Lạnh</button><button type="button" data-look="dam" aria-pressed="false">Đậm đà</button></div>
      <div class="glw-color__row">
        <div class="glw-fr">
          <div class="glw-lab"><img data-img="p3143-sau" alt="Ảnh thử chỉnh màu" width="1000" height="1500" loading="lazy" /><i class="glw-lab__temp" aria-hidden="true"></i></div>
          <i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i>
        </div>
        <div class="glw-panel"><label class="glw-sl glw-sl--sang"><span class="glw-sl__n">Sáng</span><output>0</output><input type="range" min="-100" max="100" value="0" data-k="sang" /></label><label class="glw-sl glw-sl--tuong"><span class="glw-sl__n">Tương phản</span><output>0</output><input type="range" min="-100" max="100" value="0" data-k="tuong" /></label><label class="glw-sl glw-sl--nhiet"><span class="glw-sl__n">Nhiệt độ</span><output>0</output><input type="range" min="-100" max="100" value="0" data-k="nhiet" /></label><label class="glw-sl glw-sl--ruc"><span class="glw-sl__n">Độ rực</span><output>0</output><input type="range" min="-100" max="100" value="0" data-k="ruc" /></label><label class="glw-sl glw-sl--sac"><span class="glw-sl__n">Sắc màu</span><output>0</output><input type="range" min="-100" max="100" value="0" data-k="sac" /></label>
          <p class="glw-panel__note">Trong app còn đường cong,<br>trộn màu và lưu kiểu màu riêng.</p>
        </div>
      </div>
    </section>

    <!-- Bộ đá (6.12): 11 viên theo 11 tab của app, mở sẵn hết, không cần rê / bấm -->
    <section class="glw-sec glw-gems">
      <header class="glw-head"><p class="glw-eye">Bộ đá</p><h2 class="glw-h"><span class="glw-h__t">Mười một viên đá,</span><span class="glw-h__b">mười một điều nhỏ</span></h2><p>Không có phép thuật thật đâu.<br>Mỗi viên chỉ giữ một việc, để bạn nhớ đường.</p></header>
      <ul class="glw-gemset">
        <li data-gem="quick"><canvas aria-hidden="true"></canvas><h3>Tím thạch anh</h3><p class="glw-gemset__tab">Miracle</p><p class="glw-gemset__say">Viên đá chủ.<br>Chạm một lần, ảnh tự sáng.</p></li>
        <li data-gem="blend"><canvas aria-hidden="true"></canvas><h3>Cam hoàng hôn</h3><p class="glw-gemset__tab">Kiểu màu</p><p class="glw-gemset__say">Giữ màu giờ vàng cho tấm ảnh.</p></li>
        <li data-gem="crop"><canvas aria-hidden="true"></canvas><h3>Đen huyền</h3><p class="glw-gemset__tab">Cắt ảnh</p><p class="glw-gemset__say">Bỏ đi những gì thừa.</p></li>
        <li data-gem="skin"><canvas aria-hidden="true"></canvas><h3>Lục bảo</h3><p class="glw-gemset__tab">Làn da</p><p class="glw-gemset__say">Làm dịu làn da,<br>vẫn giữ nét thật.</p></li>
        <li data-gem="face"><canvas aria-hidden="true"></canvas><h3>Sapphire</h3><p class="glw-gemset__tab">Mặt &amp; Dáng</p><p class="glw-gemset__say">Chỉnh khẽ thôi,<br>vẫn là chính bạn.</p></li>
        <li data-gem="makeup"><canvas aria-hidden="true"></canvas><h3>Hồng ngọc</h3><p class="glw-gemset__tab">Trang điểm</p><p class="glw-gemset__say">Thêm chút sắc cho môi và má.</p></li>
        <li data-gem="light"><canvas aria-hidden="true"></canvas><h3>Hoàng kim</h3><p class="glw-gemset__tab">Ánh sáng</p><p class="glw-gemset__say">Gom nắng về đúng chỗ.</p></li>
        <li data-gem="curve"><canvas aria-hidden="true"></canvas><h3>Ngọc lam</h3><p class="glw-gemset__tab">Đường cong</p><p class="glw-gemset__say">Uốn sáng tối mềm như sóng.</p></li>
        <li data-gem="color"><canvas aria-hidden="true"></canvas><h3>Cánh sen</h3><p class="glw-gemset__tab">Màu sắc</p><p class="glw-gemset__say">Đánh thức những màu đang ngủ.</p></li>
        <li data-gem="detail"><canvas aria-hidden="true"></canvas><h3>Kim cương</h3><p class="glw-gemset__tab">Chi tiết</p><p class="glw-gemset__say">Rõ từng sợi tóc, từng ánh mắt.</p></li>
        <li data-gem="collage"><canvas aria-hidden="true"></canvas><h3>Xanh cốm</h3><p class="glw-gemset__tab">Ghép ảnh</p><p class="glw-gemset__say">Đặt trước và sau cạnh nhau.</p></li>
      </ul>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Áp hàng loạt</p><h2 class="glw-h"><span class="glw-h__t">Làm một lần,</span><span class="glw-h__b">áp cho nhiều ảnh</span></h2><p>Chép hiệu ứng sang cả bộ,<br>rồi tải về một lượt.</p></header>
      <div class="glw-film">
<?php foreach (['p2945', 'p2958', 'p3075', 'p3090', 'p3098', 'p3143'] as $p) : ?>
        <span class="glw-fr glw-fr--s"><img data-img="<?php echo $p; ?>-sau" alt="" width="1000" height="1500" loading="lazy" /></span>
<?php endforeach; ?>
      </div>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Ghép trước sau</p><h2 class="glw-h"><span class="glw-h__t">Trước và sau,</span><span class="glw-h__b">khoe ngay</span></h2><p>Ghép hai ảnh cạnh nhau,<br>đăng lên là thấy khác liền.</p></header>
      <div class="glw-fr glw-fr--ghep"><figure class="glw-shot glw-shot--ghep"><img data-img="ghep" alt="Ảnh ghép trước và sau kiểu Miracle Glow" width="1400" height="1049" loading="lazy" /></figure><i class="glw-fr__x glw-fr__x--a" aria-hidden="true"></i><i class="glw-fr__x glw-fr__x--b" aria-hidden="true"></i></div>
    </section>

    <!-- Kết trang (6.12, gộp Riêng tư + Miễn phí): một tiêu đề, 4 thẻ pha lê, một nút -->
    <section class="glw-sec glw-end glw-free">
      <header class="glw-head"><p class="glw-eye">Dùng ngay</p><h2 class="glw-h"><span class="glw-h__t">Miễn phí và riêng tư,</span><span class="glw-h__b">ngay trên máy bạn</span></h2></header>
      <ul class="glw-perks">
        <li><i aria-hidden="true"></i><b>Miễn phí</b><span>Đang thử nghiệm,<br>mọi tính năng đều miễn phí.</span></li>
        <li><i aria-hidden="true"></i><b>Riêng tư</b><span>Ảnh xử lý ngay trong trình duyệt,<br>không tải lên web.</span></li>
        <li><i aria-hidden="true"></i><b>Không cần đăng ký</b><span>Mở trình duyệt là dùng được.</span></li>
        <li><i aria-hidden="true"></i><b>Mọi thiết bị</b><span>Dùng trên điện thoại và máy tính.</span></li>
      </ul>
      <a class="glw-btn glw-btn--big" data-l href="/chinh-anh/">Dùng miễn phí ngay</a>
      <p class="glw-note">Bản thử nghiệm, kết quả ở mức cơ bản.</p>
    </section>
  </main>

<?php xh_part_footer(); ?>
  <footer class="glw-foot">
    <a class="glw-bar__back" data-l href="/"><span aria-hidden="true">←</span> <span>Về Xuân Hào</span></a>
    <nav class="glw-foot__lang" aria-label="Ngôn ngữ"><a href="/miracle-glow/" hreflang="vi" lang="vi">VI</a><a href="/en/miracle-glow/" hreflang="en" lang="en">EN</a><a href="/ja/miracle-glow/" hreflang="ja" lang="ja">JP</a></nav>
    <p class="glw-foot__copy">© 2026 Xuân Hào · Miracle Glow</p>
  </footer>
  <?php xh_vite_js('src/miracle-glow.js'); wp_footer(); ?>
</body>
</html>
