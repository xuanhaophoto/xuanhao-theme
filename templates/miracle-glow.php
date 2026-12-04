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
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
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
<body class="pf-page glw-page">
<?php xh_part_header('miracle-glow/', false); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="backdrop" aria-hidden="true"><svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg></div>
  <div class="glw-sky" aria-hidden="true"><i></i><i></i><i></i></div>

  <main class="glw" data-dark>
    <!-- Đầu trang: nút pha lê bên trái, ảnh bên phải; bấm nút = chạy hiệu ứng Miracle rồi so trước/sau -->
    <section class="glw-hero">
      <div class="glw-hero__text">
        <h1 aria-label="Miracle Glow"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></h1>
        <p class="glw-hero__sub">Một chạm,<br>ảnh đẹp lên ngay.</p>
      </div>
      <div class="glw-hero__act">
        <button type="button" class="glw-gem" aria-label="Bấm viên pha lê để làm đẹp ảnh">
          <canvas class="ce-gemfx ce-gemfx--sau" aria-hidden="true"></canvas><canvas class="ce-xt3d" aria-hidden="true"></canvas><canvas class="ce-gemfx ce-gemfx--truoc" aria-hidden="true"></canvas>
        </button>
        <p class="glw-hint"><span class="glw-hint__a">Bấm vào viên pha lê để thử</span><span class="glw-hint__b" hidden>Kéo thanh trên ảnh để so, bấm lần nữa để xem lại</span></p>
        <a class="glw-btn" data-l href="/chinh-anh/">Mở Miracle Glow</a>
      </div>
      <div class="glw-stage">
        <div class="glw-cmp glw-cmp--hero is-before">
          <img class="glw-cmp__after" data-img="p2945-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" />
          <img class="glw-cmp__before" data-img="p2945-truoc" alt="Ảnh gốc" width="1000" height="1500" />
          <i class="glw-cmp__line" aria-hidden="true"></i>
          <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
          <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
          <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
        </div>
        <p class="glw-credit">Ảnh minh hoạ do Xuân Hào hoàn thiện,<br>kết quả của nút Miracle có thể khác.</p>
      </div>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Đồng bộ cả bộ ảnh</p><h2 class="glw-h"><span class="glw-h__t">Một tông màu,</span><span class="glw-h__b">cho cả bộ ảnh</span></h2><p>Màu sáng và trong,<br>ảnh nào cũng đồng bộ.</p></header>
      <div class="glw-trio">
<?php foreach (['p3086', 'p3063', 'p3098'] as $p) : ?>
        <div class="glw-cmp">
          <img class="glw-cmp__after" data-img="<?php echo $p; ?>-sau" alt="Ảnh đã chỉnh" width="1000" height="1500" loading="lazy" />
          <img class="glw-cmp__before" data-img="<?php echo $p; ?>-truoc" alt="Ảnh gốc" width="1000" height="1500" loading="lazy" />
          <i class="glw-cmp__line" aria-hidden="true"></i>
          <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
          <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
          <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
        </div>
<?php endforeach; ?>
      </div>
    </section>

    <section class="glw-sec glw-split">
      <header class="glw-head"><p class="glw-eye">Làm đẹp da</p><h2 class="glw-h"><span class="glw-h__t">Da đẹp,</span><span class="glw-h__b">vẫn là bạn</span></h2><p>Làm mịn da, xoá mụn, chỉnh dáng và trang điểm.<br>Bạn quyết định chỉnh tới đâu.</p></header>
      <div class="glw-cmp glw-cmp--zoom">
        <img class="glw-cmp__after" data-img="p3143-sau" alt="Cận mặt sau khi chỉnh" width="1000" height="1500" loading="lazy" />
        <img class="glw-cmp__before" data-img="p3143-truoc" alt="Cận mặt ảnh gốc" width="1000" height="1500" loading="lazy" />
        <i class="glw-cmp__line" aria-hidden="true"></i>
        <input class="glw-cmp__range" type="range" min="0" max="1000" value="500" aria-label="Kéo để so sánh trước và sau" />
        <span class="glw-tag glw-tag--a"><canvas aria-hidden="true"></canvas><span>Trước</span></span>
        <span class="glw-tag glw-tag--b"><canvas aria-hidden="true"></canvas><span>Sau</span></span>
      </div>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Chỉnh màu</p><h2 class="glw-h"><span class="glw-h__t">Chỉnh màu,</span><span class="glw-h__b">theo gu riêng</span></h2><p>Ánh sáng, đường cong, trộn màu, kiểu màu có sẵn.<br>Ưng bộ nào thì lưu lại dùng tiếp.</p></header>
      <div class="glw-tabs" role="tablist" aria-label="Xem tính năng">
        <button type="button" role="tab" aria-selected="true" data-ui="ui-light">Ánh sáng</button>
        <button type="button" role="tab" aria-selected="false" data-ui="ui-color">Màu sắc</button>
        <button type="button" role="tab" aria-selected="false" data-ui="ui-blend">Kiểu màu</button>
      </div>
      <figure class="glw-shot"><img class="glw-ui" data-img="ui-light" alt="Màn hình chỉnh ảnh của Miracle Glow" width="1200" height="688" loading="lazy" /></figure>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Áp hàng loạt</p><h2 class="glw-h"><span class="glw-h__t">Làm một lần,</span><span class="glw-h__b">áp cho nhiều ảnh</span></h2><p>Chép hiệu ứng sang cả bộ,<br>rồi tải về một lượt.</p></header>
      <div class="glw-film">
<?php foreach (['p2945', 'p3086', 'p3063', 'p3098', 'p3143'] as $p) : ?>
        <img data-img="<?php echo $p; ?>-sau" alt="" width="1000" height="1500" loading="lazy" />
<?php endforeach; ?>
      </div>
    </section>

    <section class="glw-sec">
      <header class="glw-head"><p class="glw-eye">Ghép trước sau</p><h2 class="glw-h"><span class="glw-h__t">Trước và sau,</span><span class="glw-h__b">khoe ngay</span></h2><p>Ghép hai ảnh cạnh nhau,<br>đăng lên là thấy khác liền.</p></header>
      <figure class="glw-shot glw-shot--ghep"><img data-img="ghep" alt="Ảnh ghép trước và sau kiểu Miracle Glow" loading="lazy" /></figure>
    </section>

    <section class="glw-sec glw-end">
      <header class="glw-head"><p class="glw-eye">Riêng tư</p><h2 class="glw-h"><span class="glw-h__t">Ảnh của bạn,</span><span class="glw-h__b">ở lại trên máy</span></h2><p>Ảnh xử lý ngay trong trình duyệt,<br>không tải lên web.</p></header>
      <a class="glw-btn glw-btn--big" data-l href="/chinh-anh/">Mở Miracle Glow</a>
      <p class="glw-note">Bản thử nghiệm, kết quả ở mức cơ bản.</p>
    </section>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/miracle-glow.js'); wp_footer(); ?>
</body>
</html>
