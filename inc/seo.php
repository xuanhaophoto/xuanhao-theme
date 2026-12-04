<?php
// SEO + thẻ chia sẻ: bổ sung vào HTML đã dựng xong (sau khi dịch EN/JA), khỏi phải sửa từng mẫu trang.
// Đồng thời chặn các trang mặc định của WordPress (bài "Hello world", Sample Page, category, feed…) để Google không lập chỉ mục rác.
if (!defined('ABSPATH')) exit;

// Web chưa dùng bài viết/trang của WordPress → 404. Khi làm mục Tin tức (bài viết) thì gỡ khối này.
add_action('template_redirect', function () {
  foreach (['xh_page', 'xh_album', 'xh_res', 'xh_gallery', 'xh_sitemap'] as $q) if ((string) get_query_var($q) !== '') return;
  if (is_front_page() || is_preview()) return;
  if (!(is_singular(['post', 'page']) || is_category() || is_tag() || is_date() || is_author() || is_feed() || is_home())) return;
  global $wp_query;
  $wp_query->set_404();
  $wp_query->is_feed = false;
  status_header(404);
  nocache_headers();
}, 1);

// Ảnh đại diện khi chia sẻ phải là JPG (Zalo và vài app không chắc đọc được WebP) → đổi một lần, nhớ trong uploads/xh-og/
function xh_og_jpg(string $url): string {
  if (!str_ends_with($url, '.webp')) return $url;
  $path = (string) wp_parse_url($url, PHP_URL_PATH);
  $src = is_file(ABSPATH . ltrim($path, '/')) ? ABSPATH . ltrim($path, '/') : '';
  if ($src === '') return $url;
  $up = wp_upload_dir();
  $name = 'xh-og/' . md5($path . filemtime($src)) . '.jpg';
  $out = "{$up['basedir']}/$name";
  if (!is_file($out)) {
    wp_mkdir_p(dirname($out));
    $img = wp_get_image_editor($src);
    if (is_wp_error($img)) return $url;
    $img->resize(1200, 1200); // giữ nguyên khung, không cắt (tránh cắt mất đầu người)
    $img->set_quality(82);
    // inc/portfolio.php ép mọi ảnh JPG lưu thành WebP → ở đây phải giữ đúng JPG
    $keep = fn($f) => array_diff_key($f, ['image/jpeg' => 1]);
    add_filter('image_editor_output_format', $keep, 99);
    $saved = $img->save($out, 'image/jpeg');
    remove_filter('image_editor_output_format', $keep, 99);
    if (is_wp_error($saved) || !is_file($out)) return $url;
  }
  return XH_SITE . (string) wp_parse_url($up['baseurl'], PHP_URL_PATH) . "/$name";
}

function xh_meta_content(string $html, string $attr): string {
  return preg_match('~<meta ' . preg_quote($attr, '~') . ' content="([^"]*)"~', $html, $m) ? html_entity_decode($m[1], ENT_QUOTES, 'UTF-8') : '';
}

function xh_seo_enhance(string $html): string {
  $title = xh_meta_content($html, 'property="og:title"');
  if ($title === '' || ($head = strpos($html, '</head>')) === false) return $html;
  $img = xh_meta_content($html, 'property="og:image"');
  $jpg = $img !== '' ? xh_og_jpg($img) : '';
  if ($jpg !== $img) {
    $html = str_replace('<meta property="og:image" content="' . esc_url($img) . '"', '<meta property="og:image" content="' . esc_url($jpg) . '"', $html);
    $img = $jpg;
    $head = strpos($html, '</head>');
  }
  $desc = xh_meta_content($html, 'property="og:description"');
  $add = [];
  $meta = function (string $kind, string $key, string $val) use (&$add) {
    if ($val !== '') $add[] = '<meta ' . $kind . '="' . $key . '" content="' . esc_attr($val) . '" />';
  };
  $meta('property', 'og:site_name', 'Xuân Hào');
  if ($img !== '') {
    $meta('property', 'og:image:alt', $title);
    $file = ABSPATH . ltrim((string) wp_parse_url($img, PHP_URL_PATH), '/');
    if (is_file($file) && ($s = @getimagesize($file))) {
      $meta('property', 'og:image:width', (string) $s[0]);
      $meta('property', 'og:image:height', (string) $s[1]);
      $meta('property', 'og:image:type', $s['mime']);
    }
    $meta('name', 'twitter:image', $img);
  }
  $meta('name', 'twitter:title', $title);
  $meta('name', 'twitter:description', $desc);
  foreach (['vi' => 'vi_VN'] + XH_LOCALES as $l => $loc) if ($l !== xh_lang()) $meta('property', 'og:locale:alternate', $loc);

  // dữ liệu có cấu trúc: đường dẫn phân cấp + dịch vụ (chỉ trang được lập chỉ mục)
  $url = xh_meta_content($html, 'property="og:url"');
  if ($url !== '' && !str_contains(substr($html, 0, $head), 'noindex')) {
    $lang = xh_lang();
    $homeUrl = XH_SITE . '/' . ($lang === 'vi' ? '' : "$lang/");
    $path = trim(substr($url, strlen($homeUrl)), '/');
    if ($path !== '') {
      $short = trim(explode(' · ', $title)[0]);
      $items = [['Xuân Hào', $homeUrl]];
      $parts = explode('/', $path);
      if (count($parts) > 1) $items[] = [xh_dict($parts[0] === 'portfolio' ? 'Bộ sưu tập' : 'Tài nguyên'), $homeUrl . $parts[0] . '/'];
      $items[] = [$short, $url];
      $graph = [['@type' => 'BreadcrumbList', 'itemListElement' => array_map(
        fn($i, $x) => ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $x[0], 'item' => $x[1]], array_keys($items), $items)]];
      if (in_array($path, ['nhiep-anh', 'quay-dung', 'thiet-ke-website'], true)) {
        $graph[] = ['@type' => 'Service', 'name' => $short, 'description' => $desc, 'url' => $url, 'inLanguage' => $lang,
          'provider' => ['@type' => 'LocalBusiness', '@id' => XH_SITE . '/#business', 'name' => 'XH Studio · Xuân Hào', 'url' => XH_SITE . '/',
            'image' => XH_SITE . '/img/og.jpg', 'telephone' => '+84772529177', 'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'TP. Hồ Chí Minh', 'addressCountry' => 'VN']],
          'areaServed' => ['@type' => 'City', 'name' => 'TP. Hồ Chí Minh']];
      }
      $add[] = '<script type="application/ld+json">' . wp_json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . '</script>';
    }
  }
  return substr($html, 0, $head) . '  ' . implode("\n  ", $add) . "\n" . substr($html, $head);
}

// ưu tiên 5 < 10 (i18n.php): bộ đệm này bọc ngoài nên chạy SAU khi trang đã dịch xong
add_action('template_redirect', function () {
  if (is_admin() || wp_doing_ajax() || is_feed()) return;
  ob_start('xh_seo_enhance');
}, 5);
