<?php /* Trang game: /game/ (+ /en/, /ja/) — toàn màn hình, không dùng menu web; trong game có lối về trang chủ. */
$desc = 'Chơi game chém đá quý online miễn phí trên điện thoại và máy tính, không cần cài. 25 màn hành trình, chọn phép, đấu trùm.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Vũ Điệu Pha Lê · Game chém đá quý online · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#0b0716" /><!-- theme-color = màu nền -->
  <meta name="apple-mobile-web-app-capable" content="yes" /><!-- thêm vào Màn hình chính thì mở toàn màn hình -->
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Pha Lê" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/game/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Vũ Điệu Pha Lê · Game chém đá quý online · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og-game.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/game/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/game/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/game/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/game/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/game/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json"><?php echo wp_json_encode(['@context' => 'https://schema.org', '@type' => ['VideoGame', 'WebApplication'], 'name' => 'Vũ Điệu Pha Lê', 'url' => 'https://xuanhaophoto.com/game/', 'image' => 'https://xuanhaophoto.com/img/og-game.jpg',
    'description' => $desc, 'genre' => 'Arcade', 'gamePlatform' => ['Web browser'], 'operatingSystem' => 'Any', 'applicationCategory' => 'GameApplication', 'playMode' => 'SinglePlayer', 'inLanguage' => 'vi', 'isAccessibleForFree' => true,
    'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'VND'], 'author' => ['@type' => 'Person', 'name' => 'Xuân Hào', 'url' => 'https://xuanhaophoto.com/about/']], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG); ?></script>
  <style>body{margin:0;background:#0b0716}.gm-seo{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;color:#f4efff;font-family:'Manrope Variable',sans-serif}.gm-seo h1{margin:0;font-size:34px;font-weight:600}.gm-seo p{margin:0;font-size:14px;line-height:1.7;opacity:.72;max-width:420px}.gm-seo a{color:inherit;font-size:13px}</style>
  <?php xh_vite_css('src/game.js'); wp_head(); ?>
</head>
<body>
  <div id="game"><!-- chữ có sẵn cho Google và lúc đang tải; game chạy lên thì thay chỗ này -->
    <div class="gm-seo">
      <h1>Vũ Điệu Pha Lê</h1>
      <p>Game chém đá quý online miễn phí</p>
      <p>Vuốt ngang qua đá để chém.<br>25 màn hành trình, chọn phép, đấu trùm.</p>
      <a data-l href="/">Về trang chủ Xuân Hào</a>
    </div>
  </div>
  <?php xh_vite_js('src/game.js'); wp_footer(); ?>
</body>
</html>
