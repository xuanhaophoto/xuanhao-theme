<?php /* Trang Chỉnh ảnh cho thành viên: /chinh-anh/. Ảnh xử lý ngay trên máy khách bằng WebGL (src/core/photoeditor.js), không tải lên web.
   Có: làm đẹp nhanh (kiểu có sẵn + tự chỉnh sáng), làn da kiểu Portraiture, khuôn mặt tự động (MediaPipe), trang điểm, ánh sáng, màu, chi tiết,
   so sánh trước/sau, hoàn tác/làm lại. Chỉ tiếng Việt, không cho Google lập chỉ mục. Khoá cho thành viên: làm ở bước đăng ký / đăng nhập.
   Mỗi thanh: [khoá, tên, min, max, bước, nhóm thuộc tính, mặc định]; 'k' = tham số shader (photoeditor), 'f' = chỉnh khuôn mặt tự động (facefx). */
$groups = [
  ['quick', 'Làm đẹp Miracle', []],
  ['blend', 'Blend màu nhanh', []],
  ['crop', 'Cắt ảnh', []],
  ['skin', 'Làn da', [['skin', 'Mịn da', 0, 1, 0.01, 'k', 0], ['keep', 'Giữ kết cấu da', 0, 1, 0.01, 'k', 0.35], ['skinDet', 'Chi tiết da (làm nét hạt da)', 0, 1, 0.01, 'k', 0], ['even', 'Đều màu da', 0, 1, 0.01, 'k', 0], ['redu', 'Giảm đỏ da', 0, 1, 0.01, 'k', 0], ['glow', 'Sáng da', 0, 1, 0.01, 'k', 0], ['warm', 'Ấm da', -1, 1, 0.01, 'k', 0], ['sculpt', 'Khối sáng tối khuôn mặt', 0, 1, 0.01, 'k', 0], ['sculptSoft', 'Độ toả khối', 0, 1, 0.01, 'k', 0.5], ['skinR', 'Phạm vi da', -1, 1, 0.01, 'k', 0]]],
  ['face', 'Khuôn mặt', [['jaw', 'Thon mặt', -1, 1, 0.01, 'f', 0], ['chin', 'Cằm V-line', -1, 1, 0.01, 'f', 0], ['eyeBig', 'Mắt to', -1, 1, 0.01, 'f', 0], ['nose', 'Mũi thon', -1, 1, 0.01, 'f', 0], ['smile', 'Nụ cười', -1, 1, 0.01, 'f', 0]]],
  // Trang điểm chia 5 phần (dòng '#' = tiêu đề phần); phần nào cũng có thanh Độ toả để mép mềm khi vùng nhận diện lệch chút
  ['makeup', 'Trang điểm', [['#', 'Môi', 0, 0, 0, '', 0], ['lips', 'Son môi', 0, 1, 0.01, 'k', 0], ['lipTone', 'Đậm nhạt son', -1, 1, 0.01, 'k', 0], ['lipSoft', 'Độ toả son', 0, 1, 0.01, 'k', 0.3], ['#', 'Răng', 0, 0, 0, '', 0], ['teeth', 'Trắng răng (khử ố vàng)', 0, 1, 0.01, 'k', 0], ['teethB', 'Sáng răng', 0, 1, 0.01, 'k', 0], ['teethSoft', 'Độ toả răng', 0, 1, 0.01, 'k', 0.3], ['#', 'Mắt', 0, 0, 0, '', 0], ['eyes', 'Sáng mắt', 0, 1, 0.01, 'k', 0], ['lid', 'Phấn mắt', 0, 1, 0.01, 'k', 0], ['lidTone', 'Đậm nhạt phấn mắt', -1, 1, 0.01, 'k', 0], ['eyeSoft', 'Độ toả mắt', 0, 1, 0.01, 'k', 0.3], ['#', 'Chân mày', 0, 0, 0, '', 0], ['brow', 'Tô chân mày', 0, 1, 0.01, 'k', 0], ['browTone', 'Đậm nhạt chân mày', -1, 1, 0.01, 'k', 0], ['browSoft', 'Độ toả chân mày', 0, 1, 0.01, 'k', 0.3], ['#', 'Má hồng', 0, 0, 0, '', 0], ['blush', 'Má hồng', 0, 1, 0.01, 'k', 0], ['blushTone', 'Đậm nhạt má', -1, 1, 0.01, 'k', 0], ['blushSoft', 'Độ toả má', 0, 1, 0.01, 'k', 0.5]]],
  ['light', 'Ánh sáng', [['exposure', 'Độ sáng', -2, 2, 0.01, 'k', 0], ['contrast', 'Tương phản', -1, 1, 0.01, 'k', 0], ['highlights', 'Vùng sáng', -1, 1, 0.01, 'k', 0], ['mids', 'Vùng trung tính', -1, 1, 0.01, 'k', 0], ['shadows', 'Vùng tối', -1, 1, 0.01, 'k', 0]]],
  ['curve', 'Đường cong', []],
  ['color', 'Màu sắc', [['temp', 'Nhiệt màu', -1, 1, 0.01, 'k', 0], ['tint', 'Sắc xanh – hồng', -1, 1, 0.01, 'k', 0], ['sat', 'Bão hoà', -1, 1, 0.01, 'k', 0], ['vib', 'Sống động', -1, 1, 0.01, 'k', 0]]],
  ['mix', 'Trộn màu', []],
  ['grade', 'Phối màu', []],
  ['detail', 'Chi tiết', [['sharp', 'Làm nét', 0, 1, 0.01, 'k', 0], ['clarity', 'Rõ nét (Clarity)', -1, 1, 0.01, 'k', 0], ['denoise', 'Khử noise (nhiễu hạt)', 0, 1, 0.01, 'k', 0], ['dehaze', 'Khử mờ (sương)', -1, 1, 0.01, 'k', 0], ['vignette', 'Viền tối', -1, 1, 0.01, 'k', 0], ['grain', 'Hạt phim', 0, 1, 0.01, 'k', 0], ['grainSize', 'Cỡ hạt', 0, 1, 0.01, 'k', 0.3]]],
];
// 3 màu son gợi ý phong cách Chanel (màu ước lượng bằng mắt, không phải mã màu chính hãng): đỏ, cam, và một màu lì (matte) đỏ gạch
$chanel = [['#c8102e', 'Đỏ lụa'], ['#ee5a2e', 'San hô'], ['#a0382f', 'Gạch lì']];
$blushc = [['#f29a9a', 'Đào'], ['#f2a0c0', 'Hồng'], ['#f5a07a', 'San hô']]; // màu má hồng gợi ý
$browc = [['#5b3d2e', 'Nâu'], ['#2e221d', 'Nâu đen'], ['#8a6a52', 'Nâu tây']]; // màu chân mày gợi ý
// ô chọn màu đặt ngay sau thanh: khoá => [data-…, tiêu đề, danh sách màu, id ô tự chọn, màu tự chọn ban đầu, lớp riêng]
$cbox = ['lips' => ['lip', 'Màu son', $chanel, 'ce-lipcustom', '#d33a5c', ''], 'blush' => ['blush', 'Màu má', $blushc, 'ce-blushcustom', '#f29a9a', ' ce-colorbox--blush'], 'brow' => ['brow', 'Màu chân mày', $browc, 'ce-browcustom', '#6b4a36', ' ce-colorbox--brow']];
$presets = [['natural', 'Tự nhiên', 'Da mịn nhẹ, vẫn như thật'], ['soft', 'Mềm mại', 'Da mịn, sáng dịu'], ['glow', 'Rạng rỡ', 'Sáng da, má hồng, môi nhẹ']];
// 8 dải màu của Trộn màu: [tên, màu hiển thị]
$mixc = [['Đỏ', '#e5484d'], ['Cam', '#f2853a'], ['Vàng', '#f2c94c'], ['Xanh lá', '#4fbf6a'], ['Xanh ngọc', '#38c6c6'], ['Xanh dương', '#3d7ff2'], ['Tím', '#9065f0'], ['Hồng', '#e25cc0']];
$short = ['quick' => 'Miracle', 'blend' => 'Blend màu', 'crop' => 'Cắt ảnh', 'curve' => 'Đường cong', 'mix' => 'Trộn màu', 'grade' => 'Phối màu', 'skin' => 'Làn da', 'face' => 'Khuôn mặt', 'makeup' => 'Trang điểm', 'light' => 'Ánh sáng', 'color' => 'Màu sắc', 'detail' => 'Chi tiết'];
$svg = fn($d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' . $d . '</svg>';
$icons = [
  'quick' => $svg('<path d="M11 2.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z"/><path d="M18.5 14c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/><path d="M5 16.5c.2 1.3.9 2 2.2 2.2-1.3.2-2 .9-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-.9 2.2-2.2z"/>'),
  'skin' => $svg('<circle cx="12" cy="12" r="8"/><path d="M8.5 13.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2"/><circle cx="9" cy="10" r=".6"/><circle cx="15" cy="10" r=".6"/>'),
  'face' => $svg('<path d="M12 3c4 0 7 3 7 7.5 0 4.5-3.5 10.5-7 10.5S5 15 5 10.5C5 6 8 3 12 3z"/><path d="M12 9v5l-1.5 1"/>'),
  'makeup' => $svg('<path d="M5 12c3-4 11-4 14 0-3 4-11 4-14 0z"/><path d="M5 12h14"/>'),
  'light' => $svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  'color' => $svg('<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>'),
  'mix' => $svg('<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2-.5-1.3.4-2.6 1.8-2.6H18a3 3 0 0 0 3-3C21 7 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="14.5" cy="7" r="1.2"/><circle cx="17" cy="11" r="1.2"/>'),
  'grade' => $svg('<circle cx="12" cy="7.5" r="4.5"/><circle cx="7" cy="16" r="4.5"/><circle cx="17" cy="16" r="4.5"/>'),
  'detail' => $svg('<path d="M3 12h4l2-6 4 12 2-6h6"/>'),
  'blend' => $svg('<path d="M12 3c3.5 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2.5-6 6-10z"/><path d="M9 14.5a3 3 0 0 0 3 2.5"/>'),
  'crop' => $svg('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/>'),
  'curve' => $svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M6 18c4 0 5-12 12-12"/>'),
];
// Cắt ảnh: [mã, tên, rộng, cao, ghi chú] — 0 × 0 = kéo tự do, -1 = theo tỉ lệ ảnh gốc
$ratios = [['free', 'Tự do', 0, 0, 'Kéo tuỳ ý'], ['orig', 'Gốc', -1, -1, 'Như ảnh'], ['1x1', '1:1', 1, 1, 'Vuông'], ['4x5', '4:5', 4, 5, 'Instagram'], ['3x4', '3:4', 3, 4, 'Điện thoại'], ['2x3', '2:3', 2, 3, 'In 10×15'],
  ['5x7', '5:7', 5, 7, 'In 13×18'], ['9x16', '9:16', 9, 16, 'Story'], ['16x9', '16:9', 16, 9, 'YouTube'], ['3x2', '3:2', 3, 2, 'Máy ảnh'], ['4x3', '4:3', 4, 3, 'Màn hình'], ['191x100', '1.91:1', 191, 100, 'Facebook']];
$bcats = [['portrait', 'Chân dung'], ['landscape', 'Phong cảnh'], ['event', 'Sự kiện'], ['product', 'Sản phẩm'], ['food', 'Đồ ăn']]; // Blend màu nhanh: 5 loại × 10 kiểu (định nghĩa trong src/core/blends.js)
$secKey = ['Môi' => 'lip', 'Răng' => 'teeth', 'Mắt' => 'eye', 'Chân mày' => 'brow', 'Má hồng' => 'blush']; // phần trang điểm → vùng cọ sửa
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Miracle Glow · Chỉnh ảnh · Xuân Hào</title>
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#120d09" /><!-- trang nền tối: theme-color = màu nền, để iPhone không tô dải lạ ở đáy -->
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/chinh-anh.js'); wp_head(); ?>
</head>
<body class="pf-page ce-page">
<?php xh_part_header('', false); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="backdrop" aria-hidden="true"><svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg></div>
  <!-- nền "phép thuật": 3 quầng sáng màu trôi chậm + bầu trời sao lấp lánh (vẽ bằng canvas trong chinh-anh.js) -->
  <div class="ce-magic" aria-hidden="true"><i></i><i></i><i></i><canvas class="ce-stars"></canvas><span class="pf-ambient__grain"></span></div>

  <main class="ce" data-dark>
    <header class="ce-head">
      <p class="ce-pill"><i aria-hidden="true"></i>Bản thử nghiệm</p>
      <h1 class="ce-head__title ce-head__title--app" aria-label="Miracle Glow"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></h1>
      <p class="ce-head__sub">Chỉnh ảnh đẹp ngay trên máy bạn.</p>
      <p class="ce-head__lead">Kéo vài thanh là xong.<br class="ce-br" /> Ảnh xử lý ngay trên máy, không tải lên web.</p>
    </header>

    <div class="ce-app">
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
          <button type="button" class="ce-exit" title="Thoát khung chỉnh (ảnh vẫn được giữ)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Thoát</span></button>
          <span class="ce-brand"><img src="/img/logo-light.svg" alt="" width="20" height="28" /><span class="ce-brand__t"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span><small>by Xuân Hào Studio</small></span></span>
          <span class="ce-top__beta" title="Công cụ chỉnh ảnh nhanh dành cho người không chuyên, chưa thay được Lightroom hay Photoshop">Bản thử nghiệm</span>
          <span class="ce-top__sp"></span>
          <button type="button" class="ce-zbtn ce-fsbtn" aria-pressed="false" title="Ẩn thanh trình duyệt, chỉ còn khung chỉnh (Esc để thoát)">Toàn màn hình</button>
          <label class="ce-zbtn ce-top__open" for="ce-file">Mở ảnh khác</label>
        </header>

        <!-- cột biểu tượng: mỗi nút mở một nhóm công cụ (máy tính: bên trái · điện thoại: hàng cuộn ngang dưới cùng) -->
        <nav class="ce-rail" aria-label="Nhóm công cụ">
<?php foreach ($groups as [$gid, $gname]): ?>
          <button type="button" class="ce-rb" data-go="<?php echo $gid; ?>" aria-pressed="false" title="<?php echo esc_attr($gname); ?>"><?php echo $icons[$gid]; ?><span><?php echo esc_html($short[$gid]); ?></span></button>
<?php endforeach; ?>
        </nav>

        <section class="ce-stage" aria-label="Ảnh đang chỉnh">
          <div class="ce-view" hidden>
            <canvas class="ce-canvas"></canvas>
            <canvas class="ce-orig" hidden></canvas>
            <div class="ce-cmp" hidden>
              <i class="ce-cmp__line"></i>
              <button type="button" class="ce-cmp__knob" aria-label="Kéo để so sánh trước và sau"><i></i><i></i></button>
              <span class="ce-cmp__tag ce-cmp__tag--a">TRƯỚC</span><span class="ce-cmp__tag ce-cmp__tag--b">SAU</span>
            </div>
            <span class="ce-tag" hidden>ẢNH GỐC</span><i class="ce-brushring" aria-hidden="true" hidden></i><i class="ce-pickbox" aria-hidden="true" hidden></i>
            <div class="ce-crop" hidden><i class="ce-crop__g" aria-hidden="true"></i><b data-h="nw"></b><b data-h="ne"></b><b data-h="sw"></b><b data-h="se"></b><b data-h="n"></b><b data-h="s"></b><b data-h="w"></b><b data-h="e"></b></div>
          </div>
          <p class="ce-msg" role="status" aria-live="polite"></p>
        </section>

        <!-- thanh đáy cố định: trái = dải ảnh · giữa = lịch sử, phóng to, so sánh · phải = tải về -->
        <footer class="ce-bar">
          <div class="ce-film" hidden>
            <div class="ce-film__list" role="listbox" aria-label="Các ảnh đã mở"></div>
            <label class="ce-addbtn" for="ce-file" title="Thêm ảnh" aria-label="Thêm ảnh">+</label>
            <details class="ce-more">
              <summary title="Chép/dán hiệu ứng, tải hàng loạt">Nhiều ảnh</summary>
              <div class="ce-film__bar">
                <button type="button" class="ce-zbtn" data-film="all" disabled>Chọn tất cả</button>
                <button type="button" class="ce-zbtn" data-film="none" disabled>Bỏ chọn</button>
                <button type="button" class="ce-zbtn" data-film="copy" disabled title="Sao chép toàn bộ hiệu ứng (trừ nốt mụn đã xoá) của ảnh đang mở">Sao chép hiệu ứng</button>
                <button type="button" class="ce-zbtn" data-film="paste" disabled title="Dán vào các ảnh đã tích chọn (không tích ảnh nào thì dán vào ảnh đang mở)">Dán hiệu ứng</button>
                <button type="button" class="ce-zbtn" data-film="zip" disabled title="Xử lý và tải tất cả ảnh trong một tệp ZIP">Tải tất cả (ZIP)</button>
                <button type="button" class="ce-zbtn ce-reset" disabled>Đặt lại ảnh này</button>
              </div>
            </details>
          </div>
          <div class="ce-toolbar" role="toolbar" aria-label="Công cụ xem ảnh">
            <div class="ce-tb-group ce-hist">
              <button type="button" class="ce-ib" data-h="undo" disabled title="Hoàn tác (Ctrl+Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg><span>Hoàn tác</span></button>
              <button type="button" class="ce-ib" data-h="redo" disabled title="Làm lại (Ctrl+Shift+Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg><span>Làm lại</span></button>
            </div>
            <div class="ce-tb-group ce-zoom">
              <button type="button" class="ce-ib" data-z="out" aria-label="Thu nhỏ" disabled>−</button>
              <output class="ce-zval">–</output>
              <button type="button" class="ce-ib" data-z="in" aria-label="Phóng to" disabled>+</button>
              <button type="button" class="ce-ib" data-z="fit" disabled>Vừa khung</button>
            </div>
            <div class="ce-tb-group ce-viewbtns">
              <button type="button" class="ce-ib ce-cmpbtn" aria-pressed="false" disabled title="Kéo thanh chia để so sánh ảnh gốc và ảnh đã chỉnh"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></svg><span>Trước / Sau</span></button>
              <button type="button" class="ce-ib ce-cmpdir" hidden title="Đổi hướng kéo thanh chia: ngang hoặc dọc">Kéo ngang</button>
              <button type="button" class="ce-ib ce-reset" disabled>Đặt lại ảnh</button>
            </div>
          </div>
          <button type="button" class="ce-save" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg><span>Tải ảnh về</span></button>
        </footer>

        <aside class="ce-panel" aria-label="Công cụ chỉnh ảnh" data-lenis-prevent>
          <div class="ce-phead"><span class="ce-picon" aria-hidden="true"></span><h2 class="ce-ptitle">Làm đẹp nhanh</h2></div>
          <div class="ce-pbody">
<?php foreach ($groups as [$gid, $gname, $list]): ?>
        <section class="ce-group" data-g="<?php echo $gid; ?>">
          <button type="button" class="ce-ghead" aria-expanded="false"><span class="label"><?php echo esc_html(mb_strtoupper($gname)); ?></span><i class="ce-chev" aria-hidden="true"></i></button>
          <div class="ce-gbody"><div class="ce-gin">
<?php if ($gid === 'face' || $gid === 'makeup'): ?>
            <p class="ce-facestat" data-need="face">Mở ảnh có khuôn mặt để dùng nhóm này.</p>
            <button type="button" class="ce-facepick" hidden>Khoanh vùng khuôn mặt</button>
<?php endif; ?>
<?php if ($gid === 'quick'): ?>
            <div class="ce-miracle">
              <div class="ce-mstage">
                <i class="ce-mstage__aur" aria-hidden="true"></i><i class="ce-mstage__aur ce-mstage__aur--2" aria-hidden="true"></i>
                <button type="button" class="ce-mbtn" disabled aria-label="Làm đẹp Miracle: một chạm, máy tự làm ảnh đẹp nhất">
                  <i class="ce-mbtn__ring" aria-hidden="true"></i><i class="ce-mbtn__ring ce-mbtn__ring--2" aria-hidden="true"></i>
                  <svg class="ce-mbtn__ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z"/><path d="M18.5 14c.3 2 1.3 3 3.3 3.3-2 .3-3 1.3-3.3 3.3-.3-2-1.3-3-3.3-3.3 2-.3 3-1.3 3.3-3.3z"/><path d="M5 16.5c.2 1.3.9 2 2.2 2.2-1.3.2-2 .9-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-.9 2.2-2.2z"/></svg>
                </button>
                <p class="ce-mtitle"><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span></p>
                <p class="ce-msub">Chạm một lần, ảnh đẹp nhất</p>
              </div>
              <p class="ce-mnote">Máy đọc ảnh như một thợ chỉnh ảnh,<br>tự cân sáng, màu, nhiễu, độ nét và da.</p>
              <ul class="ce-mdid" hidden aria-label="Những gì phép thuật đã làm"></ul>
              <div class="ce-row ce-mint" hidden>
                <label for="ce-int">Mức phép thuật</label><output for="ce-int">100</output>
                <input id="ce-int" type="range" min="0" max="1.5" step="0.01" value="1" data-p="int" disabled />
              </div>
            </div>
<?php elseif ($gid === 'blend'): ?>
            <div class="ce-bcats" role="tablist" aria-label="Loại ảnh">
<?php foreach ($bcats as $i => [$bc, $bn]): ?>
              <button type="button" class="ce-bcat<?php echo $i === 0 ? ' is-on' : ''; ?>" role="tab" aria-selected="<?php echo $i === 0 ? 'true' : 'false'; ?>" data-cat="<?php echo $bc; ?>" disabled><?php echo esc_html($bn); ?></button>
<?php endforeach; ?>
            </div>
            <div class="ce-blends" role="list"></div>
            <div class="ce-row">
              <label for="ce-bint">Độ mạnh</label><output for="ce-bint">100</output>
              <input id="ce-bint" type="range" min="0" max="1.5" step="0.01" value="1" data-p="bint" disabled />
            </div>
            <button type="button" class="ce-wheel__clr ce-blend__off" disabled>Bỏ màu blend</button>
<?php elseif ($gid === 'crop'): ?>
            <p class="ce-note2">Kéo khung trên ảnh để chọn phần giữ lại, kéo góc để đổi cỡ. Đóng bảng hoặc sang nhóm khác là ảnh được cắt.</p>
            <div class="ce-ratios" role="radiogroup" aria-label="Tỉ lệ khung cắt">
<?php foreach ($ratios as [$rid, $rn, $rw, $rh, $rnote]): $bw = $rw > 0 ? 22 * min(1, $rw / $rh) : 20; $bh = $rh > 0 ? 22 * min(1, $rh / $rw) : 20; ?>
              <button type="button" class="ce-ratio<?php echo $rid === 'free' ? ' is-on' : ''; ?>" role="radio" aria-checked="<?php echo $rid === 'free' ? 'true' : 'false'; ?>" data-r="<?php echo $rid; ?>" data-w="<?php echo $rw; ?>" data-h="<?php echo $rh; ?>" disabled><i class="ce-ratio__box<?php echo $rw <= 0 ? ' is-' . $rid : ''; ?>" style="width: <?php echo round($bw); ?>px; height: <?php echo round($bh); ?>px" aria-hidden="true"></i><b><?php echo esc_html($rn); ?></b><small><?php echo esc_html($rnote); ?></small></button>
<?php endforeach; ?>
            </div>
            <div class="ce-crop-acts">
              <button type="button" class="ce-zbtn" data-crop="flip" disabled>Đổi dọc ↔ ngang</button>
              <button type="button" class="ce-zbtn" data-crop="reset" disabled>Bỏ cắt</button>
            </div>
<?php elseif ($gid === 'curve'): ?>
            <div class="ce-cvch" role="tablist" aria-label="Kênh màu">
<?php foreach ([['m', 'RGB', '#f4ebdc'], ['r', 'Đỏ', '#ff5d5d'], ['g', 'Lục', '#5fd47a'], ['b', 'Lam', '#5d8dff']] as $i => [$ch, $cn, $cc]): ?>
              <button type="button" class="ce-cvch__b<?php echo $i === 0 ? ' is-on' : ''; ?>" role="tab" aria-selected="<?php echo $i === 0 ? 'true' : 'false'; ?>" data-ch="<?php echo $ch; ?>" style="--c: <?php echo $cc; ?>" disabled><i aria-hidden="true"></i><?php echo esc_html($cn); ?></button>
<?php endforeach; ?>
            </div>
            <div class="ce-curve"><canvas class="ce-curve__cv" width="480" height="480" aria-label="Đường cong: bấm để thêm điểm, kéo để uốn, kéo điểm ra ngoài khung để xoá"></canvas></div>
            <p class="ce-curve__info">Bấm để thêm điểm · kéo điểm ra ngoài để xoá</p>
            <div class="ce-cvpre" role="group" aria-label="Đường cong có sẵn">
<?php foreach ([['s', 'Tương phản S'], ['fade', 'Phim mờ'], ['lift', 'Sáng dịu'], ['deep', 'Đậm sâu']] as [$cp, $cpn]): ?>
              <button type="button" class="ce-zbtn" data-cv="<?php echo $cp; ?>" disabled><?php echo esc_html($cpn); ?></button>
<?php endforeach; ?>
            </div>
            <button type="button" class="ce-wheel__clr ce-curve__reset" disabled>Đặt lại kênh đang chọn</button>
<?php elseif ($gid === 'grade'): ?>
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
<?php elseif ($gid === 'mix'): ?>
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
<?php else: if ($gid === 'light'): ?>
            <button type="button" class="ce-auto" title="Đo ảnh (và khuôn mặt nếu có) rồi tự cân độ sáng, tương phản, vùng sáng, vùng tối và cân màu" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg>Tự động chỉnh sáng</button>
<?php endif; $sec = false; foreach ($list as [$key, $name, $min, $max, $step, $attr, $def]): ?>
<?php if ($key === '#'): ?>
<?php if ($sec): ?>            </div>
<?php endif; $sec = true; ?>
            <div class="ce-sec"<?php echo isset($secKey[$name]) && $gid === 'makeup' ? ' data-sec="' . $secKey[$name] . '"' : ''; ?>><p class="ce-sec__t"><?php echo esc_html($name); ?></p>
<?php continue; endif; ?>
            <div class="ce-row">
              <label for="ce-<?php echo $key; ?>"><?php echo esc_html($name); ?></label>
              <output for="ce-<?php echo $key; ?>">0</output>
              <input id="ce-<?php echo $key; ?>" type="range" min="<?php echo $min; ?>" max="<?php echo $max; ?>" step="<?php echo $step; ?>" value="<?php echo $def; ?>" data-<?php echo $attr; ?>="<?php echo $key; ?>"<?php echo ($gid === 'face' || $gid === 'makeup' || $key === 'sculpt' || $key === 'sculptSoft') ? ' data-face' : ''; ?> disabled />
            </div>
<?php if (isset($cbox[$key])): [$da, $ct, $cl, $cid, $c0, $cc] = $cbox[$key]; ?>
            <div class="ce-colorbox<?php echo $cc; ?>" role="group" aria-label="Chọn <?php echo esc_attr(mb_strtolower($ct)); ?>">
              <p class="ce-cb-title"><?php echo esc_html($ct); ?></p>
              <div class="ce-chanel">
<?php foreach ($cl as $i => [$hex, $nm]): ?>
                <button type="button" class="ce-chip<?php echo $i === 0 ? ' is-on' : ''; ?>" data-<?php echo $da; ?>="<?php echo $hex; ?>" data-face style="--c: <?php echo $hex; ?>" disabled><i class="ce-chip__dot"></i><span><?php echo esc_html($nm); ?></span></button>
<?php endforeach; ?>
                <label class="ce-custom" title="Chọn bất kỳ màu nào">
                  <span class="ce-custom__dot"><input type="color" id="<?php echo $cid; ?>" value="<?php echo $c0; ?>" data-face disabled aria-label="Chọn <?php echo esc_attr(mb_strtolower($ct)); ?> tuỳ ý" /></span>
                  <span class="ce-custom__t">Tuỳ chọn</span>
                  <output class="ce-custom__hex"><?php echo strtoupper($c0); ?></output>
                </label>
              </div>
            </div>
<?php endif; ?>
<?php endforeach; if ($sec): ?>
            </div>
<?php endif; ?>
<?php if ($gid === 'skin'): ?>
            <button type="button" class="ce-skinview" aria-pressed="false" disabled>Xem vùng da đang được làm mịn</button>
            <details class="ce-tip"><summary>Mẹo dùng nhóm này</summary><p>Mịn da làm sạch mụn, vết thâm, lỗ chân lông; Giữ kết cấu trả lại độ "da thật" cho đỡ nhựa. Đều màu da cân lại vùng da chỗ đậm chỗ nhạt. Web tự nhận vùng da theo màu da của bạn; nếu bắt thiếu hoặc thừa thì chỉnh Phạm vi da.</p></details>
<?php endif; ?>
<?php endif; ?>
          </div></div>
        </section>
<?php endforeach; ?>
          </div>
          <div class="ce-pfoot"><button type="button" class="ce-zbtn ce-greset" disabled>Đặt lại nhóm</button><button type="button" class="ce-zbtn ce-done">Xong</button></div>
        </aside>
      </div>
    </div>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/chinh-anh.js'); wp_footer(); ?>
</body>
</html>
