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
const countEl = document.querySelector('.gl-bar__count b');
const stateEl = document.querySelector('.gl-bar__state');
const sendBtn = document.querySelector('.gl-bar__send');
const doneEl = document.querySelector('.gl-done');

const toast = (msg) => {
  let t = document.querySelector('.gl-toast');
  if (!t) { t = document.createElement('div'); t.className = 'gl-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('is-on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('is-on'), 2600);
};

const overEl = document.querySelector('.gl-bar__over');
const filterBtn = document.querySelector('.gl-bar__filter');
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
    if (D.quota && picks.size === D.quota + 1) toast(`Bạn đã chọn quá ${D.quota} ảnh của gói. Ảnh ngoài gói Hào sẽ báo phí riêng nhé.`);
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

grid?.addEventListener('click', (e) => {
  const it = e.target.closest('.gl-item'); if (!it) return;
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
if (pendingLocal) save(true); // nháp còn kẹt trên máy → đẩy lên máy chủ ngay
document.fonts?.ready.then(() => { layout(); ScrollTrigger.refresh(); });
