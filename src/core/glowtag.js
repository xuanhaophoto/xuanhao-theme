// Nhãn "Trước / Sau", dùng chung cho khung so sánh trong app và ảnh ghép xuất ra (anh chọn mẫu 3 ngày 4.12):
// nền tím đậm, mặt cắt pha lê chỉ hiện ở góc phải, chữ gọn đặt lên trên · "Sau" tím sáng + ngôi sao · "Trước" màu khói trầm.
const FONT = "'Manrope Variable', 'Manrope', 'Noto Sans JP', sans-serif";
const probe = document.createElement('canvas').getContext('2d');
const rnd = (i) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
const font = (fs, hot) => `${hot ? 800 : 500} ${fs * 1.12}px ${FONT}`;

/** Kích thước nhãn với cỡ fs: cao 2,3 × fs. */
export function tagSize(text, fs, hot) {
  probe.font = font(fs, hot);
  const tw = probe.measureText(text).width;
  return { w: Math.max(fs * 5.9, tw + fs * 3.1), h: fs * 2.3, tw };
}

// nền mặt cắt pha lê: lưới tam giác lệch, mỗi mặt một sắc
function facets(g, x, y, w, h, pal, alpha, line) {
  const nx = 6, ny = 2, P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const jx = i && i < nx ? (rnd(5 + i * 7 + j * 31) - 0.5) * 0.8 : 0, jy = j && j < ny ? (rnd(5 + i * 13 + j * 5) - 0.5) * 0.7 : 0;
    P.push([x + ((i + jx) / nx) * w, y + ((j + jy) / ny) * h]);
  }
  let n = 0;
  const tri = (a, b, c) => {
    const col = pal[Math.floor(rnd(5 + n++ * 3.7) * pal.length)], gr = g.createLinearGradient(a[0], a[1], c[0], c[1]);
    gr.addColorStop(0, col); gr.addColorStop(1, pal[(n * 2) % pal.length]);
    g.globalAlpha = alpha; g.fillStyle = gr; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = line; g.stroke(); g.globalAlpha = 1;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1];
    if ((i + j) % 2) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); }
  }
}

/** Vẽ nhãn: (x, cy) = mép trái và đường giữa. glint 0..1 = vệt sáng lướt qua nhãn "Sau" (-1: không có). */
export function drawTag(g, text, x, cy, fs, hot, glint = -1) {
  const { w, h } = tagSize(text, fs, hot), y = cy - h / 2, u = h / 74; // u = 1px của mẫu anh duyệt (nhãn cao 74)
  const box = (inset = 0) => { g.beginPath(); g.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, h * 0.3); };
  g.save();
  const k = g.getTransform().a || 1; // bóng đổ tính theo điểm ảnh thật của canvas
  g.save(); g.shadowColor = hot ? 'rgba(130,80,255,.75)' : 'rgba(10,5,30,.45)'; g.shadowBlur = (hot ? 30 : 18) * u * k; g.shadowOffsetY = 6 * u * k; box(); g.fillStyle = hot ? '#3a1d8c' : '#221c33'; g.fill(); g.restore();
  g.save(); box(); g.clip();
  let gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, hot ? '#2a1466' : '#17132a'); gr.addColorStop(1, hot ? '#5b2fc4' : '#2c2740'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x + w * 0.55, y, w * 0.45, h); g.clip();
  facets(g, x + w * 0.4, y, w * 0.7, h, hot ? ['#c9b0ff', '#8b5cf6', '#efe6ff', '#6f8cff', '#a77dff'] : ['#6b6684', '#4a4560', '#8a85a0'], hot ? 0.75 : 0.4, u);
  g.restore();
  gr = g.createLinearGradient(x + w * 0.55, 0, x + w * 0.9, 0); gr.addColorStop(0, hot ? 'rgba(66,32,150,1)' : 'rgba(33,28,50,1)'); gr.addColorStop(1, 'rgba(60,30,140,0)'); g.fillStyle = gr; g.fillRect(x + w * 0.54, y, w * 0.4, h);
  if (glint >= 0) { const gx = x - w * 0.3 + glint * w * 1.6; gr = g.createLinearGradient(gx - h * 0.35, y, gx + h * 0.35, y + h * 0.25); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  g.restore();
  gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.5, hot ? 'rgba(190,160,255,.45)' : 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,.75)');
  g.strokeStyle = gr; g.lineWidth = 2 * u; box(u); g.stroke();
  g.save(); g.font = font(fs, hot); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hot ? '#fff' : '#f3efff'; g.shadowColor = 'rgba(25,5,80,.85)'; g.shadowBlur = 8 * u * k; g.shadowOffsetY = 2 * u * k; g.fillText(text, x + w / 2, cy + 2 * u); g.restore();
  if (hot) { // ngôi sao 4 cánh ở góc trên
    const sx = x + w - 22 * u, sy = y + 5 * u, r = 17 * u;
    g.beginPath(); for (let n = 0; n < 8; n++) { const a = -Math.PI / 2 + n * Math.PI / 4, d = n % 2 ? r * 0.2 : r; g[n ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * d, sy + Math.sin(a) * d); } g.closePath();
    g.shadowColor = '#c9a8ff'; g.shadowBlur = r * k; g.fillStyle = '#fff'; g.fill();
  }
  g.restore();
}

/** Nhãn sống trong khung so sánh: mỗi canvas một nhãn, chỉ vẽ lại khi đang hiện. */
export function liveTags(box, items) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0;
  const paint = (t) => {
    for (const { cv, text, hot } of items) {
      const fs = innerWidth > 900 ? 15 : 13, { w, h } = tagSize(text, fs, hot), d = Math.min(3, devicePixelRatio || 1);
      const P = Math.ceil(fs * 1.2), W = Math.ceil(w) + 2 * P, H = Math.ceil(h) + 2 * P; // chừa lề cho quầng sáng và ngôi sao
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.margin = `${-P}px`; }
      const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      const u = (t % 5) / 5; // vệt sáng lướt qua mỗi 5 giây
      drawTag(g, text, P, H / 2, fs, hot, !hot || still || u < 0.2 || u > 0.5 ? -1 : (u - 0.2) / 0.3);
    }
  };
  const frame = (now) => {
    raf = 0; if (box.hidden) return;
    if (now - last > 40) { last = now; paint(now / 1000); }
    if (!still) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!box.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
  new MutationObserver(wake).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  document.fonts?.ready.then(wake);
}
