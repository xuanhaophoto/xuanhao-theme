<?php
// 3 ngôn ngữ cho các trang của theme: viết tiếng Việt trong templates/, bản /en/ và /ja/ được dịch lúc trả trang
// bằng từ điển i18n/en.json, i18n/ja.json — chép nguyên cách làm của scripts/i18n.mjs cũ.
// Thêm/sửa chữ: sửa template tiếng Việt + thêm câu dịch vào i18n/*.json.
// Đồng thời cắt khối nháp <section … data-draft> khi không chạy dev (giống plugin stripDrafts cũ).
if (!defined('ABSPATH')) exit;

const XH_SITE = 'https://xuanhaophoto.com';
const XH_LOCALES = ['en' => 'en_US', 'ja' => 'ja_JP'];

function xh_lang(): string {
  $l = get_query_var('xh_lang');
  return isset(XH_LOCALES[$l]) ? $l : 'vi';
}

// khoảng trắng kiểu JavaScript (\s của JS gồm cả khoảng trắng Unicode như NBSP)
const XH_WS = '[\s\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]';

// tra 1 câu trong từ điển i18n của ngôn ngữ đang xem (không có thì trả nguyên câu) — dùng cho chữ lấy từ DB mà ô EN/JA còn trống
function xh_dict(string $s): string {
  static $d = [];
  $l = xh_lang();
  if ($l === 'vi') return $s;
  $d[$l] ??= json_decode((string) @file_get_contents(get_stylesheet_directory() . "/i18n/$l.json"), true) ?: [];
  $k = trim($s);
  return isset($d[$l][$k]) && is_string($d[$l][$k]) ? $d[$l][$k] : $s;
}

function xh_translate(string $html, string $lang, string $dir): string {
  static $dicts = [];
  $dicts[$lang] ??= json_decode(file_get_contents(get_stylesheet_directory() . "/i18n/$lang.json"), true) ?: [];
  $dict = $dicts[$lang];
  $has = fn($k) => $k !== '_regex' && array_key_exists($k, $dict);

  // tách <script>/<style>/<svg> ra để không đụng vào
  $keep = [];
  $html = preg_replace_callback('/<(script|style|svg)[\s\S]*?<\/\1>/', function ($m) use (&$keep) {
    $keep[] = $m[0];
    return "\0" . (count($keep) - 1) . "\0";
  }, $html);

  // các mẫu đặc biệt (đổi trật tự câu)
  foreach ($dict['_regex'] ?? [] as [$re, $to]) $html = preg_replace('~' . str_replace('~', '\~', $re) . '~u', $to, $html);

  // chữ giữa các thẻ
  $html = preg_replace_callback('/>([^<\0]+)</u', function ($m) use ($dict, $has) {
    $t = $m[1];
    $k = trim(preg_replace('/' . XH_WS . '+/u', ' ', $t));
    if ($k === '' || !preg_match('/\p{L}/u', $k) || !$has($k)) return $m[0];
    preg_match('/^(' . XH_WS . '*)[\s\S]*?(' . XH_WS . '*)$/u', $t, $ws);
    return '>' . $ws[1] . $dict[$k] . $ws[2] . '<';
  }, $html);

  // thuộc tính
  $html = preg_replace_callback('/(\s(?:alt|aria-label|placeholder|content|title|data-meta|data-name)=")([^"]+)(")/u', function ($m) use ($dict, $has) {
    $k = preg_replace('/^' . XH_WS . '+|' . XH_WS . '+$/u', '', $m[2]);
    return $has($k) ? $m[1] . $dict[$k] . $m[3] : $m[0];
  }, $html);

  $html = preg_replace_callback('/\0(\d+)\0/', fn($m) => $keep[(int) $m[1]], $html);
  $html = str_replace('<html lang="vi">', "<html lang=\"$lang\">", $html);
  $html = str_replace('<link rel="canonical" href="' . XH_SITE . "/$dir\" />", '<link rel="canonical" href="' . XH_SITE . "/$lang/$dir\" />", $html);
  $html = str_replace('<meta property="og:url" content="' . XH_SITE . "/$dir\" />", '<meta property="og:url" content="' . XH_SITE . "/$lang/$dir\" />", $html);
  $html = str_replace('data-l href="/', "data-l href=\"/$lang/", $html);
  return str_replace('<meta property="og:locale" content="vi_VN" />', '<meta property="og:locale" content="' . XH_LOCALES[$lang] . '" />', $html);
}

function xh_strip_drafts(string $html): string {
  $html = preg_replace('/\s*<!--[^>]*data-draft[\s\S]*?-->/', '', $html);
  return preg_replace('/<section\b[^>]*\bdata-draft\b[\s\S]*?<\/section>/', '', $html);
}

add_action('template_redirect', function () {
  if (is_admin() || wp_doing_ajax() || is_feed()) return;
  $page = get_query_var('xh_page') ?: (is_front_page() ? 'home' : '');
  $lang = xh_lang();
  $dir = in_array($page, XH_PAGES, true) ? "$page/" : '';
  if (($al = get_query_var('xh_album')) !== '') $dir = 'portfolio/' . sanitize_title((string) $al) . '/';
  if (($rs = get_query_var('xh_res')) !== '') $dir = 'tai-nguyen/' . sanitize_title((string) $rs) . '/';
  ob_start(function ($html) use ($lang, $dir) {
    if (!xh_is_dev()) $html = xh_strip_drafts($html);
    $html = xh_apply_settings($html);
    return $lang === 'vi' ? $html : xh_translate($html, $lang, $dir);
  });
});
