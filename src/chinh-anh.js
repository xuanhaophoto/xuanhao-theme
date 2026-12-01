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
import { initTour } from './core/tour.js';

const shell = initPfShell();

const $ = (s) => document.querySelector(s);
const drop = $('.ce-drop'), view = $('.ce-view'), canvas = $('.ce-canvas'), tag = $('.ce-tag'), app = $('.ce-app');
const fileIn = $('#ce-file'), msg = $('.ce-msg'), actions = $('.ce-actions'), panel = $('.ce-panel'), zoomRow = $('.ce-zoom'), bar2 = $('.ce-bar2');
const sliders = [...panel.querySelectorAll('input[data-k], input[data-f]')]; // data-k: tham số shader · data-f: chỉnh khuôn mặt tự động
const quickUI = [...panel.querySelectorAll('.ce-preset, .ce-auto, .ce-mbtn, [data-p], .ce-skinview, .ce-healbtn, [data-hs]')]; // Làm đẹp nhanh + xem vùng da
const lipBtns = [...panel.querySelectorAll('[data-lip]')]; // 3 màu son gợi ý
const bloomBtns = [...panel.querySelectorAll('[data-bloom]')], customBloom = $('#ce-bloomcustom'); // màu Glow bông: 5 màu gợi ý + tự chọn
const blushBtns = [...panel.querySelectorAll('[data-blush]')], customBlush = $('#ce-blushcustom'); // 3 màu má gợi ý + tự chọn
const browBtns = [...panel.querySelectorAll('[data-brow]')], customBrow = $('#ce-browcustom'); // 3 màu chân mày gợi ý + tự chọn
const customLip = $('#ce-lipcustom'), undoB = $('[data-h="undo"]'), redoB = $('[data-h="redo"]');
const MAX_MB = 40;
let mkReady = false; // thẻ trang điểm đã dựng xong (markSecs dùng được)
let fileName = 'anh', hasFaces = false, loadId = 0, imgOn = false, coReset = () => {};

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
const nav = { hist: false }; // đang Hoàn tác / Làm lại: giữ nguyên khung zoom, chỉ trả hiệu ứng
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
  bloomBtns.forEach((b) => { b.disabled = !imgOn; }); customBloom.disabled = !imgOn; customBloom.closest('.ce-custom').classList.toggle('is-disabled', customBloom.disabled);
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
    const m = innerWidth > 900 ? 16 : 8; // chừa lề nhỏ khi ảnh "vừa khung"; phóng to thì ảnh bung hết khung làm việc (stage không còn padding)
    const s = Math.min(Math.max(1, W() - 2 * m) / canvas.width, Math.max(1, H() - 2 * m) / canvas.height);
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
  const api = { fit() { zt = null; size(); z = 1; x = 0; y = 0; apply(); }, at, hook: (f) => hooks.push(f), get z() { return z; }, get x() { return x; }, get y() { return y; }, get dw() { return dw; }, get dh() { return dh; }, W, H };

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
    // mượt: mỗi nấc lăn chỉ đổi mục tiêu (~×1,13/nấc, trước ×1,23), ảnh trượt dần tới mục tiêu mỗi khung hình quanh điểm con trỏ; lăn liên tục thì mục tiêu cộng dồn
    [zx, zy] = rel(e); zt = Math.min(maxZ(), Math.max(1, (zt ?? z) * Math.exp(-d * (pinch ? 0.01 : 0.0013))));
    if (!zraf) zraf = requestAnimationFrame(zstep);
  }, { passive: false });
  let zt = null, zx = 0, zy = 0, zraf = 0, zlast = 0;
  const zstep = (now) => { // trượt theo THỜI GIAN (hằng số ~110 ms): máy 60Hz hay 240Hz đều mượt như nhau
    zraf = 0; if (zt == null) return;
    const dt = Math.min(64, zlast ? now - zlast : 16); zlast = now;
    const r = Math.log(zt / z);
    if (Math.abs(r) < 0.0008) { at(zx, zy, zt); zt = null; zlast = 0; return; }
    at(zx, zy, z * Math.exp(r * (1 - Math.exp(-dt / 110)))); zraf = requestAnimationFrame(zstep);
  };
  const zcancel = () => { zt = null; zlast = 0; };
  view.addEventListener('pointerdown', zcancel);
  zoomRow.addEventListener('click', zcancel, true);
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
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; fsBtn.setAttribute('aria-pressed', String(on)); fsBtn.querySelector('span').textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình'; });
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
const CTCH = ['hi', 'sh', 'hs']; // cọ đánh khối (sửa thẳng vào khối tự động)
const Brush = (() => {
  const ring = $('.ce-brushring');
  let on = false, ch = null, mode = 'add', size = 44, soft = 0.5, sec = null; // soft: Độ mềm cọ 0 (mép sắc) → 1 (mép rất mềm)
  const nr = () => size / 2 / (Z.dw * Z.z) * (ed.crop ? ed.crop[2] : 1); // bán kính theo bề rộng ảnh gốc (vòng trên màn hình giữ nguyên cỡ dù zoom)
  const pt = (e) => { const r = view.getBoundingClientRect(); return toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]); };
  const halo = document.createElement('i'); halo.className = 'ce-brushsoft'; ring.append(halo); // vòng ngoài = phạm vi độ toả (độ mềm): mềm 100 → toả rộng gấp đôi vòng cọ
  let lx = null, ly = null, inside = false, pin = false, tmr = 0;
  const place = (e) => { lx = e.clientX; ly = e.clientY; const r = view.getBoundingClientRect(); ring.style.width = ring.style.height = size + 'px'; ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`; ring.classList.toggle('is-erase', mode === 'erase');
    const k = 1 + soft, d = size * k; halo.style.cssText = `width:${d}px;height:${d}px;margin:${-(d - size) / 2 - 1.5}px 0 0 ${-(d - size) / 2 - 1.5}px;--in:${(100 / k).toFixed(1)}%;opacity:${soft < 0.02 ? 0 : 1}`; };
  const refresh = () => { if (!on) return; const r = view.getBoundingClientRect(); place({ clientX: lx ?? r.left + r.width / 2, clientY: ly ?? r.top + r.height / 2 }); };
  const peek = () => { // chỉnh Cỡ cọ / Độ mềm: hiện vòng cọ tại chỗ (hoặc giữa ảnh) để thấy ngay, rồi tự ẩn nếu chuột không ở trên ảnh
    if (!on) return; refresh(); ring.hidden = false; clearTimeout(tmr); tmr = setTimeout(() => { if (!inside && !pin) ring.hidden = true; }, 1600); };
  let lastPaint = 'hi'; // cọ đánh khối vừa dùng (sáng/tối) → nút Xoá và phím X xoá đúng loại đó
  const ui = () => panel.querySelectorAll('.ce-mkb').forEach((b) => {
    b.querySelectorAll('[data-x]').forEach((x) => { x.dataset.ch = lastPaint; x.textContent = lastPaint === 'sh' ? 'Xoá vùng tối' : 'Xoá vùng sáng'; });
    const mine = on && b.closest('.ce-sec') === sec;
    b.classList.toggle('is-on', mine);
    b.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(mine && x.dataset.m === mode && (!x.dataset.ch || x.dataset.ch === ch))));
    b.querySelectorAll('.ce-mkb__size').forEach((r) => { r.hidden = !mine && !b.classList.contains('ce-mkb--keep'); }); // thẻ Đánh khối luôn hiện Cỡ cọ + Độ mềm cọ
  });
  const api = {
    get on() { return on; },
    get mode() { return mode; },
    get lastPaint() { return lastPaint; },
    set(v, o = {}) {
      document.querySelector('.ce-ctview')?.setAttribute('aria-pressed', 'false'); // bật/tắt cọ thì thôi chế độ xem mặt nạ 2 màu
      on = !!v && !!o.ch; if (on) { ch = o.ch; mode = o.mode || mode; sec = o.sec || sec; api.fresh = false; if (ch === 'hi' || ch === 'sh') lastPaint = ch; } else { sec = null; api.onOff?.(); }
      ed?.setMkView(on && !CTCH.includes(ch) ? ch : null); // đánh khối: KHÔNG tự hiện mặt nạ, chỉ hiện khi bấm "Xem vùng đã đánh khối"
      view.classList.toggle('is-brush', on || Heal.on); if (!on && !Heal.on) ring.hidden = true;
      ui();
    },
    setSize(v) { size = v; peek(); },
    setSoft(v) { soft = v; peek(); },
    hover(e) { if (on && e.pointerType !== 'touch') { inside = true; ring.hidden = false; place(e); } },
    leave() { inside = false; if (!pin) ring.hidden = true; },
    pin(v, e) { pin = v; if (v && on) { if (e) place(e); ring.hidden = false; } else if (!inside) ring.hidden = true; }, // bảng chuột phải đang mở: giữ vòng cọ hiện
    down(e) { ed.setMkView(null); place(e); ed.mkBegin(ch, mode + '|' + soft, nr()); ed.mkPoint(...pt(e)); }, // đang tô: ẩn vùng hồng, thấy KẾT QUẢ ngay; thả tay mới hiện lại vùng chọn // độ mềm lưu kèm nét cọ (Hoàn tác dựng lại đúng)
    move(e) { place(e); ed.mkPoint(...pt(e)); },
    up() { ed.mkEnd(); if (on && !CTCH.includes(ch)) ed.setMkView(ch); api.fresh = true; Hist.commit(); markSecs(); },
    get ch() { return ch; },
    get sec() { return sec; },
    fresh: false, // vừa tô xong một nét trong lần bật cọ này → Esc huỷ được nét đó
    onOff: null,
  };
  return api;
})();
// Trang điểm: mỗi phần (Môi, Răng, Mắt, Chân mày, Má hồng) là một thẻ đóng/mở — chỉ mở một thẻ một lúc, vào lần đầu mở sẵn Môi
const MKSEC = { skin: [], contour: ['hi', 'sh', 'hs'], lip: ['lip'], teeth: ['teeth'], eye: ['lid', 'sclera'], brow: ['brow'], blush: ['blush'], fshape: [], feyenose: [], fmouth: [], skinsm: [], skinfix: [], skinwhite: [], skinform: [], skinarea: [], lwb: [], llight: [], ldetail: [], lbloom: [] }; // phần → vùng cọ (thẻ khuôn mặt không có cọ → rỗng)
const mkSecs = [...panel.querySelectorAll('.ce-group[data-g="makeup"] .ce-sec[data-sec], .ce-group[data-g="skin"] .ce-sec[data-sec], .ce-group[data-g="face"] .ce-sec[data-sec], .ce-group[data-g="light"] .ce-sec[data-sec], .ce-group[data-g="detail"] .ce-sec[data-sec]')];
const isFirst = (sec) => { const g = sec.closest('.ce-group'); return (g.querySelector('.ce-sec[data-sec="llight"]') || g.querySelector('.ce-sec[data-sec]')) === sec; }; // thẻ đầu mỗi nhóm mở sẵn
function soloOpen(sec) { // mở thẻ này, đóng các thẻ khác CÙNG nhóm
  const open = !sec.classList.contains('is-open'), grp = sec.closest('.ce-group');
  mkSecs.filter((o) => o.closest('.ce-group') === grp).forEach((o) => { const v = o === sec && open; o.classList.toggle('is-open', v); o.querySelector('.ce-sec__h').setAttribute('aria-expanded', String(v)); });
  if (Brush.on) Brush.set(false);
}
function mkHead(sec) { // dựng thẻ gập: tiêu đề bấm mở/đóng, phần còn lại vào thân thẻ
  const t = sec.querySelector('.ce-sec__t'), body = document.createElement('div'); body.className = 'ce-sec__body';
  while (t.nextSibling) body.append(t.nextSibling);
  const h = document.createElement('button'); h.type = 'button'; h.className = 'ce-sec__h'; h.setAttribute('aria-expanded', String(isFirst(sec)));
  h.append(t); h.insertAdjacentHTML('beforeend', '<i class="ce-sec__dot" title="Phần này đã chỉnh"></i><i class="ce-chev" aria-hidden="true"></i>');
  sec.append(h, body); sec.classList.toggle('is-open', isFirst(sec)); h.addEventListener('click', () => soloOpen(sec));
  return body;
}
const MKMAIN = { lip: 'lips', teeth: 'teeth', sclera: 'eyes', lid: 'lid', brow: 'brow', blush: 'blush' }; // vùng cọ → thanh chính (thanh = 0 thì tô xong ảnh không đổi)
function turnOnMain(ch) { // thanh chính đang 0 thì bật ở mức vừa để thấy nét cọ ngay
  const k = MKMAIN[ch], sl = k && $('#ce-' + k); if (!sl || +sl.value !== 0) return null;
  sl.value = 0.5; sl.dispatchEvent(new Event('input', { bubbles: true })); return sl.closest('.ce-row')?.querySelector('label')?.textContent || k;
}
function buildContour(sec) { // thẻ Đánh khối: gợi ý tự động + cọ đánh sáng / đánh tối / xoá nét
  const body = mkHead(sec);
  body.insertAdjacentHTML('afterbegin', '<div class="ce-mkb ce-mkb--auto"><button type="button" class="ce-auto ce-auto--sc ce-mkb__auto" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg>Gợi ý khối tự động</button></div>');
  body.insertAdjacentHTML('beforeend', `<div class="ce-mkb ce-mkb--keep">
    <p class="ce-mkb__t">Sửa khối bằng cọ</p>
    <div class="ce-mkb__btns"><button type="button" class="ce-mkb__b" data-m="add" data-ch="hi" aria-pressed="false" disabled>Đánh sáng</button><button type="button" class="ce-mkb__b" data-m="add" data-ch="sh" aria-pressed="false" disabled>Đánh tối</button><button type="button" class="ce-mkb__b ce-mkb__b--wide" data-m="erase" data-ch="hi" data-x aria-pressed="false" disabled>Xoá vùng sáng</button></div>
    <div class="ce-row ce-mkb__size"><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="160" step="1" value="44" disabled /></div>
    <div class="ce-row ce-mkb__size"><label>Độ mềm cọ</label><output>50</output><input class="ce-mkb__soft" type="range" min="0" max="100" step="1" value="50" disabled /></div>
  </div>`);
  body.insertAdjacentHTML('beforeend', '<div class="ce-mkb ce-mkb--view"><button type="button" class="ce-mkb__b ce-ctview" aria-pressed="false" disabled>Xem vùng đã đánh khối</button><p class="ce-mkb__legend"><i style="--c:#ffc740"></i>Chỗ sáng <i style="--c:#4073ff"></i>Chỗ tối</p></div>');
  const box = body.querySelector('.ce-mkb:not(.ce-mkb--auto):not(.ce-mkb--view)');
  box.insertAdjacentHTML('beforeend', '<p class="ce-mkb__t ce-mkb__t2">Mask nét cọ (riêng)</p>');
  for (const k of ['sculptHand', 'sculptHandSoft', 'handLi', 'handDa']) box.append(body.querySelector('#ce-' + k).closest('.ce-row')); // 2 thanh của mask thứ hai nằm cạnh cọ
  const ctBtn = body.querySelector('.ce-ctview');
  ctBtn.addEventListener('click', () => { // mặt nạ 2 màu: vàng = sáng, xanh = tối (nhìn rõ chỗ nào đã đánh khối)
    const on = ctBtn.getAttribute('aria-pressed') !== 'true'; Brush.set(false); ed.setMkView(on ? 'ct' : null); ctBtn.setAttribute('aria-pressed', String(on));
    say(on ? 'Vàng là chỗ được đánh sáng, xanh là chỗ được đánh tối. Bấm lại để xem ảnh bình thường.' : '');
  });
  groupHooks.push((g) => { if (ctBtn.getAttribute('aria-pressed') === 'true' && g !== sec.closest('.ce-group')) { ed.setMkView(null); ctBtn.setAttribute('aria-pressed', 'false'); } });
  body.querySelector('.ce-mkb__auto').addEventListener('click', () => {
    for (const [k, v] of [['sculpt', 0.4], ['sculptSoft', 0.6]]) { const sl = $('#ce-' + k); sl.value = v; sl.dispatchEvent(new Event('input', { bubbles: true })); }
    Hist.commit(); say('Máy đã gợi ý khối sáng tối theo khuôn mặt. Khối tự động chỉnh bằng "Độ mạnh / Độ toả / Độ sáng / Độ tối của khối"; nét cọ đánh thêm có 4 thanh riêng (mask thứ hai).');
  });
  box.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.ch, er = b.dataset.m === 'erase', again = Brush.on && Brush.ch === c && b.getAttribute('aria-pressed') === 'true';
    if (again) { Brush.set(false); say(''); return; }
    Heal.set(false); Pick.off(); const sl = $('#ce-sculptHand'), lit = !er && +sl.value === 0; if (lit) { sl.value = 0.5; sl.dispatchEvent(new Event('input', { bubbles: true })); } // Mức khối đang 0 thì nét cọ không hiện → bật 50%
    Brush.set(true, { ch: c, mode: b.dataset.m, sec });
    if (lit) { say('Thanh "Độ mạnh nét cọ" đang ở 0 nên em tự đặt 50% để anh thấy nét cọ. Cọ sửa thẳng vào khối sáng tối nên cũng mềm như khối tự động.'); return; }
    if (er) { say(`Tô lên chỗ muốn xoá bớt vùng ${c === 'sh' ? 'tối' : 'sáng'} (cả khối tự động lẫn nét cọ). Bấm X để quay lại đánh.`); return; }
    say(c === 'hi' ? 'Tô lên chỗ muốn sáng (sống mũi, trán, gò má, cằm). Vùng hồng là chỗ đã đánh. Chuột phải để chỉnh cỡ cọ và độ mềm.' : c === 'sh' ? 'Tô lên chỗ muốn tối (hai bên mũi, hõm má, viền hàm). Chuột phải để chỉnh cỡ cọ và độ mềm.' : 'Tô lên chỗ đã đánh khối muốn xoá bớt (xoá cả sáng lẫn tối).');
  }));
  const sz = box.querySelector('input'), sf = box.querySelector('.ce-mkb__soft'); paint(sz); paint(sf);
  sz.addEventListener('input', () => { Brush.setSize(+sz.value); sz.parentElement.querySelector('output').textContent = sz.value; paint(sz); });
  sf.addEventListener('input', () => { Brush.setSoft(+sf.value / 100); sf.parentElement.querySelector('output').textContent = sf.value; paint(sf); });
}
function buildSkin() { // nhóm Làn da: nút Tự động ở ĐẦU, 5 phần mở sẵn (Làm mịn · Đều màu & sửa lỗi · Sáng & trắng · Khối · Vùng da), nút Xem vùng da + mẹo nằm trong phần cuối
  const g = panel.querySelector('.ce-group[data-g="skin"]'), secs = g.querySelectorAll('.ce-sec'), body = g;
  for (const el of [g.querySelector('.ce-skinview'), g.querySelector('.ce-tip')]) if (el) (secs[secs.length - 1].querySelector('.ce-sec__body') || secs[secs.length - 1]).append(el);
  secs[0].insertAdjacentHTML('beforebegin', '<div class="ce-mkb ce-mkb--auto"><button type="button" class="ce-auto ce-auto--sc ce-skinauto" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg>Tự động làm đẹp da</button></div>');
  body.querySelector('.ce-skinauto').addEventListener('click', () => { // đo da (độ sần, độ đỏ) rồi đặt các thanh da: mịn nền nhưng GIỮ hạt da, không bệch
    if (!imgOn) return;
    const A = analyze(), rough = Math.min(1, Math.max(0, (A.tex - 0.02) / 0.05)), redness = A.skinCr != null ? Math.min(1, Math.max(0, (A.red - A.skinCr - 0.005) / 0.03)) : 0.3;
    const v = { skin: 0.4 + rough * 0.25, keep: 0.6 + (1 - rough) * 0.1, skinDet: 0.12, even: 0.18 + rough * 0.12, redu: 0.1 + redness * 0.3, glow: 0.03, blem: 0.25 + rough * 0.3, tone: 0.2 + rough * 0.2, shine: 0.15 }; // da sần → mịn nhiều hơn; da mịn sẵn → giữ kết cấu nhiều hơn; luôn kèm làm nét hạt da
    for (const [k, val] of Object.entries(v)) { const sl = $('#ce-' + k); sl.value = val; showVal(sl); }
    clearPreset(); applyAll(); Hist.commit();
    say(`Đã làm đẹp da: ${rough > 0.5 ? 'da hơi sần nên làm mịn kỹ hơn' : 'da khá mịn nên làm nhẹ'}${redness > 0.4 ? ', giảm bớt đỏ' : ''}, giữ hạt da và làm nét lại. Không ưng thì bấm Hoàn tác hoặc chỉnh từng thanh.`);
  });
}
mkSecs.forEach((sec, k) => {
  if (sec.dataset.sec === 'contour') { buildContour(sec); return; }
  if (!MKSEC[sec.dataset.sec].length) { mkHead(sec); return; } // thẻ thanh trượt thuần (Dáng mặt, Mắt & mũi, Miệng & môi): chỉ gập/mở
  const t = sec.querySelector('.ce-sec__t'), body = document.createElement('div'); body.className = 'ce-sec__body';
  while (t.nextSibling) body.append(t.nextSibling);
  const h = document.createElement('button'); h.type = 'button'; h.className = 'ce-sec__h'; h.setAttribute('aria-expanded', String(isFirst(sec)));
  h.append(t); h.insertAdjacentHTML('beforeend', '<i class="ce-sec__dot" title="Phần này đã chỉnh"></i><i class="ce-chev" aria-hidden="true"></i>');
  sec.append(h, body); sec.classList.toggle('is-open', isFirst(sec));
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
    Heal.set(false); Pick.off(); const turned = b.dataset.m === 'add' ? turnOnMain(tgt()) : null; Brush.set(true, { ch: tgt(), mode: b.dataset.m, sec });
    if (turned) { say(`Thanh "${turned}" đang ở 0 nên em tự đặt 50% để anh thấy nét cọ. Chỉnh lại thanh đó nếu cần.`); return; }
    say(b.dataset.m === 'add' ? 'Tô lên chỗ còn thiếu (vùng hồng là vùng đang được áp). Phóng to ảnh để tô chính xác hơn; giữ Space để kéo ảnh.' : 'Tô lên chỗ bị lem ra ngoài để xoá bớt. Phóng to ảnh để xoá chính xác hơn.');
  }));
  box.querySelectorAll('.ce-mkb__tg button').forEach((b) => b.addEventListener('click', () => {
    box.querySelectorAll('.ce-mkb__tg button').forEach((o) => o.classList.toggle('is-on', o === b));
    if (Brush.on && sec.contains(box) && box.classList.contains('is-on')) Brush.set(true, { ch: b.dataset.t, sec });
  }));
  const sz = box.querySelector('input'), sf = box.querySelector('.ce-mkb__soft'); paint(sz); paint(sf);
  sz.addEventListener('input', () => { Brush.setSize(+sz.value); sz.parentElement.querySelector('output').textContent = sz.value; paint(sz); });
  sf.addEventListener('input', () => { Brush.setSoft(+sf.value / 100); sf.parentElement.querySelector('output').textContent = sf.value; paint(sf); });
  h.addEventListener('click', () => soloOpen(sec)); // mở thẻ này, đóng các thẻ khác cùng nhóm
});
buildSkin();
mkReady = true;
// chấm sáng cạnh tên phần đã chỉnh (thanh lệch mặc định hoặc đã sửa vùng bằng cọ)
function markSecs() {
  const strokes = ed?.mkStrokes || [];
  mkSecs.forEach((sec) => {
    const ed1 = [...sec.querySelectorAll('input[data-k], input[data-f]')].some((x) => Math.abs(+x.value - zeroOf(x)) > 1e-6) || strokes.some((st) => MKSEC[sec.dataset.sec].includes(st[0]));
    sec.classList.toggle('is-edited', ed1);
  });
}
groupHooks.push((g) => { if (Brush.on && g !== Brush.sec?.closest('.ce-group')) { Brush.set(false); say(''); } });
view.addEventListener('pointerleave', () => { Brush.leave(); });
// ---------- Bảng nhỏ chuột phải khi đang dùng cọ: Cỡ cọ + Độ mềm cọ ngay tại con trỏ. Enter / Esc / bấm ra ngoài để đóng ----------
const BrushPop = (() => {
  const el = document.createElement('div'); el.className = 'ce-brushpop'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Cỡ cọ và độ mềm cọ');
  el.innerHTML = '<div class="ce-row"><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="160" step="1" value="44" /></div><div class="ce-row"><label>Độ mềm cọ</label><output>50</output><input type="range" min="0" max="100" step="1" value="50" /></div><p>Enter hoặc bấm ra ngoài để đóng</p>';
  view.append(el);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'dblclick', 'wheel', 'contextmenu']) el.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); }); // thao tác trong bảng không được tô lên ảnh
  const ins = el.querySelectorAll('input'), outs = el.querySelectorAll('output');
  const mine = () => [Brush.sec?.querySelector('.ce-mkb__size input:not(.ce-mkb__soft)'), Brush.sec?.querySelector('.ce-mkb__soft')]; // thanh cỡ cọ / độ mềm của thẻ đang dùng (giữ hai nơi khớp nhau)
  ins.forEach((inp, i) => inp.addEventListener('input', () => {
    outs[i].textContent = inp.value; paint(inp); inp.closest('.ce-row').classList.add('is-lit');
    const t = mine()[i]; if (t) { t.value = inp.value; t.dispatchEvent(new Event('input', { bubbles: true })); }
  }));
  const api = {
    get hidden() { return el.hidden; },
    open(e) {
      mine().forEach((t, i) => { if (t) { ins[i].value = t.value; outs[i].textContent = t.value; } paint(ins[i]); });
      el.hidden = false; Brush.pin(true, e); const r = view.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = Math.max(6, Math.min(r.width - w - 6, e.clientX - r.left + 10)) + 'px'; el.style.top = Math.max(6, Math.min(r.height - h - 6, e.clientY - r.top + 10)) + 'px';
    },
    close() { el.hidden = true; Brush.pin(false); },
  };
  Brush.onOff = api.close;
  view.addEventListener('contextmenu', (e) => { if (!Brush.on) return; e.preventDefault(); api.open(e); });
  document.addEventListener('pointerdown', (e) => { if (el.hidden || el.contains(e.target)) return; api.close(); if (view.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true); // bấm ra ngoài: đóng bảng (bấm trên ảnh thì chỉ đóng, chưa tô)
  return api;
})();
addEventListener('keydown', (e) => { // Enter = xong, tắt cọ (nét đã áp từ lúc thả tay) · Esc = huỷ nét vừa tô · cả hai đóng bảng chuột phải trước
  if (!Brush.on || view.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = document.activeElement, typing = /^(TEXTAREA|SELECT)$/.test(t?.tagName) || (t?.tagName === 'INPUT' && t.type !== 'range');
  if (typing) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!BrushPop.hidden) BrushPop.close(); else { Brush.set(false); say('Xong. Bấm lại nút cọ nếu muốn tô tiếp.'); } }
  else if ((e.key === 'x' || e.key === 'X') && Brush.sec) { // X: đổi qua lại giữa ĐÁNH (tô) và XOÁ
    e.preventDefault(); e.stopPropagation(); const bs = [...Brush.sec.querySelectorAll('.ce-mkb__b[data-m]')];
    if (bs.some((b) => 'x' in b.dataset)) { // thẻ Đánh khối: Đánh sáng ↔ Xoá vùng sáng · Đánh tối ↔ Xoá vùng tối
      const k = Brush.lastPaint, to = Brush.mode === 'erase' ? 'add' : 'erase'; Brush.set(true, { ch: k, mode: to, sec: Brush.sec });
      say(to === 'erase' ? `Đang XOÁ vùng ${k === 'sh' ? 'tối' : 'sáng'}. Bấm X để đánh lại.` : `Đang ĐÁNH ${k === 'sh' ? 'TỐI' : 'SÁNG'}. Bấm X để xoá.`); return;
    } else (bs.find((b) => b.getAttribute('aria-pressed') !== 'true' && b.dataset.m))?.click(); // cọ trang điểm: Tô thêm ↔ Xoá bớt
    say(''); }
  else if (e.key === 'Escape') { if (!BrushPop.hidden) { e.preventDefault(); BrushPop.close(); } else if (Brush.fresh) { e.preventDefault(); Brush.fresh = false; undoB.click(); say('Đã huỷ nét vừa tô.'); } }
}, true);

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

// ---------- Màu Glow bông: 5 màu gợi ý + tự chọn (cách làm giống màu má) ----------
const bloomState = { hex: bloomBtns[0].dataset.bloom, custom: false };
const applyBloom = (st) => {
  Object.assign(bloomState, st);
  ed.setBloomColor(hexRgb(bloomState.hex), 0.7);
  bloomBtns.forEach((b) => b.classList.toggle('is-on', !bloomState.custom && b.dataset.bloom === bloomState.hex));
  const cu = customBloom.closest('.ce-custom'); cu.classList.toggle('is-on', bloomState.custom);
  if (bloomState.custom) { customBloom.value = bloomState.hex; cu.querySelector('.ce-custom__hex').textContent = bloomState.hex.toUpperCase(); customBloom.parentElement.style.setProperty('--cc', bloomState.hex); }
};
const bloomOn = () => { const b = $('#ce-bloom'); if (!+b.value) { b.value = 0.5; showVal(b); ed.set({ bloom: 0.5 }); } };
if (ed) ed.setBloomColor(hexRgb(bloomState.hex), 0.7);
bloomBtns.forEach((b) => b.addEventListener('click', () => { applyBloom({ hex: b.dataset.bloom, custom: false }); bloomOn(); Hist.commit(); }));
customBloom.addEventListener('input', () => { applyBloom({ hex: customBloom.value, custom: true }); bloomOn(); });
customBloom.addEventListener('change', () => Hist.commit());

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
    if (vals.length > 20) { face = Float64Array.from(vals).sort()[Math.floor(vals.length * 0.55)]; }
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
      // Sắc (xanh lá–hồng) do điểm gần xám quyết định trước; rồi Nhiệt độ màu (ấm–lạnh) do DA quyết định (cộng áo trắng/tường)
      let ti = 0;
      if (ne && Math.abs(labGain(ne, wbGain(0, 0))[1]) > 3) { let bc = Infinity; for (let q = -0.6; q <= 0.601; q += 0.04) { const c = Math.max(0, Math.abs(labGain(ne, wbGain(0, q))[1]) - 1.5) + 0.4 * Math.abs(q); if (c < bc) { bc = c; ti = q; } } } // chỉ nhìn trục xanh lá–hồng (a*) của điểm xám; ấm–lạnh để nhiệt màu lo
      let bt = null;
      for (let t = -0.3; t <= 0.301; t += 0.02) { // giới hạn ±0,3 và phạt độ lệch mạnh: da hồng nhạt/trang điểm hồng không bị đẩy tới mức ngả vàng
        const g = wbGain(t, ti), cost = skinCost(labGain(sk.lin, g)) + (ne ? neutCost(labGain(ne, g)) : 0) + 4 * Math.abs(t);
        if (!bt || cost < bt.cost) bt = { cost, t };
      }
      {
        // Cân màu theo MỨC TIN CẬY: da chỉ là bằng chứng yếu (da trắng hồng/trang điểm dễ bị đoán là "lạnh" rồi ép ngả vàng) → mức cân tối đa phụ thuộc điểm xám (tường, áo trắng) ám màu mạnh cỡ nào.
        // điểm xám gần như trung tính → chỉ nhích rất nhẹ; điểm xám ám màu rõ → được cân mạnh tới ±0,3. Không có điểm xám nào để làm chứng → cân rất nhẹ.
        let capT = 0.05, capS = 0.05, tn = 0;
        if (ne) {
          const l0 = labGain(ne, wbGain(0, 0));
          capT = Math.min(0.3, 0.03 + 0.03 * Math.abs(l0[2])); capS = Math.min(0.3, 0.03 + 0.03 * Math.abs(l0[1]));
          if (Math.abs(l0[2]) >= 2) { let bn = Infinity; for (let t = -0.3; t <= 0.301; t += 0.02) { const c = Math.abs(labGain(ne, wbGain(t, 0))[2]); if (c < bn) { bn = c; tn = t; } } } // chiều mà điểm xám muốn
        }
        let rt = bt.t * 0.6; if (Math.abs(tn) > 0.03 && Math.sign(rt) !== Math.sign(tn)) rt = 0; // da muốn ngược chiều điểm xám → không tin da
        set.temp = +Math.max(-capT, Math.min(capT, rt)).toFixed(2); set.tint = +Math.max(-capS, Math.min(capS, ti * 0.8)).toFixed(2); // chỉ cân ~60% độ lệch đo được: giữ không khí ấm/lạnh chủ ý, không đẩy ảnh sang ngả vàng
        const C = Math.hypot(...labGain(sk.lin, wbGain(set.temp, set.tint)).slice(1)); // độ đậm màu da sau cân màu: nhạt quá → tăng bão hoà, gắt quá → giảm
        set.sat = C < 17 ? +Math.min(0.9, (Math.min(2.1, 17 / Math.max(C, 6)) - 1) * 0.95).toFixed(2) : C > 31 ? +Math.max(-0.25, 30 / C - 1).toFixed(2) : 0;
      }
    }
  }
  return set;
}
// ---- phụ trợ cân màu theo da ----
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const LIN8 = Float64Array.from({ length: 256 }, (_, i) => toLin(i / 255)); // bảng toLin cho byte 0–255: y hệt toLin(d/255) nhưng khỏi gọi hàm mũ 65 000 lần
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
  const md = (a) => Float64Array.from(a).sort()[a.length >> 1];
  return { lin: [md(R), md(G), md(B)] };
}
function neutralProbe(d, n) { // trung vị các điểm gần xám (độ sáng vừa, màu rất nhạt)
  const R = [], G = [], B = [];
  for (let i = 0, k = 0; i < n; i++, k += 4) { const r = LIN8[d[k]], g = LIN8[d[k + 1]], b = LIN8[d[k + 2]], y = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (y < 0.1 || y > 0.85) continue; const lab = labLin([r, g, b]); if (Math.hypot(lab[1], lab[2]) < 16) { R.push(r); G.push(g); B.push(b); } }
  if (R.length < n * 0.04) return null; const md = (a) => Float64Array.from(a).sort()[a.length >> 1];
  return [md(R), md(G), md(B)];
}
$('.ce-auto:not(.ce-auto--sc)').addEventListener('click', () => {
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
  const COLS = ['255,255,255', '255,246,252', '238,228,255', '255,216,238', '216,238,255', '255,228,165', '255,196,120', '255,150,196', '205,165,255', '255,255,255']; // 5 màu đầu: trắng ngọc trai + hồng/tím/xanh băng nhạt (vòng nổ, sao) · 5 màu sau: nhiều màu như cũ (tia phun từ nút)
  const WH = COLS.slice(0, 5), RB = COLS.slice(5);
  const sprite = (rgb) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, `rgba(${rgb},.95)`); g.addColorStop(0.45, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
  const SPR = COLS.map(sprite);
  const star4 = (x, cx, cy, r, rot, a, rgb) => { // sao 4 cánh có quầng
    x.save(); x.translate(cx, cy); x.rotate(rot); x.globalAlpha = a;
    x.drawImage(SPR[COLS.indexOf(rgb)] || SPR[0], -r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -r * 1.9); x.quadraticCurveTo(r * 0.16, -r * 0.16, r * 1.9, 0); x.quadraticCurveTo(r * 0.16, r * 0.16, 0, r * 1.9); x.quadraticCurveTo(-r * 0.16, r * 0.16, -r * 1.9, 0); x.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r * 1.9); x.fill();
    x.restore();
  };
  let gen = 0, endTimer = 0; // bấm liên tục: lần mới huỷ lần cũ (không để vòng lặp cũ tắt mất lớp phép của lần mới)
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // phân bố dồn về giữa
  return {
    play(apply) {
      if (calm || !ed.loaded) { apply(); return; }
      const myGen = ++gen; clearTimeout(endTimer); ring.hidden = true;
      const vr = view.getBoundingClientRect(), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      // ảnh TRƯỚC phủ lên ảnh mới, khoét dần từ tâm
      // lớp phủ chỉ cần cỡ hiển thị: ảnh gốc 24 MP mà khoét ~200 vòng mềm mỗi khung hình thì tụt fps → thu về cạnh dài ≤ 1800px (tỉ lệ cs bên dưới tự theo ov.width)
      const ovS = Math.min(1, 1800 / Math.max(canvas.width, canvas.height)); ov.width = Math.max(1, Math.round(canvas.width * ovS)); ov.height = Math.max(1, Math.round(canvas.height * ovS)); ov.getContext('2d').drawImage(canvas, 0, 0, ov.width, ov.height);
      ov.style.opacity = '1'; ov.style.transition = ''; ov.style.width = canvas.style.width; ov.style.height = canvas.style.height; ov.style.transform = canvas.style.transform; ov.style.webkitMask = ov.style.mask = 'none'; ov.hidden = false;
      apply(); ed.renderNow();
      const ix = Math.max(vr.left, vr.left + Z.x), iy = Math.max(vr.top, vr.top + Z.y), iw = Math.min(vr.right, vr.left + Z.x + Z.dw * Z.z) - ix, ih = Math.min(vr.bottom, vr.top + Z.y + Z.dh * Z.z) - iy; // phần ảnh đang thấy
      const mB = $('.ce-mbtn'), ob = mB?.getBoundingClientRect(), ox = ob && ob.width ? ob.left + ob.width / 2 : ix + iw / 2, oy = ob && ob.width ? ob.top + ob.height / 2 : iy + ih;
      fx.width = W * dpr; fx.height = H * dpr; fx.style.transition = ''; fx.style.opacity = '1'; fx.hidden = false; const x = fx.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      mB?.classList.remove('is-cast'); void mB?.offsetWidth; mB?.classList.add('is-cast');
      // hạt sáng bay vào ảnh
      const P = [], B = [], T0 = performance.now(), BEAT = 1150, HG = 950, END = 3500, SEEDS = []; // BEAT = nhịp nín trước khi các hạt đồng loạt nở · HG = thời gian mỗi vùng loang
      for (let k = 0; k < 210; k++) {
        const ug = Math.random() < 0.6, tx = ug ? ix + (0.04 + Math.random() * 0.92) * iw : ix + iw / 2 + gauss() * iw * 0.4, ty = ug ? iy + (0.04 + Math.random() * 0.92) * ih : iy + ih / 2 + gauss() * ih * 0.4, side = Math.random() < 0.5 ? -1 : 1;
        P.push({ sx: ox + (Math.random() - 0.5) * 30, sy: oy + (Math.random() - 0.5) * 30, tx, ty, cx: (ox + tx) / 2 + side * (80 + Math.random() * 220), cy: Math.min(oy, ty) - 60 - Math.random() * 160,
          d0: Math.random() * 330, dur: 380 + Math.random() * 320, s: 2.4 + Math.random() * 4.6, c: RB[(Math.random() * RB.length) | 0], hit: false });
      }
      const dw = Z.dw, dh = Z.dh, z = Z.z, cx = dw / 2, cy = dh / 2, Rmax = Math.hypot(dw, dh) / 2 + 60;
      ring.hidden = true; let flashA = 0, fadeAt = -1; const octx = ov.getContext('2d'), cs = ov.width / dw, Rh = 0.25 * Math.max(iw, ih) / z * cs, dmax = Math.hypot(iw, ih) / 2;
      const step = (now) => {
        if (myGen !== gen) return; // đã có lần phép mới hơn
        const t = now - T0; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
        // 1) hạt bay theo đường cong, có đuôi
        for (const p of P) {
          const u = (t - p.d0) / p.dur; if (u < 0 || p.done) continue;
          if (u >= 1) { if (!p.hit) { p.hit = true; const dd = Math.hypot(p.tx - (ix + iw / 2), p.ty - (iy + ih / 2)) / dmax; SEEDS.push({ x: p.tx, y: p.ty, hx: (p.tx - vr.left - Z.x) / z * cs, hy: (p.ty - vr.top - Z.y) / z * cs, c: WH[(Math.random() * WH.length) | 0], s: p.s, ph: Math.random() * 6.28, at: BEAT + dd * 520 + Math.random() * 110, rim: SEEDS.length % 15 === 0, t0: t, boom: false }); } p.done = true; continue; }
          for (let k = 0; k < 7; k++) {
            const v = Math.max(0, u - k * 0.035), e = 1 - (1 - v) * (1 - v), q = 1 - e;
            const px = q * q * p.sx + 2 * q * e * p.cx + e * e * p.tx, py = q * q * p.sy + 2 * q * e * p.cy + e * e * p.ty, r = p.s * (1 - k / 8) * 2.4;
            x.globalAlpha = (1 - k / 7) * 0.8; x.drawImage(SPR[COLS.indexOf(p.c)], px - r, py - r, 2 * r, 2 * r);
          }
        }
        // 2) tia toé khi chạm ảnh
        for (const b of B) { const a = (t - b.t0) / b.life; if (a >= 1 || b.star) continue;
          if (a < 0) continue;
          if (b.glow) { const r = b.s * (0.5 + a), g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, r); g.addColorStop(0, `rgba(${b.c},${0.2 * (1 - a)})`); g.addColorStop(0.45, `rgba(${b.c},${0.08 * (1 - a)})`); g.addColorStop(1, `rgba(${b.c},0)`); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(b.x - r, b.y - r, 2 * r, 2 * r); continue; }
          if (b.shock) { const e = 1 - (1 - a) * (1 - a), r = b.s * e; x.globalAlpha = (1 - a) * 0.4; x.lineWidth = 1.2 * (1 - a) + 0.4; x.strokeStyle = `rgb(${b.c})`; x.beginPath(); x.arc(b.x, b.y, r, 0, 6.2832); x.stroke(); continue; }
          const px = b.x + b.vx * (t - b.t0) * 0.06, py = b.y + b.vy * (t - b.t0) * 0.06 + a * a * 10; x.globalAlpha = (1 - a) * 0.7; const r = b.s * 2.2 * (1 - a * 0.5); x.drawImage(SPR[COLS.indexOf(b.c)], px - r, py - r, 2 * r, 2 * r); }
        // 3) hạt mầm: nằm chờ ở chỗ chạm, đập sáng dần theo nhịp; tới nhịp thì từng hạt nở: loang ảnh mới quanh nó + sóng + tia lửa
        octx.globalCompositeOperation = 'destination-out'; let pulse = 0;
        for (const h of SEEDS) {
          const sp = SPR[COLS.indexOf(h.c)];
          if (t < h.at) { // chờ nhịp: nhỏ, đập nhẹ; càng gần nhịp càng sáng và phình
            const k = Math.min(1, Math.max(0, (t - (BEAT - 450)) / 450)), r = (3 + h.s * 0.7) * (1 + 0.22 * Math.sin(t / 85 + h.ph)) * (1 + k * 0.9); x.globalAlpha = 0.55 + 0.4 * k; x.drawImage(sp, h.x - r * 2, h.y - r * 2, r * 4, r * 4); pulse = Math.max(pulse, k);
            continue;
          }
          const u = Math.min(1, (t - h.at) / HG);
          if (!h.boom) { h.boom = true; if (h.rim) B.push({ glow: true, x: h.x, y: h.y, t0: t, life: 500, s: Math.max(iw, ih) * 0.08, c: h.c });
            for (let q = 0; q < 6; q++) { const a = Math.random() * 6.28, v = 0.8 + Math.random() * 2.4; B.push({ x: h.x, y: h.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, t0: t, life: 550 + Math.random() * 450, s: 1.6 + Math.random() * 2.6, c: h.c }); } }
          if (u < 1) { // khoét ảnh cũ bằng vòng tròn mềm lớn dần (mượt, không lộ mép)
            const e = 1 - (1 - u) ** 3, r = Math.max(2, Rh * e), g = octx.createRadialGradient(h.hx, h.hy, 0, h.hx, h.hy, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            octx.fillStyle = g; octx.fillRect(h.hx - r, h.hy - r, 2 * r, 2 * r);
            if (h.rim) { // MỖI vòng nổ giống vòng cũ: dải vàng nhạt → viền trắng sáng sắc nét ở mép, quầng vàng + hồng bên ngoài, sao nhiều màu rơi dọc mép
              const rs = Math.max(6, r / cs * z * 0.95), a = Math.pow(1 - u, 1.7);
              x.save(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
              const gl = x.createRadialGradient(h.x, h.y, Math.max(0, rs - 56), h.x, h.y, rs + 34); // quầng sáng (như drop-shadow vàng + hồng của vòng cũ)
              gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.62, `rgba(255,250,255,${0.1 * a})`); gl.addColorStop(0.76, `rgba(236,218,255,${0.1 * a})`); gl.addColorStop(1, 'rgba(236,218,255,0)');
              x.fillStyle = gl; x.beginPath(); x.arc(h.x, h.y, rs + 34, 0, 6.2832); x.fill();
              const gr = x.createRadialGradient(h.x, h.y, Math.max(0, rs - 26), h.x, h.y, rs + 1); // dải sáng: trong suốt → vàng .55 → TRẮNG .9 ở mép
              gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, `rgba(255,255,255,${0.16 * a})`); gr.addColorStop(0.9, `rgba(255,255,255,${0.92 * a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
              x.fillStyle = gr; x.beginPath(); x.arc(h.x, h.y, rs + 1, 0, 6.2832); x.fill(); x.restore();
              if (Math.random() < 0.7) { const an = Math.random() * 6.28; B.push({ x: h.x + Math.cos(an) * rs, y: h.y + Math.sin(an) * rs, vx: Math.cos(an) * 0.5, vy: Math.sin(an) * 0.5 - 0.3, t0: t, life: 700, s: 2 + Math.random() * 2.5, c: RB[(Math.random() * 4) | 0] }); } // tia nhiều màu như cũ
            }
          }
          if (u < 0.25) { const r = (3 + h.s * 0.7) * 1.9 * (1 - u * 3); x.globalAlpha = 1 - u * 4; x.drawImage(sp, h.x - r * 2, h.y - r * 2, r * 4, r * 4); } // hạt mầm bung sáng rồi tan
        }
        octx.globalCompositeOperation = 'source-over';
        if (pulse > 0.02 && t < BEAT + 80) { x.globalAlpha = pulse * 0.1; x.fillStyle = 'rgb(255,248,255)'; x.fillRect(ix, iy, iw, ih); } // ảnh "nín thở" sáng nhẹ ngay trước nhịp
        if (fadeAt < 0 && t > BEAT + 1450) { fadeAt = t; ov.style.transition = 'opacity .5s ease'; ov.style.opacity = '0'; } // chỗ nào chưa kịp lộ thì mờ nốt
        if (fadeAt > 0 && t - fadeAt > 520) ov.hidden = true;
        // 5) dải sáng satin quét chéo qua ảnh
        const sw = (t - (BEAT + 650)) / 1000;
        if (sw > 0 && sw < 1) {
          x.save(); x.beginPath(); x.rect(ix, iy, iw, ih); x.clip(); x.globalAlpha = Math.sin(sw * Math.PI) * 0.55;
          const bx = ix - iw * 0.4 + sw * iw * 1.8, g = x.createLinearGradient(bx - 140, iy, bx + 140, iy + ih * 0.35);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,252,255,.7)'); g.addColorStop(1, 'rgba(226,208,255,0)'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih); x.restore();
        }
        // 6) sao lấp lánh khắp ảnh
        const spawn = 0.6 * (1 - Math.min(1, Math.max(0, (t - (BEAT + 1000)) / 1000))); // sao lấp lánh thưa dần rồi thôi (không tắt cái rụp)
        if (t > BEAT + 350 && Math.random() < spawn) B.push({ star: true, x: ix + Math.random() * iw, y: iy + Math.random() * ih, t0: t, life: 650 + Math.random() * 500, s: 3 + Math.random() * 6, c: WH[(Math.random() * WH.length) | 0], rot: Math.random() });
        for (const b of B) { if (!b.star) continue; const a = (t - b.t0) / b.life; if (a < 0 || a >= 1) continue; star4(x, b.x, b.y, b.s * Math.sin(a * Math.PI), b.rot + a * 0.8, Math.sin(a * Math.PI), b.c); }
        x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
        const alive = P.some((p) => !p.done) || SEEDS.some((h) => t < h.at + HG) || B.some((b) => t - b.t0 < b.life);
        if (t < END || alive) requestAnimationFrame(step);
        else { // mọi hạt, mọi ngôi sao đã tàn hết → cả lớp phép mờ dần 0,8 giây rồi mới tắt
          ov.hidden = true; ring.hidden = true; view.classList.remove('is-magic');
          fx.style.transition = 'opacity .8s ease'; fx.style.opacity = '0';
          endTimer = setTimeout(() => { fx.hidden = true; fx.style.transition = ''; fx.style.opacity = ''; x.clearRect(0, 0, W, H); canvas.classList.remove('is-bloom'); }, 820);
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
  // 30% vùng phẳng nhất (grad thấp nhất; bằng nhau thì theo thứ tự cũ như sort ổn định) — chọn bằng ngưỡng + sort số kiểu typed (nhanh gấp nhiều lần sort mảng cặp, kết quả y hệt)
  const nF = Math.floor(grad.length * 0.3), gs = Float64Array.from(grad).sort(), thr = nF ? gs[nF - 1] : -1; let below = 0; for (let i = 0; i < nF; i++) if (gs[i] < thr) below++;
  const flatA = new Float64Array(nF); let fi = 0, ties = nF - below; for (let i = 0; i < grad.length && fi < nF; i++) { const g = grad[i]; if (g < thr) flatA[fi++] = lap[i]; else if (g === thr && ties > 0) { ties--; flatA[fi++] = lap[i]; } }
  const flat = flatA.sort();
  const noise = flat[Math.floor(flat.length / 2)] || 0, sharpQ = Float64Array.from(lap).sort()[Math.floor(lap.length * 0.95)] || 0;
  const darkS = Float64Array.from(darkCh).sort(); const haze = darkS[Math.floor(darkS.length * 0.02)] || 0; // kênh tối: ảnh trong thì có điểm gần đen, ảnh sương/mờ thì đen bị bạc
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
  // độ "có khối" của mặt: lưới 8×8 trong vùng má–trán–cằm (bỏ tóc), độ lệch chuẩn của độ sáng từng ô / độ sáng trung bình. Mặt phẳng (ánh sáng dẹt) → thấp; mặt đã có sáng tối rõ → cao.
  let vol = null; { let vs = 0, vn = 0; for (const f of fl) { const tx = (v) => ((v - cr[0]) / cr[2]) * W, ty = (v) => ((v - cr[1]) / cr[3]) * H; const fx0 = tx(f[234][0]), fx1 = tx(f[454][0]), fy0 = ty(f[10][1]), fy1 = ty(f[152][1]); const ax = fx0 + (fx1 - fx0) * 0.2, bx = fx1 - (fx1 - fx0) * 0.2, ay = fy0 + (fy1 - fy0) * 0.25, by = fy1 - (fy1 - fy0) * 0.2; const N = 8, cells = []; for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) { let sum = 0, m = 0; const xa = Math.round(ax + (bx - ax) * gx / N), xb = Math.round(ax + (bx - ax) * (gx + 1) / N), ya = Math.round(ay + (by - ay) * gy / N), yb = Math.round(ay + (by - ay) * (gy + 1) / N); for (let yy = Math.max(0, ya); yy < Math.min(H, yb); yy++) for (let xx = Math.max(0, xa); xx < Math.min(W, xb); xx++) { sum += Y[yy * W + xx]; m++; } if (m) cells.push(sum / m); } if (cells.length > 20) { const mu = cells.reduce((p, q) => p + q, 0) / cells.length; vs += Math.sqrt(cells.reduce((p, q) => p + (q - mu) ** 2, 0) / cells.length) / Math.max(mu, 0.05); vn++; } } if (vn) vol = vs / vn; }
  return { noise, sharpQ, haze, sat, spread, faces: fl.length, big, tex, red, vol, skinCr: sk ? sk[1] : null };
}
const mBtn = $('.ce-mbtn'), mDid = $('.ce-mdid');
// Đo sẵn lúc rảnh (sau khi mở ảnh / nhận diện mặt xong): bấm Miracle khỏi khựng ~60 ms vì phân tích ảnh. Khoá = ảnh + khung cắt + danh sách mặt; lệch khoá (đổi ảnh, cắt lại) thì đo lại lúc bấm như cũ.
let miPre = null, miTimer = 0;
const miKey = () => ({ id: loadId, src: ed.source, cr: (ed.crop || []).join(','), faces: items[cur]?.faces || null });
const miSame = (a, b) => a && b && a.id === b.id && a.src === b.src && a.cr === b.cr && a.faces === b.faces;
function warmMiracle() {
  clearTimeout(miTimer); miPre = null;
  if (!imgOn) return;
  const key = miKey();
  miTimer = setTimeout(() => { if (!imgOn || !miSame(key, miKey())) return; try { miPre = { key, L: autoLight(), A: analyze() }; } catch { miPre = null; } }, 400);
}
mBtn?.addEventListener('click', () => {
  if (!imgOn) return;
  clearTimeout(miTimer);
  const hit = miPre && miSame(miPre.key, miKey()), L = hit ? { ...miPre.L } : autoLight(), A = hit ? miPre.A : analyze(), did = []; miPre = null;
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
    if (close) { Object.assign(v, { eyes: 0.22, teeth: 0.2, sculpt: 0.17 * (A.vol ? Math.max(0.7, Math.min(1.35, 0.228 / A.vol)) : 1), sculptSoft: 0.1, sculptLi: 0.7, sculptDa: 0.73 }); did.push('Sáng mắt, trắng răng', 'Tạo khối mặt'); } // khối: thông số anh Hào cân tay (độ toả hẹp + sáng/tối rõ → mũi, má còn khối); trước đây 0,4 / toả 0,6 làm khối loang vào nhau // mức khối tự thích ứng: mặt phẳng (A.vol thấp) → mạnh hơn, mặt đã có sáng tối rõ → nhẹ hơn; 0,228 = độ có khối của ảnh anh Hào cân tay (đúng 0,17)
    if (close && A.faces <= 2) { Object.assign(v, { jaw: 0.1, eyeBig: 0.05 }); did.push('Thon mặt nhẹ'); }
  }
  if (import.meta.env.DEV) window.__miracle = { A, v, faces: items[cur]?.faces }; // chỉ khi chạy dev: để kiểm tra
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
    set(r) { const nr = r ? r.slice() : null, same = JSON.stringify(nr) === JSON.stringify(rect); rect = nr; if (edit) { edit = (rect || [0, 0, 1, 1]).slice(); layout(); } else if (!(nav.hist && same)) commitView(); }, // Ctrl+Z không đổi khung cắt thì KHÔNG đặt lại zoom/vị trí ảnh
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

// ---------- Kiểu màu nhanh (Blend): 4 nhóm ảnh, mỗi kiểu màu có ảnh xem trước dựng từ chính ảnh đang mở; trước đây 5 loại × 10 kiểu, mỗi kiểu có ảnh xem trước dựng từ chính ảnh đang mở ----------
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
const snapState = () => ({ v: sliders.map((s) => s.value), grid: ed.hasWarp ? ed.getGrid() : null, heals: ed.heals, lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, bloom: { ...bloomState }, pre: preset ? { ...preset } : null, mk: ed.mkStrokes, crop: Crop.rect, curve: Curve.state, blend: Blend.cur });
const blankState = () => ({ v: sliders.map((s) => String(zeroOf(s))), grid: null, heals: [], lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, bloom: { ...bloomState }, pre: null, mk: [], crop: null, curve: null, blend: null });
const applyState = (s) => {
  sliders.forEach((el, i) => { el.value = s.v[i]; showVal(el); });
  preset = s.pre ? { ...s.pre } : null; showPreset();
  applyLip(s.lip); if (s.blush) applyBlush(s.blush); if (s.brow) applyBrow(s.brow); if (s.bloom) applyBloom(s.bloom); syncSoft(); applyAll();
  if (s.grid) ed.setGrid(s.grid); else ed.clearWarp();
  ed.setHeals(s.heals || []);
  ed.setMkStrokes(s.mk || []); Crop.set(s.crop || null); Curve.set(s.curve || null); Blend.set(s.blend || null); markSecs();
  syncLiq();
};

// ---------- Hoàn tác / Làm lại cho mọi thay đổi (thanh kéo, màu son, kiểu có sẵn, nét cọ) — mỗi ảnh có lịch sử riêng ----------
const Hist = (() => {
  let stack = [], idx = -1, mute = false, onSync = () => {};
  const same = (a, b) => a.grid === b.grid && a.mk === b.mk && JSON.stringify([a.v, a.lip, a.blush, a.brow, a.pre, a.heals, a.crop, a.curve, a.blend]) === JSON.stringify([b.v, b.lip, b.blush, b.brow, b.pre, b.heals, b.crop, b.curve, b.blend]);
  const sync = () => { undoB.disabled = !imgOn || idx <= 0; redoB.disabled = !imgOn || idx >= stack.length - 1; onSync(); };
  const api = {
    reset() { const s0 = snapState(); s0.t = Date.now(); stack = [s0]; idx = 0; sync(); },
    commit() {
      if (mute || !imgOn) return;
      const s = snapState(); if (idx >= 0 && same(stack[idx], s)) { sync(); return; }
      s.t = Date.now(); // bảng Lịch sử hiện "vừa xong / 2 phút trước"
      stack = stack.slice(0, idx + 1); stack.push(s); if (stack.length > 40) stack.shift();
      idx = stack.length - 1; sync(); thumbSoon(); markEdited();
    },
    go(d) { const n = idx + d; if (n < 0 || n >= stack.length) return; idx = n; mute = true; nav.hist = true; applyState(stack[n]); nav.hist = false; mute = false; sync(); thumbSoon(); markEdited(); },
    goTo(n) { if (n < 0 || n >= stack.length || n === idx) return; idx = n; mute = true; nav.hist = true; applyState(stack[n]); nav.hist = false; mute = false; sync(); thumbSoon(); markEdited(); }, // nhảy thẳng về bước bất kỳ (bảng Lịch sử)
    list() { return { stack, idx }; },
    onChange(fn) { onSync = fn; },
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

// ---------- Lịch sử: nút bám mép phải khung xem, bấm mở danh sách các bước, bấm một bước để quay về đúng trạng thái đó (nối với Ctrl+Z / Ctrl+Y) ----------
const History = (() => {
  const nameOf = (el) => document.querySelector(`label[for="${el.id}"]`)?.textContent.trim() || keyOf(el);
  const sg = (n) => (n > 0 ? '+' : '') + n;
  const val = (el, v) => (keyOf(el) === 'exposure' ? sg(+(+v).toFixed(2)) : sg(Math.round(+v * 100)));
  const ncomp = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  const label = (prev, cur) => { // đoán tên bước bằng cách so với bước trước
    if (!prev) return 'Ảnh gốc';
    if (ncomp(prev.pre, cur.pre) && cur.pre) return cur.pre.name === 'miracle' ? 'Miracle' : (document.querySelector(`[data-p="${cur.pre.name}"]`)?.textContent.trim() || 'Kiểu có sẵn');
    const ch = []; cur.v.forEach((x, i) => { if (+x !== +prev.v[i]) ch.push(i); });
    if (ch.length === 1) return `${nameOf(sliders[ch[0]])} ${val(sliders[ch[0]], cur.v[ch[0]])}`;
    if (ch.length > 1) return `${nameOf(sliders[ch[0]])} và ${ch.length - 1} thanh khác`;
    if (ncomp(cur.lip, prev.lip)) return 'Màu son';
    if (ncomp(cur.blush, prev.blush)) return 'Má hồng';
    if (ncomp(cur.brow, prev.brow)) return 'Chân mày';
    if (ncomp(cur.bloom, prev.bloom)) return 'Màu glow';
    if (ncomp(cur.blend, prev.blend)) return cur.blend ? 'Kiểu màu' : 'Bỏ kiểu màu';
    if (ncomp(cur.crop, prev.crop)) return 'Cắt ảnh';
    if (ncomp(cur.curve, prev.curve)) return 'Đường cong';
    if (cur.grid !== prev.grid) return 'Chỉnh dáng';
    if (ncomp(cur.heals, prev.heals)) return 'Xoá mụn, vết thâm';
    if (ncomp(cur.mk, prev.mk)) return 'Sửa vùng bằng cọ';
    if (!cur.pre && prev.pre) return 'Bỏ kiểu có sẵn';
    return 'Chỉnh ảnh';
  };
  const ago = (t) => { const d = (Date.now() - t) / 1000; return d < 15 ? 'vừa xong' : d < 60 ? `${Math.round(d)} giây trước` : d < 3600 ? `${Math.round(d / 60)} phút trước` : 'lâu hơn'; };
  const tab = document.createElement('button'); tab.type = 'button'; tab.className = 'ce-histtab'; tab.setAttribute('aria-expanded', 'false'); tab.setAttribute('aria-controls', 'ce-hp'); tab.hidden = true;
  tab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/><path d="M12 8v4.2l2.8 1.8"/></svg><span>Lịch sử</span><b hidden></b>';
  const pan = document.createElement('aside'); pan.className = 'ce-hp'; pan.id = 'ce-hp'; pan.hidden = true; pan.setAttribute('aria-label', 'Lịch sử chỉnh sửa');
  pan.innerHTML = '<header class="ce-hp__h"><div><small>Miracle Glow</small><h3>Lịch sử</h3></div><button type="button" class="ce-hp__x" aria-label="Đóng lịch sử"></button></header><p class="ce-hp__n">Bấm một bước để quay về đúng lúc đó. Các bước mờ là bước đã quay lại, vẫn làm lại được.</p><ol class="ce-hp__l" data-lenis-prevent></ol>';
  document.querySelector('.ce-ed').append(tab, pan); // nằm trong khung chỉnh (trên cả thanh trên/dưới), không phụ thuộc khung xem
  const ol = pan.querySelector('.ce-hp__l'), cnt = tab.querySelector('b');
  const bar = document.createElement('div'); bar.className = 'ce-hp__bar'; bar.innerHTML = '<i></i>'; pan.append(bar); const thumb = bar.firstChild;
  const bsync = () => { const h = ol.clientHeight, sh = ol.scrollHeight; bar.hidden = sh <= h + 1; if (bar.hidden) return; bar.style.top = ol.offsetTop + 6 + 'px'; bar.style.height = h - 12 + 'px'; const th = Math.max(44, (h / sh) * (h - 12)); thumb.style.height = th + 'px'; thumb.style.transform = `translateY(${(ol.scrollTop / (sh - h)) * (h - 12 - th)}px)`; };
  ol.addEventListener('scroll', bsync); addEventListener('resize', bsync);
  thumb.addEventListener('pointerdown', (e) => { e.preventDefault(); thumb.setPointerCapture(e.pointerId); const y0 = e.clientY, t0 = ol.scrollTop; const mv = (ev) => { const h = ol.clientHeight, sh = ol.scrollHeight, th = thumb.offsetHeight; ol.scrollTop = t0 + ((ev.clientY - y0) / (h - 12 - th)) * (sh - h); }; const up = () => { thumb.removeEventListener('pointermove', mv); thumb.removeEventListener('pointerup', up); }; thumb.addEventListener('pointermove', mv); thumb.addEventListener('pointerup', up); });
  let open = false;
  const render = () => {
    const { stack, idx } = Hist.list(); tab.hidden = !imgOn || stack.length < 1; if (!imgOn) { set(false); return; }
    cnt.textContent = Math.max(0, stack.length - 1); cnt.hidden = stack.length < 2;
    if (!open) return; // đóng thì khỏi vẽ lại
    ol.innerHTML = stack.map((s, i) => `<li><button type="button" class="ce-hp__i${i === idx ? ' is-cur' : ''}${i > idx ? ' is-future' : ''}" data-i="${i}"${i === idx ? ' aria-current="step"' : ''}><i>${i === 0 ? '' : i}</i><span class="ce-hp__t">${esc(label(stack[i - 1], s))}</span><small>${i === 0 ? 'Lúc mở ảnh' : ago(s.t || Date.now())}</small></button></li>`).reverse().join('');
    bsync();
  };
  const set = (v) => { open = v; pan.hidden = !v; tab.setAttribute('aria-expanded', String(v)); tab.classList.toggle('is-on', v); document.querySelector('.ce-ed').classList.toggle('has-hist', v); if (v) render(); };
  tab.addEventListener('click', () => set(!open));
  pan.querySelector('.ce-hp__x').addEventListener('click', () => set(false));
  ol.addEventListener('click', (e) => { const b = e.target.closest('.ce-hp__i'); if (b) Hist.goTo(+b.dataset.i); });
  Hist.onChange(render);
  setInterval(() => { if (open) render(); }, 20000); // cập nhật "x phút trước"
  return { set, render };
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
    <span class="ce-th__n">${esc(it.name)}</span></div>`).join('') + '<label class="ce-addbtn" for="ce-file" title="Thêm ảnh" aria-label="Thêm ảnh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></label>'; // ô + luôn nằm cuối dãy ảnh, to bằng ảnh
  list.scrollLeft = keep;
  list.querySelector('.is-cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  film.style.setProperty('--cur', items[cur]?.thumb ? `url("${items[cur].thumb}")` : 'none'); // quầng màu mờ phía sau dải ảnh lấy từ ảnh đang mở
  const ns = items.filter((it) => it.sel).length; // chữ đếm + menu tải nhiều ảnh
  film.classList.toggle('is-selecting', ns > 0); // chế độ chọn: hiện tick trên mọi ảnh (điện thoại: bấm ảnh = chọn/bỏ chọn)
  document.querySelector('[data-film="none"]').hidden = !ns; // nút ✕ bỏ chọn chỉ hiện khi đang có ảnh được chọn
  $('.ce-count__n').textContent = ns ? `${ns}/${items.length}` : String(items.length); $('.ce-count__t').textContent = ns ? 'đã chọn' : 'ảnh'; // số ảnh nổi bật trên thanh công cụ
  saveBtn.dataset.multi = items.length > 1 ? '1' : ''; saveBtn.setAttribute('aria-haspopup', items.length > 1 ? 'menu' : 'false'); dlSel.hidden = !ns; dlSel.firstElementChild.textContent = `Tải ${ns} ảnh đã chọn (ZIP)`; dlAll.firstElementChild.textContent = `Tải tất cả ${items.length} ảnh (ZIP)`; if (items.length < 2) dlClose();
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
  fileName = it.name; coReset();
  view.hidden = false; film.hidden = false;
  if (!app.classList.contains('is-edit')) setEdit(true);
  hasFaces = false; imgOn = true;
  Brush.set(false); Heal.set(false); Pick.off(); pickBtns.forEach((b) => { b.hidden = true; }); Cmp.setOn(false); Cmp.load(ed.source); $('.ce-skinview').setAttribute('aria-pressed', 'false'); ed.showMask(false);
  let fx = null;
  if (it.faces) { fx = await import('./core/facefx.js'); ed.setFaces(it.faces, fx); hasFaces = it.faces.length > 0; } // đã nhận diện rồi: dùng lại
  if (it.st) applyState(it.st); else applyState(blankState()); // ảnh mới: mọi thứ về mặc định (kể cả khung cắt, đường cong, kiểu blend, nét cọ)
  Curve.hist(ed.source); Blend.invalidate();
  Z.fit(); syncEnable(); renderFilm(); if (it.faces) warmMiracle();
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
      ed.setFaces(faces, fxm); hasFaces = faces.length > 0; applyAll(); syncEnable(); warmMiracle();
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
function removeMany(idx) { // bỏ một hay nhiều ảnh khỏi danh sách (tệp gốc trên máy không bị đụng tới)
  const del = [...new Set(idx)].filter((i) => i >= 0 && i < items.length).sort((a, b) => b - a); if (!del.length) return;
  const curItem = items[cur], wasCur = del.includes(cur), first = del[del.length - 1];
  for (const i of del) items.splice(i, 1);
  if (!items.length) { // hết ảnh: về màn hình chọn ảnh
    cur = -1; imgOn = false; loadId++; view.hidden = true; film.hidden = true; say(''); syncEnable(); setEdit(false); return;
  }
  if (wasCur) { cur = Math.min(first, items.length - 1); renderFilm(); showItem(items[cur]); }
  else { cur = items.indexOf(curItem); renderFilm(); }
  anchor = Math.min(anchor, items.length - 1);
  say(`Đã bỏ ${del.length} ảnh khỏi danh sách (tệp gốc trên máy vẫn còn nguyên). Còn ${items.length} ảnh.`);
}
let anchor = 0; // ảnh mốc cho Shift + bấm
// Bỏ chọn tất cả ảnh trong dải: nút ✕ cạnh số ảnh · phím Esc · bấm vào khoảng trống của dải ảnh · Ctrl+A lần nữa khi đã chọn hết
const clearSel = () => { if (!items.some((it) => it.sel)) return false; items.forEach((it) => { it.sel = false; }); renderFilm(); say('Đã bỏ chọn.'); return true; };
document.addEventListener('click', (e) => { // bấm ra BẤT KỲ chỗ nào ngoài dải ảnh / nút Chép-Dán-Bỏ / menu Tải về / hướng dẫn = bỏ chọn ảnh (dùng composedPath vì nút vừa bấm có thể đã bị vẽ lại)
  if (!app.classList.contains('is-edit') || !items.some((it) => it.sel)) return;
  if (e.composedPath().some((n) => n.matches?.('.ce-film, .ce-multi, .ce-dl, .ce-fold, .ce-tour'))) return;
  clearSel();
});
let swept = false; // vừa quét chọn xong: bỏ qua cú click sinh ra khi thả chuột
list.addEventListener('click', (e) => {
  if (swept) { swept = false; return; }
  if (e.target === list) { clearSel(); return; } // bấm khoảng trống trong dải = bỏ chọn
  const th = e.target.closest('.ce-th'); if (!th) return;
  const i = +th.dataset.i;
  if (e.target.closest('.ce-th__sel') || e.ctrlKey || e.metaKey) { items[i].sel = !items[i].sel; anchor = i; renderFilm(); } // ô tích hoặc Ctrl + bấm: thêm/bớt ảnh vào nhóm chọn
  else if (e.shiftKey) { const a = Math.min(anchor, i), b = Math.max(anchor, i); items.forEach((it, k) => { it.sel = k >= a && k <= b; }); renderFilm(); } // Shift + bấm: chọn cả dãy từ ảnh mốc tới ảnh này
  else if (e.target.closest('.ce-th__x')) removeMany([i]);
  else if (matchMedia('(pointer: coarse)').matches && items.some((it) => it.sel)) { items[i].sel = !items[i].sel; anchor = i; renderFilm(); } // cảm ứng + đang ở chế độ chọn: bấm ảnh = chọn / bỏ chọn
  else { anchor = i; activate(i); }
});
// Quét chọn nhiều ảnh: nhấn giữ chuột trên dải ảnh (ảnh hoặc khoảng trống) rồi kéo ngang → khung xanh quét qua ảnh nào thì chọn ảnh đó. Quét tiếp = chọn thêm vào nhóm đang có; quét lại qua ảnh đã chọn = bỏ chọn ảnh đó. Kéo sát mép trái/phải thì dải tự cuộn.
list.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.pointerType === 'touch' || e.target.closest('.ce-th__sel, .ce-th__x')) return;
  const box = document.createElement('i'); box.className = 'ce-sweep';
  const x0 = e.clientX - list.getBoundingClientRect().left + list.scrollLeft, base = items.map((it) => it.sel); // luôn nhớ nhóm đã chọn trước khi quét: quét tiếp = chọn thêm, quét lại qua ảnh đã chọn = bỏ chọn ảnh đó
  let on = false, cx = e.clientX, raf = 0; const px0 = e.clientX, id = e.pointerId;
  const apply = () => {
    const lr = list.getBoundingClientRect(), x1 = cx - lr.left + list.scrollLeft, a = Math.min(x0, x1), b = Math.max(x0, x1);
    if (!box.isConnected) list.append(box); // dải bị vẽ lại giữa chừng (ảnh nhỏ vừa tạo xong) thì gắn khung lại
    box.style.left = a + 'px'; box.style.width = Math.max(0, b - a) + 'px';
    // ảnh nằm trong khung quét thì ĐẢO trạng thái so với lúc bắt đầu quét; ảnh ngoài khung giữ nguyên
    list.querySelectorAll('.ce-th').forEach((th, i) => { const hit = th.offsetLeft + th.offsetWidth > a && th.offsetLeft < b; const v = hit ? !base[i] : base[i]; items[i].sel = v; th.classList.toggle('is-sel', v); th.querySelector('.ce-th__sel')?.setAttribute('aria-pressed', String(v)); });
  };
  const tick = () => { // tự cuộn khi kéo sát mép
    raf = 0; if (!on) return; const lr = list.getBoundingClientRect(), edge = 44;
    const v = cx < lr.left + edge ? -(lr.left + edge - cx) : cx > lr.right - edge ? cx - (lr.right - edge) : 0;
    if (v) { list.scrollLeft += Math.max(-26, Math.min(26, v * 0.5)); apply(); raf = requestAnimationFrame(tick); }
  };
  const move = (ev) => {
    if (ev.pointerId !== id) return; cx = ev.clientX;
    if (!on) { if (Math.abs(cx - px0) < 6) return; on = true; swept = true; list.setPointerCapture?.(id); list.append(box); }
    apply(); if (!raf) raf = requestAnimationFrame(tick);
  };
  const up = (ev) => {
    if (ev.pointerId !== id) return;
    list.removeEventListener('pointermove', move); list.removeEventListener('pointerup', up); list.removeEventListener('pointercancel', up);
    cancelAnimationFrame(raf); box.remove();
    if (on) { renderFilm(); setTimeout(() => { swept = false; }, 0); const n = items.filter((it) => it.sel).length; say(n ? `Đã chọn ${n} ảnh. Bấm Delete để bỏ, hoặc dán hiệu ứng cho các ảnh này.` : 'Đã bỏ chọn.'); }
  };
  list.addEventListener('pointermove', move); list.addEventListener('pointerup', up); list.addEventListener('pointercancel', up);
});
// Cảm ứng: GIỮ LÂU (~0,45 giây) trên một ảnh = bắt đầu chọn (ảnh đó được chọn, rung nhẹ); sau đó bấm thêm ảnh khác để chọn / bỏ chọn
list.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return; swept = false; /* chạm mới: bỏ cờ "vừa giữ lâu" của lần trước */ const th = e.target.closest('.ce-th'); if (!th || e.target.closest('.ce-th__sel')) return;
  const i = +th.dataset.i, x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
  let t = setTimeout(() => { t = 0; items[i].sel = !items[i].sel; anchor = i; swept = true; setTimeout(() => { swept = false; }, 350); navigator.vibrate?.(14); renderFilm(); }, 450);
  const stop = () => { clearTimeout(t); list.removeEventListener('pointermove', mv); list.removeEventListener('pointerup', stop); list.removeEventListener('pointercancel', stop); };
  const mv = (ev) => { if (ev.pointerId === id && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) stop(); };
  list.addEventListener('pointermove', mv); list.addEventListener('pointerup', stop); list.addEventListener('pointercancel', stop);
});
list.addEventListener('contextmenu', (e) => { if (matchMedia('(pointer: coarse)').matches) e.preventDefault(); }); // giữ lâu không bật menu "Lưu ảnh"
list.addEventListener('wheel', (e) => { // lăn chuột dọc trên dải ảnh = cuộn ngang dải
  if (list.scrollWidth <= list.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault(); e.stopPropagation(); list.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 33 : 1);
}, { passive: false });
document.addEventListener('keydown', (e) => { // Delete / Backspace: bỏ các ảnh đang chọn (Shift/Ctrl + bấm để chọn nhiều); không chọn ảnh nào thì bỏ ảnh đang mở
  if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!app.classList.contains('is-edit') || !items.length || view.classList.contains('is-collage') || view.hidden) return;
  if (e.target.closest?.('input:not([type="range"]):not([type="checkbox"]):not([type="color"]), textarea, select, [contenteditable="true"]')) return;
  const picked = items.map((it, i) => (it.sel ? i : -1)).filter((i) => i >= 0);
  e.preventDefault(); removeMany(picked.length ? picked : [cur]);
});

// sao chép / dán hiệu ứng (như Copy/Paste Settings của Camera Raw): chép giá trị mọi thanh + màu son, KHÔNG chép nét cọ (mỗi ảnh một dáng)
document.querySelector('[data-film="copy"]').addEventListener('click', () => {
  const s = snapState();
  clip = { v: Object.fromEntries(sliders.map((el, i) => [keyOf(el), s.v[i]])), lip: { ...s.lip }, blush: { ...s.blush }, brow: { ...s.brow }, bloom: { ...s.bloom }, curve: s.curve, blend: s.blend };
  syncEnable(); say('Đã sao chép hiệu ứng. Mở ảnh khác rồi bấm Ctrl+V để dán (hoặc tích chọn nhiều ảnh trong Nhiều ảnh → Dán hiệu ứng).');
});
document.querySelector('[data-film="paste"]').addEventListener('click', () => {
  if (!clip) return;
  let targets = items.map((it, i) => i).filter((i) => items[i].sel);
  if (!targets.length) targets = [cur];
  for (const i of targets) {
    if (i === cur) {
      sliders.forEach((el) => { const k = keyOf(el); if (k in clip.v) { el.value = clip.v[k]; showVal(el); } });
      clearPreset(); applyLip(clip.lip); if (clip.blush) applyBlush(clip.blush); if (clip.brow) applyBrow(clip.brow); if (clip.bloom) applyBloom(clip.bloom); Curve.set(clip.curve || null); Blend.set(clip.blend || null); syncSoft(); applyAll(); Hist.commit();
    } else { // ảnh khác: ghi vào trạng thái của ảnh đó, áp dụng khi mở ảnh
      const it = items[i]; it.st = it.st || blankState();
      it.st = { ...it.st, v: it.st.v.map((val, k) => (keyOf(sliders[k]) in clip.v ? clip.v[keyOf(sliders[k])] : val)), lip: { ...clip.lip }, blush: clip.blush ? { ...clip.blush } : it.st.blush, brow: clip.brow ? { ...clip.brow } : it.st.brow, bloom: clip.bloom ? { ...clip.bloom } : it.st.bloom, curve: clip.curve || null, blend: clip.blend || null, pre: null };
      it.hist = null;
    }
  }
  renderFilm(); // cập nhật dấu "Đã sửa"
  say(`Đã dán hiệu ứng cho ${targets.length} ảnh.`);
});
document.addEventListener('keydown', (e) => { // Ctrl/Cmd + C: sao chép hiệu ứng của ảnh đang mở · Ctrl/Cmd + V: dán sang ảnh đang mở (hoặc các ảnh đã tích chọn)
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; const k = e.key.toLowerCase(); if (k !== 'c' && k !== 'v') return;
  if (!app.classList.contains('is-edit') || !imgOn || view.classList.contains('is-collage')) return;
  if (e.target.closest?.('input:not([type="range"]):not([type="checkbox"]):not([type="color"]), textarea, select, [contenteditable="true"]') || window.getSelection()?.toString()) return; // đang gõ chữ / bôi chọn chữ: để nguyên chép dán của trình duyệt
  const b = document.querySelector(`[data-film="${k === 'c' ? 'copy' : 'paste'}"]`); if (!b || b.disabled) return;
  e.preventDefault(); b.click();
});
document.querySelector('[data-film="del"]').addEventListener('click', () => { const p = items.map((it, i) => (it.sel ? i : -1)).filter((i) => i >= 0); removeMany(p.length ? p : [cur]); });
document.addEventListener('keydown', (e) => { // Ctrl/Cmd + A: chọn tất cả ảnh trong dải (khi không đang gõ chữ)
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'a' || items.length < 2) return;
  if (!app.classList.contains('is-edit') || view.classList.contains('is-collage') || e.target.closest?.('input:not([type="range"]):not([type="checkbox"]):not([type="color"]), textarea, select, [contenteditable="true"]')) return;
  e.preventDefault(); if (items.every((it) => it.sel)) { clearSel(); return; } items.forEach((it) => { it.sel = true; }); renderFilm();
});
document.querySelector('[data-film="none"]').addEventListener('click', clearSel);
document.addEventListener('keydown', (e) => { // Esc: bỏ chọn ảnh (khi không đang gõ chữ / mở menu tải)
  if (e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey || !app.classList.contains('is-edit') || !items.some((it) => it.sel)) return;
  if (e.target.closest?.('input:not([type="range"]):not([type="checkbox"]):not([type="color"]), textarea, select, [contenteditable="true"]')) return;
  clearSel();
});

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
async function zipItems(idxs) { // xử lý lần lượt các ảnh trong idxs rồi gói vào một tệp ZIP
  if (zipping || !idxs.length) return; zipping = true;
  saveCur(); const keep = cur, files = [], used = new Set();
  try {
    for (let k = 0; k < idxs.length; k++) {
      const i = idxs[k]; say(`Đang xử lý ảnh ${k + 1}/${idxs.length}…`);
      cur = i; await showItem(items[i]);
      const blob = await ed.toBlob('image/jpeg', 0.95); if (!blob) continue;
      let nm = `${items[i].name}-xuanhao.jpg`, n = 2; while (used.has(nm)) nm = `${items[i].name}-xuanhao-${n++}.jpg`; used.add(nm);
      files.push({ name: nm, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    download(makeZip(files), 'anh-xuanhao.zip');
    say(`Đã tải ${files.length} ảnh trong tệp ZIP.`);
  } catch (e) { say('Chưa tạo được tệp ZIP. Bạn thử lại nhé.', true); }
  cur = keep; renderFilm(); await showItem(items[keep]); zipping = false;
}
// nút mũi tên cạnh "Tải ảnh về": tải ảnh đang mở / các ảnh đã chọn / tất cả (ZIP)
// chiều cao thanh dưới đổi theo dải ảnh (hiện/ẩn) → bảng Lịch sử sát mép trên thanh
{ const ced = $('.ce-ed'), bar = $('.ce-bar'); if (window.ResizeObserver && ced && bar) new ResizeObserver(() => ced.style.setProperty('--barh', bar.offsetHeight + 'px')).observe(bar); }
const dlMenu = $('.ce-dlmenu'), saveBtn = $('.ce-save'), dlSel = dlMenu.querySelector('[data-dl="sel"]'), dlAll = dlMenu.querySelector('[data-dl="all"]');
const dlClose = () => { dlMenu.hidden = true; saveBtn.setAttribute('aria-expanded', 'false'); };
document.addEventListener('click', (e) => { if (!dlMenu.hidden && !e.target.closest('.ce-dl')) dlClose(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlMenu.hidden) { dlClose(); e.stopPropagation(); } }, true);
dlMenu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-dl]'); if (!b) return; dlClose();
  if (b.dataset.dl === 'one') saveOne();
  else zipItems(b.dataset.dl === 'sel' ? items.map((it, i) => (it.sel ? i : -1)).filter((i) => i >= 0) : items.map((it, i) => i));
});

// ---- Thu gọn kiểu Lightroom (máy tính), 2 vùng RIÊNG: thanh trên (kèm Tải ảnh về) · phần dưới (công cụ + dải ảnh). Bấm mũi tên = ẩn vùng đó; đã ẩn: rê chuột sát mép (hoặc vào mũi tên) thì hiện tạm, rời ra thì đóng; bấm mũi tên để mở hẳn ----
{
  const ced = $('.ce-ed'), KEY = 'ce-fold3', stage = $('.ce-stage');
  const Z2 = {
    top: { nm: 'thanh trên', tab: $('.ce-fold--top'), els: () => [$('.ce-top'), $('.ce-dl'), $('.ce-edge--top')] },
    bot: { nm: 'thanh công cụ và dải ảnh', tab: $('.ce-fold--bot'), els: () => [$('.ce-bar'), $('.ce-edge--bot')] },
  };
  let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { st = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* chế độ riêng tư */ } };
  for (const [k, z] of Object.entries(Z2)) {
    let t = 0;
    const set = (off, keep = false) => {
      ced.classList.toggle('is-' + k + '-off', off); ced.classList.remove('is-' + k + '-peek');
      const txt = (off ? 'Mở lại ' : 'Ẩn ') + z.nm; z.tab.setAttribute('aria-expanded', String(!off)); z.tab.setAttribute('aria-label', txt); z.tab.title = txt;
      if (!keep) { st[k] = off ? 1 : 0; save(); }
    };
    const on = () => { clearTimeout(t); if (ced.classList.contains('is-' + k + '-off')) ced.classList.add('is-' + k + '-peek'); };
    const keepOpen = (e) => !!e && (e.matches(':hover') || !!e.querySelector?.(':focus-visible') || e.matches(':focus-visible')); // chỉ giữ mở khi chuột còn trên đó hoặc đang điều khiển bằng bàn phím (bấm chuột vào nút bên trong KHÔNG giữ thanh mở mãi)
    const off = () => { clearTimeout(t); t = setTimeout(() => { if (!z.els().concat(z.tab).some(keepOpen) && dlMenu.hidden) ced.classList.remove('is-' + k + '-peek'); }, 320); };
    z.tab.addEventListener('click', () => { set(!ced.classList.contains('is-' + k + '-off')); z.tab.blur(); z.tab.classList.add('is-cool'); document.addEventListener('pointermove', () => z.tab.classList.remove('is-cool'), { once: true }); }); // sau khi bấm: bỏ focus + tắt hiệu ứng rê cho tới khi chuột nhúc nhích (tam giác vừa trượt đi, trình duyệt chưa kịp cập nhật :hover)
    for (const e of z.els().concat(z.tab)) { e?.addEventListener('pointerenter', on); e?.addEventListener('pointerleave', off); }
    if (st[k]) set(true, true);
  }
  // các mũi tên canh giữa phần ảnh (không lệch theo cột công cụ)
  if (window.ResizeObserver) new ResizeObserver(() => { const r = stage.getBoundingClientRect(), e = ced.getBoundingClientRect(); ced.style.setProperty('--sc', Math.round(r.left - e.left + r.width / 2) + 'px'); }).observe(stage);
}

// độ rộng nút Tải ảnh về (đổi khi có ≥2 ảnh vì có dấu ▾) → thanh trên chừa đúng chỗ, các nút canh đều lề
{ const dl = $('.ce-dl'), ced = $('.ce-ed'); if (window.ResizeObserver && dl && ced) { const f = () => ced.style.setProperty('--dlw', Math.round(ced.getBoundingClientRect().right - dl.getBoundingClientRect().left) + 'px'); const ro = new ResizeObserver(f); ro.observe(dl); ro.observe(ced); } }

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
[...panel.querySelectorAll('.ce-row'), ...view.querySelectorAll('.ce-brushpop .ce-row')].forEach((row) => { // gồm cả 2 thanh trong bảng chuột phải của cọ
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
// tab Màu sắc gộp: chuyển giữa Trộn màu và Phối màu
panel.querySelectorAll('.ce-sub__b').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.sub; panel.querySelectorAll('.ce-sub__b').forEach((o) => { const on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-selected', String(on)); });
  panel.querySelectorAll('.ce-subp').forEach((p) => { p.hidden = p.dataset.sub !== k; });
}));
// núm đã kéo (is-lit) vẫn lấp lánh: thỉnh thoảng toả một ngôi sao tại điểm đó (chỉ thanh đang nhìn thấy, tab đang mở)
if (!calmFx) setInterval(() => {
  if (document.hidden) return;
  for (const r of idle) if (r.row.classList.contains('is-lit') && !r.row.classList.contains('is-drag') && r.row.offsetParent) { r.star(r.thumbX()); if (Math.random() < 0.5) r.star(r.thumbX()); }
}, 600);

document.querySelectorAll('.ce-reset').forEach((b) => b.addEventListener('click', () => { zero(); ed.clearWarp(); ed.setHeals([]); ed.setMkStrokes([]); Crop.set(null); Curve.set(null); Blend.set(null); markSecs(); syncLiq(); Hist.commit(); })); // đặt lại tất cả (vẫn hoàn tác được)
$('.ce-pfoot').addEventListener('click', (e) => { e.target.closest('button')?.blur(); }); // bấm xong thả focus: không còn viền dính quanh nút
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
// phím Y (như Lightroom): bật / tắt thanh Trước / Sau — bấm đúng nút "Trước / Sau" nên mọi ràng buộc (đang cắt ảnh…) giữ nguyên
addEventListener('keydown', (e) => {
  if ((e.key !== 'y' && e.key !== 'Y') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !imgOn || view.hidden) return;
  const t = document.activeElement; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox' || t.isContentEditable)) return;
  e.preventDefault(); $('.ce-cmpbtn')?.click();
});

// tải ảnh về: 1 ảnh → tải thẳng (JPG, giữ kích thước đang chỉnh); nhiều ảnh → bấm mở danh sách lựa chọn (ảnh đang mở / đã chọn / tất cả)
async function saveOne() {
  const blob = await ed.toBlob('image/jpeg', 0.95);
  if (!blob) { say('Chưa lưu được ảnh. Bạn thử lại nhé.', true); return; }
  download(blob, `${fileName}-xuanhao.jpg`);
  say('Đã lưu ảnh về máy.');
}
saveBtn.addEventListener('click', () => {
  if (items.length < 2) { saveOne(); return; }
  const open = dlMenu.hidden; dlMenu.hidden = !open; saveBtn.setAttribute('aria-expanded', String(open));
});

// ---------- Ghép ảnh Trước / Sau: ảnh gốc + ảnh đã chỉnh (cùng khung cắt) ghép thành MỘT ảnh để khoe. Vẽ hoàn toàn trên máy (canvas 2D), xem trực tiếp trên khung ảnh ----------
const Collage = (() => {
  const g = $('.ce-group[data-g="collage"]'); if (!g) return null;
  const ov = document.createElement('div'); ov.className = 'ce-co'; ov.hidden = true;
  const cv = document.createElement('canvas'); cv.className = 'ce-co__cv'; ov.append(cv); view.append(ov);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'dblclick', 'contextmenu']) ov.addEventListener(t, (e) => e.stopPropagation());
  ov.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  const S = { mode: 'ba', lay: 'side', ratio: 'auto', gap: 0.25, rad: 0.2, pos: 0.5, sz: 0.5, labels: true, tb: 'Trước', ta: 'Sau', at: 'top', bg: '#f4ebdc' };
  let cB = null, cA = null, open = false, cellAR = 1, lastCells = []; // cB/cA = ảnh gốc / ảnh đã chỉnh chụp từ bộ xử lý
  const SD = { b: { c: null, fx: 0.5, fy: 0.5 }, a: { c: null, fx: 0.5, fy: 0.5 } }; // c = ảnh người dùng chọn thay; fx/fy = phần giữ lại khi cắt
  const el = {}; for (const k of ['b', 'a']) { const q = g.querySelector('.ce-co__im[data-side="' + k + '"]'); el[k] = { t: q.querySelector('.ce-co__bt'), reset: q.querySelector('[data-co="reset"]'), file: q.querySelector('input[type=file]') }; }
  const bhint = g.querySelector('.ce-co__bh'), SP = (l) => l === 'split' || l === 'splitv' || l === 'dia1' || l === 'dia2';
  const ctrls = () => [...g.querySelectorAll('[data-co], .ce-co__in, #ce-co-gap, #ce-co-rad, #ce-co-pos, #ce-co-sz, #ce-co-mz')];
  const grab = () => { // chụp ảnh gốc + ảnh đã chỉnh từ bộ xử lý (tối đa 2400px cạnh dài cho nhẹ)
    const one = (orig) => {
      ed.showOriginal(orig); const k = Math.min(1, 2400 / Math.max(canvas.width, canvas.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(canvas.width * k)); c.height = Math.max(1, Math.round(canvas.height * k)); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); return c;
    };
    cB = one(true); cA = one(false); ed.renderNow();
  };
  const rr = (x, X, Y, W, H, r) => { r = Math.max(0, Math.min(r, W / 2, H / 2)); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); };
  const cover = (x, im, c, fx = 0.5, fy = 0.5) => { const k = Math.max(c.w / im.width, c.h / im.height), sw = c.w / k, sh = c.h / k; x.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, c.x, c.y, c.w, c.h); };
  const imgOf = (k) => SD[k].c || (k === 'b' ? cB : cA);
  const coverS = (x, k, c) => cover(x, imgOf(k), c, SD[k].fx, SD[k].fy);
  const drawThumb = () => { // ô nhỏ: cắt đúng theo ô trong ảnh ghép, kéo để chọn phần giữ lại
    if (!cA) return; let any = false;
    for (const k of ['b', 'a']) {
      const im = imgOf(k), t = el[k].t, w = 240, h = Math.round(Math.min(400, Math.max(120, w / cellAR))); t.width = w; t.height = h; coverS(t.getContext('2d'), k, { x: 0, y: 0, w, h });
      const diff = Math.abs(im.width / im.height - cellAR) > 0.02; t.classList.toggle('is-drag', diff); any = any || diff; el[k].reset.hidden = !SD[k].c;
    }
    bhint.hidden = !any;
  };
  const knobR = (c) => Math.max(14, Math.min(c.w, c.h) * 0.045); // bán kính núm kéo (xem trong ảnh ghép)
  const splitLine = (c) => { // vùng ảnh Sau (poly), 2 đầu đường chia, tâm núm và góc xoay núm
    const big = c.w + c.h;
    if (S.lay === 'splitv') { const ly = c.y + S.pos * c.h; return { poly: [[c.x - 1, ly], [c.x + c.w + 1, ly], [c.x + c.w + 1, c.y + c.h + 1], [c.x - 1, c.y + c.h + 1]], p1: [c.x, ly], p2: [c.x + c.w, ly], mx: c.x + c.w / 2, my: ly, ang: Math.PI / 2 }; }
    const lx = c.x + S.pos * c.w, s = S.lay === 'dia1' ? c.w / 2 : S.lay === 'dia2' ? -c.w / 2 : 0; // chéo đúng góc-góc: ở giữa, đường đi qua 2 góc đối diện của khung
    return { poly: [[lx + s, c.y - 1], [c.x + c.w + big, c.y - 1], [c.x + c.w + big, c.y + c.h + 1], [lx - s, c.y + c.h + 1]], p1: [lx + s, c.y], p2: [lx - s, c.y + c.h], mx: lx, my: c.y + c.h / 2, ang: Math.atan2(2 * s, c.h) };
  };
  const FONT = "'Manrope Variable', 'Manrope', sans-serif";
  const ensureFont = () => (document.fonts?.load ? Promise.all([document.fonts.load("800 24px 'Manrope Variable'", 'TRƯỚC SAU Trước Sau ẤẮỀỆỚỰ'), document.fonts.load("700 24px 'Manrope Variable'", 'TRƯỚC SAU')]).catch(() => {}) : Promise.resolve());
  const pill = (x, text, X0, Y, fs, hot, align) => { // nhãn "thạch kính bóng": Trước = kính mờ chữ trắng, Sau = vàng bóng có vệt sáng; không icon, không giãn chữ, font Manrope
    x.save(); x.font = '800 ' + fs + 'px ' + FONT; x.textBaseline = 'middle'; x.textAlign = 'left';
    const w = x.measureText(text).width + fs * 2.3, h = fs * 2.3, X = align === 'r' ? X0 - w : X0, cy = Y + h / 2;
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * 1.3; x.shadowOffsetY = fs * 0.4; x.beginPath(); rr(x, X, Y, w, h, h / 2);
    const g = x.createLinearGradient(0, Y, 0, Y + h);
    if (hot) { g.addColorStop(0, '#ffe9a8'); g.addColorStop(0.5, '#f2b84b'); g.addColorStop(1, '#d9902a'); } else { g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,.14)'); }
    x.fillStyle = g; x.fill(); x.shadowColor = 'transparent';
    const lw = Math.max(1, fs * 0.06); x.lineWidth = lw; x.strokeStyle = hot ? 'rgba(255,246,214,.9)' : 'rgba(255,255,255,.6)'; x.beginPath(); rr(x, X + lw / 2, Y + lw / 2, w - lw, h - lw, h / 2); x.stroke();
    x.save(); x.beginPath(); rr(x, X + fs * 0.15, Y + fs * 0.12, w - fs * 0.3, h * 0.46, h / 2); x.clip();
    const gl = x.createLinearGradient(0, Y, 0, Y + h * 0.5); gl.addColorStop(0, 'rgba(255,255,255,' + (hot ? 0.55 : 0.3) + ')'); gl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.fillRect(X, Y, w, h); x.restore();
    x.fillStyle = hot ? '#4a2c08' : '#fff'; x.shadowColor = hot ? 'rgba(255,240,200,.6)' : 'rgba(0,0,0,.35)'; x.shadowBlur = hot ? 0 : fs * 0.25; x.shadowOffsetY = fs * 0.04;
    x.fillText(text, X + fs * 1.15, cy + fs * 0.04); x.restore();
  };
  const compose = (c, long) => {
    const A0 = imgOf('a'), w = A0.width, h = A0.height, R = S.ratio === 'auto' ? 0 : +S.ratio;
    let W, H, gp;
    if (!R) { const g0 = S.gap * 0.05 * Math.min(w, h), nw = S.lay === 'side' ? 2 * w + 3 * g0 : w + 2 * g0, nh = S.lay === 'stack' ? 2 * h + 3 * g0 : h + 2 * g0, k = long / Math.max(nw, nh); W = Math.round(nw * k); H = Math.round(nh * k); gp = g0 * k; }
    else { if (R >= 1) { W = long; H = Math.round(long / R); } else { H = long; W = Math.round(long * R); } gp = S.gap * 0.03 * Math.min(W, H); }
    c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = S.bg; x.fillRect(0, 0, W, H);
    const ix = gp, iy = gp, iw = W - 2 * gp, ih = H - 2 * gp; let cells;
    if (S.lay === 'side') { const cw = (iw - gp) / 2; cells = [{ x: ix, y: iy, w: cw, h: ih }, { x: ix + cw + gp, y: iy, w: cw, h: ih }]; }
    else if (S.lay === 'stack') { const ch = (ih - gp) / 2; cells = [{ x: ix, y: iy, w: iw, h: ch }, { x: ix, y: iy + ch + gp, w: iw, h: ch }]; }
    else cells = [{ x: ix, y: iy, w: iw, h: ih }];
    for (const [i, c1] of cells.entries()) {
      const rad = S.rad * 0.12 * Math.min(c1.w, c1.h); x.save(); x.beginPath(); rr(x, c1.x, c1.y, c1.w, c1.h, rad); x.clip();
      if (SP(S.lay)) { coverS(x, 'b', c1); const L = splitLine(c1); x.save(); x.beginPath(); L.poly.forEach((pt, n) => (n ? x.lineTo(pt[0], pt[1]) : x.moveTo(pt[0], pt[1]))); x.closePath(); x.clip(); coverS(x, 'a', c1); x.restore(); }
      else if (i) coverS(x, 'a', c1); else coverS(x, 'b', c1);
      x.restore();
    }
    cellAR = cells[0].w / cells[0].h; lastCells = cells;
    if (SP(S.lay)) { // đường chia + núm kéo: cùng kiểu thanh so sánh Trước/Sau trong app (nét kem + quầng vàng, núm tối viền kem, 2 mũi tên), xoay theo hướng đường
      const c1 = cells[0], L = splitLine(c1), r = knobR(c1), u = r / 20; // u = 1px của núm 40px trong app
      x.save(); x.beginPath(); rr(x, c1.x, c1.y, c1.w, c1.h, S.rad * 0.12 * Math.min(c1.w, c1.h)); x.clip();
      const dx = L.p2[0] - L.p1[0], dy = L.p2[1] - L.p1[1], dl = Math.hypot(dx, dy) || 1, ex = (dx / dl) * r, ey = (dy / dl) * r;
      x.lineCap = 'butt'; x.beginPath(); x.moveTo(L.p1[0] - ex, L.p1[1] - ey); x.lineTo(L.p2[0] + ex, L.p2[1] + ey);
      x.strokeStyle = 'rgba(18,13,9,.5)'; x.lineWidth = 4 * u; x.stroke(); // viền tối mảnh
      x.shadowColor = 'rgba(255,214,140,.7)'; x.shadowBlur = 16 * u; x.strokeStyle = '#f4ebdc'; x.lineWidth = 2 * u; x.stroke(); x.shadowColor = 'transparent'; // nét kem + quầng vàng
      x.translate(L.mx, L.my); x.rotate(L.ang);
      x.shadowColor = 'rgba(255,214,140,.65)'; x.shadowBlur = 18 * u; x.beginPath(); x.arc(0, 0, r, 0, 6.2832); x.fillStyle = 'rgba(18,13,9,.82)'; x.fill(); x.shadowColor = 'transparent';
      x.lineWidth = 2 * u; x.strokeStyle = '#f4ebdc'; x.stroke(); // viền kem
      x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2 * u; const k = 6.5 * u, hh = 4.6 * u, dd = 2.5 * u; // hai mũi tên ‹ ›
      x.beginPath(); x.moveTo(-k + dd, -hh); x.lineTo(-k - dd, 0); x.lineTo(-k + dd, hh); x.moveTo(k - dd, -hh); x.lineTo(k + dd, 0); x.lineTo(k - dd, hh); x.stroke(); x.restore();
    }
    if (S.labels) {
      const m = cells[0], fs = Math.max(10, Math.min(m.w, m.h) * (0.016 + 0.04 * S.sz)), pad = fs * 1.2, hgt = fs * 2.3, ty = (c1) => (S.at === 'top' ? c1.y + pad : c1.y + c1.h - pad - hgt);
      const bot = m.y + m.h - pad - hgt;
      if (S.lay === 'split') { if (S.tb) pill(x, S.tb, m.x + pad, ty(m), fs, false, 'l'); if (S.ta) pill(x, S.ta, m.x + m.w - pad, ty(m), fs, true, 'r'); }
      else if (S.lay === 'splitv') { if (S.tb) pill(x, S.tb, m.x + pad, m.y + pad, fs, false, 'l'); if (S.ta) pill(x, S.ta, m.x + pad, bot, fs, true, 'l'); }
      else if (S.lay === 'dia1') { if (S.tb) pill(x, S.tb, m.x + pad, m.y + pad, fs, false, 'l'); if (S.ta) pill(x, S.ta, m.x + m.w - pad, bot, fs, true, 'r'); }
      else if (S.lay === 'dia2') { if (S.tb) pill(x, S.tb, m.x + pad, bot, fs, false, 'l'); if (S.ta) pill(x, S.ta, m.x + m.w - pad, m.y + pad, fs, true, 'r'); }
      else { if (S.tb) pill(x, S.tb, cells[0].x + pad, ty(cells[0]), fs, false, 'l'); if (S.ta) pill(x, S.ta, cells[1].x + pad, ty(cells[1]), fs, true, 'l'); }
    }
  };
  const natLong = () => { const A0 = imgOf('a'), w = A0.width, h = A0.height, g0 = S.gap * 0.05 * Math.min(w, h); return Math.max(S.lay === 'side' ? 2 * w + 3 * g0 : w + 2 * g0, S.lay === 'stack' ? 2 * h + 3 * g0 : h + 2 * g0); };
  // ---------- Ghép nhiều ảnh: khung mẫu, bấm ô để thêm ảnh, kéo ảnh trong ô để chọn phần giữ lại, đổi chỗ ----------
  const rowsT = (cs) => { const o = []; cs.forEach((n, r) => { for (let i = 0; i < n; i++) o.push([i / n, r / cs.length, (i + 1) / n, (r + 1) / cs.length]); }); return o; };
  const colsT = (cs) => rowsT(cs).map(([a, b, c, d]) => [b, a, d, c]);
  const rowT = (y0, y1, n, x0 = 0, x1 = 1) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / n, y0, x0 + (x1 - x0) * (i + 1) / n, y1]);
  const TPL = {
    2: [rowsT([1, 1]), colsT([1, 1]), [[0, 0, 0.62, 1], [0.62, 0, 1, 1]], [[0, 0, 0.38, 1], [0.38, 0, 1, 1]], [[0, 0, 1, 0.62], [0, 0.62, 1, 1]], [[0, 0, 1, 0.38], [0, 0.38, 1, 1]]],
    3: [[[0, 0, 0.6, 1], [0.6, 0, 1, 0.5], [0.6, 0.5, 1, 1]], [[0, 0, 1, 0.6], [0, 0.6, 0.5, 1], [0.5, 0.6, 1, 1]], rowsT([1, 1, 1]), colsT([1, 1, 1]),
      [[0, 0, 0.4, 0.5], [0, 0.5, 0.4, 1], [0.4, 0, 1, 1]], [[0, 0, 0.5, 0.4], [0.5, 0, 1, 0.4], [0, 0.4, 1, 1]], [[0, 0, 0.25, 1], [0.25, 0, 0.75, 1], [0.75, 0, 1, 1]]],
    4: [rowsT([2, 2]), [[0, 0, 1, 0.6], ...rowT(0.6, 1, 3)], [[0, 0, 0.6, 1], [0.6, 0, 1, 1 / 3], [0.6, 1 / 3, 1, 2 / 3], [0.6, 2 / 3, 1, 1]], [[0, 0, 0.5, 0.6], [0, 0.6, 0.5, 1], [0.5, 0, 1, 0.4], [0.5, 0.4, 1, 1]],
      [[0, 0, 0.4, 1 / 3], [0, 1 / 3, 0.4, 2 / 3], [0, 2 / 3, 0.4, 1], [0.4, 0, 1, 1]], [...rowT(0, 0.4, 3), [0, 0.4, 1, 1]], rowsT([1, 1, 1, 1]), [[0, 0, 0.5, 1], [0.5, 0, 1, 0.5], [0.5, 0.5, 0.75, 1], [0.75, 0.5, 1, 1]]],
    5: [rowsT([2, 3]), rowsT([3, 2]), [[0, 0, 0.5, 1], [0.5, 0, 0.75, 0.5], [0.75, 0, 1, 0.5], [0.5, 0.5, 0.75, 1], [0.75, 0.5, 1, 1]],
      [[0, 0, 1, 0.5], ...rowT(0.5, 1, 4)], [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.75], [0.5, 0.5, 1, 0.75], [0, 0.75, 0.5, 1], [0.5, 0.75, 1, 1]], [[0, 0, 0.5, 0.6], [0.5, 0, 1, 0.6], ...rowT(0.6, 1, 3)],
      [[0, 0, 0.5, 1], [0.5, 0, 1, 0.25], [0.5, 0.25, 1, 0.5], [0.5, 0.5, 1, 0.75], [0.5, 0.75, 1, 1]], [[0, 0, 0.5, 0.5], [0, 0.5, 0.5, 1], [0.5, 0, 1, 1 / 3], [0.5, 1 / 3, 1, 2 / 3], [0.5, 2 / 3, 1, 1]], [[0.5, 0, 1, 1], [0, 0, 0.25, 0.5], [0.25, 0, 0.5, 0.5], [0, 0.5, 0.25, 1], [0.25, 0.5, 0.5, 1]]],
    6: [rowsT([2, 2, 2]), rowsT([3, 3]), [[0, 0, 2 / 3, 2 / 3], [2 / 3, 0, 1, 1 / 3], [2 / 3, 1 / 3, 1, 2 / 3], [0, 2 / 3, 1 / 3, 1], [1 / 3, 2 / 3, 2 / 3, 1], [2 / 3, 2 / 3, 1, 1]],
      rowsT([1, 2, 3]), rowsT([2, 4]), rowsT([4, 2]), [[0, 0, 0.4, 1], [0.4, 0, 0.7, 0.5], [0.7, 0, 1, 0.5], ...rowT(0.5, 1, 3, 0.4, 1)]],
    9: [rowsT([3, 3, 3]), rowsT([2, 3, 4]), rowsT([4, 1, 4]), rowsT([1, 4, 4]), rowsT([3, 2, 4]),
      [[0, 0, 0.5, 0.5], [0.5, 0, 0.75, 0.25], [0.75, 0, 1, 0.25], [0.5, 0.25, 0.75, 0.5], [0.75, 0.25, 1, 0.5], ...rowT(0.5, 1, 4)]],
  };
  const M = { n: 4, t: 0, ratio: 0.8, sel: -1, swap: false, init: false, rects: [], cells: Array.from({ length: 9 }, () => ({ c: null, fx: 0.5, fy: 0.5, z: 1, rot: 0, auto: false })) };
  const mrects = (W, H, gp) => {
    const ix = gp, iy = gp, iw = W - 2 * gp, ih = H - 2 * gp, h = gp / 2, e = 1e-6;
    return TPL[M.n][M.t].map(([a, b, c, d]) => { const x0 = ix + a * iw + (a > e ? h : 0), y0 = iy + b * ih + (b > e ? h : 0), x1 = ix + c * iw - (c < 1 - e ? h : 0), y1 = iy + d * ih - (d < 1 - e ? h : 0); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; });
  };
  const mfit = (c, cell) => { // cỡ ảnh phủ kín ô kể cả khi xoay; bw/bh = khung bao của ô trong hệ toạ độ của ảnh
    const im = cell.c, th = cell.rot || 0, cs = Math.abs(Math.cos(th)), sn = Math.abs(Math.sin(th)), bw = c.w * cs + c.h * sn, bh = c.w * sn + c.h * cs, k = Math.max(bw / im.width, bh / im.height) * cell.z;
    return { bw, bh, dw: im.width * k, dh: im.height * k };
  };
  const coverZ = (x, cell, c) => { const f = mfit(c, cell), ox = (cell.fx - 0.5) * (f.dw - f.bw), oy = (cell.fy - 0.5) * (f.dh - f.bh); x.translate(c.x + c.w / 2, c.y + c.h / 2); x.rotate(cell.rot || 0); x.drawImage(cell.c, -f.dw / 2 - ox, -f.dh / 2 - oy, f.dw, f.dh); };
  const knobOf = (r) => { const q = Math.max(13, Math.min(r.w, r.h) * 0.065); return { x: r.x + r.w / 2, y: r.y + q * 2.1, q }; };
  const mcompose = (c, long, ui) => {
    let W, H; if (M.ratio >= 1) { W = long; H = Math.round(long / M.ratio); } else { H = long; W = Math.round(long * M.ratio); }
    const gp = S.gap * 0.03 * Math.min(W, H); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = S.bg; x.fillRect(0, 0, W, H);
    const rs = mrects(W, H, gp);
    rs.forEach((r, i) => {
      const rad = S.rad * 0.12 * Math.min(r.w, r.h), cell = M.cells[i]; x.save(); x.beginPath(); rr(x, r.x, r.y, r.w, r.h, rad); x.clip();
      if (cell.c) coverZ(x, cell, r);
      else if (ui) { x.fillStyle = 'rgba(128,128,128,.2)'; x.fillRect(r.x, r.y, r.w, r.h); const q = Math.min(r.w, r.h) * 0.12; x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = Math.max(2, q * 0.22); x.lineCap = 'round'; x.beginPath(); x.moveTo(r.x + r.w / 2 - q, r.y + r.h / 2); x.lineTo(r.x + r.w / 2 + q, r.y + r.h / 2); x.moveTo(r.x + r.w / 2, r.y + r.h / 2 - q); x.lineTo(r.x + r.w / 2, r.y + r.h / 2 + q); x.stroke(); }
      x.restore();
    });
    if (ui && M.sel >= 0 && M.sel < rs.length) { const r = rs[M.sel]; x.save(); x.strokeStyle = M.swap ? '#7fd1ff' : '#f6c46e'; x.lineWidth = Math.max(3, W * 0.004); x.beginPath(); rr(x, r.x + 1, r.y + 1, r.w - 2, r.h - 2, S.rad * 0.12 * Math.min(r.w, r.h)); x.stroke(); x.restore();
      if (M.cells[M.sel].c) { const kb = knobOf(r), q = kb.q; x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = q * 0.6; x.fillStyle = '#fff'; x.beginPath(); x.arc(kb.x, kb.y, q, 0, 6.2832); x.fill(); x.shadowColor = 'transparent';
        x.strokeStyle = '#2a2118'; x.lineWidth = q * 0.14; x.lineCap = 'round'; x.lineJoin = 'round'; const a = q * 0.34; x.beginPath(); x.moveTo(kb.x - q * 0.28, kb.y - a); x.lineTo(kb.x - q * 0.58, kb.y); x.lineTo(kb.x - q * 0.28, kb.y + a); x.moveTo(kb.x + q * 0.28, kb.y - a); x.lineTo(kb.x + q * 0.58, kb.y); x.lineTo(kb.x + q * 0.28, kb.y + a); x.stroke(); // hai mũi tên trái / phải = xoay
        x.beginPath(); x.arc(kb.x, kb.y, q * 1.45, Math.PI * 1.18, Math.PI * 1.82); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = Math.max(2, q * 0.12); x.stroke(); x.restore(); }
    }
    return rs;
  };
  const mtpl = g.querySelector('.ce-co__tpl'), msel = g.querySelector('.ce-co__cell'), mzs = g.querySelector('#ce-co-mz'), mone = g.querySelector('.ce-co__mone'), mfile = g.querySelector('.ce-co__mfile');
  const buildTpl = () => {
    mtpl.innerHTML = '';
    TPL[M.n].forEach((rs, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ce-co__b ce-co__b--s ce-co__tp' + (i === M.t ? ' is-on' : ''); b.dataset.co = 'mtpl'; b.dataset.v = String(i); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === M.t)); b.setAttribute('aria-label', 'Khung mẫu ' + (i + 1)); b.disabled = !open;
      b.innerHTML = '<svg viewBox="0 0 30 40" aria-hidden="true">' + rs.map(([a, b2, c, d]) => '<rect x="' + (1 + a * 28 + 0.6).toFixed(2) + '" y="' + (1 + b2 * 38 + 0.6).toFixed(2) + '" width="' + ((c - a) * 28 - 1.2).toFixed(2) + '" height="' + ((d - b2) * 38 - 1.2).toFixed(2) + '" rx="1"/>').join('') + '</svg>';
      mtpl.append(b);
    });
  };
  const mpanel = () => {
    const c = M.sel >= 0 ? M.cells[M.sel] : null; msel.hidden = !(c && c.c);
    if (c && c.c) { mzs.value = c.z; mzs.parentElement.querySelector('output').textContent = c.z.toFixed(1) + '×'; paint(mzs); }
    const sw = g.querySelector('[data-co="mcell"][data-v="swap"]'); sw.classList.toggle('is-on', M.swap);
  };
  let mdraw = () => {
    if (!M.init && cA) { M.init = true; const c0 = M.cells[0]; if (!c0.c) { c0.c = cA; c0.fx = c0.fy = 0.5; c0.z = 1; c0.rot = 0; c0.auto = true; } } // ô đầu tự lấy ảnh đang chỉnh
    M.rects = mcompose(cv, 1400, true); mpanel();
  };
  const toCanvas = async (f) => { const bm = await createImageBitmap(f), k = Math.min(1, 2400 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close?.(); return c; };
  const setCell = (i, c) => { const cell = M.cells[i]; cell.c = c; cell.fx = cell.fy = 0.5; cell.z = 1; cell.rot = 0; cell.auto = false; };
  let pickIdx = -1;
  mone.addEventListener('change', async () => {
    const f = mone.files?.[0]; mone.value = ''; if (!f || pickIdx < 0) return;
    try { setCell(pickIdx, await toCanvas(f)); M.sel = pickIdx; mdraw(); say('Đã thêm ảnh vào ô. Kéo ảnh để chọn phần giữ lại.'); } catch { say('Không mở được ảnh này. Bạn thử ảnh khác nhé.', true); }
  });
  mfile.addEventListener('change', async () => { // nhiều ảnh cùng lúc: lấp các ô còn trống theo thứ tự
    const fl = [...(mfile.files || [])]; mfile.value = ''; if (!fl.length) return; let put = 0, i = 0;
    for (const f of fl) { while (i < M.n && M.cells[i].c) i++; if (i >= M.n) break; try { setCell(i, await toCanvas(f)); put++; i++; } catch { /* bỏ qua file lỗi */ } }
    mdraw(); say(put < fl.length ? 'Đã thêm ' + put + ' ảnh. Còn ' + (fl.length - put) + ' ảnh chưa có chỗ, chọn số ảnh lớn hơn nhé.' : 'Đã thêm ' + put + ' ảnh.');
  });
  const mpt = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  let md = null;
  cv.addEventListener('pointerdown', (e) => {
    if (S.mode !== 'multi') return; const p = mpt(e), i = M.rects.findIndex((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (M.sel >= 0 && M.cells[M.sel]?.c && M.rects[M.sel]) { const r = M.rects[M.sel], kb = knobOf(r); if (Math.hypot(p.x - kb.x, p.y - kb.y) <= kb.q * 1.5) { md = { rot: true, i: M.sel, a0: Math.atan2(p.y - (r.y + r.h / 2), p.x - (r.x + r.w / 2)), r0: M.cells[M.sel].rot || 0, moved: true }; cv.setPointerCapture(e.pointerId); return; } }
    if (i < 0) { M.sel = -1; M.swap = false; mdraw(); return; }
    md = { i, x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!md) return;
    if (md.rot) { // kéo núm: xoay ảnh quanh tâm ô, bám 0° / 90° khi gần
      const r = M.rects[md.i], p = mpt(e); let th = md.r0 + (Math.atan2(p.y - (r.y + r.h / 2), p.x - (r.x + r.w / 2)) - md.a0);
      th = Math.atan2(Math.sin(th), Math.cos(th)); const snap = Math.PI / 2, near = Math.round(th / snap) * snap; if (Math.abs(th - near) < 0.045) th = near; M.cells[md.i].rot = th; mdraw(); return;
    }
    if (!md.moved && Math.hypot(e.clientX - md.x, e.clientY - md.y) < 5) return; md.moved = true;
    const cell = M.cells[md.i]; if (!cell.c) return; const rect = cv.getBoundingClientRect(), sc = cv.width / rect.width, f = mfit(M.rects[md.i], cell), th = cell.rot || 0, cs = Math.cos(th), sn = Math.sin(th);
    const dx = (e.clientX - md.x) * sc, dy = (e.clientY - md.y) * sc, ix = dx * cs + dy * sn, iy = -dx * sn + dy * cs, ox = f.dw - f.bw, oy = f.dh - f.bh; // đổi nét kéo về hệ toạ độ của ảnh
    if (ox > 1) cell.fx = Math.min(1, Math.max(0, cell.fx - ix / ox)); if (oy > 1) cell.fy = Math.min(1, Math.max(0, cell.fy - iy / oy));
    md.x = e.clientX; md.y = e.clientY; mdraw();
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => {
    if (!md) return; const m = md; md = null; if (m.moved || m.rot) return; // chỉ bấm, không kéo
    if (M.swap && M.sel >= 0 && m.i !== M.sel) { const a = M.cells[M.sel]; M.cells[M.sel] = M.cells[m.i]; M.cells[m.i] = a; M.sel = m.i; M.swap = false; mdraw(); say('Đã đổi chỗ hai ảnh.'); return; }
    M.swap = false; M.sel = m.i; if (!M.cells[m.i].c) { pickIdx = m.i; mone.click(); } mdraw();
  });
  cv.addEventListener('wheel', (e) => { // lăn chuột trên ô có ảnh để phóng to / thu nhỏ
    if (S.mode !== 'multi') return; const p = mpt(e), i = M.rects.findIndex((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h); if (i < 0 || !M.cells[i].c) return;
    e.preventDefault(); e.stopPropagation(); const c = M.cells[i]; c.z = Math.min(3, Math.max(1, c.z * Math.exp(-e.deltaY * 0.0015))); M.sel = i; mdraw();
  }, { passive: false });
  document.addEventListener('keydown', (e) => { // Delete / Backspace: xoá ảnh trong ô đang chọn
    if (!open || S.mode !== 'multi' || M.sel < 0 || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
    const t = e.target; if (t && (t.closest?.('input, textarea, select, [contenteditable="true"]'))) return;
    if (!M.cells[M.sel].c) return; e.preventDefault(); e.stopPropagation(); const c = M.cells[M.sel]; c.c = null; c.auto = false; M.swap = false; mdraw(); say('Đã xoá ảnh trong ô.');
  }, true);
  mzs.addEventListener('input', () => { if (M.sel < 0) return; M.cells[M.sel].z = +mzs.value; mzs.parentElement.querySelector('output').textContent = (+mzs.value).toFixed(1) + '×'; paint(mzs); mdraw(); });
  const mdl = (png) => {
    if (!M.cells.slice(0, M.n).some((c) => c.c)) { say('Thêm ít nhất một ảnh rồi hãy tải nhé.', true); return; }
    const out = document.createElement('canvas'); mcompose(out, 3000, false);
    out.toBlob((blob) => { if (!blob) { say('Chưa lưu được ảnh ghép. Bạn thử lại nhé.', true); return; } download(blob, `${fileName}-ghep.${png ? 'png' : 'jpg'}`); say('Đã lưu ảnh ghép về máy.'); }, png ? 'image/png' : 'image/jpeg', 0.95);
  };
  let sdrag = false; // kéo đường chia ngay trên khung xem: chỉ bắt khi bấm gần đường / núm (bấm đúp vẫn là đổi ảnh)
  const nearLine = (p) => { if (S.mode !== 'ba' || !SP(S.lay) || !lastCells[0]) return false; const c = lastCells[0], L = splitLine(c), r = knobR(c) * 1.7, [ax, ay] = L.p1, [bx, by] = L.p2, vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p.x - (ax + t * vx), p.y - (ay + t * vy)) <= r; };
  const setPosAt = (e) => { const p = mpt(e), c = lastCells[0]; S.pos = Math.min(0.9, Math.max(0.1, S.lay === 'splitv' ? (p.y - c.y) / c.h : (p.x - c.x) / c.w)); const sl = g.querySelector('#ce-co-pos'); sl.value = S.pos; sl.parentElement.querySelector('output').textContent = Math.round(S.pos * 100); paint(sl); draw(); };
  cv.addEventListener('pointerdown', (e) => { if (!open || !nearLine(mpt(e))) return; sdrag = true; cv.setPointerCapture(e.pointerId); setPosAt(e); });
  cv.addEventListener('pointermove', (e) => { if (sdrag) setPosAt(e); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { sdrag = false; });
  const inPoly = (p, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p.y) !== (b[1] > p.y) && p.x < (b[0] - a[0]) * (p.y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
  cv.addEventListener('dblclick', (e) => { // nhấp đúp vào hình: đổi ảnh đó luôn
    if (!open) return; const p = mpt(e);
    if (S.mode === 'multi') { const i = M.rects.findIndex((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h); if (i < 0) return; pickIdx = i; M.sel = i; mone.click(); return; }
    let side = 'b';
    if (SP(S.lay)) side = inPoly(p, splitLine(lastCells[0]).poly) ? 'a' : 'b';
    else { const i = lastCells.findIndex((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h); if (i < 0) return; side = i ? 'a' : 'b'; }
    el[side].file.click();
  });
  const setMode = (v) => {
    S.mode = v; mark('mode', v); g.querySelectorAll('.ce-co__ba').forEach((e) => { e.hidden = v !== 'ba'; }); g.querySelector('.ce-co__mm').hidden = v !== 'multi'; cv.classList.toggle('is-multi', v === 'multi'); M.swap = false;
    if (v === 'multi') { buildTpl(); say('Ghép nhiều ảnh: bấm vào ô để thêm ảnh, kéo ảnh trong ô để chọn phần giữ lại.'); }
    draw();
  };
  buildTpl();
  const draw = () => { if (!cA) return; if (S.mode === 'multi') mdraw(); else { compose(cv, 1400); drawThumb(); } };
  coReset = () => { M.init = false; if (M.cells[0].auto) { M.cells[0].c = null; M.cells[0].auto = false; } for (const k of ['b', 'a']) { SD[k].c = null; SD[k].fx = SD[k].fy = 0.5; } if (open) draw(); else { el.b.reset.hidden = true; el.a.reset.hidden = true; } };
  const mark = (sel, v) => g.querySelectorAll('[data-co="' + sel + '"]').forEach((b) => { const on = b.dataset.v === String(v); b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  g.addEventListener('click', (e) => {
    const b = e.target.closest('[data-co]'); if (!b || b.disabled) return; const k = b.dataset.co, v = b.dataset.v;
    if (k === 'lay') { S.lay = v; mark('lay', v); g.querySelector('.ce-co__pos').hidden = !SP(v); draw(); }
    else if (k === 'ratio') { S.ratio = v; mark('ratio', v); draw(); }
    else if (k === 'at') { S.at = v; mark('at', v); draw(); }
    else if (k === 'bg') { S.bg = v; mark('bg', v); const pk = g.querySelector('.ce-co__s--pick'); pk.classList.remove('is-custom', 'is-on'); draw(); }
    else if (k === 'lab') { S.labels = !S.labels; b.classList.toggle('is-on', S.labels); b.setAttribute('aria-pressed', String(S.labels)); b.firstElementChild.textContent = S.labels ? 'Hiện nhãn' : 'Ẩn nhãn'; draw(); }
    else if (k === 'mode') setMode(v);
    else if (k === 'mcount') { M.n = +v; M.t = 0; M.sel = -1; M.swap = false; mark('mcount', v); buildTpl(); draw(); }
    else if (k === 'mtpl') { M.t = +v; mark('mtpl', v); draw(); }
    else if (k === 'mratio') { M.ratio = +v; mark('mratio', v); draw(); }
    else if (k === 'madd') mfile.click();
    else if (k === 'mcell') {
      if (M.sel < 0) return;
      if (v === 'repl') { pickIdx = M.sel; mone.click(); }
      else if (v === 'swap') { M.swap = !M.swap; if (M.swap) say('Bấm vào ô muốn đổi chỗ với ô đang chọn.'); mdraw(); }
      else if (v === 'del') { M.cells[M.sel].c = null; M.cells[M.sel].auto = false; M.swap = false; mdraw(); }
    }
    else if (k === 'pick') el[v].file.click();
    else if (k === 'reset') { SD[v].c = null; SD[v].fx = SD[v].fy = 0.5; draw(); say(v === 'b' ? 'Đã quay về ảnh gốc làm ảnh Trước.' : 'Đã quay về ảnh đã chỉnh làm ảnh Sau.'); }
    else if (k === 'dl') {
      if (S.mode === 'multi') { mdl(v === 'png'); return; }
      if (!cA) return; ensureFont().then(() => {
      if (!cA) return; const out = document.createElement('canvas'), png = v === 'png'; compose(out, S.ratio === 'auto' ? Math.min(4096, Math.round(natLong())) : 2880);
      out.toBlob((blob) => { if (!blob) { say('Chưa lưu được ảnh ghép. Bạn thử lại nhé.', true); return; } download(blob, `${fileName}-truoc-sau.${png ? 'png' : 'jpg'}`); say('Đã lưu ảnh ghép về máy.'); }, png ? 'image/png' : 'image/jpeg', 0.95);
      });
    }
  });
  for (const k of ['b', 'a']) {
    el[k].file.addEventListener('change', async () => { // đổi ảnh: ảnh khác, thu nhỏ cạnh dài 2400px
      const f = el[k].file.files?.[0]; el[k].file.value = ''; if (!f || !cA) return;
      try { const bm = await createImageBitmap(f), kk = Math.min(1, 2400 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * kk)); c.height = Math.max(1, Math.round(bm.height * kk)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close?.(); SD[k].c = c; SD[k].fx = SD[k].fy = 0.5; draw(); say('Đã đổi ' + (k === 'b' ? 'ảnh Trước' : 'ảnh Sau') + '. Kéo trên ảnh nhỏ nếu muốn chọn phần giữ lại.'); }
      catch { say('Không mở được ảnh này. Bạn thử ảnh khác nhé.', true); }
    });
    let drag = null; const t = el[k].t; // kéo trên ô nhỏ để chọn phần giữ lại khi ảnh khác tỉ lệ ô
    t.addEventListener('pointerdown', (e) => { if (!t.classList.contains('is-drag')) return; drag = { x: e.clientX, y: e.clientY }; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', (e) => {
      if (!drag) return; const im = imgOf(k), r = t.getBoundingClientRect(), sc = Math.max(r.width / im.width, r.height / im.height), ox = im.width * sc - r.width, oy = im.height * sc - r.height;
      if (ox > 1) SD[k].fx = Math.min(1, Math.max(0, SD[k].fx - (e.clientX - drag.x) / ox)); if (oy > 1) SD[k].fy = Math.min(1, Math.max(0, SD[k].fy - (e.clientY - drag.y) / oy)); drag = { x: e.clientX, y: e.clientY }; draw();
    });
    for (const ev of ['pointerup', 'pointercancel']) t.addEventListener(ev, () => { drag = null; });
  }
  g.querySelector('[data-co="bgc"]').addEventListener('input', (e) => { // màu nền tuỳ chọn
    S.bg = e.target.value; mark('bg', ''); const pk = e.target.parentElement; pk.style.setProperty('--c', S.bg); pk.classList.add('is-custom', 'is-on'); draw();
  });
  const sl = (id, key) => { const s = g.querySelector('#' + id), o = s.parentElement.querySelector('output'); s.addEventListener('input', () => { S[key] = +s.value; o.textContent = Math.round(S[key] * 100); paint(s); draw(); }); paint(s); };
  sl('ce-co-gap', 'gap'); sl('ce-co-rad', 'rad'); sl('ce-co-pos', 'pos'); sl('ce-co-sz', 'sz');
  g.querySelector('#ce-co-tb').addEventListener('input', (e) => { S.tb = e.target.value.trim(); draw(); });
  g.querySelector('#ce-co-ta').addEventListener('input', (e) => { S.ta = e.target.value.trim(); draw(); });
  groupHooks.push((gg) => {
    const act = gg === g && imgOn;
    if (act && !open) { grab(); open = true; ov.hidden = false; view.classList.add('is-collage'); ctrls().forEach((b) => { b.disabled = false; }); draw(); ensureFont().then(() => { if (open) draw(); }); say('Ghép ảnh Trước / Sau: chọn bố cục, tỉ lệ rồi bấm Tải.'); }
    else if (!act && open) { open = false; ov.hidden = true; view.classList.remove('is-collage'); cA = cB = null; ctrls().forEach((b) => { b.disabled = !imgOn; }); }
    else if (!act) ctrls().forEach((b) => { b.disabled = !imgOn; });
  });
  return { get open() { return open; } };
})();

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
initTour(app, shell.curtainOpened); // lời chào + tour hướng dẫn (lần đầu) · nút "Hướng dẫn" xem lại
