<?php /* Trang Podcast: /podcast/ (+ /en/, /ja/). Hero sóng âm + tập mới nổi bật + lưới 4 cột tất cả các tập. Tập: inc/podcast.php */
$eps = xh_ep_items();
$desc = 'Những góc khuất trong tình yêu và các mối quan hệ, kể bằng góc nhìn rất riêng. Để đồng cảm, không phán xét.';
?>
<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Podcast Lời tự sự · Xuân Hào</title>
  <meta name="description" content="<?php echo esc_attr($desc); ?>" />
  <meta name="theme-color" content="#1d1610" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="canonical" href="https://xuanhaophoto.com/podcast/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="Podcast Lời tự sự · Xuân Hào" />
  <meta property="og:description" content="<?php echo esc_attr($desc); ?>" />
  <meta property="og:image" content="https://xuanhaophoto.com/img/og.jpg" />
  <meta property="og:url" content="https://xuanhaophoto.com/podcast/" />
  <meta property="og:locale" content="vi_VN" />
  <link rel="alternate" hreflang="vi" href="https://xuanhaophoto.com/podcast/" />
  <link rel="alternate" hreflang="en" href="https://xuanhaophoto.com/en/podcast/" />
  <link rel="alternate" hreflang="ja" href="https://xuanhaophoto.com/ja/podcast/" />
  <link rel="alternate" hreflang="x-default" href="https://xuanhaophoto.com/podcast/" />
  <meta name="twitter:card" content="summary_large_image" />
  <script>/* màn tách khung logo (src/core/curtain.js): chọn trạng thái trước khi trang kịp vẽ */try{(function(d,s){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add(s.getItem('xh-wipe')==='1'?'xh-in':'xh-intro');setTimeout(function(){d.classList.remove('xh-in','xh-intro')},9000)})(document.documentElement,sessionStorage)}catch(e){}</script>
  <style>@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation:none}html{scrollbar-gutter:stable;overflow-x:clip}body{overflow-x:clip;margin:0}</style>
  <?php xh_vite_css('src/podcast.js'); wp_head(); ?>
</head>
<body class="pf-page pc-page">
<?php xh_part_header('podcast/'); ?>
  <div class="cursor" aria-hidden="true"><div class="cursor__box"><i></i><i></i><i></i><i></i></div><div class="cursor__dot"></div></div>
  <div class="flash" aria-hidden="true"></div>
  <div class="backdrop" aria-hidden="true">
    <svg class="backdrop__rings" viewBox="-500 -500 1000 1000"></svg>
  </div>
  <div class="pf-ambient" aria-hidden="true"><span class="pf-ambient__grain"></span></div>

  <main class="pc" data-dark>
    <!-- 1. Hero: chữ lớn, câu tâm niệm, lời giới thiệu; sóng âm cam chạy chậm, nhạt phía sau (src/podcast.js); dải thông tin dưới đáy -->
    <section class="pc-hero">
      <canvas class="pc-hero__wave" aria-hidden="true"></canvas>
      <div class="pc-hero__in">
        <span class="pc-hero__mic" aria-hidden="true"><span data-icon="mic"></span></span>
        <p class="pc-hero__label"><span class="pc-rec" aria-hidden="true"></span>PODCAST · XH STUDIO</p>
        <h1 class="pc-hero__title">Lời tự sự</h1>
        <p class="pc-hero__slogan">Lắng nghe, để thấy mình không cô đơn.</p>
        <p class="pc-hero__lead">Những góc khuất trong tình yêu và các mối quan hệ, kể bằng góc nhìn rất riêng. Để đồng cảm, không phán xét.</p>
      </div>
      <!-- đáy hero: thanh "tập mới" như trình phát nhạc (bấm là xem ngay) + nút cuộn xuống kèm số tập -->
      <div class="pc-hero__bar">
<?php if ($eps): $n = $eps[0]; $ncv = xh_ep_cover($n->ID); $nhref = xh_ep_href($n->ID); ?>
        <<?php echo $nhref ? 'a href="' . esc_url($nhref) . '" target="_blank" rel="noopener"' . xh_ep_play_attr($n->ID) : 'div'; ?> class="pc-now">
          <span class="pc-now__img"<?php echo $ncv ? ' style="background-image:url(' . esc_url($ncv['src']) . ')"' : ''; ?>></span>
          <span class="pc-now__txt"><small><span>Tập mới</span> · <?php echo xh_text(xh_ep_label($n->ID)); ?></small><b><?php echo xh_text(xh_ep_title($n->ID)); ?></b></span>
          <span class="pc-now__eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          <span class="pc-now__play" data-icon="play"></span>
        </<?php echo $nhref ? 'a' : 'div'; ?>>
        <a class="pc-hero__cue" href="#tap"><span><b><?php echo count($eps); ?></b> <span>tập</span></span><i aria-hidden="true"></i></a>
<?php endif; ?>
      </div>
    </section>

<?php if ($eps):
  $f = $eps[0];
  $fcv = xh_ep_cover($f->ID);
  $ftitle = xh_ep_title($f->ID);
  $flinks = xh_ep_links($f->ID);
  $fquote = xh_ep_text($f->ID, 'quote');
  $fdesc = xh_ep_text($f->ID, 'desc');
  $fhref = xh_ep_href($f->ID);
  $fplay = xh_ep_play_attr($f->ID);
  $meta = fn($p) => xh_ep_label($p->ID); // chỉ số tập (không thời lượng, không ngày)
?>
    <!-- 2. Tập mới nhất: bìa dọc trái, câu trích rất to + lời dẫn + nút phải -->
    <section class="pc-feat" id="tap">
      <!-- khung ảnh tập mới: viền lệch + quầng sáng + góc ngắm (anh Hào bỏ REC, số tập, timecode, 4K) -->
      <div class="pc-frame">
        <span class="pc-frame__side" aria-hidden="true">LỜI TỰ SỰ · XH STUDIO</span>
        <<?php echo $fhref ? 'a href="' . esc_url($fhref) . '" target="_blank" rel="noopener"' . $fplay : 'div'; ?> class="pc-cover pc-feat__cover"<?php echo $fcv ? ' style="--bg:url(' . esc_url($fcv['src']) . ')"' : ''; ?>>
          <?php if ($fcv): ?><img src="<?php echo esc_url($fcv['src']); ?>" alt="<?php echo esc_attr($ftitle); ?>" width="<?php echo $fcv['w']; ?>" height="<?php echo $fcv['h']; ?>" decoding="async" /><?php endif; ?>
          <span class="pc-hud" aria-hidden="true">
            <span class="pc-hud__af"><i></i><i></i><i></i><i></i></span>
          </span>
          <?php if ($fhref): ?><span class="pc-play" data-icon="play"></span><?php endif; ?>
        </<?php echo $fhref ? 'a' : 'div'; ?>>
      </div>
      <div class="pc-feat__body">
        <p class="pc-feat__meta"><span class="pc-feat__new">Mới nhất</span><span><?php echo xh_text($meta($f)); ?></span></p>
<?php if ($fquote !== ''): ?>
        <blockquote class="pc-feat__quote"><?php echo nl2br(xh_text($fquote)); ?></blockquote>
        <h2 class="pc-feat__title"><?php echo xh_text($ftitle); ?></h2>
<?php else: ?>
        <h2 class="pc-feat__title pc-feat__title--big"><?php echo xh_text($ftitle); ?></h2>
<?php endif; if ($fdesc !== ''): ?>
        <p class="pc-feat__desc"><?php echo nl2br(xh_text($fdesc)); ?></p>
<?php endif; if ($fhref): ?>
        <div class="pc-feat__btns"><a class="btn btn--solid" href="<?php echo esc_url($fhref); ?>" target="_blank" rel="noopener"<?php echo $fplay; ?>><span data-icon="play"></span>Xem ngay</a></div>
<?php endif; ?>
      </div>
    </section>

    <!-- 3. Tất cả các tập: lưới 4 cột bìa dọc, rê chuột hiện câu trích -->
    <section class="pc-all">
      <div class="pc-all__head"><h2>Tất cả các tập</h2><i aria-hidden="true"></i><span><?php echo str_pad((string) count($eps), 2, '0', STR_PAD_LEFT); ?></span></div>
      <div class="pc-grid">
<?php foreach ($eps as $i => $p):
  $cv = xh_ep_cover($p->ID);
  $title = xh_ep_title($p->ID);
  $href = xh_ep_href($p->ID);
  $quote = xh_ep_text($p->ID, 'quote');
  $tag = $href ? 'a' : 'div';
?>
        <<?php echo $tag . ($href ? ' href="' . esc_url($href) . '" target="_blank" rel="noopener"' . xh_ep_play_attr($p->ID) : ''); ?> class="pc-card">
          <span class="pc-cover"<?php echo $cv ? ' style="--bg:url(' . esc_url($cv['src']) . ')"' : ''; ?>>
            <?php if ($cv): ?><img src="<?php echo esc_url($cv['src']); ?>" alt="<?php echo esc_attr($title); ?>" width="<?php echo $cv['w']; ?>" height="<?php echo $cv['h']; ?>" loading="lazy" decoding="async" /><?php endif; ?>
            <span class="pf-item__af" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <?php if ($quote !== ''): ?><span class="pc-card__quote"><?php echo xh_text($quote); ?></span><?php endif; ?>
            <?php if ($href): ?><span class="pc-play" data-icon="play"></span><?php endif; ?>
          </span>
          <span class="pc-card__no"><?php echo xh_text($meta($p)); ?></span>
          <span class="pc-card__title"><?php echo xh_text($title); ?></span>
        </<?php echo $tag; ?>>
<?php endforeach; ?>
      </div>
    </section>
<?php else: ?>
    <section class="pc-wait" id="tap">
      <p class="pc-hero__label"><span class="pc-rec" aria-hidden="true"></span>ĐANG CHUẨN BỊ</p>
      <h2 class="pc-feat__title">Tập mới đang được thu âm.</h2>
      <a class="btn btn--solid" href="<?php echo esc_url(xh_setting('facebook')); ?>" target="_blank" rel="noopener"><span data-icon="facebook"></span>Nghe trên Facebook</a>
    </section>
<?php endif; ?>
  </main>

<?php xh_part_footer(); ?>
  <?php echo xh_ep_playlist(); ?>
<?php xh_vite_js('src/podcast.js'); wp_footer(); ?>
</body>
</html>
