// Hiệu ứng đá đặc biệt: hình vẽ sẵn (bông tuyết, hơi lạnh, khói, lửa, băng mọc) + hạt chuyển động tính theo thời gian, không cần lưu trạng thái.
const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const hash = (i) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
const make = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rgb = (s, a) => `rgba(${s},${a})`;

// đám mây mềm lởm chởm (ghép nhiều đốm) dùng làm hơi lạnh, khói
function puffSprite(col, dense = 0.2) {
  const [c, q] = make(128);
  for (let i = 0; i < 26; i++) {
    const a = hash(i) * TAU, d = Math.sqrt(hash(i + 40)) * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 14 + hash(i + 80) * 20;
    const gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgb(col, dense)); gr.addColorStop(1, rgb(col, 0)); q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}
// bông tuyết sáu cánh có nhánh con, quầng xanh
function flakeSprite(kind) {
  const [c, q] = make(96);
  q.translate(48, 48); q.lineCap = 'round'; q.shadowColor = 'rgba(120,220,255,.95)'; q.shadowBlur = 7;
  const branches = [[[0.38, 0.2], [0.62, 0.26], [0.82, 0.14]], [[0.3, 0.14], [0.55, 0.32], [0.76, 0.2]], [[0.46, 0.3], [0.72, 0.18]]][kind];
  for (let i = 0; i < 6; i++) {
    q.save(); q.rotate((i / 6) * TAU);
    q.strokeStyle = '#f4fdff'; q.lineWidth = 2.6; q.beginPath(); q.moveTo(0, 0); q.lineTo(40, 0); q.stroke();
    q.lineWidth = 1.7; q.beginPath();
    for (const [u, len] of branches) for (const e of [-1, 1]) { q.moveTo(40 * u, 0); q.lineTo(40 * u + Math.cos(0.9) * 40 * len, e * Math.sin(0.9) * 40 * len); }
    q.stroke();
    if (kind !== 2) { q.fillStyle = '#fff'; q.beginPath(); q.moveTo(44, 0); q.lineTo(40, 3); q.lineTo(36, 0); q.lineTo(40, -3); q.fill(); }
    q.restore();
  }
  q.strokeStyle = '#d6f6ff'; q.lineWidth = 1.6; q.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU, r = kind === 1 ? 11 : 8; i ? q.lineTo(Math.cos(a) * r, Math.sin(a) * r) : q.moveTo(Math.cos(a) * r, Math.sin(a) * r); } q.stroke();
  return c;
}
// gai băng: lăng trụ nhọn có sống sáng
function iceSprite() {
  const [c, q] = make(128, 48);
  const gr = q.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, 'rgba(90,170,255,0)'); gr.addColorStop(0.35, 'rgba(150,220,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  q.fillStyle = gr; q.beginPath(); q.moveTo(0, 24); q.lineTo(44, 8); q.lineTo(126, 24); q.lineTo(44, 40); q.fill();
  q.fillStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.moveTo(8, 24); q.lineTo(44, 11); q.lineTo(120, 24); q.fill();
  q.strokeStyle = 'rgba(255,255,255,.95)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(6, 24); q.lineTo(126, 24); q.moveTo(44, 8); q.lineTo(58, 24); q.lineTo(44, 40); q.stroke();
  return c;
}
// lưỡi lửa: gốc tròn, ngọn nhọn, lõi vàng trắng
function flameSprite() {
  const [c, q] = make(64, 96);
  const tongue = (k, c0, c1) => {
    const gr = q.createRadialGradient(32, 70, 0, 32, 62, 42 * k + 8); gr.addColorStop(0, c0); gr.addColorStop(1, c1); q.fillStyle = gr;
    q.beginPath(); q.moveTo(32 + 4 * k, 94 - 90 * k);
    q.bezierCurveTo(32 - 4 * k, 96 - 62 * k, 32 + 28 * k, 90 - 34 * k, 32 + 24 * k, 72);
    q.bezierCurveTo(32 + 20 * k, 92, 32 - 20 * k, 92, 32 - 24 * k, 72);
    q.bezierCurveTo(32 - 26 * k, 50, 32 - 4 * k, 96 - 54 * k, 32 + 4 * k, 94 - 90 * k); q.fill();
  };
  q.filter = 'blur(2px)'; tongue(1, 'rgba(255,120,20,.95)', 'rgba(220,30,0,0)'); tongue(0.7, 'rgba(255,200,60,1)', 'rgba(255,90,0,.05)'); tongue(0.4, 'rgba(255,255,230,1)', 'rgba(255,210,80,.1)');
  return c;
}
function starSprite() {
  const [c, q] = make(64);
  q.translate(32, 32); q.shadowColor = 'rgba(255,190,90,1)'; q.shadowBlur = 10; q.fillStyle = '#fff3c4';
  q.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 10 : 23; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.fill();
  return c;
}

// khung băng: dương xỉ băng mọc từ mép vào, sương trắng và lấm tấm lấp lánh (vẽ một lần theo cỡ màn)
function frostFrame(W, H) {
  const k = Math.min(1, 900 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), [c, q] = make(w, h), m = Math.min(w, h);
  let seed = 1; const r = () => hash(seed++);
  for (const [x0, y0, x1, y1] of [[0, 0, 0, m * 0.3], [0, h, 0, h - m * 0.3], [0, 0, m * 0.3, 0], [w, 0, w - m * 0.3, 0]]) {
    const gr = q.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(200,238,255,.62)'); gr.addColorStop(0.4, 'rgba(160,215,255,.22)'); gr.addColorStop(1, 'rgba(160,215,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, w, h);
  }
  q.lineCap = 'round';
  const fern = (x, y, a, len, lw, depth) => { // thân cong, hai bên mọc nhánh ngắn dần
    const steps = 9; let px = x, py = y, an = a;
    const curl = (r() - 0.5) * 0.16;
    for (let i = 0; i < steps; i++) {
      const nx = px + Math.cos(an) * (len / steps), ny = py + Math.sin(an) * (len / steps), u = i / steps;
      q.strokeStyle = rgb('232,249,255', 0.85 * (1 - u * 0.65)); q.lineWidth = lw * (1 - u * 0.8) + 0.25; q.beginPath(); q.moveTo(px, py); q.lineTo(nx, ny); q.stroke();
      if (depth && i > 0) for (const e of [-1, 1]) fern(nx, ny, an + e * (0.85 + r() * 0.2), len * 0.42 * (1 - u) * (0.7 + r() * 0.6), lw * 0.45, depth - 1);
      px = nx; py = ny; an += curl;
    }
  };
  const edge = (n, at) => { for (let i = 0; i < n; i++) { const u = (i + r() * 0.7) / n, [x, y, a] = at(u), corner = Math.abs(u - 0.5) * 2; fern(x, y, a + (r() - 0.5) * 1.1, m * (0.07 + 0.2 * corner * corner + r() * 0.05), 1.6 + corner * 1.6, 2); } };
  const nx = Math.max(7, Math.round(w / 90)), ny = Math.max(6, Math.round(h / 90));
  edge(nx, (u) => [u * w, 0, Math.PI / 2]); edge(nx, (u) => [u * w, h, -Math.PI / 2]); edge(ny, (u) => [0, u * h, 0]); edge(ny, (u) => [w, u * h, Math.PI]);
  for (const [x, y, a] of [[0, 0, 0.8], [w, 0, 2.35], [0, h, -0.8], [w, h, -2.35]]) for (let i = -1; i <= 1; i++) fern(x, y, a + i * 0.45, m * (0.34 - Math.abs(i) * 0.08), 3.4, 2);
  for (let i = 0; i < 900; i++) { const u = r(), side = i % 4, d = r() ** 2.4 * m * 0.22; const x = side < 2 ? u * w : side === 2 ? d : w - d, y = side === 0 ? d : side === 1 ? h - d : u * h; q.fillStyle = rgb('255,255,255', 0.25 + r() * 0.6); q.fillRect(x, y, 1 + r(), 1 + r()); }
  return c;
}

export function createFx(g, { glow, star, base }) {
  const mist = puffSprite('205,240,255'), smoke = puffSprite('78,66,92', 0.36), ash = puffSprite('168,152,180', 0.26), flakes = [0, 1, 2].map(flakeSprite), ice = iceSprite(), flame = flameSprite(), five = starSprite();
  let frost = null, frostKey = '';
  const put = (img, x, y, w, h, a, rot = 0, add = true) => { // vẽ một hình quanh tâm (x,y)
    if (a <= 0.01) return;
    g.save(); g.globalCompositeOperation = add ? 'lighter' : 'source-over'; g.globalAlpha = Math.min(1, a); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore();
  };
  const add = (draw) => { g.save(); g.globalCompositeOperation = 'lighter'; draw(); g.restore(); };
  const rays = (x, y, n, r0, r1, col, a, rot, width = 0.1) => add(() => {
    const gr = g.createRadialGradient(x, y, r0, x, y, r1); gr.addColorStop(0, rgb(col, a)); gr.addColorStop(1, rgb(col, 0)); g.fillStyle = gr; g.beginPath();
    for (let i = 0; i < n; i++) { const an = rot + (i / n) * TAU, len = r1 * (i % 2 ? 0.7 : 1); g.moveTo(x, y); g.lineTo(x + Math.cos(an - width) * len, y + Math.sin(an - width) * len); g.lineTo(x + Math.cos(an + width) * len, y + Math.sin(an + width) * len); g.closePath(); }
    g.fill();
  });
  // elip nghiêng có hạt sáng chạy quanh (vẽ nửa sau hoặc nửa trước để hạt đi vòng sau viên đá)
  const orbit = (x, y, rx, ry, tilt, col, a, from, lw = 1.6) => add(() => { g.strokeStyle = rgb(col, a); g.lineWidth = lw; g.beginPath(); g.ellipse(x, y, rx, ry, tilt, from, from + Math.PI); g.stroke(); });
  const onEllipse = (x, y, rx, ry, tilt, an) => { const c = Math.cos(tilt), s = Math.sin(tilt), px = Math.cos(an) * rx, py = Math.sin(an) * ry; return [x + px * c - py * s, y + px * s + py * c, Math.sin(an)]; };

  // quầng sáng riêng cho từng màu đá thường (không dùng tia): mỗi kiểu vẽ sẵn một lần, viên đá nằm trong bán kính ~44px của hình
  const auras = new Map();
  function auraSprite(i, col) {
    const [c, q] = make(192);
    q.translate(96, 96); q.lineCap = 'round';
    const pen = (w, a) => { q.strokeStyle = rgb(col, a); q.shadowColor = rgb(col, 1); q.shadowBlur = 12; q.lineWidth = w; };
    const soft = (x, y, r, a) => { const gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgb(col, a)); gr.addColorStop(1, rgb(col, 0)); q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2); };
    const loop = (R, f, from = 0, to = TAU) => { q.beginPath(); for (let k = 0; k <= 72; k++) { const a = from + (k / 72) * (to - from), d = R * f(a); k ? q.lineTo(Math.cos(a) * d, Math.sin(a) * d) : q.moveTo(Math.cos(a) * d, Math.sin(a) * d); } q.stroke(); };
    const one = () => 1;
    if (i === 0) { // tím: tinh vân xoáy hai nhánh
      for (let n = 0; n < 2; n++) for (let k = 0; k < 40; k++) { const u = k / 40, a = n * Math.PI + u * 3.6, d = 30 + u * 46; soft(Math.cos(a) * d, Math.sin(a) * d, 17 - u * 10, 0.3 * (1 - u * 0.6)); }
    } else if (i === 1) { // cam: hai đốm lửa kéo đuôi
      for (let n = 0; n < 2; n++) for (let k = 0; k < 28; k++) { const u = k / 27, a = n * Math.PI + u * 2.1; soft(Math.cos(a) * 66, Math.sin(a) * 66, 4 + u * u * 13, 0.12 + u * u * 0.7); }
    } else if (i === 2) { // xanh dương: viền nước gợn sóng
      pen(2.6, 0.9); loop(68, (a) => 1 + 0.075 * Math.sin(a * 7));
    } else if (i === 3) { // lục bảo: quầng nhẹ, đom đóm vẽ riêng
      soft(0, 0, 82, 0.45);
    } else if (i === 4) { // hồng ngọc: quầng đặc đập như nhịp tim
      const gr = q.createRadialGradient(0, 0, 34, 0, 0, 90); gr.addColorStop(0, rgb(col, 0)); gr.addColorStop(0.35, rgb(col, 0.85)); gr.addColorStop(1, rgb(col, 0)); q.fillStyle = gr; q.beginPath(); q.arc(0, 0, 90, 0, TAU); q.fill();
    } else if (i === 5) { // cánh sen: một cánh hoa, vẽ nhiều lần quanh viên đá
      const gr = q.createLinearGradient(-70, 0, 70, 0); gr.addColorStop(0, rgb(col, 0.35)); gr.addColorStop(1, 'rgba(255,235,250,1)');
      q.fillStyle = gr; q.shadowColor = rgb(col, 1); q.shadowBlur = 16; q.beginPath(); q.moveTo(-72, 0); q.bezierCurveTo(-30, -58, 62, -52, 64, -12); q.lineTo(48, 0); q.lineTo(64, 12); q.bezierCurveTo(62, 52, -30, 58, -72, 0); q.fill();
    } else if (i === 6) { // ngọc lam: ba cung sáng như vòng sương lạnh
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; pen(4, 0.95); loop(68, one, a, a + 1.3); pen(1.5, 0.6); loop(78, one, a + 0.35, a + 1); soft(Math.cos(a + 1.3) * 68, Math.sin(a + 1.3) * 68, 13, 0.9); }
    } else { // xanh cốm: quầng sương nhẹ, bong bóng vẽ riêng
      soft(0, 0, 88, 0.55);
    }
    return c;
  }
  function aura(i, col, x, y, r, t, ph) {
    let img = auras.get(i);
    if (!img) auras.set(i, (img = auraSprite(i, col)));
    const S = r * 3.7, T = t + ph, wave = (v) => Math.sin(T * v);
    if (i === 0) put(img, x, y, S, S, 0.95, T * 0.9);
    else if (i === 1) put(img, x, y, S * (1 + 0.04 * wave(11)), S * (1 + 0.04 * wave(11)), 0.85 + 0.15 * wave(17), T * 3.2);
    else if (i === 2) { const s = S * (1 + 0.035 * wave(3)); put(img, x, y, s, s, 0.85, T * 0.8); put(img, x, y, s * 1.07, s * 1.07, 0.5, -T * 1.1); }
    else if (i === 3) {
      put(img, x, y, S, S, 0.65 + 0.15 * wave(2));
      add(() => { for (let k = 0; k < 7; k++) { const a = T * (0.5 + hash(k) * 0.8) * (k % 2 ? 1 : -1) + k * 0.9, d = r * (1.05 + 0.45 * hash(k + 4) + 0.12 * Math.sin(T * 2 + k)), b = 0.35 + 0.65 * Math.abs(Math.sin(T * 2.4 + k * 1.7)), fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d; glow(col, fx, fy, r * 0.26, b); g.fillStyle = `rgba(235,255,235,${b})`; g.beginPath(); g.arc(fx, fy, r * 0.05, 0, TAU); g.fill(); } });
    }
    else if (i === 4) { const u = frac(T * 0.9), beat = Math.max(0, 1 - u * 5) + Math.max(0, 1 - Math.abs(u - 0.3) * 6), s = S * (0.86 + 0.2 * beat); put(img, x, y, s, s, 0.4 + 0.5 * beat); }
    else if (i === 5) for (let k = 0; k < 6; k++) { const a = T * 0.9 + (k / 6) * TAU, d = r * (1.3 + 0.12 * Math.sin(T * 2.5 + k * 2)), s = r * (0.6 + 0.12 * (k % 2)); put(img, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, s, s * (0.55 + 0.45 * Math.abs(Math.sin(T * 1.8 + k))), 0.85, a + 2 + Math.sin(T * 2 + k) * 0.5); }
    else if (i === 6) put(img, x, y, S, S, 0.9, T * 1.6);
    else {
      put(img, x, y, S, S, 0.6 + 0.15 * wave(3));
      add(() => { g.lineWidth = 1.5; for (let k = 0; k < 7; k++) { const u = frac(t * (0.3 + hash(k) * 0.25) + hash(k + 3) + ph), bx = x + (hash(k + 7) - 0.5) * r * 3 + Math.sin(T * 2 + k) * r * 0.15, by = y + r * 1.4 - u * r * 3, br = r * (0.1 + hash(k + 11) * 0.14); g.strokeStyle = rgb(col, Math.sin(u * Math.PI)); g.beginPath(); g.arc(bx, by, br, 0, TAU); g.stroke(); } });
    }
  }
  // vòng phép dưới chân đá đặc biệt: vành đôi, vạch khắc và hình lục giác quay ngược nhau
  const RUNE = { ice: '170,235,255', slow: '180,160,255', star: '255,170,220', gold: '255,205,80', flash: '230,240,255', hole: '190,120,255', bow: '200,180,255' };
  function rune(col, x, y, r, t) {
    add(() => {
      const R = r * (1.95 + 0.08 * Math.sin(t * 3));
      g.strokeStyle = rgb(col, 0.55); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R, 0, TAU); g.moveTo(x + R * 0.84, y); g.arc(x, y, R * 0.84, 0, TAU);
      for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU + t * 0.6, k = i % 3 ? 0.9 : 0.86; g.moveTo(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k); g.lineTo(x + Math.cos(a) * R * 0.96, y + Math.sin(a) * R * 0.96); }
      for (let n = 0; n < 2; n++) for (let i = 0; i <= 3; i++) { const a = (i / 3) * TAU - t * 0.45 + n * (Math.PI / 3), px = x + Math.cos(a) * R * 0.84, py = y + Math.sin(a) * R * 0.84; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.9; glow(col, x + Math.cos(a) * R, y + Math.sin(a) * R, r * 0.2, 0.9); }
    });
  }

  // lớp nằm SAU viên đá
  function behind(kind, x, y, r, t, ph) {
    if (RUNE[kind]) rune(RUNE[kind], x, y, r, t + ph);
    if (kind === 'ice') {
      add(() => glow('90,190,255', x, y, r * 3, 0.6));
      for (let i = 0; i < 9; i++) { const u = frac(t * 0.34 + i / 9), a = hash(i) * TAU; put(mist, x + Math.cos(a) * r * (0.5 + u * 1.1), y + Math.sin(a) * r * 0.5 + u * r * 1.6, r * (1.4 + u * 2), r * (1.1 + u * 1.5), Math.sin(u * Math.PI) * 0.55, a + t * 0.3); }
      for (let i = 0; i < 8; i++) { const a = t * 0.35 + i * 0.785 + ph, len = r * (i % 2 ? 0.7 : 1.05) * (0.92 + 0.08 * Math.sin(t * 3 + i)); put(ice, x + Math.cos(a) * (r * 0.78 + len / 2), y + Math.sin(a) * (r * 0.78 + len / 2), len, len * 0.34, 0.85, a); }
    } else if (kind === 'slow') {
      add(() => { glow('120,90,255', x, y, r * 3, 0.65); glow('60,40,190', x, y, r * 2, 0.6); });
      for (let i = 0; i < 42; i++) { const u = frac(hash(i) + t * 0.09), an = hash(i + 9) * TAU + t * 0.5 + (1 - u) * 3, d = r * (2.5 - u * 1.6); add(() => glow(i % 3 ? '170,150,255' : '255,255,255', x + Math.cos(an) * d, y + Math.sin(an) * d * 0.8, r * 0.09, Math.sin(u * Math.PI) * 0.9)); }
      orbit(x, y, r * 1.75, r * 0.6, 0.45, '190,170,255', 0.55, Math.PI); orbit(x, y, r * 1.5, r * 0.5, -0.75, '150,200,255', 0.5, Math.PI);
    } else if (kind === 'star') {
      add(() => glow('255,150,200', x, y, r * 3, 0.55));
      rays(x, y, 12, r * 0.4, r * 3, '255,200,120', 0.34, t * 0.5); rays(x, y, 8, r * 0.4, r * 2.2, '255,120,220', 0.3, -t * 0.8, 0.07);
    } else if (kind === 'gold') {
      add(() => glow('255,180,30', x, y, r * 3, 0.7));
      rays(x, y, 14, r * 0.5, r * 3.1, '255,205,70', 0.36, t * 0.35, 0.08);
      for (let i = 0; i < 18; i++) { const u = frac(t * 0.5 + hash(i)); add(() => glow('255,215,100', x + (hash(i + 3) - 0.5) * r * 2.8 + Math.sin(t * 2 + i) * 4, y + r * 1.4 - u * r * 3.2, r * 0.13, Math.sin(u * Math.PI))); }
    } else if (kind === 'flash') {
      add(() => { glow('255,255,255', x, y, r * 2.8, 0.55); glow('190,220,255', x, y, r * 4, 0.28); });
      rays(x, y, 10, r * 0.3, r * 3.2, '255,255,255', 0.28, t * 0.3, 0.05); rays(x, y, 6, r * 0.3, r * 2.4, '180,210,255', 0.3, -t * 0.55, 0.09);
    } else if (kind === 'hole') {
      g.save(); const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r * 2.1); gr.addColorStop(0, 'rgba(2,0,8,.92)'); gr.addColorStop(1, 'rgba(2,0,8,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.1, 0, TAU); g.fill(); g.restore();
      add(() => {
        g.lineCap = 'round';
        for (let i = 0; i < 46; i++) { const u = frac(hash(i) + t * (0.35 + hash(i + 7) * 0.2)), d = r * (2.7 - u * 1.9), an = hash(i + 2) * TAU + u * 5 + t; g.strokeStyle = rgb(['190,120,255', '255,100,210', '110,160,255'][i % 3], Math.sin(u * Math.PI) * 0.9); g.lineWidth = 1 + u * 2; g.beginPath(); g.ellipse(x, y, d, d * 0.62, -0.35, an, an + 0.25 + u * 0.4); g.stroke(); }
        g.strokeStyle = 'rgba(220,160,255,.85)'; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, r * 1.2, r * 1.2, 0, 0, TAU); g.stroke();
      });
    } else if (kind === 'bow') {
      add(() => {
        glow('200,160,255', x, y, r * 2.8, 0.4); g.lineWidth = 4; g.lineCap = 'round';
        for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + t * 1.8; g.strokeStyle = `hsla(${(i * 15 + t * 90) % 360},100%,66%,.75)`; g.beginPath(); g.arc(x, y, r * (1.5 + 0.07 * Math.sin(t * 6 + i)), a, a + 0.2); g.stroke(); }
      });
    } else if (kind === 'smoke') {
      add(() => glow('255,40,70', x, y, r * 2, 0.22 + 0.14 * Math.sin(t * 5 + ph)));
      for (let i = 0; i < 7; i++) { const u = frac(t * 0.42 + i / 7); put(smoke, x + Math.sin(t * 1.3 + i * 2) * r * (0.4 + u * 0.7), y + r * 0.4 - u * r * 2.4, r * (1.7 + u * 1.7), r * (1.7 + u * 1.7), Math.sin(u * Math.PI) * 0.95, i + t * (i % 2 ? 0.5 : -0.5), false); }
    }
  }

  // lớp nằm TRƯỚC viên đá
  function front(kind, x, y, r, t, ph) {
    if (kind === 'ice') {
      for (let i = 0; i < 5; i++) { const u = frac(t * 0.5 + i / 5 + 0.1); put(mist, x + (hash(i + 4) - 0.5) * r * 1.6 + Math.sin(t * 2 + i) * r * 0.2, y + r * 0.2 - u * r * 1.9, r * (0.8 + u * 1.4), r * (0.7 + u * 1.2), Math.sin(u * Math.PI) * 0.5, i - t * 0.4); }
      for (let i = 0; i < 7; i++) { const u = frac(t * (0.28 + hash(i) * 0.12) + hash(i + 20)), s = r * (0.34 + hash(i + 30) * 0.3); put(flakes[i % 3], x + (hash(i + 11) - 0.5) * r * 3.6 + Math.sin(t * 1.7 + i * 3) * r * 0.25, y - r * 1.9 + u * r * 3.8, s, s, Math.sin(u * Math.PI), t * (i % 2 ? 1 : -1) + i); }
      add(() => { for (let i = 0; i < 3; i++) { const a = Math.max(0, Math.sin(t * 3 + i * 2.1)) ** 6; if (a > 0.05) star(x + (hash(i + 50) - 0.5) * r * 1.4, y + (hash(i + 60) - 0.5) * r * 1.6, r * 0.55 * a, '180,235,255', a); } });
    } else if (kind === 'slow') {
      orbit(x, y, r * 1.75, r * 0.6, 0.45, '230,220,255', 0.85, 0, 2); orbit(x, y, r * 1.5, r * 0.5, -0.75, '170,215,255', 0.8, 0, 2);
      add(() => { for (const [rx, ry, tilt, sp, col] of [[1.75, 0.6, 0.45, 1.1, '200,180,255'], [1.5, 0.5, -0.75, -0.8, '140,210,255']]) for (let k = 0; k < 9; k++) { const [px, py] = onEllipse(x, y, r * rx, r * ry, tilt, t * sp * 1.6 - k * 0.11 * Math.sign(sp)); glow(col, px, py, r * (0.34 - k * 0.03), 1 - k / 9); } });
    } else if (kind === 'star' || kind === 'gold') {
      for (let i = 0; i < 5; i++) {
        const [px, py, z] = onEllipse(x, y, r * 1.8, r * 0.75, 0.3 * Math.sin(t * 0.7 + ph), t * 2.2 + (i / 5) * TAU), s = r * (0.55 + z * 0.18);
        if (kind === 'star') put(five, px, py, s, s, 0.75 + z * 0.25, t * 3 + i); else add(() => star(px, py, s * 0.6, '255,205,80', 0.7 + z * 0.3));
        add(() => { for (let k = 1; k < 5; k++) { const [qx, qy] = onEllipse(x, y, r * 1.8, r * 0.75, 0.3 * Math.sin(t * 0.7 + ph), t * 2.2 + (i / 5) * TAU - k * 0.13); glow(kind === 'star' ? '255,130,220' : '255,190,50', qx, qy, r * (0.22 - k * 0.035), 0.8 - k * 0.15); } });
      }
    } else if (kind === 'flash') {
      add(() => {
        const L = r * (3.4 + 0.5 * Math.sin(t * 4)), gr = g.createLinearGradient(x - L, y, x + L, y); gr.addColorStop(0, 'rgba(150,200,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(150,200,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, L, r * 0.07, 0, 0, TAU); g.fill();
        for (let i = 0; i < 3; i++) { const d = [-2.1, 1.7, 2.6][i] * r; glow(['150,220,255', '255,170,240', '255,230,150'][i], x + d, y + d * 0.28, r * 0.4, 0.45); }
      });
    } else if (kind === 'hole') {
      add(() => glow('0,0,0', x, y, r, 0.5));
    } else if (kind === 'smoke') {
      for (let i = 0; i < 4; i++) { const u = frac(t * 0.55 + i / 4); put(ash, x + Math.sin(t * 1.8 + i * 4) * r * 0.5, y - u * r * 2.1, r * (0.6 + u), r * (0.6 + u), Math.sin(u * Math.PI) * 0.35, i + t, false); }
      add(() => { for (let i = 0; i < 8; i++) { const u = frac(t * 0.9 + hash(i)); glow('255,80,60', x + (hash(i + 5) - 0.5) * r * 2.2, y + r * 0.6 - u * r * 2.4, r * 0.11, 1 - u); } });
    }
  }

  // phủ cả màn khi đóng băng: khung băng mọc vào, tuyết rơi, hơi lạnh là là dưới đáy
  function frozen(W, H, t, a, grow) {
    const key = `${W}x${H}`;
    if (key !== frostKey) { frost = frostFrame(W, H); frostKey = key; }
    const s = 1 + 0.16 * (1 - grow) ** 3;
    g.save();
    g.globalAlpha = a * 0.16; g.fillStyle = '#7fc8ff'; g.fillRect(0, 0, W, H);
    g.globalAlpha = a * Math.min(1, grow * 1.6); g.drawImage(frost, (W - W * s) / 2, (H - H * s) / 2, W * s, H * s);
    g.restore();
    for (let i = 0; i < 9; i++) { const x = frac(hash(i) + t * 0.018 * (i % 2 ? 1 : -1)) * (W + 300) - 150; put(mist, x, H - 20 - hash(i + 3) * 50, 340, 170, a * 0.28, i); }
    for (let i = 0; i < 60; i++) {
      const depth = hash(i + 100), size = 7 + depth * depth * 28, u = frac(hash(i) + t * (0.05 + depth * 0.09));
      put(flakes[i % 3], hash(i + 200) * W + Math.sin(t * (0.7 + depth) + i) * 26, u * (H + 60) - 30, size, size, a * (0.35 + depth * 0.6), t * (i % 2 ? 0.8 : -0.8) + i);
    }
  }
  // quay chậm: viền tím, vòng đồng hồ lớn mờ và bụi sao lơ lửng
  function slowed(W, H, t, a) {
    const m = Math.min(W, H), cx = W / 2, cy = H / 2;
    g.save();
    const gr = g.createRadialGradient(cx, cy, m * 0.3, cx, cy, Math.hypot(W, H) / 2); gr.addColorStop(0, 'rgba(110,80,255,0)'); gr.addColorStop(1, rgb('110,80,255', 0.5 * a)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = rgb('190,175,255', 0.16 * a);
    for (const [r, lw] of [[0.4, 1.5], [0.44, 0.8]]) { g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, m * r, 0, TAU); g.stroke(); }
    g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 60; i++) { const an = (i / 60) * TAU + t * 0.05, r0 = m * (i % 5 ? 0.385 : 0.36); g.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); g.lineTo(cx + Math.cos(an) * m * 0.4, cy + Math.sin(an) * m * 0.4); } g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t * 0.5) * m * 0.33, cy + Math.sin(t * 0.5) * m * 0.33); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t * 0.09) * m * 0.22, cy + Math.sin(t * 0.09) * m * 0.22); g.stroke();
    for (let i = 0; i < 50; i++) glow(i % 3 ? '170,150,255' : '255,255,255', frac(hash(i) + t * 0.006) * W, frac(hash(i + 70) - t * 0.01) * H, 3 + hash(i + 9) * 8, a * (0.4 + 0.5 * Math.sin(t + i) ** 2));
    g.restore();
  }

  // các hạt của vụ nổ cần hình đẹp; trả true nếu đã vẽ
  function particle(p, t, a) {
    if (p.type === 'flame') { const s = p.size * (1.15 - t * 0.7); put(flame, p.x, p.y, s * 1.3, s * 2.1, a, Math.atan2(p.vx, -p.vy + 220) * 0.6 + Math.sin(p.rot + t * 8) * 0.15); return true; }
    if (p.type === 'flake') { const s = p.size * 2.6; put(flakes[Math.floor(p.size) % 3], p.x, p.y, s, s, a, p.rot); return true; }
    if (p.type === 'spike') { const len = p.size * Math.min(1, t * 5), d = len / 2 + p.size * t * 0.25; put(ice, p.x + Math.cos(p.rot) * d, p.y + Math.sin(p.rot) * d, len, len * 0.24 * (1 - t * 0.6), a, p.rot); return true; }
    if (p.type === 'mist' || p.type === 'smoke') { const s = p.size * (0.7 + t * 1.8); put(p.type === 'mist' ? mist : smoke, p.x, p.y, s, s, (1 - t) * (p.type === 'mist' ? 0.85 : 0.95), p.rot, p.type === 'mist'); return true; }
    return false;
  }
  return { behind, front, frozen, slowed, particle, aura };
}
