<?php /* Trang Chỉnh ảnh cho thành viên: /chinh-anh/. Ảnh xử lý ngay trên máy khách bằng WebGL (src/core/photoeditor.js), không tải lên web.
   Có: làm đẹp nhanh (kiểu có sẵn + tự chỉnh sáng), làn da kiểu Portraiture, khuôn mặt tự động (MediaPipe), trang điểm, ánh sáng, màu, chi tiết,
   so sánh trước/sau, hoàn tác/làm lại. Chỉ tiếng Việt, không cho Google lập chỉ mục. Khoá cho thành viên: làm ở bước đăng ký / đăng nhập.
   Mỗi thanh: [khoá, tên, min, max, bước, nhóm thuộc tính, mặc định]; 'k' = tham số shader (photoeditor), 'f' = chỉnh khuôn mặt tự động (facefx). */
$groups = [
  ['quick', 'Làm đẹp Miracle', []],
  ['blend', 'Kiểu màu nhanh', []],
  ['crop', 'Cắt ảnh', []],
  ['skin', 'Làn da', []],
  ['face', 'Mặt & Vóc dáng', []],
  // Trang điểm chia 5 phần (dòng '#' = tiêu đề phần); phần nào cũng có thanh Độ toả để mép mềm khi vùng nhận diện lệch chút
  ['makeup', 'Trang điểm', [['#', 'Môi', 0, 0, 0, '', 0], ['lips', 'Son môi', 0, 1, 0.01, 'k', 0], ['lipSoft', 'Độ toả son', 0, 1, 0.01, 'k', 0.3], ['#', 'Răng', 0, 0, 0, '', 0], ['teeth', 'Trắng răng (khử ố vàng)', 0, 1, 0.01, 'k', 0], ['teethB', 'Sáng răng', 0, 1, 0.01, 'k', 0], ['teethSoft', 'Độ toả răng', 0, 1, 0.01, 'k', 0.3], ['#', 'Mắt', 0, 0, 0, '', 0], ['eyes', 'Sáng mắt', 0, 1, 0.01, 'k', 0], ['lid', 'Phấn mắt', 0, 1, 0.01, 'k', 0], ['eyeSoft', 'Độ toả mắt', 0, 1, 0.01, 'k', 0.3], ['#', 'Chân mày', 0, 0, 0, '', 0], ['brow', 'Tô chân mày', 0, 1, 0.01, 'k', 0], ['browSoft', 'Độ toả chân mày', 0, 1, 0.01, 'k', 0.3], ['#', 'Má hồng', 0, 0, 0, '', 0], ['blush', 'Má hồng', 0, 1, 0.01, 'k', 0], ['blushSoft', 'Độ toả má', 0, 1, 0.01, 'k', 0.5]]],
  ['light', 'Ánh sáng', [['#', 'Cân bằng trắng', 0, 0, 0, '', 0], ['temp', 'Nhiệt độ màu', -1, 1, 0.01, 'k', 0], ['tint', 'Sắc xanh – hồng', -1, 1, 0.01, 'k', 0], ['#', 'Ánh sáng', 0, 0, 0, '', 0], ['exposure', 'Độ sáng', -5, 5, 0.01, 'k', 0], ['contrast', 'Tương phản', -1, 1, 0.01, 'k', 0], ['highlights', 'Vùng sáng', -1, 1, 0.01, 'k', 0], ['shadows', 'Vùng tối', -1, 1, 0.01, 'k', 0], ['whites', 'Màu trắng', -1, 1, 0.01, 'k', 0], ['blacks', 'Màu đen', -1, 1, 0.01, 'k', 0], ['mids', 'Vùng trung tính', -1, 1, 0.01, 'k', 0]]],
  ['curve', 'Đường cong', []],
  ['color', 'Màu sắc', [['sat', 'Bão hoà', -1, 1, 0.01, 'k', 0], ['vib', 'Sống động', -1, 1, 0.01, 'k', 0]]],
  ['detail', 'Chi tiết', [['#', 'Chi tiết', 0, 0, 0, '', 0], ['sharp', 'Làm nét (Số lượng)', 0, 1, 0.01, 'k', 0], ['sharpR', 'Bán kính nét', 0, 1, 0.01, 'k', 0.25], ['sharpT', 'Ngưỡng nét', 0, 1, 0.01, 'k', 0], ['clarity', 'Rõ nét (Clarity)', -1, 1, 0.01, 'k', 0], ['denoise', 'Khử noise (nhiễu hạt)', 0, 1, 0.01, 'k', 0], ['dehaze', 'Khử mờ (sương)', -1, 1, 0.01, 'k', 0], ['vignette', 'Viền tối', -1, 1, 0.01, 'k', 0], ['vigSoft', 'Độ toả viền', 0, 1, 0.01, 'k', 0.5], ['vigRound', 'Độ bo viền', 0, 1, 0.01, 'k', 0.5], ['grain', 'Hạt phim', 0, 1, 0.01, 'k', 0], ['grainSize', 'Cỡ hạt', 0, 1, 0.01, 'k', 0.3], ['#', 'Glow bông', 0, 0, 0, '', 0], ['bloom', 'Glow bông', 0, 1, 0.01, 'k', 0], ['bloomR', 'Độ lan', 0, 1, 0.01, 'k', 0.5], ['bloomT', 'Chỉ vùng sáng', 0, 1, 0.01, 'k', 0.5]]],
  ['collage', 'Ghép ảnh', []],
];
// 3 màu son gợi ý phong cách Chanel (màu ước lượng bằng mắt, không phải mã màu chính hãng): đỏ, cam, và một màu lì (matte) đỏ gạch
$chanel = [['#c8102e', 'Đỏ lụa'], ['#ee5a2e', 'San hô'], ['#a0382f', 'Gạch lì']];
$blushc = [['#f29a9a', 'Đào'], ['#f2a0c0', 'Hồng'], ['#f5a07a', 'San hô']]; // màu má hồng gợi ý
$browc = [['#5b3d2e', 'Nâu'], ['#2e221d', 'Nâu đen'], ['#8a6a52', 'Nâu tây']]; // màu chân mày gợi ý
// ô chọn màu đặt ngay sau thanh: khoá => [data-…, tiêu đề, danh sách màu, id ô tự chọn, màu tự chọn ban đầu, lớp riêng]
$bloomc = [['#ffd9a8', 'Ấm'], ['#ffffff', 'Trắng'], ['#ffb3cf', 'Hồng'], ['#ffe27a', 'Nắng'], ['#b9d9ff', 'Lạnh']]; // màu glow gợi ý
$cbox = ['bloom' => ['bloom', 'Màu glow', $bloomc, 'ce-bloomcustom', '#ffcf9a', ' ce-colorbox--bloom'], 'lips' => ['lip', 'Màu son', $chanel, 'ce-lipcustom', '#d33a5c', ''], 'blush' => ['blush', 'Màu má', $blushc, 'ce-blushcustom', '#f29a9a', ' ce-colorbox--blush'], 'brow' => ['brow', 'Màu chân mày', $browc, 'ce-browcustom', '#6b4a36', ' ce-colorbox--brow']];
$presets = [['natural', 'Tự nhiên', 'Da mịn nhẹ, vẫn như thật'], ['soft', 'Mềm mại', 'Da mịn, sáng dịu'], ['glow', 'Rạng rỡ', 'Sáng da, má hồng, môi nhẹ']];
// 8 dải màu của Trộn màu: [tên, màu hiển thị]
$mixc = [['Đỏ', '#e5484d'], ['Cam', '#f2853a'], ['Vàng', '#f2c94c'], ['Xanh lá', '#4fbf6a'], ['Xanh ngọc', '#38c6c6'], ['Xanh dương', '#3d7ff2'], ['Tím', '#9065f0'], ['Hồng', '#e25cc0']];
// rãnh tô màu cho thanh trượt liên quan màu: kéo sang bên nào ra màu đó
$trk = [
  'temp' => 'linear-gradient(90deg, #3f8cff, #9cc7f5 25%, #e6e6e6 50%, #ffc477 75%, #ff9a2e)',
  'tint' => 'linear-gradient(90deg, #35c46a, #a8dcb4 25%, #e6e2e6 50%, #f0a6d6 75%, #e5489f)',
  'sat' => 'linear-gradient(90deg, #8d8780, #b9ada0 35%, #e8a15a 60%, #ee5a8c 80%, #8a5cf0)',
  'vib' => 'linear-gradient(90deg, #8d8780, #b9ada0 35%, #e8a15a 60%, #ee5a8c 80%, #8a5cf0)',
  'teeth' => 'linear-gradient(90deg, #dcc57e, #fffaf0)',
];
$short = ['quick' => 'Miracle', 'blend' => 'Kiểu màu', 'crop' => 'Cắt ảnh', 'curve' => 'Đường cong', 'mix' => 'Trộn màu', 'grade' => 'Phối màu', 'skin' => 'Làn da', 'face' => 'Mặt & Dáng', 'makeup' => 'Trang điểm', 'light' => 'Ánh sáng', 'color' => 'Màu sắc', 'detail' => 'Chi tiết', 'collage' => 'Ghép ảnh'];
$svg = fn($d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' . $d . '</svg>';
$icons = [
  'quick' => '<em class="ce-gemico" data-ao="76" aria-hidden="true"><canvas class="ce-gemfx ce-gemfx--sau"></canvas><canvas class="ce-xt3d" aria-hidden="true"></canvas><canvas class="ce-gemfx ce-gemfx--truoc"></canvas></em>', // bản thu nhỏ của khối tinh thể ở nút Miracle
  'skin' => $svg('<rect x="4.5" y="10.5" width="15" height="3.4" rx="1.3"/><path d="M6 13.9h12v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 17.4c1 .9 2 .9 3 0s2-.9 3 0"/><path d="M12 2.4l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>'),
  'face' => $svg('<path d="M3.5 8.5V6a2.5 2.5 0 0 1 2.5-2.5h2.5"/><path d="M15.5 3.5H18A2.5 2.5 0 0 1 20.5 6v2.5"/><path d="M20.5 15.5V18a2.5 2.5 0 0 1-2.5 2.5h-2.5"/><path d="M8.5 20.5H6A2.5 2.5 0 0 1 3.5 18v-2.5"/><path d="M8.3 10.2c0-2.3 1.6-3.9 3.7-3.9s3.7 1.6 3.7 3.9v1.3c0 2.4-1.6 4.6-3.7 5.9-2.1-1.3-3.7-3.5-3.7-5.9z"/>'),
  'makeup' => $svg('<path d="M8 21v-5h8v5z"/><path d="M9 16v-3.2h6V16"/><path d="M9.8 12.8V8.3c0-.4.2-.8.5-1.1L13.5 4a.8.8 0 0 1 1.3.6v8.2"/>'),
  'light' => $svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  'color' => $svg('<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>'),
  'mix' => $svg('<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2-.5-1.3.4-2.6 1.8-2.6H18a3 3 0 0 0 3-3C21 7 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="14.5" cy="7" r="1.2"/><circle cx="17" cy="11" r="1.2"/>'),
  'grade' => $svg('<circle cx="12" cy="7.5" r="4.5"/><circle cx="7" cy="16" r="4.5"/><circle cx="17" cy="16" r="4.5"/>'),
  'detail' => $svg('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
  'collage' => $svg('<rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="16" rx="2"/><path d="M7 12h0M17 12h0"/>'),
  'blend' => $svg('<path d="M12 3c3.5 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2.5-6 6-10z"/><path d="M9 14.5a3 3 0 0 0 3 2.5"/>'),
  'crop' => $svg('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/>'),
  'curve' => $svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M6 18c4 0 5-12 12-12"/>'),
];
// Cắt ảnh: [mã, tên, rộng, cao, ghi chú] — 0 × 0 = kéo tự do, -1 = theo tỉ lệ ảnh gốc
$ratios = [['free', 'Tự do', 0, 0, 'Kéo tuỳ ý'], ['orig', 'Gốc', -1, -1, 'Như ảnh'], ['1x1', '1:1', 1, 1, 'Vuông'], ['4x5', '4:5', 4, 5, 'Instagram'], ['3x4', '3:4', 3, 4, 'Điện thoại'], ['2x3', '2:3', 2, 3, 'In 10×15'],
  ['5x7', '5:7', 5, 7, 'In 13×18'], ['9x16', '9:16', 9, 16, 'Story'], ['16x9', '16:9', 16, 9, 'YouTube'], ['3x2', '3:2', 3, 2, 'Máy ảnh'], ['4x3', '4:3', 4, 3, 'Màn hình'], ['191x100', '1.91:1', 191, 100, 'Facebook']];
// Kiểu màu: 36 kiểu chia 6 phần (định nghĩa trong src/core/blends.js)
$secKey = ['Cân bằng trắng' => 'lwb', 'Ánh sáng' => 'llight', 'Chi tiết' => 'ldetail', 'Glow bông' => 'lbloom', 'Môi' => 'lip', 'Răng' => 'teeth', 'Mắt' => 'eye', 'Chân mày' => 'brow', 'Má hồng' => 'blush']; // phần trang điểm → vùng cọ sửa
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="description" content="Chỉnh ảnh chân dung một chạm ngay trên trình duyệt. Ảnh không tải lên web." />
  <title>Miracle Glow · Chỉnh ảnh · Xuân Hào</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Miracle Glow · Chỉnh ảnh một chạm" />
  <meta property="og:description" content="Chỉnh ảnh chân dung một chạm ngay trên trình duyệt. Ảnh không tải lên web." />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og-glow-2.jpg" />
  <meta property="og:locale" content="vi_VN" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="#0b0818" /><!-- trang nền tối: theme-color = màu nền, để iPhone không tô dải lạ ở đáy -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/chinh-anh.js'); wp_head(); ?>
</head>
<body class="pf-page ce-page has-glwbar">
<?php xh_part_header('', false); /* menu web Xuân Hào ẩn (body.has-glwbar), thay bằng thanh Glow như trang Miracle Glow — 6.12 */ ?>
  <!-- màn chờ kiểu Glow (mẫu 2 anh chọn 6.12): thay logo XH khi mở trang; curtain.js chạy % và mờ đi lúc tách màn -->
  <div class="loader__glow" aria-hidden="true"><i class="loader__flash"></i><i class="loader__iris"></i><span class="lg-word"><span class="lg-m">Miracle</span><span class="lg-g">Glow<img class="lg-star" src="/img/glow-stone.png" alt="" width="160" height="160"></span></span><i class="loader__gbar"><b></b></i><span class="loader__pct"><span>ĐANG TẢI</span> · <em>0</em>%</span></div>
  <nav class="glw-bar" aria-label="Miracle Glow">
    <a class="glw-bar__back" data-l href="/"><span aria-hidden="true">←</span> <span>Về Xuân Hào</span></a>
    <a class="glw-bar__mark" data-l href="/miracle-glow/" aria-label="Giới thiệu Miracle Glow"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></a>
    <button class="glw-bar__open" type="button" data-pick>Chọn ảnh</button>
  </nav>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="backdrop" aria-hidden="true"><svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg></div>
  <!-- nền "phép thuật": 3 quầng sáng màu trôi chậm + bầu trời sao lấp lánh (vẽ bằng canvas trong chinh-anh.js) -->
  <div class="ce-magic" aria-hidden="true"><i></i><i></i><i></i><div class="ce-shards"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b></div><canvas class="ce-stars"></canvas><span class="pf-ambient__grain"></span></div>

  <main class="ce" data-dark>
    <header class="ce-head">
      <p class="ce-pill"><i aria-hidden="true"></i>Bản thử nghiệm</p>
      <h1 class="ce-head__title ce-head__title--app" aria-label="Miracle Glow"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></h1>
      <p class="ce-head__sub">Chỉnh ảnh đẹp ngay trên máy bạn.</p>
      <p class="ce-head__lead">Kéo vài thanh là xong.<br class="ce-br" /> Ảnh xử lý ngay trên máy, không tải lên web.</p>
    </header>

    <div class="ce-app">
      <!-- bảng nổi khi đang nạp ảnh mới (nạp + nhận diện khuôn mặt, dáng người) -->
      <div class="ce-load" role="status" aria-live="polite" hidden>
        <div class="ce-load__card">
          <span class="ce-load__gem" aria-hidden="true"><i></i><b></b></span>
          <p class="ce-load__t">Đang nạp ảnh…</p>
          <p class="ce-load__p" aria-hidden="true" hidden>0%</p>
          <p class="ce-load__s">Chờ một chút,<br>máy đang làm việc cho bạn.</p>
        </div>
      </div>
      <!-- MÀN ĐẦU (chưa vào chế độ chỉnh): chỉ một ô thả ảnh. Có ảnh rồi thì khung chỉnh .ce-ed phủ kín màn hình (kiểu Pixlr) -->
      <div class="ce-start">
        <label class="ce-drop" for="ce-file">
          <span class="ce-drop__ico" data-icon="camera"></span>
          <span class="ce-drop__t">Kéo ảnh vào đây hoặc bấm để chọn ảnh</span>
          <span class="ce-drop__btn">Chọn ảnh từ máy</span>
          <span class="ce-drop__s">Chọn được nhiều ảnh · dán ảnh bằng Ctrl+V · JPG, PNG hoặc WebP · mỗi ảnh tối đa 40 MB</span>
        </label>
        <button type="button" class="ce-resume" hidden>Tiếp tục chỉnh ảnh</button>
        <p class="ce-note">Công cụ nhanh cho người không chuyên, kết quả ở mức cơ bản, chưa thay được Lightroom hay Photoshop.</p>
      </div>
      <input id="ce-file" class="ce-file" type="file" accept="image/jpeg,image/png,image/webp" multiple />

      <div class="ce-ed" role="region" aria-label="Khung chỉnh ảnh" data-lenis-prevent>
        <!-- thanh trên: thoát · tên · bản thử nghiệm · toàn màn hình · mở ảnh khác -->
        <header class="ce-top">
          <button type="button" class="ce-fold ce-fold--top" aria-expanded="true" aria-label="Ẩn thanh trên" title="Ẩn thanh trên"><svg class="ce-ar-up" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 14 12 0l12 14z"/></svg><svg class="ce-ar-dn" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 0l12 14L24 0z"/></svg></button>
          <button type="button" class="ce-exit" title="Thoát khung chỉnh (ảnh vẫn được giữ)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Thoát</span></button>
          <span class="ce-brand"><img src="/img/logo-light.svg" alt="" width="20" height="28" /><span class="ce-brand__t"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span><small>by Xuân Hào Studio</small></span></span>
          <span class="ce-top__beta" title="Công cụ chỉnh ảnh nhanh dành cho người không chuyên, chưa thay được Lightroom hay Photoshop">Bản thử nghiệm</span>
          <span class="ce-top__sp"></span>
          <button type="button" class="ce-zbtn ce-helpbtn" title="Xem hướng dẫn nhanh"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9"/><path d="M12 17h.01"/></svg><span>Hướng dẫn</span></button>
          <button type="button" class="ce-zbtn ce-fsbtn" aria-pressed="false" title="Ẩn thanh trình duyệt, chỉ còn khung chỉnh (Esc để thoát)"><svg class="i-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4"/><path d="M20 9V5a1 1 0 0 0-1-1h-4"/><path d="M4 15v4a1 1 0 0 0 1 1h4"/><path d="M20 15v4a1 1 0 0 1-1 1h-4"/></svg><svg class="i-in" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v4a1 1 0 0 1-1 1H4"/><path d="M15 4v4a1 1 0 0 0 1 1h4"/><path d="M9 20v-4a1 1 0 0 0-1-1H4"/><path d="M15 20v-4a1 1 0 0 1 1-1h4"/></svg><span>Toàn màn hình</span></button>
        </header>

        <!-- cột biểu tượng: mỗi nút mở một nhóm công cụ (máy tính: bên trái · điện thoại: hàng cuộn ngang dưới cùng) -->
        <nav class="ce-rail" aria-label="Nhóm công cụ">
<?php foreach ($groups as [$gid, $gname]): ?>
          <button type="button" class="ce-rb" data-go="<?php echo $gid; ?>" aria-pressed="false" title="<?php echo esc_attr($gid === 'face' ? 'Khuôn mặt & Vóc dáng' : $gname); ?>"><?php echo $icons[$gid]; ?><span><?php echo esc_html($short[$gid]); ?></span></button>
<?php endforeach; ?>
        </nav>

        <section class="ce-stage" aria-label="Ảnh đang chỉnh">
          <div class="ce-view" hidden>
            <canvas class="ce-canvas"></canvas>
            <canvas class="ce-disp" aria-hidden="true" hidden></canvas>
            <canvas class="ce-orig" hidden></canvas>
            <div class="ce-cmp" hidden>
              <i class="ce-cmp__line"></i>
              <button type="button" class="ce-cmp__knob" aria-label="Kéo để so sánh trước và sau"><i></i><i></i></button>
              <span class="ce-cmp__tag ce-cmp__tag--a" role="img" aria-label="Trước"><canvas></canvas></span><span class="ce-cmp__tag ce-cmp__tag--b" role="img" aria-label="Sau"><canvas></canvas></span>
            </div>
            <span class="ce-tag" hidden>Ảnh gốc</span><i class="ce-brushring" aria-hidden="true" hidden></i><i class="ce-pickbox" aria-hidden="true" hidden></i><div class="ce-bustpins" hidden></div>
            <div class="ce-crop" hidden><i class="ce-crop__g" aria-hidden="true"></i><b data-h="nw"></b><b data-h="ne"></b><b data-h="sw"></b><b data-h="se"></b><b data-h="n"></b><b data-h="s"></b><b data-h="w"></b><b data-h="e"></b></div>
          </div>
          <p class="ce-msg" role="status" aria-live="polite"></p>
        </section>

        <!-- thanh đáy cố định: trái = dải ảnh · giữa = lịch sử, phóng to, so sánh · phải = tải về -->
        <footer class="ce-bar">
          <div class="ce-film" hidden>
            <div class="ce-film__list" role="listbox" aria-label="Các ảnh đã mở"></div>
          </div>
          <div class="ce-toolbar" role="toolbar" aria-label="Công cụ xem ảnh">
            <div class="ce-tb-group ce-hist">
              <button type="button" class="ce-ib" data-h="undo" disabled title="Hoàn tác (Ctrl+Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg><span>Hoàn tác</span></button>
              <button type="button" class="ce-ib" data-h="redo" disabled title="Làm lại (Ctrl+Shift+Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg><span>Làm lại</span></button>
            </div>
            <div class="ce-tb-group ce-zoom">
              <button type="button" class="ce-ib" data-z="out" aria-label="Thu nhỏ" title="Thu nhỏ" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg></button>
              <output class="ce-zval">–</output>
              <button type="button" class="ce-ib" data-z="in" aria-label="Phóng to" title="Phóng to" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button>
              <button type="button" class="ce-ib ce-fit" data-z="fit" disabled title="Đưa ảnh vừa khung"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V4h4"/><path d="M20 8V4h-4"/><path d="M4 16v4h4"/><path d="M20 16v4h-4"/></svg><span>Vừa khung</span></button>
            </div>
            <div class="ce-tb-group ce-viewbtns">
              <button type="button" class="ce-ib ce-cmpbtn" aria-pressed="false" disabled title="So sánh ảnh gốc và ảnh đã chỉnh (Y)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></svg><span>Trước / Sau</span></button>
              <span class="ce-cmpmode" role="group" aria-label="Kiểu so sánh">
                <button type="button" class="ce-ib" data-cmp="slide" aria-pressed="false" disabled title="So bằng thanh kéo (Shift+Y đổi kiểu)" aria-label="So bằng thanh kéo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18"/><path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/></svg></button>
                <button type="button" class="ce-ib" data-cmp="two" aria-pressed="false" disabled title="Xem 2 khung cạnh nhau (Shift+Y đổi kiểu)" aria-label="Xem 2 khung cạnh nhau"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="7.5" height="14" rx="1.5"/><rect x="13.5" y="5" width="7.5" height="14" rx="1.5"/></svg></button>
              </span>
              <button type="button" class="ce-ib ce-cmpdir" hidden title="Đổi hướng chia: ngang hoặc dọc">Kéo ngang</button>
              <button type="button" class="ce-ib ce-reset" disabled title="Đặt lại ảnh này về ảnh gốc"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5V9H9"/></svg><span>Đặt lại ảnh</span></button>
            </div>
          </div>
          <div class="ce-multi" role="group" aria-label="Nhiều ảnh">
            <span class="ce-count" aria-live="polite" title="Số ảnh đang mở"><b class="ce-count__n">0</b><span class="ce-count__t">ảnh</span></span>
            <button type="button" class="ce-ib ce-ib--clr" data-film="none" hidden title="Bỏ chọn tất cả (Esc)" aria-label="Bỏ chọn tất cả"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>
            <button type="button" class="ce-ib" data-film="copy" disabled title="Sao chép hiệu ứng của ảnh đang mở (Ctrl+C)" aria-label="Sao chép hiệu ứng"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/></svg></button>
            <button type="button" class="ce-ib" data-film="paste" disabled title="Dán hiệu ứng vào các ảnh đã chọn, không chọn thì vào ảnh đang mở (Ctrl+V)" aria-label="Dán hiệu ứng"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="5" width="13" height="16" rx="2"/><path d="M9 5V4.2A1.2 1.2 0 0 1 10.2 3h3.6A1.2 1.2 0 0 1 15 4.2V5"/><path d="M9 11.5h6M9 15.5h4"/></svg></button>
            <button type="button" class="ce-ib ce-ib--del" data-film="del" disabled title="Bỏ ảnh đã chọn khỏi danh sách (Delete); không chọn thì bỏ ảnh đang mở" aria-label="Bỏ ảnh khỏi danh sách"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14"/><path d="M10 7V5h4v2"/><path d="M7 7l1 12h8l1-12"/></svg></button>
          </div>
          <button type="button" class="ce-fold ce-fold--bot" aria-expanded="true" aria-label="Ẩn thanh công cụ và dải ảnh" title="Ẩn thanh công cụ và dải ảnh"><svg class="ce-ar-dn" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 0l12 14L24 0z"/></svg><svg class="ce-ar-up" viewBox="0 0 24 14" aria-hidden="true"><path d="M0 14 12 0l12 14z"/></svg></button>
        </footer>
        <!-- nút Tải ảnh về: nằm ngoài thanh dưới (để ẩn/hiện cùng thanh trên) -->
        <div class="ce-dl">
          <button type="button" class="ce-save" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg><span>Tải ảnh về</span></button>
          <div class="ce-dlmenu" role="menu" hidden>
            <button type="button" class="ce-mn" role="menuitem" data-dl="one"><span>Tải ảnh đang mở (JPG)</span></button>
            <button type="button" class="ce-mn" role="menuitem" data-dl="sel" hidden><span></span></button>
            <button type="button" class="ce-mn" role="menuitem" data-dl="all"><span></span></button>
          </div>
        </div>
        <!-- thu gọn kiểu Lightroom: 2 vùng riêng — thanh trên (kèm Tải ảnh về) · phần dưới (công cụ + dải ảnh). Bấm mũi tên = ẩn; đã ẩn thì rê chuột sát mép (hoặc vào mũi tên) để hiện tạm, bấm mũi tên để mở hẳn -->
        

<?php $renderCbox = function ($key) use ($cbox) { [$da, $ct, $cl, $cid, $c0, $cc] = $cbox[$key]; ?>
            <div class="ce-colorbox<?php echo $cc; ?>" role="group" aria-label="Chọn <?php echo esc_attr(mb_strtolower($ct)); ?>">
              <p class="ce-cb-title"><?php echo esc_html($ct); ?></p>
              <div class="ce-chanel">
<?php foreach ($cl as $i => [$hex, $nm]): ?>
                <button type="button" class="ce-chip<?php echo $i === 0 ? ' is-on' : ''; ?>" data-<?php echo $da; ?>="<?php echo $hex; ?>"<?php echo $da === 'bloom' ? '' : ' data-face'; ?> style="--c: <?php echo $hex; ?>" disabled><i class="ce-chip__dot"></i><span><?php echo esc_html($nm); ?></span></button>
<?php endforeach; ?>
                <label class="ce-custom" title="Chọn bất kỳ màu nào">
                  <span class="ce-custom__dot"><input type="color" id="<?php echo $cid; ?>" value="<?php echo $c0; ?>"<?php echo $da === 'bloom' ? '' : ' data-face'; ?> disabled aria-label="Chọn <?php echo esc_attr(mb_strtolower($ct)); ?> tuỳ ý" /></span>
                  <span class="ce-custom__t">Tuỳ chọn</span>
                  <output class="ce-custom__hex"><?php echo strtoupper($c0); ?></output>
                </label>
              </div>
            </div>
<?php }; ?>
<?php $renderGrade = function () { ?>
<?php $zones = [['Sh', 'Vùng tối', 'Tối'], ['Mi', 'Trung tính', 'Trung tính'], ['Hi', 'Vùng sáng', 'Sáng']]; ?>
            <div class="ce-sec ce-sec--grade"><p class="ce-sec__t">Vòng màu</p>
              <div class="ce-wz" role="tablist" aria-label="Chọn vùng phủ màu">
<?php foreach ($zones as [$z, $zn, $zs]): ?>
                <button type="button" class="ce-wz__b<?php echo $z === 'Mi' ? ' is-on' : ''; ?>" role="tab" aria-selected="<?php echo $z === 'Mi' ? 'true' : 'false'; ?>" data-zone="<?php echo $z; ?>"><i class="ce-wz__dot" aria-hidden="true"></i><?php echo esc_html($zs); ?></button>
<?php endforeach; ?>
              </div>
<?php foreach ($zones as [$z, $zn, $zs]): ?>
              <div class="ce-wheel<?php echo $z === 'Mi' ? ' is-on' : ''; ?>" data-zone="<?php echo $z; ?>">
                <div class="ce-wheel__disc" role="slider" tabindex="0" aria-label="Màu cho <?php echo esc_attr(mb_strtolower($zn)); ?>" title="Kéo núm để phủ màu · bấm đúp để bỏ"><i class="ce-wheel__puck"></i></div>
                <p class="ce-wheel__info"><span>Chưa phủ màu</span><button type="button" class="ce-wheel__clr" disabled>Bỏ màu</button></p>
                <input type="range" class="ce-wheel__x" min="-1" max="1" step="0.001" value="0" data-k="g<?php echo $z; ?>X" disabled hidden />
                <input type="range" class="ce-wheel__y" min="-1" max="1" step="0.001" value="0" data-k="g<?php echo $z; ?>Y" disabled hidden />
                <div class="ce-row ce-row--wl">
                  <label for="ce-g<?php echo $z; ?>L">Độ sáng <?php echo esc_html(mb_strtolower($zn)); ?></label><output for="ce-g<?php echo $z; ?>L">0</output>
                  <input id="ce-g<?php echo $z; ?>L" type="range" min="-1" max="1" step="0.01" value="0" data-k="g<?php echo $z; ?>L" disabled />
                </div>
              </div>
<?php endforeach; ?>
            </div>
            <div class="ce-sec"><p class="ce-sec__t">Cân bằng</p>
              <div class="ce-row">
                <label for="ce-gBal">Nghiêng về tối – sáng</label><output for="ce-gBal">0</output>
                <input id="ce-gBal" type="range" min="-1" max="1" step="0.01" value="0" data-k="gBal" disabled />
              </div>
            </div>
<?php }; $renderMix = function () use ($mixc) { ?>
            <div class="ce-mixdots" role="radiogroup" aria-label="Chọn dải màu">
<?php foreach ($mixc as $i => [$mn, $mc]): ?>
              <button type="button" class="ce-mixdot<?php echo $i === 0 ? ' is-on' : ''; ?>" role="radio" aria-checked="<?php echo $i === 0 ? 'true' : 'false'; ?>" data-mix="<?php echo $i; ?>" style="--c: <?php echo $mc; ?>" title="<?php echo esc_attr($mn); ?>" aria-label="<?php echo esc_attr($mn); ?>"></button>
<?php endforeach; ?>
            </div>
            <p class="ce-mixname"><i style="--c: <?php echo $mixc[0][1]; ?>"></i><span><?php echo esc_html($mixc[0][0]); ?></span></p>
<?php foreach ($mixc as $i => [$mn, $mc]): ?>
            <div class="ce-mixset<?php echo $i === 0 ? ' is-on' : ''; ?>" data-set="<?php echo $i; ?>" style="--c: <?php echo $mc; ?>; --cp: <?php echo $mixc[($i + 7) % 8][1]; ?>; --cn: <?php echo $mixc[($i + 1) % 8][1]; ?>">
<?php foreach ([['h', 'Sắc độ'], ['s', 'Bão hoà'], ['l', 'Độ sáng']] as [$t, $tn]): ?>
              <div class="ce-row ce-row--<?php echo $t; ?>">
                <label for="ce-<?php echo $t . $i; ?>"><?php echo esc_html($tn); ?></label>
                <output for="ce-<?php echo $t . $i; ?>">0</output>
                <input id="ce-<?php echo $t . $i; ?>" type="range" min="-1" max="1" step="0.01" value="0" data-k="<?php echo $t . $i; ?>" disabled />
              </div>
<?php endforeach; ?>
            </div>
<?php endforeach; ?>
<?php }; ?>
        <aside class="ce-panel" aria-label="Công cụ chỉnh ảnh" data-lenis-prevent>
          <div class="ce-phead"><span class="ce-picon" aria-hidden="true"></span><h2 class="ce-ptitle">Làm đẹp nhanh</h2></div>
          <div class="ce-pbody">
<?php foreach ($groups as [$gid, $gname, $list]): ?>
        <section class="ce-group" data-g="<?php echo $gid; ?>">
          <button type="button" class="ce-ghead" aria-expanded="false"><span class="label"><?php echo esc_html(mb_strtoupper($gname)); ?></span><i class="ce-chev" aria-hidden="true"></i></button>
          <div class="ce-gbody"><div class="ce-gin">
<?php if ($gid === 'makeup'): ?>
            <p class="ce-facestat" data-need="face">Mở ảnh có khuôn mặt để dùng nhóm này.</p>
            <button type="button" class="ce-facepick" hidden>Khoanh vùng khuôn mặt</button>
<?php endif; ?>
<?php if ($gid === 'skin'): /* Làn da: lõi V11 (core/skinV11.js) */ ?>
            <div class="ce-sub" role="tablist" aria-label="Chọn phần chỉnh da">
              <button type="button" class="ce-sub__b is-on" role="tab" aria-selected="true" data-sub="blem">Xoá khuyết điểm</button>
              <button type="button" class="ce-sub__b" role="tab" aria-selected="false" data-sub="beauty">Làm đẹp da</button>
            </div>
            <div class="ce-subp" data-sub="blem">
            <div class="ce-blemsec">
            <button type="button" class="ce-auto ce-auto--sc ce-blemauto" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg><span>Bật xoá khuyết điểm</span></button>
            <div class="ce-row">
              <label for="ce-blMun">Mụn</label>
              <output for="ce-blMun">0</output>
              <input id="ce-blMun" type="range" min="0" max="100" step="1" value="0" data-bl="mun" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-blNau">Tàn nhang &amp; thâm</label>
              <output for="ce-blNau">0</output>
              <input id="ce-blNau" type="range" min="0" max="100" step="1" value="0" data-bl="nau" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-blRuoi">Nốt ruồi</label>
              <output for="ce-blRuoi">0</output>
              <input id="ce-blRuoi" type="range" min="0" max="100" step="1" value="0" data-bl="ruoi" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-blDeu">Làm đều màu da</label>
              <output for="ce-blDeu">0</output>
              <input id="ce-blDeu" type="range" min="0" max="100" step="1" value="0" data-bl="deu" disabled />
            </div>
            <div class="ce-heal">
              <button type="button" class="ce-healbtn" aria-pressed="false" disabled>Cọ xoá tay: bấm vào chỗ còn sót</button>
              <div class="ce-row">
                <label for="ce-hsize">Cỡ cọ</label>
                <output for="ce-hsize">36</output>
                <input id="ce-hsize" type="range" min="8" max="160" step="1" value="36" disabled />
              </div>
            </div>
            </div>
            </div>
            <div class="ce-subp" data-sub="beauty" hidden>
            <button type="button" class="ce-auto ce-auto--sc ce-skinauto" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg><span>Bật làm đẹp da</span></button>
            <div class="ce-sec" data-sec="sksmooth"><p class="ce-sec__t">Làm mịn đa tầng</p>
            <div class="ce-row">
              <label for="ce-skSmooth">Tổng độ mịn</label>
              <output for="ce-skSmooth">0%</output>
              <input id="ce-skSmooth" type="range" min="0" max="100" step="1" value="0" data-k="skSmooth" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skFine">Mịn chi tiết nhỏ</label>
              <output for="ce-skFine">0</output>
              <input id="ce-skFine" type="range" min="-20" max="20" step="1" value="0" data-k="skFine" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skMed">Mịn vùng vừa</label>
              <output for="ce-skMed">0</output>
              <input id="ce-skMed" type="range" min="-20" max="20" step="1" value="0" data-k="skMed" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skLarge">Đều mảng lớn</label>
              <output for="ce-skLarge">0</output>
              <input id="ce-skLarge" type="range" min="-20" max="20" step="1" value="0" data-k="skLarge" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skThr">Ngưỡng giữ nét</label>
              <output for="ce-skThr">40</output>
              <input id="ce-skThr" type="range" min="0" max="40" step="1" value="40" data-k="skThr" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skSize">Cỡ khuôn mặt</label>
              <output for="ce-skSize">Tự động</output>
              <input id="ce-skSize" type="range" min="0" max="100" step="1" value="0" data-k="skSize" disabled />
            </div>
            </div>
            <div class="ce-sec" data-sec="skmask"><p class="ce-sec__t">Vùng chọn da</p>
            <div class="ce-mkb ce-sktools"><div class="ce-mkb__btns ce-sk__one">
              <button type="button" class="ce-mkb__b ce-skauto" aria-pressed="true" disabled>Tự chọn vùng da</button>
              <button type="button" class="ce-mkb__b ce-skon" aria-pressed="true" disabled>Dùng vùng chọn</button>
            </div></div>
            <div class="ce-row">
              <label for="ce-skFeath">Làm mềm biên</label>
              <output for="ce-skFeath">100</output>
              <input id="ce-skFeath" type="range" min="0" max="100" step="1" value="100" data-k="skFeath" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skOpac">Độ phủ vùng da</label>
              <output for="ce-skOpac">58</output>
              <input id="ce-skOpac" type="range" min="0" max="100" step="1" value="58" data-k="skOpac" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skFuzz">Độ chuyển màu</label>
              <output for="ce-skFuzz">100</output>
              <input id="ce-skFuzz" type="range" min="0" max="100" step="1" value="100" data-k="skFuzz" disabled />
            </div>
            <div class="ce-mkb ce-sktools"><div class="ce-mkb__btns ce-sk__view">
              <button type="button" class="ce-mkb__b ce-skbw" data-mask="1" aria-pressed="false" title="Xem mặt nạ trắng đen" disabled>Trắng đen</button>
              <button type="button" class="ce-mkb__b ce-skinview" data-mask="2" aria-pressed="false" title="Phủ trắng chỗ KHÔNG được chọn, chỗ giữ màu là vùng da được chỉnh" disabled>Phủ trắng</button>
              <button type="button" class="ce-mkb__b ce-skeye" aria-pressed="false" title="Chấm một điểm da trên ảnh" disabled>Chấm da</button>
              <button type="button" class="ce-mkb__b ce-skeye2" aria-pressed="false" title="Chấm thêm để nới dung sai" disabled>Chấm thêm</button>
            </div></div>
            <div class="ce-skman">
            <div class="ce-row">
              <label for="ce-mkHue">Tông màu da</label>
              <output for="ce-mkHue">26</output>
              <input id="ce-mkHue" type="range" min="0" max="360" step="1" value="26" data-mk="mkHue" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-mkSat">Độ đậm màu</label>
              <output for="ce-mkSat">39</output>
              <input id="ce-mkSat" type="range" min="0" max="100" step="1" value="39" data-mk="mkSat" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-mkLum">Độ sáng</label>
              <output for="ce-mkLum">60</output>
              <input id="ce-mkLum" type="range" min="0" max="100" step="1" value="60" data-mk="mkLum" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-mkLat">Dung sai màu</label>
              <output for="ce-mkLat">30</output>
              <input id="ce-mkLat" type="range" min="0" max="100" step="1" value="30" data-mk="mkLat" disabled />
            </div>
            </div>
            </div>
            <div class="ce-sec" data-sec="skenh"><p class="ce-sec__t">Hoàn thiện &amp; Màu da</p>
            <div class="ce-row">
              <label for="ce-skUseMask">Theo vùng da</label>
              <output for="ce-skUseMask">90%</output>
              <input id="ce-skUseMask" type="range" min="0" max="100" step="1" value="90" data-k="skUseMask" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skSharp">Độ sắc nét</label>
              <output for="ce-skSharp">0</output>
              <input id="ce-skSharp" type="range" min="0" max="100" step="1" value="0" data-k="skSharp" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skSoft">Độ mềm căng bóng</label>
              <output for="ce-skSoft">0</output>
              <input id="ce-skSoft" type="range" min="0" max="100" step="1" value="0" data-k="skSoft" disabled />
            </div>
            <div class="ce-row ce-row--trk" style="--trk: linear-gradient(90deg, #e9c6a8, #fff6ee)">
              <label for="ce-skWhite">Làm trắng da</label>
              <output for="ce-skWhite">0%</output>
              <input id="ce-skWhite" type="range" min="0" max="100" step="1" value="0" data-k="skWhite" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skBright">Độ sáng</label>
              <output for="ce-skBright">0</output>
              <input id="ce-skBright" type="range" min="-20" max="20" step="1" value="0" data-k="skBright" disabled />
            </div>
            <div class="ce-row ce-row--trk" style="--trk: linear-gradient(90deg, #5fa2ec, #cfd6de 50%, #f2a65a)">
              <label for="ce-skWarm">Độ ấm da</label>
              <output for="ce-skWarm">0</output>
              <input id="ce-skWarm" type="range" min="-20" max="20" step="1" value="0" data-k="skWarm" disabled />
            </div>
            <div class="ce-row ce-row--trk" style="--trk: linear-gradient(90deg, #6dc48c, #d5d6dc 50%, #ef90b8)">
              <label for="ce-skTint">Ánh hồng / Xanh</label>
              <output for="ce-skTint">0</output>
              <input id="ce-skTint" type="range" min="-20" max="20" step="1" value="0" data-k="skTint" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-skCont">Độ tương phản</label>
              <output for="ce-skCont">0</output>
              <input id="ce-skCont" type="range" min="-20" max="20" step="1" value="0" data-k="skCont" disabled />
            </div>
            </div>
            </div>
<?php elseif ($gid === 'face'): /* Ngũ quan + Vóc dáng + cọ nắn */ ?>
            <div class="ce-people" hidden role="tablist" aria-label="Chọn người trong ảnh"></div>
            <div class="ce-sub" role="tablist" aria-label="Chọn mục nắn dáng">
              <button type="button" class="ce-sub__b is-on" role="tab" aria-selected="true" data-sub="fsub">Ngũ quan</button>
              <button type="button" class="ce-sub__b" role="tab" aria-selected="false" data-sub="bsub">Vóc dáng</button>
            </div>
            <div class="ce-subp" data-sub="fsub">
              <p class="ce-facestat" data-need="face">Mở ảnh có khuôn mặt để chỉnh ngũ quan.</p>
              <button type="button" class="ce-facepick" hidden>Khoanh vùng khuôn mặt</button>
              <button type="button" class="ce-auto ce-auto--sc ce-faceauto" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg><span>Gợi ý ngũ quan tự động</span></button>
              <div class="ce-sec" data-sec="fshape"><p class="ce-sec__t">Dáng mặt</p>
                <div class="ce-row"><label for="ce-smoothFace">Làm mượt viền mặt</label><output for="ce-smoothFace">0</output><input id="ce-smoothFace" type="range" min="0" max="100" step="1" value="0" data-f="smoothFace" data-face disabled /></div>
                <div class="ce-row"><label for="ce-slimFace">Thon mặt</label><output for="ce-slimFace">0</output><input id="ce-slimFace" type="range" min="0" max="100" step="1" value="0" data-f="slimFace" data-face disabled /></div>
                <div class="ce-row"><label for="ce-vLine">Gọt hàm V-Line</label><output for="ce-vLine">0</output><input id="ce-vLine" type="range" min="0" max="100" step="1" value="0" data-f="vLine" data-face disabled /></div>
                <div class="ce-row"><label for="ce-cheekbone">Gò má</label><output for="ce-cheekbone">0</output><input id="ce-cheekbone" type="range" min="-50" max="50" step="1" value="0" data-f="cheekbone" data-face disabled /></div>
                <div class="ce-row"><label for="ce-templePlump">Đầy thái dương</label><output for="ce-templePlump">0</output><input id="ce-templePlump" type="range" min="-50" max="50" step="1" value="0" data-f="templePlump" data-face disabled /></div>
                <div class="ce-row"><label for="ce-cheekPlump">Đầy má hóp</label><output for="ce-cheekPlump">0</output><input id="ce-cheekPlump" type="range" min="-50" max="50" step="1" value="0" data-f="cheekPlump" data-face disabled /></div>
                <div class="ce-row"><label for="ce-doubleChin">Gọt nọng cằm</label><output for="ce-doubleChin">0</output><input id="ce-doubleChin" type="range" min="0" max="100" step="1" value="0" data-f="doubleChin" data-face disabled /></div>
                <div class="ce-row"><label for="ce-chinLength">Chiều dài cằm</label><output for="ce-chinLength">0</output><input id="ce-chinLength" type="range" min="-50" max="50" step="1" value="0" data-f="chinLength" data-face disabled /></div>
                <div class="ce-row"><label for="ce-forehead">Trán cao – thấp</label><output for="ce-forehead">0</output><input id="ce-forehead" type="range" min="-50" max="50" step="1" value="0" data-f="forehead" data-face disabled /></div>
              </div>
              <div class="ce-sec" data-sec="feye"><p class="ce-sec__t">Mắt</p>
                <div class="ce-row"><label for="ce-eyeSize">Mắt to – nhỏ</label><output for="ce-eyeSize">0</output><input id="ce-eyeSize" type="range" min="-50" max="50" step="1" value="0" data-f="eyeSize" data-face disabled /></div>
                <div class="ce-row"><label for="ce-eyeHeight">Mở mí tròn</label><output for="ce-eyeHeight">0</output><input id="ce-eyeHeight" type="range" min="-50" max="50" step="1" value="0" data-f="eyeHeight" data-face disabled /></div>
                <div class="ce-row"><label for="ce-eyeDistance">Khoảng cách mắt</label><output for="ce-eyeDistance">0</output><input id="ce-eyeDistance" type="range" min="-50" max="50" step="1" value="0" data-f="eyeDistance" data-face disabled /></div>
                <div class="ce-row"><label for="ce-eyeTilt">Độ cao đuôi mắt</label><output for="ce-eyeTilt">0</output><input id="ce-eyeTilt" type="range" min="-50" max="50" step="1" value="0" data-f="eyeTilt" data-face disabled /></div>
              </div>
              <div class="ce-sec" data-sec="fnose"><p class="ce-sec__t">Mũi</p>
                <div class="ce-row"><label for="ce-noseWing">Thu cánh mũi</label><output for="ce-noseWing">0</output><input id="ce-noseWing" type="range" min="0" max="100" step="1" value="0" data-f="noseWing" data-face disabled /></div>
                <div class="ce-row"><label for="ce-noseBridge">Thon sống mũi</label><output for="ce-noseBridge">0</output><input id="ce-noseBridge" type="range" min="0" max="100" step="1" value="0" data-f="noseBridge" data-face disabled /></div>
                <div class="ce-row"><label for="ce-noseLength">Nâng – ngắn mũi</label><output for="ce-noseLength">0</output><input id="ce-noseLength" type="range" min="-50" max="50" step="1" value="0" data-f="noseLength" data-face disabled /></div>
                <div class="ce-row"><label for="ce-noseScale">To – nhỏ tổng mũi</label><output for="ce-noseScale">0</output><input id="ce-noseScale" type="range" min="-50" max="50" step="1" value="0" data-f="noseScale" data-face disabled /></div>
              </div>
              <div class="ce-sec" data-sec="fmouth"><p class="ce-sec__t">Môi &amp; Miệng</p>
                <div class="ce-row"><label for="ce-mouthWidth">Rộng – hẹp miệng</label><output for="ce-mouthWidth">0</output><input id="ce-mouthWidth" type="range" min="-50" max="50" step="1" value="0" data-f="mouthWidth" data-face disabled /></div>
                <div class="ce-row"><label for="ce-upperLip">Môi trên dày – mỏng</label><output for="ce-upperLip">0</output><input id="ce-upperLip" type="range" min="-50" max="50" step="1" value="0" data-f="upperLip" data-face disabled /></div>
                <div class="ce-row"><label for="ce-lowerLip">Môi dưới dày – mỏng</label><output for="ce-lowerLip">0</output><input id="ce-lowerLip" type="range" min="-50" max="50" step="1" value="0" data-f="lowerLip" data-face disabled /></div>
                <div class="ce-row"><label for="ce-smileLift">Khóe môi cười</label><output for="ce-smileLift">0</output><input id="ce-smileLift" type="range" min="0" max="100" step="1" value="0" data-f="smileLift" data-face disabled /></div>
                <div class="ce-row"><label for="ce-mouthHeight">Độ cao miệng</label><output for="ce-mouthHeight">0</output><input id="ce-mouthHeight" type="range" min="-50" max="50" step="1" value="0" data-f="mouthHeight" data-face disabled /></div>
              </div>
            </div>
            <div class="ce-subp" data-sub="bsub" hidden>
              <p class="ce-facestat ce-posestat" data-need="pose">Mở ảnh có dáng người để chỉnh vóc dáng AI (Cọ nắn thủ công luôn dùng được).</p>
              <button type="button" class="ce-auto ce-auto--sc ce-bodyauto" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg><span>Gợi ý vóc dáng tự động</span></button>
              <div class="ce-sec" data-sec="bupper"><p class="ce-sec__t">Thân &amp; Eo</p>
                <div class="ce-row"><label for="ce-bodySlim">Thon dáng tổng thể</label><output for="ce-bodySlim">0</output><input id="ce-bodySlim" type="range" min="0" max="100" step="1" value="0" data-b="bodySlim" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-headSize">Thu nhỏ đầu</label><output for="ce-headSize">0</output><input id="ce-headSize" type="range" min="0" max="100" step="1" value="0" data-b="headSize" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-shoulderWidth">Thu gọn vai</label><output for="ce-shoulderWidth">0</output><input id="ce-shoulderWidth" type="range" min="-50" max="50" step="1" value="0" data-b="shoulderWidth" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-armSlim">Thon bắp tay</label><output for="ce-armSlim">0</output><input id="ce-armSlim" type="range" min="0" max="100" step="1" value="0" data-b="armSlim" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-waistSlim">Bóp eo con kiến</label><output for="ce-waistSlim">0</output><input id="ce-waistSlim" type="range" min="0" max="100" step="1" value="0" data-b="waistSlim" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-bellySlim">Bóp bụng phẳng</label><output for="ce-bellySlim">0</output><input id="ce-bellySlim" type="range" min="0" max="100" step="1" value="0" data-b="bellySlim" data-pose disabled /></div>
              </div>
              <div class="ce-sec" data-sec="bbust"><p class="ce-sec__t">Vòng 1</p>
                <div class="ce-mkb ce-busttools">
                  <div class="ce-mkb__btns">
                    <button type="button" class="ce-mkb__b ce-bustpin" aria-pressed="false" data-pose-btn disabled>Đặt tâm ngực trên ảnh</button>
                    <button type="button" class="ce-mkb__b ce-bustrst" data-pose-btn disabled>Mặc định</button>
                  </div>
                </div>
                <div class="ce-row"><label for="ce-bustSize">To – nhỏ vòng 1</label><output for="ce-bustSize">0</output><input id="ce-bustSize" type="range" min="-50" max="50" step="1" value="0" data-b="bustSize" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-bustLift">Nâng ngực cao</label><output for="ce-bustLift">0</output><input id="ce-bustLift" type="range" min="0" max="100" step="1" value="0" data-b="bustLift" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-bustGather">Gom khe ngực</label><output for="ce-bustGather">0</output><input id="ce-bustGather" type="range" min="-50" max="50" step="1" value="0" data-b="bustGather" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-bustUpper">Đầy ngực trên</label><output for="ce-bustUpper">0</output><input id="ce-bustUpper" type="range" min="-50" max="50" step="1" value="0" data-b="bustUpper" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-armpitSlim">Gọn mỡ nách</label><output for="ce-armpitSlim">0</output><input id="ce-armpitSlim" type="range" min="0" max="100" step="1" value="0" data-b="armpitSlim" data-pose disabled /></div>
              </div>
              <div class="ce-sec" data-sec="blower"><p class="ce-sec__t">Hông &amp; Chân</p>
                <div class="ce-row"><label for="ce-hipWidth">Nở hông S-line</label><output for="ce-hipWidth">0</output><input id="ce-hipWidth" type="range" min="-50" max="50" step="1" value="0" data-b="hipWidth" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-legLength">Kéo dài chân</label><output for="ce-legLength">0</output><input id="ce-legLength" type="range" min="0" max="100" step="1" value="0" data-b="legLength" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-heightBoost">Tăng chiều cao</label><output for="ce-heightBoost">0</output><input id="ce-heightBoost" type="range" min="0" max="100" step="1" value="0" data-b="heightBoost" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-thighSlim">Thon đùi</label><output for="ce-thighSlim">0</output><input id="ce-thighSlim" type="range" min="0" max="100" step="1" value="0" data-b="thighSlim" data-pose disabled /></div>
                <div class="ce-row"><label for="ce-calfSlim">Thon bắp chân</label><output for="ce-calfSlim">0</output><input id="ce-calfSlim" type="range" min="0" max="100" step="1" value="0" data-b="calfSlim" data-pose disabled /></div>
              </div>
              <div class="ce-sec" data-sec="bliq"><p class="ce-sec__t">Cọ nắn thủ công Pro</p>
                <div class="ce-mkb ce-liqbox">
                  <div class="ce-mkb__btns ce-liqmodes">
                    <button type="button" class="ce-mkb__b" data-liq="push" aria-pressed="false" disabled>Đẩy nắn</button>
                    <button type="button" class="ce-mkb__b" data-liq="pinch" aria-pressed="false" disabled>Bóp gọn</button>
                    <button type="button" class="ce-mkb__b" data-liq="bloat" aria-pressed="false" disabled>Làm đầy</button>
                    <button type="button" class="ce-mkb__b" data-liq="freeze" aria-pressed="false" disabled>Khóa nền</button>
                    <button type="button" class="ce-mkb__b ce-mkb__b--wide" data-liq="erase" aria-pressed="false" disabled>Phục hồi vùng nắn</button>
                  </div>
                  <div class="ce-row ce-mkb__size"><label for="ce-liqSize">Cỡ cọ</label><output for="ce-liqSize">72</output><input id="ce-liqSize" type="range" min="20" max="220" step="1" value="72" disabled /></div>
                  <div class="ce-row ce-mkb__size"><label for="ce-liqStr">Lực nắn</label><output for="ce-liqStr">50%</output><input id="ce-liqStr" type="range" min="10" max="100" step="1" value="50" disabled /></div>
                  <div class="ce-mkb__btns ce-liqacts">
                    <button type="button" class="ce-mkb__b ce-liqclrw" disabled>Xoá nét nắn</button>
                    <button type="button" class="ce-mkb__b ce-liqclrf" disabled>Xoá khóa nền</button>
                  </div>
                </div>
              </div>
            </div>
<?php elseif ($gid === 'quick'): ?>
            <div class="ce-miracle">
              <div class="ce-mstage">
                <i class="ce-mstage__aur" aria-hidden="true"></i><i class="ce-mstage__aur ce-mstage__aur--2" aria-hidden="true"></i>
                <button type="button" class="ce-mbtn" disabled aria-label="Làm đẹp Miracle: một chạm, máy tự làm ảnh đẹp nhất">
                  <canvas class="ce-gemfx ce-gemfx--sau" aria-hidden="true"></canvas><canvas class="ce-xt3d" aria-hidden="true"></canvas><canvas class="ce-gemfx ce-gemfx--truoc" aria-hidden="true"></canvas><i class="ce-mbtn__ring" aria-hidden="true"></i><i class="ce-mbtn__ring ce-mbtn__ring--2" aria-hidden="true"></i>
                  <svg class="ce-mbtn__ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z"/><path d="M18.5 14c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/><path d="M5 16.5c.2 1.3.9 2 2.2 2.2-1.3.2-2 .9-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-.9 2.2-2.2z"/></svg>
                </button>
                <p class="ce-mtitle"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></p>
                <p class="ce-msub">Đẹp chỉ bằng 1 chạm</p>
              </div>
              <p class="ce-mnote">Máy đọc ảnh như một thợ chỉnh ảnh,<br>tự cân sáng, màu, nhiễu, độ nét và da.</p>
              <ul class="ce-mdid" hidden aria-label="Những gì phép thuật đã làm"></ul>
              <div class="ce-row ce-mint" hidden>
                <label for="ce-int">Mức phép thuật</label><output for="ce-int">100</output>
                <input id="ce-int" type="range" min="0" max="1.5" step="0.01" value="1" data-p="int" disabled />
              </div>
            </div>
<?php elseif ($gid === 'blend'): ?>
            <div class="ce-my">
              <p class="ce-my__t">Bộ màu của tôi</p>
              <p class="ce-my__h">Lưu Ánh sáng, Đường cong, Màu sắc và Làn da đang chỉnh.</p>
              <div class="ce-my__new">
                <input type="text" class="ce-my__name" maxlength="40" placeholder="Đặt tên bộ màu" aria-label="Tên bộ màu" autocomplete="off" disabled />
                <button type="button" class="ce-my__save" disabled>Lưu</button>
              </div>
              <ul class="ce-my__list"></ul>
              <p class="ce-my__empty">Chưa có bộ màu nào.</p>
              <div class="ce-my__io">
                <button type="button" class="ce-zbtn" data-my="export" disabled>Xuất tệp</button>
                <button type="button" class="ce-zbtn" data-my="import">Nhập tệp</button>
                <input type="file" class="ce-my__file" accept=".json,application/json" hidden />
              </div>
            </div>
            <div class="ce-bstr">
              <div class="ce-row">
                <label for="ce-bint">Độ mạnh</label><output for="ce-bint">100</output>
                <input id="ce-bint" type="range" min="0" max="1.5" step="0.01" value="1" data-p="bint" disabled />
              </div>
              <button type="button" class="ce-wheel__clr ce-blend__off" disabled>Bỏ kiểu màu</button>
            </div>
            <div class="ce-sec" data-sec="bl-studio"><p class="ce-sec__t">Studio &amp; Chân dung</p><div class="ce-blends" data-cat="studio" role="list"></div></div>
            <div class="ce-sec" data-sec="bl-film"><p class="ce-sec__t">Phim &amp; Nhật Bản</p><div class="ce-blends" data-cat="film" role="list"></div></div>
            <div class="ce-sec" data-sec="bl-outdoor"><p class="ce-sec__t">Nắng &amp; Ngoại cảnh</p><div class="ce-blends" data-cat="outdoor" role="list"></div></div>
            <div class="ce-sec" data-sec="bl-wedding"><p class="ce-sec__t">Cưới &amp; Tiệc</p><div class="ce-blends" data-cat="wedding" role="list"></div></div>
            <div class="ce-sec" data-sec="bl-cinema"><p class="ce-sec__t">Điện ảnh &amp; Cổ điển</p><div class="ce-blends" data-cat="cinema" role="list"></div></div>
            <div class="ce-sec" data-sec="bl-mono"><p class="ce-sec__t">Đen trắng Pro</p><div class="ce-blends" data-cat="mono" role="list"></div></div>
<?php elseif ($gid === 'collage'): ?>
            <div class="ce-co__grid ce-co__grid--2 ce-co__mode" role="radiogroup" aria-label="Kiểu ghép">
              <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="mode" data-v="ba" role="radio" aria-checked="true" disabled><span>Trước / Sau</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="mode" data-v="multi" role="radio" aria-checked="false" disabled><span>Nhiều ảnh</span></button>
            </div>
            <div class="ce-co__ba">
            <div class="ce-co__ims">
              <div class="ce-co__im" data-side="b">
                <p class="ce-co__il">Ảnh Trước</p>
                <canvas class="ce-co__bt" width="240" height="300" aria-label="Ảnh Trước đang dùng. Kéo để chọn phần giữ lại."></canvas>
                <button type="button" class="ce-zbtn ce-co__dlb" data-co="pick" data-v="b" disabled>Đổi ảnh</button>
                <button type="button" class="ce-zbtn ce-co__dlb" data-co="reset" data-v="b" hidden>Về ảnh gốc</button>
                <input type="file" accept="image/*" hidden />
              </div>
              <div class="ce-co__im" data-side="a">
                <p class="ce-co__il">Ảnh Sau</p>
                <canvas class="ce-co__bt" width="240" height="300" aria-label="Ảnh Sau đang dùng. Kéo để chọn phần giữ lại."></canvas>
                <button type="button" class="ce-zbtn ce-co__dlb" data-co="pick" data-v="a" disabled>Đổi ảnh</button>
                <button type="button" class="ce-zbtn ce-co__dlb" data-co="reset" data-v="a" hidden>Về ảnh đã chỉnh</button>
                <input type="file" accept="image/*" hidden />
              </div>
            </div>
            <p class="ce-co__bh" hidden>Lăn chuột trên ảnh để phóng to, kéo để di chuyển khung.</p>
            <p class="ce-co__t">Bố cục</p>
            <div class="ce-co__grid ce-co__grid--3" role="radiogroup" aria-label="Bố cục Trước / Sau">
              <button type="button" class="ce-co__b is-on" data-co="lay" data-v="side" role="radio" aria-checked="true" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="2" y="3" width="11" height="14" rx="2"/><rect x="15" y="3" width="11" height="14" rx="2"/></svg><span>Cạnh nhau</span></button>
              <button type="button" class="ce-co__b" data-co="lay" data-v="stack" role="radio" aria-checked="false" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="6" y="1.5" width="16" height="7.5" rx="2"/><rect x="6" y="11" width="16" height="7.5" rx="2"/></svg><span>Trên – dưới</span></button>
              <button type="button" class="ce-co__b" data-co="lay" data-v="split" role="radio" aria-checked="false" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="3" y="2" width="22" height="16" rx="2"/><path d="M14 2v16"/><circle cx="14" cy="10" r="2.6"/></svg><span>Chia dọc</span></button>
              <button type="button" class="ce-co__b" data-co="lay" data-v="splitv" role="radio" aria-checked="false" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="3" y="2" width="22" height="16" rx="2"/><path d="M3 10h22"/><circle cx="14" cy="10" r="2.6"/></svg><span>Chia ngang</span></button>
              <button type="button" class="ce-co__b" data-co="lay" data-v="dia1" role="radio" aria-checked="false" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="3" y="2" width="22" height="16" rx="2"/><path d="M18 2L10 18"/><circle cx="14" cy="10" r="2.6"/></svg><span>Chéo /</span></button>
              <button type="button" class="ce-co__b" data-co="lay" data-v="dia2" role="radio" aria-checked="false" disabled><svg viewBox="0 0 28 20" aria-hidden="true"><rect x="3" y="2" width="22" height="16" rx="2"/><path d="M10 2L18 18"/><circle cx="14" cy="10" r="2.6"/></svg><span>Chéo \</span></button>
            </div>
            <div class="ce-row ce-co__pos" hidden><label for="ce-co-pos">Vị trí đường chia</label><output for="ce-co-pos">50</output><input id="ce-co-pos" type="range" min="0.1" max="0.9" step="0.01" value="0.5" disabled /></div>
            <div class="ce-row ce-co__pos" hidden><label for="ce-co-knob">Cỡ núm kéo</label><output for="ce-co-knob">55</output><input id="ce-co-knob" type="range" min="0.2" max="1.2" step="0.01" value="0.55" disabled /></div>
            <p class="ce-co__t">Tỉ lệ ảnh ghép</p>
            <div class="ce-co__grid ce-co__grid--5" role="radiogroup" aria-label="Tỉ lệ ảnh ghép">
              <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="ratio" data-v="auto" role="radio" aria-checked="true" disabled><span>Theo ảnh</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="ratio" data-v="1" role="radio" aria-checked="false" disabled><span>1:1</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="ratio" data-v="0.8" role="radio" aria-checked="false" disabled><span>4:5</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="ratio" data-v="0.5625" role="radio" aria-checked="false" disabled><span>9:16</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="ratio" data-v="1.7778" role="radio" aria-checked="false" disabled><span>16:9</span></button>
            </div>
            </div>
            <div class="ce-co__mm" hidden>
              <p class="ce-note2">Chọn số ảnh và khung mẫu, rồi bấm vào ô để thêm ảnh. Kéo ảnh trong ô để chọn phần giữ lại, nhấp đúp để đổi ảnh, lăn chuột để phóng to, kéo núm trên ô để xoay, bấm Delete để xoá ảnh.</p>
              <p class="ce-co__t">Số ảnh</p>
              <div class="ce-co__grid ce-co__grid--3" role="radiogroup" aria-label="Số ảnh">
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mcount" data-v="2" role="radio" aria-checked="false" disabled><span>2 ảnh</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mcount" data-v="3" role="radio" aria-checked="false" disabled><span>3 ảnh</span></button>
                <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="mcount" data-v="4" role="radio" aria-checked="true" disabled><span>4 ảnh</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mcount" data-v="5" role="radio" aria-checked="false" disabled><span>5 ảnh</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mcount" data-v="6" role="radio" aria-checked="false" disabled><span>6 ảnh</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mcount" data-v="9" role="radio" aria-checked="false" disabled><span>9 ảnh</span></button>
              </div>
              <p class="ce-co__t">Khung mẫu</p>
              <div class="ce-co__tpl" role="radiogroup" aria-label="Khung mẫu"></div>
              <button type="button" class="ce-zbtn ce-co__dlb ce-co__madd" data-co="madd" disabled>Chọn nhiều ảnh cùng lúc</button>
              <input type="file" accept="image/*" multiple hidden class="ce-co__mfile" />
              <input type="file" accept="image/*" hidden class="ce-co__mone" />
              <div class="ce-co__cell" hidden>
                <p class="ce-co__t">Ô đang chọn</p>
                <div class="ce-co__grid ce-co__grid--3">
                  <button type="button" class="ce-co__b ce-co__b--s" data-co="mcell" data-v="repl" disabled><span>Đổi ảnh</span></button>
                  <button type="button" class="ce-co__b ce-co__b--s" data-co="mcell" data-v="swap" disabled><span>Đổi chỗ</span></button>
                  <button type="button" class="ce-co__b ce-co__b--s" data-co="mcell" data-v="del" disabled><span>Xoá ảnh</span></button>
                </div>
                <div class="ce-row"><label for="ce-co-mz">Phóng to ảnh trong ô</label><output for="ce-co-mz">1.0×</output><input id="ce-co-mz" type="range" min="1" max="3" step="0.01" value="1" disabled /></div>
              </div>
              <p class="ce-co__t">Tỉ lệ ảnh ghép</p>
              <div class="ce-co__grid ce-co__grid--5" role="radiogroup" aria-label="Tỉ lệ ảnh ghép nhiều ảnh">
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mratio" data-v="1" role="radio" aria-checked="false" disabled><span>1:1</span></button>
                <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="mratio" data-v="0.8" role="radio" aria-checked="true" disabled><span>4:5</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mratio" data-v="0.75" role="radio" aria-checked="false" disabled><span>3:4</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mratio" data-v="0.5625" role="radio" aria-checked="false" disabled><span>9:16</span></button>
                <button type="button" class="ce-co__b ce-co__b--s" data-co="mratio" data-v="1.7778" role="radio" aria-checked="false" disabled><span>16:9</span></button>
              </div>
            </div>
            <div class="ce-row"><label for="ce-co-gap">Khoảng cách và viền</label><output for="ce-co-gap">25</output><input id="ce-co-gap" type="range" min="0" max="1" step="0.01" value="0.25" disabled /></div>
            <div class="ce-row"><label for="ce-co-rad">Bo góc</label><output for="ce-co-rad">20</output><input id="ce-co-rad" type="range" min="0" max="1" step="0.01" value="0.2" disabled /></div>
            <div class="ce-co__ba">
            <p class="ce-co__t">Nhãn</p>
            <div class="ce-co__lab">
              <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="lab" aria-pressed="true" disabled><span>Hiện nhãn</span></button>
              <input class="ce-co__in" id="ce-co-tb" type="text" maxlength="14" value="Trước" aria-label="Chữ nhãn ảnh gốc" disabled />
              <input class="ce-co__in" id="ce-co-ta" type="text" maxlength="14" value="Sau" aria-label="Chữ nhãn ảnh đã chỉnh" disabled />
            </div>
            <div class="ce-row"><label for="ce-co-sz">Cỡ nhãn</label><output for="ce-co-sz">50</output><input id="ce-co-sz" type="range" min="0" max="1" step="0.01" value="0.5" disabled /></div>
            <div class="ce-co__grid ce-co__grid--2" role="radiogroup" aria-label="Vị trí nhãn">
              <button type="button" class="ce-co__b ce-co__b--s is-on" data-co="at" data-v="top" role="radio" aria-checked="true" disabled><span>Nhãn ở trên</span></button>
              <button type="button" class="ce-co__b ce-co__b--s" data-co="at" data-v="bottom" role="radio" aria-checked="false" disabled><span>Nhãn ở dưới</span></button>
            </div>
            </div>
            <p class="ce-co__t">Màu nền</p>
            <div class="ce-co__sw" role="radiogroup" aria-label="Màu nền">
              <button type="button" class="ce-co__s is-on" data-co="bg" data-v="#f4ebdc" style="--c:#f4ebdc" role="radio" aria-checked="true" aria-label="Kem" disabled></button>
              <button type="button" class="ce-co__s" data-co="bg" data-v="#ffffff" style="--c:#ffffff" role="radio" aria-checked="false" aria-label="Trắng" disabled></button>
              <button type="button" class="ce-co__s" data-co="bg" data-v="#120d09" style="--c:#120d09" role="radio" aria-checked="false" aria-label="Đen" disabled></button>
              <button type="button" class="ce-co__s" data-co="bg" data-v="#3a281a" style="--c:#3a281a" role="radio" aria-checked="false" aria-label="Nâu" disabled></button>
              <button type="button" class="ce-co__s" data-co="bg" data-v="#e49c23" style="--c:#e49c23" role="radio" aria-checked="false" aria-label="Cam vàng" disabled></button>
              <label class="ce-co__s ce-co__s--pick" aria-label="Màu tuỳ chọn" title="Màu tuỳ chọn"><input type="color" data-co="bgc" value="#f4ebdc" disabled /></label>
            </div>
            <div class="ce-co__dl">
              <button type="button" class="ce-zbtn ce-co__dlb" data-co="dl" data-v="jpg" disabled>Tải ảnh ghép (JPG)</button>
              <button type="button" class="ce-zbtn ce-co__dlb" data-co="dl" data-v="png" disabled>Tải PNG</button>
            </div>
<?php elseif ($gid === 'crop'): ?>
            <p class="ce-note2">Kéo khung trên ảnh để chọn phần giữ lại, kéo góc để đổi cỡ. Đóng bảng hoặc sang nhóm khác là ảnh được cắt.</p>
            <div class="ce-row ce-row--angle">
              <label for="ce-angle">Xoay nghiêng</label>
              <output for="ce-angle">0.0°</output>
              <input id="ce-angle" type="range" min="-45" max="45" step="0.1" value="0" data-geo disabled />
            </div>
            <div class="ce-crop-acts">
              <button type="button" class="ce-zbtn" data-crop="rot" disabled>Xoay 90°</button>
              <button type="button" class="ce-zbtn" data-crop="mirror" aria-pressed="false" disabled>Lật ngang</button>
              <button type="button" class="ce-zbtn" data-crop="flip" disabled>Đổi dọc ↔ ngang</button>
              <button type="button" class="ce-zbtn" data-crop="reset" disabled>Bỏ cắt</button>
            </div>
            <div class="ce-ratios" role="radiogroup" aria-label="Tỉ lệ khung cắt">
<?php foreach ($ratios as [$rid, $rn, $rw, $rh, $rnote]): $bw = $rw > 0 ? 22 * min(1, $rw / $rh) : 20; $bh = $rh > 0 ? 22 * min(1, $rh / $rw) : 20; ?>
              <button type="button" class="ce-ratio<?php echo $rid === 'free' ? ' is-on' : ''; ?>" role="radio" aria-checked="<?php echo $rid === 'free' ? 'true' : 'false'; ?>" data-r="<?php echo $rid; ?>" data-w="<?php echo $rw; ?>" data-h="<?php echo $rh; ?>" disabled><i class="ce-ratio__box<?php echo $rw <= 0 ? ' is-' . $rid : ''; ?>" style="width: <?php echo round($bw); ?>px; height: <?php echo round($bh); ?>px" aria-hidden="true"></i><b><?php echo esc_html($rn); ?></b><small><?php echo esc_html($rnote); ?></small></button>
<?php endforeach; ?>
            </div>
<?php elseif ($gid === 'curve'): ?>
            <div class="ce-cvch" role="tablist" aria-label="Kênh màu">
<?php foreach ([['m', 'RGB', '#f4ebdc'], ['r', 'Đỏ', '#ff5d5d'], ['g', 'Lục', '#5fd47a'], ['b', 'Lam', '#5d8dff']] as $i => [$ch, $cn, $cc]): ?>
              <button type="button" class="ce-cvch__b<?php echo $i === 0 ? ' is-on' : ''; ?>" role="tab" aria-selected="<?php echo $i === 0 ? 'true' : 'false'; ?>" data-ch="<?php echo $ch; ?>" style="--c: <?php echo $cc; ?>" disabled><i aria-hidden="true"></i><?php echo esc_html($cn); ?></button>
<?php endforeach; ?>
            </div>
            <div class="ce-curve"><canvas class="ce-curve__cv" width="480" height="480" aria-label="Đường cong: bấm để thêm điểm, kéo để uốn, kéo điểm ra ngoài khung để xoá"></canvas></div>
            <div class="ce-cvsplit" role="group" aria-label="Mốc chia dải sáng tối"><div>
<?php foreach (['Mốc vùng tối', 'Mốc giữa', 'Mốc vùng sáng'] as $i => $n): ?>
              <button type="button" aria-label="<?php echo $n; ?>" title="Kéo để dời mốc · bấm đúp để về mặc định" style="left: <?php echo ($i + 1) * 25; ?>%" disabled></button>
<?php endforeach; ?>
            </div></div>
            <div class="ce-cvreg">
              <div class="ce-row"><label for="ce-cv-hi">Vùng sáng</label><output for="ce-cv-hi">0</output><input id="ce-cv-hi" type="range" min="-100" max="100" step="1" value="0" data-cvr="hi" disabled /></div>
              <div class="ce-row"><label for="ce-cv-li">Trung sáng</label><output for="ce-cv-li">0</output><input id="ce-cv-li" type="range" min="-100" max="100" step="1" value="0" data-cvr="li" disabled /></div>
              <div class="ce-row"><label for="ce-cv-da">Trung tối</label><output for="ce-cv-da">0</output><input id="ce-cv-da" type="range" min="-100" max="100" step="1" value="0" data-cvr="da" disabled /></div>
              <div class="ce-row"><label for="ce-cv-sh">Vùng tối</label><output for="ce-cv-sh">0</output><input id="ce-cv-sh" type="range" min="-100" max="100" step="1" value="0" data-cvr="sh" disabled /></div>
            </div>
            <p class="ce-curve__info">Bấm để thêm điểm · kéo điểm ra ngoài để xoá</p>
            <div class="ce-cvpre" role="group" aria-label="Đường cong có sẵn">
              <button type="button" class="ce-cvcard" data-cv="studio" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 25C9 20 15 11 25 3"/></svg><span>Trong trẻo</span></button>
              <button type="button" class="ce-cvcard" data-cv="softs" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 25C10 23 18 5 25 3"/></svg><span>Khối S mượt</span></button>
              <button type="button" class="ce-cvcard" data-cv="kodak" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 23.5C9 21 18 7.5 25 4.5"/></svg><span>Phim Kodak</span></button>
              <button type="button" class="ce-cvcard" data-cv="korea" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 24C8 16.5 16 8 25 3.5"/></svg><span>Hàn Quốc</span></button>
              <button type="button" class="ce-cvcard" data-cv="warm" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 24C10 19.5 16.5 9 25 4.2"/></svg><span>Nắng ấm</span></button>
              <button type="button" class="ce-cvcard" data-cv="cinema" disabled><svg viewBox="0 0 28 28" aria-hidden="true"><path class="cv-ref" d="M3 25L25 3"/><path class="cv-ln" d="M3 25C11 24 17 8.5 25 4"/></svg><span>Điện ảnh</span></button>
            </div>
<?php else: if ($gid === 'light'): ?>
            <button type="button" class="ce-auto" title="Đo ảnh (và khuôn mặt nếu có) rồi tự cân độ sáng, tương phản, vùng sáng, vùng tối và cân màu" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg>Tự động chỉnh sáng</button>
            <div class="ce-lv" role="group" aria-label="Chọn điểm đen và điểm trắng trên ảnh">
              <button type="button" class="ce-lv__b" data-lv="b" aria-pressed="false" title="Bấm rồi bấm lên chỗ cần thành đen sâu nhất" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 6.5l4 4M15 5l2-2a2.1 2.1 0 0 1 3 3l-2 2M14 7l-8.5 8.5L4 20l4.5-1.5L17 10"/></svg><span>Điểm đen</span><i aria-hidden="true"></i></button>
              <button type="button" class="ce-lv__b" data-lv="w" aria-pressed="false" title="Bấm rồi bấm lên chỗ cần thành trắng sáng nhất" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 6.5l4 4M15 5l2-2a2.1 2.1 0 0 1 3 3l-2 2M14 7l-8.5 8.5L4 20l4.5-1.5L17 10"/></svg><span>Điểm trắng</span><i aria-hidden="true"></i></button>
            </div>
<?php endif; $sec = false; foreach ($list as [$key, $name, $min, $max, $step, $attr, $def]): ?>
<?php if ($key === '#'): ?>
<?php if ($sec): ?>            </div>
<?php endif; $sec = true; ?>
            <div class="ce-sec"<?php echo isset($secKey[$name]) && in_array($gid, ['makeup', 'light', 'detail'], true) ? ' data-sec="' . $secKey[$name] . '"' : ''; ?>><p class="ce-sec__t"><?php echo esc_html($name); ?></p>
<?php $cbm = ['Môi' => 'lips', 'Má hồng' => 'blush', 'Chân mày' => 'brow', 'Glow bông' => 'bloom']; if (($gid === 'makeup' || $gid === 'detail') && isset($cbm[$name])) $renderCbox($cbm[$name]); ?>
<?php continue; endif; ?>
            <div class="ce-row<?php echo isset($trk[$key]) ? ' ce-row--trk' : ''; ?>"<?php echo isset($trk[$key]) ? ' style="--trk: ' . $trk[$key] . '"' : ''; ?>>
              <label for="ce-<?php echo $key; ?>"><?php echo esc_html($name); ?></label>
              <output for="ce-<?php echo $key; ?>">0</output>
              <input id="ce-<?php echo $key; ?>" type="range" min="<?php echo $min; ?>" max="<?php echo $max; ?>" step="<?php echo $step; ?>" value="<?php echo $def; ?>" data-<?php echo $attr; ?>="<?php echo $key; ?>"<?php echo ($gid === 'face' || $gid === 'makeup' || $key === 'sculpt' || $key === 'sculptSoft' || $key === 'sculptHand' || $key === 'sculptHandSoft' || $key === 'sculptLi' || $key === 'sculptDa' || $key === 'handLi' || $key === 'handDa' || $key === 'cHi' || $key === 'cSh') ? ' data-face' : ''; ?> disabled />
            </div>
<?php endforeach; if ($sec): ?>
            </div>
<?php endif; ?>
<?php if ($gid === 'makeup'): /* Đánh khối */ ?>
            <div class="ce-sec" data-sec="contour"><p class="ce-sec__t">Đánh khối</p>
            <div class="ce-row">
              <label for="ce-sculpt">Nổi khối 3D (theo sáng thật)</label>
              <output for="ce-sculpt">0</output>
              <input id="ce-sculpt" type="range" min="0" max="1" step="0.01" value="0" data-k="sculpt" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptLi">Tăng sáng khối</label>
              <output for="ce-sculptLi">55</output>
              <input id="ce-sculptLi" type="range" min="0" max="1" step="0.01" value="0.55" data-k="sculptLi" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptDa">Tăng tối khối</label>
              <output for="ce-sculptDa">55</output>
              <input id="ce-sculptDa" type="range" min="0" max="1" step="0.01" value="0.55" data-k="sculptDa" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptNose">Nhấn khối sống mũi</label>
              <output for="ce-sculptNose">0</output>
              <input id="ce-sculptNose" type="range" min="0" max="1" step="0.01" value="0" data-k="sculptNose" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptSoft">Độ mềm khối</label>
              <output for="ce-sculptSoft">35</output>
              <input id="ce-sculptSoft" type="range" min="0" max="1" step="0.01" value="0.35" data-k="sculptSoft" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptHand">Độ mạnh nét cọ</label>
              <output for="ce-sculptHand">50</output>
              <input id="ce-sculptHand" type="range" min="0" max="1" step="0.01" value="0.5" data-k="sculptHand" data-face disabled />
            </div>
            <div class="ce-row">
              <label for="ce-sculptHandSoft">Độ mềm nét cọ</label>
              <output for="ce-sculptHandSoft">50</output>
              <input id="ce-sculptHandSoft" type="range" min="0" max="1" step="0.01" value="0.5" data-k="sculptHandSoft" data-face disabled />
            </div>
            </div>
<?php endif; ?>
<?php if ($gid === 'color'): ?>
            <div class="ce-sub" role="tablist" aria-label="Công cụ màu">
              <button type="button" class="ce-sub__b is-on" role="tab" aria-selected="true" data-sub="mix">Trộn màu</button>
              <button type="button" class="ce-sub__b" role="tab" aria-selected="false" data-sub="grade">Phối màu</button>
            </div>
            <div class="ce-subp" data-sub="mix"><?php $renderMix(); ?></div>
            <div class="ce-subp" data-sub="grade" hidden><?php $renderGrade(); ?></div>
<?php endif; ?>
<?php endif; ?>
          </div></div>
        </section>
<?php endforeach; ?>
          </div>
          <div class="ce-pfoot"><button type="button" class="ce-zbtn ce-greset" disabled title="Đưa các thanh của nhóm này về mặc định"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5V9H9"/></svg><span>Đặt lại nhóm</span></button><button type="button" class="ce-zbtn ce-done" title="Thu bảng công cụ lại để rộng chỗ xem ảnh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.8 4.2 4.2L18.5 7.6"/></svg><span>Xong</span></button></div>
        </aside>
      </div>
    </div>
  </main>

<?php xh_part_footer(); ?>
  <footer class="glw-foot">
    <a class="glw-bar__back" data-l href="/"><span aria-hidden="true">←</span> <span>Về Xuân Hào</span></a>
    <nav class="glw-foot__lang" aria-label="Ngôn ngữ"><a href="/chinh-anh/" hreflang="vi" lang="vi">VI</a><a href="/en/chinh-anh/" hreflang="en" lang="en">EN</a><a href="/ja/chinh-anh/" hreflang="ja" lang="ja">JP</a></nav>
    <p class="glw-foot__copy">© 2026 Xuân Hào · Miracle Glow</p>
  </footer>
  <?php xh_vite_js('src/chinh-anh.js'); wp_footer(); ?>
</body>
</html>
