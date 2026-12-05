// Màn đầu: tám viên đá đặc biệt "nhảy múa" quanh tên game. Vẽ trên một lớp canvas phủ đúng chỗ các ô .sd-gm, chỉ chạy khi menu đang mở.
// Màn rộng: đá xếp theo đường elip hai bên; màn hẹp: lưới bên dưới (CSS lo chỗ đứng).
import { createGems } from './gemgl.js';
import { createFx } from './chem-fx.js';
import { GEMS } from '../core/gemcolors.js';

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const hash = (i) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);

export function mountBook(root, panel) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), gems = createGems();
  cv.className = 'sd-bookcv';
  root.appendChild(cv);
  const glow = (col, x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r), al = Math.max(0, Math.min(1, a)); gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(0.35, `rgba(${col},${al * 0.45})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const FX = createFx(g, { glow, star: (x, y, r, col, a) => glow(col, x, y, r, a) });
  const cells = [...panel.querySelectorAll('.sd-gm')];
  const wide = matchMedia('(min-width: 980px)');
  const draw = (now) => {
    requestAnimationFrame(draw);
    const open = !panel.classList.contains('off');
    cv.style.opacity = open ? 1 : 0;
    if (!open) return;
    const box = root.getBoundingClientRect(), W = box.width, H = box.height, d = Math.min(2, devicePixelRatio || 1), t = now * 0.001, big = wide.matches;
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); gems?.resize(cv.width, cv.height); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, rx = Math.min(W / 2 - 228, 460), ry = Math.min(H * 0.43, 330);
    cells.forEach((el, i) => {
      if (!big) { el.style.left = el.style.top = ''; return; }
      const left = i < 4, dy = (((i % 4) - 1.5) / 1.5) * ry * 0.86 + Math.sin(t * 1.1 + i * 1.6) * 9, x = Math.sqrt(1 - (dy / (ry * 1.12)) ** 2) * rx + Math.cos(t * 0.8 + i) * 6;
      el.style.left = `${cx + (left ? -x : x)}px`; el.style.top = `${cy + dy}px`;
    });
    const list = cells.map((el, i) => { const b = el.getBoundingClientRect(); return { x: b.x - box.x + b.width / 2, y: b.y - box.y + (big ? b.height / 2 : 38), r: big ? 28 : 19, i, ...el.dataset }; });
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) glow('190,170,255', hash(i) * W + Math.sin(t * 0.3 + i) * 16, frac(hash(i + 9) - t * (0.006 + hash(i + 3) * 0.01)) * H, 2 + hash(i + 5) * 4, 0.18 + 0.2 * Math.sin(t * 0.7 + i) ** 2);
    if (big) { g.lineWidth = 1; g.strokeStyle = 'rgba(200,180,255,.14)'; g.beginPath(); g.ellipse(cx, cy, rx, ry * 1.12, 0, 0, TAU); g.stroke(); }
    for (const o of list) FX.behind(o.fx, o.x, o.y, o.r, t, o.i);
    g.globalCompositeOperation = 'source-over';
    if (gems) {
      gems.render(list.map((o) => ({ x: o.x * d, y: o.y * d, d: ((2.3 * o.r) / 0.91) * d, pal: GEMS[o.pal], shape: o.shape, spin: o.shape === 'ngoisao' ? Math.sin(t) * 0.6 : t * 0.7 + o.i, lean: 0.28 * Math.sin(t * 1.4 + o.i), tip: 0.2, t: 4 + t * 0.55, seed: o.i, power: 0 })));
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(gems.canvas, 0, 0); g.setTransform(d, 0, 0, d, 0, 0);
    }
    for (const o of list) FX.front(o.fx, o.x, o.y, o.r, t, o.i);
  };
  requestAnimationFrame(draw);
}
