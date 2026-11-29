// Trang Chỉnh ảnh (/chinh-anh/): mở nhiều ảnh → chọn từng ảnh trên dải phim → kéo thanh → sao chép/dán hiệu ứng → tải về. Bộ xử lý: core/photoeditor.js (WebGL, chạy trên máy khách).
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
const quickUI = [...panel.querySelectorAll('.ce-preset, .ce-auto, [data-p], .ce-skinview, .ce-healbtn, [data-hs]')]; // Làm đẹp nhanh + xem vùng da
const lipBtns = [...panel.querySelectorAll('[data-lip]')]; // 3 màu son gợi ý
const blushBtns = [...panel.querySelectorAll('[data-blush]')], customBlush = $('#ce-blushcustom'); // 3 màu má gợi ý + tự chọn
const browBtns = [...panel.querySelectorAll('[data-brow]')], customBrow = $('#ce-browcustom'); // 3 màu chân mày gợi ý + tự chọn
const customLip = $('#ce-lipcustom'), undoB = $('[data-h="undo"]'), redoB = $('[data-h="redo"]');
const MAX_MB = 40;
let fileName = 'anh', hasFaces = false, loadId = 0, imgOn = false;

const ed = createEditor(canvas);
if (import.meta.env.DEV) window.__ed = ed; // chỉ khi chạy dev: để kiểm tra (ví dụ __ed.showMask(true) xem vùng da)
const say = (t, bad = false) => { msg.textContent = t; msg.classList.toggle('is-bad', bad); };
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
const moveInd = () => { const b = rails.find((r) => r.getAttribute('aria-pressed') === 'true'); if (b) railInd.style.transform = `translateY(${b.offsetTop + (b.offsetHeight - 30) / 2}px)`; };
addEventListener('resize', moveInd);
let curG = groups[0];
const setOpen = (g, open) => {
  g.classList.toggle('is-open', open); g.classList.remove('is-settled'); clearTimeout(g._t);
  g.querySelector('.ce-ghead').setAttribute('aria-expanded', String(open));
  if (open) g._t = setTimeout(() => g.classList.add('is-settled'), 380); // mở xong mới cho hiệu ứng sao bay ra ngoài mép nhóm
};
const showGroup = (g) => {
  curG = g; groups.forEach((o) => setOpen(o, o === g));
  rails.forEach((r) => r.setAttribute('aria-pressed', String(r.dataset.go === g.dataset.g)));
  const i = groups.indexOf(g);
  ptitle.textContent = g.querySelector('.ce-ghead .label').textContent.toLowerCase().replace(/^./, (c) => c.toUpperCase()); // tên nhóm (template viết hoa toàn bộ)
  picon.innerHTML = rails[i]?.querySelector('svg')?.outerHTML || ''; moveInd(); // biểu tượng nhóm cạnh tên
  panel.querySelector('.ce-pbody').scrollTop = 0;
};
const setPanel = (on) => { app.classList.toggle('is-closed', !on); requestAnimationFrame(() => dispatchEvent(new Event('resize'))); };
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
  const maxZ = () => Math.min(10, Math.max(4, canvas.width / Math.max(1, dw)));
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
  return { setOn, layout, load(src) { orig.width = src.width; orig.height = src.height; orig.getContext('2d').drawImage(src, 0, 0); }, get on() { return on; } };
})();

// ---------- Khoanh vùng khuôn mặt (khi máy tự tìm không ra: mặt nghiêng nhiều, mặt quá nhỏ, ánh sáng khó) ----------
const pickBtns = [...panel.querySelectorAll('.ce-facepick')];
const Pick = (() => {
  const box = $('.ce-pickbox');
  let on = false, drag = null;
  const set = (v) => { on = v; view.classList.toggle('is-pick', v); pickBtns.forEach((b) => { b.textContent = v ? 'Huỷ khoanh vùng' : 'Khoanh vùng khuôn mặt'; }); };
  const pos = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const draw = (a, b) => { const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]); box.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.abs(b[0] - a[0])}px;height:${Math.abs(b[1] - a[1])}px`; };
  const toImg = (p) => [(p[0] - Z.x) / (Z.dw * Z.z), (p[1] - Z.y) / (Z.dh * Z.z)]; // điểm trong khung → 0..1 của ảnh (gốc trên trái)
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
const Brush = { on: false, set() {}, hover() {}, down() {}, move() {}, up() {} };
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
}
function clearPreset() { preset = null; showPreset(); }
// Độ mềm viền (Làm đẹp nhanh): một thanh điều khiển cùng lúc Độ toả son, má, mắt, chân mày
const qSoft = $('#ce-qsoft'), SOFT_KEYS = ['lipSoft', 'blushSoft', 'eyeSoft', 'browSoft'];
function syncSoft() { const v = +$('#ce-lipSoft').value; qSoft.value = v; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft); }
qSoft.addEventListener('input', () => {
  const v = +qSoft.value; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft);
  SOFT_KEYS.forEach((k) => { const el = $('#ce-' + k); el.value = k === 'blushSoft' ? Math.min(1, v + 0.15) : v; showVal(el); }); // má luôn loang hơn môi một chút
  applyAll();
});
qSoft.addEventListener('change', () => Hist.commit());
function applyPreset(name, int) {
  const def = PRESETS[name];
  sliders.forEach((s) => {
    const k = keyOf(s), g = s.closest('.ce-group').dataset.g;
    if (!(k in def) && !['skin', 'face', 'makeup'].includes(g)) return; // chỉ đụng tới nhóm da/mặt/trang điểm và các thanh kiểu này nhắc tới; sáng/màu của anh giữ nguyên
    const z0 = zeroOf(s); let v = z0;
    if (k in def && !(s.hasAttribute('data-face') && !hasFaces)) v = /Soft$/.test(k) ? def[k] : z0 + (def[k] - z0) * int; // độ toả giữ nguyên, không nhân Cường độ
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

// Tự động chỉnh sáng: đo ảnh rồi cân lại độ sáng, tương phản, vùng sáng/tối (như nút "Auto" của các app chuyên nghiệp)
$('.ce-auto').addEventListener('click', () => {
  const src = ed.source, c = document.createElement('canvas'); c.width = 160; c.height = Math.max(1, Math.round(160 * src.height / src.width));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data, L = [];
  for (let i = 0; i < d.length; i += 4) L.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
  L.sort((a, b) => a - b);
  const q = (p) => L[Math.min(L.length - 1, Math.floor(L.length * p))], p5 = q(0.05), p50 = q(0.5), p95 = q(0.95);
  const ev = Math.max(-1.2, Math.min(1.2, 2.2 * Math.log2(0.46 / Math.max(p50, 0.03)) * 0.8)); // đưa vùng giữa về ~46% sáng
  const gain = Math.pow(2, ev / 2.2), lo = p5 * gain, hi = Math.min(1, p95 * gain);
  const set = { exposure: ev, contrast: Math.max(-0.1, Math.min(0.3, (0.82 - (hi - lo)) * 0.7)), highlights: hi > 0.96 ? -0.35 : hi > 0.9 ? -0.15 : 0, shadows: lo < 0.07 ? 0.3 : lo < 0.12 ? 0.15 : 0, vib: 0.12 };
  for (const [k, v] of Object.entries(set)) { const s = $('#ce-' + k); s.value = v; showVal(s); }
  clearPreset(); applyAll(); Hist.commit();
  say(`Đã tự chỉnh sáng (độ sáng ${set.exposure > 0 ? '+' : ''}${set.exposure.toFixed(2)}). Không ưng thì bấm Hoàn tác.`);
});

// ---------- Trạng thái của một ảnh = giá trị mọi thanh + màu son + nét cọ + kiểu có sẵn; dùng cho Hoàn tác, đổi ảnh, sao chép/dán ----------
const snapState = () => ({ v: sliders.map((s) => s.value), grid: ed.hasWarp ? ed.getGrid() : null, heals: ed.heals, lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, pre: preset ? { ...preset } : null });
const blankState = () => ({ v: sliders.map((s) => String(zeroOf(s))), grid: null, heals: [], lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, pre: null });
const applyState = (s) => {
  sliders.forEach((el, i) => { el.value = s.v[i]; showVal(el); });
  preset = s.pre ? { ...s.pre } : null; showPreset();
  applyLip(s.lip); if (s.blush) applyBlush(s.blush); if (s.brow) applyBrow(s.brow); syncSoft(); applyAll();
  if (s.grid) ed.setGrid(s.grid); else ed.clearWarp();
  ed.setHeals(s.heals || []);
  syncLiq();
};

// ---------- Hoàn tác / Làm lại cho mọi thay đổi (thanh kéo, màu son, kiểu có sẵn, nét cọ) — mỗi ảnh có lịch sử riêng ----------
const Hist = (() => {
  let stack = [], idx = -1, mute = false;
  const same = (a, b) => a.grid === b.grid && JSON.stringify([a.v, a.lip, a.pre, a.heals]) === JSON.stringify([b.v, b.lip, b.pre, b.heals]);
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
const editedOf = (st) => !!st && (!!st.grid || !!st.heals?.length || st.v.some((val, k) => Math.abs(+val - zeroOf(sliders[k])) > 1e-6));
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
  if (it.st) applyState(it.st); else zero();
  Z.fit(); syncEnable(); renderFilm();
  if (it.hist) Hist.import(it.hist); else Hist.reset();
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
  saveCur(); cur = i; renderFilm();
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
  clip = { v: Object.fromEntries(sliders.map((el, i) => [keyOf(el), s.v[i]])), lip: { ...s.lip }, blush: { ...s.blush }, brow: { ...s.brow } };
  syncEnable(); say('Đã sao chép hiệu ứng. Tích chọn các ảnh cần dán (hoặc chọn ảnh khác) rồi bấm Dán hiệu ứng.');
});
film.querySelector('[data-film="paste"]').addEventListener('click', () => {
  if (!clip) return;
  let targets = items.map((it, i) => i).filter((i) => items[i].sel);
  if (!targets.length) targets = [cur];
  for (const i of targets) {
    if (i === cur) {
      sliders.forEach((el) => { const k = keyOf(el); if (k in clip.v) { el.value = clip.v[k]; showVal(el); } });
      clearPreset(); applyLip(clip.lip); if (clip.blush) applyBlush(clip.blush); if (clip.brow) applyBrow(clip.brow); syncSoft(); applyAll(); Hist.commit();
    } else { // ảnh khác: ghi vào trạng thái của ảnh đó, áp dụng khi mở ảnh
      const it = items[i]; it.st = it.st || blankState();
      it.st = { ...it.st, v: it.st.v.map((val, k) => (keyOf(sliders[k]) in clip.v ? clip.v[keyOf(sliders[k])] : val)), lip: { ...clip.lip }, blush: clip.blush ? { ...clip.blush } : it.st.blush, pre: null };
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

document.querySelectorAll('.ce-reset').forEach((b) => b.addEventListener('click', () => { zero(); ed.clearWarp(); ed.setHeals([]); syncLiq(); Hist.commit(); })); // đặt lại tất cả (vẫn hoàn tác được)
$('.ce-greset').addEventListener('click', () => { // chỉ đưa các thanh của nhóm đang mở về mặc định
  if (curG.dataset.g === 'quick') clearPreset();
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
