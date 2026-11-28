// Trang Giao ảnh cho khách: lưới ảnh nhỏ → bấm ♥ chọn → ghi chú → Gửi. Dữ liệu: <script id="gl-data"> (templates/giao-anh.php).
// Khung xem ảnh lớn dùng lại core/pfbox.js. Lưu nháp tự động qua REST (inc/gallery.php) + localStorage dự phòng.
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/pfbox.css';
import './styles/portfolio.css';
import './styles/album.css';
import './styles/giao-anh.css';
import { initPfShell } from './core/pfshell.js';
import { justify } from './core/justify.js';
import { createPfbox } from './core/pfbox.js';

const { gsap, ScrollTrigger, lenis, reduced, tint, curtainOpened } = initPfShell();
let D;
try { D = JSON.parse(document.getElementById('gl-data').textContent); } catch (e) { D = null; }
if (!D) throw new Error('gl-data hỏng'); // trang vẫn xem được ảnh, chỉ không chọn được
const items = D.photos;
// ---------- nền ánh màu theo ảnh: mặc định màu ảnh bìa, rê/chọn ảnh nào thì ửng màu ảnh đó ----------
const coverItem = items.find((p) => p.n === D.cover) || items[0];
const baseTint = () => coverItem && tint([coverItem]);
baseTint();

// ---------- bìa: ảnh mờ → lấy nét, khung AF vuông khoá vào, rồi tên khách hiện ----------
const hero = document.querySelector('.gl-hero');
const heroImg = hero?.querySelector('.gl-hero__media img');
const af = hero?.querySelector('.gl-hero__af');
const heroText = hero ? [...hero.querySelectorAll('.gl-hero__text > *'), hero.querySelector('.gl-hero__down')].filter(Boolean) : [];
if (hero && !reduced) {
  // đặt trạng thái "chưa chạy" NGAY (màn tách logo đang che) để không lộ chữ trước khi hiệu ứng chạy
  gsap.set(heroText, { opacity: 0, y: 24 });
  if (heroImg) gsap.set(heroImg, { scale: 1.14, filter: 'blur(14px) brightness(1.25)' });
  curtainOpened.then(() => {
    const tl = gsap.timeline();
    if (heroImg) tl.to(heroImg, { scale: 1.03, filter: 'blur(0px) brightness(1)', duration: 1.8, ease: 'power3.out', clearProps: 'filter' }, 0)
      .to(heroImg, { scale: 1, duration: 10, ease: 'none' }, 1.8);
    if (af) tl.fromTo(af, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' }, 0.25)
      .add(() => af.classList.add('is-lock'), 1.1)
      .to(af, { opacity: 0, scale: 0.92, duration: 0.5, ease: 'power2.in' }, 1.9);
    tl.to(heroText, { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 1.2);
  });
}

// ---------- trạng thái chọn ----------
const LS = 'xh-gal-' + D.token;
const has = new Set(items.map((p) => p.n));
// chỉ giữ ảnh còn trong bộ (anh có thể đã gỡ/đổi tên ảnh sau khi khách chọn)
const picks = new Map(Object.entries(D.picks || {}).filter(([k]) => has.has(k)));
let pendingLocal = false;
try { // nháp trên máy chưa kịp gửi lên (mất mạng giữa chừng) thắng bản cũ trên máy chủ, rồi đẩy lên ngay
  const ls = JSON.parse(localStorage.getItem(LS) || 'null');
  if (ls && ls.dirty) { picks.clear(); Object.entries(ls.picks).forEach(([k, v]) => has.has(k) && picks.set(k, v)); pendingLocal = true; }
} catch (e) { /* bỏ qua */ }

const grid = document.querySelector('.gl-grid');
const els = grid ? [...grid.querySelectorAll('.gl-item')] : [];
els.forEach((el) => el.insertAdjacentHTML('beforeend', '<span class="gl-mark" aria-hidden="true"></span>')); // ô tròn đánh dấu (chế độ chọn nhiều)
const mainBar = document.querySelector('.gl-main');
const selBar = document.querySelector('.gl-sel');
const countEl = mainBar.querySelector('.gl-bar__count b');
const stateEl = mainBar.querySelector('.gl-bar__state');
const sendBtn = mainBar.querySelector('.gl-bar__send');
const doneEl = document.querySelector('.gl-done');

// thông báo ngắn; có `undo` thì kèm nút Hoàn tác (để lâu hơn)
const toast = (msg, undo) => {
  let t = document.querySelector('.gl-toast');
  if (!t) { t = document.createElement('div'); t.className = 'gl-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = '';
  t.append(Object.assign(document.createElement('span'), { className: 'gl-toast__msg', textContent: msg })); // dấu xuống dòng trong msg = ngắt dòng có chủ đích (sau dấu phẩy/chấm)
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'gl-toast__undo', textContent: 'Hoàn tác' });
    b.addEventListener('click', () => { t.classList.remove('is-on', 'has-btn'); undo(); });
    t.append(b);
  }
  t.classList.toggle('has-btn', !!undo);
  t.classList.add('is-on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('is-on', 'has-btn'), undo ? 6000 : 2600);
};

const overEl = mainBar.querySelector('.gl-bar__over');
const filterBtn = mainBar.querySelector('.gl-bar__filter');
let filterOn = false; // true = lưới chỉ hiện ảnh đã chọn

function paint() {
  countEl.textContent = picks.size;
  const over = D.quota ? Math.max(0, picks.size - D.quota) : 0;
  overEl.hidden = !over; overEl.textContent = over ? ` · ${over} ảnh ngoài gói` : '';
  filterBtn.disabled = picks.size === 0 && !filterOn;
  filterBtn.style.opacity = filterBtn.disabled ? '.5' : '';
  els.forEach((el, i) => {
    const on = picks.has(items[i].n);
    el.classList.toggle('is-picked', on);
    const h = el.querySelector('.gl-heart');
    h.classList.toggle('is-on', on); h.setAttribute('aria-pressed', String(on));
  });
  sendBtn.disabled = picks.size === 0;
  sendBtn.style.opacity = picks.size === 0 ? '.5' : '';
}

// ---------- lưu nháp ----------
let saveT, saving = Promise.resolve();
const post = (path, body) => fetch(D.api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.message || 'Lỗi'), { status: r.status }); return j; });
const keep = (dirty) => { try { localStorage.setItem(LS, JSON.stringify({ dirty, picks: Object.fromEntries(picks) })); } catch (e) { /* bỏ qua */ } };
function save(now = false) {
  keep(1);
  stateEl.textContent = 'Đang lưu…';
  clearTimeout(saveT);
  // trả true/false: lưu được hay không (bấm Gửi phải biết để không báo "Đã gửi" khi máy chủ chưa có danh sách mới)
  const run = () => (saving = saving.then(() => post('picks', { picks: Object.fromEntries(picks) })
    .then((j) => { stateEl.textContent = 'Đã lưu ✓'; keep(0); if (j.changed) { D.submitted = false; showDone(); } return true; })
    .catch(() => { stateEl.textContent = 'Chưa lưu được, đang giữ trên máy bạn'; return false; })));
  if (now) return run();
  saveT = setTimeout(run, 800);
}

// hiệu ứng khi chọn: ảnh chớp như màn trập + khung AF vuông khoá vào + tim nảy
function snap(el, heart) {
  if (heart) { heart.classList.remove('is-pop'); void heart.offsetWidth; heart.classList.add('is-pop'); }
  if (reduced || !el) return;
  const s = document.createElement('span');
  s.className = 'gl-snap'; s.innerHTML = '<i></i><i></i><i></i><i></i>';
  el.append(s); setTimeout(() => s.remove(), 800);
}

function toggle(name) {
  if (picks.has(name)) picks.delete(name);
  else {
    picks.set(name, '');
    const i = items.findIndex((p) => p.n === name);
    if (i > -1) { snap(els[i], els[i].querySelector('.gl-heart')); tint([items[i]]); }
    // giới hạn mềm: vẫn cho chọn, chỉ nhắc 1 lần khi vừa vượt gói
    if (D.quota && picks.size === D.quota + 1) toast(`Bạn đã chọn quá ${D.quota} ảnh của gói.
Ảnh ngoài gói Hào sẽ báo phí riêng nhé.`);
  }
  paint(); save();
  if (filterOn) applyFilter(); // đang xem ảnh đã chọn mà bỏ tim → ảnh đó rời khỏi lưới
  return true;
}

// ---------- lưới xếp khít ----------
const R = Math.round;
function layout() {
  if (!grid || !els.length) return;
  const vis = els.filter((e) => !e.hidden);
  const W = grid.clientWidth, H = W < 768 ? 200 : 300, gap = W < 600 ? 4 : 8;
  const { boxes, height } = justify(vis.map((e) => +e.dataset.w / +e.dataset.h || 1.5), W, H, gap);
  grid.style.height = R(height) + 'px';
  vis.forEach((el, i) => gsap.set(el, { x: R(boxes[i].x), y: R(boxes[i].y), width: R(boxes[i].w), height: R(boxes[i].h) }));
}

// ---------- lọc: xem lại ảnh đã chọn ----------
function applyFilter() {
  if (filterOn && picks.size === 0) filterOn = false; // bỏ hết tim → tự về xem tất cả
  els.forEach((el, i) => { el.hidden = filterOn && !picks.has(items[i].n); });
  filterBtn.setAttribute('aria-pressed', String(filterOn));
  filterBtn.classList.toggle('is-on', filterOn);
  filterBtn.querySelector('i').textContent = filterOn ? 'Xem tất cả ảnh' : 'Xem ảnh đã chọn';
  layout(); ScrollTrigger.refresh(); paint();
}
filterBtn.addEventListener('click', () => {
  if (!grid) return;
  filterOn = !filterOn; applyFilter();
  const top = grid.getBoundingClientRect().top + scrollY - 90;
  if (scrollY > top) lenis ? lenis.scrollTo(top, { duration: 0.8 }) : scrollTo({ top, behavior: 'smooth' });
});
const visibleItems = () => els.map((e, i) => (e.hidden ? null : items[i])).filter(Boolean);
if (grid) { grid.classList.add('is-js'); layout(); }
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); ScrollTrigger.refresh(); }, 150); });

// ---------- khung xem ảnh lớn (dùng lại pfbox) ----------
const lb = document.querySelector('.pfbox');
const pickBtn = lb.querySelector('.gl-pick');
const note = lb.querySelector('.gl-note');
let cur = null;
function syncPick() {
  const on = picks.has(cur);
  pickBtn.classList.toggle('is-on', on); pickBtn.setAttribute('aria-pressed', String(on));
  pickBtn.querySelector('i').textContent = on ? 'Đã chọn' : 'Chọn';
  note.disabled = !on; note.value = on ? picks.get(cur) : '';
  note.placeholder = on ? 'Ghi chú cho tấm này (không bắt buộc)' : 'Bấm Chọn rồi ghi chú nếu cần';
}
const box = createPfbox(gsap, { reduced, lenis, onSet(d) { cur = d.n; syncPick(); } });
pickBtn.addEventListener('click', () => { if (cur) { toggle(cur); syncPick(); if (picks.has(cur)) snap(null, pickBtn); } });

// rê chuột lên ảnh (máy tính): nền ửng màu ảnh đó + quầng sáng quanh ảnh như trang album
if (grid && matchMedia('(hover: hover)').matches) {
  const glow = document.createElement('span');
  glow.className = 'pf-glow';
  grid.append(glow);
  let hoverT;
  grid.addEventListener('pointerover', (e) => {
    const it = e.target.closest('.gl-item'); if (!it) return;
    const P = 36, first = !glow.classList.contains('is-on');
    glow.style.backgroundImage = `url(${items[+it.dataset.i].src})`;
    gsap.to(glow, { x: gsap.getProperty(it, 'x') - P, y: gsap.getProperty(it, 'y') - P, width: it.offsetWidth + P * 2, height: it.offsetHeight + P * 2, duration: first ? 0 : 0.45, ease: 'power3.out', overwrite: true });
    glow.classList.add('is-on');
    clearTimeout(hoverT); hoverT = setTimeout(() => tint([items[+it.dataset.i]]), 150);
  });
  grid.addEventListener('pointerleave', () => { glow.classList.remove('is-on'); clearTimeout(hoverT); hoverT = setTimeout(baseTint, 400); });
}
note.addEventListener('input', () => { if (cur && picks.has(cur)) { picks.set(cur, note.value); save(); } });
note.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); // gõ chữ không bị phím ← → của khung xem bắt

// ---------- chọn nhiều: đánh dấu nhiều ảnh rồi Thích / Bỏ thích một lần ----------
// vào chế độ: nút "Chọn nhiều ảnh", giữ lâu 1 ảnh (điện thoại), hoặc Shift + bấm (máy tính). Không có "Chọn tất cả" (anh dặn).
let multi = false, anchor = -1, skipClick = false;
const marks = new Set(); // chỉ số ảnh đang đánh dấu
const selN = selBar.querySelector('.gl-sel__n');
const selLike = selBar.querySelector('.gl-sel__like');
const selUnlike = selBar.querySelector('.gl-sel__unlike');
const selClear = selBar.querySelector('.gl-sel__clear');
function paintMarks() {
  els.forEach((el, i) => el.classList.toggle('is-marked', marks.has(i)));
  selN.textContent = marks.size;
  const none = marks.size === 0;
  [selLike, selUnlike].forEach((b) => { b.disabled = none; b.style.opacity = none ? '.45' : ''; });
  selClear.disabled = picks.size === 0; selClear.style.opacity = picks.size === 0 ? '.45' : '';
}
function setMulti(v) {
  multi = v; if (!v) { marks.clear(); anchor = -1; }
  grid?.classList.toggle('is-multi', v);
  selBar.hidden = !v; mainBar.hidden = v;
  paintMarks();
}
function mark(i, shift) {
  if (shift && anchor > -1) { // Shift: đánh dấu cả dãy (theo thứ tự đang hiện trên lưới)
    const vis = els.map((e, k) => (e.hidden ? -1 : k)).filter((k) => k > -1);
    const a = vis.indexOf(anchor), b = vis.indexOf(i);
    vis.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((k) => marks.add(k));
  } else marks.has(i) ? marks.delete(i) : marks.add(i);
  anchor = i; paintMarks();
}
document.querySelector('.gl-multi')?.addEventListener('click', () => {
  setMulti(true);
  toast('Chạm từng ảnh,\nhoặc vuốt ngang để đánh dấu nhanh.');
});
selBar.querySelector('.gl-sel__done').addEventListener('click', () => setMulti(false));
selLike.addEventListener('click', () => {
  const add = [...marks].filter((i) => !picks.has(items[i].n));
  const before = picks.size;
  add.forEach((i, k) => { picks.set(items[i].n, ''); if (k < 12) snap(els[i], els[i].querySelector('.gl-heart')); });
  if (add.length) tint([items[add[0]]]);
  if (D.quota && before <= D.quota && picks.size > D.quota) toast(`Bạn đã chọn quá ${D.quota} ảnh của gói.
Ảnh ngoài gói Hào sẽ báo phí riêng nhé.`);
  else toast(`Đã thích thêm ${add.length} ảnh`);
  paint(); save(); setMulti(false); if (filterOn) applyFilter();
});
selUnlike.addEventListener('click', () => {
  const del = [...marks].filter((i) => picks.has(items[i].n));
  const old = new Map(picks);
  del.forEach((i) => picks.delete(items[i].n));
  paint(); save(); setMulti(false); if (filterOn) applyFilter();
  toast(`Đã bỏ thích ${del.length} ảnh`, del.length ? () => restore(old) : null);
});
function restore(old) { picks.clear(); old.forEach((v, k) => picks.set(k, v)); paint(); save(); if (filterOn) applyFilter(); toast('Đã khôi phục'); }
selClear.addEventListener('click', () => {
  const old = new Map(picks), n = picks.size;
  picks.clear(); paint(); save(); setMulti(false); if (filterOn) applyFilter();
  toast(`Đã bỏ hết ${n} tim`, () => restore(old));
});
// ---------- vuốt / kéo để đánh dấu cả dãy (như app Ảnh trên iPhone) ----------
// • Ngoài chế độ chọn nhiều: GIỮ LÂU 1 ảnh (cảm ứng) → vào chế độ + đánh dấu ảnh đó, không nhấc tay mà kéo tiếp là đánh dấu cả dãy.
// • Trong chế độ chọn nhiều: vuốt NGANG trước = bắt đầu đánh dấu (sau đó kéo lên/xuống thoải mái); vuốt DỌC trước = cuộn trang.
//   Máy tính: kéo chuột. Bắt đầu từ ảnh đã đánh dấu thì kéo = BỎ đánh dấu. Kéo sát mép trên/dưới màn → tự cuộn.
if (grid) {
  let lp = null, down = null, drag = null, raf = 0, lastX = 0, lastY = 0;
  const visIdx = () => els.map((e, k) => (e.hidden ? -1 : k)).filter((k) => k > -1);
  const itemAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest('.gl-item'); return el && grid.contains(el) ? +el.dataset.i : -1; };
  // mép dưới vùng chọn = ngay trên thanh hành động (ngón tay đè lên thanh vẫn tính là ảnh sát trên thanh)
  const edgeBot = () => (selBar.hidden ? innerHeight - 40 : selBar.getBoundingClientRect().top - 16);
  const itemAtSafe = () => itemAt(lastX, Math.max(70, Math.min(lastY, edgeBot() - 8)));
  function dragTo(i) {
    if (!drag || i < 0) return;
    const vis = visIdx(), a = vis.indexOf(drag.start), b = vis.indexOf(i);
    if (a < 0 || b < 0) return;
    const before = [...marks].join();
    marks.clear(); drag.base.forEach((k) => marks.add(k));
    vis.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((k) => (drag.mode === 'add' ? marks.add(k) : marks.delete(k)));
    anchor = i;
    if ([...marks].join() !== before) { navigator.vibrate?.(8); paintMarks(); }
  }
  function startDrag(i, mode) {
    drag = { start: i, mode, base: new Set(marks) };
    skipClick = true; grid.classList.add('is-dragging');
    getSelection()?.removeAllRanges();
    dragTo(i); paintMarks();
  }
  let lastT = 0;
  function edgeScroll(t) { // kéo sát mép → trang tự cuộn, vẫn đánh dấu tiếp ảnh dưới ngón tay
    raf = 0; if (!drag) { lastT = 0; return; }
    const dt = lastT ? Math.min(3, (t - lastT) / 16.67) : 1; lastT = t; // tính theo thời gian thật (màn 60Hz hay 120Hz cùng tốc độ)
    const top = 100, bot = edgeBot();
    let v = 0;
    if (lastY < top) v = -Math.ceil((top - lastY) / 8); else if (lastY > bot) v = Math.ceil((lastY - bot) / 8);
    if (!v) { lastT = 0; return; }
    v = Math.max(-10, Math.min(10, v)) * dt; // tối đa ~600px/giây: đủ nhanh mà mắt vẫn theo kịp
    scrollTo(0, scrollY + v); lenis?.scrollTo(scrollY, { immediate: true }); // đồng bộ Lenis để nó không kéo trang về chỗ cũ
    dragTo(itemAtSafe());
    raf = requestAnimationFrame(edgeScroll);
  }
  function end() {
    if (lp) { clearTimeout(lp); lp = null; }
    down = null;
    if (drag) { drag = null; grid.classList.remove('is-dragging'); cancelAnimationFrame(raf); raf = 0; setTimeout(() => { skipClick = false; }, 400); }
  }
  grid.addEventListener('pointerdown', (e) => {
    const it = e.target.closest('.gl-item');
    if (!it || e.button > 0 || e.shiftKey || e.target.closest('.gl-dl') || (!multi && e.target.closest('.gl-heart'))) return;
    const i = +it.dataset.i;
    down = { x: e.clientX, y: e.clientY, i, type: e.pointerType };
    lastX = e.clientX; lastY = e.clientY;
    if (e.pointerType !== 'mouse') lp = setTimeout(() => { // giữ lâu
      lp = null;
      if (!multi) { setMulti(true); startDrag(i, 'add'); } else startDrag(i, marks.has(i) ? 'remove' : 'add');
      navigator.vibrate?.(15);
    }, 450);
  });
  addEventListener('pointermove', (e) => {
    lastX = e.clientX; lastY = e.clientY;
    if (drag) { dragTo(itemAtSafe()); if (!raf) raf = requestAnimationFrame(edgeScroll); return; }
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (lp && Math.hypot(dx, dy) > 8) { clearTimeout(lp); lp = null; }
    if (!multi) return;
    if (down.type === 'mouse' ? Math.hypot(dx, dy) > 6 : Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) startDrag(down.i, marks.has(down.i) ? 'remove' : 'add');
    else if (down.type !== 'mouse' && Math.abs(dy) > 10) down = null; // vuốt dọc trước = cuộn trang
  }, { passive: true });
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  // đang kéo chọn mà ngón tay đi dọc: chặn trang cuộn (ảnh dưới ngón tay mới được đánh dấu)
  grid.addEventListener('touchmove', (e) => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  // Shift + bấm: trình duyệt tự bôi đen (màu cam) cả vùng giữa 2 lần bấm → chặn ngay từ lúc nhấn chuột
  grid.addEventListener('mousedown', (e) => { if (e.shiftKey || multi) e.preventDefault(); });
  grid.addEventListener('contextmenu', (e) => { if (e.target.closest('.gl-item')) e.preventDefault(); }); // không bật menu "Lưu ảnh" khi giữ lâu
}


grid?.addEventListener('click', (e) => {
  const it = e.target.closest('.gl-item'); if (!it) return;
  if (skipClick) { skipClick = false; e.preventDefault(); return; } // vừa giữ lâu
  if (multi || e.shiftKey) { // chế độ chọn nhiều (hoặc Shift + bấm trên máy tính): bấm = đánh dấu
    e.preventDefault();
    if (!multi) setMulti(true);
    getSelection()?.removeAllRanges(); // phòng khi vẫn có vùng bôi đen
    mark(+it.dataset.i, e.shiftKey);
    return;
  }
  if (e.target.closest('.gl-dl')) return; // để trình duyệt tải
  if (e.target.closest('.gl-heart')) { e.preventDefault(); toggle(items[+it.dataset.i].n); return; }
  const vis = visibleItems(); // đang lọc → khung xem chỉ lướt qua ảnh đã chọn
  box.open(vis, vis.indexOf(items[+it.dataset.i]));
});
grid?.addEventListener('keydown', (e) => {
  const it = e.target.closest('.gl-item'); if (!it || e.target !== it) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const vis = visibleItems(); box.open(vis, vis.indexOf(items[+it.dataset.i])); }
});

// ---------- gửi ----------
function showDone() { doneEl.hidden = !D.submitted; }
sendBtn.addEventListener('click', async () => {
  sendBtn.disabled = true; stateEl.textContent = 'Đang gửi…';
  try {
    clearTimeout(saveT);
    if (!(await save(true))) { sendBtn.disabled = picks.size === 0; return; } // lưu lỗi → không gửi
    await post('submit', {});
    D.submitted = true; showDone(); stateEl.textContent = 'Đã gửi ✓'; toast('Đã gửi cho Hào rồi nhé!');
    if (!reduced) gsap.fromTo('.flash', { autoAlpha: 0.85 }, { autoAlpha: 0, duration: 0.7, ease: 'power2.out' }); // chớp màn trập toàn màn
  } catch (e) { stateEl.textContent = e.status === 400 ? 'Bạn chưa chọn ảnh nào' : 'Chưa gửi được, thử lại giúp mình nhé'; }
  sendBtn.disabled = picks.size === 0;
});

paint(); showDone();
addEventListener('keydown', (e) => { if (e.key === 'Escape' && multi && document.querySelector('.pfbox').hidden) setMulti(false); });
if (pendingLocal) save(true); // nháp còn kẹt trên máy → đẩy lên máy chủ ngay
document.fonts?.ready.then(() => { layout(); ScrollTrigger.refresh(); });
