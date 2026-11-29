<?php /* Trang Đặt lịch: /dat-lich/ (+ /en/, /ja/). Form 3 bước: dịch vụ → gói + ngày → liên hệ; thẻ tóm tắt luôn hiện. Gửi vào /send.php như form cũ. Thiết kế: docs/superpowers/specs/2026-12-01-dat-lich-design.md */
$desc = 'Đặt lịch chụp ảnh, quay dựng, làm website với Xuân Hào trong ba bước ngắn. Chọn dịch vụ, chọn gói, để lại liên hệ; mình phản hồi trong 24 giờ.';

// 3 dịch vụ (khớp form cũ) + gói của từng dịch vụ theo đúng thứ tự trên /bang-gia/ (để ?goi=n chọn đúng gói)
$svcs = [
  'photo' => ['camera', 'Chụp ảnh', 'Chân dung, sản phẩm, cưới'],
  'video' => ['film', 'Quay phim', 'Reel, phóng sự, combo'],
  'web' => ['browser', 'Website', 'Landing page, giới thiệu'],
];
$gIco = ['tet' => 'p-blossom', 'canhan' => 'p-portrait', 'tiec' => 'p-rings', 'dn' => 'p-building', 'web' => 'p-landing']; // icon thẻ nhóm (hướng C, anh chọn 2.12)
$plansBySvc = ['photo' => [], 'video' => [], 'web' => []]; // dịch vụ → [nhóm → [gói…]]
foreach (xh_plan_groups() as $g => $list) $plansBySvc[XH_PRICING_GROUP_META[$g][3]][$g] = $list;
$lang = xh_lang();
$lines = fn($id, $k) => array_filter(array_map('trim', explode("\n", xh_meta_lang($id, $k))), 'strlen');
$li = fn($arr) => implode('', array_map(fn($f) => '<li>' . implode('<br>', array_map(fn($x) => xh_text(trim($x)), explode('|', $f))) . '</li>', $arr)); // dấu | trong 1 ý = xuống dòng
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Đặt lịch · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#f4ebdc" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/dat-lich/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Đặt lịch · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/dat-lich/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/dat-lich/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/dat-lich/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/dat-lich/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/dat-lich/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/dat-lich.js'); wp_head(); ?>
</head>
<body class="bg-page">
<?php xh_part_header('dat-lich/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <div class="xh-bg"><i class="xh-bg__light xh-bg__light--1"></i><i class="xh-bg__light xh-bg__light--2"></i><i class="xh-bg__light xh-bg__light--3"></i><span class="xh-bg__beam"></span><span class="xh-bg__spot"></span><span class="xh-bg__grid"></span><span class="xh-bg__grain"></span></div>
  </div>

  <main class="bg dl">
    <!-- Đầu trang: khung ngắm khoá nét như /bang-gia/ (khung + HUD + ô lấy nét + chữ trồi từng từ, dòng 2 màu nâu cam) -->
    <header class="bg-hero dl-hero">
      <div class="bg-hero__frame" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
        <span class="bg-hud bg-hud--tl"><b class="bg-rec"></b>REC · BOOKING</span>
        <span class="bg-hud bg-hud--tr dl-hud-date">--.--.----</span>
        <span class="bg-hud bg-hud--bl">XH STUDIO · 24H</span>
        <span class="bg-hud bg-hud--br bg-tc">00:00:00:00</span>
        <span class="bg-hero__af"><i></i><i></i><i></i><i></i></span>
      </div>
      <div class="bg-hero__in">
        <p class="dl-live"><i aria-hidden="true"></i><span>Đang nhận lịch</span></p>
        <h1 class="bg-hero__title dl-hero__title">Kể mình nghe,<br />mình lo phần còn lại.</h1>
        <p class="sub bg-hero__lead dl-hero__lead">Ba bước ngắn, chưa đến một phút.<br />Mình phản hồi trong 24 giờ.</p>
        <a class="bg-hero__cue dl-cue" href="#dat-lich" aria-label="Bắt đầu đặt lịch"><span data-icon="arrow-down"></span></a>
      </div>
    </header>

    <div class="dl-wrap" id="dat-lich">
      <div class="dl-card">
        <ol class="dl-prog" aria-label="Các bước">
          <li><button type="button" data-go="1" class="is-on"><i>1</i><span>Dịch vụ</span></button></li>
          <li><button type="button" data-go="2" disabled><i>2</i><span>Gói &amp; ngày</span></button></li>
          <li><button type="button" data-go="3" disabled><i>3</i><span>Liên hệ</span></button></li>
        </ol>

        <form class="dl-form" action="/send.php" method="post" novalidate>
          <!-- Bước 1 -->
          <div class="dl-step" data-step="1">
            <h2 class="dl-step__title" tabindex="-1">Bạn đang tìm dịch vụ nào?</h2>
            <div class="svc dl-svc" role="radiogroup">
<?php foreach ($svcs as $k => [$ico, $name, $hint]): ?>
              <label class="svc__tile"><input type="radio" name="service" value="<?php echo $k; ?>" /><span data-icon="<?php echo $ico; ?>"></span><b><?php echo $name; ?></b><small><?php echo $hint; ?></small></label>
<?php endforeach; ?>
            </div>
          </div>

          <!-- Bước 2 -->
          <div class="dl-step" data-step="2" hidden>
            <h2 class="dl-step__title" tabindex="-1">Bạn thích gói nào?</h2>
<?php foreach ($plansBySvc as $svc => $byGroup): ?>
            <div class="dl-plans" data-svc="<?php echo $svc; ?>" hidden>
<?php if (!$byGroup): ?>
              <p class="dl-plans__note">Quay dựng báo giá theo nội dung từng việc. Bạn cứ để lại thông tin ở bước sau, mình gửi báo giá trong 24 giờ.</p>
<?php endif; ?>
<?php if (count($byGroup) > 1): ?>
              <p class="dl-chips__hint">Chọn nhóm để xem các gói.</p>
              <nav class="dl-chips" aria-label="Nhóm gói">
<?php foreach ($byGroup as $g => $list):
  $min = min(array_map(fn($p) => (int) get_post_meta($p->ID, 'price', true) ?: PHP_INT_MAX, $list)); // giá thấp nhất của nhóm
?>
                <button type="button" class="dl-chip" aria-pressed="false" data-jump="dl-g-<?php echo $g; ?>"><span class="dl-chip__ico" data-icon="<?php echo $gIco[$g] ?? 'camera'; ?>"></span><b><?php echo xh_text(XH_PLAN_GROUPS[$g]); ?></b><small><?php if ($min < PHP_INT_MAX): ?><i>Giá từ</i><?php echo number_format($min, 0, ',', '.'); ?>₫<?php else: ?>Báo giá riêng<?php endif; ?></small><span class="dl-chip__tick" data-icon="check"></span></button>
<?php endforeach; ?>
              </nav>
<?php endif; ?>
              <label class="dl-plan dl-plan--none"><input type="radio" name="package" value="" checked disabled /><span class="dl-none__ico" data-icon="question"></span><span class="dl-plan__t"><b>Chưa chắc, cần tư vấn</b><small>Chưa chắc cũng không sao, mình sẽ tư vấn giúp bạn.</small></span></label>
<?php foreach ($byGroup as $g => $list): ?>
              <section class="dl-group" id="dl-g-<?php echo $g; ?>"<?php echo count($byGroup) > 1 ? ' hidden' : ''; ?>>
<?php if (count($byGroup) > 1): ?>
                <h3 class="dl-group__t"><?php echo xh_text(XH_PLAN_GROUPS[$g]); ?></h3>
<?php endif; ?>
                <div class="dl-group__grid">
<?php foreach ($list as $p):
  $title = $lang === 'vi' ? '' : (string) get_post_meta($p->ID, "title_$lang", true);
  if ($title === '') $title = $p->post_title;
  $price = (int) get_post_meta($p->ID, 'price', true);
  $unit = trim(xh_meta_lang($p->ID, 'unit'));
  $time = trim(xh_meta_lang($p->ID, 'time'));
?>
                  <div class="dl-pw">
                  <label class="dl-plan<?php echo get_post_meta($p->ID, 'hot', true) === '1' ? ' is-hot' : ''; ?>"><input type="radio" name="package" value="<?php echo esc_attr($p->post_title); ?>" data-price="<?php echo $price; ?>" disabled />
                    <span class="dl-plan__t"><b><?php echo xh_text($title); ?></b></span>
                    <span class="dl-plan__p"><?php if ($price): ?><i>Giá từ</i> <b><?php echo number_format($price, 0, ',', '.'); ?></b><sup>₫</sup><?php if ($unit !== ''): ?><em><?php echo xh_text($unit); ?></em><?php endif; ?><?php else: ?><b>Báo giá riêng</b><?php endif; ?></span></label>
<?php $feats = $lines($p->ID, 'feats'); $excl = $lines($p->ID, 'excl'); if ($feats || $excl || $time !== ''): ?>
                  <div class="dl-more">
<?php if ($feats): ?>                    <p class="dl-more__h">Bạn nhận</p><ul><?php echo $li($feats); ?></ul>
<?php endif; if ($excl): ?>                    <p class="dl-more__h">Không gồm</p><ul class="dl-more__no"><?php echo $li($excl); ?></ul>
<?php endif; if ($time !== ''): ?>                    <p class="dl-more__time"><span data-icon="calendar"></span><span><?php echo xh_text($time); ?></span></p>
<?php endif; ?>                  </div>
<?php endif; ?>
                  </div>
<?php endforeach; ?>
                </div>
              </section>
<?php endforeach; ?>
            </div>
<?php endforeach; ?>
            <div class="field dl-date"><input id="f-date" type="text" readonly autocomplete="off" placeholder=" " /><label for="f-date">Ngày dự kiến (không bắt buộc)</label><i></i><input type="hidden" name="date" /></div>
            <div class="dl-nav"><button class="btn dl-back" type="button" data-go="1"><span data-icon="arrow-left"></span>Quay lại</button><button class="btn btn--solid dl-fwd" type="button" data-next="3">Tiếp tục<span data-icon="arrow"></span></button></div>
          </div>

          <!-- Bước 3 -->
          <div class="dl-step" data-step="3" hidden>
            <h2 class="dl-step__title" tabindex="-1">Để mình liên hệ lại với bạn.</h2>
            <div class="dl-fields">
              <div class="field"><input id="f-name" name="name" required autocomplete="name" placeholder=" " maxlength="80" /><label for="f-name">Họ tên *</label><i></i></div>
              <div class="field"><input id="f-phone" name="phone" required inputmode="tel" autocomplete="tel" placeholder=" " pattern="[0-9 +.]{9,15}" /><label for="f-phone">Số điện thoại *</label><i></i></div>
              <div class="field dl-fields__full"><input id="f-email" name="email" type="email" autocomplete="email" placeholder=" " maxlength="120" /><label for="f-email">Email (không bắt buộc)</label><i></i></div>
              <fieldset class="form__group dl-fields__full">
                <legend>Liên hệ lại qua</legend>
                <div class="via">
                  <label><input type="radio" name="via" value="Zalo" checked /><span data-icon="zalo"></span>Zalo</label>
                  <label><input type="radio" name="via" value="Gọi điện" /><span data-icon="phone"></span>Gọi điện</label>
                  <label><input type="radio" name="via" value="Email" /><span data-icon="messenger"></span>Email</label>
                </div>
              </fieldset>
              <div class="field dl-fields__full"><textarea id="f-msg" name="message" rows="3" placeholder=" " maxlength="2000"></textarea><label for="f-msg">Lời nhắn: địa điểm, phong cách bạn thích…</label><i></i></div>
            </div>
            <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off" /></label></div>
            <input type="hidden" name="ts" /><input type="hidden" name="lang" />
            <div class="dl-nav"><button class="btn dl-back" type="button" data-go="2"><span data-icon="arrow-left"></span>Quay lại</button><button class="btn btn--solid form__send dl-send" type="submit"><span data-icon="shutter"></span><span class="form__send-t">Gửi yêu cầu</span></button></div>
            <p class="form__msg" role="status" aria-live="polite"></p>
            <p class="form__privacy">Thông tin chỉ dùng để liên hệ lại với bạn.</p>
          </div>

          <!-- Đã gửi -->
          <div class="dl-done" hidden>
            <span class="dl-done__icon" data-icon="shutter"></span>
            <h2 class="dl-done__title" tabindex="-1">Đã nhận!</h2>
            <p class="dl-done__text"></p>
            <div class="dl-nav"><a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo ngay</a><button class="btn dl-again" type="button">Đặt thêm</button></div>
          </div>
        </form>
      </div>

      <aside class="dl-sum is-empty" aria-label="Tóm tắt yêu cầu">
        <p class="label">TÓM TẮT</p>
        <dl class="dl-sum__list">
          <div><dt>Dịch vụ</dt><dd data-sum="svc" data-none="Chưa chọn">Chưa chọn</dd></div>
          <div><dt>Gói</dt><dd data-sum="pkg" data-none="Chưa chọn">Chưa chọn</dd></div>
          <div class="dl-sum__price" hidden><dt>Giá từ</dt><dd data-sum="price"></dd></div>
          <div><dt>Ngày dự kiến</dt><dd data-sum="date" data-none="Chưa chọn">Chưa chọn</dd></div>
        </dl>
        <div class="dl-sum__more dl-more" data-lenis-prevent hidden></div>
        <p class="dl-sum__hint">Giá ghi là giá từ; mình báo giá chính xác sau khi nghe bạn kể.</p>
        <div class="dl-sum__btns">
          <a class="btn btn--solid" href="https://zalo.me/0772529177" target="_blank" rel="noopener"><span data-icon="zalo"></span>Nhắn Zalo</a>
          <a class="btn" href="tel:0772529177"><span data-icon="phone"></span>077 2529 177</a>
        </div>
      </aside>
    </div>
  </main>

<?php xh_part_footer(); ?>
  <?php xh_vite_js('src/dat-lich.js'); wp_footer(); ?>
</body>
</html>
