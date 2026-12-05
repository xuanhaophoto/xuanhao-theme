// Cảnh nền các chương: trời, dãy núi pha lê và vài chuyển động nhẹ. Cố ý tối để đá luôn nổi bật.
const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const hash = (i) => frac(Math.sin(i * 91.7 + 43.3) * 43758.5453);

const SCENES = {
  dawn: { sky: [[0, '#171338'], [0.55, '#43285c'], [0.82, '#8a4a6e'], [1, '#c4756a']], sun: [0.8, 0.78, 0.09, '255,205,170'], ridges: ['#3b2150', '#27163f', '#160d2b'], mote: '255,215,190', stars: 40, rays: '255,190,170' },
  gold: { sky: [[0, '#1c0c28'], [0.5, '#4c1c3c'], [0.78, '#9c3f2c'], [1, '#d98a2c']], sun: [0.3, 0.72, 0.13, '255,196,90'], ridges: ['#4c1d2e', '#2f1124', '#190918'], mote: '255,200,90', stars: 14, rays: '255,160,70' },
  night: { sky: [[0, '#040716'], [0.55, '#0b1436'], [1, '#17285a']], sun: [0.17, 0.2, 0.05, '215,230,255'], ridges: ['#13204a', '#0c1434', '#060a20'], mote: '160,210,255', stars: 170, aurora: ['80,255,190', '90,170,255', '200,110,255'] },
  deep: { sky: [[0, '#0d5c78'], [0.35, '#08334f'], [0.75, '#041a30'], [1, '#020c18']], sun: [0.5, -0.04, 0.12, '150,240,255'], ridges: ['#0a2c3e', '#061d2c', '#031019'], mote: '140,235,255', stars: 0, rays: '120,230,255', down: true, bubbles: 26 },
  lava: { sky: [[0, '#12060a'], [0.5, '#36090d'], [0.8, '#82190c'], [1, '#e0561a']], sun: [0.52, 0.96, 0.2, '255,120,40'], ridges: ['#3a0d10', '#24070a', '#110305'], mote: '255,140,50', stars: 0, rays: '255,90,30', embers: 70 },
  frost: { sky: [[0, '#0b1830'], [0.5, '#1f4168'], [0.8, '#4d7fa8'], [1, '#a9d6e8']], sun: [0.72, 0.2, 0.07, '225,245,255'], ridges: ['#2a5478', '#183656', '#0c1d34'], mote: '230,245,255', stars: 50, snow: 90 },
  cave: { sky: [[0, '#0a0414'], [0.45, '#1b0a38'], [0.8, '#3a1670'], [1, '#6a2fa8']], sun: [0.5, 0.92, 0.12, '200,130,255'], ridges: ['#2c1252', '#1c0a38', '#0e0520'], mote: '210,160,255', stars: 0, rays: '170,110,255', roof: ['#1a0a34', '#0b0418'] },
  galaxy: { sky: [[0, '#030208'], [0.5, '#12082c'], [0.8, '#241048'], [1, '#3c1a52']], sun: [0.76, 0.24, 0.045, '255,225,245'], ridges: ['#1c0f38', '#110926', '#080414'], mote: '255,200,240', stars: 260, aurora: ['255,90,190', '110,120,255'] },
};

export function createScenery(g, { glow, star }) {
  let still = null, key = '';
  function paint(name, W, H) { // phần đứng yên: vẽ một lần cho mỗi cảnh và cỡ màn
    const S = SCENES[name], c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W)); c.height = Math.max(1, Math.round(H));
    const q = c.getContext('2d'), sky = q.createLinearGradient(0, 0, 0, H);
    for (const [at, col] of S.sky) sky.addColorStop(at, col);
    q.fillStyle = sky; q.fillRect(0, 0, W, H);
    const [sx, sy, sr, col] = S.sun, R = Math.min(W, H) * sr, x = sx * W, y = sy * H;
    const halo = q.createRadialGradient(x, y, R * 0.8, x, y, R * 5); halo.addColorStop(0, `rgba(${col},.5)`); halo.addColorStop(1, `rgba(${col},0)`); q.fillStyle = halo; q.fillRect(0, 0, W, H);
    q.fillStyle = `rgba(${col},.85)`; q.beginPath(); q.arc(x, y, R, 0, TAU); q.fill();
    if (name === 'night') { q.fillStyle = S.sky[0][1]; q.beginPath(); q.arc(x + R * 0.45, y - R * 0.3, R * 0.9, 0, TAU); q.fill(); } // trăng lưỡi liềm
    S.ridges.forEach((fill, layer) => { // ba lớp đỉnh nhọn như cụm tinh thể
      const top = H * (0.7 + layer * 0.09), step = W / (7 + layer * 3);
      q.fillStyle = fill; q.beginPath(); q.moveTo(0, H);
      for (let i = 0, px = 0; px <= W + step; i++, px += step) { const peak = top - hash(i + layer * 31) * H * (0.17 - layer * 0.04); q.lineTo(px, top + H * 0.05); q.lineTo(px + step * (0.3 + hash(i + 5) * 0.4), peak); }
      q.lineTo(W, H); q.fill();
      q.strokeStyle = `rgba(${col},${0.22 - layer * 0.06})`; q.lineWidth = 1.2; q.stroke();
    });
    if (S.roof) S.roof.forEach((fill, layer) => { // thạch nhũ treo từ trần hang
      const step = W / (9 + layer * 4);
      q.fillStyle = fill; q.beginPath(); q.moveTo(0, 0);
      for (let i = 0, px = 0; px <= W + step; i++, px += step) { q.lineTo(px, H * 0.02); q.lineTo(px + step * (0.3 + hash(i + 40 + layer) * 0.4), H * (0.04 + hash(i + layer * 17) * (0.17 - layer * 0.08))); }
      q.lineTo(W, 0); q.fill();
    });
    q.fillStyle = 'rgba(8,4,18,.22)'; q.fillRect(0, 0, W, H);
    return c;
  }
  return (name, W, H, t) => {
    const k = `${name}${W}x${H}`;
    if (k !== key) { still = paint(name, W, H); key = k; }
    const S = SCENES[name];
    g.drawImage(still, 0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#f4f0ff';
    for (let i = 0; i < S.stars; i++) { g.globalAlpha = 0.18 + 0.6 * Math.sin(t * (0.6 + hash(i)) + i) ** 2; const r = 0.6 + hash(i + 3) * 1.4; g.fillRect(hash(i + 1) * W, hash(i + 2) ** 1.5 * H * 0.7, r, r); }
    g.globalAlpha = 1;
    if (S.aurora) S.aurora.forEach((col, i) => { // dải cực quang uốn lượn
      for (let x = 0; x <= W; x += 24) {
        const y = H * (0.16 + 0.07 * i) + Math.sin(x * 0.006 + t * 0.35 + i * 2) * H * 0.07 + Math.sin(x * 0.017 - t * 0.5 + i) * H * 0.025, len = H * (0.12 + 0.07 * Math.sin(x * 0.011 + t * 0.7 + i * 3));
        glow(col, x, y, len, 0.075);
      }
    });
    if (S.aurora) { const u = frac(t / 5.5); if (u < 0.12) { const i = Math.floor(t / 5.5), x = (0.2 + hash(i) * 0.7) * W - u * W * 2, y = hash(i + 9) * H * 0.35 + u * H; for (let j = 0; j < 12; j++) glow('200,230,255', x + j * 11, y - j * 5.5, 7 - j * 0.4, (1 - j / 12) * (1 - u / 0.12)); star(x, y, 12, '200,230,255', 1 - u / 0.12); } }
    if (S.rays) for (let i = 0; i < 5; i++) { // tia nắng xiên quét rất chậm
      const x = S.sun[0] * W, y = S.sun[1] * H, a = (S.down ? 1 : -1) * (Math.PI / 2) + (i - 2) * 0.5 + Math.sin(t * 0.12 + i) * 0.12, L = Math.hypot(W, H);
      const gr = g.createRadialGradient(x, y, 0, x, y, L); gr.addColorStop(0, `rgba(${S.rays},.13)`); gr.addColorStop(0.7, `rgba(${S.rays},0)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 0.08) * L, y + Math.sin(a - 0.08) * L); g.lineTo(x + Math.cos(a + 0.08) * L, y + Math.sin(a + 0.08) * L); g.fill();
    }
    if (S.bubbles) { g.strokeStyle = 'rgba(190,245,255,.35)'; g.lineWidth = 1.3; for (let i = 0; i < S.bubbles; i++) { const u = frac(hash(i + 7) - t * (0.03 + hash(i) * 0.05)); g.beginPath(); g.arc(hash(i + 11) * W + Math.sin(t * 1.4 + i) * 12, u * (H + 40) - 20, 2 + hash(i + 13) * 7, 0, TAU); g.stroke(); } }
    if (S.snow) for (let i = 0; i < S.snow; i++) { const u = frac(hash(i + 31) + t * (0.025 + hash(i) * 0.05)), r = 1 + hash(i + 37) * 2.4; g.globalAlpha = 0.25 + 0.5 * hash(i + 41); g.fillStyle = '#eaf8ff'; g.beginPath(); g.arc(hash(i + 43) * W + Math.sin(t * 0.8 + i) * 22, u * (H + 20) - 10, r, 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (S.embers) for (let i = 0; i < S.embers; i++) { const u = frac(hash(i + 17) - t * (0.05 + hash(i) * 0.09)); glow(i % 3 ? '255,130,30' : '255,210,90', hash(i + 21) * W + Math.sin(t * 1.8 + i) * 18, u * H, 2 + hash(i + 23) * 4, u); }
    for (let i = 0; i < 36; i++) { const u = frac(hash(i + 60) - t * (0.012 + hash(i) * 0.02)); glow(S.mote, hash(i + 80) * W + Math.sin(t * 0.5 + i) * 20, u * H, 3 + hash(i + 90) * 9, 0.2 + 0.35 * hash(i + 4)); }
    g.restore();
  };
}
