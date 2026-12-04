<?php
// Form đặt lịch xuanhaophoto.com
// - Kiểm tra dữ liệu, chống spam (ô bẫy ẩn + chặn gửi quá nhanh + giới hạn 5 lần/giờ/IP)
// - Lưu dự phòng MỌI yêu cầu vào file (ngoài public_html) để không mất khách nếu mail lỗi
// - Gửi email HTML về cho anh Hào (Reply-To = email khách) + email xác nhận cho khách (nếu khách để email)
// >>> ĐỔI email nhận ở dòng dưới <<<
const TO_EMAIL     = 'xuanhaophoto@gmail.com';
const FROM_EMAIL   = 'no-reply@xuanhaophoto.com'; // nên là email thuộc tên miền của hosting (tạo trong cPanel > Email Accounts)
const MAX_PER_HOUR = 5;
// Gửi qua Gmail (hosting không có email): tài khoản + mật khẩu ứng dụng nằm trong file xh-mail.php
// đặt CẠNH public_html (ngoài web, người ngoài không mở được). Không có file đó → dùng mail() của PHP như cũ.
$MAILCFG = @include dirname(__DIR__) . '/xh-mail.php';

// Gửi 1 email HTML qua máy chủ Gmail (SMTP, cổng 465 mã hoá SSL). Trả về true nếu Gmail nhận thư.
function smtp_send($cfg, $to, $subject, $html, $fromName, $replyTo = '') {
  $fp = @stream_socket_client('ssl://smtp.gmail.com:465', $errno, $errstr, 15);
  if (!$fp) return false;
  stream_set_timeout($fp, 15);
  $read = function () use ($fp) { $res = ''; while (($line = fgets($fp, 515)) !== false) { $res .= $line; if (isset($line[3]) && $line[3] === ' ') break; } return (int)substr($res, 0, 3); };
  $cmd = function ($c, $ok) use ($fp, $read) { fwrite($fp, $c . "\r\n"); return $read() === $ok; };
  $enc = fn($s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
  $headers = "From: " . $enc($fromName) . " <{$cfg['user']}>\r\nTo: <$to>\r\nSubject: " . $enc($subject)
    . ($replyTo ? "\r\nReply-To: <$replyTo>" : '')
    . "\r\nDate: " . date('r') . "\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64";
  $ok = $read() === 220
    && $cmd('EHLO xuanhaophoto.com', 250)
    && $cmd('AUTH LOGIN', 334)
    && $cmd(base64_encode($cfg['user']), 334)
    && $cmd(base64_encode(str_replace(' ', '', $cfg['pass'])), 235)
    && $cmd("MAIL FROM:<{$cfg['user']}>", 250)
    && $cmd("RCPT TO:<$to>", 250)
    && $cmd('DATA', 354)
    && $cmd($headers . "\r\n\r\n" . rtrim(chunk_split(base64_encode($html))) . "\r\n.", 250);
  @fwrite($fp, "QUIT\r\n");
  fclose($fp);
  return $ok;
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function out($ok, $error = null) { echo json_encode(['ok' => $ok, 'error' => $error], JSON_UNESCAPED_UNICODE); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); out(false, 'Sai phương thức'); }
// chỉ nhận form gửi từ chính web mình (trang lạ không mượn được form để gửi thư)
$from = (string) parse_url((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), PHP_URL_HOST);
if ($from !== '' && !preg_match('/^((www\.)?xuanhaophoto\.com|xuanhao\.local|localhost|192\.168\.\d+\.\d+)$/', $from)) { http_response_code(403); out(false, 'Nguồn gửi không hợp lệ'); }

// 1. bẫy bot: ô ẩn có chữ, hoặc gửi trong vòng 3 giây sau khi mở trang → giả vờ thành công
if (!empty($_POST['website'])) out(true);
$ts = (int)($_POST['ts'] ?? 0);
if ($ts && (round(microtime(true) * 1000) - $ts) < 3000) out(true);

// 2. giới hạn số lần gửi theo IP
$ip = $_SERVER['REMOTE_ADDR'] ?? '0';
$store = sys_get_temp_dir() . '/xh_form_' . md5($ip);
$hits = array_filter(json_decode(@file_get_contents($store) ?: '[]', true) ?: [], fn($t) => $t > time() - 3600);
if (count($hits) >= MAX_PER_HOUR) { http_response_code(429); out(false, 'Gửi quá nhiều lần, thử lại sau'); }

// 3. làm sạch dữ liệu
$clean = fn($k, $max = 200) => trim(mb_substr(strip_tags((string)($_POST[$k] ?? '')), 0, $max));
// tên không chứa đường link: tên được chép vào thư gửi tới email khách nhập, tránh bị lợi dụng phát tán link rác
$name    = trim(preg_replace('~(https?:|www\.)\S*|\S+\.(com|net|org|vn|info|xyz|top|ru|io|me|link)(/\S*)?|[<>"]~iu', '', $clean('name', 80)));
$phone   = preg_replace('/[^0-9+ .]/', '', $clean('phone', 20));
$email   = filter_var($clean('email', 120), FILTER_VALIDATE_EMAIL) ?: '';
$SERVICES = ['photo' => 'Chụp ảnh', 'video' => 'Quay phim', 'web' => 'Website'];
$service = $SERVICES[$clean('service', 10)] ?? 'Khác';
$package = $clean('package', 120) ?: 'Chưa chọn, cần tư vấn';
$date    = $clean('date', 20);
$via     = in_array($clean('via', 20), ['Zalo', 'Gọi điện', 'Email'], true) ? $clean('via', 20) : 'Zalo';
$message = $clean('message', 2000);
$lang    = in_array($clean('lang', 5), ['vi', 'en', 'ja'], true) ? $clean('lang', 5) : 'vi';

if ($name === '' || strlen(preg_replace('/\D/', '', $phone)) < 9) { http_response_code(422); out(false, 'Thiếu họ tên hoặc số điện thoại'); }
if (preg_match('/[\r\n]/', $name . $phone . $email)) out(false, 'Dữ liệu không hợp lệ');

$now = date('d/m/Y H:i');
$lead = compact('now', 'name', 'phone', 'email', 'service', 'package', 'date', 'via', 'message', 'lang', 'ip');

// 4. lưu dự phòng (thư mục xh-leads nằm cạnh public_html, không truy cập được từ web)
$dir = dirname(__DIR__) . '/xh-leads';
if (!is_dir($dir)) @mkdir($dir, 0700, true);
$saved = @file_put_contents($dir . '/leads.jsonl', json_encode($lead, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX) !== false;

// 4b. lưu vào trang quản trị WordPress (mục "Khách đặt lịch") nếu web chạy WordPress; lỗi gì cũng bỏ qua, mail vẫn gửi
if (is_file(__DIR__ . '/wp-load.php')) {
  try {
    require_once __DIR__ . '/wp-load.php';
    if (function_exists('xh_save_lead') && xh_save_lead($lead)) $saved = true;
  } catch (Throwable $e) {}
}

// 5. email cho anh Hào
$h = fn($s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$rows = [
  'Họ tên' => $name, 'Điện thoại' => $phone, 'Email' => $email ?: '—', 'Dịch vụ' => $service, 'Gói' => $package,
  'Ngày dự kiến' => $date ?: '—', 'Liên hệ qua' => $via, 'Ngôn ngữ trang' => strtoupper($lang),
];
$tr = '';
foreach ($rows as $k => $v) $tr .= "<tr><td style=\"padding:8px 12px;color:#7f4a0e;white-space:nowrap\">{$h($k)}</td><td style=\"padding:8px 12px;font-weight:600\">{$h($v)}</td></tr>";
$tel = preg_replace('/[^0-9+]/', '', $phone);
$html = "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#f4ebdc;padding:24px;border-radius:12px;color:#2a2118\">"
  . "<p style=\"margin:0 0 4px;font-size:12px;letter-spacing:2px;color:#7f4a0e\">XH STUDIO · YÊU CẦU MỚI</p>"
  . "<h2 style=\"margin:0 0 16px\">{$h($service)} · {$h($package)}</h2>"
  . "<table style=\"width:100%;border-collapse:collapse;background:#fff;border-radius:8px\">$tr</table>"
  . "<p style=\"margin:16px 0 6px;color:#7f4a0e\">Lời nhắn</p><div style=\"background:#fff;padding:12px;border-radius:8px;white-space:pre-wrap\">" . $h($message ?: '—') . "</div>"
  . "<p style=\"margin:20px 0 0\"><a href=\"tel:$tel\" style=\"background:#2a2118;color:#f4ebdc;padding:10px 18px;border-radius:999px;text-decoration:none\">Gọi lại ngay</a> "
  . "<a href=\"https://zalo.me/$tel\" style=\"margin-left:8px;color:#7f4a0e\">Mở Zalo</a></p>"
  . "<p style=\"margin:20px 0 0;font-size:12px;color:#5a4128\">Gửi từ xuanhaophoto.com · $now · IP {$h($ip)}</p></div>";
$enc = fn($s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
$headers = "From: " . $enc('XH Studio') . " <" . FROM_EMAIL . ">\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8";
if ($email) $headers .= "\r\nReply-To: $email";
$mailed = is_array($MAILCFG)
  ? smtp_send($MAILCFG, TO_EMAIL, "[Đặt lịch] $service · $package · $name", $html, 'XH Studio', $email)
  : @mail(TO_EMAIL, $enc("[Đặt lịch] $service · $package · $name"), $html, $headers);

// 6. email xác nhận cho khách (nếu có email) — tối đa 2 thư/ngày cho một địa chỉ, 40 thư/ngày cả web (chống dội bom thư)
$capFile = sys_get_temp_dir() . '/xh_confirm_' . date('Ymd');
$caps = json_decode((string) @file_get_contents($capFile), true) ?: [];
$who = md5(strtolower($email));
$canConfirm = ($caps[$who] ?? 0) < 2 && array_sum($caps) < 40;
if ($mailed && $email && $canConfirm) {
  $caps[$who] = ($caps[$who] ?? 0) + 1;
  @file_put_contents($capFile, json_encode($caps), LOCK_EX);
  $hn = $h($name);
  $T = [
    'vi' => ['Mình đã nhận yêu cầu của bạn', "Chào $hn, cảm ơn bạn đã liên hệ! Mình đã nhận yêu cầu <b>{$h($service)} · {$h($package)}</b> và sẽ liên hệ lại qua {$h($via)} trong 24 giờ.", 'Xuân Hào · 077 2529 177'],
    'en' => ['I have received your request', "Hi $hn, thank you for reaching out! I received your request for <b>{$h($service)} · {$h($package)}</b> and will contact you within 24 hours.", 'Xuan Hao · +84 77 2529 177'],
    'ja' => ['ご依頼を受け付けました', "{$hn}様、お問い合わせありがとうございます。<b>{$h($service)} · {$h($package)}</b> のご依頼を受け付けました。24時間以内にご連絡いたします。", 'スアン・ハオ · +84 77 2529 177'],
  ][$lang];
  $body = "<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:auto;background:#f4ebdc;padding:24px;border-radius:12px;color:#2a2118\"><h2 style=\"margin:0 0 12px\">{$T[0]}</h2><p style=\"line-height:1.6\">{$T[1]}</p><p style=\"margin-top:20px;color:#7f4a0e\">{$T[2]}<br>xuanhaophoto.com</p></div>";
  if (is_array($MAILCFG)) smtp_send($MAILCFG, $email, $T[0] . ' · XH Studio', $body, 'XH Studio · Xuân Hào', TO_EMAIL);
  else @mail($email, $enc($T[0] . ' · XH Studio'), $body, "From:" . $enc('XH Studio · Xuân Hào') . " <" . FROM_EMAIL . ">\r\nReply-To: " . TO_EMAIL . "\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8");
}

if (!$mailed && !$saved) { http_response_code(500); out(false, 'Máy chủ chưa gửi được'); }
$hits[] = time();
@file_put_contents($store, json_encode(array_values($hits)));
out(true);
