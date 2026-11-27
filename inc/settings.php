<?php
// "Thông tin chung": số điện thoại, Zalo, email, mạng xã hội, các con số.
// Giao diện vẫn giữ giá trị gốc trong HTML; lúc trả trang, giá trị gốc được thay bằng giá trị anh nhập
// (giống "tìm và thay"). Để nguyên giá trị gốc → trang y hệt bản cũ.
if (!defined('ABSPATH')) exit;

const XH_SETTING_DEFAULTS = [
  'phone' => '0772529177', 'zalo' => '0772529177', 'email' => 'xuanhaophoto@gmail.com',
  'facebook' => 'https://www.facebook.com/xuanhaophoto/', 'youtube' => 'https://www.youtube.com/',
  'tiktok' => 'https://www.tiktok.com/@xuanhaophoto',
  'n_fe' => '9', 'n_cam' => '7', 'n_clients' => '117', 'n_projects' => '500',
];

const XH_SETTING_FIELDS = [
  'Liên hệ' => [
    'phone' => ['Số điện thoại', 'Chỉ gõ số, ví dụ 0772529177'],
    'zalo' => ['Số Zalo', 'Thường trùng số điện thoại'],
    'email' => ['Email', ''],
  ],
  'Mạng xã hội' => [
    'facebook' => ['Facebook', 'Đường dẫn đầy đủ https://…'],
    'youtube' => ['YouTube', 'Đường dẫn kênh YouTube'],
    'tiktok' => ['TikTok', ''],
  ],
  'Các con số (trang chủ + Về mình)' => [
    'n_fe' => ['Năm front-end', ''],
    'n_cam' => ['Năm cầm máy', ''],
    'n_clients' => ['Khách hàng & đối tác', ''],
    'n_projects' => ['Dự án website', ''],
  ],
];

function xh_setting(string $k): string {
  $o = get_option('xh_settings', []);
  return (string) (($o[$k] ?? '') !== '' ? $o[$k] : XH_SETTING_DEFAULTS[$k]);
}

// 0772529177 → 077 2529 177 · +84772529177
function xh_phone_pretty(string $d): string {
  return strlen($d) === 10 ? substr($d, 0, 3) . ' ' . substr($d, 3, 4) . ' ' . substr($d, 7) : $d;
}
function xh_phone_intl(string $d): string {
  return $d !== '' && $d[0] === '0' ? '+84' . substr($d, 1) : $d;
}

// Bảng "tìm → thay" áp vào trang
function xh_setting_replacements(): array {
  $D = XH_SETTING_DEFAULTS;
  $r = [];
  $add = function ($from, $to) use (&$r) { if ($from !== $to) $r[$from] = $to; };
  $add('zalo.me/' . $D['zalo'], 'zalo.me/' . xh_setting('zalo'));
  $add(xh_phone_intl($D['phone']), xh_phone_intl(xh_setting('phone')));
  $add(xh_phone_pretty($D['phone']), xh_phone_pretty(xh_setting('phone')));
  $add($D['phone'], xh_setting('phone'));
  $add($D['email'], xh_setting('email'));
  $add($D['facebook'], xh_setting('facebook'));
  $add('"' . $D['youtube'] . '"', '"' . xh_setting('youtube') . '"');
  $add($D['tiktok'], xh_setting('tiktok'));
  foreach (['n_fe', 'n_cam', 'n_clients', 'n_projects'] as $k) {
    $add("<b data-count=\"{$D[$k]}\">{$D[$k]}</b>", '<b data-count="' . (int) xh_setting($k) . '">' . (int) xh_setting($k) . '</b>');
  }
  return $r;
}

function xh_apply_settings(string $html): string {
  $r = xh_setting_replacements();
  return $r ? strtr($html, $r) : $html;
}

// Màn hình quản trị
add_action('admin_menu', function () {
  add_menu_page('Thông tin chung', 'Thông tin chung', 'manage_options', 'xh-settings', 'xh_settings_page', 'dashicons-id-alt', 3);
});

function xh_settings_page(): void {
  if (!current_user_can('manage_options')) return;
  $saved = false;
  if (isset($_POST['xh_settings_nonce']) && wp_verify_nonce($_POST['xh_settings_nonce'], 'xh_settings')) {
    $in = wp_unslash($_POST['xh'] ?? []);
    $o = [];
    foreach (XH_SETTING_DEFAULTS as $k => $def) {
      $v = trim((string) ($in[$k] ?? ''));
      if (in_array($k, ['phone', 'zalo'], true) || str_starts_with($k, 'n_')) $v = preg_replace('/\D/', '', $v);
      elseif ($k === 'email') $v = sanitize_email($v);
      else $v = esc_url_raw($v);
      $o[$k] = $v === $def ? '' : $v; // trùng giá trị gốc thì không lưu
    }
    update_option('xh_settings', $o);
    $saved = true;
  }
  echo '<div class="wrap"><h1>Thông tin chung</h1>';
  if ($saved) echo '<div class="notice notice-success is-dismissible"><p>Đã lưu. Mở web để xem thay đổi.</p></div>';
  echo '<p class="xh-help">Sửa một chỗ ở đây là mọi trang (VI/EN/JP) đổi theo.</p><form method="post">';
  wp_nonce_field('xh_settings', 'xh_settings_nonce');
  foreach (XH_SETTING_FIELDS as $group => $fields) {
    echo '<h2>' . esc_html($group) . '</h2><div class="xh-grid">';
    foreach ($fields as $k => [$label, $hint]) {
      printf('<p><label for="xh-%1$s">%2$s</label><input id="xh-%1$s" type="text" name="xh[%1$s]" value="%3$s" />%4$s</p>',
        esc_attr($k), esc_html($label), esc_attr(xh_setting($k)), $hint ? '<span class="description">' . esc_html($hint) . '</span>' : '');
    }
    echo '</div>';
  }
  submit_button('Lưu thay đổi');
  echo '</form></div>';
}
