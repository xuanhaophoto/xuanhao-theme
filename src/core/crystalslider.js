// Thanh kéo "tinh thể" của trang chỉnh ảnh: rãnh mảnh, vạch mốc chìm, núm là mũi tinh thể, tia sét + phép thuật chạy từ mốc gốc vào núm.
// Mỗi thanh một canvas vẽ đè lên <input range> (input vẫn nhận chuột / ngón tay / bàn phím; rãnh và núm gốc bị ẩn bằng .ce-row--xtal).
// Thanh đứng yên ở mốc gốc chỉ vẽ lại khi đổi; thanh đã kéo thì chạy ~30 khung/giây, đang kéo 60.
import shardUrl from '../assets/ce-xtal.svg';

const H = 56, CY = 28, PAD = 16, TAU = Math.PI * 2, KNOB = 27;
const im = new Image(); im.src = shardUrl;

const hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const halo = (g, x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(226,196,255,${a})`); gr.addColorStop(0.4, `rgba(160,112,255,${a * 0.45})`); gr.addColorStop(1, 'rgba(120,80,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const star = (g, x, y, r, a) => { // sao 4 cánh
  if (a <= 0 || r <= 0) return;
  halo(g, x, y, r * 0.8, a * 0.7); g.fillStyle = `rgba(255,255,255,${a})`;
  for (const [w, h] of [[r, 0.55], [0.55, r]]) { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y, x, y - h); g.quadraticCurveTo(x, y, x + w, y); g.quadraticCurveTo(x, y, x, y + h); g.quadraticCurveTo(x, y, x - w, y); g.fill(); }
};
const dot = (g, x, y, r, c, a) => { if (a <= 0) return; g.fillStyle = `rgba(${c},${a * 0.12})`; g.beginPath(); g.arc(x, y, r * 2.1, 0, TAU); g.fill(); g.fillStyle = `rgba(${c},${Math.min(1, a)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const TINT = ['255,255,255', '214,180,255', '255,170,232', '170,214,255'];

const bolt = (d, len, amp, flow, ph) => {
  const env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(d / len, 0.85))), 0.7), q = (d - flow) * 0.052 + ph;
  return CY + (Math.sin(q) + 0.38 * Math.sin(q * 2.7 + ph * 2) + 0.14 * Math.sin(q * 6.3)) * amp * env;
};
function wisp(g, x0, x1, amp, flow, a, ph) { // một sợi sét: 3 lớp nét (không dùng shadowBlur cho nhẹ máy)
  const len = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1; if (len < 6) return;
  g.beginPath();
  for (let d = 0; d <= len; d += 2) { const y = bolt(d, len, amp, flow, ph); d ? g.lineTo(x0 + dir * d, y) : g.moveTo(x0, y); }
  const fade = (c, al) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.35, `rgba(${c},${al * 0.75})`); gr.addColorStop(1, `rgba(${c},${al})`); return gr; };
  g.lineWidth = 7; g.strokeStyle = fade('150,95,255', 0.16 * a); g.stroke();
  g.lineWidth = 3; g.strokeStyle = fade('172,118,255', 0.55 * a); g.stroke();
  g.lineWidth = 1.1; g.strokeStyle = fade('250,240,255', a); g.stroke();
}
function dust(g, x0, x1, t, k, flow, amp, seed) { // hạt sáng quấn theo tia + sao nở dọc đường
  const len = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1; if (len < 14) return;
  const n = Math.min(20, 5 + len / 10) * (1 + 0.4 * k);
  for (let i = 0; i < n; i++) {
    const h = hash(i + seed * 31), u = (h + t * (0.12 + 0.16 * hash(i + 5)) * (1 + 1.3 * k)) % 1, d = u * len;
    const y = hash(i + 9) > 0.62 ? CY + Math.sin(t * 2 + i) * 3 - (hash(i + 3) - 0.35) * 24 * Math.sin(Math.PI * u) : bolt(d, len, amp, flow, seed) + Math.sin(t * 5 + i * 2) * 2;
    dot(g, x0 + dir * d, y, 0.5 + hash(i + 2), TINT[i % 4], (0.55 + 0.45 * Math.sin(t * (6 + 5 * h) + i * 3)) * Math.min(1, u * 4) * Math.min(1, (1 - u) * 6 + 0.3));
  }
  for (let i = 0, m = Math.min(3, 1 + Math.floor(len / 70)); i < m; i++) {
    const q = t * (0.55 + 0.25 * hash(i + seed)) + i * 0.37 + seed * 0.21, p = q % 1, c = Math.floor(q);
    star(g, x0 + dir * len * (0.12 + 0.76 * hash(c * 13 + i * 5 + seed)), CY + (hash(c * 7 + i) - 0.5) * 24, Math.sin(Math.PI * p) * (4 + 2 * k), Math.sin(Math.PI * p));
  }
}
function orbit(g, x, t, k, seed, front) { // hai đốm phép bay quanh núm
  [[19, 7, -0.45, 2.5, '255,255,255'], [16, 6, 0.55, -3.1, '255,170,232']].forEach(([rx, ry, tilt, sp, c], j) => {
    const R = 1 + 0.18 * k, cs = Math.cos(tilt), sn = Math.sin(tilt), head = t * sp * (1 + 0.7 * k) + seed + j * 2;
    for (let i = 10; i >= 0; i--) {
      const an = head - Math.sign(sp) * i * 0.15; if ((Math.sin(an) > 0) !== front) continue;
      const px = Math.cos(an) * rx * R, py = Math.sin(an) * ry * R, f = 1 - i / 11, X = x + px * cs - py * sn, Y = CY + px * sn + py * cs;
      g.fillStyle = `rgba(${c},${f * f * (front ? 0.95 : 0.5)})`; g.beginPath(); g.arc(X, Y, 0.4 + 1.4 * f, 0, TAU); g.fill();
      if (!i) star(g, X, Y, 3.8, front ? 0.9 : 0.45);
    }
  });
}
function boom(g, x, p, seed) { // thả tay: vòng phép + chùm sao
  const e = 1 - Math.pow(1 - p, 3), a = 1 - p;
  g.strokeStyle = `rgba(228,204,255,${a})`; g.lineWidth = 1.6 * a + 0.3; g.beginPath(); g.ellipse(x, CY, 8 + 26 * e, 6 + 19 * e, 0, 0, TAU); g.stroke();
  for (let i = 0; i < 10; i++) { const an = (i / 10) * TAU + hash(i + seed), d = 8 + e * (18 + 18 * hash(i * 3 + seed)); star(g, x + Math.cos(an) * d * 1.25, CY + Math.sin(an) * d * 0.72 + p * p * 6, (3 + 2.5 * hash(i)) * a, a); }
}

function draw(r, st, t, dt, drag) {
  const { g, w } = st, inp = r.inp, min = +inp.min, max = +inp.max, val = +inp.value, origin = r.zero(), full = w + PAD * 2;
  g.clearRect(0, 0, full, H);
  const X = (v) => PAD + 9 + (w - 18) * ((v - min) / (max - min || 1)), x0 = X(origin), x1 = X(val), on = !inp.disabled && val !== origin, k = st.k;
  const line = (a, b, lw, style) => { g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = style; g.beginPath(); g.moveTo(a, CY); g.lineTo(b, CY); g.stroke(); };
  line(X(min), X(max), 5, '#2b2250'); line(X(min), X(max), 1, 'rgba(214,196,255,.28)');
  // vạch mốc chìm; đang kéo mới hiện số (chỉ thanh thang 0…100)
  g.textAlign = 'center'; g.font = "600 9px 'Manrope Variable', 'Manrope', sans-serif";
  for (const side of [min - origin, max - origin]) {
    if (!side) continue;
    const pct = Math.abs(side) === 100 || Math.abs(side) === 1;
    for (let q = 0; q <= 4; q++) {
      const x = Math.round(X(origin + (side * q) / 4)) + 0.5, hit = Math.abs(val - origin - (side * q) / 4) < 1e-6;
      g.fillStyle = `rgba(200,180,250,${hit ? 0.75 : 0.22})`; g.fillRect(x - 0.5, CY + 5, 1, q ? 2.5 : 4.5);
      if (pct && k > 0.05) { g.fillStyle = `rgba(214,200,250,${k * (hit ? 1 : 0.5)})`; g.fillText(String(q * 25), x, CY + 19); }
    }
  }
  const amp = (7 + 3.5 * k) * st.grow;
  if (on) {
    const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(130,90,255,0)'); gr.addColorStop(0.55, '#a67cff'); gr.addColorStop(1, '#fff');
    g.globalCompositeOperation = 'lighter';
    line(x0, x1, 9, 'rgba(150,100,255,.2)'); line(x0, x1, 2.5, gr);
    wisp(g, x0, x1, amp, st.flow, 0.95, st.seed); wisp(g, x0, x1, amp * 0.8, st.flow * 1.55, 0.7, st.seed + 3.3);
    dust(g, x0, x1, t, k, st.flow, amp, st.seed);
  }
  const live = on || k > 0.05, pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + st.seed);
  g.globalCompositeOperation = 'lighter';
  halo(g, x1, CY, 22 + 7 * k, live ? 0.45 + 0.14 * pulse + 0.3 * k : 0.12);
  if (live) orbit(g, x1, t, k, st.seed, false);
  g.globalCompositeOperation = 'source-over';
  const h = KNOB * (1 + 0.1 * k), wd = (h * im.width) / im.height;
  g.save(); if (!live) g.globalAlpha = 0.82; g.drawImage(im, x1 - wd / 2, CY - h / 2, wd, h); g.restore();
  g.globalCompositeOperation = 'lighter';
  if (live) {
    g.save(); g.globalAlpha = 0.1 * pulse + 0.2 * k; g.drawImage(im, x1 - wd / 2, CY - h / 2, wd, h); g.restore(); // tinh thể bừng sáng
    orbit(g, x1, t, k, st.seed, true);
    star(g, x1 - wd * 0.1, CY - h * 0.22, 3 + 4 * Math.max(0, Math.sin(t * 1.7 + st.seed * 2)) + 2 * k, 0.9);
  }
  if (st.boom != null) boom(g, x1, st.boom, st.seed);
  g.globalCompositeOperation = 'source-over';
  if (st.focus) { g.strokeStyle = 'rgba(214,190,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x1, CY, 16, 0, TAU); g.stroke(); } // đang dùng bàn phím
}

// rows: [{ row, canvas, inp, zero(), isShown(), width() }]
export function crystalSliders(rows, still) {
  const states = new Map(); let raf = 0, last = 0, timer = 0, seed = 0;
  const frame = (now) => {
    raf = 0;
    if (document.hidden) return wait();
    const dragging = rows.some((r) => r.row.classList.contains('is-drag'));
    if (!dragging && now - last < 30) return go();
    const dt = Math.min(0.06, (now - (last || now)) / 1000); last = now;
    let any = false;
    for (const r of rows) {
      if (!r.isShown()) continue;
      const w = Math.round(r.width()); if (w < 20) continue;
      let st = states.get(r);
      if (!st) { st = { g: r.canvas.getContext('2d'), w: 0, k: 0, flow: 0, grow: 0, boom: null, drag: false, sig: '', seed: seed++ }; states.set(r, st); }
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (st.w !== w || st.dpr !== dpr) { st.w = w; st.dpr = dpr; r.canvas.width = Math.round((w + PAD * 2) * dpr); r.canvas.height = Math.round(H * dpr); r.canvas.style.width = r.canvas.width / dpr + 'px'; st.g.setTransform(dpr, 0, 0, dpr, 0, 0); st.sig = ''; }
      const drag = r.row.classList.contains('is-drag');
      st.focus = document.activeElement === r.inp && r.inp.matches(':focus-visible');
      const on = !r.inp.disabled && +r.inp.value !== r.zero(), moving = !still && (on || drag || st.k > 0.01 || st.boom != null);
      const sig = [r.inp.value, r.inp.min, r.inp.max, w, st.focus, r.inp.disabled].join();
      if (st.drag && !drag && !still) st.boom = 0;
      st.drag = drag;
      if (!moving && st.sig === sig) continue;
      st.sig = sig;
      st.k = still ? 0 : st.k + ((drag ? 1 : 0) - st.k) * Math.min(1, dt * 9);
      st.grow = still ? 1 : st.grow + ((on || drag ? 1 : 0) - st.grow) * Math.min(1, dt * 6);
      st.flow += dt * (26 + 90 * st.k);
      if (st.boom != null) { st.boom += dt * 1.5; if (st.boom >= 1) st.boom = null; st.sig = ''; }
      draw(r, st, still ? 0 : now / 1000, dt, drag);
      if (moving) any = true;
    }
    any ? go() : wait();
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => { last = 0; go(); }, 120); }; // không có gì chuyển động: ngó lại ~8 lần/giây
  const kick = () => { clearTimeout(timer); go(); };
  im.decode().then(() => { rows.forEach((r) => r.row.classList.add('ce-row--xtal')); kick(); }).catch(() => {}); // ảnh núm lỗi → giữ thanh gốc của trình duyệt
  return { kick };
}

// Tia sáng cùng chất với hai đốm bay quanh núm: đầu là ngôi sao, đuôi liền một mảnh thuôn dần (không rời thành chấm).
export function comet(g, at, n, size, col, a = 1) { // at(i) → [x, y] của điểm thứ i trên đuôi (0 = đầu), null = không có
  const draw = (run) => {
    if (run.length < 2) return;
    const L = [], R = [];
    run.forEach(([p, i], k) => {
      const q = run[Math.max(0, k - 1)][0], z = run[Math.min(run.length - 1, k + 1)][0], dx = z[0] - q[0], dy = z[1] - q[1], d = Math.hypot(dx, dy) || 1, w = size * (1 - i / n) * (p[2] ?? 1);
      L.push([p[0] - (dy / d) * w, p[1] + (dx / d) * w]); R.push([p[0] + (dy / d) * w, p[1] - (dx / d) * w]);
    });
    const h = run[0][0], e = run[run.length - 1][0], fa = 1 - run[0][1] / n, fb = 1 - run[run.length - 1][1] / n;
    const gr = g.createLinearGradient(h[0], h[1], e[0], e[1]);
    gr.addColorStop(0, `rgba(255,250,255,${a * fa})`); gr.addColorStop(0.25, `rgba(${col},${a * 0.95 * fa})`); gr.addColorStop(1, `rgba(${col},${a * fb * fb})`);
    g.fillStyle = gr; g.beginPath(); L.concat(R.reverse()).forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
    g.lineJoin = 'round'; g.lineWidth = size * 2.2; g.strokeStyle = `rgba(${col},${0.12 * a * fa})`; g.stroke(); // quầng mềm quanh đuôi
  };
  let run = [];
  for (let i = 0; i <= n; i++) { const p = at(i); if (p) run.push([p, i]); else { draw(run); run = []; } }
  draw(run);
  const h = at(0); if (h) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(h[0], h[1], size, 0, TAU); g.fill(); star(g, h[0], h[1], size * 3.4, a); }
}
export const crystalStar = star, crystalHalo = halo, crystalImg = im;

// Nút Miracle: 5 tia bay quanh khối tinh thể (nửa sau luồn ra sau khối), quầng sáng và vài ngôi sao.
// Hai canvas: .ce-gemfx--sau nằm dưới khối, .ce-gemfx--truoc nằm trên.
const ORBITS = [ // bán trục (theo bề nút), độ nghiêng, tốc độ, pha, màu
  [0.70, 0.24, -0.38, 2.3, 0, '176,128,255'],
  [0.66, 0.21, 0.46, -2.7, 2.2, '255,170,232'],
  [0.58, 0.30, 1.22, 2.0, 4.1, '170,214,255'],
  [0.62, 0.17, -1.12, -2.1, 1.1, '214,180,255'],
  [0.74, 0.12, 0.03, 1.7, 3.2, '255,255,255'],
];
function orbitRay(g, c, cy, W, o, t, front, pull = 1, glow = 0) { // cùng kiểu tia bắn: đuôi mờ + nét điện đi kèm + lõi sáng; ra trước to rõ, vòng ra sau nhỏ mờ (không cắt khúc)
  const [rx, ry, tilt, sp, ph, col] = o, head = t * sp + ph, cs = Math.cos(tilt), sn = Math.sin(tilt), dir = Math.sign(sp), k = W / 112;
  const at = (back, wob = 0) => { // điểm lùi sau đầu tia "back" radian
    const an = head - dir * back, z = Math.sin(an);
    if (front ? z < -0.05 : z > 0.05) return null; // nửa trước vẽ ở canvas trên, nửa sau vẽ ở canvas dưới để khối tinh thể che đi (chỗ chuyển nằm ngoài khối)
    const m = 1 + wob, x = Math.cos(an) * rx * W * m * pull, y = Math.sin(an) * ry * W * m * pull;
    return [c + x * cs - y * sn, cy + x * sn + y * cs, 0.35 + 0.65 * ((Math.sin(an) + 1) / 2)];
  };
  const near = Math.min(1, 0.55 + 0.45 * ((Math.sin(head) + 1) / 2) + 0.45 * glow);
  comet(g, (i) => at(i * 0.085), 46, 1.2 + W * 0.045, col, 0.17 * near); // đuôi mờ dài
  g.beginPath(); // nét điện chạy dọc theo thân tia
  let pen = false;
  for (let i = 0; i <= 34; i++) {
    const u = i / 34, p = at(u * 2.5, (Math.sin(i * 0.62 - t * 15 + ph) + 0.5 * Math.sin(i * 1.55 + t * 23)) * 0.07 * Math.sin(Math.PI * u));
    if (p) pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
    pen = !!p;
  }
  g.lineCap = g.lineJoin = 'round';
  for (const [w, cl] of [[7, `rgba(${col},${0.16 * near})`], [3, `rgba(${col},${0.55 * near})`], [1.1, `rgba(250,244,255,${near})`]]) { g.lineWidth = w * Math.max(0.55, k); g.strokeStyle = cl; g.stroke(); }
  comet(g, (i) => at(i * 0.045), 48, 0.8 + W * 0.022, col, near); // lõi
}
// Bấm nút Miracle = "tụ lực": tia xoay nhanh dần và siết vào khối, tới lúc phóng thì bung ra rồi chậm lại.
const CAST_UP = 820, CAST_DOWN = 900; // ms; CAST_UP trùng giờ đợt phóng đầu tiên của hiệu ứng
export function chargeGem(btn) { if (!btn) return; btn._spin = castState(btn, performance.now()).spin; btn._cast = performance.now(); }
function castState(btn, now) { // spin = số giây "chạy thêm" cộng dồn (không bao giờ giật lùi) · power 0..1 · pull = độ siết quỹ đạo
  const base = btn._spin || 0, e = btn._cast ? now - btn._cast : -1;
  if (e < 0) return { spin: base, power: 0, pull: 1 };
  const K = 7; // lúc căng nhất xoay nhanh gấp 8
  if (e < CAST_UP) { const u = e / CAST_UP; return { spin: base + (K * CAST_UP * u ** 3) / 3000, power: u * u, pull: 1 - 0.24 * u * u }; }
  const v = Math.min(1, (e - CAST_UP) / CAST_DOWN), spin = base + (K * (CAST_UP + CAST_DOWN * (1 - (1 - v) ** 3))) / 3000;
  if (v >= 1) { btn._spin = spin; btn._cast = 0; return { spin, power: 0, pull: 1 }; }
  const burst = v < 0.18 ? 0.76 + 0.44 * (v / 0.18) : 1 + 0.2 * ((1 - v) / 0.82) ** 2;
  return { spin, power: (1 - v) ** 2, pull: burst };
}
// ---- Khối pha lê 3D xoay quanh trục đứng (tự chiếu bằng canvas 2D, không cần thư viện) ----
// Mỗi viên: lăng trụ 6 cạnh, chóp nhọn trên, đáy vát. Mặt tô theo góc quay: tím đậm → tím nhạt → trắng, ánh hồng/xanh óng ánh.
const GEM = (() => {
  const V = [[0, 1.12, 0]], F = [];
  const ring = (y, r, tw) => { const at = V.length; for (let i = 0; i < 6; i++) { const a = (i + tw) * Math.PI / 3, k = 1 + (hash(i + at) - 0.5) * 0.16; V.push([Math.cos(a) * r * k, y + (hash(i + 3 * at) - 0.5) * 0.08, Math.sin(a) * r * k]); } return at; };
  const hi = ring(0.42, 0.56, 0), mid = ring(-0.12, 0.6, 0.5), lo = ring(-0.62, 0.46, 0), end = V.length; V.push([0, -0.98, 0]);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    F.push([0, hi + j, hi + i], [hi + i, hi + j, mid + i], [mid + i, hi + j, mid + j], [mid + i, mid + j, lo + j], [mid + i, lo + j, lo + i], [lo + i, lo + j, end]);
  }
  return { V, F };
})();
const AURA = ['255,90,210', '60,225,255', '255,200,90', '150,80,255'];
const blob = (g, x, y, r, a, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const SHADE = [[58, 34, 168], [118, 78, 238], [180, 146, 255], [226, 208, 255], [255, 252, 255]];
const shade = (v) => { const t = Math.max(0, Math.min(0.999, v)) * 4, i = t | 0, f = t - i, a = SHADE[i], b = SHADE[i + 1]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); };
function gem3d(g, cx, cy, size, spin, lean, t, pw) { // size = nửa chiều cao · spin = góc quay quanh trục đứng · lean = nghiêng trong mặt phẳng màn hình
  const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(0.22), st = Math.sin(0.22), cl = Math.cos(lean), sl = Math.sin(lean);
  const P = GEM.V.map(([x, y, z]) => { const x1 = x * cs + z * sn, z1 = -x * sn + z * cs, y1 = y * ct - z1 * st, z2 = y * st + z1 * ct, m = 1 + z2 * 0.09; return [x1 * m, y1 * m, z2]; });
  const S = P.map(([x, y]) => [cx + (x * cl + y * sl) * size, cy + (x * sl - y * cl) * size]);
  const faces = GEM.F.map((f, n) => {
    const [a, b, c] = f.map((i) => P[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const d = Math.hypot(...N) || 1; N = N.map((q) => q / d);
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
    if (N[0] * mx + N[1] * my + N[2] * mz < 0) N = N.map((q) => -q); // pháp tuyến luôn hướng ra ngoài
    return { f, n, N, z: mz };
  }).sort((p, q) => p.z - q.z);
  const path = (f) => { g.beginPath(); f.forEach((i, k) => (k ? g.lineTo(S[i][0], S[i][1]) : g.moveTo(S[i][0], S[i][1]))); g.closePath(); };
  const sil = new Path2D(); g.lineJoin = 'round';
  for (const { f, n, N } of faces) {
    const front = N[2] > 0, diff = Math.max(0, -0.5 * N[0] + 0.55 * N[1] + 0.67 * N[2]), spec = Math.max(0, -0.3 * N[0] + 0.42 * N[1] + 0.86 * N[2]) ** 18;
    const lum = front ? 0.03 + 0.6 * diff + 0.55 * spec + (hash(n + 7) - 0.5) * 0.46 + 0.15 * pw : 0.1 + 0.5 * hash(n + 2);
    const col = shade(lum), hue = 0.5 + 0.5 * Math.sin(N[0] * 4 + N[1] * 3 + t * 0.8 + n), tint = hue > 0.5 ? [255, 130, 225] : [110, 200, 255], k = Math.abs(hue - 0.5) * 0.62;
    const rgb = col.map((c, i) => Math.round(c + (tint[i] - c) * k));
    const p0 = S[f[0]], p2 = S[f[2]], gr = g.createLinearGradient(p0[0], p0[1], p2[0], p2[1]), lift = shade(lum + 0.2).map(Math.round);
    gr.addColorStop(0, `rgb(${rgb})`); gr.addColorStop(1, `rgb(${lift.map((c, i) => Math.round((c + rgb[i]) / 2))})`);
    path(f); g.fillStyle = gr; g.globalAlpha = front ? 0.86 : 1; g.fill(); // mặt trước hơi trong để thấy cạnh bên trong
    g.globalAlpha = front ? 0.5 : 0.2; g.strokeStyle = '#f4eaff'; g.lineWidth = Math.max(0.5, size * 0.012); g.stroke(); g.globalAlpha = 1;
    if (front) { f.forEach((i, k2) => (k2 ? sil.lineTo(S[i][0], S[i][1]) : sil.moveTo(S[i][0], S[i][1]))); sil.closePath(); }
  }
  g.save(); g.clip(sil); // ánh sáng chảy trong lòng đá
  g.globalCompositeOperation = 'overlay';
  AURA.forEach((c, i) => blob(g, cx + size * 0.45 * Math.sin(t * (0.5 + 0.13 * i) + i * 1.9 + lean), cy + size * (1 - ((t * (0.1 + 0.025 * i) + i * 0.27) % 1) * 2), size * 0.75, 0.9, c));
  g.globalCompositeOperation = 'lighter';
  blob(g, cx, cy + size * 0.1, size * (0.5 + 0.07 * Math.sin(t * 2.2) + 0.35 * pw), 0.22 + 0.6 * pw, '235,220,255');
  g.restore();
  const best = faces.reduce((m, q) => { const v = -0.3 * q.N[0] + 0.42 * q.N[1] + 0.86 * q.N[2]; return v > m.v ? { v, q } : m; }, { v: 0 }); // mặt đón sáng nhất loé lên
  if (best.v > 0.93) { const [x, y] = best.q.f.reduce((s2, i) => [s2[0] + S[i][0] / 3, s2[1] + S[i][1] / 3], [0, 0]), a = (best.v - 0.93) / 0.07; star(g, x, y, size * 0.34 * a, a); }
}
function drawCluster(cv, btn, t, pw) {
  const s = cv.clientWidth, dpr = Math.min(2.5, window.devicePixelRatio || 1), px = Math.round(s * dpr); if (!px) return;
  if (cv.width !== px || cv.height !== px) { cv.width = px; cv.height = px; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s, s);
  const W = s / 1.28, c = s / 2; // canvas rộng hơn nút một chút để chóp không bị cắt
  gem3d(g, c - W * 0.3, c + W * 0.16, W * 0.27, -t * 0.9 + 1, -0.6, t, pw);
  gem3d(g, c + W * 0.3, c + W * 0.18, W * 0.25, t * 1.05 + 2.4, 0.62, t, pw);
  gem3d(g, c, c - W * 0.01, W * 0.52, t * 0.75, 0, t, pw);
}
export function crystalGem(btn, still) {
  const body = btn.querySelector('.ce-xt3d');
  const back = btn.querySelector('.ce-gemfx--sau'), front = btn.querySelector('.ce-gemfx--truoc'); if (!back || !front) return;
  let last = 0, timer = 0;
  const ao = +btn.dataset.ao || 0; // icon nhỏ: vẽ theo cỡ ảo rồi thu lại cho cân tỉ lệ
  const prep = (cv) => {
    const s = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1), px = Math.round(s * dpr), py = Math.round(h * dpr), g = cv.getContext('2d');
    if (cv.width !== px || cv.height !== py) { cv.width = px; cv.height = py; }
    const k = ao ? btn.clientWidth / ao : 1;
    g.setTransform((px / s) * k, 0, 0, (py / h) * k, 0, 0); g.clearRect(0, 0, s / k, h / k);
    return [g, s / 2 / k, h / 2 / k];
  };
  const paint = (now) => {
    const cast = castState(btn, performance.now()), t = now + cast.spin, pw = cast.power;
    const [gb, c, mid] = prep(back), [gf] = prep(front), W = ao || btn.clientWidth;
    if (body) drawCluster(body, btn, t, pw);
    if (btn.disabled) return;
    halo(gb, c, mid, Math.min(mid, W * (0.8 + 0.25 * pw)), Math.min(1, 0.3 + 0.12 * Math.sin(t * 2) + 0.7 * pw));
    // đúng tia điện của thanh kéo: chạy từ hai bên dồn vào khối, nằm phía sau
    gb.save(); gb.globalCompositeOperation = 'lighter'; gb.translate(0, mid + W * 0.08 - CY);
    for (const [dir, seed] of [[-1, 0.7], [1, 3.9]]) {
      const x0 = c + dir * c, amp = Math.min(15, W * 0.14), flow = t * 40 + seed * 17;
      const gr = gb.createLinearGradient(x0, 0, c, 0); gr.addColorStop(0, 'rgba(130,90,255,0)'); gr.addColorStop(0.55, '#a67cff'); gr.addColorStop(1, '#fff');
      gb.lineCap = 'round'; gb.beginPath(); gb.moveTo(x0, CY); gb.lineTo(c, CY); const gl = gb.createLinearGradient(x0, 0, c, 0); gl.addColorStop(0, 'rgba(150,100,255,0)'); gl.addColorStop(1, 'rgba(150,100,255,.3)'); gb.lineWidth = 8; gb.strokeStyle = gl; gb.stroke(); gb.lineWidth = 2.2; gb.strokeStyle = gr; gb.stroke();
      wisp(gb, x0, c, amp, flow, 0.95, seed); wisp(gb, x0, c, amp * 0.8, flow * 1.55, 0.7, seed + 3.3);
      dust(gb, x0, c, t, 0, flow, amp, seed);
    }
    gb.restore();
    const rays = ORBITS.slice(0, W < 80 ? 3 : 5); // khối nhỏ (điện thoại, icon) chỉ 3 tia cho khỏi rối
    gb.globalCompositeOperation = 'lighter';
    for (const o of rays) orbitRay(gb, c, mid + W * 0.06, W, o, t, false, cast.pull, pw);
    gb.globalCompositeOperation = 'source-over';
    gf.globalCompositeOperation = 'lighter';
    for (const o of rays) orbitRay(gf, c, mid + W * 0.06, W, o, t, true, cast.pull, pw);
    for (const [dx, dy, ph] of [[0.02, -0.5, 0], [-0.17, -0.12, 0.37], [0.2, 0.08, 0.68]]) { // loé ở đỉnh và góc cắt, theo nhịp vệt sáng lướt
      const u = ((t / 3.2 + ph) % 1) / 0.3; if (u < 1) star(gf, c + dx * W, mid + dy * W, W * 0.16 * Math.sin(Math.PI * u), Math.sin(Math.PI * u));
    }
    gf.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 5; i++) {
      const p = (t * (0.22 + 0.12 * hash(i)) + hash(i + 4)) % 1, k = Math.sin(Math.PI * p);
      star(gf, c + (hash(i + 11) - 0.5) * W * 1.2, mid + (hash(i + 6) - 0.4) * W * 0.9 - p * W * 0.12, (W * 0.03 + 2) * k * (0.7 + hash(i + 2)), k);
    }
  };
  const frame = (now) => {
    if (!btn.isConnected) return; // bản sao ở đầu bảng đã bị thay: dừng vòng vẽ
    if (document.hidden || !front.clientWidth || !front.offsetParent) { timer = setTimeout(() => requestAnimationFrame(frame), 250); return; }
    if (now - last >= 15) { last = now; paint(still ? 1 : now / 1000); }
    if (still || btn.disabled) timer = setTimeout(() => requestAnimationFrame(frame), 250); else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
