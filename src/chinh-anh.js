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
import './styles/glowbar.css';
import './styles/studio.css';
import './styles/band.css';
import './styles/prism.css';
import './styles/gems.css';
import { GEMS } from './core/gemcolors.js';
import { railGems } from './core/railgems.js';
import { initPfShell } from './core/pfshell.js';
import { createEditor, DEFAULTS } from './core/photoeditor.js';
import { SKIN_V11_SWEET_SPOT, DEFAULT_MASK_CFG, isSkinV11Active } from './core/skinV11.js';
import { DEFAULT_FACE_RESHAPE } from './core/faceReshape.js';
import { DEFAULT_BODY_RESHAPE, describePoseCoverage } from './core/bodyReshape.js';
import { initTour } from './core/tour.js';
import { drawTag, tagSize, liveTags } from './core/glowtag.js';
import { createMagic } from './core/magicfx.js';
import { stoneSheet } from './core/xtal3d.js';
import { fillStones } from './core/xtalfill.js';
import { crystalSliders, crystalGem, chargeGem, comet, crystalStar, crystalHalo, crystalImg } from './core/crystalslider.js';
import { GEO_ID, geoIsId } from './core/geometry.js';
import { initMyPresets } from './core/mypresets.js';
import { isIdle, onWake } from './core/idle.js';
import { ok as guardOk, lock as guardLock } from './core/guard.js';

const shell = initPfShell();

const $ = (s) => document.querySelector(s);
const drop = $('.ce-drop'), view = $('.ce-view'), canvas = $('.ce-canvas'), tag = $('.ce-tag'), app = $('.ce-app');
const fileIn = $('#ce-file'), msg = $('.ce-msg'), actions = $('.ce-actions'), panel = $('.ce-panel'), zoomRow = $('.ce-zoom'), bar2 = $('.ce-bar2');
const sliders = [...panel.querySelectorAll('input[data-k], input[data-f], input[data-b]')]; // data-k: shader · data-f: Ngũ quan (22) · data-b: Vóc dáng (16)
const quickUI = [...panel.querySelectorAll('.ce-preset, .ce-auto, .ce-mbtn, [data-p], .ce-skinview, [data-hs]')]; // Làm đẹp nhanh + xem vùng da
const lipBtns = [...panel.querySelectorAll('[data-lip]')]; // 3 màu son gợi ý
const bloomBtns = [...panel.querySelectorAll('[data-bloom]')], customBloom = $('#ce-bloomcustom'); // màu Glow bông: 5 màu gợi ý + tự chọn
const blushBtns = [...panel.querySelectorAll('[data-blush]')], customBlush = $('#ce-blushcustom'); // 3 màu má gợi ý + tự chọn
const browBtns = [...panel.querySelectorAll('[data-brow]')], customBrow = $('#ce-browcustom'); // 3 màu chân mày gợi ý + tự chọn
const customLip = $('#ce-lipcustom'), undoB = $('[data-h="undo"]'), redoB = $('[data-h="redo"]');
const MAX_MB = 40;
let mkReady = false; // thẻ trang điểm đã dựng xong (markSecs dùng được)
let fileName = 'anh', hasFaces = false, hasPoses = false, loadId = 0, imgOn = false, coReset = () => {};
let syncBlem = () => {}, ensureBlem = () => {}; // gắn thật ở khối Xoá khuyết điểm (Blem) bên dưới
const RESHAPE_DEFAULTS = { ...DEFAULT_FACE_RESHAPE, ...DEFAULT_BODY_RESHAPE };
let targetPerson = 'all', globalReshape = { ...RESHAPE_DEFAULTS }, perPersonReshape = {}, bustOverrides = {};

if (!guardLock()) throw new Error('Miracle Glow: bản sao không chính thức'); // khoá tên miền (core/guard.js)
const ed = createEditor(canvas);
if (import.meta.env.DEV) window.__ed = ed; // chỉ khi chạy dev: để kiểm tra (ví dụ __ed.showMask(true) xem vùng da)
const toSrc = (p) => (ed?.view ? ed.view.map(p) : p); // điểm trên ảnh đang hiện (0..1) → ảnh gốc (đã tính xoay, lật, cắt)
// Thông báo trên ảnh: chữ Manrope, nổi bật; tự ẩn sau 7 giây. Câu dài ngắt dòng SAU dấu chấm / dấu phẩy (mỗi đoạn một dòng, không rớt chữ lẻ)
let sayT = 0;
const say = (t, bad = false) => {
  clearTimeout(sayT); msg.classList.remove('is-out');
  if (!t) { msg.textContent = ''; return; }
  const parts = [];
  for (const sen of t.split(/(?<=[.!?…])\s+/)) {
    if (sen.length <= 46) { parts.push(sen); continue; }
    let cur = ''; for (const seg of sen.split(/(?<=,)\s+|(?<=\/)\s+/).flatMap((q) => { if (q.length <= 46) return [q]; const o = []; let l = ''; for (const wd of q.split(' ')) { if (l && (l + ' ' + wd).length > 46) { o.push(l); l = wd; } else l = l ? l + ' ' + wd : wd; } if (l) o.push(l); return o; })) { if (cur && (cur + ' ' + seg).length > 46) { parts.push(cur); cur = seg; } else cur = cur ? cur + ' ' + seg : seg; } if (cur) parts.push(cur);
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
const fmt = (k, v, el = null) => {
  if (k === 'exposure') return (v > 0 ? '+' : '') + v.toFixed(2);
  if (k === 'skSize') return v <= 0 ? 'Tự động' : String(Math.round(v));
  if (/^sk(Smooth|Opac|Fuzz|UseMask|White)$/.test(k)) return Math.round(v) + '%';
  if (/^sk(Fine|Med|Large|Warm|Tint|Bright|Cont)$/.test(k)) return (v > 0 ? '+' : '') + Math.round(v);
  if (/^sk(Thr|Feath|Sharp|Soft)$/.test(k)) return String(Math.round(v));
  if (k in RESHAPE_DEFAULTS) {
    const neg = el ? +el.min < 0 : false;
    const r = Math.round(v);
    return neg && r > 0 ? '+' + r : String(r);
  }
  return Math.round(v * 100);
};
const paint = (s) => { // tô từ 0 (hoặc từ trái nếu thanh không âm) tới vị trí núm
  const min = +s.min, max = +s.max, p = ((+s.value - min) / (max - min)) * 100, z = min < 0 ? (-min / (max - min)) * 100 : 0;
  const row = s.closest('.ce-row') || s;
  for (const el of [s, row]) { el.style.setProperty('--lo', Math.min(p, z) + '%'); el.style.setProperty('--hi', Math.max(p, z) + '%'); }
  row.style.setProperty('--p-n', p / 100); row.style.setProperty('--lo-n', Math.min(p, z) / 100); row.style.setProperty('--hi-n', Math.max(p, z) / 100); // thanh Dải sáng (band.css)
  row.classList.toggle('is-neg', p < z);
};
const keyOf = (s) => s.dataset.k || s.dataset.f || s.dataset.b;
const zeroOf = (s) => (s.dataset.k ? DEFAULTS[s.dataset.k] : 0);
// 3 thanh nền của làm mịn (Ngưỡng giữ nét · Độ phủ vùng da · Theo vùng da): số 40 / 58 / 90 chỉ là KHUYẾN NGHỊ (anh dặn 6.12).
// Chưa dùng hiệu ứng da nào thì thanh nằm ở 0 ("đang đỗ", data-parked) nhưng giá trị thật vẫn là mức khuyến nghị;
// dùng tới là thanh nhảy về mức đó và sáng cực quang. Chỉ đổi phần HIỂN THỊ: đọc giá trị phải qua valOf().
const SKIN_SUG = ['skThr', 'skOpac', 'skUseMask', 'skFeath', 'skFuzz'];
let skinForce = false; // anh vừa bấm "Bật làm đẹp da" (dù các thanh chưa kéo gì)
const skSync = { f: null }; // buildSkin gắn hàm vẽ lại bảng Vùng chọn da vào đây
const SKIN_FX = ['skSmooth', 'skSharp', 'skSoft', 'skWarm', 'skTint', 'skBright', 'skWhite', 'skCont'];
const valOf = (s) => (s.dataset.parked ? zeroOf(s) : +s.value);
const skinIsOn = () => isSkinV11Active(Object.fromEntries(SKIN_FX.map((k) => [k, +(panel.querySelector(`input[data-k="${k}"]`)?.value || 0)])));
const skinGateOn = () => skinIsOn() || skinForce;
const parkSkinCfg = () => {
  const el = (k) => panel.querySelector(`input[data-k="${k}"]`);
  const on = skinIsOn();
  SKIN_SUG.forEach((k) => {
    const s = el(k); if (!s) return;
    if (!on && !s.dataset.parked && +s.value === DEFAULTS[k] && s !== document.activeElement) { s.dataset.parked = '1'; s.value = 0; }
    else if (on && s.dataset.parked) { delete s.dataset.parked; s.value = DEFAULTS[k]; }
    const row = s.closest('.ce-row'), o = row?.querySelector('output');
    if (o) o.textContent = fmt(k, +s.value, s);
    paint(s); row?.classList.toggle('is-lit', !s.dataset.parked && +s.value > 0);
  });
  skSync.f?.();
};
let prevSkSmooth = 0;
const showVal = (s, batch = false) => {
  if (s.dataset.parked && +s.value !== 0) delete s.dataset.parked; // vừa được ghi giá trị mới
  const row = s.closest('.ce-row');
  const o = row?.querySelector('output'); if (o) o.textContent = fmt(keyOf(s), +s.value, s); // thanh ẩn của vòng màu không có ô số
  paint(s);
  const nowLit = Math.abs(+s.value - zeroOf(s)) > 1e-6;
  const wasLit = row ? row.classList.contains('is-lit') : nowLit;
  row?.classList.toggle('is-lit', nowLit); // đã kéo khỏi mặc định → núm giữ ánh sáng lung linh
  if (s.dataset.k === 'skSmooth') prevSkSmooth = +s.value;
  if (/^[hsl]\d$/.test(s.dataset.k || '')) markMix(+s.dataset.k[1]);
  if (s.classList.contains('ce-wheel__x') || s.classList.contains('ce-wheel__y')) placePuck(s.closest('.ce-wheel'));
  if (!batch && mkReady && wasLit !== nowLit) { const sec = s.closest('.ce-sec[data-sec]'); if (sec) markOneSec(sec); }
  syncGSoon();
  if (/^sk/.test(s.dataset.k || '')) parkSkinCfg();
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
  const pc = on ? `hsl(${hue} 85% ${70 - amt * 18}%)` : '#f1ecff';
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
  picon.innerHTML = rails[i]?.querySelector('.ce-gemico, svg')?.outerHTML || ''; moveInd();
  const gem = picon.querySelector('.ce-gemico'); if (gem) crystalGem(gem, matchMedia('(prefers-reduced-motion: reduce)').matches); // biểu tượng nhóm cạnh tên
  panel.querySelector('.ce-pbody').scrollTop = 0;
  runHooks(); syncGSoon();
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
  syncBlem();
  sliders.forEach((s) => { s.disabled = !imgOn || (s.hasAttribute('data-face') && !hasFaces) || (s.hasAttribute('data-pose') && !hasPoses); });
  lipBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  customLip.disabled = !imgOn || !hasFaces;
  customLip.closest('.ce-custom').classList.toggle('is-disabled', customLip.disabled);
  blushBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  bloomBtns.forEach((b) => { b.disabled = !imgOn; }); customBloom.disabled = !imgOn; customBloom.closest('.ce-custom').classList.toggle('is-disabled', customBloom.disabled);
  customBlush.disabled = !imgOn || !hasFaces; customBlush.closest('.ce-custom').classList.toggle('is-disabled', customBlush.disabled);
  browBtns.forEach((b) => { b.disabled = !imgOn || !hasFaces; });
  customBrow.disabled = !imgOn || !hasFaces; customBrow.closest('.ce-custom').classList.toggle('is-disabled', customBrow.disabled);
  document.querySelectorAll('.ce-wheel__clr').forEach((b) => { b.disabled = !imgOn; });
  panel.querySelectorAll('.ce-ratio, [data-crop], #ce-angle, .ce-lv__b, .ce-cvch__b, [data-cv], [data-cvr], .ce-cvsplit button, .ce-bcat').forEach((b) => { b.disabled = !imgOn; });
  panel.querySelectorAll('.ce-mkb button, .ce-mkb input').forEach((b) => {
    if (b.closest('.ce-group[data-g="skin"]') || b.closest('.ce-liqbox')) { b.disabled = !imgOn; return; }
    if (b.hasAttribute('data-pose-btn')) { b.disabled = !imgOn || !hasPoses; return; }
    b.disabled = !imgOn || !hasFaces;
  });
  quickUI.forEach((b) => { b.disabled = !imgOn; });
  myPresets.enable(imgOn);
  filmBtns.forEach((b) => { b.disabled = !imgOn || (b.dataset.film === 'paste' && !clip); });
  [...zoomRow.querySelectorAll('[data-z]'), $('.ce-cmpbtn'), ...document.querySelectorAll('.ce-cmpmode button'), ...document.querySelectorAll('.ce-reset'), $('.ce-save')].forEach((b) => { b.disabled = !imgOn; }); syncGSoon();
  if (!imgOn) { $('.ce-zval').textContent = '–'; undoB.disabled = redoB.disabled = true; }
  skSync.f?.();
  syncLiq();
};
const faceNote = (t) => panel.querySelectorAll('[data-need="face"]').forEach((p) => { p.textContent = t; p.hidden = false; });
const poseNote = (t) => panel.querySelectorAll('[data-need="pose"]').forEach((p) => { p.textContent = t; p.hidden = false; });
// đẩy giá trị của mọi thanh vào bộ xử lý
const readReshapeSliders = () => {
  const r = { ...RESHAPE_DEFAULTS };
  sliders.forEach((s) => { if (s.dataset.f || s.dataset.b) r[keyOf(s)] = +s.value; });
  return r;
};
const loadReshapeSliders = (obj) => {
  const src = obj || RESHAPE_DEFAULTS;
  sliders.forEach((s) => {
    if (s.dataset.f || s.dataset.b) { s.value = src[keyOf(s)] ?? 0; showVal(s); }
  });
};
const applyAll = () => {
  const k = {}, r = { ...RESHAPE_DEFAULTS };
  sliders.forEach((s) => {
    if (s.dataset.k) k[s.dataset.k] = valOf(s);
    else r[keyOf(s)] = +s.value;
  });
  if (targetPerson === 'all') globalReshape = r;
  else perPersonReshape[targetPerson] = r;
  ed.set(k);
  if (ed.faceCount || ed.poseCount) ed.setReshape(globalReshape, perPersonReshape, bustOverrides);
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
  // xem 2 khung: `splitFn` trả 'x' (trái/phải) · 'y' (trên/dưới) · null. W/H = cỡ MỘT khung; ảnh "Sau" nằm ở khung thứ hai (lệch ox, oy)
  let split = null, splitFn = null;
  const W = () => view.clientWidth / (split === 'x' ? 2 : 1), H = () => view.clientHeight / (split === 'y' ? 2 : 1);
  const ox = () => (split === 'x' ? W() : 0), oy = () => (split === 'y' ? H() : 0);
  const maxZ = () => Math.min(48, Math.max(8, (canvas.width / Math.max(1, dw)) * 8)); // phóng tới 800% điểm ảnh thật (soi từng sợi lông mi, sửa vùng thật chính xác)
  const size = () => { // cỡ ảnh khi "vừa khung"
    split = splitFn ? splitFn() : null;
    const m = innerWidth > 900 ? 16 : 8; // chừa lề nhỏ khi ảnh "vừa khung"; phóng to thì ảnh bung hết khung làm việc (stage không còn padding)
    const s = Math.min(Math.max(1, W() - 2 * m) / canvas.width, Math.max(1, H() - 2 * m) / canvas.height);
    dw = canvas.width * s; dh = canvas.height * s;
  };
  const apply = () => {
    z = Math.min(maxZ(), Math.max(1, z));
    const sw = dw * z, sh = dh * z;
    view.classList.toggle('is-zoomed', z > 1.001);
    const vw = W(), vh = H();
    x = sw <= vw ? (vw - sw) / 2 : Math.min(0, Math.max(vw - sw, x)); // nhỏ hơn khung thì canh giữa, lớn hơn thì không để lộ mép
    y = sh <= vh ? (vh - sh) / 2 : Math.min(0, Math.max(vh - sh, y));
    const ns = sw / Math.max(1, canvas.width); // tỉ lệ hiển thị so với pixel thật (1.0 = đúng 100% điểm ảnh gốc 1:1)
    const vl = Math.max(0, -x), vr = Math.min(sw, vw - x), vt = Math.max(0, -y), vb = Math.min(sh, vh - y);
    const visBox = (sw > 1 && sh > 1 && vr > vl && vb > vt)
      ? [Math.max(0, vl / sw), Math.max(0, 1 - vb / sh), Math.min(1, vr / sw), Math.min(1, 1 - vt / sh)]
      : [0, 0, 1, 1];
    ed.setViewport?.(visBox, Math.round(Math.max(sw, sh) * Math.min(2, devicePixelRatio || 1)));
    const tx = ns >= 0.99 ? Math.round(x) : x, ty = ns >= 0.99 ? Math.round(y) : y;
    // Đặt đúng kích thước hiển thị (sw × sh, scale 1.0): vừa giữ nét 1:1 tuyệt đối khi zoom 100–200%, vừa tránh lớp CSS 4000×6000px làm giật box-shadow/filter/compositor!
    canvas.style.width = (ns >= 0.99 ? Math.round(sw) : sw) + 'px';
    canvas.style.height = (ns >= 0.99 ? Math.round(sh) : sh) + 'px';
    canvas.style.transform = `translate(${ox() + tx}px, ${oy() + ty}px)`;
    // chia đôi: phóng to thì ảnh không được tràn sang khung bên kia
    canvas.style.clipPath = split ? `inset(${Math.max(0, -ty)}px ${Math.max(0, sw + tx - vw)}px ${Math.max(0, sh + ty - vh)}px ${Math.max(0, -tx)}px)` : '';
    view.classList.toggle('is-deep', ns > 2.01); // trên 200%: hiện điểm ảnh sắc nét như Photoshop
    if (!view.classList.contains('is-collage')) val.textContent = Math.round(ns * 100) + '%'; // % so với cỡ ảnh thật
    hooks.forEach((f) => f());
  };
  const at = (px, py, nz) => { nz = Math.min(maxZ(), Math.max(1, nz)); x = px - (px - x) * (nz / z); y = py - (py - y) * (nz / z); z = nz; apply(); };
  // điểm trong khung: đang chia đôi thì khung nào cũng quy về cùng một toạ độ → phóng to đúng cùng một chỗ trên ảnh
  const inPane = (px, py) => [split === 'x' && px >= W() ? px - W() : px, split === 'y' && py >= H() ? py - H() : py];
  const rel = (e) => { const r = view.getBoundingClientRect(); return inPane(e.clientX - r.left, e.clientY - r.top); };
  const relayout = () => { // đổi kiểu xem: giữ nguyên độ phóng và điểm ảnh đang ở giữa khung
    if (view.hidden || canvas.width < 2) return;
    const u = (W() / 2 - x) / (dw * z), v = (H() / 2 - y) / (dh * z);
    const real = z > 1.001 ? dw * z : 0; // đang phóng to thì giữ đúng cỡ ảnh đang xem, đang vừa khung thì vẫn vừa khung
    zt = null; size(); z = real ? Math.max(1, real / dw) : 1; x = W() / 2 - u * dw * z; y = H() / 2 - v * dh * z; apply();
  };
  const api = { relayout, setSplit(fn) { splitFn = fn; }, get split() { return split; }, get rx() { return x; }, get ry() { return y; }, fit() { zt = null; size(); z = 1; x = 0; y = 0; apply(); }, at, hook: (f) => hooks.push(f), get z() { return z; }, get x() { return ox() + x; }, get y() { return oy() + y; }, get dw() { return dw; }, get dh() { return dh; }, W, H };

  const ptrs = new Map(); let last = null, tapAt = 0, tapPos = null, moved = 0, t0 = 0, painting = false, space = false;
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !/^(BUTTON|INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !view.hidden) { space = true; if (Brush.on) e.preventDefault(); } });
  addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = () => { const [a, b] = [...ptrs.values()]; const r = view.getBoundingClientRect(); return inPane((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); };
  const toolOn = () => Brush.on || Heal.on || LiqBrush.on;
  const panning = (e) => !toolOn() || space || (e.buttons & 4) || e.button === 1; // đang bật cọ/xoá mụn thì kéo = vẽ, trừ khi giữ Space / chuột giữa
  let holdT = 0, peeking = false, tool = null;
  const stopPeek = () => { clearTimeout(holdT); if (peeking) { peeking = false; peek(false); } };
  view.addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.ce-bustpin-dot')) return; // đang kéo tâm ngực
    view.setPointerCapture(e.pointerId);
    if (Pick.on) { Pick.down(e); return; } // đang khoanh vùng khuôn mặt
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      moved = 0; t0 = Date.now(); last = { x: e.clientX, y: e.clientY };
      if (!panning(e) && e.button === 0) { painting = true; tool = LiqBrush.on ? LiqBrush : Heal.on ? Heal : Brush; tool.down(e); }
      else if (!toolOn() && e.button === 0 && imgOn) holdT = setTimeout(() => { if (moved < 6 && ptrs.size === 1) { peeking = true; peek(true); } }, 280); // giữ yên ~0,3 giây = xem ảnh gốc
    }
    if (ptrs.size === 2) { stopPeek(); if (painting) { painting = false; tool.up(); } last = { d: dist() }; } // chạm thêm ngón thứ 2 → thôi vẽ, chuyển sang chụm/kéo ảnh
  });
  view.addEventListener('pointermove', (e) => {
    if (Pick.dragging) { Pick.move(e); return; }
    Brush.hover(e); Heal.hover(e); LiqBrush.hover(e);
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
    const k = b.dataset.z;
    if (typeof Collage !== 'undefined' && Collage?.open && Collage.zoomCmd) { Collage.zoomCmd(k); return; }
    const cx = W() / 2, cy = H() / 2;
    k === 'fit' ? api.fit() : at(cx, cy, z * (k === 'in' ? 1.5 : 1 / 1.5));
  });
  addEventListener('resize', () => { if (!view.hidden && canvas.width > 1) { size(); apply(); } });
  // khung làm việc đổi cỡ (kéo tay nắm bảng công cụ trên điện thoại, mở/đóng bảng…) → ảnh co giãn theo ngay, giữ đúng tâm
  if (window.ResizeObserver) new ResizeObserver(() => { if (!view.hidden && canvas.width > 1) { size(); apply(); } }).observe(view);
  return api;
})();

// ---------- Hiển thị ảnh thu nhỏ MỊN như Photoshop ----------
// Canvas WebGL vẽ ở cỡ thật (vd. 4000×6000). Khi ảnh hiện nhỏ hơn 60% cỡ thật, trình duyệt tự co canvas kiểu "bỏ bớt điểm ảnh"
// → vải len, tóc lăn tăn, răng cưa. Lúc đó vẽ lại vào canvas 2D `.ce-disp` đúng cỡ màn hình, co từng nấc ½ (mỗi nấc = trung bình 4 điểm ảnh)
// như Photoshop. Ảnh xuất vẫn lấy từ canvas cỡ thật; phóng to từ 60% trở lên thì hiện thẳng canvas WebGL (nét 1:1).
const Disp = (() => {
  const d = $('.ce-disp'); if (!d) return { on: false, paint() {}, layout() {} };
  const x = d.getContext('2d', { alpha: false }); let on = false, tmp = [];
  const half = (i, w, h) => { const c = tmp[i] || (tmp[i] = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
  const paint = () => {
    if (!on) return;
    const r = devicePixelRatio || 1, W = Math.max(1, Math.round(parseFloat(canvas.style.width) * r)), H = Math.max(1, Math.round(parseFloat(canvas.style.height) * r));
    if (d.width !== W || d.height !== H) { d.width = W; d.height = H; }
    let s = canvas, sw = canvas.width, sh = canvas.height, i = 0;
    // co ½ tới khi còn dưới 2 lần cỡ đích: mỗi nấc đúng ½ + song tuyến = trung bình 2×2 điểm ảnh
    while (sw / 2 >= W && sh / 2 >= H && i < 6) {
      const nw = Math.round(sw / 2), nh = Math.round(sh / 2), c = half(i++, nw, nh), cx = c.getContext('2d', { alpha: false });
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'low';
      cx.drawImage(s, 0, 0, sw, sh, 0, 0, nw, nh);
      s = c; sw = nw; sh = nh;
    }
    // nấc cuối (dưới 2 lần): lọc bicubic như Photoshop để không răng cưa
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(s, 0, 0, sw, sh, 0, 0, W, H);
  };
  const layout = () => {
    const ns = parseFloat(canvas.style.width) / Math.max(1, canvas.width);
    const want = ns > 0 && ns < 0.6 && !view.classList.contains('is-collage');
    if (want !== on) { on = want; d.hidden = !on; if (!on) { d.width = d.height = 1; tmp = []; } }
    if (!on) return;
    d.style.width = canvas.style.width; d.style.height = canvas.style.height; d.style.transform = canvas.style.transform; d.style.clipPath = canvas.style.clipPath;
    paint();
  };
  if (ed) ed.onDraw = paint; Z.hook(layout);
  return { get on() { return on; }, paint, layout };
})();

// ---------- Chế độ chỉnh (kiểu Pixlr): có ảnh là khung .ce-ed phủ kín màn hình, che phần còn lại của web; "Thoát" về màn đầu, ảnh vẫn giữ ----------
const resumeB = $('.ce-resume');
// mất ngữ cảnh đồ hoạ (máy hết bộ nhớ GPU): báo nhẹ nhàng thay vì để trang trắng / tự tải lại
canvas?.addEventListener('webglcontextlost', (e) => { e.preventDefault(); say('Máy đang thiếu bộ nhớ đồ hoạ. Bạn lưu ảnh đang chỉnh, đóng bớt ứng dụng khác rồi mở lại ảnh giúp mình nhé.', true); });
function setEdit(on) {
  if (on) requestAnimationFrame(moveInd);
  // trong khung chỉnh: tắt con trỏ khung ngắm của web, dùng con trỏ thường của máy cho mượt — CSS: html.ce-locked
  app.classList.toggle('is-edit', on);
  document.documentElement.classList.toggle('ce-locked', on); // khoá cuộn trang phía dưới
  window.__lenis?.[on ? 'stop' : 'start']?.();
  // nền mảng màu loang + vệt đèn nằm sau khung chỉnh: dừng hẳn khi đang chỉnh (máy nóng, 6.12)
  shell.gsap?.getTweensOf?.('.pf-ambient i, .pf-beam').forEach((t) => (on ? t.pause() : t.resume()));
  // nhịp chung của gsap (~60–120 lần/giây) cũng NGỦ khi đang chỉnh mà máy đứng yên; chạm/rê lại là chạy ngay (tween mới cũng tự đánh thức)
  clearInterval(setEdit.nap);
  const tk = shell.gsap?.ticker;
  if (tk?.sleep) {
    const wake = () => { if (setEdit.zz) { setEdit.zz = 0; tk.wake(); document.documentElement.classList.remove('ce-nap'); } };
    if (on) setEdit.nap = setInterval(() => { if (isIdle() && !setEdit.zz) { setEdit.zz = 1; tk.sleep(); document.documentElement.classList.add('ce-nap'); onWake(wake); } }, 2000);
    else wake();
  }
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

// ---------- So sánh trước/sau, 2 kiểu: "thanh kéo" (chia ngang hoặc dọc trên cùng một ảnh) và "2 khung" đặt cạnh nhau (cùng phóng, cùng kéo).
// Ảnh gốc nằm trong canvas 2D `.ce-orig`: thanh kéo thì chồng lên và cắt bằng clip-path; 2 khung thì nằm ở khung đầu, ảnh đã chỉnh ở khung sau.
const Cmp = (() => {
  const orig = $('.ce-orig'), box = $('.ce-cmp'), line = $('.ce-cmp__line'), knob = $('.ce-cmp__knob'), tA = $('.ce-cmp__tag--a'), tB = $('.ce-cmp__tag--b');
  const btn = $('.ce-cmpbtn'), dirB = $('.ce-cmpdir'), modeBox = $('.ce-cmpmode'), modeBtns = [...modeBox.querySelectorAll('[data-cmp]')];
  let on = false, vert = false, f = 0.5, drag = false, mode = 'slide', side = null; // side: hướng chia 2 khung người dùng tự chọn (null = tự chọn cho ảnh to nhất)
  try { if (localStorage.getItem('xh-ce-cmpmode') === 'two') mode = 'two'; } catch (e) {}
  // đang cọ / xoá mụn / khoanh mặt / ghim tâm ngực / cắt ảnh / ghép ảnh thì 2 khung tạm về 1 khung cho rộng chỗ làm
  const busy = () => ['is-brush', 'is-pick', 'is-collage'].some((c) => view.classList.contains(c)) || !$('.ce-crop').hidden || !$('.ce-bustpins').hidden;
  const live = () => on && !(mode === 'two' && busy());
  const autoSide = () => { const w = view.clientWidth, h = view.clientHeight, cw = canvas.width, ch = canvas.height; return Math.min(w / 2 / cw, h / ch) >= Math.min(w / cw, h / 2 / ch) ? 'x' : 'y'; };
  Z.setSplit(() => (on && mode === 'two' && !busy() ? side || autoSide() : null));
  const layout = () => {
    const show = live(), two = show && mode === 'two';
    orig.hidden = box.hidden = !show; box.classList.toggle('is-two', two);
    if (!show) return;
    orig.style.width = canvas.style.width; orig.style.height = canvas.style.height;
    fill();
    if (two) { // ảnh gốc ở khung đầu, cùng vị trí và độ phóng với ảnh đã chỉnh
      const exact = parseFloat(canvas.style.width) / Math.max(1, canvas.width) >= 0.99;
      orig.style.transform = `translate(${exact ? Math.round(Z.rx) : Z.rx}px, ${exact ? Math.round(Z.ry) : Z.ry}px)`;
      orig.style.clipPath = canvas.style.clipPath;
      const W = Z.W(), H = Z.H();
      if (Z.split === 'x') { line.style.cssText = `left:${W}px;top:0;height:${H}px;width:2px`; tA.style.cssText = 'left:12px;top:12px'; tB.style.cssText = `left:${W + 12}px;top:12px`; }
      else { line.style.cssText = `top:${H}px;left:0;width:${W}px;height:2px`; tA.style.cssText = 'left:12px;top:12px'; tB.style.cssText = `left:12px;top:${H + 12}px`; }
      box.classList.toggle('is-vert', Z.split === 'y');
      return;
    }
    orig.style.transform = canvas.style.transform;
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
  const ui = () => {
    btn.setAttribute('aria-pressed', String(on)); view.classList.toggle('is-cmp', on);
    modeBox.classList.toggle('is-on', on); modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(on && b.dataset.cmp === mode)));
    dirB.hidden = !on;
    dirB.textContent = mode === 'slide' ? (vert ? 'Kéo dọc' : 'Kéo ngang') : ((side || (on ? autoSide() : 'x')) === 'x' ? 'Trái · Phải' : 'Trên · Dưới');
  };
  let was = null; // kiểu chia khung đang áp dụng
  const refresh = () => { ui(); was = on && mode === 'two' && !busy(); Z.relayout(); layout(); };
  const setOn = (v) => { on = v; f = 0.5; refresh(); };
  const setMode = (m) => { mode = m; try { localStorage.setItem('xh-ce-cmpmode', m); } catch (e) {} on = true; f = 0.5; refresh(); };
  new MutationObserver(() => { const now = on && mode === 'two' && !busy(); if (now !== was) { was = now; Z.relayout(); layout(); } })
    .observe(view, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  const move = (e) => {
    const r = view.getBoundingClientRect();
    f = Math.min(1, Math.max(0, vert ? (e.clientY - r.top - Z.y) / (Z.dh * Z.z) : (e.clientX - r.left - Z.x) / (Z.dw * Z.z)));
    layout();
  };
  [knob, line].forEach((el) => {
    el.addEventListener('pointerdown', (e) => { if (mode === 'two') return; e.stopPropagation(); e.preventDefault(); el.setPointerCapture(e.pointerId); drag = true; box.classList.add('is-drag'); });
    el.addEventListener('pointermove', (e) => { if (drag) { e.stopPropagation(); move(e); } });
    ['pointerup', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => { drag = false; box.classList.remove('is-drag'); }));
  });
  btn.addEventListener('click', () => setOn(!on));
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.cmp)));
  dirB.addEventListener('click', () => {
    if (mode === 'slide') { vert = !vert; ui(); layout(); } else { side = (side || autoSide()) === 'x' ? 'y' : 'x'; refresh(); }
  });
  Z.hook(layout);
  liveTags(box, [{ cv: tA.firstElementChild, text: 'Trước', hot: false }, { cv: tB.firstElementChild, text: 'Sau', hot: true }]);
  // ảnh gốc cỡ thật giữ ở `full`; `.ce-orig` vẽ lại từ đó: ảnh hiện nhỏ thì co mịn đúng cỡ màn hình (như Disp), phóng to thì cỡ thật
  const full = document.createElement('canvas'); let key = '';
  const fill = () => {
    let w = full.width, h = full.height;
    if (Disp.on) { const r = devicePixelRatio || 1; w = Math.max(1, Math.round(parseFloat(canvas.style.width) * r)); h = Math.max(1, Math.round(parseFloat(canvas.style.height) * r)); }
    const k = w + 'x' + h; if (k === key) return; key = k;
    orig.width = w; orig.height = h; const x = orig.getContext('2d');
    if (w === full.width && h === full.height) { x.drawImage(full, 0, 0); return; }
    let s = full, sw = full.width, sh = full.height;
    while (sw / 2 >= w && sh / 2 >= h) { const c = document.createElement('canvas'); c.width = Math.round(sw / 2); c.height = Math.round(sh / 2); const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'low'; cx.drawImage(s, 0, 0, c.width, c.height); s = c; sw = c.width; sh = c.height; }
    x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, sw, sh, 0, 0, w, h);
  };
  return { setOn, layout, swap() { setMode(on && mode === 'slide' ? 'two' : on ? 'slide' : mode === 'slide' ? 'two' : 'slide'); }, crop() { if (mode === 'slide') setOn(false); }, load(src, v = null) { full.width = v ? v.W : src.width; full.height = v ? v.H : src.height; const fx = full.getContext('2d'); if (v) v.draw(fx, src, full.width, full.height); else fx.drawImage(src, 0, 0); key = ''; if (on) fill(); }, get on() { return on; } };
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
    Brush.set(false); Heal.set(false); LiqBrush.set(null); BustPin.set(false); set(true);
    view.scrollIntoView({ block: 'center', behavior: 'smooth' });
    say('Kéo chuột (hoặc ngón tay) khoanh một vòng quanh khuôn mặt trên ảnh. Bấm một chấm vào giữa mặt cũng được.');
  }));
  const run = async (fn) => {
    const it = items[cur], my = loadId;
    say(''); Loading.show('Đang tìm khuôn mặt…'); await Loading.painted();
    try {
      const [fd, fx] = await Promise.all([import('./core/facedetect.js'), import('./core/facefx.js')]);
      const faces = await fn(fd);
      if (my !== loadId) return;
      if (!faces.length) { say('Vẫn chưa nhận ra khuôn mặt (góc mặt quá khó, thường là mặt nhìn ngang hẳn). Bạn vẫn dùng được Làn da, Ánh sáng và Màu sắc.', true); return; }
      it.faces = faces; ed.setFaces(faces, fx); hasFaces = true; applyAll(); People.render(); syncEnable();
      faceNote(`Đã nhận ${faces.length} khuôn mặt. Kéo thanh để chỉnh.`); pickBtns.forEach((b) => { b.hidden = true; });
      say('Đã nhận ra khuôn mặt. Giờ dùng được các nhóm Khuôn mặt và Trang điểm.');
    } catch (err) { console.warn(err); say('Chưa dò được khuôn mặt trên máy này.', true); }
    finally { if (my === loadId) Loading.hide(); }
  };
  return {
    get on() { return on; },
    get dragging() { return !!drag; },
    off() { set(false); drag = null; box.hidden = true; },
    down(e) { drag = { a: pos(e) }; draw(drag.a, drag.a); box.hidden = false; },
    move(e) { if (drag) draw(drag.a, pos(e)); },
    up(e) {
      const a = drag.a, b = pos(e); drag = null; box.hidden = true; set(false);
      const q0 = toImg(a), q1 = toImg(b), p0 = [Math.min(q0[0], q1[0]), Math.min(q0[1], q1[1])], p1 = [Math.max(q0[0], q1[0]), Math.max(q0[1], q1[1])]; // ảnh xoay/lật thì 2 góc đổi chỗ
      const cx = (p0[0] + p1[0]) / 2, cy = (p0[1] + p1[1]) / 2;
      if (cx < 0 || cy < 0 || cx > 1 || cy > 1) { say('Vùng khoanh nằm ngoài ảnh, bạn thử lại nhé.', true); return; }
      if (Math.abs(b[0] - a[0]) < 16 && Math.abs(b[1] - a[1]) < 16) run((fd) => fd.detectAround(ed.source, cx, cy)); // chỉ bấm một chấm
      else run((fd) => fd.detectInBox(ed.source, Math.max(0, p0[0]), Math.max(0, p0[1]), Math.min(1, p1[0]), Math.min(1, p1[1])));
    },
  };
})();

let syncSkinUI = () => {};

// ---------- Xoá mụn: bấm (hoặc tô) lên nốt mụn, vết thâm → đắp da sạch gần đó, khớp màu viền (core/heal.js) ----------
const Heal = (() => {
  const ring = $('.ce-brushring'), btn = $('.ce-healbtn'), hs = $('#ce-hsize');
  if (!btn) return { on: false, set() {}, hover() {}, down() {}, move() {}, up() {} }; // đang tạm ẩn (chưa đủ chính xác) — bật lại: thêm khối .ce-heal vào nhóm Làn da trong template
  let on = false, size = +hs.value, last = null;
  const imgPt = (e) => { const r = view.getBoundingClientRect(); return toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]); };
  const nr = () => size / 2 / (Z.dw * Z.z); // bán kính theo bề rộng ảnh (vòng trên màn hình giữ nguyên cỡ dù đang zoom)
  const place = (e) => { const r = view.getBoundingClientRect(); ring.style.width = ring.style.height = size + 'px'; ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`; };
  const dab = (p) => { if (p[0] >= 0 && p[1] >= 0 && p[0] <= 1 && p[1] <= 1) ed.heal(p[0], p[1], nr()); };
  const api = {
    get on() { return on; },
    set(v) {
      on = v; btn.setAttribute('aria-pressed', String(v)); btn.textContent = v ? 'Tắt cọ xoá tay' : 'Cọ xoá tay: bấm vào chỗ còn sót';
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
    if (on) say('Bấm hoặc tô lên chỗ còn sót. Phóng to ảnh để xoá chính xác hơn; vòng tròn nên to hơn nốt một chút.');
  });
  hs.addEventListener('input', () => { size = +hs.value; hs.parentElement.querySelector('output').textContent = size; paint(hs); });
  return api;
})();

// ---------- Xoá khuyết điểm tự động: lõi core/blemish.js chạy trong worker, dùng mặt nạ da của tab Làn da + 478 mốc mặt ----------
// Nút "Bật xoá khuyết điểm" (chưa bật thì các thanh khoá + tối). 4 thanh: Mụn (đắp từng nốt đỏ) · Tàn nhang & thâm (làm mờ lớp sắc tố) ·
// Nốt ruồi (0 = giữ) · Làm đều màu da (kéo vết đỏ sau mụn về màu da kế cận).
// Cả 4 thanh mặc định 0; BL_SUGGEST chỉ là KHUYẾN NGHỊ, đặt vào lúc bật (anh dặn: gợi ý không phải mặc định, thanh sáng cực quang).
// Kết quả nằm trong danh sách heals của bộ chỉnh ({ auto: 'mụn,nâu,ruồi,đều' } đứng đầu) → Hoàn tác/Làm lại, chuyển ảnh đều theo.
const Blem = (() => {
  const btn = $('.ce-blemauto'), ins = [...panel.querySelectorAll('input[data-bl]')], hbtn = $('.ce-healbtn'), hs = $('#ce-hsize');
  if (!btn) return { sync() {}, ensure() {} };
  const pool = []; let seq = 0, busy = false;
  const keyNow = () => ins.map((s) => (+s.value / 100).toFixed(2)).join(',');
  const BL_SUGGEST = [100, 100, 0, 50]; // Mụn · Tàn nhang & thâm · Nốt ruồi · Làm đều màu da
  const suggest = () => { if (ins.every((s) => +s.value === 0)) ins.forEach((s, i) => { s.value = BL_SUGGEST[i]; show(s); }); return keyNow(); };
  const show = (s) => { const o = s.closest('.ce-row')?.querySelector('output'); if (o) o.textContent = s.value; paint(s); s.closest('.ce-row')?.classList.toggle('is-lit', +s.value !== +s.defaultValue); };
  // một dải chạy ở worker thứ j (giữ worker lại cho lần sau, khỏi tải lại)
  const runBand = (j, input, onProg) => new Promise((res, rej) => {
    const worker = pool[j] ||= new Worker(new URL('./core/blemish.worker.js', import.meta.url), { type: 'module' });
    const id = ++seq;
    const on = (e) => {
      if (e.data.id !== id) return;
      if (e.data.progress != null) { onProg?.(e.data.progress); return; }
      worker.removeEventListener('message', on); if (e.data.error) rej(new Error(e.data.error)); else res(e.data);
    };
    worker.addEventListener('message', on);
    const tr = [input.rgba.buffer, input.skin.buffer]; if (input.face) tr.push(input.face.fm.buffer, input.face.prot.buffer);
    worker.postMessage({ id, input: { ...input, direct: true } }, tr);
  });
  // tăng tốc 5.12 (ảnh 24MP: ~3 phút → vài giây): cắt vùng mặt + thu nhỏ vừa đủ (prepareFast) → chia dải chạy song song nhiều nhân → ghép.
  // Kết quả CỠ NHỎ được nhớ theo từng ảnh (bản giữ nốt ruồi r0 + bản xoá nốt ruồi r1, giữ 8 ảnh gần nhất ~vài chục MB/ảnh):
  // chuyển qua lại giữa các ảnh / Hoàn tác chỉ cần phóng lại về cỡ gốc (finishFast, <0.5s) — không tính lõi lại (anh báo 6.12).
  const lazyF = () => import('./core/blemishFast.js');
  const lowRun = async (low, ruoi, onProg) => {
    const F = await lazyF();
    const bands = F.splitBands({ ...low, ruoi }, Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1)));
    const fr = bands.map(() => 0);
    const res = await Promise.all(bands.map((bd, j) => runBand(j, bd.input, (f) => { fr[j] = f; onProg?.((fr.reduce((a, b) => a + b, 0)) / bands.length); })));
    await new Promise((r) => setTimeout(r, 0));
    return bands.length > 1 ? F.mergeBands(low, bands, res) : res[0];
  };
  const memo = new Map(); // ảnh → { prep (cỡ nhỏ, đã bỏ phần không cần), low, r0, r1: kết quả hoặc { job } đang tính }
  const memoOf = (it) => { let m = memo.get(it); if (m) memo.delete(it); else m = {}; memo.set(it, m); if (memo.size > 8) memo.delete(memo.keys().next().value); return m; };
  const tagOf = (key) => (+key.split(',')[2] > 0 ? 'r1' : 'r0');
  // bắt đầu (hoặc dùng lại) việc tính bản `tag` cho ảnh `it`; onProg nhận 0..1
  const compute = async (it, tag, onProg) => {
    const m = memoOf(it);
    if (m[tag] && !m[tag].job) return m[tag];
    if (m[tag]?.job) { const j = m[tag]; if (onProg) j.ls.add(onProg); return j.job; }
    const j = { ls: new Set(onProg ? [onProg] : []), job: null };
    const tell = (f) => j.ls.forEach((fn) => fn(f));
    m[tag] = j;
    j.job = (async () => {
      try {
        if (!m.low) {
          const F = await lazyF(), inp = ed.blemishInputs(); if (!inp) throw new Error('chưa có ảnh');
          const prep = F.prepareFast(inp); m.low = prep.low; m.prep = { W: prep.W, H: prep.H, crop: prep.crop, low: { W: prep.low.W, H: prep.low.H, rgba: prep.low.rgba } };
        }
        tell(0.05);
        const r = await lowRun(m.low, tag === 'r1' ? 1 : 0, (f) => tell(0.05 + 0.9 * f));
        m[tag] = r;
        if (m.r0 && !m.r0.job && m.r1 && !m.r1.job) { m.low = null; } // đủ 2 bản → bỏ đầu vào cỡ nhỏ cho nhẹ máy
        return r;
      } catch (e) { m[tag] = null; throw e; }
    })();
    return j.job;
  };
  // gắn bản đã tính (cỡ nhỏ) của ảnh đang mở vào bộ chỉnh: phóng phần chênh về ảnh gốc
  const attach = async (it, key) => {
    const m = memo.get(it), r = m?.[tagOf(key)];
    if (!r || r.job || !m.prep || items[cur] !== it) return false;
    const F = await lazyF(); if (items[cur] !== it) return false;
    ed.setAutoResult(key, F.finishFast(ed.pristineData, m.prep, r));
    return true;
  };
  // vừa bật xong (bản r0) → tính NGẦM luôn bản xoá nốt ruồi (r1) để kéo thanh Nốt ruồi không phải chờ (anh báo 6.12)
  const warmR1 = (it) => { setTimeout(() => { if (memo.has(it)) compute(it, 'r1').catch(() => {}); }, 300); };
  const sync = () => {
    const key = ed?.autoKey || null;
    btn.setAttribute('aria-pressed', String(!!key));
    btn.querySelector('span').textContent = key ? 'Tắt xoá khuyết điểm' : 'Bật xoá khuyết điểm';
    if (key) key.split(',').forEach((v, i) => { if (ins[i]) ins[i].value = Math.round(+v * 100); });
    else if (!busy) ins.forEach((s) => { s.value = 0; }); // chưa bật / ảnh khác chưa bật thì về 0
    // chưa bật thì các thanh tối xuống, không kéo được (anh dặn 5.12)
    ins.forEach((s) => { s.disabled = !imgOn || busy || !key; s.closest('.ce-row')?.classList.toggle('is-off', !key); show(s); });
    if (hbtn) { hbtn.disabled = !imgOn || busy || !key; if (!key && Heal.on) Heal.set(false); } if (hs) { hs.disabled = !imgOn || busy || !key; hs.closest('.ce-row')?.classList.toggle('is-off', !key); paint(hs); }
  };
  const apply = async (key, commit = true) => {
    if (!imgOn || busy) return;
    const my = loadId, it = items[cur], tag = tagOf(key);
    if (!ed.hasAuto(key) && !(await attach(it, key))) {
      if (my !== loadId) return;
      busy = true; sync();
      // bảng chờ ở lại tới khi ảnh kết quả ĐÃ VẼ xong (không tự tắt sau 30s), % chạy từng +1
      Loading.show('Đang xoá khuyết điểm…', true); Loading.pct(0); await Loading.painted();
      try {
        // lõi chỉ tính bản gốc ở mức tối đa (nốt ruồi: giữ hoặc xoá hẳn); mức thanh thật do bộ chỉnh trộn lại ngay (photoeditor composeAuto)
        await compute(it, tag, (f) => Loading.pct(Math.min(96, f * 100)));
        if (my !== loadId) return; // đã chuyển sang ảnh khác (kết quả vẫn được nhớ cho ảnh kia)
        Loading.pct(97); await attach(it, key);
        ed.setHeals([{ auto: key }, ...ed.heals.filter(Array.isArray)]);
        ed.renderNow(); await Loading.painted(); await Loading.pctDone(); // vẽ xong ảnh kết quả dưới bảng chờ, số chạy tới 100% rồi mới tắt bảng
      } catch (err) { console.error(err); say('Chưa xoá được khuyết điểm trên ảnh này. Bạn thử lại giúp mình nhé.', true); return; }
      finally { busy = false; Loading.hide(); sync(); }
    }
    if (my !== loadId) return;
    if (tag === 'r0') warmR1(it);
    ed.setHeals([{ auto: key }, ...ed.heals.filter(Array.isArray)]);
    sync(); markSecs(); if (commit) Hist.commit();
  };
  btn.addEventListener('click', () => {
    if (!imgOn) return;
    if (ed.autoKey) { ed.setHeals(ed.heals.filter(Array.isArray)); sync(); markSecs(); Hist.commit(); say('Đã tắt xoá khuyết điểm tự động.'); return; }
    apply(suggest()).then(() => { if (ed.autoKey) say('Xong rồi! Kéo các thanh để chỉnh riêng mụn, tàn nhang, nốt ruồi, đều màu da; chỗ còn sót thì dùng cọ xoá tay.'); });
  });
  // kéo thanh khi đã có bản gốc → trộn lại ngay theo tay (mỗi khung hình 1 lần), thả tay mới ghi vào Hoàn tác
  let live = 0;
  const preview = () => {
    live = 0;
    const key = keyNow();
    if (!imgOn || busy || !ed.autoKey) return;
    ed.previewAuto(key); // ảnh lớn: trộn trên GPU; thả tay (change → apply → setHeals) mới chốt và ghi Hoàn tác
  };
  ins.forEach((s) => {
    paint(s);
    s.addEventListener('input', async () => {
      show(s);
      // kéo Nốt ruồi khỏi 0 lần đầu: bản xoá nốt ruồi đã tính ngầm xong → gắn vào luôn rồi trộn theo tay
      const key = keyNow(); if (ed.autoKey && !busy && !ed.hasAuto(key) && !(await attach(items[cur], key))) return;
      if (ed.autoKey) ed.setInteracting?.(true); live ||= requestAnimationFrame(preview);
    });
    s.addEventListener('change', () => { if (live) { cancelAnimationFrame(live); preview(); } ed.setInteracting?.(false); apply(keyNow()); });
    s.addEventListener('dblclick', () => { s.value = s.defaultValue; show(s); apply(keyNow()); });
  });
  return {
    sync,
    // nút Miracle: xoá khuyết điểm chạy TRƯỚC (không ghi Hoàn tác riêng), rồi mới tới các bước làm đẹp da
    async turnOn() { if (imgOn && !ed.autoKey && !busy) await apply(suggest(), false); },
    // áp bộ màu có lưu xoá khuyết điểm: đặt 4 thanh theo bộ màu rồi bật / trộn lại
    async use(key) {
      if (!imgOn || busy) return;
      key.split(',').forEach((v, i) => { if (ins[i]) { ins[i].value = Math.round(+v * 100); show(ins[i]); } });
      await apply(keyNow(), false);
    },
    // ảnh vừa mở lại / Hoàn tác về trạng thái có xoá tự động mà kết quả chưa có trong bộ nhớ → tính lại
    ensure() { const key = ed?.autoKey; if (key && !ed.hasAuto(key)) apply(key, false); else sync(); },
    forget(it) { memo.delete(it); }, // ảnh bị xoá khỏi danh sách
  };
})();
syncBlem = Blem.sync; ensureBlem = Blem.ensure;

// ---------- Cọ nắn thủ công Pro (Đẩy nắn · Bóp gọn · Làm đầy · Khóa nền · Phục hồi) + Kéo đặt tâm ngực + Chọn người ảnh nhóm ----------
const LiqBrush = (() => {
  const ring = $('.ce-brushring');
  const btns = [...panel.querySelectorAll('[data-liq]')];
  const szIn = $('#ce-liqSize'), stIn = $('#ce-liqStr');
  const clrW = $('.ce-liqclrw'), clrF = $('.ce-liqclrf');
  let mode = null, size = szIn ? +szIn.value : 72, str = stIn ? +stIn.value / 100 : 0.5;
  let downOn = false, lastUv = null, holdTimer = 0;

  const toGlUv = (e) => {
    const r = view.getBoundingClientRect();
    const p = toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]);
    return [Math.max(0, Math.min(1, p[0])), Math.max(0, Math.min(1, 1 - p[1]))];
  };
  const rIso = () => (size / 2) / Math.max(1, Z.dh * Z.z) * (ed?.view ? ed.view.H / ed.loadedSize[1] : 1);
  const place = (e) => {
    const r = view.getBoundingClientRect();
    ring.style.width = ring.style.height = size + 'px';
    ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`;
    ring.classList.toggle('is-erase', mode === 'erase');
    ring.classList.toggle('is-freeze', mode === 'freeze');
    const halo = ring.querySelector('.ce-brushsoft');
    if (halo) halo.style.opacity = '0';
  };
  const stopHold = () => { if (holdTimer) { clearInterval(holdTimer); holdTimer = 0; } };
  const syncBtns = () => {
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.liq === mode)));
    if (clrW) clrW.disabled = !imgOn || !ed?.hasWarp;
    if (clrF) clrF.disabled = !imgOn || !ed?.hasFreezeMask;
  };
  const set = (m) => {
    mode = m || null;
    stopHold(); downOn = false;
    if (mode) { Brush.set(false); Heal.set(false); Pick.off(); BustPin.set(false); }
    view.classList.toggle('is-brush', !!mode || Brush.on || Heal.on);
    if (!mode && !Brush.on && !Heal.on) { ring.hidden = true; ring.classList.remove('is-freeze', 'is-erase'); }
    ed?.setShowFreeze(!!mode);
    syncBtns();
  };

  const tips = {
    push: 'Kéo nhẹ trên ảnh để đẩy nắn viền mặt, eo, váy hoặc tóc. Giữ Space để kéo ảnh; Esc để tắt cọ.',
    pinch: 'Chạm hoặc giữ chuột lên vùng muốn bóp gọn lại.',
    bloat: 'Chạm hoặc giữ chuột lên vùng muốn làm đầy (tóc phồng, má hóp…).',
    freeze: 'Tô đỏ lên tường, cột hoặc đồ vật phía sau để khóa cứng, không bị méo khi nắn dáng.',
    erase: 'Tô lên vùng đã nắn hoặc đã khóa nền để phục hồi nguyên vẹn như ảnh gốc.',
  };

  btns.forEach((b) => b.addEventListener('click', () => {
    if (!imgOn) return;
    const next = mode === b.dataset.liq ? null : b.dataset.liq;
    set(next);
    say(next ? tips[next] : '');
  }));
  if (szIn) {
    paint(szIn);
    szIn.addEventListener('input', () => { size = +szIn.value; szIn.parentElement.querySelector('output').textContent = size; paint(szIn); });
  }
  if (stIn) {
    paint(stIn);
    stIn.addEventListener('input', () => { str = +stIn.value / 100; stIn.parentElement.querySelector('output').textContent = stIn.value + '%'; paint(stIn); });
  }
  clrW?.addEventListener('click', () => { if (!imgOn) return; ed.liqClearWarp(); syncBtns(); markSecs(); Hist.commit(); say('Đã xoá toàn bộ nét nắn thủ công.'); });
  clrF?.addEventListener('click', () => { if (!imgOn) return; ed.liqClearFreeze(); syncBtns(); markSecs(); Hist.commit(); say('Đã xoá lớp khóa nền.'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode) { e.preventDefault(); set(null); say(''); } });
  groupHooks.push((g) => { if (mode && g?.dataset.g !== 'face') set(null); });

  return {
    get on() { return !!mode; },
    get mode() { return mode; },
    set,
    sync: syncBtns,
    hover(e) { if (mode && e.pointerType !== 'touch') { ring.hidden = false; place(e); } },
    leave() { if (mode && !downOn) ring.hidden = true; },
    down(e) {
      if (!mode || !imgOn) return;
      downOn = true; place(e);
      lastUv = toGlUv(e);
      ed.liqBegin(mode, lastUv[0], lastUv[1], rIso(), str);
      if (mode !== 'push') {
        stopHold();
        holdTimer = setInterval(() => {
          if (!downOn || !lastUv) return;
          ed.liqMove(lastUv[0], lastUv[1]);
        }, 42);
      }
    },
    move(e) {
      if (!mode || !downOn) return;
      place(e);
      lastUv = toGlUv(e);
      ed.liqMove(lastUv[0], lastUv[1]);
    },
    up() {
      if (!downOn) return;
      downOn = false; stopHold();
      ed.liqEnd();
      syncBtns(); markSecs(); Hist.commit();
    },
  };
})();

function syncLiq() { LiqBrush.sync(); }

// Kéo đặt tâm ngực trực tiếp trên ảnh cho độ chính xác tuyệt đối ở mọi góc chụp / dáng đứng
const BustPin = (() => {
  const wrap = $('.ce-bustpins');
  const btn = $('.ce-bustpin'), rst = $('.ce-bustrst');
  let on = false, dragSide = null;

  const idxOf = () => (targetPerson === 'all' ? 0 : +targetPerson);
  const toScreen = (uv) => {
    const [nx, ny] = ed?.view ? ed.view.inv([uv[0], 1 - uv[1]]) : [uv[0], 1 - uv[1]];
    return [Z.x + nx * Z.dw * Z.z, Z.y + ny * Z.dh * Z.z];
  };
  const fromScreen = (e) => {
    const r = view.getBoundingClientRect();
    const p = toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]);
    return [Math.max(0.02, Math.min(0.98, p[0])), Math.max(0.02, Math.min(0.98, 1 - p[1]))];
  };

  const render = () => {
    if (!wrap) return;
    if (!on || !imgOn || !hasPoses) { wrap.hidden = true; wrap.innerHTML = ''; return; }
    const idx = idxOf();
    const ba = ed.getBustAnchors(idx, bustOverrides[idx] || null);
    if (!ba) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const pL = toScreen(ba.leftUv), pR = toScreen(ba.rightUv);
    if (!wrap.children.length) {
      wrap.innerHTML = '<button type="button" class="ce-bustpin-dot" data-side="L" title="Kéo đặt tâm ngực trái">T</button><button type="button" class="ce-bustpin-dot" data-side="R" title="Kéo đặt tâm ngực phải">P</button>';
      wrap.querySelectorAll('.ce-bustpin-dot').forEach((d) => {
        d.addEventListener('pointerdown', (e) => {
          e.stopPropagation(); e.preventDefault();
          d.setPointerCapture(e.pointerId);
          dragSide = d.dataset.side;
        });
        d.addEventListener('pointermove', (e) => {
          if (!dragSide || dragSide !== d.dataset.side) return;
          e.stopPropagation();
          const curIdx = idxOf();
          const curBa = ed.getBustAnchors(curIdx, bustOverrides[curIdx] || null);
          if (!curBa) return;
          const uv = fromScreen(e);
          const ov = bustOverrides[curIdx] ? { leftUv: [...bustOverrides[curIdx].leftUv], rightUv: [...bustOverrides[curIdx].rightUv] } : { leftUv: [...curBa.leftUv], rightUv: [...curBa.rightUv] };
          if (dragSide === 'L') ov.leftUv = uv; else ov.rightUv = uv;
          bustOverrides[curIdx] = ov;
          ed.setReshape(globalReshape, perPersonReshape, bustOverrides);
          render();
        });
        const endDrag = (e) => {
          if (!dragSide || dragSide !== d.dataset.side) return;
          e.stopPropagation(); dragSide = null;
          markSecs(); Hist.commit();
        };
        d.addEventListener('pointerup', endDrag);
        d.addEventListener('pointercancel', endDrag);
      });
    }
    const [dL, dR] = wrap.children;
    dL.style.transform = `translate(${pL[0]}px, ${pL[1]}px)`;
    dR.style.transform = `translate(${pR[0]}px, ${pR[1]}px)`;
  };

  const set = (v) => {
    on = !!v && imgOn && hasPoses;
    if (on) { LiqBrush.set(null); Brush.set(false); Heal.set(false); Pick.off(); }
    btn?.setAttribute('aria-pressed', String(on));
    render();
  };

  btn?.addEventListener('click', () => {
    if (!imgOn || !hasPoses) return;
    set(!on);
    say(on ? 'Kéo 2 vòng tròn T / P vào đúng tâm vòng 1 rồi kéo thanh Vòng 1. Bấm lại nút để ẩn vòng.' : '');
  });
  rst?.addEventListener('click', () => {
    if (!imgOn) return;
    const idx = idxOf();
    delete bustOverrides[idx];
    ed.setReshape(globalReshape, perPersonReshape, bustOverrides);
    render(); markSecs(); Hist.commit();
    say('Đã đưa tâm vòng 1 về vị trí tự động.');
  });
  Z.hook(render);
  groupHooks.push((g) => { if (on && g?.dataset.g !== 'face') set(false); });
  return { set, render, get on() { return on; } };
})();

// Chọn người trong ảnh nhóm (≥ 2 người): chỉnh toàn bộ hoặc chỉnh riêng từng khuôn mặt / vóc dáng
const People = (() => {
  const box = $('.ce-people');
  const render = () => {
    if (!box) return;
    const list = ed?.roster || [];
    if (list.length < 2) {
      if (targetPerson !== 'all') { targetPerson = 'all'; loadReshapeSliders(globalReshape); }
      box.hidden = true; box.innerHTML = ''; return;
    }
    box.hidden = false;
    const chips = [
      `<button type="button" class="ce-person${targetPerson === 'all' ? ' is-on' : ''}" data-pi="all" role="tab" aria-selected="${targetPerson === 'all'}"><span>Tất cả (${list.length})</span></button>`,
      ...list.map((p, i) => {
        const active = targetPerson === i;
        const img = p.thumb ? `<img src="${p.thumb}" alt="" />` : '';
        return `<button type="button" class="ce-person${active ? ' is-on' : ''}" data-pi="${i}" role="tab" aria-selected="${active}">${img}<span>Người ${i + 1}</span></button>`;
      }),
    ];
    box.innerHTML = chips.join('');
    box.querySelectorAll('.ce-person').forEach((b) => b.addEventListener('click', () => {
      const next = b.dataset.pi === 'all' ? 'all' : +b.dataset.pi;
      if (next === targetPerson) return;
      targetPerson = next;
      const vals = targetPerson === 'all' ? globalReshape : (perPersonReshape[targetPerson] || globalReshape);
      loadReshapeSliders(vals);
      render();
      BustPin.render();
      say(targetPerson === 'all' ? 'Đang chỉnh chung cho tất cả mọi người trong ảnh.' : `Đang chỉnh riêng cho Người ${targetPerson + 1}.`);
    }));
  };
  return { render };
})();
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
  // 6.12 (anh dặn): KHÔNG tự bật/tắt lớp hồng mỗi lần chọn cọ nữa — người dùng tự bấm nút "Hiện vùng cọ" (nhớ lựa chọn)
  let show = (() => { try { return localStorage.getItem('ce-mkshow') === '1'; } catch { return false; } })();
  const viewCh = () => (on && !CTCH.includes(ch) ? ch : null);
  const nr = () => size / 2 / (Z.dw * Z.z) * (ed.view ? ed.view.W / ed.loadedSize[0] : 1); // bán kính theo bề rộng ảnh gốc (vòng trên màn hình giữ nguyên cỡ dù zoom)
  const pt = (e) => { const r = view.getBoundingClientRect(); return toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]); };
  const halo = document.createElement('i'); halo.className = 'ce-brushsoft'; ring.append(halo); // kiểu Photoshop (khớp mkProf trong photoeditor.js): vòng cọ = mép nét, vòng đứt nét bên trong = lõi 100%, giữa hai vòng mờ dần
  let lx = null, ly = null, inside = false, pin = false, tmr = 0;
  const place = (e) => { lx = e.clientX; ly = e.clientY; const r = view.getBoundingClientRect(); ring.style.width = ring.style.height = size + 'px'; ring.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`; ring.classList.toggle('is-erase', mode === 'erase');
    halo.style.cssText = `--core:${((1 - soft) * 100).toFixed(1)}%;opacity:${soft < 0.02 ? 0 : 1}`; };
  const refresh = () => { if (!on) return; const r = view.getBoundingClientRect(); place({ clientX: lx ?? r.left + r.width / 2, clientY: ly ?? r.top + r.height / 2 }); };
  const peek = () => { // chỉnh Cỡ cọ / Độ mềm: hiện vòng cọ tại chỗ (hoặc giữa ảnh) để thấy ngay, rồi tự ẩn nếu chuột không ở trên ảnh
    if (!on) return; refresh(); ring.hidden = false; clearTimeout(tmr); tmr = setTimeout(() => { if (!inside && !pin) ring.hidden = true; }, 1600); };
  let lastPaint = 'hi'; // cọ đánh khối vừa dùng (sáng/tối) → nút Xoá và phím X xoá đúng loại đó
  const ui = () => panel.querySelectorAll('.ce-mkb').forEach((b) => {
    b.querySelectorAll('[data-x]').forEach((x) => { x.dataset.ch = lastPaint; x.textContent = lastPaint === 'sh' ? 'Xoá vùng tối' : 'Xoá vùng sáng'; });
    const mine = on && b.closest('.ce-sec') === sec;
    b.classList.toggle('is-on', mine);
    b.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(mine && x.dataset.m === mode && (!x.dataset.ch || x.dataset.ch === ch))));
    b.querySelectorAll('.ce-mkb__size').forEach((r) => { r.hidden = !mine && !b.classList.contains('ce-mkb--keep') && !b.classList.contains('ce-liqbox'); }); // thẻ Đánh khối + Cọ nắn luôn hiện Cỡ cọ
    b.querySelectorAll('.ce-mkb__show').forEach((x) => x.setAttribute('aria-pressed', String(show)));
  });
  const api = {
    get on() { return on; },
    get mode() { return mode; },
    get lastPaint() { return lastPaint; },
    set(v, o = {}) {
      document.querySelector('.ce-ctview')?.setAttribute('aria-pressed', 'false'); // bật/tắt cọ thì thôi chế độ xem mặt nạ 2 màu
      on = !!v && !!o.ch; if (on) { LiqBrush.set(null); BustPin.set(false); ch = o.ch; mode = o.mode || mode; sec = o.sec || sec; api.fresh = false; if (ch === 'hi' || ch === 'sh') lastPaint = ch; } else { sec = null; halo.style.opacity = 0; api.onOff?.(); }
      ed?.setMkView(show ? viewCh() : null); // vùng hồng chỉ hiện khi đã bật "Hiện vùng cọ"; đánh khối: chỉ hiện khi bấm "Xem vùng khối 3D"
      view.classList.toggle('is-brush', on || Heal.on || LiqBrush.on); if (!on && !Heal.on && !LiqBrush.on) ring.hidden = true;
      ui();
    },
    setSize(v) { size = v; peek(); },
    setSoft(v) { soft = v; peek(); },
    hover(e) { if (on && e.pointerType !== 'touch') { inside = true; ring.hidden = false; place(e); } },
    leave() { inside = false; if (!pin) ring.hidden = true; },
    pin(v, e) { pin = v; if (v && on) { if (e) place(e); ring.hidden = false; } else if (!inside) ring.hidden = true; }, // bảng chuột phải đang mở: giữ vòng cọ hiện
    down(e) { ed.setMkView(null); place(e); ed.mkBegin(ch, mode + '|' + soft, nr()); ed.mkPoint(...pt(e)); }, // đang tô: ẩn vùng hồng, thấy KẾT QUẢ ngay; thả tay mới hiện lại vùng chọn // độ mềm lưu kèm nét cọ (Hoàn tác dựng lại đúng)
    move(e) { place(e); ed.mkPoint(...pt(e)); },
    up() { ed.mkEnd(); if (show && viewCh()) ed.setMkView(ch); api.fresh = true; Hist.commit(); markSecs(); },
    get show() { return show; },
    // nút "Hiện vùng cọ": bật/tắt lớp hồng; đang chưa chọn cọ thì vẫn cho xem vùng `pv` (vùng của thẻ đang mở)
    toggleShow(pv) { show = !show; try { localStorage.setItem('ce-mkshow', show ? '1' : '0'); } catch { /* chế độ riêng tư */ } ed.setMkView(show ? (viewCh() || pv || null) : null); ui(); return show; },
    get ch() { return ch; },
    get sec() { return sec; },
    fresh: false, // vừa tô xong một nét trong lần bật cọ này → Esc huỷ được nét đó
    onOff: null,
  };
  return api;
})();
// Trang điểm: mỗi phần (Môi, Răng, Mắt, Chân mày, Má hồng) là một thẻ đóng/mở — chỉ mở một thẻ một lúc, vào lần đầu mở sẵn Môi
const MKSEC = { skin: [], contour: ['hi', 'sh', 'hs'], lip: ['lip'], teeth: ['teeth'], eye: ['lid', 'sclera'], brow: ['brow'], blush: ['blush'], fshape: [], feye: [], fnose: [], fmouth: [], bupper: [], bbust: [], blower: [], bliq: [], skblem: [], sksmooth: [], skmask: [], skenh: [], lwb: [], llight: [], ldetail: [], lbloom: [], 'bl-studio': [], 'bl-film': [], 'bl-outdoor': [], 'bl-wedding': [], 'bl-cinema': [], 'bl-mono': [] }; // phần → vùng cọ (thẻ không có cọ → rỗng)
const mkSecs = [...panel.querySelectorAll('.ce-group[data-g="makeup"] .ce-sec[data-sec], .ce-group[data-g="skin"] .ce-sec[data-sec], .ce-group[data-g="face"] .ce-sec[data-sec], .ce-group[data-g="light"] .ce-sec[data-sec], .ce-group[data-g="detail"] .ce-sec[data-sec], .ce-group[data-g="blend"] .ce-sec[data-sec]')];
const secScope = (sec) => sec.closest('.ce-subp') || sec.closest('.ce-group');
const isFirst = (sec) => { const sc = secScope(sec); return (sc.querySelector('.ce-sec[data-sec="llight"]') || sc.querySelector('.ce-sec[data-sec]')) === sec; }; // thẻ đầu mỗi nhóm/phân mục mở sẵn
function soloOpen(sec) { // mở thẻ này, đóng các thẻ khác CÙNG nhóm/phân mục
  const open = !sec.classList.contains('is-open'), sc = secScope(sec);
  mkSecs.filter((o) => secScope(o) === sc).forEach((o) => { const v = o === sec && open; o.classList.toggle('is-open', v); o.querySelector('.ce-sec__h').setAttribute('aria-expanded', String(v)); });
  if (Brush.on) Brush.set(false);
  else if (Brush.show && document.querySelector('.ce-ctview')?.getAttribute('aria-pressed') !== 'true') ed.setMkView(null); // đổi thẻ: bỏ lớp hồng của thẻ cũ
}
groupHooks.push((g) => { if (Brush.show && !Brush.on && g?.dataset.g !== 'makeup') ed.setMkView(null); });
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
function buildContour(sec) { // thẻ Đánh khối 3D Pro: Nổi khối theo ánh sáng & phấn khối thật + nhấn sống mũi riêng + Cọ Dodge & Burn thủ công
  const body = mkHead(sec);
  body.insertAdjacentHTML('afterbegin', '<div class="ce-mkb ce-mkb--auto"><button type="button" class="ce-auto ce-auto--sc ce-mkb__auto" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="13.5" r="4"/><path d="M10 5.5v1.8M10 19.7v1.8M2 13.5h1.8M16.2 13.5H18M4.3 7.8l1.3 1.3M4.3 19.2l1.3-1.3M15.7 19.2l-1.3-1.3"/><path d="M18.5 2c.3 1.9 1.3 2.9 3.2 3.2-1.9.3-2.9 1.3-3.2 3.2-.3-1.9-1.3-2.9-3.2-3.2 1.9-.3 2.9-1.3 3.2-3.2z"/></svg>Tự động nổi khối 3D</button></div>');
  body.insertAdjacentHTML('beforeend', `<div class="ce-mkb ce-mkb--keep">
    <p class="ce-mkb__t">Cọ Dodge &amp; Burn thủ công</p>
    <div class="ce-mkb__btns"><button type="button" class="ce-mkb__b" data-m="add" data-ch="hi" aria-pressed="false" disabled>Đánh sáng</button><button type="button" class="ce-mkb__b" data-m="add" data-ch="sh" aria-pressed="false" disabled>Đánh tối</button><button type="button" class="ce-mkb__b ce-mkb__b--wide" data-m="erase" data-ch="hi" data-x aria-pressed="false" disabled>Xoá vùng sáng</button></div>
    <div class="ce-row ce-mkb__size"><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="300" step="1" value="44" disabled /></div>
    <div class="ce-row ce-mkb__size"><label>Độ mềm cọ</label><output>50</output><input class="ce-mkb__soft" type="range" min="0" max="100" step="1" value="50" disabled /></div>
  </div>`);
  body.insertAdjacentHTML('beforeend', '<div class="ce-mkb ce-mkb--view"><button type="button" class="ce-mkb__b ce-ctview" aria-pressed="false" disabled>Xem vùng khối 3D</button><p class="ce-mkb__legend"><i style="--c:#ffc740"></i>Vùng sáng <i style="--c:#4073ff"></i>Vùng tối</p></div>');
  const box = body.querySelector('.ce-mkb:not(.ce-mkb--auto):not(.ce-mkb--view)');
  for (const k of ['sculptHand', 'sculptHandSoft']) { const row = body.querySelector('#ce-' + k)?.closest('.ce-row'); if (row) box.append(row); }
  const ctBtn = body.querySelector('.ce-ctview');
  ctBtn.addEventListener('click', () => { // mặt nạ 2 màu: vàng = vùng sáng, xanh = vùng tối (xem rõ bản đồ sáng-tối 3D theo ảnh thật)
    const on = ctBtn.getAttribute('aria-pressed') !== 'true'; Brush.set(false); ed.setMkView(on ? 'ct' : null); ctBtn.setAttribute('aria-pressed', String(on));
    say(on ? 'Vàng là vùng nhấc sáng, xanh là vùng nhấn tối theo ánh sáng & phấn khối thật. Bấm lại để xem ảnh bình thường.' : '');
  });
  groupHooks.push((g) => { if (ctBtn.getAttribute('aria-pressed') === 'true' && g !== sec.closest('.ce-group')) { ed.setMkView(null); ctBtn.setAttribute('aria-pressed', 'false'); } });
  body.querySelector('.ce-mkb__auto').addEventListener('click', () => {
    for (const [k, v] of [['sculpt', 0.45], ['sculptLi', 0.55], ['sculptDa', 0.55], ['sculptSoft', 0.35]]) {
      const sl = $('#ce-' + k); if (sl) { sl.value = v; sl.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    Hist.commit(); say('Đã bật nổi khối 3D theo ánh sáng & phấn khối thật trên khuôn mặt. Kéo riêng "Tăng sáng khối" / "Tăng tối khối" hoặc "Nhấn khối sống mũi" nếu cần.');
  });
  box.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.ch, er = b.dataset.m === 'erase', again = Brush.on && Brush.ch === c && b.getAttribute('aria-pressed') === 'true';
    if (again) { Brush.set(false); say(''); return; }
    Heal.set(false); Pick.off(); const sl = $('#ce-sculptHand'), lit = !er && +sl.value === 0; if (lit) { sl.value = 0.5; sl.dispatchEvent(new Event('input', { bubbles: true })); } // Mức khối đang 0 thì nét cọ không hiện → bật 50%
    Brush.set(true, { ch: c, mode: b.dataset.m, sec });
    if (lit) { say('Thanh "Độ mạnh nét cọ" đang ở 0 nên em tự đặt 50% để anh thấy nét cọ ngay.'); return; }
    if (er) { say(`Tô lên chỗ muốn xoá bớt vùng ${c === 'sh' ? 'tối' : 'sáng'} (cả khối tự động lẫn nét cọ). Bấm X để quay lại đánh.`); return; }
    say(c === 'hi' ? 'Tô lên chỗ muốn sáng (sống mũi, trán, gò má, cằm). Chuột phải để chỉnh cỡ cọ và độ mềm.' : c === 'sh' ? 'Tô lên chỗ muốn tối (hai bên mũi, hõm má, viền hàm). Chuột phải để chỉnh cỡ cọ và độ mềm.' : 'Tô lên chỗ đã đánh khối muốn xoá bớt.');
  }));
  const sz = box.querySelector('input'), sf = box.querySelector('.ce-mkb__soft'); paint(sz); paint(sf);
  sz.addEventListener('input', () => { Brush.setSize(+sz.value); sz.parentElement.querySelector('output').textContent = sz.value; paint(sz); });
  sf.addEventListener('input', () => { Brush.setSoft(+sf.value / 100); sf.parentElement.querySelector('output').textContent = sf.value; paint(sf); });
}
function buildSkin() { // nhóm Làn da: 2 phân mục tách bạch (anh dặn 6.12), đúng thứ tự làm: Xoá khuyết điểm (nút riêng, bên trái, mở sẵn) rồi Làm đẹp da (nút Tự động, KHÔNG đụng khuyết điểm)
  const g = panel.querySelector('.ce-group[data-g="skin"]');
  const autoMaskBtn = g.querySelector('.ce-skauto');
  const viewBtn = g.querySelector('.ce-skinview');

  const applySkinVals = (vals, msgText) => {
    for (const [k, val] of Object.entries(vals)) {
      if (k === 'label') continue;
      const sl = $('#ce-' + k);
      if (sl) { sl.value = val; showVal(sl); }
    }
    noteManualOverride(Object.keys(vals)); applyAll(); syncSkinUI(); markSecs(); Hist.commit();
    if (msgText) say(msgText);
  };

  const bwBtn = g.querySelector('.ce-skbw'), onBtn = g.querySelector('.ce-skon'), eyeBtn = g.querySelector('.ce-skeye'), eye2Btn = g.querySelector('.ce-skeye2');
  const manBox = g.querySelector('.ce-skman'), mkIn = [...g.querySelectorAll('input[data-mk]')];
  const MK = { mkHue: 'hue', mkSat: 'sat', mkLum: 'lum', mkLat: 'lat' };
  const useMaskEl = () => $('#ce-skUseMask'), maskOn = () => { const s = useMaskEl(); return !!s.dataset.parked || +s.value > 0; };
  let eye = 0, mkPrev = 90; // (không dùng nữa) eye: 0 tắt · 1 chấm · 2 chấm + (nới dung sai)

  syncSkinUI = () => {
    const cfg = ed?.getSkinMaskCfg?.() || DEFAULT_MASK_CFG;
    if (autoMaskBtn) autoMaskBtn.setAttribute('aria-pressed', String(!!cfg.auto));
    if (viewBtn) viewBtn.setAttribute('aria-pressed', String((ed?.maskMode || 0) === 2));
    if (bwBtn) bwBtn.setAttribute('aria-pressed', String((ed?.maskMode || 0) === 1));
    const off = !!cfg.off;
    const gOn = skinGateOn();
    g.querySelectorAll('.ce-subp[data-sub="beauty"] input, .ce-subp[data-sub="beauty"] button').forEach((el) => {
      if (el.classList.contains('ce-skinauto') || el.classList.contains('ce-sec__h')) return;
      el.disabled = !gOn || !imgOn; el.closest('.ce-row')?.classList.toggle('is-off', !gOn);
    });
    const bs = g.querySelector('.ce-skinauto'), sp = bs?.querySelector('span');
    if (bs) { const on = skinGateOn(); bs.setAttribute('aria-pressed', String(on)); if (sp) sp.textContent = on ? 'Tắt làm đẹp da' : 'Bật làm đẹp da'; }
    if (onBtn) { onBtn.setAttribute('aria-pressed', String(!off)); onBtn.textContent = off ? 'Dùng vùng chọn: Tắt' : 'Dùng vùng chọn: Bật'; }
    if (autoMaskBtn) autoMaskBtn.textContent = cfg.auto ? 'Tự chọn vùng da: Bật' : 'Tự chọn vùng da: Tắt';
    const sec = g.querySelector('[data-sec="skmask"]');
    sec?.querySelectorAll('.ce-row input, .ce-skbw, .ce-skinview, .ce-skeye, .ce-skeye2').forEach((el) => { if (off || !imgOn || !gOn) el.disabled = true; else if (!el.matches('input[data-mk]')) el.disabled = false; });
    sec?.classList.toggle('is-maskoff', off);
    eyeBtn?.setAttribute('aria-pressed', String(eye === 1)); eye2Btn?.setAttribute('aria-pressed', String(eye === 2));
    const skOn = gOn;
    mkIn.forEach((i) => { i.disabled = !imgOn || off || !skOn; i.value = skOn ? (cfg[MK[i.dataset.mk]] ?? i.value) : 0; i.closest('.ce-row').querySelector('output').textContent = i.value; paint(i); });
  };
  skSync.f = () => syncSkinUI();
  const setEye = (n) => {
    eye = n; view.classList.toggle('is-eye', !!n); syncSkinUI();
    if (n) { view.scrollIntoView({ block: 'center', behavior: 'smooth' }); say(n === 2 ? 'Chấm thêm vào chỗ da còn thiếu: dung sai sẽ nới rộng dần.' : 'Bấm một điểm da đại diện trên ảnh (nên chọn chỗ da trung bình, không bóng không tối).'); }
    else say('');
  };
  view.addEventListener('pointerdown', (e) => {
    if (!eye || !imgOn) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const r = view.getBoundingClientRect();
    const [nx, ny] = toSrc([(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)]);
    if (nx < 0 || ny < 0 || nx > 1 || ny > 1) return;
    ed.pickSkin(nx, ny, eye === 2);
    if (!ed.maskMode) ed.showMask(2);
    syncSkinUI(); markSecs(); Hist.commit();
  }, true);
  eyeBtn?.addEventListener('click', () => { if (imgOn) setEye(eye === 1 ? 0 : 1); });
  eye2Btn?.addEventListener('click', () => { if (imgOn) setEye(eye === 2 ? 0 : 2); });
  bwBtn?.addEventListener('click', () => {
    if (!imgOn) return;
    const next = ed.maskMode === 1 ? 0 : 1; ed.showMask(next); syncSkinUI();
    say(next === 1 ? 'Mặt nạ trắng đen: trắng là vùng da được chỉnh, đen là vùng được giữ nguyên.' : '');
  });
  onBtn?.addEventListener('click', () => {
    if (!imgOn) return;
    const cur = ed.getSkinMaskCfg?.() || DEFAULT_MASK_CFG, off = !cur.off;
    if (off) { if (ed.maskMode) ed.showMask(0); if (eye) setEye(0); }
    ed.setSkinMaskCfg({ ...cur, off });
    syncSkinUI(); markSecs(); Hist.commit();
    say(off ? 'Đã tắt vùng chọn: hiệu ứng da áp dụng lên toàn bộ ảnh.' : 'Đã bật lại vùng chọn da.');
  });
  mkIn.forEach((i) => {
    i.addEventListener('input', () => {
      const cfg = { ...(ed.getSkinMaskCfg?.() || DEFAULT_MASK_CFG), auto: false };
      cfg[MK[i.dataset.mk]] = +i.value; ed.setSkinMaskCfg(cfg);
      i.closest('.ce-row').querySelector('output').textContent = i.value; paint(i);
    });
    i.addEventListener('change', () => { syncSkinUI(); markSecs(); Hist.commit(); });
  });

  g.querySelector('.ce-skinauto').addEventListener('click', () => {
    if (!imgOn) return;
    if (skinGateOn()) { // đang bật → bấm lần nữa là tắt: đưa toàn bộ hiệu ứng da về 0
      const zero = {}; for (const k of Object.keys(SKIN_V11_SWEET_SPOT)) if (k !== 'label') zero[k] = DEFAULTS[k] ?? 0;
      for (const k of SKIN_FX) zero[k] = 0;
      for (const k of ['skFine', 'skMed', 'skLarge']) zero[k] = 0;
      skinForce = false; applySkinVals(zero, 'Đã tắt làm đẹp da.'); return;
    }
    skinForce = true; ed.setSkinMaskCfg({ ...DEFAULT_MASK_CFG });
    applySkinVals(SKIN_V11_SWEET_SPOT, 'Đã áp Mịn da Xuân Hào chuẩn Studio: mịn mảng loang, giữ nguyên hạt da thật và độ sắc nét mắt môi.');
  });

  autoMaskBtn?.addEventListener('click', () => {
    if (!imgOn) return;
    const cur = ed.getSkinMaskCfg?.() || DEFAULT_MASK_CFG;
    if (cur.auto) { ed.setSkinMaskCfg({ ...cur, auto: false }); say('Đã tắt tự chọn. Chỉnh 4 thanh màu bằng tay, hoặc bấm Chấm da trên ảnh.'); }
    else { ed.setSkinMaskCfg({ ...DEFAULT_MASK_CFG, off: cur.off }); say('Đã bật tự chọn: máy tự chọn vùng da thích nghi theo ảnh.'); }
    syncSkinUI(); markSecs(); Hist.commit();
  });

  viewBtn?.addEventListener('click', () => {
    if (!imgOn) return;
    const next = ed.maskMode === 2 ? 0 : 2;
    ed.showMask(next);
    syncSkinUI();
    say(next === 2 ? 'Chỗ phủ trắng là vùng KHÔNG chọn; chỗ giữ nguyên màu ảnh là vùng da được chỉnh. Bấm lại để xem ảnh bình thường.' : '');
  });

  groupHooks.push((grp) => {
    if (grp?.dataset.g !== 'skin' && (ed?.maskMode || eye)) { ed.showMask(0); setEye(0); }
    if (grp?.dataset.g === 'skin') syncSkinUI();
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
    <button type="button" class="ce-mkb__b" data-m="erase" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 21-4-4 10-10 6 6-8 8z"/><path d="M11 21h9"/><path d="m9 11 6 6"/></svg>Xoá bớt</button>
    <button type="button" class="ce-mkb__b ce-mkb__b--wide ce-mkb__show" aria-pressed="false" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>Hiện vùng cọ</button></div>
    <div class="ce-row ce-mkb__size" hidden><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="300" step="1" value="44" disabled /></div>
    <div class="ce-row ce-mkb__size" hidden><label>Độ mềm cọ</label><output>50</output><input class="ce-mkb__soft" type="range" min="0" max="100" step="1" value="50" disabled /></div>
  </div>`);
  const box = body.querySelector('.ce-mkb'), tgt = () => box.querySelector('.ce-mkb__tg .is-on')?.dataset.t || tg[0];
  box.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    const again = Brush.on && Brush.ch === tgt() && b.getAttribute('aria-pressed') === 'true';
    if (again) { Brush.set(false); say(''); return; }
    Heal.set(false); Pick.off(); const turned = b.dataset.m === 'add' ? turnOnMain(tgt()) : null; Brush.set(true, { ch: tgt(), mode: b.dataset.m, sec });
    if (turned) { say(`Thanh "${turned}" đang ở 0 nên em tự đặt 50% để anh thấy nét cọ. Chỉnh lại thanh đó nếu cần.`); return; }
    say(b.dataset.m === 'add' ? 'Tô lên chỗ còn thiếu. Bấm "Hiện vùng cọ" để thấy vùng đang được áp (màu hồng). Phóng to ảnh để tô chính xác hơn; giữ Space để kéo ảnh.' : 'Tô lên chỗ bị lem ra ngoài để xoá bớt. Bấm "Hiện vùng cọ" nếu muốn thấy vùng đang áp.');
  }));
  box.querySelector('.ce-mkb__show').addEventListener('click', () => {
    const v = Brush.toggleShow(tgt());
    say(v ? 'Đang hiện vùng cọ (màu hồng). Bấm lại để xem ảnh bình thường.' : '');
  });
  box.querySelectorAll('.ce-mkb__tg button').forEach((b) => b.addEventListener('click', () => {
    box.querySelectorAll('.ce-mkb__tg button').forEach((o) => o.classList.toggle('is-on', o === b));
    if (Brush.on && sec.contains(box) && box.classList.contains('is-on')) Brush.set(true, { ch: b.dataset.t, sec });
    else if (Brush.show && !Brush.on) ed.setMkView(b.dataset.t);
  }));
  const sz = box.querySelector('input'), sf = box.querySelector('.ce-mkb__soft'); paint(sz); paint(sf);
  sz.addEventListener('input', () => { Brush.setSize(+sz.value); sz.parentElement.querySelector('output').textContent = sz.value; paint(sz); });
  sf.addEventListener('input', () => { Brush.setSoft(+sf.value / 100); sf.parentElement.querySelector('output').textContent = sf.value; paint(sf); });
  h.addEventListener('click', () => soloOpen(sec)); // mở thẻ này, đóng các thẻ khác cùng nhóm
});
buildSkin();
mkReady = true;
// chấm sáng cạnh tên phần đã chỉnh (thanh lệch mặc định hoặc đã sửa vùng bằng cọ)
function markOneSec(sec, strokes = ed?.mkStrokes || [], skAuto = ed?.getSkinMaskCfg?.().auto ?? true) {
  const k = sec.dataset.sec;
  const ed1 = k.startsWith('bl-')
    ? !!sec.querySelector('.ce-blend.is-on')
    : ([...sec.querySelectorAll('input[data-k], input[data-f], input[data-b]')].some((x) => Math.abs(valOf(x) - zeroOf(x)) > 1e-6)
      || strokes.some((st) => (MKSEC[k] || []).includes(st[0]))
      || (k === 'sksmooth' && !skAuto)
      || (k === 'bliq' && !!ed?.hasWarp)
      || (k === 'bbust' && Object.keys(bustOverrides).length > 0));
  sec.classList.toggle('is-edited', ed1);
}
function markSecs() {
  const strokes = ed?.mkStrokes || [];
  const skAuto = ed?.getSkinMaskCfg?.().auto ?? true;
  mkSecs.forEach((sec) => markOneSec(sec, strokes, skAuto));
  markRail();
}
// 6.12: chấm "đã chỉnh" trên các nút nhóm ở thanh bên (Miracle, Kiểu màu, Cắt ảnh, Làn da…) — nhìn từ ngoài biết nhóm nào có sửa
function markRail() {
  try {
    const off = (x) => Math.abs(valOf(x) - zeroOf(x)) > 1e-6, nz = (o) => !!o && Object.values(o).some((v) => (v && typeof v === 'object' ? nz(v) : Math.abs(+v || 0) > 1e-6));
    const special = {
      quick: () => preset?.name === 'miracle', blend: () => !!Blend.cur, crop: () => !!Crop.rect || !!Crop.geo, curve: () => !!Curve.state || !!Levels.state,
      skin: () => !!ed.heals?.length, face: () => nz(globalReshape) || nz(perPersonReshape) || nz(bustOverrides) || !!ed.hasWarp, makeup: () => !!ed.mkStrokes?.length,
    };
    document.querySelectorAll('.ce-rb[data-go]').forEach((b) => {
      const id = b.dataset.go, g = panel.querySelector(`.ce-group[data-g="${id}"]`);
      const on = imgOn && !!g && ([...g.querySelectorAll('input[type="range"][data-k], input[type="range"][data-f], input[type="range"][data-b]')].some(off)
        || !!g.querySelector('.ce-sec.is-edited, .ce-mixdot.is-edited') || !!special[id]?.());
      if (!b.querySelector('.ce-rb__ed')) b.insertAdjacentHTML('beforeend', '<i class="ce-rb__ed" aria-hidden="true"></i>');
      b.classList.toggle('is-edited', on);
    });
  } catch { /* lúc khởi động các phần chưa dựng xong: bỏ qua, lần sau đánh dấu lại */ }
}
groupHooks.push((g) => { if (Brush.on && g !== Brush.sec?.closest('.ce-group')) { Brush.set(false); say(''); } });
view.addEventListener('pointerleave', () => { Brush.leave(); LiqBrush.leave(); });
// ---------- Bảng nhỏ chuột phải khi đang dùng cọ: Cỡ cọ + Độ mềm cọ ngay tại con trỏ. Enter / Esc / bấm ra ngoài để đóng ----------
const BrushPop = (() => {
  const el = document.createElement('div'); el.className = 'ce-brushpop'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Cỡ cọ và độ mềm cọ');
  el.innerHTML = '<div class="ce-row"><label>Cỡ cọ</label><output>44</output><input type="range" min="10" max="300" step="1" value="44" /></div><div class="ce-row"><label>Độ mềm cọ</label><output>50</output><input type="range" min="0" max="100" step="1" value="50" /></div><p>Enter hoặc bấm ra ngoài để đóng</p>';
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
  natural: { skSmooth: 85, skFine: 9, skMed: 10, skLarge: 8, skOpac: 52, skSharp: 28, skSoft: 4, eyes: 0.18, teeth: 0.2, lips: 0.14, blush: 0.1,
    lipSoft: 0.6, blushSoft: 0.75, eyeSoft: 0.5, browSoft: 0.5, lipHex: '#c0505e', blushHex: '#f29a9a' },
  soft: { skSmooth: 100, skFine: 14, skMed: 12, skLarge: 2, skOpac: 58, skSharp: 34, skSoft: 8, skWarm: 2, eyes: 0.22, teeth: 0.25, lips: 0.24, blush: 0.26, brow: 0.08,
    lipSoft: 0.72, blushSoft: 0.85, eyeSoft: 0.6, browSoft: 0.6, lipHex: '#d46a7c', blushHex: '#f2a0c0' },
  glow: { skSmooth: 100, skFine: 14, skMed: 12, skLarge: 2, skOpac: 64, skSharp: 35, skSoft: 8, skBright: 6, skWhite: 20, eyes: 0.35, teeth: 0.3, teethB: 0.22, lips: 0.38, blush: 0.32, brow: 0.15, lid: 0.12,
    lipSoft: 0.45, blushSoft: 0.65, eyeSoft: 0.45, browSoft: 0.45, lipHex: '#cc3550', blushHex: '#f5a07a' },
};
const presetBtns = [...panel.querySelectorAll('.ce-preset')], intS = $('#ce-int');
let preset = null; // { name, int, vals, did, manual } đang áp dụng
let lastDidSig = '';
function showPreset() {
  presetBtns.forEach((b) => { const on = preset?.name === b.dataset.preset; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  intS.value = preset ? preset.int : 1; intS.parentElement.querySelector('output').textContent = Math.round(+intS.value * 100); paint(intS);
  const isMir = preset?.name === 'miracle';
  intS.closest('.ce-row').classList.toggle('is-lit', isMir); // đang áp Miracle → núm Mức phép thuật sáng
  intS.closest('.ce-row').hidden = !isMir; // thanh Mức phép thuật luôn hiện khi ảnh đang có Miracle (kể cả khi sang tab khác tinh chỉnh thêm rồi quay lại!)
  const md = $('.ce-mdid');
  if (md) {
    if (isMir && preset.did?.length) {
      const sig = preset.did.join('|');
      if (sig !== lastDidSig) {
        md.innerHTML = preset.did.map((t, k) => `<li style="--d:${k * 0.06}s">${esc(t)}</li>`).join('');
        lastDidSig = sig;
      }
      md.hidden = false;
    } else {
      md.hidden = true;
      lastDidSig = '';
    }
  }
}
function clearPreset() { preset = null; showPreset(); }
function noteManualOverride(keys) {
  if (!preset || preset.name !== 'miracle') return;
  if (!Array.isArray(preset.manual)) preset.manual = [];
  for (const k of keys) if (k && !preset.manual.includes(k)) preset.manual.push(k);
}
// Độ mềm viền (Làm đẹp nhanh): một thanh điều khiển cùng lúc Độ toả son, má, mắt, chân mày
const qSoft = $('#ce-qsoft'), SOFT_KEYS = ['lipSoft', 'blushSoft', 'eyeSoft', 'browSoft'];
function syncSoft() { if (!qSoft) return; const v = +$('#ce-lipSoft').value; qSoft.value = v; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft); }
qSoft?.addEventListener('input', () => {
  const v = +qSoft.value; qSoft.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(qSoft);
  SOFT_KEYS.forEach((k) => { const el = $('#ce-' + k); el.value = k === 'blushSoft' ? Math.min(1, v + 0.15) : v; showVal(el); }); // má luôn loang hơn môi một chút
  applyAll();
});
qSoft?.addEventListener('change', () => Hist.commit());
const MCAP = { sculpt: 0.65, sculptNose: 0.30, skSmooth: 100, skOpac: 78, skSharp: 40, skSoft: 12, skBright: 9, skWhite: 32, denoise: 0.22, vib: 0.28, sharp: 0.32, smoothFace: 12, slimFace: 9, eyeSize: 5 };
const SKIN_KEEP_CFG = new Set(['skFine', 'skMed', 'skLarge', 'skThr', 'skSize', 'skFeath', 'skFuzz', 'skUseMask']);
function applyPreset(name, int, fresh = true) {
  const all = name === 'miracle', def = all ? preset.vals : PRESETS[name]; // Miracle: giá trị máy tính riêng cho ảnh này
  const manualSet = !fresh && all && preset?.manual?.length ? new Set(preset.manual) : null;
  if (all && fresh) { targetPerson = 'all'; perPersonReshape = {}; }
  sliders.forEach((s) => {
    const k = keyOf(s), g = s.closest('.ce-group').dataset.g;
    if (!all && !(k in def) && !['skin', 'face', 'makeup'].includes(g)) return;
    if (all && !fresh && (!(k in def) || manualSet?.has(k))) return; // kéo Mức phép thuật sau khi đã chỉnh thêm tab khác: giữ nguyên những thanh anh đã tinh chỉnh riêng!
    const z0 = zeroOf(s); let v = z0;
    const blocked = (s.hasAttribute('data-face') && !hasFaces) || (s.hasAttribute('data-pose') && !hasPoses);
    if (k in def && !blocked) v = /Soft$/.test(k) || SKIN_KEEP_CFG.has(k) ? def[k] : z0 + (def[k] - z0) * int;
    if (all && k in MCAP) v = Math.min(MCAP[k], v);
    if (/^sk/.test(k) || k in RESHAPE_DEFAULTS) v = Math.round(v);
    s.value = Math.min(+s.max, Math.max(+s.min, v)); showVal(s, true);
  });
  if (hasFaces && fresh) {
    if (def.lipHex) applyLip({ hex: def.lipHex, custom: !lipBtns.some((b) => b.dataset.lip === def.lipHex) });
    if (def.blushHex) applyBlush({ hex: def.blushHex, custom: !blushBtns.some((b) => b.dataset.blush === def.blushHex) });
  }
  syncSoft(); applyAll(); People.render(); syncSkinUI(); markSecs();
}
presetBtns.forEach((b) => b.addEventListener('click', () => {
  preset = { name: b.dataset.preset, int: +intS.value || 1 }; showPreset();
  applyPreset(preset.name, preset.int, true);
  Hist.commit();
}));
intS.addEventListener('input', () => {
  ed.setInteracting?.(true);
  const v = +intS.value; intS.parentElement.querySelector('output').textContent = Math.round(v * 100); paint(intS);
  if (preset) { preset.int = v; applyPreset(preset.name, v, false); }
});
intS.addEventListener('change', () => { ed.setInteracting?.(false); if (preset) Hist.commit(); });

// ---------- Tự động chỉnh sáng Pro: đo đúng pixel da mặt + phát hiện ảnh ngược sáng + cân bằng trắng Bradford LMS ----------
function autoLight() {
  const src = ed.source, V = ed.view, W = 256, H = Math.max(1, Math.round(256 * V.H / V.W));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); V.draw(x, src, W, H);
  const d = x.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  let nr = 0, ng = 0, nb = 0, nn = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b; L[p] = l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (l > 0.24 && l < 0.92 && mx - mn < 0.12) { nr += r; ng += g; nb += b; nn++; }
  }
  const S = Float32Array.from(L).sort(), q = (t) => S[Math.min(S.length - 1, Math.floor(S.length * t))];
  const p02 = q(0.02), p05 = q(0.05), p50 = q(0.5), p90 = q(0.90), p95 = q(0.95), p99 = q(0.99);

  // Đo độ sáng chính xác trên PIXEL DA MẶT thật (lọc YCbCr quanh trán, má, mũi — loại bỏ tóc đen, kính râm và nền trời)
  let face = null; const fl = items[cur]?.faces || [];
  if (fl.length) {
    const skinVals = [], boxVals = [];
    for (const f of fl) {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const [fx, fy] of [f[234], f[454], f[10], f[152]].map((q) => V.inv(q))) { x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); y0 = Math.min(y0, fy); y1 = Math.max(y1, fy); }
      const tx = (v) => Math.round(v * W), ty = (v) => Math.round(v * H);
      const ax = tx(x0 + (x1 - x0) * 0.16), bx = tx(x1 - (x1 - x0) * 0.16), ay = ty(y0 + (y1 - y0) * 0.20), by = ty(y1 - (y1 - y0) * 0.18);
      for (let yy = Math.max(0, ay); yy <= Math.min(H - 1, by); yy++) for (let xx = Math.max(0, ax); xx <= Math.min(W - 1, bx); xx++) {
        const idx = yy * W + xx, k = idx * 4, r = d[k] / 255, g = d[k + 1] / 255, b = d[k + 2] / 255, l = L[idx];
        boxVals.push(l);
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 0.5;
        const crV = 0.5 * r - 0.418688 * g - 0.081312 * b + 0.5;
        if (l > 0.06 && l < 0.96 && crV >= 0.502 && crV <= 0.72 && cb >= 0.27 && cb <= 0.525 && r >= b * 0.96) skinVals.push(l);
      }
    }
    const use = skinVals.length >= 16 ? skinVals : boxVals;
    if (use.length > 12) face = Float64Array.from(use).sort()[Math.floor(use.length * 0.55)];
  }

  let bright = 0, clip = 0;
  for (let i = 0; i < L.length; i++) { if (L[i] > 0.8) bright++; if (L[i] > 0.965) clip++; }
  bright /= L.length; clip /= L.length;
  const lowKey = face == null && p50 < 0.3 && p95 > 0.55;
  const highKey = face == null && p50 > 0.62 && bright > 0.3;
  // Phát hiện ảnh NGƯỢC SÁNG: nền/trời rất sáng trong khi mặt tối hẳn
  const backlit = face != null && (p90 - face > 0.22) && p95 > 0.80 && face < 0.56;

  // Mục tiêu độ sáng mặt chuẩn Studio (0.58..0.84 cho chân dung sáng trong High-Key, chỉ kéo tối khi thực sự cháy sáng!)
  const tgt = face != null ? Math.min(0.84, Math.max(0.58, face)) : Math.min(0.64, Math.max(0.32, p50));
  const base = face != null ? face : p50;
  let ev = 2.15 * Math.log2(tgt / Math.max(base, 0.03));
  if (backlit) ev = Math.min(ev * 0.62, 0.55); // ngược sáng: chia tải cho shadows + mids + highlights để không cháy trời
  if (lowKey) ev = Math.min(ev, 0) * 0.5 + Math.max(ev, 0) * 0.3;
  if (highKey) ev = Math.max(ev, 0) * 0.35;
  if (face == null) ev = Math.max(ev, 0);
  if (face != null && clip > 0.08 && face > 0.78) ev = Math.min(ev, -Math.min(0.75, clip * 2.1));
  if (face != null && clip < 0.04 && ev < 0) ev = 0; // ảnh studio sáng đẹp không cháy: tuyệt đối không tự kéo tối!
  ev = Math.max(-0.75, Math.min(1.4, ev * 0.88));
  if (Math.abs(ev) < 0.05) ev = 0;

  const gain = Math.pow(2, ev / 2.2), hi = Math.min(1.25, p99 * gain), lo = p02 * gain, spread = Math.min(1, p95 * gain) - p05 * gain;
  let hl = 0;
  if (backlit) hl = -Math.min(0.62, 0.28 + (p95 - 0.78) * 1.4);
  else if (!lowKey && p95 * gain < 0.88 && p95 * gain > 0.52) hl = Math.min(0.24, (0.91 - p95 * gain) * 1.3);
  else if (hi > 0.97) hl = -Math.min(lowKey || highKey || bright > 0.32 ? 0.18 : 0.48, (hi - 0.88) * 2.0);
  else if (hi > 0.92) hl = -0.12;

  let sh = 0;
  if (backlit) sh = Math.min(0.52, 0.22 + (0.56 - face) * 1.15);
  else if (lo < 0.045 && !lowKey) sh = Math.min(0.32, (0.065 - lo) * 5.2);
  else if (face != null && face < 0.48 && !lowKey) sh = Math.min(0.28, (0.50 - face) * 1.1);

  const mids = backlit ? +Math.min(0.22, (0.56 - face) * 0.65).toFixed(2) : (face != null && face < 0.54 && hi > 0.92 ? +Math.min(0.14, (0.56 - face) * 0.5).toFixed(2) : 0);
  const whites = !lowKey && !backlit && p95 * gain < 0.84 ? +Math.min(0.16, (0.86 - p95 * gain) * 0.7).toFixed(2) : 0;
  const blacks = !lowKey && p02 * gain > 0.065 ? -Math.min(0.16, (p02 * gain - 0.05) * 1.4) : 0;

  const set = {
    exposure: +ev.toFixed(2),
    highlights: +hl.toFixed(2),
    shadows: +sh.toFixed(2),
    whites: +whites.toFixed(2),
    blacks: +blacks.toFixed(2),
    mids,
    contrast: spread < 0.56 ? +Math.min(0.20, (0.66 - spread) * 0.55).toFixed(2) : spread > 0.88 ? -0.05 : 0.05,
    vib: 0.10,
    _backlit: backlit,
    _faceLum: face,
  };

  if (nn > W * H * 0.03) {
    const r = nr / nn, g = ng / nn, b = nb / nn;
    set.temp = +Math.max(-0.14, Math.min(0.14, ((b - r) / Math.max(g, 0.05)) * 0.55)).toFixed(2);
    set.tint = +Math.max(-0.12, Math.min(0.12, ((g - (r + b) / 2) / Math.max(g, 0.05)) * 0.95)).toFixed(2);
  }

  // Cân bằng trắng theo DA (làm lại 5.12 — bản cũ coi nền be/nâu và cả làn da là "điểm xám" nên kéo da về xám tím):
  // da đã nằm trong vùng màu da tự nhiên thì KHÔNG đổi; chỉ tin điểm xám thật (rất ít màu, nằm ngoài khuôn mặt) để bù ám màu đèn.
  if (fl.length) {
    const sk = skinProbe(d, W, H, fl, V);
    if (sk) {
      const skLab0 = labBradford(sk.lin, 0, 0);
      set._skLab = skLab0;
      const ne = trueNeutral(d, W, H, fl, V);
      let best = null;
      const tc = ne ? 0.2 : 0.08, gc = ne ? 0.14 : 0.06; // không có điểm xám thật: chỉ dựa vào da → chỉnh nhẹ tay (da ngăm, đèn ấm vẫn giữ chất)
      for (let t = -tc; t <= tc + 1e-4; t += 0.01) for (let g = -gc; g <= gc + 1e-4; g += 0.01) {
        const sl = labBradford(sk.lin, t, g);
        let cst = 2 * skinZone(sl) + 6 * (Math.abs(t) + Math.abs(g));
        if (ne) { const nl = labBradford(ne, t, g); cst += 0.35 * Math.hypot(nl[1], nl[2]); }
        if (!best || cst < best.c) best = { c: cst, t, g };
      }
      set.temp = +best.t.toFixed(2); set.tint = +best.g.toFixed(2);
      if (Math.abs(set.temp) < 0.02) set.temp = 0; if (Math.abs(set.tint) < 0.02) set.tint = 0;
      const afterLab = labBradford(sk.lin, set.temp, set.tint);
      set._skLabAfter = afterLab;
      const C = Math.hypot(afterLab[1], afterLab[2]);
      set.sat = C < 14 ? +Math.min(0.2, (14 / Math.max(C, 6) - 1) * 0.5).toFixed(2) : C > 34 ? +Math.max(-0.08, 33 / C - 1).toFixed(2) : 0;
    }
  }
  return set;
}
// ---- phụ trợ cân màu Bradford LMS khớp 100% với shader photoeditor.js ----
// bề ngang khuôn mặt tính theo phần của bề rộng ảnh đang hiện
const faceW = (V, f, W, H) => { const a = V.inv(f[234]), b = V.inv(f[454]); return Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) / W; };
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const LIN8 = Float64Array.from({ length: 256 }, (_, i) => toLin(i / 255));
function labLin([R, G, B]) {
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
function labBradford(lin, tVal, gVal) { // mô phỏng chính xác applyBradfordWB của GPU shader rồi chuẩn hoá L≈62
  const l = 0.38971 * lin[0] + 0.68898 * lin[1] - 0.07868 * lin[2];
  const m = -0.22981 * lin[0] + 1.18340 * lin[1] + 0.04641 * lin[2];
  const s = lin[2];
  const wl = l * Math.exp(tVal * 0.15 + gVal * 0.09);
  const wm = m * Math.exp(-tVal * 0.02 - gVal * 0.12);
  const ws = s * Math.exp(-tVal * 0.34 + gVal * 0.08);
  const oR = Math.max(0, 1.91020 * wl - 1.11212 * wm + 0.20191 * ws);
  const oG = Math.max(0, 0.37095 * wl + 0.62905 * wm - 0.00001 * ws);
  const oB = Math.max(0, ws);
  const y1 = 0.2126 * oR + 0.7152 * oG + 0.0722 * oB, k = 0.3 / Math.max(y1, 1e-6);
  return labLin([oR * k, oG * k, oB * k]);
}
// khoảng cách tới vùng màu da tự nhiên (Lab, đã chuẩn hoá sáng): góc màu 48°–66°, độ đậm 13–34, a* ≥ 8 → 0 là đã đẹp
function skinZone(lab) {
  const a = lab[1], b = lab[2], h = (Math.atan2(b, a) * 180) / Math.PI, C = Math.hypot(a, b);
  return 0.9 * Math.max(0, 48 - h, h - 66) + 0.6 * Math.max(0, 13 - C, C - 34) + 0.8 * Math.max(0, 8 - a);
}
// điểm xám THẬT: rất ít màu (C < 7), không quá tối/sáng, nằm ngoài khung mặt (nới 35%); cần ≥ 2% ảnh mới tin
function trueNeutral(d, W, H, fl, V) {
  const boxes = fl.map((f) => { const P = [f[234], f[454], f[10], f[152]].map((q) => V.inv(q)), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mx = (x1 - x0) * 0.35, my = (y1 - y0) * 0.35; return [(x0 - mx) * W, (y0 - my) * H, (x1 + mx) * W, (y1 + my * 2) * H]; });
  const R = [], G = [], B = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (boxes.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) continue;
    const k = (y * W + x) * 4, r = LIN8[d[k]], g = LIN8[d[k + 1]], b = LIN8[d[k + 2]], yy = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (yy < 0.12 || yy > 0.88) continue; const lab = labLin([r, g, b]); if (Math.hypot(lab[1], lab[2]) < 7) { R.push(r); G.push(g); B.push(b); }
  }
  if (R.length < W * H * 0.02) return null; const md = (a) => Float64Array.from(a).sort()[a.length >> 1];
  return [md(R), md(G), md(B)];
}
function skinProbe(d, W, H, fl, V) {
  const R = [], G = [], B = []; let tot = 0;
  for (const f of fl) {
    const fw = faceW(V, f, W, H), rr = Math.max(2, Math.round(fw * W * 0.03));
    for (const ci of [151, 117, 346, 205, 425, 50, 280, 4]) {
      const q = V.inv(f[ci]), px = Math.round(q[0] * W), py = Math.round(q[1] * H);
      for (let y = py - rr; y <= py + rr; y++) for (let x = px - rr; x <= px + rr; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue; tot++; const k = (y * W + x) * 4, r = toLin(d[k] / 255), g = toLin(d[k + 1] / 255), b = toLin(d[k + 2] / 255), yy = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (yy < 0.035 || yy > 0.88 || d[k] > 246 || d[k + 1] > 246 || d[k + 2] > 246) continue; const lab = labLin([r, g, b]); if (lab[1] > 32 || lab[1] < -3) continue;
        R.push(r); G.push(g); B.push(b);
      }
    }
  }
  if (R.length < 24 || R.length < tot * 0.45) return null;
  const md = (a) => Float64Array.from(a).sort()[a.length >> 1];
  return { lin: [md(R), md(G), md(B)] };
}
$('.ce-auto:not(.ce-auto--sc)').addEventListener('click', () => {
  const set = autoLight();
  for (const k of ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'mids', 'temp', 'tint', 'sat', 'vib']) {
    if (k === 'sat' && set.sat == null) continue;
    const s = $('#ce-' + k); if (!s) continue;
    s.value = set[k] ?? 0; showVal(s);
  }
  noteManualOverride(['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'mids', 'temp', 'tint', 'sat', 'vib']); applyAll(); Hist.commit();
  say(`Đã tự chỉnh sáng${set._backlit ? ' (phát hiện ngược sáng — đã cứu trời & mở sáng mặt)' : ` (độ sáng ${set.exposure > 0 ? '+' : ''}${set.exposure.toFixed(2)})`}. Không ưng thì bấm Hoàn tác.`);
});

// ---------- Làm đẹp Miracle: một chạm sửa tất cả + hiệu ứng "bùng nổ tinh thể" ----------
const MagicFx = createMagic({
  parent: $('.ce-ed'),
  ready: () => ed.loaded,
  canPrime: () => ed.loaded && imgOn,
  stamp: () => loadId,
  snapshot: () => { // chụp đúng thứ đang thấy (bản co mịn .ce-disp nếu có) để không bị mờ
    const src = Disp.on ? $('.ce-disp') : canvas, g = document.createElement('canvas');
    g.width = src.width; g.height = src.height; g.getContext('2d').drawImage(src, 0, 0);
    g.className = 'ce-disp ce-ghost'; g.setAttribute('aria-hidden', 'true'); $('.ce-disp').after(g);
    return g;
  },
  follow: (ghost) => { for (const k of ['width', 'height', 'transform', 'clipPath']) if (ghost.style[k] !== canvas.style[k]) ghost.style[k] = canvas.style[k]; },
  casting: (on) => app.classList.toggle('is-casting', on),
  render: () => ed.renderNow(),
  area: () => {
    const vr = view.getBoundingClientRect(), x = Math.max(vr.left, vr.left + Z.x), y = Math.max(vr.top, vr.top + Z.y);
    return { x, y, w: Math.min(vr.right, vr.left + Z.x + Z.dw * Z.z) - x, h: Math.min(vr.bottom, vr.top + Z.y + Z.dh * Z.z) - y };
  },
  button: () => $('.ce-mbtn'),
  magic: (on) => view.classList.toggle('is-magic', on),
});
// Phân tích ảnh như thợ chỉnh (trên ảnh thu nhỏ 384px): nhiễu (độ lệch Laplace ở vùng phẳng), độ nét, độ bão hoà, sương mờ (kênh tối),
// tương phản cục bộ, làn da từng mặt (độ sần, độ đỏ so với màu da mẫu, cỡ mặt) → ra bộ thông số riêng cho ảnh này.
const STUDIO_WHITE = 0.3; // từ mức này coi là ảnh studio phông trắng
function analyze() {
  const src = ed.source, V = ed.view, W = 384, H = Math.max(8, Math.round(384 * V.H / V.W));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); V.draw(x, src, W, H);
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
    const fw = faceW(V, f, W, H); big = Math.max(big, fw);
    for (const ci of [205, 425, 50, 280]) { // 4 vùng má: độ sần (độ lệch sáng tối) + độ đỏ
      const q = V.inv(f[ci]), px = Math.round(q[0] * W), py = Math.round(q[1] * H), rr = Math.max(2, Math.round(fw * W * 0.04));
      let s1 = 0, s2 = 0, cr2 = 0, m = 0;
      for (let yy = py - rr; yy <= py + rr; yy++) for (let xx = px - rr; xx <= px + rr; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const i = yy * W + xx, k = i * 4; s1 += Y[i]; s2 += Y[i] * Y[i]; cr2 += (0.5 * d[k] - 0.419 * d[k + 1] - 0.081 * d[k + 2]) / 255 + 0.5; m++;
      }
      if (m > 4) { tex += Math.sqrt(Math.max(0, s2 / m - (s1 / m) ** 2)); red += cr2 / m; fc++; }
    }
  }
  if (fc) { tex /= fc; red /= fc; }
  // độ "có khối" của mặt: lưới 8×8 trong vùng má–trán–cằm (bỏ tóc), độ lệch chuẩn của độ sáng từng ô / độ sáng trung bình. Mặt phẳng (ánh sáng dẹt) → thấp; mặt đã có sáng tối rõ → cao.
  let vol = null; { let vs = 0, vn = 0; for (const f of fl) { const P = [f[234], f[454], f[10], f[152]].map((q) => V.inv(q)), xs = P.map((q) => q[0] * W), ys = P.map((q) => q[1] * H), fx0 = Math.min(...xs), fx1 = Math.max(...xs), fy0 = Math.min(...ys), fy1 = Math.max(...ys); const ax = fx0 + (fx1 - fx0) * 0.2, bx = fx1 - (fx1 - fx0) * 0.2, ay = fy0 + (fy1 - fy0) * 0.25, by = fy1 - (fy1 - fy0) * 0.2; const N = 8, cells = []; for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) { let sum = 0, m = 0; const xa = Math.round(ax + (bx - ax) * gx / N), xb = Math.round(ax + (bx - ax) * (gx + 1) / N), ya = Math.round(ay + (by - ay) * gy / N), yb = Math.round(ay + (by - ay) * (gy + 1) / N); for (let yy = Math.max(0, ya); yy < Math.min(H, yb); yy++) for (let xx = Math.max(0, xa); xx < Math.min(W, xb); xx++) { sum += Y[yy * W + xx]; m++; } if (m) cells.push(sum / m); } if (cells.length > 20) { const mu = cells.reduce((p, q) => p + q, 0) / cells.length; vs += Math.sqrt(cells.reduce((p, q) => p + (q - mu) ** 2, 0) / cells.length) / Math.max(mu, 0.05); vn++; } } if (vn) vol = vs / vn; }
  let wn = 0; for (let i = 0, k = 0; i < n; i++, k += 4) if (Y[i] > 0.62 && Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2]) < 28) wn++; // phần ảnh là trắng/xám sáng (phông studio)
  return { white: wn / n, noise, sharpQ, haze, sat, spread, faces: fl.length, big, tex, red, vol, skinCr: sk ? sk[1] : null };
}
const mBtn = $('.ce-mbtn'), mDid = $('.ce-mdid');
fillStones(matchMedia('(prefers-reduced-motion: reduce)').matches);
railGems(rails, panel, matchMedia('(prefers-reduced-motion: reduce)').matches); // cột tab: đá màu cho tab đang mở và tab đã chỉnh
const railGem = $('.ce-rb .ce-gemico'); if (railGem) crystalGem(railGem, matchMedia('(prefers-reduced-motion: reduce)').matches);
if (mBtn) crystalGem(mBtn, matchMedia('(prefers-reduced-motion: reduce)').matches); // nút Miracle: khối tinh thể có 5 tia bay quanh
// Đo sẵn lúc rảnh (sau khi mở ảnh / nhận diện mặt xong): bấm Miracle khỏi khựng ~60 ms vì phân tích ảnh. Khoá = ảnh + khung cắt + danh sách mặt; lệch khoá (đổi ảnh, cắt lại) thì đo lại lúc bấm như cũ.
let miPre = null, miTimer = 0;
const miKey = () => ({ id: loadId, src: ed.source, cr: ed.view.key, faces: items[cur]?.faces || null });
const miSame = (a, b) => a && b && a.id === b.id && a.src === b.src && a.cr === b.cr && a.faces === b.faces;
function warmMiracle(delay = 400) {
  clearTimeout(miTimer); miPre = null;
  if (!imgOn) return;
  const key = miKey();
  miTimer = setTimeout(() => { if (!imgOn || !miSame(key, miKey())) return; MagicFx.prime(); try { miPre = { key, L: autoLight(), A: analyze() }; } catch { miPre = null; } }, delay);
}
let miBusy = false;
mBtn?.addEventListener('click', async () => {
  if (!imgOn || miBusy) return;
  clearTimeout(miTimer);
  // bước 1 (5.12): xoá mụn, thâm, khuyết điểm bằng lõi xoá khuyết điểm (giữ vân da) — có bảng chờ riêng, rồi mới tới phép thuật
  const blemDid = hasFaces && !ed.autoKey;
  // 6.12: che ảnh gốc lại trước khi xoá mụn → mụn chỉ biến mất khi đường sáng quét qua (không lộ trước khi tia bay)
  if (blemDid) { MagicFx.hold(); const k0 = loadId; miBusy = true; try { await Blem.turnOn(); } catch { MagicFx.release(); } finally { miBusy = false; } if (!imgOn || k0 !== loadId) { MagicFx.release(); return; } }
  const hit = miPre && miSame(miPre.key, miKey()), L = hit ? { ...miPre.L } : autoLight(), A = hit ? miPre.A : analyze(), did = []; miPre = null;
  const v = {
    exposure: L.exposure || 0, contrast: L.contrast || 0, highlights: L.highlights || 0, shadows: L.shadows || 0,
    whites: L.whites || 0, blacks: L.blacks || 0, mids: L.mids || 0, temp: L.temp || 0, tint: L.tint || 0,
  };
  if (L._backlit) did.push('Cân ảnh ngược sáng (cứu trời & mở sáng mặt)');
  else if (Math.abs(v.exposure) > 0.05) did.push(`Cân sáng ${v.exposure > 0 ? '+' : ''}${v.exposure.toFixed(1)}`);
  else did.push('Giữ độ sáng cân đối');
  if (!L._backlit && (v.highlights < -0.08 || v.shadows > 0.08)) did.push('Cứu vùng sáng, mở bóng tối');
  if (Math.abs(v.temp) > 0.03 || Math.abs(v.tint) > 0.03) did.push('Cân bằng trắng chuẩn da');
  if (ed.autoKey) did.push('Xoá mụn, thâm & khuyết điểm');

  // Màu sắc trong trẻo: dùng OKLab Vibrance bảo vệ da + tránh đẩy bão hoà quá tay
  v.vib = +(A.sat < 0.20 ? 0.19 : A.sat < 0.34 ? 0.12 : A.sat > 0.52 ? 0.02 : 0.07).toFixed(2);
  if (L.sat != null) v.sat = L.sat;
  else if (A.sat > 0.54) v.sat = -0.05;
  did.push(A.sat < 0.34 ? 'Màu sắc tươi trong' : 'Giữ màu chuẩn tự nhiên');

  // Độ trong trẻo (Local Dark-Channel Dehaze) & Khử nhiễu YCbCr
  if (A.haze > 0.075 || (A.spread < 0.54 && !L._backlit)) {
    const hz = Math.max(0, (A.haze - 0.065) * 1.9);
    const flt = Math.max(0, (0.56 - A.spread) * 0.45);
    v.dehaze = +Math.min(0.26, Math.max(hz, flt)).toFixed(2);
    if (v.dehaze > 0.05) did.push('Khử mù, tăng độ trong trẻo');
  }
  v.denoise = A.noise > 0.013 ? +Math.min(0.20, (A.noise - 0.013) * 13).toFixed(2) : 0;
  if (v.denoise > 0.06) did.push('Khử nhiễu màu ISO cao');

  // Độ nét & Clarity triệt halo
  v.sharp = A.sharpQ < 0.08 ? 0.28 : A.sharpQ < 0.14 ? 0.19 : 0.12;
  v.clarity = A.faces ? (A.spread < 0.58 ? 0.11 : 0.07) : (A.spread < 0.58 ? 0.18 : 0.11);
  did.push('Tăng độ trong & nét khối');

  if (hasFaces) {
    const rough = Math.min(1, Math.max(0, (A.tex - 0.018) / 0.05));
    const close = A.big > 0.11;
    v.sharp = A.sharpQ < 0.08 ? 0.2 : 0.14; // giữ ảnh nét (mắt, tóc, môi) sau khi làm mịn da

    // Tinh chỉnh sắc da V11 nhẹ nhàng tinh tế: giữ màu tóc nâu ấm tự nhiên, tuyệt đối không làm bạc tóc hay trắng bệt
    const skL = L._skLabAfter ? L._skLabAfter[0] : (L._faceLum != null ? L._faceLum * 100 : 68);
    const skB = L._skLabAfter ? L._skLabAfter[2] : 18;
    const autoBright = L._faceLum != null && L._faceLum < 0.60 ? Math.min(4, Math.round((0.64 - L._faceLum) * 22)) : 1;
    const autoWhite = skB > 24 ? Math.min(4, Math.round((skB - 22) * 1.2)) : (skL < 58 ? 3 : 1);
    const autoSoft = rough > 0.35 ? 3 : 2;

    Object.assign(v, {
      ...SKIN_V11_SWEET_SPOT,
      skSmooth: Math.round(86 + rough * 14),
      skOpac: Math.round((ed.autoKey ? 38 : 50) + rough * 8),
      skBright: autoBright,
      skWhite: autoWhite,
      skSoft: autoSoft,
    });
    did.push(rough > 0.45 ? 'Mịn da Xuân Hào chuyên sâu' : 'Mịn da Xuân Hào căng trong');

    if (close) {
      const scAmt = +(0.36 * (A.vol ? Math.max(0.75, Math.min(1.28, 0.23 / A.vol)) : 1)).toFixed(2);
      const noseAmt = A.vol && A.vol < 0.19 ? 0.24 : 0.14;
      Object.assign(v, {
        eyes: 0.22, teeth: 0.20, teethB: 0.08,
        sculpt: scAmt, sculptSoft: 0.35, sculptLi: 0.56, sculptDa: 0.58, sculptNose: noseAmt,
      });
      did.push('Sáng mắt, răng & nổi khối 3D');
    }
    // Nắn viền mặt cực nhẹ & tự nhiên (chỉ tinh chỉnh khẽ để giữ trọn đường nét gốc của mẫu)
    if (close && A.faces <= 3) {
      Object.assign(v, { smoothFace: 6, slimFace: 4, eyeSize: 2 });
      did.push('Hoàn thiện viền mặt nhẹ');
    }
  }
  // Gu anh Hào (4.12): luôn sống động bằng "độ sống động" chứ không đẩy bão hoà, trong và nét, không mờ đục xám, mặt không bị tối vì tạo khối.
  v.sat = Math.min(v.sat || 0, 0); // không tăng bão hoà; muốn tươi thì tăng Sống động
  v.dehaze = Math.max(v.dehaze || 0, 0.05);
  if (!L._backlit) v.contrast = Math.max(v.contrast, 0.1);
  v.clarity = Math.max(v.clarity || 0, 0.08);
  // 6.12 (anh dặn): đã mở Vùng tối / kéo Vùng sáng lên thì ảnh dễ đục, mờ → hạ Màu đen tương ứng để giữ điểm đen sâu, ảnh trong
  const lift = Math.max(0, v.shadows || 0) + 0.5 * Math.max(0, v.highlights || 0);
  if (lift > 0.03 && !L._backlit) { v.blacks = Math.min(v.blacks || 0, -+Math.min(0.36, 0.06 + lift * 0.85).toFixed(2)); did.push('Hạ màu đen giữ ảnh trong, không đục'); }
  if (v.sculpt) Object.assign(v, { sculpt: +(v.sculpt * 0.55).toFixed(2), sculptDa: 0.36 });
  // Studio phông trắng sáng: theo 9 cặp ảnh mẫu anh tự chỉnh (nền sáng bật, đỏ rực, tương phản, da mịn trong) — số dò bằng cách so ảnh.
  if (A.faces && A.white > STUDIO_WHITE && !L._backlit) {
    Object.assign(v, { exposure: +(v.exposure + 0.08).toFixed(2), contrast: 0.15, highlights: 0.18, whites: 0, blacks: 0.06, shadows: 0, mids: 0, temp: 0, tint: 0, vib: 0.26, sat: 0, dehaze: 0.18, clarity: -0.12, sculpt: v.sculpt ? 0.1 : 0 });
    did.push('Phong cách studio sáng trong Xuân Hào');
  }
  if (import.meta.env.DEV) window.__miracle = { A, L, v, faces: items[cur]?.faces };
  const key = miKey();
  MagicFx.play(() => {
    if (!imgOn || !miSame(key, miKey())) return; // đã đổi ảnh / cắt lại trong lúc tia đang bay: bỏ
    ed.setSkinMaskCfg({ ...DEFAULT_MASK_CFG });
    Curve.set(null); Blend.set(null);
    preset = { name: 'miracle', int: 1, vals: v, did: did.slice(), manual: [] };
    lastDidSig = '';
    showPreset(); applyPreset('miracle', 1, true);
    Hist.commit();
  }, () => say('Xong phép thuật Miracle Pro. Kéo "Mức phép thuật" để gia giảm, hoặc sang tab khác tinh chỉnh thêm (thông tin Miracle vẫn được giữ).'));
});



// ---------- Cắt ảnh: khung kéo trên ảnh theo tỉ lệ phổ biến. Đang mở nhóm Cắt ảnh = hiện cả ảnh + khung; rời nhóm = cắt thật ----------
const Crop = (() => {
  const box = $('.ce-crop'), rbtns = [...panel.querySelectorAll('.ce-ratio')];
  let geo = { ...GEO_ID }, rect = null, edit = null, rn = 0, rid = 'free', drag = null; // rect = vùng đã cắt · edit = khung đang sửa · rn = tỉ lệ rộng/cao theo 0..1 của ảnh (0 = tự do)
  const AR = () => { const [w, h] = ed.loadedSize; return geo.r % 180 ? h / w : w / h; };
  const layout = () => {
    if (!edit) { box.hidden = true; return; }
    const W = Z.dw * Z.z, H = Z.dh * Z.z; box.hidden = false;
    box.style.cssText = `left:${Z.x + edit[0] * W}px;top:${Z.y + edit[1] * H}px;width:${edit[2] * W}px;height:${edit[3] * H}px`;
  };
  Z.hook(layout);
  const commitView = (live = false) => { ed.setCrop(edit ? null : rect, geo); Z.fit(); if (!live) { Cmp.load(ed.originalSource, ed.view); Blend.invalidate(); } showAngle(); };
  const ang = $('#ce-angle'), angOut = ang.parentElement.querySelector('output'), flipB = panel.querySelector('[data-crop="mirror"]');
  function showAngle() {
    ang.value = geo.a; angOut.textContent = (geo.a > 0 ? '+' : '') + geo.a.toFixed(1) + '°'; paint(ang);
    ang.closest('.ce-row').classList.toggle('is-lit', geo.a !== 0); flipB.setAttribute('aria-pressed', String(geo.fh));
  }
  const turn = (fn) => { if (!edit) api.enter(); if (!edit) return; edit = fn(edit); if (rect) rect = fn(rect); }; // khung cắt đi theo ảnh khi xoay / lật
  panel.querySelector('[data-crop="rot"]').addEventListener('click', () => {
    turn(([x, y, w, h]) => [1 - y - h, x, h, w]); if (!edit) return;
    geo.r = (geo.r + (geo.fh ? 270 : 90)) % 360; rn = rn ? 1 / rn : 0; commitView(); layout(); Hist.commit(); thumbSoon();
  });
  flipB.addEventListener('click', () => {
    turn(([x, y, w, h]) => [1 - x - w, y, w, h]); if (!edit) return;
    geo.fh = !geo.fh; geo.a = -geo.a || 0; commitView(); layout(); Hist.commit(); thumbSoon();
  });
  const angSet = (v, live) => { if (!imgOn) return; if (!edit) api.enter(); geo.a = Math.round(v * 10) / 10 || 0; commitView(live); layout(); };
  ang.addEventListener('input', () => { box.classList.add('is-rot'); angSet(+ang.value, true); });
  const angDone = () => { box.classList.remove('is-rot'); angSet(+ang.value, false); Hist.commit(); thumbSoon(); };
  ang.addEventListener('change', angDone);
  ang.addEventListener('dblclick', () => { ang.value = 0; angDone(); });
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
    get geo() { return geoIsId(geo) ? null : { ...geo }; },
    get editing() { return !!edit; },
    enter() { if (edit || !imgOn) return; edit = (rect || [0, 0, 1, 1]).slice(); Cmp.crop(); commitView(); layout(); },
    exit() {
      if (!edit) return;
      const r = edit; edit = null; box.hidden = true;
      const nr = r[2] > 0.999 && r[3] > 0.999 ? null : r.map((v) => +v.toFixed(5)), changed = JSON.stringify(nr) !== JSON.stringify(rect);
      rect = nr; commitView(); if (changed) { Hist.commit(); thumbSoon(); }
    },
    set(r, g) {
      const nr = r ? r.slice() : null, ng = { ...GEO_ID, ...(g || {}) }, same = JSON.stringify([nr, ng]) === JSON.stringify([rect, geo]); rect = nr; geo = ng;
      if (!ed.source) { showAngle(); return; }
      if (edit) { edit = (rect || [0, 0, 1, 1]).slice(); if (!same) commitView(); layout(); } else if (!(nav.hist && same)) commitView(); // Ctrl+Z không đổi khung cắt thì KHÔNG đặt lại zoom/vị trí ảnh
    },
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
// 4 thanh vùng giống Lightroom (Vùng sáng · Trung sáng · Trung tối · Vùng tối) + 3 mốc chia dải. Mỗi vùng là một "quả đồi" mềm, hai đầu đen/trắng giữ nguyên.
const REG_KEYS = ['hi', 'li', 'da', 'sh'];
const REG_ID = () => ({ v: { hi: 0, li: 0, da: 0, sh: 0 }, s: [0.25, 0.5, 0.75] });
const regIsId = (r) => !r || REG_KEYS.every((k) => !r.v[k]);
function regBump(key, s) { // [chân trái, đỉnh, chân phải] của vùng
  const [a, b, c] = s;
  return key === 'sh' ? [0, a * 0.7, b] : key === 'da' ? [0, (a + b) / 2, c] : key === 'li' ? [a, (b + c) / 2, 1] : [b, 1 - (1 - c) * 0.7, 1];
}
function regAt(key, s, x) { // độ đẩy tối đa của vùng tại mức sáng x
  const [l, m, r] = regBump(key, s);
  if (x <= l || x >= r) return 0;
  const u = x < m ? (x - l) / (m - l) : (r - x) / (r - m);
  return Math.min(0.2, 0.6 * Math.min(m - l, r - m)) * (0.5 - 0.5 * Math.cos(Math.PI * u));
}
function regCurve(reg) { // hàm x → y, luôn tăng dần (không đảo sắc)
  if (regIsId(reg)) return (x) => x;
  const N = 256, y = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { const x = i / N; let v = x; for (const k of REG_KEYS) v += (reg.v[k] / 100) * regAt(k, reg.s, x); y[i] = Math.max(i ? y[i - 1] : 0, Math.min(1, v)); }
  return (x) => { const p = Math.min(1, Math.max(0, x)) * N, i = Math.min(N - 1, Math.floor(p)); return y[i] + (y[i + 1] - y[i]) * (p - i); };
}
// Đổi hình một đường cong có sẵn thành 4 số của thanh vùng (khớp bình phương nhỏ nhất); y0/y1 = điểm đen / trắng giữ ở đường điểm.
function regFit(points) {
  const f = monoCurve(points), y0 = points[0][1], y1 = points[points.length - 1][1], r = REG_ID(), n = REG_KEYS.length;
  const A = REG_KEYS.map(() => new Array(n + 1).fill(0));
  for (let i = 0; i <= 100; i++) {
    const x = i / 100, b = REG_KEYS.map((k) => regAt(k, r.s, x)), d = (f(x) - y0) / (y1 - y0) - x;
    b.forEach((bi, a) => { b.forEach((bj, c) => { A[a][c] += bi * bj; }); A[a][n] += bi * d; });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i) { const k = A[j][i] / A[i][i]; for (let c = i; c <= n; c++) A[j][c] -= k * A[i][c]; }
  REG_KEYS.forEach((k, i) => { r.v[k] = Math.max(-100, Math.min(100, Math.round((A[i][n] / A[i][i]) * 100))); });
  return { reg: r, m: [[0, y0], [1, y1]] };
}
function curveLut(pts, lumaMode = false) { // 1024 mức float (hết vỡ dải màu banding): lumaMode lưu Master ở kênh A và R/G/B riêng biệt
  const f = Object.fromEntries(['m', 'r', 'g', 'b'].map((k) => [k, monoCurve(pts[k] || CV_ID())]));
  const N = 1024, a = new Float32Array(N * 4), cl = (v) => Math.min(1, Math.max(0, v)), rg = regCurve(pts.reg);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const m = cl(f.m(rg(t)));
    if (lumaMode) {
      a[i * 4] = cl(f.r(t));
      a[i * 4 + 1] = cl(f.g(t));
      a[i * 4 + 2] = cl(f.b(t));
      a[i * 4 + 3] = m;
    } else {
      a[i * 4] = cl(f.r(m));
      a[i * 4 + 1] = cl(f.g(m));
      a[i * 4 + 2] = cl(f.b(m));
      a[i * 4 + 3] = m;
    }
  }
  return a;
}
const Curve = (() => {
  const cv = $('.ce-curve__cv'), x = cv.getContext('2d'), chB = [...panel.querySelectorAll('.ce-cvch__b')];
  const infoEl = $('.ce-curve__info');
  const DEFAULT_INFO = 'Bấm để thêm điểm · kéo điểm ra ngoài để xoá';
  const COL = { m: '#f1ecff', r: '#ff5d5d', g: '#5fd47a', b: '#5d8dff' };
  let pts = { m: CV_ID(), r: CV_ID(), g: CV_ID(), b: CV_ID() }, ch = 'm', lumaMode = false, drag = -1, gone = null, histo = null;
  const S = cv.width, PAD = 12, I = S - PAD * 2;
  const toC = (q) => [PAD + q[0] * I, PAD + (1 - q[1]) * I];
  let hot = null; // thanh vùng đang kéo → tô dải ảnh hưởng trên biểu đồ
  pts.reg = REG_ID();
  const ident = () => ['m', 'r', 'g', 'b'].every((k) => cvIsId(pts[k])) && regIsId(pts.reg);
  const fillHist = (arr, color) => {
    x.fillStyle = color; x.beginPath(); x.moveTo(PAD, PAD + I);
    arr.forEach((v, i) => x.lineTo(PAD + (i / 63) * I, PAD + I - v * I * 0.9));
    x.lineTo(PAD + I, PAD + I); x.fill();
  };
  const draw = () => {
    x.clearRect(0, 0, S, S);
    x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(PAD, PAD, I, I);
    if (histo) { // biểu đồ RGB 3 kênh + độ sáng giống Lightroom / Capture One
      x.save();
      x.globalCompositeOperation = 'screen';
      if (ch === 'm') {
        fillHist(histo.r, 'rgba(255, 86, 86, .17)');
        fillHist(histo.g, 'rgba(84, 214, 122, .16)');
        fillHist(histo.b, 'rgba(86, 146, 255, .19)');
        fillHist(histo.m, 'rgba(232, 226, 255, .09)');
      } else {
        fillHist(histo.m, 'rgba(232, 226, 255, .06)');
        const hc = { r: 'rgba(255, 93, 93, .28)', g: 'rgba(95, 212, 122, .26)', b: 'rgba(93, 141, 255, .28)' }[ch];
        fillHist(histo[ch], hc);
      }
      x.restore();
    }
    x.strokeStyle = 'rgba(232,226,255,.1)'; x.lineWidth = 2;
    for (let k = 1; k < 4; k++) { const v = PAD + (k / 4) * I; x.beginPath(); x.moveTo(v, PAD); x.lineTo(v, PAD + I); x.moveTo(PAD, v); x.lineTo(PAD + I, v); x.stroke(); }
    x.setLineDash([6, 8]); x.beginPath(); x.moveTo(PAD, PAD + I); x.lineTo(PAD + I, PAD); x.stroke(); x.setLineDash([]);
    if (hot) { // dải đường cong có thể đi tới khi kéo thanh vùng này (như Lightroom)
      x.beginPath();
      for (let i = 0; i <= 120; i++) { const u = i / 120, [cx, cy] = toC([u, Math.min(1, u + regAt(hot, pts.reg.s, u))]); i ? x.lineTo(cx, cy) : x.moveTo(cx, cy); }
      for (let i = 120; i >= 0; i--) { const u = i / 120, [cx, cy] = toC([u, Math.max(0, u - regAt(hot, pts.reg.s, u))]); x.lineTo(cx, cy); }
      x.fillStyle = 'rgba(90,226,250,.2)'; x.fill();
    }
    for (const k of ['m', 'r', 'g', 'b']) {
      const regOn = k === 'm' && !regIsId(pts.reg);
      if (k !== ch && cvIsId(pts[k]) && !regOn) continue;
      const pf = monoCurve(pts[k]), rg = regOn ? regCurve(pts.reg) : null, f = rg ? (v) => pf(rg(v)) : pf;
      if (rg && k === ch) { x.strokeStyle = 'rgba(241,236,255,.28)'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 120; i++) { const [cx, cy] = toC([i / 120, Math.min(1, Math.max(0, pf(i / 120)))]); i ? x.lineTo(cx, cy) : x.moveTo(cx, cy); } x.stroke(); } // đường điểm gốc (mờ)
      x.strokeStyle = k === ch ? COL[k] : COL[k] + '55'; x.lineWidth = k === ch ? 4 : 2.5;
      x.beginPath(); for (let i = 0; i <= 120; i++) { const [cx, cy] = toC([i / 120, Math.min(1, Math.max(0, f(i / 120)))]); i ? x.lineTo(cx, cy) : x.moveTo(cx, cy); } x.stroke();
    }
    pts[ch].forEach((q, i) => { const [cx, cy] = toC(q); x.beginPath(); x.arc(cx, cy, i === drag ? 13 : 10, 0, 7); x.fillStyle = i === drag ? COL[ch] : '#1a1420'; x.fill(); x.lineWidth = 4; x.strokeStyle = COL[ch]; x.stroke(); });
  };
  const setReadout = (q) => {
    if (!infoEl) return;
    infoEl.textContent = q ? `Vào ${Math.round(q[0] * 255)} → Ra ${Math.round(q[1] * 255)}` : DEFAULT_INFO;
  };
  let activePre = '';
  const cvCards = [...panel.querySelectorAll('[data-cv]')];
  const markPre = (id = '') => { activePre = id; cvCards.forEach((b) => b.classList.toggle('is-on', b.dataset.cv === activePre)); };
  const push = () => { ed.setCurve(ident() ? null : curveLut(pts, lumaMode), lumaMode); draw(); };
  const at = (e) => { const r = cv.getBoundingClientRect(), k = S / r.width; return [((e.clientX - r.left) * k - PAD) / I, 1 - ((e.clientY - r.top) * k - PAD) / I]; };
  const near = (q) => { const r = cv.getBoundingClientRect(), k = r.width / S; let best = -1, bd = 1e9; pts[ch].forEach((p, i) => { const d = Math.hypot((p[0] - q[0]) * I * k, (p[1] - q[1]) * I * k); if (d < bd) { bd = d; best = i; } }); return bd < 16 ? best : -1; };
  cv.addEventListener('pointerdown', (e) => {
    if (!imgOn) return; e.preventDefault(); cv.setPointerCapture(e.pointerId);
    markPre('');
    const q = at(e); let i = near(q);
    if (i < 0) { const a = pts[ch]; i = a.findIndex((p) => p[0] > q[0]); if (i <= 0) return; a.splice(i, 0, [Math.min(.99, Math.max(.01, q[0])), Math.min(1, Math.max(0, q[1]))]); }
    drag = i; gone = null; setReadout(pts[ch][i]); push();
  });
  cv.addEventListener('pointermove', (e) => {
    if (drag < 0 && gone == null) return;
    const q = at(e), a = pts[ch];
    if (gone != null) {
      if (q[0] > -0.06 && q[0] < 1.06 && q[1] > -0.12 && q[1] < 1.12) { const i = a.findIndex((p) => p[0] > q[0]); if (i > 0) { a.splice(i, 0, [q[0], q[1]]); drag = i; gone = null; } } else return;
    }
    const i = drag, endPt = i === 0 || i === a.length - 1;
    if (!endPt && (q[1] < -0.12 || q[1] > 1.12 || q[0] < -0.06 || q[0] > 1.06)) { a.splice(i, 1); drag = -1; gone = true; setReadout(null); push(); return; }
    const lo = i === 0 ? 0 : a[i - 1][0] + 0.01, hi = i === a.length - 1 ? 1 : a[i + 1][0] - 0.01;
    a[i] = [Math.min(hi, Math.max(lo, q[0])), Math.min(1, Math.max(0, q[1]))]; setReadout(a[i]); push();
  });
  const end = () => { if (drag < 0 && gone == null) return; drag = -1; gone = null; setReadout(null); push(); Hist.commit(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', (e) => { const i = near(at(e)), a = pts[ch]; if (i > 0 && i < a.length - 1) { markPre(''); a.splice(i, 1); push(); Hist.commit(); } });
  chB.forEach((b) => b.addEventListener('click', () => { ch = b.dataset.ch; chB.forEach((o) => { const v = o === b; o.classList.toggle('is-on', v); o.setAttribute('aria-selected', String(v)); }); draw(); }));
  // 6 đường cong chuẩn Studio & Phim: tự nhiên, không ám cam da mặt, dùng đẹp ngay trên ảnh chân dung!
  const PRE = {
    studio: { luma: true, m: [[0, 0], [0.22, 0.21], [0.52, 0.555], [0.80, 0.84], [1, 1]] },
    softs:  { luma: true, m: [[0, 0], [0.16, 0.135], [0.34, 0.315], [0.70, 0.735], [0.88, 0.905], [1, 1]] },
    kodak:  { luma: false, m: [[0, 0.032], [0.20, 0.18], [0.50, 0.515], [0.82, 0.845], [1, 0.97]], r: [[0, 0], [0.25, 0.245], [0.75, 0.77], [1, 1]], b: [[0, 0.015], [0.25, 0.255], [0.75, 0.725], [1, 0.975]] },
    korea:  { luma: true, m: [[0, 0.02], [0.22, 0.265], [0.52, 0.575], [0.82, 0.855], [1, 0.985]] },
    warm:   { luma: false, m: [[0, 0.025], [0.25, 0.24], [0.65, 0.68], [1, 0.975]], r: [[0, 0], [0.55, 0.58], [1, 1]], g: [[0, 0], [0.50, 0.508], [1, 1]], b: [[0, 0.02], [0.55, 0.51], [1, 0.955]] },
    cinema: { luma: true, m: [[0, 0], [0.18, 0.13], [0.46, 0.435], [0.76, 0.79], [1, 0.975]] },
  };
  cvCards.forEach((b) => b.addEventListener('click', () => {
    const def = PRE[b.dataset.cv]; if (!def) return;
    const fit = regFit(def.m || CV_ID()); // thẻ có sẵn kéo luôn 4 thanh vùng để thấy và chỉnh tiếp
    pts = {
      m: fit.m,
      r: def.r ? def.r.map((q) => q.slice()) : CV_ID(),
      g: def.g ? def.g.map((q) => q.slice()) : CV_ID(),
      b: def.b ? def.b.map((q) => q.slice()) : CV_ID(),
      reg: fit.reg,
    };
    lumaMode = !!def.luma;
    markPre(b.dataset.cv);
    syncReg(); beams?.kick();
    if (ch !== 'm') chB[0].click();
    push(); Hist.commit();
  }));
  // 4 thanh vùng + 3 mốc chia dải
  const regIn = [...panel.querySelectorAll('input[data-cvr]')], splitB = [...panel.querySelectorAll('.ce-cvsplit button')];
  const syncReg = () => {
    regIn.forEach((s) => { s.value = pts.reg.v[s.dataset.cvr]; const o = s.closest('.ce-row').querySelector('output'); o.textContent = (+s.value > 0 ? '+' : '') + s.value; paint(s); s.closest('.ce-row').classList.toggle('is-lit', +s.value !== 0); });
    splitB.forEach((b, i) => { b.style.left = pts.reg.s[i] * 100 + '%'; });
  };
  const regSet = (s) => { markPre(''); pts.reg.v[s.dataset.cvr] = +s.value; syncReg(); push(); };
  regIn.forEach((s) => {
    const row = s.closest('.ce-row');
    s.addEventListener('input', () => { if (!imgOn) return; ed.setInteracting?.(true); hot = s.dataset.cvr; if (ch !== 'm') chB[0].click(); regSet(s); });
    s.addEventListener('change', () => { ed.setInteracting?.(false); Hist.commit(); });
    s.addEventListener('dblclick', () => { s.value = 0; regSet(s); Hist.commit(); });
    row.addEventListener('pointerenter', () => { hot = s.dataset.cvr; draw(); });
    row.addEventListener('pointerleave', () => { if (row.classList.contains('is-drag')) return; hot = null; draw(); });
    ['pointerup', 'pointercancel', 'blur'].forEach((ev) => s.addEventListener(ev, () => { if (ev !== 'blur' && matchMedia('(hover: hover)').matches) return; hot = null; draw(); }));
  });
  const moveSplit = (i, v) => {
    const s = pts.reg.s, lo = (i ? s[i - 1] : 0) + 0.1, hi = (i < 2 ? s[i + 1] : 1) - 0.1;
    s[i] = Math.min(hi, Math.max(lo, v)); syncReg(); push();
  };
  splitB.forEach((b, i) => {
    let on = false;
    b.addEventListener('pointerdown', (e) => { if (!imgOn) return; e.preventDefault(); on = true; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', (e) => { if (!on) return; const r = b.parentElement.getBoundingClientRect(); moveSplit(i, (e.clientX - r.left) / r.width); });
    const up = () => { if (!on) return; on = false; Hist.commit(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('dblclick', () => { moveSplit(i, REG_ID().s[i]); Hist.commit(); });
    b.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -0.01 : e.key === 'ArrowRight' ? 0.01 : 0; if (!d) return; e.preventDefault(); moveSplit(i, pts.reg.s[i] + d); Hist.commit(); });
  });
  syncReg();
  draw();
  return {
    get state() { return ident() && !lumaMode ? null : { ...JSON.parse(JSON.stringify(pts)), luma: lumaMode }; },
    set(st) {
      pts = st ? { m: st.m ? st.m.map((q) => q.slice()) : CV_ID(), r: st.r ? st.r.map((q) => q.slice()) : CV_ID(), g: st.g ? st.g.map((q) => q.slice()) : CV_ID(), b: st.b ? st.b.map((q) => q.slice()) : CV_ID() } : { m: CV_ID(), r: CV_ID(), g: CV_ID(), b: CV_ID() };
      pts.reg = st?.reg ? JSON.parse(JSON.stringify(st.reg)) : REG_ID();
      lumaMode = !!(st && st.luma);
      markPre('');
      syncReg();
      push();
    },
    setMaster(p, luma = false) { pts.m = p ? p.map((q) => q.slice()) : CV_ID(); pts.r = CV_ID(); pts.g = CV_ID(); pts.b = CV_ID(); lumaMode = !!luma; markPre(''); push(); },
    hist(src) { // biểu đồ RGB 3 kênh + độ sáng 64 cột
      const c = document.createElement('canvas'); c.width = 180; c.height = Math.max(1, Math.round(180 * src.height / src.width));
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(src, 0, 0, c.width, c.height);
      const d = cx.getImageData(0, 0, c.width, c.height).data;
      const hm = new Array(64).fill(0), hr = new Array(64).fill(0), hg = new Array(64).fill(0), hb = new Array(64).fill(0);
      for (let i = 0; i < d.length; i += 4) {
        hr[d[i] >> 2]++; hg[d[i + 1] >> 2]++; hb[d[i + 2] >> 2]++;
        hm[Math.min(63, Math.floor((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 4))]++;
      }
      const norm = (a) => { const mx = Math.max(1, ...a.map((v) => Math.sqrt(v))); return a.map((v) => Math.sqrt(v) / mx); };
      histo = { m: norm(hm), r: norm(hr), g: norm(hg), b: norm(hb) };
      draw();
    },
  };
})();

// ---------- Kiểu màu nhanh (Blend): 6 tab gập đồng nhất giao diện × 6 kiểu màu Pro = 36 phong cách, dựng ảnh xem trước trực tiếp từ ảnh đang mở ----------
const Blend = (() => {
  const grp = $('.ce-group[data-g="blend"]');
  const grids = [...grp.querySelectorAll('.ce-blends[data-cat]')];
  const intB = $('#ce-bint'), off = $('.ce-blend__off');
  let cur = null, thumbs = new Map(), tEd = null, tCv = null, ver = 0, busy = false, want = false;
  const find = (id) => Object.values(BLENDS).flat().find((b) => b.id === id);
  const catOf = (id) => Object.keys(BLENDS).find((c) => BLENDS[c].some((b) => b.id === id)) || '';
  const openCat = () => grp.querySelector('.ce-sec.is-open .ce-blends')?.dataset.cat || 'studio';
  const markBlendSecs = () => {
    const activeCat = cur ? catOf(cur.id) : '';
    grp.querySelectorAll('.ce-sec[data-sec]').forEach((sec) => {
      const c = sec.querySelector('.ce-blends')?.dataset.cat;
      sec.classList.toggle('is-edited', !!activeCat && c === activeCat);
    });
  };
  const render = () => {
    for (const wrap of grids) {
      const cat = wrap.dataset.cat, list = BLENDS[cat] || [];
      wrap.innerHTML = list.map((b) => `<button type="button" class="ce-blend${cur?.id === b.id ? ' is-on' : ''}" data-b="${b.id}" role="listitem"${imgOn ? '' : ' disabled'}><span class="ce-blend__img">${thumbs.get(b.id) ? `<img alt="" src="${thumbs.get(b.id)}">` : ''}</span><span class="ce-blend__n">${b.n}</span></button>`).join('');
    }
    markBlendSecs();
  };
  const showInt = () => { intB.value = cur ? cur.int : 1; intB.parentElement.querySelector('output').textContent = Math.round(+intB.value * 100); paint(intB); intB.closest('.ce-row').classList.toggle('is-lit', !!cur); off.hidden = !cur; markBlendSecs(); };
  const apply = (b, k) => {
    const vals = blendValues(b, k);
    sliders.forEach((s) => { const key = keyOf(s); if (key in vals) { s.value = Math.min(+s.max, Math.max(+s.min, vals[key])); showVal(s); } });
    Curve.setMaster(blendCurve(b, k), !!b?.luma);
    applyAll();
  };
  async function makeThumbs() { // dựng ảnh xem trước trực tiếp từ ảnh đang mở cho đúng tab đang mở (cực nhanh, không khựng!)
    if (busy) { want = true; return; }
    if (!imgOn || !ed.source) return;
    const cat = openCat();
    const list = BLENDS[cat] || [];
    if (list.every((b) => thumbs.has(b.id))) return;
    busy = true; const my = ver;
    try {
      if (!tEd) { tCv = document.createElement('canvas'); tEd = createEditor(tCv); if (!tEd) return; }
      if (tEd._ver !== my) {
        const src = ed.source, V = ed.view, cw = V.W, chh = V.H;
        const cell = grp.querySelector('.ce-sec.is-open .ce-blend__img')?.getBoundingClientRect().width || 120;
        const need = Math.min(540, Math.max(220, Math.ceil(cell * Math.min(2.5, devicePixelRatio || 1))));
        const k = Math.min(1, Math.max(need / Math.min(cw, chh * 4 / 3), 220 / Math.max(cw, chh)));
        const sc = document.createElement('canvas'); sc.width = Math.max(1, Math.round(cw * k)); sc.height = Math.max(1, Math.round(chh * k));
        const x2 = sc.getContext('2d'); x2.imageSmoothingQuality = 'high';
        V.draw(x2, src, sc.width, sc.height);
        const blob = await new Promise((r) => sc.toBlob(r, 'image/jpeg', 0.88)); await tEd.load(blob); tEd._ver = my;
      }
      for (const b of list) {
        if (my !== ver) break;
        if (thumbs.has(b.id)) continue;
        tEd.reset(); tEd.set(blendValues(b, 1)); const cvp = blendCurve(b, 1); tEd.setCurve(cvp ? curveLut({ m: cvp }, !!b.luma) : null, !!b.luma); tEd.renderNow();
        thumbs.set(b.id, tCv.toDataURL('image/jpeg', 0.86));
        const img = grp.querySelector(`[data-b="${b.id}"] .ce-blend__img`); if (img) img.innerHTML = `<img alt="" src="${thumbs.get(b.id)}">`;
        await new Promise((r) => requestAnimationFrame(r));
      }
    } finally { busy = false; if (want) { want = false; makeThumbs(); } }
  }
  const visible = () => curG?.dataset.g === 'blend' && !app.classList.contains('is-closed');
  grp.querySelectorAll('.ce-sec__h').forEach((h) => h.addEventListener('click', () => {
    setTimeout(() => { if (visible()) makeThumbs(); }, 20);
  }));
  grp.addEventListener('click', (e) => {
    const el = e.target.closest('.ce-blend'); if (!el || !imgOn) return;
    const b = find(el.dataset.b); if (!b) return;
    cur = { id: b.id, int: cur?.int ?? 1 }; apply(b, cur.int); render(); showInt(); Hist.commit();
  });
  intB.addEventListener('input', () => { ed.setInteracting?.(true); intB.parentElement.querySelector('output').textContent = Math.round(+intB.value * 100); paint(intB); if (cur) { cur.int = +intB.value; apply(find(cur.id), cur.int); } });
  intB.addEventListener('change', () => { ed.setInteracting?.(false); if (cur) Hist.commit(); });
  off.addEventListener('click', () => { if (!cur) return; cur = null; apply({ v: {} }, 0); Curve.setMaster(null); render(); showInt(); Hist.commit(); });
  groupHooks.push(() => { if (visible()) { render(); makeThumbs(); } });
  render(); showInt();
  return {
    get cur() { return cur ? { ...cur } : null; },
    set(c) { cur = c ? { ...c } : null; if (visible()) render(); showInt(); },
    invalidate() { ver++; thumbs = new Map(); if (visible()) { render(); makeThumbs(); } },
  };
})();

// ---------- 2 bút Điểm đen / Điểm trắng (như Levels của Photoshop): bấm nút rồi bấm lên ảnh ----------
const Levels = (() => {
  const btns = [...panel.querySelectorAll('.ce-lv__b')];
  let lv = null, mode = '';
  const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
  const show = () => btns.forEach((b) => {
    const c = lv?.[b.dataset.lv];
    b.setAttribute('aria-pressed', String(mode === b.dataset.lv)); b.classList.toggle('is-set', !!c);
    b.style.setProperty('--pc', c ? css(c) : (b.dataset.lv === 'b' ? '#000' : '#fff'));
  });
  const arm = (m) => { mode = m; view.classList.toggle('is-pick', !!m); show(); };
  btns.forEach((b) => b.addEventListener('click', () => {
    if (!imgOn) return;
    if (mode === b.dataset.lv) { arm(''); say(''); return; }
    Brush.set(false); Heal.set(false); LiqBrush.set(null); BustPin.set(false); Pick.off(); arm(b.dataset.lv);
    say(mode === 'b' ? 'Bấm vào chỗ trên ảnh cần thành ĐEN sâu nhất (tóc, bóng tối).' : 'Bấm vào chỗ trên ảnh cần thành TRẮNG sáng nhất (áo trắng, phông sáng).');
  }));
  view.addEventListener('pointerdown', (e) => {
    if (!mode || e.button > 0) return;
    const r = view.getBoundingClientRect(), o = [(e.clientX - r.left - Z.x) / (Z.dw * Z.z), (e.clientY - r.top - Z.y) / (Z.dh * Z.z)];
    if (o[0] < 0 || o[1] < 0 || o[0] > 1 || o[1] > 1) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const p = toSrc(o), c = ed.pickColor(p[0], p[1]); if (!c) return;
    const other = lv?.[mode === 'b' ? 'w' : 'b'] || (mode === 'b' ? [1, 1, 1] : [0, 0, 0]);
    if (c.some((v, i) => (mode === 'b' ? other[i] - v : v - other[i]) < 0.1)) { say(mode === 'b' ? 'Chỗ này sáng quá để làm điểm đen, bạn chọn chỗ tối hơn nhé.' : 'Chỗ này tối quá để làm điểm trắng, bạn chọn chỗ sáng hơn nhé.', true); return; }
    lv = { b: lv?.b || null, w: lv?.w || null, [mode]: c };
    ed.setLevels(lv); arm(''); say(''); Hist.commit(); syncGSoon();
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode) { arm(''); say(''); } });
  groupHooks.push((g) => { if (mode && g?.dataset.g !== 'light') arm(''); });
  show();
  return {
    get state() { return lv ? JSON.parse(JSON.stringify(lv)) : null; },
    set(v) { lv = v ? JSON.parse(JSON.stringify(v)) : null; if (mode) arm(''); ed?.setLevels(lv); show(); syncGSoon(); },
  };
})();

// ---------- Bộ màu của tôi (core/mypresets.js): Ánh sáng + Đường cong + Màu sắc + Làn da ----------
const mySliders = sliders.filter((s) => ['light', 'color', 'skin'].includes(s.closest('.ce-group')?.dataset.g));
const myPresets = initMyPresets({
  root: $('.ce-my'),
  ranges: new Map(mySliders.map((s) => [keyOf(s), [+s.min, +s.max]])),
  grab: () => ({ v: Object.fromEntries(mySliders.map((s) => [keyOf(s), valOf(s)])), curve: Curve.state, bl: ed.autoKey }),
  apply: async (p) => {
    mySliders.forEach((el) => { const k = keyOf(el); el.value = k in p.v ? p.v[k] : zeroOf(el); showVal(el); });
    clearPreset(); Blend.set(null); Curve.set(p.curve); syncSoft(); applyAll(); syncSkinUI(); markSecs();
    if (p.bl) await Blem.use(p.bl); // chờ xoá xong rồi mới ghi 1 bước Hoàn tác
    Hist.commit();
  },
  say: (t, bad) => say(t, bad),
  download: (blob, name) => download(blob, name),
});

// ---------- Trạng thái của một ảnh = giá trị mọi thanh + màu son + nét cọ + kiểu có sẵn; dùng cho Hoàn tác, đổi ảnh, sao chép/dán ----------
const cloneObj = (o) => (o ? JSON.parse(JSON.stringify(o)) : {});
const snapState = () => ({
  v: sliders.map((s) => String(valOf(s))),
  gR: { ...globalReshape },
  pR: cloneObj(perPersonReshape),
  bOv: cloneObj(bustOverrides),
  grid: ed.hasWarp ? ed.getGrid() : null,
  heals: ed.heals, lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, bloom: { ...bloomState },
  skMask: ed.getSkinMaskCfg(), pre: preset ? cloneObj(preset) : null, mk: ed.mkStrokes, crop: Crop.rect, geo: Crop.geo, lv: Levels.state, curve: Curve.state, blend: Blend.cur,
});
const blankState = () => ({
  v: sliders.map((s) => String(zeroOf(s))),
  gR: { ...RESHAPE_DEFAULTS },
  pR: {},
  bOv: {},
  grid: null, heals: [], lip: { ...lipState }, blush: { ...blushState }, brow: { ...browState }, bloom: { ...bloomState },
  skMask: { ...DEFAULT_MASK_CFG }, pre: null, mk: [], crop: null, geo: null, lv: null, curve: null, blend: null,
});
const applyState = (s) => {
  targetPerson = 'all';
  globalReshape = s.gR ? { ...RESHAPE_DEFAULTS, ...s.gR } : { ...RESHAPE_DEFAULTS };
  perPersonReshape = s.pR ? cloneObj(s.pR) : {};
  bustOverrides = s.bOv ? cloneObj(s.bOv) : {};
  sliders.forEach((el, i) => { el.value = s.v[i] ?? zeroOf(el); showVal(el); });
  preset = s.pre ? cloneObj(s.pre) : null; showPreset();
  applyLip(s.lip); if (s.blush) applyBlush(s.blush); if (s.brow) applyBrow(s.brow); if (s.bloom) applyBloom(s.bloom);
  skinForce = false; ed.setSkinMaskCfg(s.skMask || DEFAULT_MASK_CFG);
  syncSoft(); applyAll();
  if (s.grid) ed.setGrid(s.grid); else ed.clearWarp();
  ed.setHeals(s.heals || []); ensureBlem();
  ed.setMkStrokes(s.mk || []); Crop.set(s.crop || null, s.geo || null); Levels.set(s.lv || null); Curve.set(s.curve || null); Blend.set(s.blend || null);
  People.render(); BustPin.render(); syncSkinUI(); markSecs(); syncLiq();
};

// ---------- Hoàn tác / Làm lại cho mọi thay đổi (thanh kéo, màu son, kiểu có sẵn, nét cọ) — mỗi ảnh có lịch sử riêng ----------
const Hist = (() => {
  let stack = [], idx = -1, mute = false, onSync = () => {};
  const same = (a, b) => a.grid === b.grid && a.mk === b.mk && JSON.stringify([a.v, a.gR, a.pR, a.bOv, a.lip, a.blush, a.brow, a.skMask, a.pre, a.heals, a.crop, a.geo, a.lv, a.curve, a.blend]) === JSON.stringify([b.v, b.gR, b.pR, b.bOv, b.lip, b.blush, b.brow, b.skMask, b.pre, b.heals, b.crop, b.geo, b.lv, b.curve, b.blend]);
  const sync = () => { undoB.disabled = !imgOn || idx <= 0; redoB.disabled = !imgOn || idx >= stack.length - 1; onSync(); syncGSoon(); markRail(); };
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
  const val = (el, v) => {
    const k = keyOf(el);
    if (k === 'exposure') return sg(+(+v).toFixed(2));
    if (/^sk/.test(k) || el.dataset.f || el.dataset.b) return fmt(k, +v, el);
    return sg(Math.round(+v * 100));
  };
  const ncomp = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  const label = (prev, cur) => { // đoán tên bước bằng cách so với bước trước
    if (!prev) return 'Ảnh gốc';
    if (ncomp(prev.pre, cur.pre) && cur.pre) return cur.pre.name === 'miracle' ? 'Miracle' : (document.querySelector(`[data-p="${cur.pre.name}"]`)?.textContent.trim() || 'Kiểu có sẵn');
    const ch = []; cur.v.forEach((x, i) => { if (+x !== +prev.v[i]) ch.push(i); });
    if (ch.length === 1) return `${nameOf(sliders[ch[0]])} ${val(sliders[ch[0]], cur.v[ch[0]])}`;
    if (ch.length > 1) return `${nameOf(sliders[ch[0]])} và ${ch.length - 1} thanh khác`;
    if (ncomp(cur.skMask, prev.skMask)) return cur.skMask?.auto ? 'Tự động chọn vùng da' : 'Chấm mẫu da';
    if (ncomp(cur.lip, prev.lip)) return 'Màu son';
    if (ncomp(cur.blush, prev.blush)) return 'Má hồng';
    if (ncomp(cur.brow, prev.brow)) return 'Chân mày';
    if (ncomp(cur.bloom, prev.bloom)) return 'Màu glow';
    if (ncomp(cur.blend, prev.blend)) return cur.blend ? 'Kiểu màu' : 'Bỏ kiểu màu';
    if (ncomp(cur.geo, prev.geo)) return 'Xoay / lật ảnh';
    if (ncomp(cur.crop, prev.crop)) return 'Cắt ảnh';
    if (ncomp(cur.lv, prev.lv)) return 'Điểm đen / trắng';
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
const editedOf = (st) => !!st && (!!st.grid || !!st.heals?.length || !!st.mk?.length || !!st.crop || !!st.geo || !!st.lv || !!st.curve || (st.skMask && !st.skMask.auto) || st.v.some((val, k) => Math.abs(+val - zeroOf(sliders[k])) > 1e-6));
const markEdited = () => { const th = list.querySelector('.ce-th.is-cur'); if (th && imgOn) th.classList.toggle('is-edited', editedOf(snapState())); };
const saveCur = () => { if (cur >= 0 && items[cur] && imgOn) { items[cur].st = snapState(); items[cur].hist = Hist.export(); } };

// Bảng nổi "đang nạp ảnh": ảnh mới phải đọc tệp + chạy nhận diện nên máy có lúc đứng vài giây → báo cho người dùng biết.
// Hiệu ứng trong bảng chỉ dùng xoay / phóng (CSS) để vẫn chuyển động khi máy đang bận.
const Loading = (() => {
  const el = $('.ce-load'), t = el?.querySelector('.ce-load__t'); let guard = 0;
  let locked = false;
  // viên đá 3D thật: vẽ sẵn 60 góc quay thành một dải, cho trượt bằng transform → máy đang bận đá vẫn xoay
  let solid = false;
  const gem3d = () => {
    const box = el && $('.ce-load__gem b', el); if (solid || !box) return;
    const sheet = stoneSheet(128, 60, { spin: 1, lean: 0.18, wide: 0.92, seed: 2.4 }); if (!sheet) return; // máy không có WebGL: giữ hình cũ
    sheet.setAttribute('aria-hidden', 'true'); box.append(sheet); box.classList.add('is-3d'); solid = true;
  };
  setTimeout(gem3d, 900);
  // số % ở dòng riêng, chạy từng +1 (anh dặn 5.12: không nhảy cóc 0 → 10 → 28 → 70). Đuổi theo tiến độ thật; bước nào lâu thì vẫn nhích chậm (tối đa +9, không quá 99)
  const pe = el?.querySelector('.ce-load__p'); let pv = 0, pt = 0, pTimer = 0, pLast = 0;
  const pTick = () => {
    const now = performance.now();
    if (pv < pt) { pv++; pLast = now; } else if (pt < 100 && pv < Math.min(pt + 9, 99) && now - pLast > 700) { pv++; pLast = now; }
    pe.textContent = pv + '%';
  };
  const pStop = () => { clearInterval(pTimer); pTimer = 0; if (pe) pe.hidden = true; };
  const close = () => { clearTimeout(guard); pStop(); if (el) el.hidden = true; };
  // quá 30 giây (mạng treo) thì tự ẩn, không khoá người dùng. keep = việc tính trên máy có báo tiến độ (xoá khuyết điểm ảnh 24MP ~50s):
  // KHÔNG tự ẩn — ẩn sớm thì người dùng tưởng xong mà ảnh chưa đổi (anh Hào báo lỗi 5.12)
  const open = (title, keep = false) => { if (!el) return; gem3d(); t.textContent = title; el.hidden = false; clearTimeout(guard); if (!keep) guard = setTimeout(() => { locked = false; close(); }, 30000); };
  return {
    hide() { if (!locked) close(); },
    show(title, keep = false) { if (!locked) open(title, keep); },
    text(title) { if (t && !el.hidden) t.textContent = title; },
    pct(v) {
      if (!pe || el.hidden) return;
      if (!pTimer) { pv = 0; pt = 0; pe.textContent = '0%'; pe.hidden = false; pLast = performance.now(); pTimer = setInterval(pTick, 28); }
      pt = Math.max(pt, Math.min(100, Math.round(v)));
    },
    async pctDone() { if (!pTimer) return; pt = 100; for (let i = 0; i < 200 && pTimer && pv < 100; i++) await new Promise((r) => setTimeout(r, 28)); },
    lock(title) { locked = true; open(title); }, // việc nhiều bước (tải ZIP): giữ một dòng tiến độ, bỏ qua thông báo của từng ảnh bên trong
    unlock() { locked = false; close(); },
    painted: () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 120); }),
  };
})();
// ---------- Nhận diện khuôn mặt + dáng người: MỖI ẢNH MỘT LẦN, chạy ngầm cho cả lô ảnh vừa thêm (anh dặn 6.12) ----------
// Kết quả (toạ độ chuẩn hoá 0..1) nhớ ở it.faces / it.poses → chuyển qua lại giữa các ảnh không nhận diện lại.
// Ảnh chưa mở: giải mã nhỏ (cạnh dài 2048, đủ cho bộ dò) rồi dò; ảnh đang mở: dò trên ảnh của bộ chỉnh. Khung nhỏ góc ảnh báo tiến độ.
const Scan = (() => {
  let running = false, pill = null;
  const tip = (t) => {
    if (!pill) { pill = document.createElement('div'); pill.className = 'ce-scan'; pill.setAttribute('role', 'status'); ($('.ce-ed') || view).append(pill); }
    pill.hidden = !t; if (t) pill.innerHTML = `<i aria-hidden="true"></i><span>${t}</span>`;
  };
  const decode = async (file) => {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return c;
  };
  // mặt của ảnh `it` (dùng chung một lời hứa: ảnh đang dò ngầm mà người dùng mở tới thì chờ tiếp, không dò lại)
  const faces = (it, src = null) => {
    if (it.faces) return Promise.resolve(it.faces);
    it.faceP ||= (async () => {
      const { detectFaces } = await import('./core/facedetect.js');
      const c = src || await decode(it.file); it._dc = c;
      const f = await detectFaces(c); it.faces = f; return f;
    })().catch((e) => { it.faceP = null; throw e; });
    return it.faceP;
  };
  const poses = (it, src = null) => {
    if (it.poses) return Promise.resolve(it.poses);
    it.poseP ||= (async () => {
      const f = await faces(it, src);
      const { detectPoses } = await import('./core/facedetect.js');
      let p = []; try { p = await detectPoses(src || it._dc || await decode(it.file), f); } catch (e) { console.warn('Nhận diện dáng người lỗi:', e); }
      it.poses = p; it._dc = null; return p;
    })();
    return it.poseP;
  };
  // dò lần lượt mọi ảnh chưa có kết quả (ảnh đang mở do showItem lo)
  const all = async () => {
    if (running) return; running = true;
    try {
      for (;;) {
        const todo = items.filter((it) => !it.faces || !it.poses);
        const it = todo.find((x) => x !== items[cur] && !x.faceP && !x.poseP) || null;
        if (!it) break;
        const done = items.length - todo.length;
        tip(`Đang nhận diện khuôn mặt & dáng người · ${done + 1}/${items.length}`);
        try { await poses(it); } catch (e) { console.warn('Nhận diện ngầm lỗi:', e); it.faces ||= []; it.poses ||= []; }
        renderFilm();
      }
    } finally { running = false; tip(''); }
  };
  return { faces, poses, all };
})();
// mở ảnh `it` vào bộ chỉnh: nạp ảnh → khôi phục trạng thái của riêng ảnh đó → nhận diện khuôn mặt (nhớ kết quả)
async function showItem(it) {
  const my = ++loadId;
  const seen = !!it.faces; // ảnh đã đọc rồi: chỉ hiện bảng chờ ngắn, không báo thêm dòng chữ nào
  say('');
  Loading.hide();
  // ảnh đã mở rồi: KHÔNG bật bảng chờ ngay — chuyển tức thời; chỉ khi lâu hơn 0,35s mới hiện (anh dặn 6.12: qua lại không được có pop-up)
  let lt = 0; const shownAt = performance.now();
  if (seen) lt = setTimeout(() => { if (my === loadId) Loading.show('Đang mở ảnh…'); }, 350);
  else { Loading.show('Đang nạp ảnh…'); await Loading.painted(); if (my !== loadId) return; }
  let size;
  try { size = await ed.load(it.file); } catch (e) { clearTimeout(lt); if (my === loadId) Loading.hide(); say('Không mở được ảnh này. Bạn thử ảnh khác nhé.', true); return; }
  if (my !== loadId) return; // đã chuyển sang ảnh khác trong lúc chờ
  fileName = it.name; coReset();
  view.hidden = false; film.hidden = false;
  if (!app.classList.contains('is-edit')) setEdit(true);
  hasFaces = false; hasPoses = false; imgOn = true;
  Brush.set(false); Heal.set(false); LiqBrush.set(null); BustPin.set(false); Pick.off(); pickBtns.forEach((b) => { b.hidden = true; }); Cmp.setOn(false); Cmp.load(ed.source); ed.showMask(0); syncSkinUI();
  let fx = null;
  if (it.faces) { fx = await import('./core/facefx.js'); ed.setFaces(it.faces, fx); hasFaces = it.faces.length > 0; }
  if (it.poses) { ed.setPoses(it.poses); hasPoses = it.poses.length > 0; }
  if (it.st) applyState(it.st); else applyState(blankState());
  Curve.hist(ed.source); Blend.invalidate();
  Z.fit(); People.render(); syncEnable(); renderFilm(); if (it.faces) warmMiracle(0); // đo sẵn cho nút Miracle ngay lúc bảng chờ còn hiện, khỏi khựng thêm sau đó
  if (it.hist) Hist.import(it.hist); else Hist.reset();
  runHooks();
  const { width, height } = size;
  if (!it.faces) {
    faceNote('Đang nhận diện khuôn mặt…');
    poseNote('Đang nhận diện dáng người…');
    Loading.show('Đang tìm khuôn mặt…'); await Loading.painted(); if (my !== loadId) return;
    try {
      const [faces, fxm] = await Promise.all([Scan.faces(it, ed.source), import('./core/facefx.js')]);
      if (my !== loadId) return;
      ed.setFaces(faces, fxm); hasFaces = faces.length > 0; applyAll(); People.render(); syncEnable(); warmMiracle();
      // Nhận diện 33 khớp dáng người cục bộ (chạy nối tiếp trong hàng đợi MediaPipe)
      Loading.show('Đang nhận diện dáng người…'); await Loading.painted(); if (my !== loadId) return;
      try {
        const poses = await Scan.poses(it, ed.source);
        if (my !== loadId) return;
        ed.setPoses(poses); hasPoses = poses.length > 0; applyAll(); People.render(); syncEnable();
      } catch (pe) {
        console.warn('Nhận diện dáng người lỗi:', pe);
        it.poses = [];
      }
    } catch (err) {
      console.warn('Nhận diện khuôn mặt lỗi:', err);
      if (my === loadId) Loading.hide();
      if (my === loadId) { faceNote('Không chạy được nhận diện khuôn mặt trên máy này. Các thanh còn lại vẫn dùng bình thường.'); say(`${width} × ${height} px`); }
      return;
    }
  } else if (!it.poses) {
    try {
      Loading.show('Đang nhận diện dáng người…'); await Loading.painted(); if (my !== loadId) return;
      const poses = await Scan.poses(it, ed.source);
      if (my !== loadId) return;
      ed.setPoses(poses); hasPoses = poses.length > 0; applyAll(); People.render(); syncEnable();
    } catch { it.poses = []; }
  }
  if (my !== loadId) return;
  clearTimeout(lt); if (!seen) setTimeout(() => { if (my === loadId) Loading.hide(); }, Math.max(0, 450 - (performance.now() - shownAt))); else Loading.hide(); // ảnh mới: bảng chờ hiện tối thiểu ~0,45s cho khỏi chớp nháy
  faceNote(hasFaces ? `Đã nhận ${it.faces.length} khuôn mặt. Kéo thanh để chỉnh.` : 'Máy chưa tự tìm ra khuôn mặt. Bấm nút dưới đây rồi khoanh một vòng quanh khuôn mặt trên ảnh.');
  const pInfo = describePoseCoverage(it.poses || []);
  poseNote(pInfo.detected ? `Đã nhận dáng người · ${pInfo.label}.` : 'Không thấy rõ dáng người trong ảnh (Cọ nắn thủ công Pro vẫn dùng bình thường).');
  pickBtns.forEach((b) => { b.hidden = hasFaces; });
  if (!seen) say(`${width} × ${height} px · ${hasFaces ? it.faces.length + ' khuôn mặt' : 'không thấy khuôn mặt'}${pInfo.detected ? ' · ' + pInfo.label : ''}${items.length > 1 ? ` · ảnh ${cur + 1}/${items.length}` : ''}`);
  thumbSoon();
  Scan.all(); // các ảnh còn lại trong lô: nhận diện ngầm, chuyển sang là có sẵn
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
  for (const f of ok) items.push({ id: nextId++, file: f, name: f.name.replace(/\.[^.]+$/, '') || 'anh', thumb: '', faces: null, poses: null, st: null, hist: null, sel: false });
  film.hidden = false; renderFilm();
  ok.forEach((f, k) => thumbOf(f).then((u) => { const it = items[start + k]; if (it) { it.thumb = u; renderFilm(); } }));
  await activate(start); // mở tấm mới đầu tiên
}
function removeMany(idx) { // bỏ một hay nhiều ảnh khỏi danh sách (tệp gốc trên máy không bị đụng tới)
  const del = [...new Set(idx)].filter((i) => i >= 0 && i < items.length).sort((a, b) => b - a); if (!del.length) return;
  const curItem = items[cur], wasCur = del.includes(cur), first = del[del.length - 1];
  for (const i of del) items.splice(i, 1);
  if (!items.length) { // hết ảnh: về màn hình chọn ảnh
    cur = -1; imgOn = false; loadId++; Loading.hide(); view.hidden = true; film.hidden = true; say(''); syncEnable(); setEdit(false); return;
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
      clearPreset(); applyLip(clip.lip); if (clip.blush) applyBlush(clip.blush); if (clip.brow) applyBrow(clip.brow); if (clip.bloom) applyBloom(clip.bloom); Curve.set(clip.curve || null); Blend.set(clip.blend || null); syncSoft(); applyAll(); syncSkinUI(); markSecs(); Hist.commit();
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
const saveLink = (blob, name) => {
  if (!guardOk()) { guardLock(); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};
// iPhone/iPad (6.12): tải kiểu thường thì ảnh rơi vào app Tệp → dùng bảng Chia sẻ của máy để chọn "Lưu hình ảnh" vào app Ảnh.
// Bảng Chia sẻ chỉ mở được ngay sau cú chạm; ảnh lớn xử lý lâu thì hết lượt → hiện nút nhỏ "Lưu vào Ảnh" để chạm thêm một lần.
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const shareable = (files) => iOS && !!navigator.canShare?.({ files });
let shareBar = null;
const offerShare = (files) => {
  shareBar?.remove();
  const n = files.length, bar = (shareBar = document.createElement('div'));
  bar.className = 'ce-share'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Lưu vào app Ảnh');
  bar.innerHTML = `<span class="ce-share__t">${n > 1 ? n + ' ảnh đã' : 'Ảnh đã'} sẵn sàng</span><button type="button" class="ce-share__go">Lưu vào Ảnh</button><button type="button" class="ce-share__x" aria-label="Đóng">×</button>`;
  bar.querySelector('.ce-share__go').addEventListener('click', () => { navigator.share({ files }).then(() => say(n > 1 ? `Đã mở bảng lưu ${n} ảnh. Chọn "Lưu ${n} hình ảnh" để vào app Ảnh.` : 'Đã mở bảng lưu. Chọn "Lưu hình ảnh" để vào app Ảnh.')).catch(() => {}); bar.remove(); });
  bar.querySelector('.ce-share__x').addEventListener('click', () => bar.remove());
  document.body.append(bar);
};
const shareFiles = (files) => navigator.share({ files }).catch((e) => {
  if (e?.name === 'AbortError') { say(''); return; } // người dùng tự đóng bảng
  offerShare(files); say('Ảnh đã sẵn sàng. Bấm "Lưu vào Ảnh" bên dưới để lưu vào app Ảnh.');
});
const download = (blob, name) => {
  if (!guardOk()) { guardLock(); return; }
  const file = new File([blob], name, { type: blob.type || 'image/jpeg' });
  if (!/\.zip$/i.test(name) && shareable([file])) shareFiles([file]); else saveLink(blob, name);
};
let zipping = false;
async function zipItems(idxs) { // xử lý lần lượt các ảnh trong idxs rồi gói vào một tệp ZIP
  if (zipping || !idxs.length) return; zipping = true;
  saveCur(); const keep = cur, files = [], used = new Set();
  try {
    for (let k = 0; k < idxs.length; k++) {
      const i = idxs[k]; say(''); Loading.lock(`Đang xử lý ảnh ${k + 1}/${idxs.length}…`); await Loading.painted();
      cur = i; await showItem(items[i]);
      const blob = await ed.toBlob('image/jpeg', 0.98); if (!blob) continue;
      let nm = `${items[i].name}-xuanhao.jpg`, n = 2; while (used.has(nm)) nm = `${items[i].name}-xuanhao-${n++}.jpg`; used.add(nm);
      files.push({ name: nm, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    const imgs = files.map((f) => new File([f.data], f.name, { type: 'image/jpeg' }));
    if (shareable(imgs)) { offerShare(imgs); say(`${files.length} ảnh đã xử lý xong. Bấm "Lưu vào Ảnh" để đưa thẳng vào app Ảnh.`); } // iPhone: lưu cả lô vào app Ảnh (xử lý lâu → cần chạm thêm 1 lần)
    else { download(makeZip(files), 'anh-xuanhao.zip'); say(`Đã tải ${files.length} ảnh trong tệp ZIP${iOS ? ' (trên iPhone: nằm trong app Tệp › Tải về)' : ''}.`); }
  } catch (e) { say('Chưa tạo được tệp ZIP. Bạn thử lại nhé.', true); }
  cur = keep; renderFilm(); const done = msg.textContent, bad = msg.classList.contains('is-bad'); await showItem(items[keep]); Loading.unlock(); if (done) say(done, bad); zipping = false;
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
const applyOne = (s) => {
  if (s.dataset.f || s.dataset.b) {
    const k = s.dataset.f || s.dataset.b, v = +s.value;
    if (targetPerson === 'all') globalReshape[k] = v;
    else {
      if (!perPersonReshape[targetPerson]) perPersonReshape[targetPerson] = { ...globalReshape };
      perPersonReshape[targetPerson][k] = v;
    }
    if (ed.faceCount || ed.poseCount) ed.setReshape(globalReshape, perPersonReshape, bustOverrides);
  } else if (s.dataset.k) {
    ed.set({ [s.dataset.k]: valOf(s) });
  }
};
const SKIN_SMOOTH_DEPS = new Set(['skFine', 'skMed', 'skLarge', 'skThr', 'skSize']);
const syncV11MicroSharp = () => {
  const sh = $('#ce-skSharp'), sf = $('#ce-skSoft');
  if (sh && +sh.value === 0) {
    sh.value = SKIN_V11_SWEET_SPOT.skSharp; showVal(sh); ed.set({ skSharp: SKIN_V11_SWEET_SPOT.skSharp });
    if (sf && +sf.value === 0) { sf.value = SKIN_V11_SWEET_SPOT.skSoft; showVal(sf); ed.set({ skSoft: SKIN_V11_SWEET_SPOT.skSoft }); }
  }
};
sliders.forEach((s) => {
  s.addEventListener('input', () => {
    delete s.dataset.parked;
    ed.setInteracting?.(true);
    const k = s.dataset.k;
    if (k === 'skSmooth' && prevSkSmooth === 0 && +s.value > 0) {
      syncV11MicroSharp();
      // 3 thanh cấu hình mặc định 0; bật Tổng độ mịn khi cả 3 còn 0 → áp mức khuyến nghị 14/12/2
      const cfg = ['skFine', 'skMed', 'skLarge'].map((c) => $('#ce-' + c));
      if (cfg.every((el) => el && +el.value === 0)) cfg.forEach((el) => { const c = el.dataset.k; el.value = SKIN_V11_SWEET_SPOT[c]; showVal(el); ed.set({ [c]: SKIN_V11_SWEET_SPOT[c] }); });
    }
    if (k && SKIN_SMOOTH_DEPS.has(k)) {
      const sm = $('#ce-skSmooth');
      if (sm && +sm.value === 0) {
        sm.value = 100; showVal(sm); ed.set({ skSmooth: 100 });
        syncV11MicroSharp();
        say('Thanh “Tổng độ mịn” đang ở 0% nên em tự bật 100% kèm độ nét hạt da chuẩn Xuân Hào để anh thấy ngay hiệu ứng.');
      }
    }
    if (k === 'sculptLi' || k === 'sculptDa') {
      const sc = $('#ce-sculpt');
      if (sc && +sc.value === 0) {
        sc.value = 0.45; showVal(sc); ed.set({ sculpt: 0.45 });
        say('Thanh “Nổi khối 3D” đang ở 0 nên em tự bật 45% để anh thấy ngay hiệu ứng tăng sáng / tối khối.');
      }
    }
    showVal(s); applyOne(s);
    if (preset?.name === 'miracle') noteManualOverride([keyOf(s)]);
    else if (preset) clearPreset();
  });
  s.addEventListener('change', () => { ed.setInteracting?.(false); Hist.commit(); });
  s.addEventListener('dblclick', () => { ed.setInteracting?.(false); s.value = zeroOf(s); showVal(s); applyOne(s); if (s.dataset.k && /^sk/.test(s.dataset.k)) syncSkinUI(); Hist.commit(); });
});
parkSkinCfg();

// ---------- thanh kéo tinh thể (core/crystalslider.js): mỗi thanh một canvas vẽ rãnh, núm và phép thuật ----------
const calmFx = matchMedia('(prefers-reduced-motion: reduce)').matches;
const appEl = $('.ce-app');
const inpWidths = new WeakMap();
const beamRows = []; let beams = null;
// Kiểu thanh kéo: 'band' = Dải sáng (anh thử 6.12) · 'studio' = Studio sạch (5.12) · 'crystal' = pha lê phép màu (mốc git: kieu-thanh-pha-le)
const SLIDER_STYLE = 'crystal'; // 'crystal' = đá hình thoi + cực quang, màu theo tab (anh chọn 6.12 khuya) · 'prism' = Lăng kính
const inpRO = typeof ResizeObserver === 'function' ? new ResizeObserver((entries) => {
  for (const e of entries) if (e.contentRect.width > 0) inpWidths.set(e.target, e.contentRect.width);
}) : null;
[...panel.querySelectorAll('.ce-row'), ...view.querySelectorAll('.ce-brushpop .ce-row')].forEach((row) => { // gồm cả 2 thanh trong bảng chuột phải của cọ
  const inp = row.querySelector('input[type="range"]'); if (!inp) return;
  if (!inp.title) inp.title = 'Bấm đúp để đưa thanh này về mặc định';
  const en = document.createElement('canvas'); en.className = 'ce-xtal'; en.setAttribute('aria-hidden', 'true'); row.insertBefore(en, inp);
  if (SLIDER_STYLE === 'prism') { const pr = document.createElement('i'); pr.className = 'ce-prism'; pr.setAttribute('aria-hidden', 'true'); pr.innerHTML = '<i class="t"></i><i class="f"></i><i class="r"></i><i class="r r2"></i><i class="k"><i class="g"></i></i>'; row.insertBefore(pr, inp); row.classList.toggle('ce-one', +inp.min >= 0); }
  if (SLIDER_STYLE === 'band') { const bd = document.createElement('i'); bd.className = 'ce-band'; bd.setAttribute('aria-hidden', 'true'); bd.innerHTML = '<i class="t"></i><i class="f"></i><i class="k"></i>'; row.insertBefore(bd, inp); row.classList.toggle('ce-one', +inp.min >= 0); }
  inpRO?.observe(inp);
  const grp = row.closest('.ce-group'), sec = row.closest('.ce-sec[data-sec]'), subp = row.closest('.ce-subp'), pop = row.closest('.ce-brushpop');
  const isShown = () => (!appEl || !appEl.classList.contains('is-closed'))
    && !(pop && row.hidden) // trong bảng bên, hàng [hidden] vẫn hiện (CSS .ce-row display:grid) nên vẫn phải vẽ núm
    && (!grp || grp.classList.contains('is-open'))
    && (!sec || sec.classList.contains('is-open'))
    && (!subp || !subp.hidden)
    && (!pop || !pop.hidden);
  inp.addEventListener('pointerdown', () => { row.classList.add('is-drag'); beams?.kick(); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((ev) => inp.addEventListener(ev, () => { row.classList.remove('is-drag'); beams?.kick(); }));
  inp.addEventListener('input', () => beams?.kick());
  knobGrab(inp);
  beamRows.push({ row, canvas: en, inp, isShown, pal: GEMS[grp?.dataset.g] || (pop ? GEMS.makeup : GEMS.quick), lit: () => row.classList.contains('is-lit') || (!inp.dataset.k && !inp.dataset.f && !inp.dataset.b && inp.value !== inp.defaultValue), zero: () => Math.max(+inp.min, 0), width: () => inpWidths.get(inp) || inp.offsetWidth });
});
if (SLIDER_STYLE === 'crystal') { beams = crystalSliders(beamRows, calmFx); appEl?.classList.add('ce-st-studio', 'ce-st-xtal'); } else appEl?.classList.add('ce-st-studio', ...(SLIDER_STYLE === 'band' ? ['ce-st-band'] : SLIDER_STYLE === 'prism' ? ['ce-st-prism'] : []));
// Nắm trúng núm (kể cả lệch tâm): bấm không đổi số, kéo thì núm đi đúng bằng quãng tay đi.
// Mặc định trình duyệt hút tâm núm về con trỏ → số tụt/nhảy đúng bằng khoảng bấm lệch. Bấm ngoài núm vẫn nhảy tới chỗ bấm.
function knobGrab(inp) {
  let g = null;
  const stop = () => { if (g) { inp.value = g.val; g = null; } };
  inp.addEventListener('pointerdown', (e) => {
    g = null;
    if (e.button !== 0 || inp.disabled) return;
    const b = inp.getBoundingClientRect(), min = +inp.min, max = +inp.max, run = b.width - 18; // 18 = bề ngang núm gốc
    const off = e.clientX - (b.left + 9 + run * ((+inp.value - min) / (max - min || 1)));
    if (run <= 0 || Math.abs(off) > (e.pointerType === 'mouse' ? 13 : 18)) return;
    g = { x: e.clientX, from: +inp.value, val: inp.value, per: (max - min) / run, min, max };
    try { inp.setPointerCapture(e.pointerId); } catch { /* bỏ qua */ }
  });
  inp.addEventListener('pointermove', (e) => {
    if (!g || e.clientX === g.last) return;
    g.last = e.clientX;
    inp.value = Math.min(g.max, Math.max(g.min, g.from + (e.clientX - g.x) * g.per)); // trình duyệt tự làm tròn theo step
    if (inp.value === g.val) return;
    g.val = inp.value; g.own = true;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    g.own = false;
  });
  inp.addEventListener('input', (e) => { // số trình duyệt tự đặt trong lúc đang nắm núm: trả về số của mình
    if (!g || g.own || !e.isTrusted) return;
    inp.value = g.val; e.stopImmediatePropagation();
  }, true);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => inp.addEventListener(t, stop));
  inp.addEventListener('change', () => { if (g) inp.value = g.val; }, true);
}
// Mặt & Dáng: nút gợi ý của từng phân mục (anh dặn 6.12). Mức nhẹ, tự nhiên; chỉ đặt các thanh trong danh sách, kéo chỉnh tiếp được.
const SHAPE_SUGGEST = {
  face: { smoothFace: 8, slimFace: 8, vLine: 6, eyeSize: 4, noseWing: 8, smileLift: 6 },
  body: { waistSlim: 12, bellySlim: 8, armSlim: 10, legLength: 8 },
};
[['.ce-faceauto', 'face', () => hasFaces, 'Chưa thấy khuôn mặt trong ảnh này nên chưa gợi ý được.', 'Đã gợi ý ngũ quan nhẹ, tự nhiên.'],
  ['.ce-bodyauto', 'body', () => hasPoses, 'Chưa thấy dáng người trong ảnh này nên chưa gợi ý được.', 'Đã gợi ý vóc dáng nhẹ, tự nhiên.']].forEach(([sel, key, ok, none, done]) => {
  $(sel)?.addEventListener('click', () => {
    if (!imgOn) return;
    if (!ok()) { say(none, true); return; }
    for (const [k, v] of Object.entries(SHAPE_SUGGEST[key])) { const s = $('#ce-' + k); if (s) { s.value = v; showVal(s); } }
    noteManualOverride(Object.keys(SHAPE_SUGGEST[key])); applyAll(); markSecs(); Hist.commit(); say(done);
  });
});
// chuyển phân mục (.ce-sub) theo từng nhóm (Màu sắc: Trộn/Phối · Khuôn mặt: Ngũ quan/Vóc dáng)
panel.querySelectorAll('.ce-sub__b').forEach((b) => b.addEventListener('click', () => {
  const grp = b.closest('.ce-group'), k = b.dataset.sub;
  grp.querySelectorAll('.ce-sub__b').forEach((o) => { const on = o === b; o.classList.toggle('is-on', on); o.setAttribute('aria-selected', String(on)); });
  grp.querySelectorAll('.ce-subp').forEach((p) => { p.hidden = p.dataset.sub !== k; });
  if (grp.dataset.g === 'skin') { if (k !== 'blem') Heal.set(false); else if (ed?.maskMode) { ed.showMask(0); syncSkinUI(); } }
  if (grp.dataset.g === 'face' && k !== 'bsub') { BustPin.set(false); LiqBrush.set(null); }
}));
document.querySelectorAll('.ce-reset').forEach((b) => b.addEventListener('click', () => {
  LiqBrush.set(null); BustPin.set(false); targetPerson = 'all'; globalReshape = { ...RESHAPE_DEFAULTS }; perPersonReshape = {}; bustOverrides = {};
  ed.showMask(0); ed.setSkinMaskCfg({ ...DEFAULT_MASK_CFG }); zero(); ed.clearWarp(); ed.setHeals([]); ed.setMkStrokes([]); Crop.set(null); Levels.set(null); Curve.set(null); Blend.set(null);
  People.render(); syncSkinUI(); markSecs(); syncLiq(); Hist.commit();
})); // đặt lại tất cả (vẫn hoàn tác được)
$('.ce-pfoot').addEventListener('click', (e) => { e.target.closest('button')?.blur(); }); // bấm xong thả focus: không còn viền dính quanh nút
// ---------- nút Đặt lại nhóm: chỉ SÁNG khi nhóm đang mở có chỉnh sửa, không có gì thì tối (tắt) ----------
function gDirty(g) {
  if (!imgOn || !g) return false;
  if ([...g.querySelectorAll('input[data-k], input[data-f], input[data-b]')].some((s) => Math.abs(valOf(s) - zeroOf(s)) > 1e-6)) return true;
  const id = g.dataset.g;
  if (id === 'quick') return !!preset;
  if (id === 'skin') return ed.heals.length > 0 || JSON.stringify(ed.getSkinMaskCfg()) !== JSON.stringify(DEFAULT_MASK_CFG);
  if (id === 'face') return ed.hasWarp || JSON.stringify(globalReshape) !== JSON.stringify(RESHAPE_DEFAULTS) || Object.keys(perPersonReshape).length > 0 || Object.keys(bustOverrides).length > 0;
  if (id === 'makeup') return (ed.mkStrokes || []).length > 0;
  if (id === 'curve') return !!Curve.state;
  if (id === 'blend') return !!Blend.cur;
  if (id === 'crop') return !!Crop.rect || !!Crop.geo;
  if (id === 'light' && Levels.state) return true;
  return false;
}
var gRaf = 0;
function syncGSoon() { // gọi được cả lúc khởi động (trước khi curG có): chờ khung hình sau mới đọc
  if (gRaf) return;
  gRaf = requestAnimationFrame(() => { gRaf = 0; const b = $('.ce-greset'); if (!b) return; let d = false; try { d = gDirty(curG); } catch { d = imgOn; } b.disabled = !d; b.classList.toggle('is-dirty', d); });
}
$('.ce-greset').addEventListener('click', () => { // chỉ đưa các thanh của nhóm đang mở về mặc định
  if (curG.dataset.g === 'quick') clearPreset();
  if (curG.dataset.g === 'skin') { ed.showMask(0); ed.setSkinMaskCfg({ ...DEFAULT_MASK_CFG }); Heal.set(false); ed.setHeals([]); panel.querySelectorAll('input[data-bl]').forEach((x) => { x.value = x.defaultValue; }); syncBlem(); }
  if (curG.dataset.g === 'face') { LiqBrush.set(null); BustPin.set(false); targetPerson = 'all'; globalReshape = { ...RESHAPE_DEFAULTS }; perPersonReshape = {}; bustOverrides = {}; ed.clearWarp(); People.render(); }
  if (curG.dataset.g === 'makeup') ed.setMkStrokes([]);
  if (curG.dataset.g === 'curve') Curve.set(null);
  if (curG.dataset.g === 'blend') { Blend.set(null); Curve.setMaster(null); }
  if (curG.dataset.g === 'crop') { Crop.set(null); }
  if (curG.dataset.g === 'light') Levels.set(null);
  curG.querySelectorAll('input[data-k], input[data-f], input[data-b]').forEach((s) => { s.value = zeroOf(s); showVal(s); });
  applyAll(); syncSkinUI(); markSecs(); syncLiq(); Hist.commit(); syncGSoon();
});

// xem ảnh gốc: giữ chuột/ngón tay trên ảnh (xử lý trong khối zoom) hoặc giữ phím \ (như Lightroom)
const peek = (on) => { if (!imgOn) return; ed.showOriginal(on); tag.hidden = !on; };
addEventListener('keydown', (e) => { if (e.key === '\\' && !e.repeat && document.activeElement?.type !== 'text') peek(true); });
addEventListener('keyup', (e) => { if (e.key === '\\') peek(false); });
// phím Y (như Lightroom): bật / tắt so sánh Trước / Sau (nhớ kiểu dùng lần trước) · Shift+Y: đổi thanh kéo ↔ 2 khung — bấm đúng nút "Trước / Sau" nên mọi ràng buộc (đang cắt ảnh…) giữ nguyên
addEventListener('keydown', (e) => {
  if ((e.code !== 'KeyY' && e.key !== 'y' && e.key !== 'Y') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !imgOn || view.hidden) return;
  const t = document.activeElement; if (t && (/^(TEXTAREA|SELECT)$/.test(t.tagName) || t.tagName === 'INPUT' && /^(text|search|number|email|tel|url|password)$/.test(t.type) || t.isContentEditable)) return;
  e.preventDefault(); if (!e.shiftKey) $('.ce-cmpbtn')?.click(); else if (!$('.ce-cmpbtn').disabled) Cmp.swap();
});

// tải ảnh về: 1 ảnh → tải thẳng (JPG chất lượng cao 98% nguyên cỡ); nhiều ảnh → bấm mở danh sách lựa chọn (ảnh đang mở / đã chọn / tất cả)
async function saveOne() {
  say(''); Loading.show('Đang lưu ảnh…'); await Loading.painted();
  const blob = await ed.toBlob('image/jpeg', 0.98).catch(() => null);
  Loading.hide();
  if (!blob) { say('Chưa lưu được ảnh. Bạn thử lại nhé.', true); return; }
  download(blob, `${fileName}-xuanhao.jpg`);
  say('Đã lưu ảnh chất lượng cao (JPG 98%) về máy.');
}
saveBtn.addEventListener('click', () => {
  if (items.length < 2) { saveOne(); return; }
  const open = dlMenu.hidden; dlMenu.hidden = !open; saveBtn.setAttribute('aria-expanded', String(open));
});

// ---------- Ghép ảnh Trước / Sau: rê chuột vào ảnh nào lăn chuột zoom & kéo ảnh đó (cùng 1 ảnh → đồng bộ cả 2; 2 ảnh khác nhau → chỉnh riêng từng ảnh; xuất Master nét cao) ----------
const Collage = (() => {
  const g = $('.ce-group[data-g="collage"]'); if (!g) return null;
  const ov = document.createElement('div'); ov.className = 'ce-co'; ov.hidden = true;
  const cv = document.createElement('canvas'); cv.className = 'ce-co__cv'; ov.append(cv); view.append(ov);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'dblclick', 'contextmenu']) ov.addEventListener(t, (e) => e.stopPropagation());
  ov.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  const S = { mode: 'ba', lay: 'side', ratio: 'auto', gap: 0.25, rad: 0.2, pos: 0.5, knob: 0.55, sz: 0.5, labels: true, tb: 'Trước', ta: 'Sau', at: 'top', bg: '#f1ecff' };
  let cB = null, cA = null, open = false, cellAR = 1, lastCells = []; // cB/cA = ảnh gốc / ảnh đã chỉnh giữ NGUYÊN kích thước thực
  const SD = { b: { c: null, fx: 0.5, fy: 0.5, z: 1 }, a: { c: null, fx: 0.5, fy: 0.5, z: 1 } }; // mỗi ảnh Trước / Sau có độ zoom (z) và vùng cắt (fx, fy) riêng
  const isSamePhoto = () => !SD.b.c && !SD.a.c; // true = cùng 1 ảnh (chỉnh đồng bộ cả 2) · false = 2 ảnh khác nhau (chỉnh riêng từng bên)
  const zValEl = $('.ce-zval');
  const syncZoomReadout = () => {
    if (!open || S.mode !== 'ba' || !zValEl) return;
    const zShow = isSamePhoto() ? SD.a.z : Math.max(SD.b.z, SD.a.z);
    zValEl.textContent = Math.round(zShow * 100) + '%';
  };
  const el = {}; for (const k of ['b', 'a']) { const q = g.querySelector('.ce-co__im[data-side="' + k + '"]'); el[k] = { t: q.querySelector('.ce-co__bt'), reset: q.querySelector('[data-co="reset"]'), file: q.querySelector('input[type=file]') }; }
  const bhint = g.querySelector('.ce-co__bh'), SP = (l) => l === 'split' || l === 'splitv' || l === 'dia1' || l === 'dia2';
  const ctrls = () => [...g.querySelectorAll('[data-co], .ce-co__in, #ce-co-gap, #ce-co-rad, #ce-co-pos, #ce-co-knob, #ce-co-sz, #ce-co-mz')];
  const grab = () => { // chụp ảnh gốc + ảnh đã chỉnh ở ĐÚNG độ phân giải gốc (tối đa 4096px/cạnh — không nén mất chi tiết!)
    const one = (orig) => {
      ed.showOriginal(orig); const k = Math.min(1, 4096 / Math.max(canvas.width, canvas.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(canvas.width * k)); c.height = Math.max(1, Math.round(canvas.height * k));
      const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas, 0, 0, c.width, c.height); return c;
    };
    cB = one(true); cA = one(false); ed.renderNow();
  };
  const rr = (x, X, Y, W, H, r) => { r = Math.max(0, Math.min(r, W / 2, H / 2)); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); };
  const coverGeom = (im, c, zf = 1) => {
    const k = Math.max(c.w / im.width, c.h / im.height) * Math.max(1, zf);
    return { k, sw: c.w / k, sh: c.h / k };
  };
  const cover = (x, im, c, fx = 0.5, fy = 0.5, zf = 1) => {
    const { sw, sh } = coverGeom(im, c, zf);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, c.x, c.y, c.w, c.h);
  };
  const imgOf = (k) => SD[k].c || (k === 'b' ? cB : cA);
  const coverS = (x, k, c) => cover(x, imgOf(k), c, SD[k].fx, SD[k].fy, SD[k].z);
  const canPanSide = (k) => { const im = imgOf(k); return !!im && (SD[k].z > 1.005 || Math.abs(im.width / im.height - cellAR) > 0.02); };
  const drawThumb = () => { // ô nhỏ: cắt đúng theo từng ô trong ảnh ghép, phản ánh đúng zoom & vị trí của từng ảnh
    if (!cA) return; let any = false;
    for (const k of ['b', 'a']) {
      const t = el[k].t, w = 240, h = Math.round(Math.min(400, Math.max(120, w / cellAR))); t.width = w; t.height = h; coverS(t.getContext('2d'), k, { x: 0, y: 0, w, h });
      const diff = canPanSide(k); t.classList.toggle('is-drag', diff); any = any || diff; el[k].reset.hidden = !SD[k].c;
    }
    bhint.hidden = !any;
  };
  const knobR = (c) => Math.max(8, Math.min(c.w, c.h) * 0.045 * S.knob); // bán kính núm kéo (xem trong ảnh ghép)
  const splitLine = (c) => { // vùng ảnh Sau (poly), 2 đầu đường chia, tâm núm và góc xoay núm
    const big = c.w + c.h;
    if (S.lay === 'splitv') { const ly = c.y + S.pos * c.h; return { poly: [[c.x - 1, ly], [c.x + c.w + 1, ly], [c.x + c.w + 1, c.y + c.h + 1], [c.x - 1, c.y + c.h + 1]], p1: [c.x, ly], p2: [c.x + c.w, ly], mx: c.x + c.w / 2, my: ly, ang: Math.PI / 2 }; }
    const lx = c.x + S.pos * c.w, s = S.lay === 'dia1' ? c.w / 2 : S.lay === 'dia2' ? -c.w / 2 : 0; // chéo đúng góc-góc: ở giữa, đường đi qua 2 góc đối diện của khung
    return { poly: [[lx + s, c.y - 1], [c.x + c.w + big, c.y - 1], [c.x + c.w + big, c.y + c.h + 1], [lx - s, c.y + c.h + 1]], p1: [lx + s, c.y], p2: [lx - s, c.y + c.h], mx: lx, my: c.y + c.h / 2, ang: Math.atan2(2 * s, c.h) };
  };
  const FONT = "'Manrope Variable', 'Manrope', sans-serif";
  const ensureFont = () => (document.fonts?.load ? Promise.all([document.fonts.load("800 24px 'Manrope Variable'", 'TRƯỚC SAU Trước Sau ẤẮỀỆỚỰ'), document.fonts.load("500 24px 'Manrope Variable'", 'TRƯỚC SAU Trước Sau ẤẮỀỆỚỰ'), document.fonts.load("700 24px 'Manrope Variable'", 'TRƯỚC SAU')]).catch(() => {}) : Promise.resolve());
  const pill = (x, text, X0, Y, fs, hot, align) => { // nhãn nền mặt cắt pha lê (core/glowtag.js)
    const { w } = tagSize(text, fs, hot);
    drawTag(x, text, align === 'r' ? X0 - w : X0, Y + fs * 1.15, fs, hot);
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
    if (c === cv) { cellAR = cells[0].w / cells[0].h; lastCells = cells; }
    if (SP(S.lay)) { // đường chia + núm kéo: cùng kiểu thanh so sánh Trước/Sau trong app (nét kem + quầng vàng, núm tối viền kem, 2 mũi tên), xoay theo hướng đường
      const c1 = cells[0], L = splitLine(c1), r = knobR(c1), u = r / 20; // u = 1px của núm 40px trong app
      x.save(); x.beginPath(); rr(x, c1.x, c1.y, c1.w, c1.h, S.rad * 0.12 * Math.min(c1.w, c1.h)); x.clip();
      const dx = L.p2[0] - L.p1[0], dy = L.p2[1] - L.p1[1], dl = Math.hypot(dx, dy) || 1, ex = (dx / dl) * r, ey = (dy / dl) * r;
      x.lineCap = 'butt'; x.beginPath(); x.moveTo(L.p1[0] - ex, L.p1[1] - ey); x.lineTo(L.p2[0] + ex, L.p2[1] + ey);
      x.strokeStyle = 'rgba(18,13,9,.5)'; x.lineWidth = 4 * u; x.stroke(); // viền tối mảnh
      x.shadowColor = 'rgba(255,214,140,.7)'; x.shadowBlur = 16 * u; x.strokeStyle = '#f1ecff'; x.lineWidth = 2 * u; x.stroke(); x.shadowColor = 'transparent'; // nét kem + quầng vàng
      x.translate(L.mx, L.my); x.rotate(L.ang);
      x.shadowColor = 'rgba(255,214,140,.65)'; x.shadowBlur = 18 * u; x.beginPath(); x.arc(0, 0, r, 0, 6.2832); x.fillStyle = 'rgba(18,13,9,.82)'; x.fill(); x.shadowColor = 'transparent';
      x.lineWidth = 2 * u; x.strokeStyle = '#f1ecff'; x.stroke(); // viền kem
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
  const coverZ = (x, cell, c) => {
    const f = mfit(c, cell), ox = (cell.fx - 0.5) * (f.dw - f.bw), oy = (cell.fy - 0.5) * (f.dh - f.bh);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.translate(c.x + c.w / 2, c.y + c.h / 2); x.rotate(cell.rot || 0); x.drawImage(cell.c, -f.dw / 2 - ox, -f.dh / 2 - oy, f.dw, f.dh);
  };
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
    M.rects = mcompose(cv, 2000, true); mpanel();
  };
  const toCanvas = async (f) => {
    const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 4096 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bm, 0, 0, c.width, c.height); bm.close?.(); return c;
  };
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
    say(''); Loading.show('Đang lưu ảnh ghép…'); Loading.painted().then(() => {
    const out = document.createElement('canvas'); mcompose(out, 4096, false);
    out.toBlob((blob) => { Loading.hide(); if (!blob) { say('Chưa lưu được ảnh ghép. Bạn thử lại nhé.', true); return; } download(blob, `${fileName}-ghep.${png ? 'png' : 'jpg'}`); say(`Đã lưu ảnh ghép chuẩn nét (${out.width}×${out.height}px) về máy.`); }, png ? 'image/png' : 'image/jpeg', 0.98);
    });
  };
  let sdrag = false, baDrag = null; // kéo đường chia hoặc kéo di chuyển từng ảnh trong chế độ Trước / Sau
  const inPoly = (p, poly) => { let o = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p.y) !== (b[1] > p.y) && p.x < (b[0] - a[0]) * (p.y - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
  const hitSide = (p) => {
    if (!lastCells.length) return null;
    if (SP(S.lay)) {
      const c = lastCells[0];
      if (p.x < c.x || p.x > c.x + c.w || p.y < c.y || p.y > c.y + c.h) return null;
      return { side: inPoly(p, splitLine(c).poly) ? 'a' : 'b', cell: c };
    }
    const i = lastCells.findIndex((c) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    return i < 0 ? null : { side: i ? 'a' : 'b', cell: lastCells[i] };
  };
  const zoomSideAt = (side, cell, u, v, factor) => {
    const im = imgOf(side); if (!im || !cell) return;
    const z0 = SD[side].z, z1 = Math.min(5, Math.max(1, z0 * factor));
    const g0 = coverGeom(im, cell, z0), g1 = coverGeom(im, cell, z1);
    // Giữ nguyên điểm ảnh dưới con trỏ chuột (u, v) khi phóng to / thu nhỏ!
    const ix = (im.width - g0.sw) * SD[side].fx + u * g0.sw;
    const iy = (im.height - g0.sh) * SD[side].fy + v * g0.sh;
    const ox1 = im.width - g1.sw, oy1 = im.height - g1.sh;
    const fx1 = ox1 > 0.5 ? Math.min(1, Math.max(0, (ix - u * g1.sw) / ox1)) : 0.5;
    const fy1 = oy1 > 0.5 ? Math.min(1, Math.max(0, (iy - v * g1.sh) / oy1)) : 0.5;
    SD[side].z = z1 <= 1.005 ? 1 : z1;
    SD[side].fx = fx1; SD[side].fy = fy1;
    if (isSamePhoto()) {
      const other = side === 'b' ? 'a' : 'b';
      SD[other].z = SD[side].z; SD[other].fx = fx1; SD[other].fy = fy1;
    }
    draw();
  };
  const nearLine = (p) => { if (S.mode !== 'ba' || !SP(S.lay) || !lastCells[0]) return false; const c = lastCells[0], L = splitLine(c), r = knobR(c) * 1.7, [ax, ay] = L.p1, [bx, by] = L.p2, vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p.x - (ax + t * vx), p.y - (ay + t * vy)) <= r; };
  const setPosAt = (e) => { const p = mpt(e), c = lastCells[0]; S.pos = Math.min(0.9, Math.max(0.1, S.lay === 'splitv' ? (p.y - c.y) / c.h : (p.x - c.x) / c.w)); const sl = g.querySelector('#ce-co-pos'); sl.value = S.pos; sl.parentElement.querySelector('output').textContent = Math.round(S.pos * 100); paint(sl); draw(); };
  cv.addEventListener('wheel', (e) => {
    if (!open || S.mode !== 'ba') return;
    const p = mpt(e), hit = hitSide(p); if (!hit) return;
    e.preventDefault(); e.stopPropagation();
    const d = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
    const factor = Math.exp(-d * (e.ctrlKey || e.metaKey ? 0.01 : 0.0022));
    const u = Math.min(1, Math.max(0, (p.x - hit.cell.x) / Math.max(1, hit.cell.w)));
    const v = Math.min(1, Math.max(0, (p.y - hit.cell.y) / Math.max(1, hit.cell.h)));
    zoomSideAt(hit.side, hit.cell, u, v, factor);
  }, { passive: false });
  cv.addEventListener('pointerdown', (e) => {
    if (!open || S.mode !== 'ba' || e.button !== 0) return;
    const p = mpt(e);
    if (nearLine(p)) { sdrag = true; cv.setPointerCapture(e.pointerId); setPosAt(e); return; }
    const hit = hitSide(p);
    if (hit && canPanSide(hit.side)) {
      baDrag = { side: hit.side, cell: hit.cell, x: e.clientX, y: e.clientY };
      cv.setPointerCapture(e.pointerId);
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!open || S.mode !== 'ba') return;
    if (sdrag) { setPosAt(e); return; }
    if (baDrag) {
      const { side, cell } = baDrag, im = imgOf(side); if (!im) return;
      const rect = cv.getBoundingClientRect(), sc = cv.width / Math.max(1, rect.width);
      const dx = (e.clientX - baDrag.x) * sc, dy = (e.clientY - baDrag.y) * sc;
      const g0 = coverGeom(im, cell, SD[side].z), ox = im.width - g0.sw, oy = im.height - g0.sh;
      if (ox > 0.5) SD[side].fx = Math.min(1, Math.max(0, SD[side].fx - (dx / g0.k) / ox));
      if (oy > 0.5) SD[side].fy = Math.min(1, Math.max(0, SD[side].fy - (dy / g0.k) / oy));
      if (isSamePhoto()) {
        const other = side === 'b' ? 'a' : 'b';
        SD[other].fx = SD[side].fx; SD[other].fy = SD[side].fy;
      }
      baDrag.x = e.clientX; baDrag.y = e.clientY;
      draw(); return;
    }
    // Con trỏ trực quan khi rê chuột qua đường chia hoặc từng ảnh
    const p = mpt(e), onLine = nearLine(p), hit = onLine ? null : hitSide(p);
    cv.classList.toggle('is-split', onLine && S.lay !== 'splitv');
    cv.classList.toggle('is-splitv', onLine && S.lay === 'splitv');
    cv.classList.toggle('is-pan', !onLine && !!hit && canPanSide(hit.side));
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, () => { sdrag = false; baDrag = null; });
  cv.addEventListener('dblclick', (e) => { // Trước/Sau: bấm đúp để đưa ảnh đó về 100% vừa ô (cùng 1 ảnh thì đặt lại cả 2); Nhiều ảnh: đổi ảnh ô
    if (!open) return;
    const p = mpt(e);
    if (S.mode === 'multi') { const i = M.rects.findIndex((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h); if (i < 0) return; pickIdx = i; M.sel = i; mone.click(); return; }
    const hit = hitSide(p); if (!hit) return;
    if (SD[hit.side].z > 1.01 || Math.abs(SD[hit.side].fx - 0.5) > 0.01 || Math.abs(SD[hit.side].fy - 0.5) > 0.01) {
      SD[hit.side].z = 1; SD[hit.side].fx = 0.5; SD[hit.side].fy = 0.5;
      if (isSamePhoto()) { const o = hit.side === 'b' ? 'a' : 'b'; SD[o].z = 1; SD[o].fx = 0.5; SD[o].fy = 0.5; }
      draw();
    } else {
      zoomSideAt(hit.side, hit.cell, (p.x - hit.cell.x) / Math.max(1, hit.cell.w), (p.y - hit.cell.y) / Math.max(1, hit.cell.h), 2.0);
    }
  });
  const setMode = (v) => {
    S.mode = v; mark('mode', v); g.querySelectorAll('.ce-co__ba').forEach((e) => { e.hidden = v !== 'ba'; }); g.querySelector('.ce-co__mm').hidden = v !== 'multi'; cv.classList.toggle('is-multi', v === 'multi'); M.swap = false;
    if (v === 'multi') { buildTpl(); say('Ghép nhiều ảnh: bấm vào ô để thêm ảnh, kéo ảnh trong ô để chọn phần giữ lại.'); }
    draw();
  };
  buildTpl();
  const draw = () => { if (!cA) return; if (S.mode === 'multi') mdraw(); else { compose(cv, Math.min(2200, Math.max(1600, Math.round(natLong())))); drawThumb(); syncZoomReadout(); } };
  coReset = () => { M.init = false; if (M.cells[0].auto) { M.cells[0].c = null; M.cells[0].auto = false; } for (const k of ['b', 'a']) { SD[k].c = null; SD[k].fx = SD[k].fy = 0.5; SD[k].z = 1; } if (open) draw(); else { el.b.reset.hidden = true; el.a.reset.hidden = true; } };
  const mark = (sel, v) => g.querySelectorAll('[data-co="' + sel + '"]').forEach((b) => { const on = b.dataset.v === String(v); b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on)); });
  g.addEventListener('click', (e) => {
    const b = e.target.closest('[data-co]'); if (!b || b.disabled) return; const k = b.dataset.co, v = b.dataset.v;
    if (k === 'lay') { S.lay = v; mark('lay', v); g.querySelectorAll('.ce-co__pos').forEach((e) => { e.hidden = !SP(v); }); draw(); }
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
    else if (k === 'reset') {
      SD[v].c = null; SD[v].fx = SD[v].fy = 0.5; SD[v].z = 1;
      if (isSamePhoto()) { const o = v === 'b' ? 'a' : 'b'; SD[o].fx = SD[o].fy = 0.5; SD[o].z = 1; }
      draw(); say(v === 'b' ? 'Đã quay về ảnh gốc làm ảnh Trước.' : 'Đã quay về ảnh đã chỉnh làm ảnh Sau.');
    }
    else if (k === 'dl') {
      if (S.mode === 'multi') { mdl(v === 'png'); return; }
      if (!cA) return; say(''); Loading.show('Đang lưu ảnh ghép…'); ensureFont().then(Loading.painted).then(() => {
        if (!cA) { Loading.hide(); return; }
        const out = document.createElement('canvas'), png = v === 'png';
        const outLong = S.ratio === 'auto' ? Math.min(6000, Math.round(natLong())) : Math.min(4800, Math.max(3600, Math.round(natLong())));
        compose(out, outLong);
        out.toBlob((blob) => { Loading.hide(); if (!blob) { say('Chưa lưu được ảnh ghép. Bạn thử lại nhé.', true); return; } download(blob, `${fileName}-truoc-sau.${png ? 'png' : 'jpg'}`); say(`Đã lưu ảnh Trước / Sau chuẩn nét (${out.width}×${out.height}px) về máy.`); }, png ? 'image/png' : 'image/jpeg', 0.98);
      });
    }
  });
  for (const k of ['b', 'a']) {
    el[k].file.addEventListener('change', async () => { // đổi ảnh: giữ tới 4096px chất lượng cao, tự tách điều khiển riêng từng ảnh!
      const f = el[k].file.files?.[0]; el[k].file.value = ''; if (!f || !cA) return;
      try {
        const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }), kk = Math.min(1, 4096 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bm.width * kk)); c.height = Math.max(1, Math.round(bm.height * kk));
        const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bm, 0, 0, c.width, c.height); bm.close?.(); SD[k].c = c; SD[k].fx = SD[k].fy = 0.5; SD[k].z = 1; draw();
        say('Đã đổi ' + (k === 'b' ? 'ảnh Trước' : 'ảnh Sau') + '. Rê chuột vào từng ảnh lăn chuột để phóng to và kéo chỉnh riêng.');
      } catch { say('Không mở được ảnh này. Bạn thử ảnh khác nhé.', true); }
    });
    let drag = null; const t = el[k].t; // kéo & lăn chuột trên ô nhỏ cũng chỉnh đồng bộ (1 ảnh) hoặc riêng lẻ (2 ảnh)!
    t.addEventListener('wheel', (e) => {
      if (!open || S.mode !== 'ba') return;
      e.preventDefault(); e.stopPropagation();
      const d = Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
      const factor = Math.exp(-d * 0.0022), r = t.getBoundingClientRect();
      const u = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))), v = Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height)));
      const cell = SP(S.lay) ? lastCells[0] : lastCells[k === 'b' ? 0 : 1];
      if (cell) zoomSideAt(k, cell, u, v, factor);
    }, { passive: false });
    t.addEventListener('pointerdown', (e) => { if (!t.classList.contains('is-drag')) return; drag = { x: e.clientX, y: e.clientY }; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', (e) => {
      if (!drag) return; const im = imgOf(k), r = t.getBoundingClientRect(), sc = Math.max(r.width / im.width, r.height / im.height) * Math.max(1, SD[k].z), ox = im.width * sc - r.width, oy = im.height * sc - r.height;
      if (ox > 1) { const nx = Math.min(1, Math.max(0, SD[k].fx - (e.clientX - drag.x) / ox)); SD[k].fx = nx; if (isSamePhoto()) SD[k === 'b' ? 'a' : 'b'].fx = nx; }
      if (oy > 1) { const ny = Math.min(1, Math.max(0, SD[k].fy - (e.clientY - drag.y) / oy)); SD[k].fy = ny; if (isSamePhoto()) SD[k === 'b' ? 'a' : 'b'].fy = ny; }
      drag = { x: e.clientX, y: e.clientY }; draw();
    });
    for (const ev of ['pointerup', 'pointercancel']) t.addEventListener(ev, () => { drag = null; });
  }
  g.querySelector('[data-co="bgc"]').addEventListener('input', (e) => { // màu nền tuỳ chọn
    S.bg = e.target.value; mark('bg', ''); const pk = e.target.parentElement; pk.style.setProperty('--c', S.bg); pk.classList.add('is-custom', 'is-on'); draw();
  });
  const sl = (id, key) => { const s = g.querySelector('#' + id), o = s.parentElement.querySelector('output'); s.addEventListener('input', () => { S[key] = +s.value; o.textContent = Math.round(S[key] * 100); paint(s); draw(); }); paint(s); };
  sl('ce-co-gap', 'gap'); sl('ce-co-rad', 'rad'); sl('ce-co-pos', 'pos'); sl('ce-co-knob', 'knob'); sl('ce-co-sz', 'sz');
  g.querySelector('#ce-co-tb').addEventListener('input', (e) => { S.tb = e.target.value.trim(); draw(); });
  g.querySelector('#ce-co-ta').addEventListener('input', (e) => { S.ta = e.target.value.trim(); draw(); });
  groupHooks.push((gg) => {
    const act = gg === g && imgOn;
    if (act && !open) { grab(); open = true; ov.hidden = false; view.classList.add('is-collage'); ctrls().forEach((b) => { b.disabled = false; }); draw(); ensureFont().then(() => { if (open) draw(); }); say('Trước / Sau: rê chuột vào ảnh rồi lăn chuột để phóng to, kéo qua lại để canh khung.'); }
    else if (!act && open) { open = false; ov.hidden = true; view.classList.remove('is-collage'); cA = cB = null; ctrls().forEach((b) => { b.disabled = !imgOn; }); Z.fit(); }
    else if (!act) ctrls().forEach((b) => { b.disabled = !imgOn; });
  });
  const zoomCmd = (k) => {
    if (!open || S.mode !== 'ba' || !lastCells[0]) return;
    if (k === 'fit') {
      for (const s of ['b', 'a']) { SD[s].z = 1; SD[s].fx = 0.5; SD[s].fy = 0.5; }
      draw(); return;
    }
    const factor = k === 'in' ? 1.35 : 1 / 1.35;
    if (isSamePhoto()) zoomSideAt('a', lastCells[0], 0.5, 0.5, factor);
    else { zoomSideAt('b', lastCells[0], 0.5, 0.5, factor); zoomSideAt('a', lastCells[1] || lastCells[0], 0.5, 0.5, factor); }
  };
  return { get open() { return open; }, zoomCmd };
})();

// ---------- Nền "phép thuật": sao lấp lánh trôi lên rất chậm, thỉnh thoảng một vệt sao băng ----------
(() => {
  const cv = $('.ce-stars'); if (!cv) return;
  const cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['240,236,255', '240,236,255', '240,236,255', '190,150,255', '170,214,255', '255,190,240'];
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
      g.addColorStop(0, 'rgba(170,130,255,0)'); g.addColorStop(1, `rgba(240,232,255,${al})`);
      cx.strokeStyle = g; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(x - len, y - len * 0.42); cx.lineTo(x, y); cx.stroke();
      if (k >= 1) shoot = null;
    }
  };
  const loop = (t) => { if (app.classList.contains('is-edit') || document.hidden) { setTimeout(() => requestAnimationFrame(loop), 500); return; } draw(t); requestAnimationFrame(loop); }; // trong khung chỉnh nền trung tính, sao nghỉ (không gọi khung hình)
  init(); addEventListener('resize', () => { init(); if (calm) draw(0); });
  if (calm) draw(0); else requestAnimationFrame(loop);
})();
initTour(app, shell.curtainOpened); // lời chào + tour hướng dẫn (lần đầu) · nút "Hướng dẫn" xem lại

// thanh Glow trên cùng (giống trang Miracle Glow, 6.12): đầu trang trong suốt, kéo xuống hiện dải nền; nút "Chọn ảnh" mở hộp chọn ảnh
{ const bar = document.querySelector('.glw-bar'); if (bar) {
  const f = () => bar.classList.toggle('is-scrolled', scrollY > 24); addEventListener('scroll', f, { passive: true }); f();
  bar.querySelector('[data-pick]')?.addEventListener('click', () => document.getElementById('ce-file')?.click());
} }
