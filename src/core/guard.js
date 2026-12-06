// Bảo vệ nhẹ cho Miracle Glow (6.12): chỉ chạy trên web của Xuân Hào (hoặc máy/mạng nhà khi làm việc). Bản chép sang tên miền khác thì dừng, nút tải ảnh cũng khoá.
// Không phải khoá tuyệt đối (code chạy ở máy khách, người giỏi vẫn gỡ được): mục đích là lọc người chép vội và để lại dấu vết bản quyền.
const T = (s) => atob(s);
const SIG = 'Miracle Glow · Xuân Hào Studio · xuanhaophoto.com';
const HOSTS = [T('eHVhbmhhb3Bob3RvLmNvbQ=='), T('d3d3Lnh1YW5oYW9waG90by5jb20=')]; // xuanhaophoto.com, www.xuanhaophoto.com
const DEV = /^(localhost|127\.0\.0\.1|\[::1\]|.+\.(local|localhost|test)|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

export const ok = () => { const h = location.hostname.toLowerCase(); return HOSTS.includes(h) || DEV.test(h); };

let shown = false;
export function lock() {
  if (ok() || shown) return ok();
  shown = true;
  const d = document.createElement('div');
  d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:#120d2a;color:#f3efff;font:600 16px/1.6 Manrope,system-ui,sans-serif;text-align:center');
  d.innerHTML = `<div><div style="font:800 28px/1.2 Manrope,system-ui,sans-serif;margin-bottom:10px">Miracle Glow</div>Đây là bản sao không chính thức.<br>Bản chính chủ miễn phí ở <a href="https://xuanhaophoto.com/chinh-anh/" style="color:#c9a8ff">xuanhaophoto.com</a></div>`;
  document.body.append(d);
  return false;
}

// dấu vết bản quyền (hiện ở khung Console của trình duyệt)
try { console.info('%c' + SIG, 'color:#a877fc;font-weight:700'); } catch {}
export { SIG };
