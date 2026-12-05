<?php /* Trang game: /game/ (+ /en/, /ja/) — toàn màn hình, không dùng menu web; trong game có lối về trang chủ. */
$desc = 'Vũ Điệu Pha Lê: game chém đá quý chơi ngay trên trình duyệt. 25 màn hành trình, chọn phép, đấu trùm.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Vũ Điệu Pha Lê · Game · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#0b0716" /><!-- theme-color = màu nền -->
  <meta name="apple-mobile-web-app-capable" content="yes" /><!-- thêm vào Màn hình chính thì mở toàn màn hình -->
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Pha Lê" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/game/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Vũ Điệu Pha Lê · Game · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/game/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/game/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/game/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/game/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/game/" />
  <meta name="twitter:card" content="summary_large_image" />
  <style>body{margin:0;background:#0b0716}</style>
  <?php xh_vite_css('src/game.js'); wp_head(); ?>
</head>
<body>
  <div id="game"></div>
  <?php xh_vite_js('src/game.js'); wp_footer(); ?>
</body>
</html>
