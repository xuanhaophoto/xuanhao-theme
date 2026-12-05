// Chữ và nút "đá quý": mặt cắt tam giác sáng tối, viền vát, khối dày, vệt sáng lướt và tia loé. Phần tĩnh vẽ một lần.
const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const hash = (i) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };
const FONT = "'Manrope Variable',sans-serif";
// stops: màu chạy ngang; metal: màu viền kim loại; side: màu thành khối
export const STYLES = {
  diamond: { stops: [[150, 220, 255], [235, 240, 255], [255, 190, 235], [180, 160, 255]], metal: ['#ffffff', '#b9c8ff', '#ffffff', '#8f9be0'], side: '#2b1f63', glow: '170,200,255', ink: '#1a1140', cut: 'emerald' },
  royal: { stops: [[170, 20, 90], [235, 40, 130], [140, 50, 220], [90, 40, 200]], metal: ['#fff4c4', '#d9a441', '#ffe9a0', '#8a5a17'], side: '#4a2a08', glow: '255,196,90', ink: '#ffffff', cut: 'emerald' },
  aurora: { stops: [[190, 165, 255], [245, 240, 255], [168, 120, 255], [120, 190, 255], [235, 175, 255]], metal: ['#ffffff', '#c3a6ff', '#ffffff', '#7d55f0'], side: '#2a1466', glow: '165,120,255', ink: '#ffffff', cut: 'point' },
  crystal: { stops: [[255, 170, 70], [255, 95, 190], [165, 90, 255], [70, 150, 255]], metal: ['#ffe3ff', '#b57cff', '#ffd9f4', '#6a35c9'], side: '#2a0b52', glow: '220,120,255', ink: '#ffffff', cut: 'point' },
};
const mix = (stops, u, k) => { // màu tại vị trí u, k>0 pha trắng, k<0 pha tối
  const x = Math.min(0.999, Math.max(0, u)) * (stops.length - 1), i = Math.floor(x), f = x - i;
  return `rgb(${stops[i].map((v, j) => { const c = v + (stops[i + 1][j] - v) * f; return Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)); }).join(',')})`;
};
const metalGrad = (q, st, x0, y0, x1, y1) => { const g = q.createLinearGradient(x0, y0, x1, y1); st.metal.forEach((c, i) => g.addColorStop(i / (st.metal.length - 1), c)); return g; };
const tri = (q, a, b, c, fill) => { q.fillStyle = fill; q.strokeStyle = fill; q.lineWidth = 1; q.beginPath(); q.moveTo(...a); q.lineTo(...b); q.lineTo(...c); q.closePath(); q.fill(); q.stroke(); };
const LIGHT = [-0.46, 0.62, 0.02, -0.28, 0.85, -0.12, 0.3, -0.4, 0.12];
const shade = (i) => LIGHT[Math.floor(hash(i) * LIGHT.length)];

function facetField(w, h, cell, st, seed) {
  const [c, q] = make(w, h), nx = Math.ceil(w / cell) + 1, ny = Math.ceil(h / cell) + 1;
  const P = (i, j) => [i * cell + (hash(i * 31 + j * 7 + seed) - 0.5) * cell * 0.85, j * cell + (hash(i * 13 + j * 53 + seed) - 0.5) * cell * 0.85];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P(i, j), b = P(i + 1, j), d = P(i, j + 1), e = P(i + 1, j + 1), flip = (i + j) % 2, u = (i * cell) / w, top = 0.2 - (j * cell) / h * 0.42, n = i * 97 + j * 41 + seed;
    tri(q, a, b, flip ? d : e, mix(st.stops, u, Math.max(-0.7, Math.min(0.9, shade(n) + top))));
    tri(q, flip ? b : a, e, d, mix(st.stops, u + 0.04, Math.max(-0.7, Math.min(0.9, shade(n + 5) + top - 0.08))));
  }
  return c;
}

// chữ đá quý: trả về { canvas, draw(t) } với canvas rộng vừa chữ
export function gemText(text, size, styleName) {
  const st = STYLES[styleName], d = Math.min(2, devicePixelRatio || 1), px = size * d, font = `800 ${px}px ${FONT}`;
  const m = make(4, 4)[1]; m.font = font; m.letterSpacing = `${-px * 0.02}px`;
  const w = Math.ceil(m.measureText(text).width + px * 0.5), h = Math.ceil(px * 1.55), x = w / 2, y = px * 1.12;
  const pen = (q) => { q.font = font; q.letterSpacing = `${-px * 0.02}px`; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.lineJoin = 'round'; };
  const [mask, mq] = make(w, h); pen(mq); mq.fillStyle = '#fff'; mq.fillText(text, x, y);
  const masked = (paint) => { const [c, q] = make(w, h); paint(q); q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0); return c; };
  const edge = (dx, dy, col) => { const [c, q] = make(w, h); q.drawImage(mask, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(mask, dx, dy); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, w, h); return c; };
  const [base, q] = make(w, h); pen(q);
  q.save(); q.shadowColor = `rgba(${st.glow},.75)`; q.shadowBlur = px * 0.22; q.fillStyle = st.side; q.fillText(text, x, y + px * 0.07); q.restore();
  q.fillStyle = st.side; q.strokeStyle = st.side; q.lineWidth = px * 0.065;
  for (let k = Math.round(px * 0.07); k > 0; k--) { q.strokeText(text, x, y + k); q.fillText(text, x, y + k); }
  q.strokeStyle = metalGrad(q, st, 0, y - px * 0.85, px * 0.5, y + px * 0.2); q.lineWidth = px * 0.062; q.strokeText(text, x, y);
  q.drawImage(masked((c) => c.drawImage(facetField(w, h, px * 0.17, st, text.length * 7), 0, 0)), 0, 0);
  q.globalAlpha = 0.85; q.drawImage(edge(px * 0.016, px * 0.022, '#fff'), 0, 0); q.globalAlpha = 0.45; q.drawImage(edge(-px * 0.018, -px * 0.024, '#12002e'), 0, 0); q.globalAlpha = 1;
  // chỗ đặt tia loé: mép trên của nét chữ
  const data = mq.getImageData(0, 0, w, h).data, spots = [];
  for (let n = 0; spots.length < 7 && n < 4000; n++) { const sx = Math.floor(hash(n) * w), sy = Math.floor(hash(n + 999) * h); if (data[(sy * w + sx) * 4 + 3] > 200 && data[(Math.max(0, sy - 6 * d) * w + sx) * 4 + 3] < 40 && spots.every((p) => Math.abs(p[0] - sx) > px * 0.35)) spots.push([sx, sy]); }
  const [canvas, g] = make(w, h); canvas.style.width = `${w / d}px`; canvas.style.height = `${h / d}px`;
  const [sweep, sq] = make(w, h);
  const draw = (t) => {
    g.clearRect(0, 0, w, h); g.drawImage(base, 0, 0);
    sq.globalCompositeOperation = 'source-over'; sq.clearRect(0, 0, w, h);
    const u = frac(t / 4.2) * 2.2 - 0.5, gx = u * w, gr = sq.createLinearGradient(gx - px * 0.45, 0, gx + px * 0.45, px * 0.3);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sq.fillStyle = gr; sq.fillRect(0, 0, w, h);
    sq.globalCompositeOperation = 'destination-in'; sq.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'lighter'; g.drawImage(sweep, 0, 0);
    spots.forEach(([sx, sy], i) => { const a = Math.max(0, Math.sin(t * 1.7 + i * 2.3)) ** 7; if (a > 0.03) sparkle(g, sx, sy, px * 0.24 * a, a, st.glow); });
    g.globalCompositeOperation = 'source-over';
  };
  draw(1);
  return { canvas, draw };
}

function sparkle(g, x, y, r, a, col) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * 0.7); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.fillStyle = `rgba(255,255,255,${a})`;
  for (const [w, h] of [[r, r * 0.07], [r * 0.07, r]]) { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y, x, y - h); g.quadraticCurveTo(x, y, x + w, y); g.quadraticCurveTo(x, y, x, y + h); g.quadraticCurveTo(x, y, x - w, y); g.fill(); }
}

// nút đá quý vẽ làm nền phía sau chữ: viên giác cắt ('emerald') hoặc thỏi pha lê hai đầu nhọn ('point')
export function gemButton(el, styleName, main) {
  const st = STYLES[styleName], d = Math.min(2, devicePixelRatio || 1), bw = el.offsetWidth, bh = el.offsetHeight, pad = 14;
  const w = (bw + pad * 2) * d, h = (bh + pad * 2) * d, [canvas, g] = make(w, h), [base, q] = make(w, h);
  Object.assign(canvas.style, { position: 'absolute', left: `-${pad}px`, top: `-${pad}px`, width: `${bw + pad * 2}px`, height: `${bh + pad * 2}px`, zIndex: -1, pointerEvents: 'none' });
  const x0 = pad * d, y0 = pad * d, x1 = x0 + bw * d, y1 = y0 + bh * d, cy = (y0 + y1) / 2, H = y1 - y0;
  const shape = (i) => {
    if (st.cut === 'point') { const c = H * 0.55 - i * 0.35; return [[x0 + c, y0 + i], [x1 - c, y0 + i], [x1 - i * 1.7, cy], [x1 - c, y1 - i], [x0 + c, y1 - i], [x0 + i * 1.7, cy]]; }
    const c = H * 0.3 - i * 0.4; return [[x0 + i + c, y0 + i], [x1 - i - c, y0 + i], [x1 - i, y0 + i + c], [x1 - i, y1 - i - c], [x1 - i - c, y1 - i], [x0 + i + c, y1 - i], [x0 + i, y1 - i - c], [x0 + i, y0 + i + c]];
  };
  const path = (P) => { q.beginPath(); P.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); };
  const out = shape(0), inn = shape(H * (main ? 0.2 : 0.17));
  q.save(); q.shadowColor = `rgba(${st.glow},${main ? 0.85 : 0.4})`; q.shadowBlur = (main ? 16 : 9) * d; q.shadowOffsetY = 3 * d; path(out); q.fillStyle = st.side; q.fill(); q.restore();
  const dim = main ? 0 : -0.38, at = (p) => (p[0] - x0) / (x1 - x0);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  out.forEach((a, i) => { // vành giác: mặt hướng lên sáng, hướng xuống tối, mỗi cạnh chia nhiều tam giác
    const j = (i + 1) % out.length, b = out[j], c = inn[j], e = inn[i], up = ((a[1] + b[1]) / 2 - cy) / (H / 2);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / (H * 0.7)));
    const lerp = (p, r, u) => [p[0] + (r[0] - p[0]) * u, p[1] + (r[1] - p[1]) * u];
    for (let k = 0; k < n; k++) {
      const A = lerp(a, b, k / n), B = lerp(a, b, (k + 1) / n), E = lerp(e, c, k / n), C = lerp(e, c, (k + 1) / n), M = mid(E, C), light = -up * 0.45 + dim;
      const f = (m, s) => mix(st.stops, at(m), Math.max(-0.75, Math.min(0.92, light + s)));
      tri(q, A, M, E, f(A, 0.05)); tri(q, A, B, M, f(M, k % 2 ? 0.45 : 0.22)); tri(q, B, C, M, f(B, -0.2));
    }
  });
  path(inn); const t = q.createLinearGradient(inn[0][0], 0, x1, 0); st.stops.forEach((c, i) => t.addColorStop(i / (st.stops.length - 1), mix(st.stops, i / (st.stops.length - 1), dim - 0.04))); q.fillStyle = t; q.fill();
  q.save(); path(inn); q.clip(); // mặt bàn: mảng phản chiếu chéo
  for (let i = 0; i < 4; i++) { const gx = x0 + (x1 - x0) * (0.08 + i * 0.27); tri(q, [gx, y0], [gx + H * (0.5 + hash(i) * 0.4), y0], [gx - H * 0.4, y1], `rgba(255,255,255,${(main ? 0.2 : 0.09) * (0.5 + hash(i + 3))})`); }
  const gl = q.createLinearGradient(0, y0, 0, y1); gl.addColorStop(0, 'rgba(255,255,255,.28)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(20,0,50,.3)'); q.fillStyle = gl; q.fillRect(x0, y0, x1 - x0, H); q.restore();
  path(inn); q.strokeStyle = 'rgba(255,255,255,.6)'; q.lineWidth = d; q.stroke();
  path(out); q.strokeStyle = metalGrad(q, st, x0, y0, x0 + H * 2, y1); q.lineWidth = (main ? 2.6 : 2) * d; q.stroke();
  const draw = (time) => {
    g.clearRect(0, 0, w, h); g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'lighter';
    if (main) { const u = frac(time / 3.4) * 2.4 - 0.6, gx = x0 + u * (x1 - x0); g.save(); g.beginPath(); out.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.clip(); const gr = g.createLinearGradient(gx - H, 0, gx + H, H * 0.6); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, H); g.restore(); }
    for (let i = 0; i < (main ? 3 : 1); i++) { const a = Math.max(0, Math.sin(time * 2 + i * 2.1 + bw)) ** 8; if (a > 0.03) { const p = out[(i * 3 + 1) % out.length]; sparkle(g, p[0], p[1], 13 * d * a, a, st.glow); } }
    g.globalCompositeOperation = 'source-over';
  };
  el.prepend(canvas); draw(1);
  return { canvas, draw };
}
