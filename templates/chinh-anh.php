<?php /* Trang Chỉnh ảnh cho thành viên: /chinh-anh/. Ảnh xử lý ngay trên máy khách bằng WebGL (src/core/photoeditor.js), không tải lên web.
   Có: làm đẹp nhanh (kiểu có sẵn + tự chỉnh sáng), làn da kiểu Portraiture, khuôn mặt tự động (MediaPipe), trang điểm, cọ chỉnh dáng, ánh sáng, màu, chi tiết,
   so sánh trước/sau, hoàn tác/làm lại. Chỉ tiếng Việt, không cho Google lập chỉ mục. Khoá cho thành viên: làm ở bước đăng ký / đăng nhập.
   Mỗi thanh: [khoá, tên, min, max, bước, nhóm thuộc tính, mặc định]; 'k' = tham số shader (photoeditor), 'f' = chỉnh khuôn mặt tự động (facefx). */
$groups = [
  ['quick', 'Làm đẹp nhanh', []],
  ['skin', 'Làn da', [['skin', 'Mịn da', 0, 1, 0.01, 'k', 0], ['keep', 'Giữ kết cấu da', 0, 1, 0.01, 'k', 0.35], ['even', 'Đều màu da', 0, 1, 0.01, 'k', 0], ['redu', 'Giảm đỏ da', 0, 1, 0.01, 'k', 0], ['glow', 'Sáng da', 0, 1, 0.01, 'k', 0], ['warm', 'Ấm da', -1, 1, 0.01, 'k', 0], ['skinR', 'Phạm vi da', -1, 1, 0.01, 'k', 0]]],
  ['face', 'Khuôn mặt', [['jaw', 'Thon mặt', -1, 1, 0.01, 'f', 0], ['chin', 'Cằm V-line', -1, 1, 0.01, 'f', 0], ['eyeBig', 'Mắt to', -1, 1, 0.01, 'f', 0], ['nose', 'Mũi thon', -1, 1, 0.01, 'f', 0], ['smile', 'Nụ cười', -1, 1, 0.01, 'f', 0]]],
  ['makeup', 'Trang điểm', [['lips', 'Son môi', 0, 1, 0.01, 'k', 0], ['teeth', 'Làm trắng răng', 0, 1, 0.01, 'k', 0], ['blush', 'Má hồng', 0, 1, 0.01, 'k', 0], ['lid', 'Phấn mắt', 0, 1, 0.01, 'k', 0], ['brow', 'Chân mày', 0, 1, 0.01, 'k', 0], ['eyes', 'Sáng mắt', 0, 1, 0.01, 'k', 0]]],
  ['liq', 'Chỉnh dáng bằng cọ', []],
  ['light', 'Ánh sáng', [['exposure', 'Độ sáng', -2, 2, 0.01, 'k', 0], ['contrast', 'Tương phản', -1, 1, 0.01, 'k', 0], ['highlights', 'Vùng sáng', -1, 1, 0.01, 'k', 0], ['shadows', 'Vùng tối', -1, 1, 0.01, 'k', 0]]],
  ['color', 'Màu sắc', [['temp', 'Nhiệt màu', -1, 1, 0.01, 'k', 0], ['tint', 'Sắc xanh – hồng', -1, 1, 0.01, 'k', 0], ['sat', 'Bão hoà', -1, 1, 0.01, 'k', 0], ['vib', 'Sống động', -1, 1, 0.01, 'k', 0]]],
  ['detail', 'Chi tiết', [['sharp', 'Làm nét', 0, 1, 0.01, 'k', 0]]],
];
// 3 màu son gợi ý phong cách Chanel (màu ước lượng bằng mắt, không phải mã màu chính hãng): đỏ, cam, và một màu lì (matte) đỏ gạch
$chanel = [['#c8102e', 'Đỏ lụa'], ['#ee5a2e', 'Cam san hô'], ['#a0382f', 'Đỏ gạch lì']];
$presets = [['natural', 'Tự nhiên', 'Da mịn nhẹ, vẫn như thật'], ['soft', 'Mềm mại', 'Da mịn, sáng dịu'], ['glow', 'Rạng rỡ', 'Sáng da, má hồng, môi nhẹ']];
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Chỉnh ảnh · Xuân Hào</title>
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
  <div class="pf-ambient" aria-hidden="true"><i></i><i></i><i></i><span class="pf-ambient__grain"></span></div>

  <main class="ce" data-dark>
    <header class="ce-head">
      <p class="label">CHỈNH ẢNH · XUÂN HÀO</p>
      <h1 class="ce-head__title">Chỉnh ảnh đẹp ngay trên máy bạn.</h1>
      <p class="ce-head__lead">Chọn một tấm ảnh, kéo vài thanh là xong. Ảnh được xử lý ngay trên máy của bạn, không tải lên web.</p>
      <p class="ce-beta"><b>Bản thử nghiệm</b>Công cụ chỉnh ảnh nhanh dành cho người không chuyên. Kết quả ở mức cơ bản, chưa thể thay các phần mềm chuyên nghiệp như Lightroom hay Photoshop.</p>
    </header>

    <div class="ce-app">
      <section class="ce-stage" aria-label="Ảnh đang chỉnh">
        <label class="ce-drop" for="ce-file">
          <span class="ce-drop__ico" data-icon="camera"></span>
          <span class="ce-drop__t">Kéo ảnh vào đây hoặc bấm để chọn ảnh</span>
          <span class="ce-drop__btn">Chọn ảnh từ máy</span>
          <span class="ce-drop__s">Chọn được nhiều ảnh · JPG, PNG hoặc WebP · mỗi ảnh tối đa 40 MB</span>
        </label>
        <div class="ce-view" hidden>
          <canvas class="ce-canvas"></canvas>
          <canvas class="ce-orig" hidden></canvas>
          <div class="ce-cmp" hidden>
            <i class="ce-cmp__line"></i>
            <button type="button" class="ce-cmp__knob" aria-label="Kéo để so sánh trước và sau"><i></i><i></i></button>
            <span class="ce-cmp__tag ce-cmp__tag--a">TRƯỚC</span><span class="ce-cmp__tag ce-cmp__tag--b">SAU</span>
          </div>
          <span class="ce-tag" hidden>ẢNH GỐC</span><i class="ce-brushring" aria-hidden="true" hidden></i><i class="ce-pickbox" aria-hidden="true" hidden></i>
        </div>
        <input id="ce-file" class="ce-file" type="file" accept="image/jpeg,image/png,image/webp" multiple />
        <!-- thanh công cụ ngay dưới ảnh: trái = lịch sử · giữa = phóng to · phải = xem (so sánh, toàn màn hình) -->
        <div class="ce-toolbar" role="toolbar" aria-label="Công cụ xem ảnh">
          <div class="ce-tb-group">
            <button type="button" class="ce-zbtn" data-h="undo" disabled title="Hoàn tác (Ctrl+Z)">Hoàn tác</button>
            <button type="button" class="ce-zbtn" data-h="redo" disabled title="Làm lại (Ctrl+Shift+Z)">Làm lại</button>
          </div>
          <div class="ce-tb-group ce-zoom">
            <button type="button" class="ce-zbtn" data-z="out" aria-label="Thu nhỏ" disabled>−</button>
            <output class="ce-zval">–</output>
            <button type="button" class="ce-zbtn" data-z="in" aria-label="Phóng to" disabled>+</button>
            <button type="button" class="ce-zbtn ce-zbtn--fit" data-z="fit" disabled>Vừa khung</button>
          </div>
          <div class="ce-tb-group">
            <button type="button" class="ce-zbtn ce-cmpbtn" aria-pressed="false" disabled title="Kéo thanh chia để so sánh ảnh gốc và ảnh đã chỉnh">So sánh</button>
            <button type="button" class="ce-zbtn ce-cmpdir" hidden title="Đổi hướng kéo thanh chia: ngang hoặc dọc">Kéo ngang</button>
            <button type="button" class="ce-zbtn ce-fsbtn" aria-pressed="false" title="Mở rộng khung chỉnh sửa ra toàn màn hình (Esc để thoát)">Toàn màn hình</button>
          </div>
        </div>
        <p class="ce-hint">Giữ chuột (hoặc giữ ngón tay) trên ảnh để xem ảnh gốc · Bấm đúp để phóng to</p>
        <p class="ce-msg" role="status" aria-live="polite"></p>
        <!-- dải phim: trái = thêm/chọn ảnh · phải = chép/dán hiệu ứng, tải hàng loạt -->
        <div class="ce-film" hidden>
          <div class="ce-film__bar">
            <div class="ce-tb-group">
              <label class="ce-zbtn ce-addbtn" for="ce-file">+ Thêm ảnh</label>
              <button type="button" class="ce-zbtn" data-film="all" disabled>Chọn tất cả</button>
              <button type="button" class="ce-zbtn" data-film="none" disabled>Bỏ chọn</button>
            </div>
            <div class="ce-tb-group">
              <button type="button" class="ce-zbtn" data-film="copy" disabled title="Sao chép toàn bộ hiệu ứng (trừ nét cọ và nốt mụn đã xoá) của ảnh đang mở">Sao chép hiệu ứng</button>
              <button type="button" class="ce-zbtn" data-film="paste" disabled title="Dán vào các ảnh đã tích chọn (không tích ảnh nào thì dán vào ảnh đang mở)">Dán hiệu ứng</button>
              <button type="button" class="ce-zbtn" data-film="zip" disabled title="Xử lý và tải tất cả ảnh trong một tệp ZIP">Tải tất cả (ZIP)</button>
            </div>
          </div>
          <div class="ce-film__list" role="listbox" aria-label="Các ảnh đã mở"></div>
        </div>
        <!-- hành động cuối: trái = đặt lại (phụ) · phải = tải về (chính) -->
        <div class="ce-actions">
          <button type="button" class="btn btn--sm ce-reset" disabled>Đặt lại ảnh này</button>
          <button type="button" class="btn btn--solid ce-save" disabled><span data-icon="download"></span>Tải ảnh về</button>
        </div>
      </section>

      <aside class="ce-panel is-off" aria-label="Công cụ chỉnh ảnh" data-lenis-prevent>
        <p class="ce-panel__empty">Mở một tấm ảnh để bắt đầu. Có ảnh rồi, các công cụ bên dưới sẽ sáng lên để bạn kéo chỉnh.</p>
        <div class="ce-modes" role="group" aria-label="Cách mở công cụ">
          <button type="button" class="ce-mode" data-mode="solo" aria-pressed="true" title="Solo: mở từng nhóm một, mở nhóm mới thì nhóm cũ tự đóng">Solo</button>
          <button type="button" class="ce-mode" data-mode="full" aria-pressed="false" title="Full: mở được nhiều nhóm cùng lúc">Full</button>
        </div>
<?php foreach ($groups as [$gid, $gname, $list]): ?>
        <section class="ce-group" data-g="<?php echo $gid; ?>">
          <button type="button" class="ce-ghead" aria-expanded="false"><span class="label"><?php echo esc_html(mb_strtoupper($gname)); ?></span><i class="ce-chev" aria-hidden="true"></i></button>
          <div class="ce-gbody"><div class="ce-gin">
<?php if ($gid === 'face' || $gid === 'makeup'): ?>
            <p class="ce-facestat" data-need="face">Mở ảnh có khuôn mặt để dùng nhóm này.</p>
            <button type="button" class="ce-facepick" hidden>Khoanh vùng khuôn mặt</button>
<?php endif; ?>
<?php if ($gid === 'quick'): ?>
            <p class="ce-cb-sub ce-cb-sub--first">Chọn một kiểu, rồi chỉnh độ mạnh. Muốn tinh chỉnh thêm thì mở các nhóm bên dưới.</p>
            <div class="ce-presets" role="group" aria-label="Kiểu làm đẹp">
<?php foreach ($presets as [$pid, $pn, $pd]): ?>
              <button type="button" class="ce-preset" data-preset="<?php echo $pid; ?>" disabled><b><?php echo esc_html($pn); ?></b><small><?php echo esc_html($pd); ?></small></button>
<?php endforeach; ?>
            </div>
            <div class="ce-row">
              <label for="ce-int">Cường độ</label><output for="ce-int">100</output>
              <input id="ce-int" type="range" min="0" max="1.5" step="0.01" value="1" data-p="int" disabled />
            </div>
            <button type="button" class="ce-auto" disabled>Tự động chỉnh sáng</button>
            <p class="ce-panel__hint">Tự động chỉnh sáng: web đo ảnh rồi tự cân lại độ sáng, tương phản, vùng sáng và vùng tối.</p>
<?php elseif ($gid === 'liq'): ?>
            <button type="button" class="ce-toggle" aria-pressed="false" disabled>Bật cọ chỉnh dáng</button>
            <div class="ce-tools" role="radiogroup" aria-label="Kiểu cọ">
              <button type="button" class="ce-tool is-on" role="radio" aria-checked="true" data-tool="push" disabled>Đẩy</button>
              <button type="button" class="ce-tool" role="radio" aria-checked="false" data-tool="pinch" disabled>Co</button>
              <button type="button" class="ce-tool" role="radio" aria-checked="false" data-tool="bloat" disabled>Phình</button>
              <button type="button" class="ce-tool" role="radio" aria-checked="false" data-tool="restore" disabled>Hoàn lại</button>
            </div>
            <div class="ce-row">
              <label for="ce-size">Cỡ cọ</label><output for="ce-size">120</output>
              <input id="ce-size" type="range" min="30" max="320" step="1" value="120" data-b="size" disabled />
            </div>
            <div class="ce-row">
              <label for="ce-str">Lực</label><output for="ce-str">50</output>
              <input id="ce-str" type="range" min="0.05" max="1" step="0.01" value="0.5" data-b="str" disabled />
            </div>
            <div class="ce-liqbtns">
              <button type="button" class="ce-zbtn" data-liq="clear" disabled>Xoá chỉnh dáng</button>
            </div>
            <p class="ce-panel__hint">Đẩy: kéo vùng theo nét cọ. Co: bóp vào tâm cọ. Phình: nở ra. Hoàn lại: tô để trả vùng về như ảnh gốc. Vẽ sai thì bấm Hoàn tác (Ctrl+Z). Đang phóng to: giữ phím Space rồi kéo để di chuyển ảnh.</p>
<?php else: foreach ($list as [$key, $name, $min, $max, $step, $attr, $def]): ?>
            <div class="ce-row">
              <label for="ce-<?php echo $key; ?>"><?php echo esc_html($name); ?></label>
              <output for="ce-<?php echo $key; ?>">0</output>
              <input id="ce-<?php echo $key; ?>" type="range" min="<?php echo $min; ?>" max="<?php echo $max; ?>" step="<?php echo $step; ?>" value="<?php echo $def; ?>" data-<?php echo $attr; ?>="<?php echo $key; ?>"<?php echo ($gid === 'face' || $gid === 'makeup') ? ' data-face' : ''; ?> disabled />
            </div>
<?php if ($key === 'lips'): ?>
            <div class="ce-colorbox" role="group" aria-label="Chọn màu son">
              <p class="ce-cb-title">Màu son</p>
              <p class="ce-cb-sub ce-cb-sub--first">Gợi ý phong cách Chanel</p>
              <div class="ce-chanel">
<?php foreach ($chanel as $i => [$hex, $nm]): ?>
                <button type="button" class="ce-chip<?php echo $i === 0 ? ' is-on' : ''; ?>" data-lip="<?php echo $hex; ?>" data-face style="--c: <?php echo $hex; ?>" disabled><i class="ce-chip__dot"></i><span><?php echo esc_html($nm); ?></span></button>
<?php endforeach; ?>
              </div>
              <p class="ce-cb-sub">Màu riêng của bạn</p>
              <label class="ce-custom">
                <span class="ce-custom__dot"><input type="color" id="ce-lipcustom" value="#d33a5c" data-face disabled aria-label="Chọn màu son tuỳ ý" /></span>
                <span class="ce-custom__t">Chọn bất kỳ màu nào</span>
                <output class="ce-custom__hex">#D33A5C</output>
              </label>
            </div>
<?php endif; ?>
<?php endforeach; ?>
<?php if ($gid === 'skin'): ?>
            <button type="button" class="ce-skinview" aria-pressed="false" disabled>Xem vùng da đang được làm mịn</button>
            <p class="ce-panel__hint">Mịn da làm sạch mụn, vết thâm, lỗ chân lông; Giữ kết cấu trả lại độ "da thật" cho đỡ nhựa. Đều màu da cân lại vùng da chỗ đậm chỗ nhạt. Web tự nhận vùng da theo màu da của bạn; nếu bắt thiếu hoặc thừa thì chỉnh Phạm vi da.</p>
<?php endif; ?>
<?php endif; ?>
          </div></div>
        </section>
<?php endforeach; ?>
        <p class="ce-panel__hint">Bấm đúp vào một thanh để đưa riêng thanh đó về mặc định.</p>
      </aside>
    </div>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/chinh-anh.js'); wp_footer(); ?>
</body>
</html>
