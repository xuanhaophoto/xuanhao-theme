// Trang Chỉnh ảnh (/chinh-anh/): mở nhiều ảnh → chọn từng ảnh trên dải phim → kéo thanh → sao chép/dán hiệu ứng → tải về. Bộ xử lý: core/photoeditor.js (WebGL, chạy trên máy khách).
import { BLENDS, BLEND_KEYS, blendValues, blendCurve } from './core/blends.js';
// Nhận diện khuôn mặt: core/facedetect.js (MediaPipe, tải khi mở ảnh) · chỉnh mặt + trang điểm + mặt nạ: core/facefx.js.
// HTML: templates/chinh-anh.php · CSS: styles/chinh-anh.css
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/portfolio.css'; // nền tối + con trỏ sáng dùng chung các trang "phòng chiếu"
import './styles/chinh-anh.css';
import { initPfShell } from './core/pfshell.js';
import { createEditor, DEFAULTS } from './core/photoeditor.js';

initPfShell();

const $ = (s) => document.querySelector(s);
const drop = $('.ce-drop'), view = $('.ce-view'), canvas = $('.ce-canvas'), tag = $('.ce-tag'), app = $('.ce-app');
const fileIn = $('#ce-file'), msg = $('.ce-msg'), actions = $('.ce-actions'), panel = $('.ce-panel'), zoomRow = $('.ce-zoom'), bar2 = $('.ce-bar2');
const sliders = [...panel.querySelectorAll('input[data-k], input[data-f]')]; // data-k: tham số shader · data-f: chỉnh khuôn mặt tự động
const quickUI = [...panel.querySelectorAll('.ce-preset, .ce-auto, .ce-mbtn, [data-p], .ce-skinview, .ce-healbtn, [data-hs]')]; // Làm đẹp nhanh + xem vùng da
const lipBtns = [...panel.querySelectorAll('[data-lip]')]; // 3 màu son gợi ý
const blushBtns = [...panel.querySelectorAll('[data-blush]')], customBlush = $('#ce-blushcustom'); // 3 màu má gợi ý + tự chọn
const browBtns = [...panel.querySelectorAll('[data-brow]')], customBrow = $('#ce-browcustom'); // 3 màu chân mày gợi ý + tự chọn
const customLip = $('#ce-lipcustom'), undoB = $('[data-h="undo"]'), redoB = $('[data-h="redo"]');
const MAX_MB = 40;
let mkReady = false; // thẻ trang điểm đã dựng xong (markSecs dùng được)
let fileName = 'anh', hasFaces = false, loadId = 0, imgOn = false;

const ed = createEditor(canvas);
if (import.meta.env.DEV) window.__ed = ed; // chỉ khi chạy dev: để kiểm tra (ví dụ __ed.showMask(true) xem vùng da)
const toSrc = (p) => { const c = ed?.crop || [0, 0, 1, 1]; return [c[0] + p[0] * c[2], c[1] + p[1] * c[3]]; }; // điểm trên ảnh đang hiện (0..1) → ảnh gốc
// Thông báo trên ảnh: chữ Manrope, nổi bật; tự ẩn sau 7 giây. Câu dài ngắt dòng SAU dấu chấm / dấu phẩy (mỗi đoạn một dòng, không rớt chữ lẻ)
let sayT = 0;
const say = (t, bad = false) => {
  clearTimeout(sayT); msg.classList.remove('is-out');
  if (!t) { msg.textContent = ''; return; }
  const parts = [];
  for (const sen of t.split(/(?<=[.!?…])\s+/)) {
    if (sen.length <= 46) { parts.push(sen); continue; }
    let cur = ''; for (const seg of sen.split(/(?<=,)\s+/)) { if (cur && (cur + ' ' + seg).length > 46) { parts.push(cur); cur = seg; } else cur = cur ? cur + ' ' + seg : seg; } if (cur) parts.push(cur);
  }
  msg.innerHTML = parts.map((x) => `<span>${x.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span>`).join(' ');
  msg.classList.toggle('is-bad', bad);
  msg.classList.remove('is-in'); void msg.offsetWidth; msg.classList.add('is-in');
  if (/…$/.test(t.trim())) return; // đang làm (…): giữ đến khi có thông báo kết quả
  sayT = setTimeout(() => { msg.classList.add('is-out'); sayT = setTimeout(() => { msg.textContent = ''; msg.classList.remove('is-out'); }, 400); }, 7000);
};
if (!ed) say('Trình duyệt của bạn chưa hỗ trợ chỉnh ảnh. Hãy thử Chrome, Safari hoặc Edge bản mới.', true);

// ---------- thanh kéo: hiển thị số + tô màu phần đã kéo + sáng lung linh khi đã kéo khỏi mặc định ----------
const fmt = (k, v) => (k === 'exposure' ? (v > 0 ? '+' : '') + v.toFixed(2) : Math.round(v * 100));
const paint = (s) => { // tô từ 0 (hoặc từ trái nếu thanh không âm) tới vị trí núm
  const min = +s.min, max = +s.max, p = ((+s.value - min) / (max - min)) * 100, z = min < 0 ? (-min / (max - min)) * 100 : 0;
  const row = s.closest('.ce-row') || s;
  for (const el of [s, row]) { el.style.setProperty('--lo', Math.min(p, z) + '%'); el.style.setProperty('--hi', Math.max(p, z) + '%'); }
  row.classList.toggle('is-neg', p < z);
};
const keyOf = (s) => s.dataset.k || s.dataset.f;
const zeroOf = (s) => (s.dataset.k ? DEFAULTS[s.dataset.k] : 0);
const showVal = (s) => {
  const o = s.closest('.ce-row')?.querySelector('output'); if (o) o.textContent = fmt(keyOf(s), +s.value); // thanh ẩn của vòng màu không có ô số
  paint(s);
  s.closest('.ce-row')?.classList.toggle('is-lit', Math.abs(+s.value - zeroOf(s)) > 1e-6); // đã kéo khỏi mặc định → núm giữ ánh sáng lung linh
  if (/^[hsl]\d$/.test(s.dataset.k || '')) markMix(+s.dataset.k[1]);
  if (s.classList.contains('ce-wheel__x') || s.classList.contains('ce-wheel__y')) placePuck(s.closest('.ce-wheel'));
  if (s.closest('.ce-sec[data-sec]') && mkReady) markSecs();
};
sliders.forEach((s) => { s.value = zeroOf(s); showVal(s); });
panel.querySelectorAll('input[type="range"]').forEach(paint);

// ---------- Trộn màu: chọn 1 trong 8 dải màu → hiện 3 thanh Sắc độ / Bão hoà / Độ sáng của dải đó; chấm màu nào đã chỉnh thì có vòng sáng ----------
function markMix(i) {
  const set = document.querySelector(`.ce-mixset[data-set="${i}"]`), dot = document.querySelector(`.ce-mixdot[data-mix="${i}"]`);
  if (set && dot) dot.classList.toggle('is-edited', [...set.querySelectorAll('input')].some((x) => +x.value !== 0));
}
document.querySelectorAll('.ce-mixdot').forEach((d) => d.addEventListener('click', () => {
  const i = d.dataset.mix;
  document.querySelectorAll('.ce-mixdot').forEach((o) => { const on = o === d; o.classList.toggle('is-on', on); o.setAttribute('aria-checked', String(on)); });
  document.querySelectorAll('.ce-mixset').forEach((o) => o.classList.toggle('is-on', o.dataset.set === i));
  const nm = document.querySelector('.ce-mixname'); nm.querySelector('span').textContent = d.getAttribute('aria-label'); nm.querySelector('i').style.setProperty('--c', d.style.getPropertyValue('--c'));
}));

// ---------- Phối màu: 3 vòng màu. Núm kéo trên vòng ghi vào 2 thanh ẩn X, Y (nên Hoàn tác, chép/dán, đặt lại… dùng chung như mọi thanh) ----------
function placePuck(w) {
  const x = +w.querySelector('.ce-wheel__x').value, y = +w.querySelector('.ce-wheel__y').value, pk = w.querySelector('.ce-wheel__puck');
  pk.style.left = 50 + x * 50 + '%'; pk.style.top = 50 + y * 50 + '%';
  const on = Math.hypot(x, y) > 0.004; w.classList.toggle('is-lit', on);
  const hue = (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360, amt = Math.min(1, Math.hypot(x, y));
  const pc = on ? `hsl(${hue} 85% ${70 - amt * 18}%)` : '#f4ebdc';
  pk.style.setProperty('--pc', pc);
  const tab = document.querySelector(`.ce-wz__b[data-zone="${w.dataset.zone}"]`); // chấm màu trên nút vùng: thấy ngay vùng nào đã phủ màu gì
  if (tab) { tab.classList.toggle('is-lit', on); tab.style.setProperty('--pc', pc); }
  const info = w.querySelector('.ce-wheel__info span');
  if (info) info.textContent = on ? `Sắc ${Math.round(hue)}° · Độ đậm ${Math.round(amt * 100)}` : 'Chưa phủ màu';
}
document.querySelectorAll('.ce-wz__b').forEach((b) => b.addEventListener('click', () => { // chọn vùng → hiện đúng vòng màu của vùng đó
  document.querySelectorAll('.ce-wz__b').forEach((o) => { const on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-selected', String(on)); });
  document.querySelectorAll('.ce-wheel').forEach((w) => w.classList.toggle('is-on', w.dataset.zone === b.dataset.zone));
}));
document.querySelectorAll('.ce-wheel').forEach((w) => {
  const disc = w.querySelector('.ce-wheel__disc'), ix = w.querySelector('.ce-wheel__x'), iy = w.querySelector('.ce-wheel__y');
  const setXY = (x, y, done) => {
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    ix.value = x; iy.value = y;
    for (const el of [ix, iy]) el.dispatchEvent(new Event('input', { bubbles: true }));
    if (done) ix.dispatchEvent(new Event('change', { bubbles: true })); // ghi vào lịch sử Hoàn tác
  };
  const at = (e) => { const r = disc.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1]; };
  let drag = false;
  disc.addEventListener('pointerdown', (e) => { if (ix.disabled) return; drag = true; disc.setPointerCapture(e.pointerId); w.classList.add('is-drag'); setXY(...at(e)); });
  disc.addEventListener('pointermove', (e) => { if (drag) setXY(...at(e)); });
  const end = () => { if (!drag) return; drag = false; w.classList.remove('is-drag'); setXY(+ix.value, +iy.value, true); };
  disc.addEventListener('pointerup', end); disc.addEventListener('pointercancel', end);
  disc.addEventListener('dblclick', () => { if (!ix.disabled) setXY(0, 0, true); });
  w.querySelector('.ce-wheel__clr')?.addEventListener('click', () => { if (!ix.disabled) setXY(0, 0, true); });
  disc.addEventListener('keydown', (e) => { // phím mũi tên: nhích núm
    const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key]; if (!d || ix.disabled) return;
    e.preventDefault(); setXY(+ix.value + d[0], +iy.value + d[1], true);
  });
  placePuck(w);
});

// ---------- nhóm công cụ (kiểu Pixlr): cột biểu tượng, bấm một nút = mở đúng nhóm đó trong bảng; bấm lại nút đang mở hoặc "Xong" = thu bảng ----------
const groups = [...panel.querySelectorAll('.ce-group')];
const rails = [...document.querySelectorAll('.ce-rb')];
const ptitle = $('.ce-ptitle'), picon = $('.ce-picon');
const railInd = document.createElement('i'); railInd.className = 'ce-rail__ind'; $('.ce-rail').prepend(railInd);
const moveInd = () => {
  const b = rails.find((r) => r.getAttribute('aria-pressed') === 'true'); if (!b) return;
  railInd.style.transform = `translateY(${b.offsetTop + (b.offsetHeight - 30) / 2}px)`;
  // màu đường viền ánh kim tại độ cao của nút (cùng dải màu với mép cột) → 2 góc lượn nối liền không lệch màu
  const y = b.getBoundingClientRect().top + b.offsetHeight / 2, H = innerHeight;
  const S = [[56, [246, 200, 120, 0.9]], [H * 0.55, [236, 120, 155, 0.7]], [H, [150, 110, 240, 0.85]]];
  let k = 0; while (k < S.length - 2 && y > S[k + 1][0]) k++;
  const t = Math.min(1, Math.max(0, (y - S[k][0]) / (S[k + 1][0] - S[k][0]))), c = S[k][1].map((v, i) => v + (S[k + 1][1][i] - v) * t);
  b.style.setProperty('--lc', `rgba(${c[0].toFixed(0)},${c[1].toFixed(0)},${c[2].toFixed(0)},${c[3].toFixed(2)})`);
};
addEventListener('resize', moveInd);
let curG = groups[0];
const groupHooks = []; // (nhóm đang mở hoặc null khi thu bảng) → Cắt ảnh vào/ra chế độ sửa khung, Blend tạo ảnh xem trước, tắt cọ khi rời Trang điểm
const runHooks = () => groupHooks.forEach((f) => f(app.classList.contains('is-closed') ? null : curG));
const setOpen = (g, open) => {
  g.classList.toggle('is-open', open); g.classList.remove('is-settled'); clearTimeout(g._t);
  g.querySelector('.ce-ghead').setAttribute('aria-expanded', String(open));
  if (open) g._t = setTimeout(() => g.classList.add('is-settled'), 380); // mở xong mới cho hiệu ứng sao bay ra ngoài mép nhóm
};
const showGroup = (g) => {
  curG = g; groups.forEach((o) => setOpen(o, o === g));
  rails.forEach((r) => r.setAttribute('aria-pressed', String(r.dataset.go === g.dataset.g)));
  const i = groups.indexOf(g);
  ptitle.textContent = g.querySelector('.ce-ghead .label').textContent.toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/miracle/i, 'Miracle'); // tên nhóm (template viết hoa toàn bộ)
  picon.innerHTML = rails[i]?.querySelector('svg')?.outerHTML || ''; moveInd(); // biểu tượng nhóm cạnh tên
  panel.querySelector('.ce-pbody').scrollTop = 0;
  runHooks();
};
const setPanel = (on) => { app.classList.toggle('is-closed', !on); runHooks(); requestAnimationFrame(() => dispatchEvent(new Event('resize'))); };
rails.forEach((r) => r.addEventListener('click', () => {
  const g = groups.find((o) => o.dataset.g === r.dataset.go);
  if (g === curG && !app.classList.contains('is-closed')) { setPanel(false); return; } // bấm lại nhóm đang mở: thu bảng cho ảnh rộng hơn
  showGroup(g); setPanel(true);
}));
$('.ce-done').addEventListener('click', () => setPanel(false));
showGroup(groups[0]);

// ---------- bật/tắt công cụ theo trạng thái ảnh + khuôn mặt ----------
const filmBtns = [...document.querySelectorAll('[data-film]')];
const syncEnable = () => {
  panel.classList.toggle('is-off', !imgOn);
  sliders.forEach((s) => { s.disabled = !imgOn || (s.hasAttribute('data-face') && !hasFaces); });
  lipBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  customLip.disabled = !imgOn || !hasFaces;
  customLip.closest('.ce-custom').classList.toggle('is-disabled', customLip.disabled);
  blushBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  customBlush.disabled = !imgOn || !hasFaces; customBlush.closest('.ce-custom').classList.toggle('is-disabled', customBlush.disabled);
  browBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  customBrow.disabled = !imgOn || !hasFaces; customBrow.closest('.ce-custom').classList.toggle('is-disabled', customBrow.disabled);
  document.querySelectorAll('.ce-wheel__clr').forEach((b) => { b.disabled = !imgOn; });
  panel.querySelectorAll('.ce-ratio, [data-crop], .ce-cvch__b, [data-cv], .ce-bcat').forEach((b) => { b.disabled = !imgOn; });
  panel.querySelectorAll('.ce-mkb button, .ce-mkb input').forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  quickUI.forEach((b) => { b.disabled = !imgOn; });
  filmBtns.forEach((b) => { b.disabled = !imgOn || (b.dataset.film === 'paste' && !clip); });
  // các hàng nút dưới khung luôn hiện (để khách thấy trước có những gì), chưa có ảnh thì mờ và không bấm được; "Thêm ảnh" và "Toàn màn hình" luôn dùng được
  [...zoomRow.querySelectorAll('[data-z]'), $('.ce-cmpbtn'), ...document.querySelectorAll('.ce-reset'), $('.ce-greset'), $('.ce-save')].forEach((b) => { b.disabled = !imgOn; });
  if (!imgOn) { $('.ce-zval').textContent = '–'; undoB.disabled = redoB.disabled = true; }
};
const faceNote = (t) => panel.querySelectorAll('[data-need="face"]').forEach((p) => { p.textContent = t; p.hidden = false; });
// đẩy giá trị của mọi thanh vào bộ xử lý
const applyAll = () => {
  const k = {}, f = {};
  sliders.forEach((s) => { (s.dataset.f ? f : k)[keyOf(s)] = +s.value; });
  ed.set(k); if (ed.faceCount) ed.setAuto(f);
};
const zero = () => {
  sliders.forEach((s) => { s.value = zeroOf(s); showVal(s); });
  clearPreset(); applyAll();
};

// ---------- zoom: bấm đúp = phóng to/thu về · kéo = di chuyển · lăn chuột hoặc 2 ngón = phóng/thu · nút + − ----------
// Khung làm việc `.ce-view` chiếm cả cột bên trái (cao cố định), ảnh nằm giữa khung. Phóng to thì ảnh phủ kín toàn khung.
// Ảnh vẽ ở cỡ thật (tối đa 4096px) nên phóng to vẫn nét; chỉ CSS co giãn canvas (overflow ẩn).
const Z = (() => {
  let z = 1, x = 0, y = 0, dw = 1, dh = 1;
  const hooks = [];
  const val = $('.ce-zval');
  const W = () => view.clientWidth, H = () => view.clientHeight;
  const maxZ = () => Math.min(48, Math.max(8, (canvas.width / Math.max(1, dw)) * 8)); // phóng tới 800% điểm ảnh thật (soi từng sợi lông mi, sửa vùng thật chính xác)
  const size = () => { // cỡ ảnh khi "vừa khung"
    const s = Math.min(W() / canvas.width, H() / canvas.height);
    dw = canvas.width * s; dh = canvas.height * s;
    canvas.style.width = dw + 'px'; canvas.style.height = dh + 'px';
  };
  const apply = () => {
    z = Math.min(maxZ(), Math.max(1, z));
    const sw = dw * z, sh = dh * z;
    x = sw <= W() ? (W() - sw) / 2 : Math.min(0, Math.max(W() - sw, x)); // nhỏ hơn khung thì canh giữa, lớn hơn thì không để lộ mép
    y = sh <= H() ? (H() - sh) / 2 : Math.min(0, Math.max(H() - sh, y));
    canvas.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    view.classList.toggle('is-zoomed', z > 1.001);
    view.classList.toggle('is-deep', (dw * z) / Math.max(1, canvas.width) > 2.01); // trên 200%: hiện điểm ảnh sắc nét như Photoshop
    val.textContent = Math.round((dw * z) / Math.max(1, canvas.width) * 100) + '%'; // % so với cỡ ảnh thật
    hooks.forEach((f) => f());
  };
  const at = (px, py, nz) => { nz = Math.min(maxZ(), Math.max(1, nz)); x = px - (px - x) * (nz / z); y = py - (py - y) * (nz / z); z = nz; apply(); };
  const rel = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const api = { fit() { size(); z = 1; x = 0; y = 0; apply(); }, at, hook: (f) => hooks.push(f), get z() { return z; }, get x() { return x; }, get y() { return y; }, get dw() { return dw; }, get dh() { return dh; }, W, H };

  const ptrs = new Map(); let last = null, tapAt = 0, tapPos = null, moved = 0, t0 = 0, painting = false, space = false;
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !/^(BUTTON|INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !view.hidden) { space = true; if (Brush.on) e.preventDefault(); } });
  addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = () => { const [a, b] = [...ptrs.values()]; const r = view.getBoundingClientRect(); return [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top]; };
  const toolOn = () => Brush.on || Heal.on;
  const panning = (e) => !toolOn() || space || (e.buttons & 4) || e.button === 1; // đang bật cọ/xoá mụn thì kéo = vẽ, trừ khi giữ Space / chuột giữa
  let holdT = 0, peeking = false, tool = null;
  const stopPeek = () => { clearTimeout(holdT); if (peeking) { peeking = false; peek(false); } };
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId);
    if (Pick.on) { Pick.down(e); return; } // đang khoanh vùng khuôn mặt
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      moved = 0; t0 = Date.now(); last = { x: e.clientX, y: e.clientY };
      if (!panning(e) && e.button === 0) { painting = true; tool = Heal.on ? Heal : Brush; tool.down(e); }
      else if (!toolOn() && e.button === 0 && imgOn) holdT = setTimeout(() => { if (moved < 6 && ptrs.size === 1) { peeking = true; peek(true); } }, 280); // giữ yên ~0,3 giây = xem ảnh gốc
    }
    if (ptrs.size === 2) { stopPeek(); if (painting) { painting = false; tool.up(); } last = { d: dist() }; } // chạm thêm ngón thứ 2 → thôi vẽ, chuyển sang chụm/kéo ảnh
  });
  view.addEventListener('pointermove', (e) => {
    if (Pick.dragging) { Pick.move(e); return; }
    Brush.hover(e); Heal.hover(e);
    if (!ptrs.has(e.pointerId)) return;
    const p = ptrs.get(e.pointerId); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2 && last?.d) { // 2 ngón: chụm/giãn
      const d = dist(), [mx, my] = mid(); at(mx, my, z * (d / last.d)); last.d = d; moved = 99; return;
    }
    if (painting) { tool.move(e); return; }
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6 && !peeking) clearTimeout(holdT);
    if (z > 1.001 && ptrs.size === 1 && !peeking) { x += dx; y += dy; apply(); }
  });
  const up = (e) => {
    if (Pick.dragging) { Pick.up(e); return; }
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (peeking) { stopPeek(); return; } // thả tay sau khi xem ảnh gốc
    clearTimeout(holdT);
    if (painting) { painting = false; tool.up(); return; } // vừa vẽ xong: không tính là chạm đúp
    if (e.type !== 'pointerup' || ptrs.size || moved > 8 || Date.now() - t0 > 350) return; // chỉ tính là "chạm" khi không kéo
    if (toolOn()) return; // đang bật cọ/xoá mụn: chạm đúp không zoom (tránh zoom nhầm giữa lúc vẽ)
    const now = Date.now(), [px, py] = rel(e);
    if (now - tapAt < 340 && tapPos && Math.hypot(px - tapPos[0], py - tapPos[1]) < 30) { // chạm đúp
      tapAt = 0;
      z > 1.05 ? api.fit() : at(px, py, Math.min(2.5, maxZ()));
    } else { tapAt = now; tapPos = [px, py]; }
  };
  ['pointerup', 'pointercancel'].forEach((ev) => view.addEventListener(ev, up));
  view.addEventListener('wheel', (e) => {
    e.preventDefault(); // khung chỉnh phủ kín màn hình, không còn trang để cuộn → lăn chuột = phóng/thu tại điểm con trỏ
    const pinch = e.ctrlKey || e.metaKey; // chụm 2 ngón trên touchpad (trình duyệt báo như Ctrl + lăn): số nhỏ, mịn
    const d = Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
    const [px, py] = rel(e); at(px, py, z * Math.exp(-d * (pinch ? 0.01 : 0.0035)));
  }, { passive: false });
  zoomRow.addEventListener('click', (e) => {
    const b = e.target.closest('[data-z]'); if (!b) return;
    const k = b.dataset.z, cx = W() / 2, cy = H() / 2;
    k === 'fit' ? api.fit() : at(cx, cy, z * (k === 'in' ? 1.5 : 1 / 1.5));
  });
  addEventListener('resize', () => { if (!view.hidden && canvas.width > 1) { size(); apply(); } });
  // khung làm việc đổi cỡ (kéo tay nắm bảng công cụ trên điện thoại, mở/đóng bảng…) → ảnh co giãn theo ngay, giữ đúng tâm
  if (window.ResizeObserver) new ResizeObserver(() => { if (!view.hidden && canvas.width > 1) { size(); apply(); } }).observe(view);
  return api;
})();

// ---------- Chế độ chỉnh (kiểu Pixlr): có ảnh là khung .ce-ed phủ kín màn hình, che phần còn lại của web; "Thoát" về màn đầu, ảnh vẫn giữ ----------
const resumeB = $('.ce-resume');
function setEdit(on) {
  if (on) requestAnimationFrame(moveInd);
  // trong khung chỉnh: tắt con trỏ khung ngắm của web, dùng con trỏ thường của máy cho mượt — CSS: html.ce-locked
  app.classList.toggle('is-edit', on);
  document.documentElement.classList.toggle('ce-locked', on); // khoá cuộn trang phía dưới
  window.__lenis?.[on ? 'stop' : 'start']?.();
  if (!on && document.fullscreenElement) document.exitFullscreen?.();
  resumeB.hidden = on || !items.length;
  if (!on && items.length) resumeB.textContent = `Tiếp tục chỉnh ${items.length > 1 ? items.length + ' ảnh' : 'ảnh'}`;
  requestAnimationFrame(() => requestAnimationFrame(() => dispatchEvent(new Event('resize')))); // đo lại khung ảnh sau khi bố cục đổi
}
$('.ce-exit').addEventListener('click', () => setEdit(false));
resumeB.addEventListener('click', () => setEdit(true));
const fsBtn = $('.ce-fsbtn');
fsBtn.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else app.requestFullscreen?.().catch(() => {}); });
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; fsBtn.setAttribute('aria-pressed', String(on)); fsBtn.textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình'; });
if (!document.fullscreenEnabled) fsBtn.hidden = true; // iPhone: không có toàn màn hình thật

// ---------- So sánh trước/sau: thanh chia kéo ngang hoặc dọc. Ảnh gốc nằm trong canvas 2D `.ce-orig` chồng lên, cắt bằng clip-path ----------
const Cmp = (() => {
  const orig = $('.ce-orig'), box = $('.ce-cmp'), line = $('.ce-cmp__line'), knob = $('.ce-cmp__knob'), tA = $('.ce-cmp__tag--a'), tB = $('.ce-cmp__tag--b');
  const btn = $('.ce-cmpbtn'), dirB = $('.ce-cmpdir');
  let on = false, vert = false, f = 0.5, drag = false;
  const layout = () => {
    if (!on) return;
    orig.style.width = canvas.style.width; orig.style.height = canvas.style.height; orig.style.transform = canvas.style.transform;
    const W = Z.W(), H = Z.H(), x = Z.x, y = Z.y, w = Z.dw * Z.z, h = Z.dh * Z.z;
    const x0 = Math.max(0, x), x1 = Math.min(W, x + w), y0 = Math.max(0, y), y1 = Math.min(H, y + h); // phần ảnh đang nhìn thấy trong khung
    if (!vert) { // thanh chia dọc, kéo ngang: TRƯỚC bên trái, SAU bên phải
      const px = Math.min(x1, Math.max(x0, x + f * w));
      orig.style.clipPath = `inset(0 ${(1 - f) * 100}% 0 0)`;
      line.style.cssText = `left:${px}px;top:${y0}px;height:${y1 - y0}px;width:2px`;
      knob.style.cssText = `left:${px}px;top:${(y0 + y1) / 2}px`;
      tA.style.cssText = `left:${x0 + 10}px;top:${y0 + 10}px`; tB.style.cssText = `left:${x1 - 10}px;top:${y0 + 10}px;transform:translateX(-100%)`;
    } else { // thanh chia ngang, kéo dọc: TRƯỚC phía trên, SAU phía dưới
      const py = Math.min(y1, Math.max(y0, y + f * h));
      orig.style.clipPath = `inset(0 0 ${(1 - f) * 100}% 0)`;
      line.style.cssText = `top:${py}px;left:${x0}px;width:${x1 - x0}px;height:2px`;
      knob.style.cssText = `top:${py}px;left:${(x0 + x1) / 2}px`;
      tA.style.cssText = `left:${x0 + 10}px;top:${y0 + 10}px`; tB.style.cssText = `left:${x0 + 10}px;top:${y1 - 10}px;transform:translateY(-100%)`;
    }
    box.classList.toggle('is-vert', vert);
  };
  const setOn = (v) => {
    on = v; btn.setAttribute('aria-pressed', String(v)); view.classList.toggle('is-cmp', v);
    orig.hidden = box.hidden = !v; dirB.hidden = !v; f = 0.5; layout();
  };
  const move = (e) => {
    const r = view.getBoundingClientRect();
    f = Math.min(1, Math.max(0, vert ? (e.clientY - r.top - Z.y) / (Z.dh * Z.z) : (e.clientX - r.left - Z.x) / (Z.dw * Z.z)));
    layout();
  };
  [knob, line].forEach((el) => {
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); el.setPointerCapture(e.pointerId); drag = true; box.classList.add('is-drag'); });
    el.addEventListener('pointermove', (e) => { if (drag) { e.stopPropagation(); move(e); } });
    ['pointerup', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { drag = false; box.classList.remove('is-drag'); }));
  });
  btn.addEventListener('click', () => setOn(!on));
  dirB.addEventListener('click', () => { vert = !vert; dirB.textContent = vert ? 'Kéo dọc' : 'Kéo ngang'; layout(); });
  Z.hook(layout);
  return { setOn, layout, load(src, c = null) { c = c || [0, 0, 1, 1]; orig.width = Math.max(1, Math.round(src.width * c[2])); orig.height = Math.max(1, Math.round(src.height * c[3])); orig.getContext('2d').drawImage(src, c[0] * src.width, c[1] * src.height, c[2] * src.width, c[3] * src.height, 0, 0, orig.width, orig.height); }, get on() { return on; } };
})();

// ---------- Khoanh vùng khuôn mặt (khi máy tự tìm không ra: mặt nghiêng nhiều, mặt quá nhỏ, ánh sáng khó) ----------
const pickBtns = [...panel.querySelectorAll('.ce-facepick')];
const Pick = (() => {
  const box = $('.ce-pickbox');
  let on = false, drag = null;
  const set = (v) => { on = v; view.classList.toggle('is-pick', v); pickBtns.forEach((b) => { b.textContent = v ? 'Huỷ khoanh vùng' : 'Khoanh vùng khuôn mặt'; }); };
  const pos = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const draw = (a, b) => { const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]); box.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.abs(b[0] - a[0])}px;height:${Math.abs(b[1] - a[1])}px`; };
  const toImg = (p) => toSrc([(p[0] - Z.x) / (Z.dw * Z.z), (p[1] - Z.y) / (Z.dh * Z.z)]); // điểm trong khung → 0..1 của ảnh gốc (gốc trên trái)
  pickBtns.forEach((b) => b.addEventListener('click', () => {
    if (on) { set(false); say(''); return; }
    Brush.set(false); Heal.set(false); set(true);
    view.scrollIntoView({ block: 'center', behavior: 'smooth' });
    say('Kéo chuột (hoặc ngón tay) khoanh một vòng quanh khuôn mặt trên ảnh. Bấm một chấm vào giữa mặt cũng được.');
  }));
  const run = async (fn) => {
    const it = items[cur], my = loadId;
    say('Đang tìm khuôn mặt trong vùng bạn khoanh…');
    try {
      const [fd, fx] = await Promise.all([import('./core/facedetect.js'), import('./core/facefx.js')]);
      const faces = await fn(fd);
      if (my !== loadId) return;
      if (!faces.length) { say('Vẫn chưa nhận ra khuôn mặt (góc mặt quá khó, thường là mặt nhìn ngang hẳn). Bạn vẫn dùng được Làn da, Ánh sáng và Màu sắc.', true); return; }
      it.faces = faces; ed.setFaces(faces, fx); hasFaces = true; applyAll(); syncEnable();
      faceNote(`Đã nhận ${faces.length} khuôn mặt. Kéo thanh để chỉnh.`); pickBtns.forEach((b) => { b.hidden = true; });
      say('Đã nhận ra khuôn mặt. Giờ dùng được các nhóm Khuôn mặt và Trang điểm.');
    } catch (err) { console.warn(err); say('Chưa dò được khuôn mặt trên máy này.', true); }
  };
  return {
    get on() { return on; },
    get dragging() { return !!drag; },
    off() { set(false); drag = null; box.hidden = true; },
    down(e) { drag = { a: pos(e) }; draw(drag.a, drag.a); box.hidden = false; },
    move(e) { if (drag) draw(drag.a, pos(e)); },
    up(e) {
      const a = drag.a, b = pos(e); drag = null; box.hidden = true; set(false);
      const p0 = toImg([Math.min(a[0], b[0]), Math.min(a[1], b[1])]), p1 = toImg([Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
      const cx = (p0[0] + p1[0]) / 2, cy = (p0[1] + p1[1]) / 2;
      if (cx < 0 || cy < 0 || cx > 1 || cy > 1) { say('Vùng khoanh nằm ngoài ảnh, bạn thử lại nhé.', true); return; }
      if (Math.abs(b[0] - a[0]) < 16 && Math.abs(b[1] - a[1]) < 16) run((fd) => fd.detectAround(ed.source, cx, cy)); // chỉ bấm một chấm
      else run((fd) => fd.detectInBox(ed.source, Math.max(0, p0[0]), Math.max(0, p0[1]), Math.min(1, p1[0]), Math.min(1, p1[1])));
    },
  };
})();

// ---------- Xoá mụn: bấm (hoặc tô) lên nốt mụn, vết thâm → đắp da sạch gần đó, khớp màu viền (core/heal.js) ----------
const Heal = (() => {
  const ring = $('.ce-brushring'), btn = $('.ce-healbtn'), hs = $('#ce-hsize');
  if (!btn) return { on: false, set() {}, hover() {}, down() {}, move() {}, up() {} }; // đang tạm ẩn (chưa đủ chính xác) — bật lại: thêm khối .ce-heal vào nhóm Làn da trong template
  let on = false, size = +hs.value, last = null;
  const imgPt = (e) => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]; };
  const nr = () => size / 2 / (Z.dw * Z.z); // bán kính theo bề rộng ảnh (vòng trên màn hình giữ nguyên cỡ dù đang zoom)
  const place = (e) => { const r = view.getBoundingClientRect(); ring.style.width = ring.style.height = size + 'px'; ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`; };
  const dab = (p) => { if (p[0] >= 0 && p[1] >= 0 && p[0] <= 1 && p[1] <= 1) ed.heal(p[0], p[1], nr()); };
  const api = {
    get on() { return on; },
    set(v) {
      on = v; btn.setAttribute('aria-pressed', String(v)); btn.textContent = v ? 'Tắt xoá mụn' : 'Xoá mụn: bấm vào từng nốt';
      view.classList.toggle('is-brush', v || Brush.on); if (!v && !Brush.on) ring.hidden = true;
    },
    hover(e) { if (on && e.pointerType !== 'touch') { ring.hidden = false; place(e); } },
    down(e) { last = imgPt(e); place(e); dab(last); },
    move(e) { // tô dọc theo vết dài (vết thâm): cứ cách ~0,9 bán kính lại xoá thêm một chấm
      const p = imgPt(e); place(e);
      if (Math.hypot((p[0] - last[0]) * canvas.width, (p[1] - last[1]) * canvas.height) > nr() * canvas.width * 0.9) { dab(p); last = p; }
    },
    up() { Hist.commit(); },
  };
  btn.addEventListener('click', () => {
    if (!on) { Brush.set(false); Pick.off(); }
    api.set(!on);
    if (on) say('Bấm vào từng nốt mụn trên ảnh. Phóng to ảnh để xoá chính xác hơn; vòng tròn nên to hơn nốt một chút.');
  });
  hs.addEventListener('input', () => { size = +hs.value; hs.parentElement.querySelector('output').textContent = size; paint(hs); });
  return api;
})();

// Cọ chỉnh dáng đã gỡ (29.11, anh Hào bảo xoá). Giữ vỏ rỗng để code chung (zoom, xoá mụn) không phải sửa.
function syncLiq() {}
// ---------- Tay nắm kéo bảng công cụ (điện thoại): kéo lên/xuống đổi chiều cao, chạm = mở rộng / thu về ----------
(() => {
  const g = document.createElement('div'); g.className = 'ce-grip'; g.setAttribute('role', 'separator'); g.setAttribute('aria-label', 'Kéo để đổi chiều cao bảng công cụ'); panel.prepend(g);
  let y0 = 0, h0 = 0, moved = false, id = null;
  const lim = (h) => Math.max(110, Math.min(innerHeight * 0.72, h)); // luôn chừa chỗ cho ảnh phía trên
  const setH = (h) => { panel.classList.add('is-sized'); panel.style.setProperty('--ph', Math.round(lim(h)) + 'px'); };
  g.addEventListener('pointerdown', (e) => { id = e.pointerId; g.setPointerCapture(id); y0 = e.clientY; h0 = panel.getBoundingClientRect().height; moved = false; g.classList.add('is-drag'); panel.classList.add('is-dragging'); e.preventDefault(); });
  g.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const d = y0 - e.clientY; if (Math.abs(d) > 4) moved = true; if (moved) setH(h0 + d); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; g.classList.remove('is-drag'); panel.classList.remove('is-dragging');
    if (!moved) setH(h0 < innerHeight * 0.45 ? innerHeight * 0.6 : innerHeight * 0.36); }; // chạm: thấp → cao, cao → thấp
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
})();
// ---------- Cọ sửa vùng trang điểm: tô thêm / xoá bớt vùng máy nhận sai (môi, răng, mắt, chân mày, má) ----------
// Bật cọ: vùng đang áp hiện màu hồng trên ảnh để thấy rõ chỗ cần sửa. Nét cọ lưu theo ảnh, Hoàn tác được.
const Brush = (() => {
  const ring = $('.ce-brushring');
  let on = false, ch = null, mode = 'add', size = 44, soft = 0.5, sec = null; // soft: Độ mềm cọ 0 (mép sắc) → 1 (mép rất mềm)
  const nr = () => size / 2 / (Z.dw * Z.z) * (ed.crop ? ed.crop[2] : 1); // bán kính theo bề rộng ảnh gốc (vòng trên màn hình giữ nguyên cỡ dù zoom)
  const pt = (e) => { const r = view.getBoundingClientRect(); return toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]); };
  const place = (e) => { const r = view.getBoundingClientRect(); ring.style.width = ring.style.height = size + 'px'; ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`; ring.classList.toggle('is-erase', mode === 'erase'); };
  const ui = () => panel.querySelectorAll('.ce-mkb').forEach((b) => {
    const mine = on && b.closest('.ce-sec') === sec;
    b.classList.toggle('is-on', mine);
    b.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(mine && x.dataset.m === mode)));
    b.querySelectorAll('.ce-mkb__size').forEach((r) => { r.hidden = !mine; });
  });
  const api = {
    get on() { return on; },
    set(v, o = {}) {
      on = !!v && !!o.ch; if (on) { ch = o.ch; mode = o.mode || mode; sec = o.sec || sec; } else sec = on ? sec : null;
      ed?.setMkView(on ? ch : null);
      view.classList.toggle('is-brush', on || Heal.on); if (!on && !Heal.on) ring.hidden = true;
      ui();
    },
    setSize(v) { size = v; },
    setSoft(v) { soft = v; },
    hover(e) { if (on && e.pointerType !== 'touch') { ring.hidden = false; place(e); } },
    down(e) { place(e); ed.mkBegin(ch, mode + '|' + soft, nr()); ed.mkPoint(...pt(e)); }, // độ mềm lưu kèm nét cọ (Hoàn tác dựng lại đúng)
    move(e) { place(e); ed.mkPoint(...pt(e)); },
    up() { ed.mkEnd(); Hist.commit(); markSecs(); },
    get ch() { return ch; },
  };
  return api;
})();
// Trang điểm: mỗi phần (Môi, Răng, Mắt, Chân mày, Má hồng) là một thẻ đóng/mở — chỉ mở một thẻ một lúc, vào lần đầu mở sẵn Môi
const MKSEC = { lip: ['lip'], teeth: ['teeth'], eye: ['lid', 'sclera'], brow: ['brow'], blush: ['blush'] }; // phần → vùng cọ
const mkSecs = [...panel.querySelectorAll('.ce-group[data-g="makeup"] .ce-sec[data-sec]')];
mkSecs.forEach((sec, k) => {
  const t = sec.querySelector('.ce-sec__t'), body = document.createElement('div'); body.className = 'ce-sec__body';
  while (t.nextSibling) body.append(t.nextSibling);
  const h = document.createElement('button'); h.type = 'button'; h.className = 'ce-sec__h'; h.setAttribute('aria-expanded', String(k === 0));
  h.append(t); h.insertAdjacentHTML('beforeend', '<i class="ce-sec__dot" title="Phần này đã chỉnh"></i><i class="ce-chev" aria-hidden="true"></i>');
  sec.append(h, body); sec.classList.toggle('is-open', k === 0);
  const tg = MKSEC[sec.dataset.sec];
  body.insertAdjacentHTML('beforeend', `<div class="ce-mkb">
    <p class="ce-mkb__t">Sửa vùng bị nhận sai</p>
    ${tg.length > 1 ? `<div class="ce-mkb__tg" role="radiogroup" aria-label="Vùng cần sửa"><button type="button" class="is-on" data-t="lid" disabled>Phấn mắt</button><button type="button" data-t="sclera" disabled>Lòng trắng</button></div>` : ''}
    <div class="ce-mkb__btns"><button type="button" class="ce-mkb__b" data-m="add" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c1.5 0 3-1 3-3a2 2 0 0 1 4 0c0 2-2 4-7 3z"/><path d="m10 15 9-9a1.6 1.6 0 0 0-2.3-2.3l-9 9"/></svg>Tô thêm</button>
    <button type="button" class="ce-mkb__b" data-m="erase" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 21-4-4 10-10 6 6-8 8z"/><path d="M11 21h9"/><path d="m9 11 6 6"/></svg>Xoá bớt</button></div>
    <div class="ce-row ce-mkb__size" hidden><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="160" step="1" value="44" disabled /></div>
    <div class="ce-row ce-mkb__size" hidden><label>Độ mềm cọ</label><output>50</output><input class="ce-mkb__soft" type="range" min="0" max="100" step="1" value="50" disabled /></div>
  </div>`);
  const box = body.querySelector('.ce-mkb'), tgt = () => box.querySelector('.ce-mkb__tg .is-on')?.dataset.t || tg[0];
  box.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    const again = Brush.on && Brush.ch === tgt() && b.getAttribute('aria-pressed') === 'true';
    if (again) { Brush.set(false); say(''); return; }
    Heal.set(false); Pick.off(); Brush.set(true, { ch: tgt(), mode: b.dataset.m, sec });
    say(b.dataset.m === 'add' ? 'Tô lên chỗ còn thiếu (vùng hồng là vùng đang được áp). Phóng to ảnh để tô chính xác hơn; giữ Space để kéo ảnh.' : 'Tô lên chỗ bị lem ra ngoài để xoá bớt. Phóng to ảnh để xoá chính xác hơn.');
  }));
  box.querySelectorAll('.ce-mkb__tg button').forEach((b) => b.addEventListener('click', () => {
    box.querySelectorAll('.ce-mkb__tg button').forEach((o) => o.classList.toggle('is-on', o === b));
    if (Brush.on && sec.contains(box) && box.classList.contains('is-on')) Brush.set(true, { ch: b.dataset.t, sec });
  }));
  const sz = box.querySelector('input'), sf = box.querySelector('.ce-mkb__soft'); paint(sz); paint(sf);
  sz.addEventListener('input', () => { Brush.setSize(+sz.value); sz.parentElement.querySelector('output').textContent = sz.value; paint(sz); });
  sf.addEventListener('input', () => { Brush.setSoft(+sf.value / 100); sf.parentElement.querySelector('output').textContent = sf.value; paint(sf); });
  h.addEventListener('click', () => { // solo: mở thẻ này, đóng các thẻ khác
    const open = !sec.classList.contains('is-open');
    mkSecs.forEach((o) => { const v = o === sec && open; o.classList.toggle('is-open', v); o.querySelector('.ce-sec__h').setAttribute('aria-expanded', String(v)); });
    if (Brush.on) Brush.set(false);
  });
});
mkReady = true;
// chấm sáng cạnh tên phần đã chỉnh (thanh lệch mặc định hoặc đã sửa vùng bằng cọ)
function markSecs() {
  const strokes = ed?.mkStrokes || [];
  mkSecs.forEach((sec) => {
    const ed1 = [...sec.querySelectorAll('input[data-k]')].some((x) => Math.abs(+x.value - zeroOf(x)) > 1e-6) || strokes.some((st) => MKSEC[sec.dataset.sec].includes(st[0]));
    sec.classList.toggle('is-edited', ed1);
  });
}
groupHooks.push((g) => { if (Brush.on && g?.dataset.g !== 'makeup') { Brush.set(false); say(''); } });
view.addEventListener('pointerleave', () => { $('.ce-brushring').hidden = true; });

// ---------- Màu son: 3 màu gợi ý (đỏ, cam, đỏ gạch lì) + ô chọn màu tự do ----------
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lipState = { hex: lipBtns[0].dataset.lip, custom: false };
const applyLip = (st) => { // st = { hex, custom }: cập nhật bộ xử lý + giao diện
  Object.assign(lipState, st);
  ed.setLipColor(hexRgb(lipState.hex));
  lipBtns.forEach((b) => b.classList.toggle('is-on', !lipState.custom && b.dataset.lip === lipState.hex));
  const cu = customLip.closest('.ce-custom'); cu.classList.toggle('is-on', lipState.custom);
  if (lipState.custom) { customLip.value = lipState.hex; cu.querySelector('.ce-custom__hex').textContent = lipState.hex.toUpperCase(); customLip.parentElement.style.setProperty('--cc', lipState.hex); }
};
const lipOn = () => { const lips = $('#ce-lips'); if (!+lips.value) { lips.value = 0.6; showVal(lips); ed.set({ lips: 0.6 }); } }; // chọn màu mà thanh còn 0 → bật vừa phải để thấy ngay
if (ed) ed.setLipColor(hexRgb(lipState.hex));
lipBtns.forEach((b) => b.addEventListener('click', () => { applyLip({ hex: b.dataset.lip, custom: false }); lipOn(); Hist.commit(); }));
customLip.addEventListener('input', () => { applyLip({ hex: customLip.value, custom: true }); lipOn(); });
customLip.addEventListener('change', () => Hist.commit());

// ---------- Màu má hồng: 3 màu gợi ý (đào, hồng, san hô) + ô chọn màu tự do — cách làm giống màu son ----------
const blushState = { hex: blushBtns[0].dataset.blush, custom: false };
const applyBlush = (st) => {
  Object.assign(blushState, st);
  ed.setBlushColor(hexRgb(blushState.hex));
  blushBtns.forEach((b) => b.classList.toggle('is-on', !blushState.custom && b.dataset.blush === blushState.hex));
  const cu = customBlush.closest('.ce-custom'); cu.classList.toggle('is-on', blushState.custom);
  if (blushState.custom) { customBlush.value = blushState.hex; cu.querySelector('.ce-custom__hex').textContent = blushState.hex.toUpperCase(); customBlush.parentElement.style.setProperty('--cc', blushState.hex); }
};
const blushOn = () => { const b = $('#ce-blush'); if (!+b.value) { b.value = 0.5; showVal(b); ed.set({ blush: 0.5 }); } };
if (ed) ed.setBlushColor(hexRgb(blushState.hex));
blushBtns.forEach((b) => b.addEventListener('click', () => { applyBlush({ hex: b.dataset.blush, custom: false }); blushOn(); Hist.commit(); }));
customBlush.addEventListener('input', () => { applyBlush({ hex: customBlush.value, custom: true }); blushOn(); });
customBlush.addEventListener('change', () => Hist.commit());

// ---------- Màu chân mày: 3 màu gợi ý (nâu, nâu đen, nâu tây) + tự chọn — cách làm giống màu son / má ----------
const browState = { hex: browBtns[0].dataset.brow, custom: false };
const applyBrow = (st) => {
  Object.assign(browState, st);
  ed.setBrowColor(hexRgb(browState.hex));
  browBtns.forEach((b) => b.classList.toggle('is-on', !browState.custom && b.dataset.brow === browState.hex));
  const cu = customBrow.closest('.ce-custom'); cu.classList.toggle('is-on', browState.custom);
  if (browState.custom) { customBrow.value = browState.hex; cu.querySelector('.ce-custom__hex').textContent = browState.hex.toUpperCase(); customBrow.parentElement.style.setProperty('--cc', browState.hex); }
};
const browOn = () => { const b = $('#ce-brow'); if (!+b.value) { b.value = 0.5; showVal(b); ed.set({ brow: 0.5 }); } };
if (ed) ed.setBrowColor(hexRgb(browState.hex));
browBtns.forEach((b) => b.addEventListener('click', () => { applyBrow({ hex: b.dataset.brow, custom: false }); browOn(); Hist.commit(); }));
customBrow.addEventListener('input', () => { applyBrow({ hex: customBrow.value, custom: true }); browOn(); });
customBrow.addEventListener('change', () => Hist.commit());

// ---------- Kiểu làm đẹp nhanh + Tự động chỉnh sáng ----------
// Mỗi kiểu = da + trang điểm nhẹ + ánh sáng hợp kiểu; *Soft = độ toả mép (không nhân theo Cường độ); lipHex / blushHex = màu son / má đi kèm.
// Tự nhiên: như da thật đẹp, gần như không thấy trang điểm. Mềm mại: da mịn mờ, tông ấm hồng, sáng dịu (kiểu Hàn). Rạng rỡ: da căng bóng sáng, má + môi tươi, mắt sáng.
const PRESETS = {
  natural: { skin: 0.36, keep: 0.55, even: 0.3, redu: 0.25, glow: 0.12, eyes: 0.18, teeth: 0.2, lips: 0.14, blush: 0.1,
    lipSoft: 0.6, blushSoft: 0.75, eyeSoft: 0.5, browSoft: 0.5, lipHex: '#c0505e', blushHex: '#f29a9a' },
  soft: { skin: 0.58, keep: 0.38, even: 0.45, redu: 0.3, glow: 0.2, warm: 0.12, eyes: 0.22, teeth: 0.25, lips: 0.24, blush: 0.26, brow: 0.08,
    lipSoft: 0.72, blushSoft: 0.85, eyeSoft: 0.6, browSoft: 0.6, lipHex: '#d46a7c', blushHex: '#f2a0c0' },
  glow: { skin: 0.46, keep: 0.45, even: 0.38, redu: 0.25, glow: 0.38, eyes: 0.35, teeth: 0.3, teethB: 0.22, lips: 0.38, blush: 0.32, brow: 0.15, lid: 0.12,
    lipSoft: 0.45, blushSoft: 0.65, eyeSoft: 0.45, browSoft: 0.45, lipHex: '#cc3550', blushHex: '#f5a07a' },
};
const presetBtns = [...panel.querySelectorAll('.ce-preset')], intS = $('#ce-int');
let preset = null; // { name, int } đang áp dụng
function showPreset() {
  presetBtns.forEach((b) => { const on = preset?.name === b.dataset.preset; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  intS.value = preset ? preset.int : 1; intS.parentElement.querySelector('output').textContent = Math.round(+intS.value * 100); paint(intS);
  intS.closest('.ce-row').classList.toggle('is-lit', !!preset); // đang áp một kiểu → núm Cường độ sáng và toả sao như các thanh khác
  intS.closest('.ce-row').hidden = preset?.name !== 'miracle'; // thanh Mức phép thuật chỉ hiện sau khi bấm Làm đẹp Miracle
  const md = $('.ce-mdid'); if (md && preset?.name !== 'miracle') md.hidden = true;
}
function clearPreset() { preset = null; showPreset(); }
// Độ mềm viền (Làm đẹp nhanh): một thanh điều khiển cùng lúc Độ toả son, má, mắt, chân mày
const qSoft = $('#ce-qsoft'), SOFT_KEYS = ['lipSoft', 'blushSoft', 'eyeSoft', 'browSoft'];
function syncSoft() { if (!qSoft) return; const v = +$('#ce-lipSoft').value; qSoft.value = v; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft); }
qSoft?.addEventListener('input', () => {
  const v = +qSoft.value; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft);
  SOFT_KEYS.forEach((k) => { const el = $('#ce-' + k); el.value = k === 'blushSoft' ? Math.min(1, v + 0.15) : v; showVal(el); }); // má luôn loang hơn môi một chút
  applyAll();
});
qSoft?.addEventListener('change', () => Hist.commit());
const MCAP = { sculpt: 0.55, skin: 0.7, even: 0.35, glow: 0.1, denoise: 0.2, vib: 0.3, redu: 0.5, sharp: 0.38, skinDet: 0.12 };
function applyPreset(name, int) {
  const all = name === 'miracle', def = all ? preset.vals : PRESETS[name]; // Miracle: giá trị máy tính riêng cho ảnh này, đặt lại MỌI thanh
  sliders.forEach((s) => {
    const k = keyOf(s), g = s.closest('.ce-group').dataset.g;
    if (!all && !(k in def) && !['skin', 'face', 'makeup'].includes(g)) return; // chỉ đụng tới nhóm da/mặt/trang điểm và các thanh kiểu này nhắc tới; sáng/màu của anh giữ nguyên
    const z0 = zeroOf(s); let v = z0;
    if (k in def && !(s.hasAttribute('data-face') && !hasFaces)) v = /Soft$/.test(k) || (all && k === 'keep') ? def[k] : z0 + (def[k] - z0) * int; // độ toả (và Giữ kết cấu của Miracle) giữ nguyên, không nhân Cường độ
    if (all && k in MCAP) v = Math.min(MCAP[k], v); // Miracle mạnh tới đâu da cũng không bệch, không nhựa
    s.value = Math.min(+s.max, Math.max(+s.min, v)); showVal(s);
  });
  if (hasFaces) { // màu son / má đi kèm kiểu
    if (def.lipHex) applyLip({ hex: def.lipHex, custom: !lipBtns.some((b) => b.dataset.lip === def.lipHex) });
    if (def.blushHex) applyBlush({ hex: def.blushHex, custom: !blushBtns.some((b) => b.dataset.blush === def.blushHex) });
  }
  syncSoft(); applyAll();
}
presetBtns.forEach((b) => b.addEventListener('click', () => {
  preset = { name: b.dataset.preset, int: +intS.value || 1 }; showPreset();
  applyPreset(preset.name, preset.int);
  Hist.commit();
}));
intS.addEventListener('input', () => {
  const v = +intS.value; intS.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(intS);
  if (preset) { preset.int = v; applyPreset(preset.name, v); }
});
intS.addEventListener('change', () => { if (preset) Hist.commit(); });

// ---------- Tự động chỉnh sáng (viết lại 2.12): ưu tiên khuôn mặt, tôn trọng ảnh chủ ý tối/sáng, cứu vùng cháy, cân màu nhẹ ----------
// Đo trên ảnh thu nhỏ 256px: phân vị độ sáng, vùng mặt (nếu đã nhận khuôn mặt), màu của các điểm gần xám để cân trắng.
function autoLight() {
  const src = ed.source, cr = ed.crop || [0, 0, 1, 1], W = 256, H = Math.max(1, Math.round(256 * (src.height * cr[3]) / (src.width * cr[2])));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, cr[0] * src.width, cr[1] * src.height, cr[2] * src.width, cr[3] * src.height, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  let nr = 0, ng = 0, nb = 0, nn = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b; L[p] = l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (l > 0.25 && l < 0.92 && mx - mn < 0.12) { nr += r; ng += g; nb += b; nn++; } // điểm gần xám (tường, áo trắng, mây…) để đo ám màu
  }
  const S = Float32Array.from(L).sort(), q = (t) => S[Math.min(S.length - 1, Math.floor(S.length * t))];
  const p02 = q(0.02), p05 = q(0.05), p50 = q(0.5), p95 = q(0.95), p99 = q(0.99);
  // độ sáng vùng mặt (trung vị các điểm trong khung mặt, bỏ tóc/nền tối) — ảnh chân dung lấy mặt làm chuẩn
  let face = null; const fl = items[cur]?.faces || [];
  if (fl.length) {
    const vals = [];
    for (const f of fl) {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const [fx, fy] of [f[234], f[454], f[10], f[152]]) { x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, fy); y1 = Math.max(y1, fy); }
      const tx = (v) => Math.round(((v - cr[0]) / cr[2]) * W), ty = (v) => Math.round(((v - cr[1]) / cr[3]) * H);
      const ax = tx(x0 + (x1 - x0) * 0.2), bx = tx(x1 - (x1 - x0) * 0.2), ay = ty(y0 + (y1 - y0) * 0.25), by = ty(y1 - (y1 - y0) * 0.2);
      for (let yy = Math.max(0, ay); yy <= Math.min(H - 1, by); yy++) for (let xx = Math.max(0, ax); xx <= Math.min(W - 1, bx); xx++) vals.push(L[yy * W + xx]);
    }
    if (vals.length > 20) { vals.sort((a, b) => a - b); face = vals[Math.floor(vals.length * 0.55)]; }
  }
  let bright = 0, clip = 0; for (let i = 0; i < L.length; i++) { if (L[i] > 0.8) bright++; if (L[i] > 0.965) clip++; } bright /= L.length; clip /= L.length; // clip = phần ảnh đã cháy trắng
  const lowKey = face == null && p50 < 0.3 && p95 > 0.55, highKey = face == null && p50 > 0.62 && bright > 0.3; // nền trắng / ảnh sáng chủ ý: không kéo tối // ảnh chủ ý tối (tiệc, đêm, sân khấu) / chủ ý sáng (nền trắng, đồ ăn, sản phẩm)
  // vùng "đã đẹp": mặt sáng 0.55–0.76 (da sáng châu Á), toàn ảnh trung vị 0.36–0.6 → không đụng; chỉ kéo về mép vùng đó khi lệch ra ngoài
  const tgt = face != null ? Math.min(0.76, Math.max(0.55, face)) : Math.min(0.64, Math.max(0.3, p50)), base = face != null ? face : p50;
  let ev = 2.2 * Math.log2(tgt / Math.max(base, 0.03));
  if (lowKey) ev = Math.min(ev, 0) * 0.5 + Math.max(ev, 0) * 0.3; // ảnh chủ ý tối: chỉ nhích nhẹ, giữ không khí
  if (highKey) ev = Math.max(ev, 0) * 0.35;                         // ảnh chủ ý sáng: không bao giờ kéo tối
  if (face == null) ev = Math.max(ev, 0);                             // không có người: chỉ cứu ảnh thiếu sáng, không kéo tối (dễ làm xỉn nền trắng)
  if (face != null && clip > 0.08 && face > 0.7) ev = Math.min(ev, -Math.min(1, clip * 2.6)); // có người + cháy nhiều: kéo xuống (không người thì có thể là nền trắng chủ ý → không đoán)
  ev = Math.max(-1, Math.min(1.5, ev * 0.9)); // ảnh thiếu sáng nặng vẫn cứu được (tối đa +1,5)
  if (Math.abs(ev) < 0.06) ev = 0;
  const gain = Math.pow(2, ev / 2.2), hi = Math.min(1.2, p99 * gain), lo = p02 * gain, spread = Math.min(1, p95 * gain) - p05 * gain;
  const set = {
    exposure: +ev.toFixed(2),
    highlights: !lowKey && p95 * gain < 0.9 && p95 * gain > 0.55 ? +Math.min(0.3, (0.93 - p95 * gain) * 1.6).toFixed(2) : hi > 0.98 ? -Math.min(lowKey || highKey || bright > 0.3 ? 0.15 : 0.5, (hi - 0.9) * 2.2) : hi > 0.93 ? -0.1 : 0,  // cứu vùng sắp cháy (đèn, nền trắng chủ ý thì cứu nhẹ)
    shadows: lo < 0.035 && !lowKey ? Math.min(0.3, (0.06 - lo) * 6) : 0,                 // nâng vùng tối bị bết (trừ ảnh chủ ý tối)
    contrast: spread < 0.55 ? Math.min(0.22, (0.66 - spread) * 0.6) : spread > 0.9 ? -0.08 : 0.04,
    vib: 0.1,
  };
  if (nn > W * H * 0.03) { // cân trắng nhẹ theo các điểm gần xám (một nửa độ lệch, có giới hạn — không "tẩy" hết không khí ảnh)
    const r = nr / nn, g = ng / nn, b = nb / nn;
    set.temp = +Math.max(-0.1, Math.min(0.12, ((b - r) / Math.max(g, 0.05)) * 0.5)).toFixed(2); // chỉ cân ~1/3 độ lệch: giữ không khí ấm/lạnh chủ ý của ảnh
    set.tint = +Math.max(-0.1, Math.min(0.1, ((g - (r + b) / 2) / Math.max(g, 0.05)) * 1)).toFixed(2);
  }
  // Cân màu theo DA khi có mặt (2.14): da người nằm trong vùng màu quen thuộc (Lab a* 10–19, b* 12–24, góc 45–57°). Da lệch ra ngoài = ảnh bị ám màu.
  // Thử lưới (nhiệt màu, sắc) bằng đúng công thức của shader → chọn cặp đưa da về vùng quen mà ít đổi nhất; điểm gần xám (áo trắng, tường) làm bằng chứng phụ.
  if (fl.length) {
    const sk = skinProbe(d, W, H, fl, cr);
    if (sk) {
      const ne = neutralProbe(d, W * H);
      // Sắc (xanh lá–hồng) do điểm gần xám quyết định trước; rồi Nhiệt màu (ấm–lạnh) do DA quyết định (cộng áo trắng/tường)
      let ti = 0;
      if (ne && Math.abs(labGain(ne, wbGain(0, 0))[1]) > 3) { let bc = Infinity; for (let q = -0.6; q <= 0.601; q += 0.04) { const c = Math.max(0, Math.abs(labGain(ne, wbGain(0, q))[1]) - 1.5) + 0.4 * Math.abs(q); if (c < bc) { bc = c; ti = q; } } } // chỉ nhìn trục xanh lá–hồng (a*) của điểm xám; ấm–lạnh để nhiệt màu lo
      let bt = null;
      for (let t = -0.5; t <= 0.501; t += 0.02) {
        const g = wbGain(t, ti), cost = skinCost(labGain(sk.lin, g)) + (ne ? neutCost(labGain(ne, g)) : 0) + 1.5 * Math.abs(t);
        if (!bt || cost < bt.cost) bt = { cost, t };
      }
      {
        set.temp = +bt.t.toFixed(2); set.tint = +ti.toFixed(2);
        const C = Math.hypot(...labGain(sk.lin, wbGain(bt.t, ti)).slice(1)); // độ đậm màu da sau cân màu: nhạt quá → tăng bão hoà, gắt quá → giảm
        set.sat = C < 17 ? +Math.min(0.9, (Math.min(2.1, 17 / Math.max(C, 6)) - 1) * 0.95).toFixed(2) : C > 31 ? +Math.max(-0.25, 30 / C - 1).toFixed(2) : 0;
      }
    }
  }
  return set;
}
// ---- phụ trợ cân màu theo da ----
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function labLin([R, G, B]) { // tuyến tính (sRGB/D65) → Lab
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const wbGain = (t, ti) => [(1 + t * 0.28) * (1 + ti * 0.06), 1 - ti * 0.12, (1 - t * 0.28) * (1 + ti * 0.06)]; // y hệt shader: nhiệt màu + sắc
function labGain(lin, g) { // áp gain rồi chuẩn hoá độ sáng → chỉ xem lệch MÀU
  const o = [lin[0] * g[0], lin[1] * g[1], lin[2] * g[2]], y1 = 0.2126 * o[0] + 0.7152 * o[1] + 0.0722 * o[2], k = 0.3 / Math.max(y1, 1e-6); // đưa về cùng độ sáng (L≈62): đo màu công bằng với ảnh tối/sáng
  return labLin([o[0] * k, o[1] * k, o[2] * k]);
}
function skinCost(lab) { // da quen thuộc: góc màu 46–56° và không quá đậm (C ≤ 29). Da nhạt (C thấp) KHÔNG phạt: đó là chuyện bão hoà, không phải ám màu
  const a = lab[1], b = lab[2], h = (Math.atan2(b, a) * 180) / Math.PI;
  return 0.9 * Math.max(0, 48 - h, h - 55.5) + 0.5 * Math.max(0, Math.hypot(a, b) - 29) + (a < 4 ? 4 - a : 0);
}
const neutCost = (lab) => 0.2 * Math.max(0, Math.hypot(lab[1], lab[2]) - 2); // áo trắng/tường phải ra xám (bằng chứng phụ, nhẹ tay vì có thể là áo be)
function skinProbe(d, W, H, fl, cr) { // trung vị màu da (tuyến tính) ở trán, hai má, sống mũi của mọi khuôn mặt
  const R = [], G = [], B = []; let tot = 0;
  for (const f of fl) {
    const fw = Math.abs(f[454][0] - f[234][0]) / cr[2], rr = Math.max(2, Math.round(fw * W * 0.03));
    for (const ci of [151, 117, 346, 205, 425, 50, 280, 4]) {
      const px = Math.round(((f[ci][0] - cr[0]) / cr[2]) * W), py = Math.round(((f[ci][1] - cr[1]) / cr[3]) * H);
      for (let y = py - rr; y <= py + rr; y++) for (let x = px - rr; x <= px + rr; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue; tot++; const k = (y * W + x) * 4, r = toLin(d[k] / 255), g = toLin(d[k + 1] / 255), b = toLin(d[k + 2] / 255), yy = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (yy < 0.04 || yy > 0.85 || d[k] > 245 || d[k + 1] > 245 || d[k + 2] > 245) continue; const lab = labLin([r, g, b]); if (lab[1] > 30 || lab[1] < -2) continue; // bỏ tóc, bóng, môi, má hồng đậm
        R.push(r); G.push(g); B.push(b);
      }
    }
  }
  if (R.length < 30 || R.length < tot * 0.6) return null; // quá nhiều điểm cháy/tối/tóc → đo da không tin được, thôi
  const md = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  return { lin: [md(R), md(G), md(B)] };
}
function neutralProbe(d, n) { // trung vị các điểm gần xám (độ sáng vừa, màu rất nhạt)
  const R = [], G = [], B = [];
  for (let i = 0, k = 0; i < n; i++, k += 4) { const r = toLin(d[k] / 255), g = toLin(d[k + 1] / 255), b = toLin(d[k + 2] / 255), y = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (y < 0.1 || y > 0.85) continue; const lab = labLin([r, g, b]); if (Math.hypot(lab[1], lab[2]) < 16) { R.push(r); G.push(g); B.push(b); } }
  if (R.length < n * 0.04) return null; const md = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  return [md(R), md(G), md(B)];
}
$('.ce-auto').addEventListener('click', () => {
  const set = autoLight();
  for (const k of ['exposure', 'contrast', 'highlights', 'shadows', 'temp', 'tint', 'sat', 'vib']) { if (k === 'sat' && set.sat == null) continue; const s = $('#ce-' + k); s.value = set[k] ?? 0; showVal(s); }
  clearPreset(); applyAll(); Hist.commit();
  say(`Đã tự chỉnh sáng (độ sáng ${set.exposure > 0 ? '+' : ''}${set.exposure.toFixed(2)}). Không ưng thì bấm Hoàn tác.`);
});

// ---------- Làm đẹp Miracle: một chạm sửa tất cả (sáng, màu, da, khối, khuôn mặt) + hiệu ứng phép thuật lan từ tâm ảnh ----------
const MagicFx = (() => {
  // Màn phép thuật (~2,8 giây): quả cầu nạp phép → hơn trăm hạt sáng bay theo đường cong từ quả cầu vào ảnh, chạm ảnh thì toé sao
  // → chớp sáng → ảnh mới lan từ tâm (vòng sáng + sao rơi dọc vòng) → dải sáng satin quét chéo qua ảnh → sao lấp lánh khắp ảnh rồi tắt dần.
  const ov = document.createElement('canvas'); ov.className = 'ce-magicfx'; ov.hidden = true;
  const ring = document.createElement('i'); ring.className = 'ce-magicring'; ring.hidden = true;
  view.append(ov, ring);
  const fx = document.createElement('canvas'); fx.className = 'ce-fxlayer'; fx.hidden = true; $('.ce-ed').append(fx);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLS = ['255,228,165', '255,196,120', '255,150,196', '205,165,255', '255,255,255'];
  const sprite = (rgb) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, `rgba(${rgb},.95)`); g.addColorStop(0.45, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
  const SPR = COLS.map(sprite);
  const star4 = (x, cx, cy, r, rot, a, rgb) => { // sao 4 cánh có quầng
    x.save(); x.translate(cx, cy); x.rotate(rot); x.globalAlpha = a;
    x.drawImage(SPR[COLS.indexOf(rgb)] || SPR[0], -r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -r * 1.9); x.quadraticCurveTo(r * 0.16, -r * 0.16, r * 1.9, 0); x.quadraticCurveTo(r * 0.16, r * 0.16, 0, r * 1.9); x.quadraticCurveTo(-r * 0.16, r * 0.16, -r * 1.9, 0); x.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r * 1.9); x.fill();
    x.restore();
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // phân bố dồn về giữa
  return {
    play(apply) {
      if (calm || !ed.loaded) { apply(); return; }
      const vr = view.getBoundingClientRect(), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      // ảnh TRƯỚC phủ lên ảnh mới, khoét dần từ tâm
      ov.width = canvas.width; ov.height = canvas.height; ov.getContext('2d').drawImage(canvas, 0, 0);
      ov.style.width = canvas.style.width; ov.style.height = canvas.style.height; ov.style.transform = canvas.style.transform; ov.style.webkitMask = ov.style.mask = 'none'; ov.hidden = false;
      apply(); ed.renderNow();
      const ix = Math.max(vr.left, vr.left + Z.x), iy = Math.max(vr.top, vr.top + Z.y), iw = Math.min(vr.right, vr.left + Z.x + Z.dw * Z.z) - ix, ih = Math.min(vr.bottom, vr.top + Z.y + Z.dh * Z.z) - iy; // phần ảnh đang thấy
      const mB = $('.ce-mbtn'), ob = mB?.getBoundingClientRect(), ox = ob && ob.width ? ob.left + ob.width / 2 : ix + iw / 2, oy = ob && ob.width ? ob.top + ob.height / 2 : iy + ih;
      fx.width = W * dpr; fx.height = H * dpr; fx.style.transition = ''; fx.style.opacity = '1'; fx.hidden = false; const x = fx.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      mB?.classList.remove('is-cast'); void mB?.offsetWidth; mB?.classList.add('is-cast');
      // hạt sáng bay vào ảnh
      const P = [], B = [], T0 = performance.now(), REV = 520, RT = 1700, END = 2300;
      for (let k = 0; k < 120; k++) {
        const tx = ix + iw / 2 + gauss() * iw * 0.48, ty = iy + ih / 2 + gauss() * ih * 0.48, side = Math.random() < 0.5 ? -1 : 1;
        P.push({ sx: ox + (Math.random() - 0.5) * 30, sy: oy + (Math.random() - 0.5) * 30, tx, ty, cx: (ox + tx) / 2 + side * (80 + Math.random() * 220), cy: Math.min(oy, ty) - 60 - Math.random() * 160,
          d0: Math.random() * 260, dur: 380 + Math.random() * 320, s: 2 + Math.random() * 4, c: COLS[(Math.random() * COLS.length) | 0], hit: false });
      }
      const dw = Z.dw, dh = Z.dh, z = Z.z, cx = dw / 2, cy = dh / 2, Rmax = Math.hypot(dw, dh) / 2 + 60;
      ring.hidden = true; let flashA = 0;
      const step = (now) => {
        const t = now - T0; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
        // 1) hạt bay theo đường cong, có đuôi
        for (const p of P) {
          const u = (t - p.d0) / p.dur; if (u < 0 || p.done) continue;
          if (u >= 1) { if (!p.hit) { p.hit = true; flashA = Math.min(0.5, flashA + 0.012); for (let q = 0; q < 3; q++) { const a = Math.random() * 6.28, v = 0.6 + Math.random() * 1.6; B.push({ x: p.tx, y: p.ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, t0: t, life: 500 + Math.random() * 400, s: 1.5 + Math.random() * 2.5, c: p.c }); } } p.done = true; continue; }
          for (let k = 0; k < 7; k++) {
            const v = Math.max(0, u - k * 0.035), e = 1 - (1 - v) * (1 - v), q = 1 - e;
            const px = q * q * p.sx + 2 * q * e * p.cx + e * e * p.tx, py = q * q * p.sy + 2 * q * e * p.cy + e * e * p.ty, r = p.s * (1 - k / 8) * 2.4;
            x.globalAlpha = (1 - k / 7) * 0.9; x.drawImage(SPR[COLS.indexOf(p.c)], px - r, py - r, 2 * r, 2 * r);
          }
        }
        // 2) tia toé khi chạm ảnh
        for (const b of B) { const a = (t - b.t0) / b.life; if (a >= 1) continue; const px = b.x + b.vx * (t - b.t0) * 0.06, py = b.y + b.vy * (t - b.t0) * 0.06 + a * a * 10; x.globalAlpha = 1 - a; const r = b.s * 2.2 * (1 - a * 0.5); x.drawImage(SPR[COLS.indexOf(b.c)], px - r, py - r, 2 * r, 2 * r); }
        // 3) chớp sáng nhẹ trên ảnh khi hạt chạm
        if (flashA > 0.003) { x.globalAlpha = flashA; const g = x.createRadialGradient(ix + iw / 2, iy + ih / 2, 0, ix + iw / 2, iy + ih / 2, Math.max(iw, ih) * 0.7); g.addColorStop(0, 'rgba(255,240,210,.9)'); g.addColorStop(1, 'rgba(255,200,220,0)'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih); flashA *= 0.9; }
        // 4) ảnh mới lan từ tâm + vòng sáng
        const rv0 = (t - REV) / RT;
        if (rv0 >= 0 && rv0 <= 1) {
          const e = rv0 < 0.5 ? 4 * rv0 ** 3 : 1 - (-2 * rv0 + 2) ** 3 / 2, R = e * Rmax;
          ov.style.webkitMask = ov.style.mask = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${R}px, #000 ${R + 50}px)`;
          const vx = Z.x + cx * z, vy = Z.y + cy * z, rr = (R + 20) * z; ring.hidden = false;
          ring.style.cssText = `left:${vx - rr}px;top:${vy - rr}px;width:${2 * rr}px;height:${2 * rr}px;opacity:${rv0 < 0.6 ? 1 : Math.pow((1 - rv0) / 0.4, 1.5)}`;
          for (let q = 0; q < 3; q++) { const a = Math.random() * 6.28; B.push({ x: vr.left + vx + Math.cos(a) * rr, y: vr.top + vy + Math.sin(a) * rr, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5 - 0.3, t0: t, life: 700, s: 2 + Math.random() * 2.5, c: COLS[(Math.random() * 4) | 0] }); }
        } else if (rv0 > 1) { ov.hidden = true; ring.hidden = true; }
        // 5) dải sáng satin quét chéo qua ảnh
        const sw = (t - 1250) / 900;
        if (sw > 0 && sw < 1) {
          x.save(); x.beginPath(); x.rect(ix, iy, iw, ih); x.clip(); x.globalAlpha = Math.sin(sw * Math.PI) * 0.55;
          const bx = ix - iw * 0.4 + sw * iw * 1.8, g = x.createLinearGradient(bx - 140, iy, bx + 140, iy + ih * 0.35);
          g.addColorStop(0, 'rgba(255,240,215,0)'); g.addColorStop(0.5, 'rgba(255,240,215,.75)'); g.addColorStop(1, 'rgba(255,200,230,0)'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih); x.restore();
        }
        // 6) sao lấp lánh khắp ảnh
        const spawn = 0.6 * (1 - Math.min(1, Math.max(0, (t - 1500) / 800))); // sao lấp lánh thưa dần rồi thôi (không tắt cái rụp)
        if (t > 1100 && Math.random() < spawn) B.push({ star: true, x: ix + Math.random() * iw, y: iy + Math.random() * ih, t0: t, life: 650 + Math.random() * 500, s: 3 + Math.random() * 6, c: COLS[(Math.random() * COLS.length) | 0], rot: Math.random() });
        for (const b of B) { if (!b.star) continue; const a = (t - b.t0) / b.life; if (a < 0 || a >= 1) continue; star4(x, b.x, b.y, b.s * Math.sin(a * Math.PI), b.rot + a * 0.8, Math.sin(a * Math.PI), b.c); }
        x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
        const alive = P.some((p) => !p.done) || B.some((b) => t - b.t0 < b.life);
        if (t < END || alive) requestAnimationFrame(step);
        else { // mọi hạt, mọi ngôi sao đã tàn hết → cả lớp phép mờ dần 0,8 giây rồi mới tắt
          ov.hidden = true; ring.hidden = true; view.classList.remove('is-magic');
          fx.style.transition = 'opacity .8s ease'; fx.style.opacity = '0';
          setTimeout(() => { fx.hidden = true; fx.style.transition = ''; fx.style.opacity = ''; x.clearRect(0, 0, W, H); canvas.classList.remove('is-bloom'); }, 820);
        }
      };
      view.classList.add('is-magic'); canvas.classList.remove('is-bloom'); void canvas.offsetWidth; canvas.classList.add('is-bloom');
      requestAnimationFrame(step);
    },
  };
})();
// Phân tích ảnh như thợ chỉnh (trên ảnh thu nhỏ 384px): nhiễu (độ lệch Laplace ở vùng phẳng), độ nét, độ bão hoà, sương mờ (kênh tối),
// tương phản cục bộ, làn da từng mặt (độ sần, độ đỏ so với màu da mẫu, cỡ mặt) → ra bộ thông số riêng cho ảnh này.
function analyze() {
  const src = ed.source, cr = ed.crop || [0, 0, 1, 1], W = 384, H = Math.max(8, Math.round(384 * (src.height * cr[3]) / (src.width * cr[2])));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, cr[0] * src.width, cr[1] * src.height, cr[2] * src.width, cr[3] * src.height, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, n = W * H, Y = new Float32Array(n);
  let satSum = 0, satN = 0; const darkCh = [];
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const r = d[k] / 255, g = d[k + 1] / 255, b = d[k + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    Y[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (mx > 0.12 && mx < 0.97) { satSum += (mx - mn) / mx; satN++; }
    if ((i & 7) === 0) darkCh.push(mn);
  }
  // nhiễu + độ nét: Laplace 4 điểm; nhiễu = trung vị |Laplace| ở 30% vùng phẳng nhất · độ nét = phân vị 95 của |Laplace|
  const lap = [], grad = [];
  for (let yy = 1; yy < H - 1; yy += 2) for (let xx = 1; xx < W - 1; xx += 2) {
    const i = yy * W + xx, l = Math.abs(4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - W] - Y[i + W]);
    lap.push(l); grad.push(Math.abs(Y[i + 1] - Y[i - 1]) + Math.abs(Y[i + W] - Y[i - W]));
  }
  const ord = grad.map((g, i) => [g, lap[i]]).sort((a, b) => a[0] - b[0]), flat = ord.slice(0, Math.floor(ord.length * 0.3)).map((q) => q[1]).sort((a, b) => a - b);
  const noise = flat[Math.floor(flat.length / 2)] || 0, sharpQ = [...lap].sort((a, b) => a - b)[Math.floor(lap.length * 0.95)] || 0;
  darkCh.sort((a, b) => a - b); const haze = darkCh[Math.floor(darkCh.length * 0.02)] || 0; // kênh tối: ảnh trong thì có điểm gần đen, ảnh sương/mờ thì đen bị bạc
  const sat = satN ? satSum / satN : 0.3;
  const Ys = Float32Array.from(Y).sort(), spread = Ys[Math.floor(n * 0.95)] - Ys[Math.floor(n * 0.05)];
  // da từng mặt
  const fl = items[cur]?.faces || []; let tex = 0, red = 0, big = 0, fc = 0;
  const sk = fl.length ? ed.fx?.sampleSkin?.(src, fl) : null;
  for (const f of fl) {
    const fw = Math.abs(f[454][0] - f[234][0]) / cr[2]; big = Math.max(big, fw);
    for (const ci of [205, 425, 50, 280]) { // 4 vùng má: độ sần (độ lệch sáng tối) + độ đỏ
      const px = Math.round(((f[ci][0] - cr[0]) / cr[2]) * W), py = Math.round(((f[ci][1] - cr[1]) / cr[3]) * H), rr = Math.max(2, Math.round(fw * W * 0.04));
      let s1 = 0, s2 = 0, cr2 = 0, m = 0;
      for (let yy = py - rr; yy <= py + rr; yy++) for (let xx = px - rr; xx <= px + rr; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const i = yy * W + xx, k = i * 4; s1 += Y[i]; s2 += Y[i] * Y[i]; cr2 += (0.5 * d[k] - 0.419 * d[k + 1] - 0.081 * d[k + 2]) / 255 + 0.5; m++;
      }
      if (m > 4) { tex += Math.sqrt(Math.max(0, s2 / m - (s1 / m) ** 2)); red += cr2 / m; fc++; }
    }
  }
  if (fc) { tex /= fc; red /= fc; }
  return { noise, sharpQ, haze, sat, spread, faces: fl.length, big, tex, red, skinCr: sk ? sk[1] : null };
}
const mBtn = $('.ce-mbtn'), mDid = $('.ce-mdid');
mBtn?.addEventListener('click', () => {
  if (!imgOn) return;
  const L = autoLight(), A = analyze(), did = [];
  const v = { ...L };
  if (Math.abs(L.exposure) > 0.05) did.push(`Cân sáng ${L.exposure > 0 ? '+' : ''}${L.exposure.toFixed(1)}`); else did.push('Giữ độ sáng đẹp sẵn');
  if (L.highlights < -0.05 || L.shadows > 0.05) did.push('Cứu vùng sáng, tối');
  if (Math.abs(L.temp || 0) > 0.02 || Math.abs(L.tint || 0) > 0.02) did.push('Cân màu trắng');
  // màu: ảnh nhạt thì thêm sống động nhiều, ảnh đã rực thì giữ
  v.vib = (L.vib || 0) * 0.5 + (A.sat < 0.18 ? 0.16 : A.sat < 0.32 ? 0.08 : A.sat > 0.5 ? -0.02 : 0.03);
  if (L.sat != null) v.sat = L.sat; else if (A.sat > 0.55) v.sat = -0.06; // có mặt: bão hoà theo màu da
  did.push(A.sat < 0.32 ? 'Màu tươi hơn' : 'Giữ màu tự nhiên');
  // sương mờ: đen bị bạc → khử mờ
  if (A.haze > 0.1) { v.dehaze = Math.min(0.35, (A.haze - 0.08) * 2); did.push('Khử sương mờ'); }
  // nhiễu: tuỳ mức đo được
  v.denoise = A.noise > 0.014 ? Math.min(0.18, (A.noise - 0.014) * 12) : 0; // chỉ khử khi ảnh thật sự nhiễu, và nhẹ (khử nhiều = ảnh mờ) if (v.denoise > 0.08) did.push('Khử nhiễu hạt');
  // độ nét + chiều sâu: ảnh mềm thì làm nét nhiều hơn; có người thì nhẹ tay (da)
  v.sharp = A.sharpQ < 0.08 ? 0.32 : A.sharpQ < 0.14 ? 0.22 : 0.14; // làm nét đầu ra như thợ chỉnh: ảnh sau Miracle luôn nét hơn ảnh gốc
  v.clarity = A.faces ? 0.09 : A.spread < 0.6 ? 0.2 : 0.12;
  if (A.spread < 0.5 && !A.faces) v.clarity += 0.05;
  did.push(A.sharpQ < 0.14 ? 'Làm nét rõ' : 'Nét vừa phải');
  if (hasFaces) { // da + khuôn mặt theo đo đạc
    const rough = Math.min(1, Math.max(0, (A.tex - 0.02) / 0.05)), redness = A.skinCr != null ? Math.min(1, Math.max(0, (A.red - A.skinCr - 0.005) / 0.03)) : 0.3;
    const close = A.big > 0.12; // mặt đủ lớn để trang điểm, tạo khối
    Object.assign(v, { skin: 0.4 + rough * 0.25, keep: 0.5, even: 0.18 + rough * 0.12, redu: 0.12 + redness * 0.3, glow: 0.02, skinDet: 0.06 }); // nền da mịn đều, kết cấu thật giữ nguyên
    did.push(rough > 0.5 ? 'Làm mịn da kỹ' : 'Làm mịn da nhẹ');
    if (close) { Object.assign(v, { eyes: 0.22, teeth: 0.2, sculpt: 0.4, sculptSoft: 0.6 }); did.push('Sáng mắt, trắng răng', 'Tạo khối mặt'); }
    if (close && A.faces <= 2) { Object.assign(v, { jaw: 0.1, eyeBig: 0.05 }); did.push('Thon mặt nhẹ'); }
  }
  MagicFx.play(() => {
    Curve.set(null); Blend.set(null);
    preset = { name: 'miracle', int: 1, vals: v }; showPreset(); applyPreset('miracle', 1);
  });
  mDid.innerHTML = did.map((t, k) => `<li style="--d:${k * 0.09}s">${t}</li>`).join(''); mDid.hidden = false;
  Hist.commit();
  say('Xong phép thuật. Kéo "Mức phép thuật" để tăng giảm, hoặc bấm Hoàn tác.');
});



// ---------- Cắt ảnh: khung kéo trên ảnh theo tỉ lệ phổ biến. Đang mở nhóm Cắt ảnh = hiện cả ảnh + khung; rời nhóm = cắt thật ----------
const Crop = (() => {
  const box = $('.ce-crop'), rbtns = [...panel.querySelectorAll('.ce-ratio')];
  let rect = null, edit = null, rn = 0, rid = 'free', drag = null; // rect = vùng đã cắt · edit = khung đang sửa · rn = tỉ lệ rộng/cao theo 0..1 của ảnh (0 = tự do)
  const AR = () => { const [w, h] = ed.loadedSize; return w / h; };
  const layout = () => {
    if (!edit) { box.hidden = true; return; }
    const W = Z.dw * Z.z, H = Z.dh * Z.z; box.hidden = false;
    box.style.cssText = `left:${Z.x + edit[0] * W}px;top:${Z.y + edit[1] * H}px;width:${edit[2] * W}px;height:${edit[3] * H}px`;
  };
  Z.hook(layout);
  const commitView = () => { ed.setCrop(edit ? null : rect); Cmp.load(ed.source, edit ? null : rect); Z.fit(); Blend.invalidate(); };
  const fitRatio = () => { // khung lớn nhất đúng tỉ lệ, giữ tâm khung hiện tại
    if (!rn || !edit) return;
    let w = Math.min(1, rn), h = w / rn; if (h > 1) { h = 1; w = rn; }
    const cx = edit[0] + edit[2] / 2, cy = edit[1] + edit[3] / 2;
    edit = [Math.min(1 - w, Math.max(0, cx - w / 2)), Math.min(1 - h, Math.max(0, cy - h / 2)), w, h];
  };
  const showRatio = () => rbtns.forEach((b) => { const v = b.dataset.r === rid; b.classList.toggle('is-on', v); b.setAttribute('aria-checked', String(v)); });
  const setRatio = (id, flip = false) => {
    const b = rbtns.find((x) => x.dataset.r === id); rid = id;
    const w = +b.dataset.w, h = +b.dataset.h;
    rn = id === 'free' ? 0 : id === 'orig' ? 1 : (w / h) / AR();
    if (flip && rn) rn = id === 'orig' ? (1 / AR()) / AR() : (h / w) / AR();
    showRatio(); fitRatio(); layout();
  };
  rbtns.forEach((b) => b.addEventListener('click', () => { if (!edit) api.enter(); setRatio(b.dataset.r); }));
  panel.querySelector('[data-crop="flip"]').addEventListener('click', () => { if (!edit) api.enter(); if (rn) fitRatioFlip(); });
  function fitRatioFlip() { // đổi dọc ↔ ngang: đảo tỉ lệ theo điểm ảnh thật
    const pxr = rn * AR(); rn = (1 / pxr) / AR(); fitRatio(); layout();
  }
  panel.querySelector('[data-crop="reset"]').addEventListener('click', () => { if (!edit) api.enter(); edit = [0, 0, 1, 1]; rid = 'free'; rn = 0; showRatio(); layout(); });
  // kéo khung / kéo góc
  const MIN = 0.05;
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault(); box.setPointerCapture(e.pointerId);
    drag = { h: e.target.dataset.h || 'move', x: e.clientX, y: e.clientY, r: edit.slice() }; box.classList.add('is-drag');
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return; e.stopPropagation();
    const W = Z.dw * Z.z, H = Z.dh * Z.z, dx = (e.clientX - drag.x) / W, dy = (e.clientY - drag.y) / H, [x0, y0, w0, h0] = drag.r, hd = drag.h;
    if (hd === 'move') { edit = [Math.min(1 - w0, Math.max(0, x0 + dx)), Math.min(1 - h0, Math.max(0, y0 + dy)), w0, h0]; layout(); return; }
    const fromC = e.altKey, hx = hd.includes('w') ? -1 : hd.includes('e') ? 1 : 0, hy = hd.includes('n') ? -1 : hd.includes('s') ? 1 : 0; // Alt: co giãn từ tâm (như Photoshop)
    const lock = rn || (e.shiftKey ? w0 / h0 : 0);                                                                                      // Shift (hoặc đã chọn tỉ lệ): giữ tỉ lệ ngang dọc
    const cx = x0 + w0 / 2, cy = y0 + h0 / 2;
    const ax = hx === 0 || fromC ? cx : hx < 0 ? x0 + w0 : x0, ay = hy === 0 || fromC ? cy : hy < 0 ? y0 + h0 : y0; // điểm neo
    let w = hx ? Math.max(MIN, (fromC ? 2 : 1) * (hx * ((hx < 0 ? x0 : x0 + w0) + dx - ax))) : w0;
    let h = hy ? Math.max(MIN, (fromC ? 2 : 1) * (hy * ((hy < 0 ? y0 : y0 + h0) + dy - ay))) : h0;
    if (lock) { if (hx && hy) h = w / lock; else if (hx) h = w / lock; else w = h * lock; }
    const maxW = hx === 0 || fromC ? 2 * Math.min(ax, 1 - ax) : hx < 0 ? ax : 1 - ax, maxH = hy === 0 || fromC ? 2 * Math.min(ay, 1 - ay) : hy < 0 ? ay : 1 - ay;
    if (lock) { const k = Math.min(1, maxW / w, maxH / h); w *= k; h *= k; } else { w = Math.min(w, maxW); h = Math.min(h, maxH); }
    const L0 = hx === 0 || fromC ? ax - w / 2 : hx < 0 ? ax - w : ax, T0 = hy === 0 || fromC ? ay - h / 2 : hy < 0 ? ay - h : ay;
    edit = [L0, T0, w, h]; layout();
  });
  ['pointerup', 'pointercancel'].forEach((ev) => box.addEventListener(ev, () => { drag = null; box.classList.remove('is-drag'); }));
  const api = {
    get rect() { return rect ? rect.slice() : null; },
    get editing() { return !!edit; },
    enter() { if (edit || !imgOn) return; edit = (rect || [0, 0, 1, 1]).slice(); Cmp.setOn(false); commitView(); layout(); },
    exit() {
      if (!edit) return;
      const r = edit; edit = null; box.hidden = true;
      const nr = r[2] > 0.999 && r[3] > 0.999 ? null : r.map((v) => +v.toFixed(5)), changed = JSON.stringify(nr) !== JSON.stringify(rect);
      rect = nr; commitView(); if (changed) { Hist.commit(); thumbSoon(); }
    },
    set(r) { rect = r ? r.slice() : null; if (edit) { edit = (rect || [0, 0, 1, 1]).slice(); layout(); } else commitView(); },
    cancel() { if (!edit) return; edit = null; box.hidden = true; commitView(); }, // Esc: bỏ thay đổi khung đang kéo
  };
  addEventListener('keydown', (e) => { // Enter = áp dụng khung cắt (ảnh cắt ngay, bấm lại một tỉ lệ để chỉnh tiếp) · Esc = huỷ
    if (!edit || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range') return;
    if (e.key === 'Enter') { e.preventDefault(); api.exit(); say('Đã cắt ảnh. Bấm một tỉ lệ (hoặc mở lại nhóm Cắt ảnh) để chỉnh khung tiếp.'); }
    else if (e.key === 'Escape') { e.preventDefault(); api.cancel(); }
  });
  groupHooks.push((g) => { if (g?.dataset.g === 'crop') api.enter(); else api.exit(); });
  return api;
})();

// ---------- Đường cong (Curve) như Photoshop / Lightroom: kênh tổng RGB + từng kênh Đỏ, Lục, Lam ----------
// Nội suy giữ đơn điệu (Fritsch–Carlson) → đường mượt, không "vồng" quá điểm. Ra bảng tra 256 mức đưa lên GPU.
function monoCurve(P) {
  const n = P.length, xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
  if (n < 2) return () => 0;
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (Math.abs(d[i]) < 1e-9) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], t = a * a + b * b; if (t > 9) { const k = 3 / Math.sqrt(t); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const CV_ID = () => [[0, 0], [1, 1]];
const cvIsId = (a) => !a || (a.length === 2 && a[0][0] === 0 && a[0][1] === 0 && a[1][0] === 1 && a[1][1] === 1);
function curveLut(pts) { // pts = { m, r, g, b } → 256×4 byte, mỗi kênh = kênh riêng(kênh tổng(x))
  const f = Object.fromEntries(['m', 'r', 'g', 'b'].map((k) => [k, monoCurve(pts[k] || CV_ID())]));
  const a = new Uint8Array(1024), cl = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < 256; i++) { const m = Math.min(1, Math.max(0, f.m(i / 255))); a[i * 4] = cl(f.r(m)); a[i * 4 + 1] = cl(f.g(m)); a[i * 4 + 2] = cl(f.b(m)); a[i * 4 + 3] = 255; }
  return a;
}
const Curve = (() => {
  const cv = $('.ce-curve__cv'), x = cv.getContext('2d'), chB = [...panel.querySelectorAll('.ce-cvch__b')];
  const COL = { m: '#f4ebdc', r: '#ff5d5d', g: '#5fd47a', b: '#5d8dff' };
  let pts = { m: CV_ID(), r: CV_ID(), g: CV_ID(), b: CV_ID() }, ch = 'm', drag = -1, gone = null, histo = null;
  const S = cv.width, PAD = 12, I = S - PAD * 2; // vùng vẽ trong canvas (điểm ảnh của canvas)
  const toC = (q) => [PAD + q[0] * I, PAD + (1 - q[1]) * I];
  const ident = () => ['m', 'r', 'g', 'b'].every((k) => cvIsId(pts[k]));
  const draw = () => {
    x.clearRect(0, 0, S, S);
    x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(PAD, PAD, I, I);
    if (histo) { // biểu đồ sáng tối của ảnh làm nền
      x.fillStyle = 'rgba(244,235,220,.1)'; x.beginPath(); x.moveTo(PAD, PAD + I);
      histo.forEach((v, i) => x.lineTo(PAD + (i / 63) * I, PAD + I - v * I * 0.9)); x.lineTo(PAD + I, PAD + I); x.fill();
    }
    x.strokeStyle = 'rgba(244,235,220,.1)'; x.lineWidth = 2;
    for (let k = 1; k < 4; k++) { const v = PAD + (k / 4) * I; x.beginPath(); x.moveTo(v, PAD); x.lineTo(v, PAD + I); x.moveTo(PAD, v); x.lineTo(PAD + I, v); x.stroke(); }
    x.setLineDash([6, 8]); x.beginPath(); x.moveTo(PAD, PAD + I); x.lineTo(PAD + I, PAD); x.stroke(); x.setLineDash([]);
    for (const k of ['m', 'r', 'g', 'b']) { // kênh khác: mờ; kênh đang chọn: đậm
      if (k !== ch && cvIsId(pts[k])) continue;
      const f = monoCurve(pts[k]); x.strokeStyle = k === ch ? COL[k] : COL[k] + '55'; x.lineWidth = k === ch ? 4 : 2.5;
      x.beginPath(); for (let i = 0; i <= 120; i++) { const [cx, cy] = toC([i / 120, Math.min(1, Math.max(0, f(i / 120)))]); i ? x.lineTo(cx, cy) : x.moveTo(cx, cy); } x.stroke();
    }
    pts[ch].forEach((q, i) => { const [cx, cy] = toC(q); x.beginPath(); x.arc(cx, cy, i === drag ? 13 : 10, 0, 7); x.fillStyle = i === drag ? COL[ch] : '#1a1420'; x.fill(); x.lineWidth = 4; x.strokeStyle = COL[ch]; x.stroke(); });
  };
  const push = () => { ed.setCurve(ident() ? null : curveLut(pts)); draw(); };
  const at = (e) => { const r = cv.getBoundingClientRect(), k = S / r.width; return [((e.clientX - r.left) * k - PAD) / I, 1 - ((e.clientY - r.top) * k - PAD) / I]; };
  const near = (q) => { const r = cv.getBoundingClientRect(), k = r.width / S; let best = -1, bd = 1e9; pts[ch].forEach((p, i) => { const d = Math.hypot((p[0] - q[0]) * I * k, (p[1] - q[1]) * I * k); if (d < bd) { bd = d; best = i; } }); return bd < 16 ? best : -1; };
  cv.addEventListener('pointerdown', (e) => {
    if (!imgOn) return; e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const q = at(e); let i = near(q);
    if (i < 0) { const a = pts[ch]; i = a.findIndex((p) => p[0] > q[0]); if (i <= 0) return; a.splice(i, 0, [Math.min(.99, Math.max(.01, q[0])), Math.min(1, Math.max(0, q[1]))]); }
    drag = i; gone = null; push();
  });
  cv.addEventListener('pointermove', (e) => {
    if (drag < 0 && gone == null) return;
    const q = at(e), a = pts[ch];
    if (gone != null) { // điểm đã kéo ra ngoài: kéo lại vào thì hiện lại
      if (q[0] > -0.06 && q[0] < 1.06 && q[1] > -0.12 && q[1] < 1.12) { const i = a.findIndex((p) => p[0] > q[0]); if (i > 0) { a.splice(i, 0, [q[0], q[1]]); drag = i; gone = null; } } else return;
    }
    const i = drag, end = i === 0 || i === a.length - 1;
    if (!end && (q[1] < -0.12 || q[1] > 1.12 || q[0] < -0.06 || q[0] > 1.06)) { a.splice(i, 1); drag = -1; gone = true; push(); return; } // kéo ra ngoài = xoá
    const lo = i === 0 ? 0 : a[i - 1][0] + 0.01, hi = i === a.length - 1 ? 1 : a[i + 1][0] - 0.01; // đầu mút: điểm dưới kéo sang phải, điểm trên kéo sang trái
    a[i] = [Math.min(hi, Math.max(lo, q[0])), Math.min(1, Math.max(0, q[1]))]; push();
  });
  const end = () => { if (drag < 0 && gone == null) return; drag = -1; gone = null; push(); Hist.commit(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', (e) => { const i = near(at(e)), a = pts[ch]; if (i > 0 && i < a.length - 1) { a.splice(i, 1); push(); Hist.commit(); } });
  chB.forEach((b) => b.addEventListener('click', () => { ch = b.dataset.ch; chB.forEach((o) => { const v = o === b; o.classList.toggle('is-on', v); o.setAttribute('aria-selected', String(v)); }); draw(); }));
  $('.ce-curve__reset').addEventListener('click', () => { pts[ch] = CV_ID(); push(); Hist.commit(); });
  const PRE = { s: [[0, 0], [0.25, 0.19], [0.75, 0.82], [1, 1]], fade: [[0, 0.08], [0.3, 0.3], [0.75, 0.77], [1, 0.95]], lift: [[0, 0], [0.4, 0.48], [1, 1]], deep: [[0, 0], [0.5, 0.42], [1, 1]] };
  panel.querySelectorAll('[data-cv]').forEach((b) => b.addEventListener('click', () => { pts.m = PRE[b.dataset.cv].map((q) => q.slice()); if (ch !== 'm') chB[0].click(); push(); Hist.commit(); }));
  draw();
  return {
    get state() { return ident() ? null : JSON.parse(JSON.stringify(pts)); },
    set(st) { pts = st ? JSON.parse(JSON.stringify(st)) : { m: CV_ID(), r: CV_ID(), g: CV_ID(), b: CV_ID() }; push(); },
    setMaster(p) { pts.m = p ? p.map((q) => q.slice()) : CV_ID(); push(); },
    hist(src) { // biểu đồ sáng tối 64 cột (thu nhỏ ảnh 160px)
      const c = document.createElement('canvas'); c.width = 160; c.height = Math.max(1, Math.round(160 * src.height / src.width));
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(src, 0, 0, c.width, c.height);
      const d = cx.getImageData(0, 0, c.width, c.height).data, h = new Array(64).fill(0);
      for (let i = 0; i < d.length; i += 4) h[Math.min(63, Math.floor((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 4))]++;
      const mx = Math.max(...h.map((v) => Math.sqrt(v))); histo = h.map((v) => Math.sqrt(v) / mx); draw();
    },
  };
})();

// ---------- Blend màu nhanh: 5 loại ảnh × 10 kiểu màu, mỗi kiểu có ảnh xem trước dựng từ chính ảnh đang mở ----------
const Blend = (() => {
  const wrap = $('.ce-blends'), cats = [...panel.querySelectorAll('.ce-bcat')], intB = $('#ce-bint'), off = $('.ce-blend__off');
  let cat = 'portrait', cur = null, thumbs = new Map(), tEd = null, tCv = null, ver = 0, busy = false, want = false;
  const find = (id) => Object.values(BLENDS).flat().find((b) => b.id === id);
  const render = () => {
    wrap.innerHTML = BLENDS[cat].map((b) => `<button type="button" class="ce-blend${cur?.id === b.id ? ' is-on' : ''}" data-b="${b.id}" role="listitem"${imgOn ? '' : ' disabled'}><span class="ce-blend__img">${thumbs.get(b.id) ? `<img alt="" src="${thumbs.get(b.id)}">` : ''}</span><span class="ce-blend__n">${b.n}</span></button>`).join('');
  };
  const showInt = () => { intB.value = cur ? cur.int : 1; intB.parentElement.querySelector('output').textContent = Math.round(+intB.value * 100); paint(intB); intB.closest('.ce-row').classList.toggle('is-lit', !!cur); off.hidden = !cur; };
  const apply = (b, k) => {
    const vals = blendValues(b, k);
    sliders.forEach((s) => { const key = keyOf(s); if (key in vals) { s.value = Math.min(+s.max, Math.max(+s.min, vals[key])); showVal(s); } });
    Curve.setMaster(blendCurve(b, k)); applyAll();
  };
  async function makeThumbs() { // vẽ ảnh xem trước bằng một bộ chỉnh thứ hai trên ảnh nhỏ 220px
    if (busy) { want = true; return; }
    if (!imgOn || !ed.source) return;
    busy = true; const my = ver;
    try {
      if (!tEd) { tCv = document.createElement('canvas'); tEd = createEditor(tCv); if (!tEd) return; }
      if (tEd._ver !== my) {
        const src = ed.source, c = ed.crop || [0, 0, 1, 1], cw = src.width * c[2], chh = src.height * c[3];
        // ảnh mẫu đủ nét cho ô (ảnh lấp đầy ô 4:3 nên cạnh NGẮN phải ≥ bề rộng ô × mật độ điểm ảnh màn hình) — trước đây 220px nên điện thoại thấy vỡ
        const cell = wrap.querySelector('.ce-blend__img')?.getBoundingClientRect().width || 180, need = Math.min(720, Math.max(260, Math.ceil(cell * Math.min(3, devicePixelRatio || 1))));
        const k = Math.min(1, Math.max(need / Math.min(cw, chh * 4 / 3) , 260 / Math.max(cw, chh)));
        const sc = document.createElement('canvas'); sc.width = Math.max(1, Math.round(cw * k)); sc.height = Math.max(1, Math.round(chh * k)); const x2 = sc.getContext('2d'); x2.imageSmoothingQuality = 'high';
        sc.getContext('2d').drawImage(src, c[0] * src.width, c[1] * src.height, c[2] * src.width, c[3] * src.height, 0, 0, sc.width, sc.height);
        const blob = await new Promise((r) => sc.toBlob(r, 'image/jpeg', 0.88)); await tEd.load(blob); tEd._ver = my;
      }
      for (const b of BLENDS[cat]) {
        if (my !== ver) break;
        if (thumbs.has(b.id)) continue;
        tEd.reset(); tEd.set(blendValues(b, 1)); const cvp = blendCurve(b, 1); tEd.setCurve(cvp ? curveLut({ m: cvp }) : null); tEd.renderNow();
        thumbs.set(b.id, tCv.toDataURL('image/jpeg', 0.86));
        const img = wrap.querySelector(`[data-b="${b.id}"] .ce-blend__img`); if (img) img.innerHTML = `<img alt="" src="${thumbs.get(b.id)}">`;
        await new Promise((r) => requestAnimationFrame(r)); // nhường cho giao diện, không đứng hình
      }
    } finally { busy = false; if (want) { want = false; makeThumbs(); } }
  }
  const visible = () => curG?.dataset.g === 'blend' && !app.classList.contains('is-closed');
  cats.forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; cats.forEach((o) => { const v = o === b; o.classList.toggle('is-on', v); o.setAttribute('aria-selected', String(v)); }); render(); makeThumbs(); }));
  wrap.addEventListener('click', (e) => {
    const el = e.target.closest('.ce-blend'); if (!el || !imgOn) return;
    const b = find(el.dataset.b); cur = { id: b.id, int: cur?.int ?? 1 }; apply(b, cur.int); render(); showInt(); Hist.commit();
  });
  intB.addEventListener('input', () => { intB.parentElement.querySelector('output').textContent = Math.round(+intB.value * 100); paint(intB); if (cur) { cur.int = +intB.value; apply(find(cur.id), cur.int); } });
  intB.addEventListener('change', () => { if (cur) Hist.commit(); });
  off.addEventListener('click', () => { if (!cur) return; cur = null; apply({ v: {} }, 0); Curve.setMaster(null); render(); showInt(); Hist.commit(); });
  groupHooks.push(() => { if (visible()) { render(); makeThumbs(); } });
  render(); showInt();
  return {
    get cur() { return cur ? { ...cur } : null; },
    set(c) { cur = c ? { ...c } : null; if (visible()) render(); showInt(); },
    invalidate() { ver++; thumbs = new Map(); if (visible()) { render(); makeThumbs(); } },
  };
})();

// ---------- Trạng thái của một ảnh = giá trị mọi thanh + màu son + nét cọ + kiểu có sẵn; dùng cho Hoàn tác, đổi ảnh, sao chép/dán ----------
const snapState = () => ({ v: sliders.map((s) => s.value), grid: ed.hasWarp ? ed.getGrid() : null, heals: ed.heals, lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, pre: preset ? { ...preset } : null, mk: ed.mkStrokes, crop: Crop.rect, curve: Curve.state, blend: Blend.cur });
const blankState = () => ({ v: sliders.map((s) => String(zeroOf(s))), grid: null, heals: [], lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, pre: null, mk: [], crop: null, curve: null, blend: null });
const applyState = (s) => {
  sliders.forEach((el, i) => { el.value = s.v[i]; showVal(el); });
  preset = s.pre ? { ...s.pre } : null; showPreset();
  applyLip(s.lip); if (s.blush) applyBlush(s.blush); if (s.brow) applyBrow(s.brow); syncSoft(); applyAll();
  if (s.grid) ed.setGrid(s.grid); else ed.clearWarp();
  ed.setHeals(s.heals || []);
  ed.setMkStrokes(s.mk || []); Crop.set(s.crop || null); Curve.set(s.curve || null); Blend.set(s.blend || null); markSecs();
  syncLiq();
};

// ---------- Hoàn tác / Làm lại cho mọi thay đổi (thanh kéo, màu son, kiểu có sẵn, nét cọ) — mỗi ảnh có lịch sử riêng ----------
const Hist = (() => {
  let stack = [], idx = -1, mute = false;
  const same = (a, b) => a.grid === b.grid && a.mk === b.mk && JSON.stringify([a.v, a.lip, a.blush, a.brow, a.pre, a.heals, a.crop, a.curve, a.blend]) === JSON.stringify([b.v, b.lip, b.blush, b.brow, b.pre, b.heals, b.crop, b.curve, b.blend]);
  const sync = () => { undoB.disabled = !imgOn || idx <= 0; redoB.disabled = !imgOn || idx >= stack.length - 1; };
  const api = {
    reset() { stack = [snapState()]; idx = 0; sync(); },
    commit() {
      if (mute || !imgOn) return;
      const s = snapState(); if (idx >= 0 && same(stack[idx], s)) { sync(); return; }
      stack = stack.slice(0, idx + 1); stack.push(s); if (stack.length > 40) stack.shift();
      idx = stack.length - 1; sync(); thumbSoon(); markEdited();
    },
    go(d) { const n = idx + d; if (n < 0 || n >= stack.length) return; idx = n; mute = true; applyState(stack[n]); mute = false; sync(); thumbSoon(); markEdited(); },
    export() { return { stack: stack.slice(), idx }; },
    import(h) { stack = h.stack.slice(); idx = h.idx; sync(); },
  };
  undoB.addEventListener('click', () => api.go(-1));
  redoB.addEventListener('click', () => api.go(1));
  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || !imgOn) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); api.go(e.shiftKey ? 1 : -1); } else if (k === 'y') { e.preventDefault(); api.go(1); }
  });
  return api;
})();

// ---------- Nhiều ảnh: dải phim như Camera Raw. Mỗi ảnh nhớ riêng hiệu ứng, lịch sử và khuôn mặt đã nhận ----------
const film = $('.ce-film'), list = $('.ce-film__list');
const items = []; let cur = -1, nextId = 1, clip = null;
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const renderFilm = () => {
  const keep = list.scrollLeft;
  list.innerHTML = items.map((it, i) => `<div class="ce-th${i === cur ? ' is-cur' : ''}${it.sel ? ' is-sel' : ''}${(i === cur && imgOn ? editedOf(snapState()) : editedOf(it.st)) ? ' is-edited' : ''}" data-i="${i}" role="option" aria-selected="${i === cur}">
    <button type="button" class="ce-th__img" aria-label="Mở ${esc(it.name)}"><img alt="" src="${it.thumb}" draggable="false"></button>
    <button type="button" class="ce-th__sel" aria-pressed="${it.sel}" aria-label="Tích chọn ảnh này để dán hiệu ứng"></button>
    <button type="button" class="ce-th__x" aria-label="Bỏ ảnh này khỏi danh sách"></button>
    <span class="ce-th__ed" title="Ảnh này đã được chỉnh">Đã sửa</span>
    <span class="ce-th__n">${esc(it.name)}</span></div>`).join('');
  list.scrollLeft = keep;
  list.querySelector('.is-cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
const thumbOf = async (file) => { // ảnh nhỏ cho dải phim
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const h = 140, w = Math.max(1, Math.round(bmp.width * h / bmp.height)), c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h); bmp.close?.(); return c.toDataURL('image/jpeg', 0.7);
  } catch (e) { return ''; }
};
let thumbT = 0;
function thumbSoon() { // sau mỗi chỉnh sửa: cập nhật ảnh nhỏ của ảnh đang mở
  clearTimeout(thumbT);
  thumbT = setTimeout(() => {
    if (cur < 0 || !items[cur] || !ed.loaded) return;
    const h = 140, c = document.createElement('canvas'); c.height = h; c.width = Math.max(1, Math.round(h * canvas.width / canvas.height));
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    items[cur].thumb = c.toDataURL('image/jpeg', 0.7);
    const img = list.querySelector('.ce-th.is-cur img'); if (img) img.src = items[cur].thumb;
  }, 450);
}
// ảnh đã chỉnh chưa: có thanh nào lệch mặc định hoặc có nét cọ
const editedOf = (st) => !!st && (!!st.grid || !!st.heals?.length || !!st.mk?.length || !!st.crop || !!st.curve || st.v.some((val, k) => Math.abs(+val - zeroOf(sliders[k])) > 1e-6));
const markEdited = () => { const th = list.querySelector('.ce-th.is-cur'); if (th && imgOn) th.classList.toggle('is-edited', editedOf(snapState())); };
const saveCur = () => { if (cur >= 0 && items[cur] && imgOn) { items[cur].st = snapState(); items[cur].hist = Hist.export(); } };

// mở ảnh `it` vào bộ chỉnh: nạp ảnh → khôi phục trạng thái của riêng ảnh đó → nhận diện khuôn mặt (nhớ kết quả)
async function showItem(it) {
  const my = ++loadId;
  say('Đang mở ảnh…');
  let size;
  try { size = await ed.load(it.file); } catch (e) { say('Không mở được ảnh này. Bạn thử ảnh khác nhé.', true); return; }
  if (my !== loadId) return; // đã chuyển sang ảnh khác trong lúc chờ
  fileName = it.name;
  view.hidden = false; film.hidden = false;
  if (!app.classList.contains('is-edit')) setEdit(true);
  hasFaces = false; imgOn = true;
  Brush.set(false); Heal.set(false); Pick.off(); pickBtns.forEach((b) => { b.hidden = true; }); Cmp.setOn(false); Cmp.load(ed.source); $('.ce-skinview').setAttribute('aria-pressed', 'false'); ed.showMask(false);
  let fx = null;
  if (it.faces) { fx = await import('./core/facefx.js'); ed.setFaces(it.faces, fx); hasFaces = it.faces.length > 0; } // đã nhận diện rồi: dùng lại
  if (it.st) applyState(it.st); else applyState(blankState()); // ảnh mới: mọi thứ về mặc định (kể cả khung cắt, đường cong, kiểu blend, nét cọ)
  Curve.hist(ed.source); Blend.invalidate();
  Z.fit(); syncEnable(); renderFilm();
  if (it.hist) Hist.import(it.hist); else Hist.reset();
  runHooks(); // đang mở nhóm Cắt ảnh → hiện khung cắt cho ảnh mới
  const { width, height } = size;
  if (!it.faces) {
    faceNote('Đang nhận diện khuôn mặt… (ảnh khó có thể mất vài giây vì máy thử xoay và phóng to từng vùng)');
    say(`${width} × ${height} px · đang nhận diện khuôn mặt…`);
    try {
      const [{ detectFaces }, fxm] = await Promise.all([import('./core/facedetect.js'), import('./core/facefx.js')]);
      const faces = await detectFaces(ed.source);
      it.faces = faces;
      if (my !== loadId) return;
      ed.setFaces(faces, fxm); hasFaces = faces.length > 0; applyAll(); syncEnable();
    } catch (err) {
      console.warn('Nhận diện khuôn mặt lỗi:', err);
      if (my === loadId) { faceNote('Không chạy được nhận diện khuôn mặt trên máy này. Các thanh còn lại vẫn dùng bình thường.'); say(`${width} × ${height} px`); }
      return;
    }
  }
  if (my !== loadId) return;
  faceNote(hasFaces ? `Đã nhận ${it.faces.length} khuôn mặt. Kéo thanh để chỉnh.` : 'Máy chưa tự tìm ra khuôn mặt (mặt nghiêng nhiều hoặc quá nhỏ). Bấm nút dưới đây rồi khoanh một vòng quanh khuôn mặt trên ảnh.');
  pickBtns.forEach((b) => { b.hidden = hasFaces; });
  say(`${width} × ${height} px · ${hasFaces ? it.faces.length + ' khuôn mặt' : 'không thấy khuôn mặt'}${items.length > 1 ? ` · ảnh ${cur + 1}/${items.length}` : ''}`);
  thumbSoon();
}
async function activate(i) {
  if (i < 0 || i >= items.length) return;
  if (i === cur && imgOn) return;
  Crop.exit(); saveCur(); cur = i; renderFilm();
  await showItem(items[i]);
}
async function addFiles(files) {
  if (!ed) return;
  const ok = [], bad = [];
  for (const f of files) (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= MAX_MB * 1048576 ? ok : bad).push(f);
  if (bad.length) say(`${bad.length} tệp bị bỏ qua (không phải JPG/PNG/WebP hoặc lớn hơn ${MAX_MB} MB; ảnh iPhone dạng HEIC hãy chuyển sang JPG trước).`, true);
  if (!ok.length) return;
  const start = items.length;
  for (const f of ok) items.push({ id: nextId++, file: f, name: f.name.replace(/\.[^.]+$/, '') || 'anh', thumb: '', faces: null, st: null, hist: null, sel: false });
  film.hidden = false; renderFilm();
  ok.forEach((f, k) => thumbOf(f).then((u) => { const it = items[start + k]; if (it) { it.thumb = u; renderFilm(); } }));
  await activate(start); // mở tấm mới đầu tiên
}
function removeItem(i) {
  const wasCur = i === cur;
  items.splice(i, 1);
  if (!items.length) { // hết ảnh: về màn hình chọn ảnh
    cur = -1; imgOn = false; loadId++; view.hidden = true; film.hidden = true; say(''); syncEnable(); setEdit(false); return;
  }
  if (i < cur) cur--;
  renderFilm();
  if (wasCur) { cur = Math.min(i, items.length - 1); renderFilm(); showItem(items[cur]); }
}
list.addEventListener('click', (e) => {
  const th = e.target.closest('.ce-th'); if (!th) return;
  const i = +th.dataset.i;
  if (e.target.closest('.ce-th__sel')) { items[i].sel = !items[i].sel; renderFilm(); } // ô tích: chọn ảnh để dán hiệu ứng
  else if (e.target.closest('.ce-th__x')) removeItem(i);
  else activate(i);
});

// sao chép / dán hiệu ứng (như Copy/Paste Settings của Camera Raw): chép giá trị mọi thanh + màu son, KHÔNG chép nét cọ (mỗi ảnh một dáng)
film.querySelector('[data-film="copy"]').addEventListener('click', () => {
  const s = snapState();
  clip = { v: Object.fromEntries(sliders.map((el, i) => [keyOf(el), s.v[i]])), lip: { ...s.lip }, blush: { ...s.blush }, brow: { ...s.brow }, curve: s.curve, blend: s.blend };
  syncEnable(); say('Đã sao chép hiệu ứng. Tích chọn các ảnh cần dán (hoặc chọn ảnh khác) rồi bấm Dán hiệu ứng.');
});
film.querySelector('[data-film="paste"]').addEventListener('click', () => {
  if (!clip) return;
  let targets = items.map((it, i) => i).filter((i) => items[i].sel);
  if (!targets.length) targets = [cur];
  for (const i of targets) {
    if (i === cur) {
      sliders.forEach((el) => { const k = keyOf(el); if (k in clip.v) { el.value = clip.v[k]; showVal(el); } });
      clearPreset(); applyLip(clip.lip); if (clip.blush) applyBlush(clip.blush); if (clip.brow) applyBrow(clip.brow); Curve.set(clip.curve || null); Blend.set(clip.blend || null); syncSoft(); applyAll(); Hist.commit();
    } else { // ảnh khác: ghi vào trạng thái của ảnh đó, áp dụng khi mở ảnh
      const it = items[i]; it.st = it.st || blankState();
      it.st = { ...it.st, v: it.st.v.map((val, k) => (keyOf(sliders[k]) in clip.v ? clip.v[keyOf(sliders[k])] : val)), lip: { ...clip.lip }, blush: clip.blush ? { ...clip.blush } : it.st.blush, brow: clip.brow ? { ...clip.brow } : it.st.brow, curve: clip.curve || null, blend: clip.blend || null, pre: null };
      it.hist = null;
    }
  }
  renderFilm(); // cập nhật dấu "Đã sửa"
  say(`Đã dán hiệu ứng cho ${targets.length} ảnh.`);
});
film.querySelector('[data-film="all"]').addEventListener('click', () => { items.forEach((it) => { it.sel = true; }); renderFilm(); });
film.querySelector('[data-film="none"]').addEventListener('click', () => { items.forEach((it) => { it.sel = false; }); renderFilm(); });

// tải tất cả: xử lý lần lượt từng ảnh rồi gói vào một tệp ZIP (kiểu STORE, tự viết, không cần thư viện)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [], now = new Date();
  const dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), len = f.data.length, crc = crc32(f.data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, tm, true); lh.setUint16(12, dt, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true); lh.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(lh.buffer), nm, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, tm, true); ch.setUint16(14, dt, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, len, true); ch.setUint32(24, len, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nm);
    off += 30 + nm.length + len;
  }
  const csize = central.reduce((a, p) => a + p.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
const download = (blob, name) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
let zipping = false;
film.querySelector('[data-film="zip"]').addEventListener('click', async () => {
  if (zipping || !items.length) return; zipping = true;
  saveCur(); const keep = cur, files = [], used = new Set();
  try {
    for (let i = 0; i < items.length; i++) {
      say(`Đang xử lý ảnh ${i + 1}/${items.length}…`);
      cur = i; await showItem(items[i]);
      const blob = await ed.toBlob('image/jpeg', 0.93); if (!blob) continue;
      let nm = `${items[i].name}-xuanhao.jpg`, n = 2; while (used.has(nm)) nm = `${items[i].name}-xuanhao-${n++}.jpg`; used.add(nm);
      files.push({ name: nm, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    download(makeZip(files), 'anh-xuanhao.zip');
    say(`Đã tải ${files.length} ảnh trong tệp ZIP.`);
  } catch (e) { say('Chưa tạo được tệp ZIP. Bạn thử lại nhé.', true); }
  cur = keep; await showItem(items[keep]); zipping = false;
});

fileIn.addEventListener('change', () => { addFiles([...fileIn.files]); fileIn.value = ''; });

// kéo thả ảnh vào khung (nhiều ảnh cùng lúc)
const stage = app; // thả ảnh vào ô màn đầu hoặc vào khung chỉnh đều được
['dragenter', 'dragover'].forEach((ev) => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.add('is-over'); }));
['dragleave', 'drop'].forEach((ev) => stage.addEventListener(ev, (e) => { e.preventDefault(); stage.classList.remove('is-over'); }));
stage.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));
addEventListener('paste', (e) => { // dán ảnh vừa chụp màn hình / chép từ web (Ctrl+V)
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
  if (files.length) { e.preventDefault(); addFiles(files); }
});

// thanh chỉnh: kéo = áp ngay; thả tay = lưu một bước lịch sử; bấm đúp = về mặc định
const applyOne = (s) => (s.dataset.f ? ed.setAuto({ [s.dataset.f]: +s.value }) : ed.set({ [s.dataset.k]: +s.value }));
sliders.forEach((s) => {
  s.addEventListener('input', () => { showVal(s); applyOne(s); if (preset) clearPreset(); });
  s.addEventListener('change', () => Hist.commit());
  s.addEventListener('dblclick', () => { s.value = zeroOf(s); showVal(s); applyOne(s); Hist.commit(); });
});

// xem vùng da đang được làm mịn (trắng = da)
const skinView = $('.ce-skinview');
skinView.addEventListener('click', () => { const on = skinView.getAttribute('aria-pressed') !== 'true'; skinView.setAttribute('aria-pressed', String(on)); ed.showMask(on); });

// ---------- hiệu ứng "phép thuật" khi kéo thanh: núm phát sáng + vài ngôi sao nhỏ toả ra nhẹ nhàng, mượt ----------
const calmFx = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PAL = ['#ffd27a', '#fff1c9', '#ffe3a1', '#ffc4de', '#d9c4ff', '#bdefff'];
const idle = []; // các thanh có hiệu ứng, để núm đã kéo thỉnh thoảng toả thêm một ngôi sao
panel.querySelectorAll('.ce-row').forEach((row) => {
  const inp = row.querySelector('input[type="range"]'); if (!inp) return;
  const fx = document.createElement('i'); fx.className = 'ce-fx'; fx.setAttribute('aria-hidden', 'true'); row.append(fx);
  if (!inp.title) inp.title = 'Bấm đúp để đưa thanh này về mặc định';
  const en = document.createElement('i'); en.className = 'ce-energy'; en.setAttribute('aria-hidden', 'true'); row.insertBefore(en, inp); // dòng năng lượng chảy trong phần đã kéo
  let lastT = 0, lastV = +inp.value, alive = 0;
  const thumbX = () => 9 + (inp.clientWidth - 18) * ((+inp.value - +inp.min) / (+inp.max - +inp.min)); // tâm núm (núm rộng 18px)
  const star = (x, far = 1) => { // một ngôi sao: hiện dần, trôi nhẹ ra xa theo hướng ngẫu nhiên, xoay chậm, mờ dần
    if (alive > 60) return; alive++;
    const e = document.createElement('i'); e.className = 'ce-spark';
    const s = 7 + Math.random() * 10, ang = Math.random() * Math.PI * 2, r = (16 + Math.random() * 26) * far, rot = (Math.random() - 0.5) * 140;
    const dx = Math.cos(ang) * r, dy = Math.sin(ang) * r - 8;
    e.style.cssText = `left:${x}px;top:14px;width:${s}px;height:${s}px;color:${PAL[(Math.random() * PAL.length) | 0]}`;
    fx.append(e);
    e.animate([
      { transform: 'translate(-50%, -50%) scale(0) rotate(0deg)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.4}px), calc(-50% + ${dy * 0.4}px)) scale(1) rotate(${rot * 0.4}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 1000, easing: 'cubic-bezier(.3,.1,.2,1)' }).onfinish = () => { e.remove(); alive--; };
  };
  const ring = (x, big = true, delay = 0) => { // vòng sáng toả ra từ núm
    const r = document.createElement('i'); r.className = 'ce-ring'; r.style.left = x + 'px'; fx.append(r);
    r.animate([{ transform: 'scale(.3)', opacity: 0.95 }, { transform: `scale(${big ? 4 : 2.4})`, opacity: 0 }], { duration: big ? 900 : 650, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => r.remove();
  };
  inp.addEventListener('input', () => {
    if (calmFx) return;
    const now = performance.now(), v = +inp.value, speed = Math.abs(v - lastV) / (+inp.max - +inp.min); lastV = v;
    if (now - lastT < 40) return; lastT = now; // đều tay: ~25 lần/giây
    const x = thumbX(), n = 2 + (speed > 0.012 ? 1 : 0) + (speed > 0.035 ? 1 : 0); // kéo nhanh thì nhiều sao hơn
    for (let i = 0; i < n; i++) star(x + (Math.random() - 0.5) * 8);
  });
  inp.addEventListener('pointerdown', (e) => {
    row.classList.add('is-drag');
    if (calmFx) return;
    // lúc bấm, giá trị thanh CHƯA kịp đổi → lấy đúng điểm ngón tay/chuột bấm vào, không lấy vị trí núm cũ
    const r = inp.getBoundingClientRect(), x = Math.min(r.width - 9, Math.max(9, e.clientX - r.left));
    ring(x, true); ring(x, true, 140); // hai vòng tròn lớn toả ra liên tiếp
    for (let i = 0; i < 8; i++) star(x, 1.4);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((ev) => inp.addEventListener(ev, () => {
    if (!row.classList.contains('is-drag')) return;
    row.classList.remove('is-drag');
    if (calmFx) return;
    // kéo xong: đầu thanh toả một chùm sao lấp lánh, ra dần trong ~0,7 giây
    const x = thumbX(); ring(x, false);
    for (let i = 0; i < 14; i++) setTimeout(() => star(thumbX(), 1.3 + Math.random() * 0.6), i * 50);
  }));
  idle.push({ row, star, thumbX });
});
// núm đã kéo (is-lit) vẫn lấp lánh: thỉnh thoảng toả một ngôi sao tại điểm đó (chỉ thanh đang nhìn thấy, tab đang mở)
if (!calmFx) setInterval(() => {
  if (document.hidden) return;
  for (const r of idle) if (r.row.classList.contains('is-lit') && !r.row.classList.contains('is-drag') && r.row.offsetParent) { r.star(r.thumbX()); if (Math.random() < 0.5) r.star(r.thumbX()); }
}, 600);

document.querySelectorAll('.ce-reset').forEach((b) => b.addEventListener('click', () => { zero(); ed.clearWarp(); ed.setHeals([]); ed.setMkStrokes([]); Crop.set(null); Curve.set(null); Blend.set(null); markSecs(); syncLiq(); Hist.commit(); })); // đặt lại tất cả (vẫn hoàn tác được)
$('.ce-greset').addEventListener('click', () => { // chỉ đưa các thanh của nhóm đang mở về mặc định
  if (curG.dataset.g === 'quick') clearPreset();
  if (curG.dataset.g === 'makeup') ed.setMkStrokes([]);
  if (curG.dataset.g === 'curve') Curve.set(null);
  if (curG.dataset.g === 'blend') { Blend.set(null); Curve.setMaster(null); }
  if (curG.dataset.g === 'crop') { Crop.set(null); }
  curG.querySelectorAll('input[data-k], input[data-f]').forEach((s) => { s.value = zeroOf(s); showVal(s); });
  applyAll(); Hist.commit();
});

// xem ảnh gốc: giữ chuột/ngón tay trên ảnh (xử lý trong khối zoom) hoặc giữ phím \ (như Lightroom)
const peek = (on) => { if (!imgOn) return; ed.showOriginal(on); tag.hidden = !on; };
addEventListener('keydown', (e) => { if (e.key === '\\' && !e.repeat && document.activeElement?.type !== 'text') peek(true); });
addEventListener('keyup', (e) => { if (e.key === '\\') peek(false); });

// tải ảnh đang mở về (JPG, giữ kích thước đang chỉnh)
$('.ce-save').addEventListener('click', async () => {
  const blob = await ed.toBlob('image/jpeg', 0.93);
  if (!blob) { say('Chưa lưu được ảnh. Bạn thử lại nhé.', true); return; }
  download(blob, `${fileName}-xuanhao.jpg`);
  say('Đã lưu ảnh về máy.');
});

// ---------- Nền "phép thuật": sao lấp lánh trôi lên rất chậm, thỉnh thoảng một vệt sao băng ----------
(() => {
  const cv = $('.ce-stars'); if (!cv) return;
  const cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['255,246,228', '255,246,228', '255,246,228', '255,214,140', '206,186,255', '255,190,220'];
  let W = 0, H = 0, stars = [], shoot = null;
  const init = () => {
    const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round(W * H / 7000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.3, p: Math.random() * 6.3, s: 0.5 + Math.random() * 1.6, c: COLORS[(Math.random() * COLORS.length) | 0], v: Math.random() * 0.05 + 0.01 }));
  };
  const draw = (t) => {
    cx.clearRect(0, 0, W, H);
    for (const st of stars) {
      const a = 0.2 + 0.8 * Math.abs(Math.sin(st.p + (t / 1000) * st.s));
      cx.fillStyle = `rgba(${st.c},${a})`; cx.beginPath(); cx.arc(st.x, st.y, st.r, 0, 6.283); cx.fill();
      if (st.r > 1.15 && a > 0.8) { // sao to đang sáng: thêm tia chữ thập
        const l = st.r * 5 * a; cx.strokeStyle = `rgba(${st.c},${(a - 0.8) * 3})`; cx.lineWidth = 0.6;
        cx.beginPath(); cx.moveTo(st.x - l, st.y); cx.lineTo(st.x + l, st.y); cx.moveTo(st.x, st.y - l); cx.lineTo(st.x, st.y + l); cx.stroke();
      }
      if (!calm) { st.y -= st.v; if (st.y < -3) { st.y = H + 3; st.x = Math.random() * W; } }
    }
    if (calm) return;
    if (!shoot && Math.random() < 0.004) shoot = { x: W * (0.1 + Math.random() * 0.7), y: H * Math.random() * 0.35, k: 0 };
    if (shoot) {
      shoot.k += 0.022; const k = shoot.k, len = 140, dx = 7 * k * 60, x = shoot.x + dx, y = shoot.y + dx * 0.42;
      const g = cx.createLinearGradient(x - len, y - len * 0.42, x, y); const al = Math.sin(Math.min(1, k) * Math.PI);
      g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(1, `rgba(255,246,228,${al})`);
      cx.strokeStyle = g; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(x - len, y - len * 0.42); cx.lineTo(x, y); cx.stroke();
      if (k >= 1) shoot = null;
    }
  };
  const loop = (t) => { if (!document.hidden && !app.classList.contains('is-edit')) draw(t); requestAnimationFrame(loop); }; // trong khung chỉnh nền trung tính, sao nghỉ
  init(); addEventListener('resize', () => { init(); if (calm) draw(0); });
  if (calm) draw(0); else requestAnimationFrame(loop);
})();
