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

const { gsap, ScrollTrigger, lenis, reduced, tint } = initPfShell();
let D;
try { D = JSON.parse(document.getElementById('gl-data').textContent); } catch (e) { D = null; }
if (!D) throw new Error('gl-data hỏng'); // trang vẫn xem được ảnh, chỉ không chọn được
const items = D.photos;
if (items.length) tint(items);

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

function paint() {
  countEl.textContent = picks.size;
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
    .catch((e) => { stateEl.textContent = e.status === 403 ? 'Đã đủ số ảnh' : 'Chưa lưu được, đang giữ trên máy bạn'; return false; })));
  if (now) return run();
  saveT = setTimeout(run, 800);
}

function toggle(name) {
  if (picks.has(name)) picks.delete(name);
  else {
    if (D.quota && picks.size >= D.quota) { toast(`Bạn đã chọn đủ ${D.quota} ảnh. Bỏ bớt một tấm để chọn tấm khác nhé.`); return false; }
    picks.set(name, '');
  }
  paint(); save();
  return true;
}

// ---------- lưới xếp khít ----------
const R = Math.round;
function layout() {
  if (!grid || !els.length) return;
  const W = grid.clientWidth, H = W < 768 ? 200 : 300, gap = W < 600 ? 4 : 8;
  const { boxes, height } = justify(els.map((e) => +e.dataset.w / +e.dataset.h || 1.5), W, H, gap);
  grid.style.height = R(height) + 'px';
  els.forEach((el, i) => gsap.set(el, { x: R(boxes[i].x), y: R(boxes[i].y), width: R(boxes[i].w), height: R(boxes[i].h) }));
}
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
pickBtn.addEventListener('click', () => { if (cur) { toggle(cur); syncPick(); } });
note.addEventListener('input', () => { if (cur && picks.has(cur)) { picks.set(cur, note.value); save(); } });
note.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); // gõ chữ không bị phím ← → của khung xem bắt

grid?.addEventListener('click', (e) => {
  const it = e.target.closest('.gl-item'); if (!it) return;
  if (e.target.closest('.gl-dl')) return; // để trình duyệt tải
  if (e.target.closest('.gl-heart')) { e.preventDefault(); toggle(items[+it.dataset.i].n); return; }
  box.open(items, +it.dataset.i);
});
grid?.addEventListener('keydown', (e) => {
  const it = e.target.closest('.gl-item'); if (!it || e.target !== it) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); box.open(items, +it.dataset.i); }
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
  } catch (e) { stateEl.textContent = e.status === 400 ? 'Bạn chưa chọn ảnh nào' : 'Chưa gửi được, thử lại giúp mình nhé'; }
  sendBtn.disabled = picks.size === 0;
});

paint(); showDone();
if (pendingLocal) save(true); // nháp còn kẹt trên máy → đẩy lên máy chủ ngay
document.fonts?.ready.then(() => { layout(); ScrollTrigger.refresh(); });
