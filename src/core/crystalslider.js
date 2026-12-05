import { drawCluster, thoiSheet } from './xtal3d.js';
import { GEMS } from './gemcolors.js';
import { isIdle, onWake, touchDevice } from './idle.js';
// Thanh kéo "tinh thể" của trang chỉnh ảnh: rãnh mảnh, vạch mốc chìm, núm là đá hình thoi, luồng cực quang chảy từ mốc gốc vào núm, màu theo tab.
// Mỗi thanh một canvas vẽ đè lên <input range> (input vẫn nhận chuột / ngón tay / bàn phím; rãnh và núm gốc bị ẩn bằng .ce-row--xtal).
// Thanh đứng yên ở mốc gốc chỉ vẽ lại khi đổi; thanh đã kéo thì chạy ~30 khung/giây, đang kéo 60.
import shardUrl from '../assets/ce-xtal.svg';

const H = 56, CY = 28, PAD = 16, TAU = Math.PI * 2, KNOB = 20;
const im = new Image(); im.src = shardUrl;

// núm = đá hình thoi 3D (core/xtal3d.js): mỗi màu vẽ sẵn 120 góc quay một lần khi cần tới, mỗi lượt vẽ chỉ chép đúng khung (nhẹ máy). Không có WebGL thì dùng hình cũ.
const FRAMES = 120;
const sheets = new Map();
export function drawGem(g, x, y, d, turn, pal) {
  let sh = sheets.get(pal.id);
  if (sh === undefined) { const px = Math.min(160, Math.round(72 * Math.min(2.5, window.devicePixelRatio || 1))); sh = thoiSheet(px, FRAMES, pal); sheets.set(pal.id, sh); } // vẽ lớn gấp đôi cỡ hiển thị rồi thu lại: nét mặt cắt
  if (!sh) { const w = (d * 0.8 * im.width) / im.height; g.drawImage(im, x - w / 2, y - d * 0.4, w, d * 0.8); return; }
  const px = sh.height, f = ((Math.floor(turn) % FRAMES) + FRAMES) % FRAMES;
  g.imageSmoothingQuality = 'high';
  g.drawImage(sh, f * px, 0, px, px, x - d / 2, y - d / 2, d, d);
}
let P = GEMS.quick; // màu đang vẽ (thanh kéo đổi theo tab; nút Miracle luôn tím)
export const gemHalo = (g, x, y, r, a, pal) => { P = pal; halo(g, x, y, r, a); P = GEMS.quick; };
export const gemStar = (g, x, y, r, a, pal) => { P = pal; star(g, x, y, r, a); P = GEMS.quick; };
const hash = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const halo = (g, x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${P.s},${a})`); gr.addColorStop(0.4, `rgba(${P.g},${a * 0.45})`); gr.addColorStop(1, `rgba(${P.g},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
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
const fade = (g, x0, x1, c, a) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(0.35, `rgba(${c},${a * 0.75})`); gr.addColorStop(1, `rgba(${c},${a})`); return gr; };
const env = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.85))), 0.9); // 0 ở hai đầu, phình ở giữa
// Cực quang: 3 lớp dải sáng mềm phập phồng + 1 sợi lõi + đốm sáng trôi đều vào núm. t = pha (giây, kéo thì chạy nhanh hơn).
function aurora(g, x0, x1, t, k, seed) {
  const len = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1; if (len < 6) return;
  const n = Math.max(2, Math.ceil(len / 2)), f = t * 2.6;
  [[11, 0.045, 1, 0.34], [8, 0.07, 1.4, 0.34], [5, 0.1, 1.9, 0.42]].forEach(([amp, fq, sp, al], j) => {
    const top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, d = u * len, e = env(u) * (1 + 0.3 * k);
      const c = CY + Math.sin(d * fq - f * sp + seed) * amp * 0.45 * e, w = amp * (0.5 + 0.5 * Math.sin(d * fq * 0.73 - f * sp * 0.8 + seed * 2 + amp)) * e + 0.6;
      top.push([x0 + dir * d, c - w]); bot.push([x0 + dir * d, c + w]);
    }
    g.beginPath(); top.concat(bot.reverse()).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fade(g, x0, x1, P.q[j], al); g.fill();
  });
  g.beginPath();
  for (let i = 0; i <= n; i++) { const u = i / n, y = CY + Math.sin(u * len * 0.05 - f + seed) * 2.5 * env(u); i ? g.lineTo(x0 + dir * u * len, y) : g.moveTo(x0, y); }
  g.lineCap = g.lineJoin = 'round';
  for (const [w, c, al] of [[7.7, P.g, 0.14], [3.3, P.s, 0.5], [1.2, P.c, 1]]) { g.lineWidth = w; g.strokeStyle = fade(g, x0, x1, c, al); g.stroke(); }
  for (let i = 0, m = Math.min(9, 3 + Math.floor(len / 16)); i < m; i++) {
    const u = (hash(i + seed) + t * (0.16 + 0.08 * hash(i + 5))) % 1;
    dot(g, x0 + dir * u * len, CY + (hash(i + 9) - 0.5) * 14 * env(u), 0.7 + hash(i + 2), P.t[i % 4], Math.sin(Math.PI * u) * 0.9);
  }
}
function orbit(g, x, t, k, seed, front) { // hai đốm phép bay quanh núm
  [[14.5, 5.4, -0.45, 2.5, '255,255,255'], [12, 4.5, 0.55, -3.1, P.t[2]]].forEach(([rx, ry, tilt, sp, c], j) => {
    const R = 1 + 0.18 * k, cs = Math.cos(tilt), sn = Math.sin(tilt), head = t * sp + seed + j * 2;
    for (let i = 20; i >= 0; i--) {
      const an = head - Math.sign(sp) * i * 0.075; if ((Math.sin(an) > 0) !== front) continue;
      const px = Math.cos(an) * rx * R, py = Math.sin(an) * ry * R, f = 1 - i / 21, X = x + px * cs - py * sn, Y = CY + px * sn + py * cs;
      g.fillStyle = `rgba(${c},${f * f * (front ? 0.8 : 0.4)})`; g.beginPath(); g.arc(X, Y, 0.3 + 1.2 * f, 0, TAU); g.fill();
      if (!i) star(g, X, Y, 3.8, front ? 0.9 : 0.45);
    }
  });
}
function boom(g, x, p, seed) { // thả tay: vòng phép + chùm sao
  const e = 1 - Math.pow(1 - p, 3), a = 1 - p;
  g.strokeStyle = `rgba(${P.s},${a})`; g.lineWidth = 1.6 * a + 0.3; g.beginPath(); g.ellipse(x, CY, 8 + 26 * e, 6 + 19 * e, 0, 0, TAU); g.stroke();
  for (let i = 0; i < 10; i++) { const an = (i / 10) * TAU + hash(i + seed), d = 8 + e * (18 + 18 * hash(i * 3 + seed)); star(g, x + Math.cos(an) * d * 1.25, CY + Math.sin(an) * d * 0.72 + p * p * 6, (3 + 2.5 * hash(i)) * a, a); }
}

function draw(r, st, t) {
  const { g, w } = st, inp = r.inp, min = +inp.min, max = +inp.max, val = +inp.value, origin = r.zero(), full = w + PAD * 2;
  g.clearRect(0, 0, full, H);
  P = r.pal || GEMS.quick;
  const X = (v) => PAD + 9 + (w - 18) * ((v - min) / (max - min || 1)), x0 = X(origin), x1 = X(val), k = st.k;
  const on = !inp.disabled && val !== origin && (r.lit ? r.lit() : true);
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
  if (on) { g.globalCompositeOperation = 'lighter'; line(x0, x1, 2.5, fade(g, x0, x1, P.s, 0.9)); aurora(g, x0, x1, st.phase, k, st.seed * 1.7); }
  const live = on || k > 0.05, pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + st.seed);
  g.globalCompositeOperation = 'lighter';
  halo(g, x1, CY, 17 + 6 * k, live ? 0.45 + 0.12 * pulse + 0.3 * k : 0.12);
  if (live) orbit(g, x1, st.phase, k, st.seed, false);
  g.globalCompositeOperation = 'source-over';
  const h = KNOB * (1 + 0.1 * k), d = h * 1.2, turn = (live ? t * 30 : 0) + st.seed * 13; // đã chỉnh thì đá xoay, chưa chỉnh thì yên
  g.save(); if (!live) g.globalAlpha = 0.9; drawGem(g, x1, CY, d, turn, P); g.restore();
  g.globalCompositeOperation = 'lighter';
  if (live) {
    if (k > 0.01) { g.save(); g.globalAlpha = 0.2 * k; drawGem(g, x1, CY, d, turn, P); g.restore(); } // chỉ bừng sáng khi đang kéo (đứng thường mà chồng sáng thì mất mặt cắt)
    orbit(g, x1, st.phase, k, st.seed, true);
    star(g, x1, CY - h * 0.38, 2.4 + 2.2 * Math.max(0, Math.sin(t * 1.7 + st.seed * 2)) + 1.5 * k, 0.85);
  }
  if (st.boom != null) boom(g, x1, st.boom, st.seed);
  g.globalCompositeOperation = 'source-over';
  if (st.focus) { g.strokeStyle = `rgba(${P.s},.9)`; g.lineWidth = 1.5; g.beginPath(); g.arc(x1, CY, 16, 0, TAU); g.stroke(); } // đang dùng bàn phím
  P = GEMS.quick;
}

// rows: [{ row, canvas, inp, zero(), isShown(), width() }]
export function crystalSliders(rows, still) {
  // 6.12 (anh dặn): điện thoại VẪN chuyển động (trước để tĩnh nên trông đơ) — chỉ vẽ ~30 hình/giây, nét tối đa 2x; đứng yên 6 giây thì ngủ hẳn
  const states = new Map(); let raf = 0, last = 0, timer = 0, seed = 0;
  const frame = (now) => {
    raf = 0;
    if (document.hidden) return wait();
    const dragging = rows.some((r) => r.row.classList.contains('is-drag'));
    if (!dragging && now - last < (touchDevice ? 30 : 14)) return go(); // máy tính vẽ đủ 60 hình/giây cho mượt
    const dt = Math.min(0.06, (now - (last || now)) / 1000); last = now;
    let any = false;
    for (const r of rows) {
      if (!r.isShown()) continue;
      const w = Math.round(r.width()); if (w < 20) continue;
      let st = states.get(r);
      if (!st) { st = { g: r.canvas.getContext('2d'), w: 0, k: 0, phase: 0, grow: 0, boom: null, drag: false, sig: '', seed: seed++ }; states.set(r, st); }
      const dpr = Math.min(touchDevice ? 2 : 3, window.devicePixelRatio || 1);
      if (st.w !== w || st.dpr !== dpr) { st.w = w; st.dpr = dpr; r.canvas.width = Math.round((w + PAD * 2) * dpr); r.canvas.height = Math.round(H * dpr); r.canvas.style.width = r.canvas.width / dpr + 'px'; st.g.setTransform(dpr, 0, 0, dpr, 0, 0); st.sig = ''; }
      const drag = r.row.classList.contains('is-drag');
      st.focus = document.activeElement === r.inp && r.inp.matches(':focus-visible');
      const on = !r.inp.disabled && +r.inp.value !== r.zero() && (r.lit ? r.lit() : true), moving = !still && ((on && !isIdle()) || drag || st.k > 0.01 || st.boom != null); // đứng yên lâu: vệt sáng nghỉ
      const sig = [r.inp.value, r.inp.min, r.inp.max, w, st.focus, r.inp.disabled, on].join();
      if (st.drag && !drag && !still) st.boom = 0;
      st.drag = drag;
      if (!moving && st.sig === sig) continue;
      st.sig = sig;
      st.k = still ? 0 : st.k + ((drag ? 1 : 0) - st.k) * Math.min(1, dt * 9);
      st.grow = still ? 1 : st.grow + ((on || drag ? 1 : 0) - st.grow) * Math.min(1, dt * 6);
      st.phase += dt * (1 + 0.9 * st.k); // cộng dồn nên đổi tốc độ không giật
      if (st.boom != null) { st.boom += dt * 1.5; if (st.boom >= 1) st.boom = null; st.sig = ''; }
      draw(r, st, still ? 0 : now / 1000);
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
export function crystalGem(btn, still) {
  const body = btn.querySelector('.ce-xt3d');
  const back = btn.querySelector('.ce-gemfx--sau'), front = btn.querySelector('.ce-gemfx--truoc'); if (!back || !front) return;
  let last = 0, timer = 0, stillSig = null;
  const ao = +btn.dataset.ao || 0; // icon nhỏ: vẽ theo cỡ ảo rồi thu lại cho cân tỉ lệ
  const prep = (cv) => {
    const s = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(touchDevice ? 2 : 3, window.devicePixelRatio || 1), px = Math.round(s * dpr), py = Math.round(h * dpr), g = cv.getContext('2d');
    if (cv.width !== px || cv.height !== py) { cv.width = px; cv.height = py; }
    const k = ao ? btn.clientWidth / ao : 1;
    g.setTransform((px / s) * k, 0, 0, (py / h) * k, 0, 0); g.clearRect(0, 0, s / k, h / k);
    return [g, s / 2 / k, h / 2 / k];
  };
  const paint = (now) => {
    const cast = castState(btn, performance.now()), t = now + cast.spin, pw = cast.power;
    const [gb, c, mid] = prep(back), [gf] = prep(front), W = ao || btn.clientWidth;
    if (body) drawCluster(body, t, pw);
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
    const sg = still ? `${front.clientWidth}|${btn.disabled}|${btn.className}|${btn.getAttribute('aria-pressed')}` : '';
    if (now - last >= (touchDevice ? 31 : 15) && (!still || sg !== stillSig || now - last > 2000)) { last = now; stillSig = sg; paint(still ? 1 : now / 1000); } // tĩnh: chỉ vẽ lại khi nút đổi
    if (still || btn.disabled) timer = setTimeout(() => requestAnimationFrame(frame), 250);
    else if (isIdle()) onWake(() => requestAnimationFrame(frame)); // đứng yên: ngủ hẳn tới lần chạm/rê sau
    else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
