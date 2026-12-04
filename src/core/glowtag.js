// Nhãn "Trước / Sau" cùng bộ nhận diện Miracle Glow, dùng chung cho khung so sánh trong app và ảnh ghép xuất ra:
// "Sau" = cụm pha lê + tia điện (đúng nút Miracle) + chữ cắt giác như chữ "Glow" · "Trước" = chữ mảnh như chữ "Miracle".
// Không khung, không viên nhộng: chỉ một quầng tối mềm phía sau để đọc được trên nền sáng.
import { drawCluster } from './xtal3d.js';
import { gemFx, crystalImg } from './crystalslider.js';

const FONT = "'Manrope Variable', 'Manrope', sans-serif";
const gem = document.createElement('canvas'), probe = document.createElement('canvas').getContext('2d');
// các mặt cắt cứng của chữ Glow (đúng dải màu .mg-g trong CSS)
const FACETS = [['#f4eeff', 0, 0.12], ['#c9adff', 0.12, 0.24], ['#a77dff', 0.24, 0.35], ['#e4d6ff', 0.35, 0.47], ['#b38cff', 0.47, 0.59], ['#93abff', 0.59, 0.68], ['#f0eaff', 0.68, 0.77], ['#b795ff', 0.77, 0.89], ['#dccbff', 0.89, 1]];

/** Kích thước nhãn với cỡ chữ fs: w × h (px), tính cả cụm pha lê của "Sau". */
export function tagSize(text, fs, hot) {
  probe.font = `${hot ? 800 : 300} ${fs * (hot ? 1.75 : 1.45)}px ${FONT}`;
  const tw = probe.measureText(text).width;
  return hot ? { w: fs * 5.4 + tw + fs * 1.4, h: fs * 5.4, tw } : { w: tw + fs * 2.2, h: fs * 5.4, tw };
}

const halo = (g, cx, cy, rx, ry, a) => {
  g.save(); g.translate(cx, cy); g.scale(rx, ry);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(22,6,62,${a})`); r.addColorStop(0.5, `rgba(32,10,86,${a * 0.74})`); r.addColorStop(1, 'rgba(48,16,120,0)');
  g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
};

/** Vẽ nhãn: (x, cy) = mép trái và đường giữa. t = giây (ảnh xuất ra dùng t cố định). */
export function drawTag(g, text, x, cy, fs, hot, t = 2.2) {
  const { w, tw } = tagSize(text, fs, hot), size = fs * (hot ? 1.75 : 1.45);
  g.save(); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `${hot ? 800 : 300} ${size}px ${FONT}`;
  if (hot) { halo(g, x + fs * 2.7, cy, fs * 3.5, fs * 2.7, 0.92); halo(g, x + fs * 5.4 + tw * 0.5, cy, tw * 0.5 + fs * 2.6, fs * 1.9, 0.9); } else halo(g, x + w * 0.5, cy, w * 0.68, fs * 1.8, 0.86);
  const tx = x + (hot ? fs * 5.4 : fs * 1.1), ty = cy + fs * 0.06;
  if (!hot) {
    g.shadowColor = 'rgba(200,180,255,.85)'; g.shadowBlur = fs * 0.7; g.fillStyle = '#f3efff'; g.fillText(text, tx, ty);
    g.restore(); return;
  }
  const gx = x + fs * 2.7, W = fs * 3.7; // tâm và bề ngang khối pha lê
  gemFx(g, gx, cy, W, t, false);
  const px = Math.round(W * 1.5 * Math.max(1, Math.min(2.5, g.getTransform().a)));
  drawCluster(gem, t, 0.25, px);
  g.save(); g.shadowColor = 'rgba(160,110,255,.95)'; g.shadowBlur = fs * 0.9; g.drawImage(gem, gx - W * 0.75, cy - W * 0.75, W * 1.5, W * 1.5); g.restore();
  gemFx(g, gx, cy, W, t, true);
  g.save(); g.globalCompositeOperation = 'lighter'; gemFx(g, gx, cy, W, t, true); g.restore(); // tia phía trước vẽ thêm một lượt cho sáng rõ
  // chữ cắt giác: quầng tím trước, rồi tô các mặt cứng theo đường chéo
  g.shadowColor = 'rgba(150,100,255,1)'; g.shadowBlur = fs * 0.85; g.fillStyle = '#8f63f0'; g.fillText(text, tx, ty); g.shadowBlur = fs * 0.3; g.fillText(text, tx, ty); g.shadowColor = 'transparent';
  const gr = g.createLinearGradient(tx, ty - size * 0.5, tx + tw * 0.82, ty + size * 0.75);
  for (const [c, a, b] of FACETS) { gr.addColorStop(a, c); gr.addColorStop(b, c); }
  g.fillStyle = gr; g.fillText(text, tx, ty);
  g.lineWidth = Math.max(0.5, fs * 0.035); g.strokeStyle = 'rgba(255,255,255,.65)'; g.strokeText(text, tx, ty);
  // mảnh pha lê nhỏ nghiêng ở góc trên chữ, như sau chữ "Glow"
  if (crystalImg.complete && crystalImg.naturalWidth) {
    g.translate(tx + tw + fs * 0.3, ty - size * 0.52); g.rotate(0.49);
    g.shadowColor = '#c9a8ff'; g.shadowBlur = fs * 0.4; g.drawImage(crystalImg, -fs * 0.22, -fs * 0.36, fs * 0.44, fs * 0.7);
  }
  g.restore();
}

/** Nhãn sống trong khung so sánh: mỗi canvas một nhãn, chỉ vẽ lại khi đang hiện. */
export function liveTags(box, items) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0;
  const paint = (t) => {
    for (const { cv, text, hot } of items) {
      const fs = innerWidth > 900 ? 14 : 11.5, { w, h } = tagSize(text, fs, hot), d = Math.min(3, devicePixelRatio || 1);
      const P = Math.ceil(Math.max(fs * 1.4, w * 0.2)), W = Math.ceil(w) + 2 * P, H = Math.ceil(h) + 4; // chừa lề cho quầng tối khỏi bị cắt thành cạnh thẳng
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.margin = `0 ${-P}px`; }
      const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      drawTag(g, text, P, H / 2, fs, hot, t);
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
