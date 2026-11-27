<?php /* Chuyển từ xuanhao-landing/404.html. Chữ tiếng Việt; EN/JA dịch tự động bằng i18n/*.json (inc/i18n.php). */ ?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Không tìm thấy trang · Xuân Hào</title>
  <meta name="description" content="Trang bạn tìm không còn hoặc đã đổi địa chỉ." />
  <meta name="robots" content="noindex" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/notfound.js'); wp_head(); ?>
</head>
<body>
<?php xh_part_header('', false); ?>

  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="nf">
    <!-- Màn LCD máy ảnh: số 404 mất nét, điểm AF đi tìm rồi báo không lấy được nét -->
    <figure class="nf__lcd" aria-hidden="true">
      <div class="nf__hud nf__hud--top"><span><b class="nf__rec"></b>PLAY</span><span>IMG_0404.JPG</span></div>
      <p class="nf__num">404</p>
      <span class="nf__af"><i></i><i></i><i></i><i></i></span>
      <span class="nf__vf"><i></i><i></i><i></i><i></i></span>
      <div class="nf__hud nf__hud--bot"><span class="nf__err">AF ✕</span><span>ISO 404 · 1/404 · f/4.04</span></div>
    </figure>

    <div class="nf__text">
      <p class="label">LỖI 404 · KHÔNG CÓ ẢNH</p>
      <h1 class="nf__title">Khung hình này <span class="st-acc">không có trên thẻ nhớ.</span></h1>
      <p class="nf__sub">Có thể đường dẫn đã cũ (web vừa được làm mới) hoặc bị gõ nhầm. Mời bạn xem những khung hình đang có nhé.</p>
      <div class="nf__actions">
        <a class="btn btn--solid" href="/">Về trang chủ</a>
        <a class="btn" href="/portfolio/">Xem Portfolio</a>
      </div>
      <a class="link-arrow nf__book" href="/#lien-he">Hoặc đặt lịch chụp<span data-icon="arrow"></span></a>
      <p class="nf__other" lang="en">Page not found · <span lang="ja">ページが見つかりません</span> — <a href="/en/">English</a> · <a href="/ja/">日本語</a></p>
    </div>
  </main>

<?php xh_part_footer(); ?>

  <?php xh_vite_js('src/notfound.js'); wp_footer(); ?>
</body>
</html>
