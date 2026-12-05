// Vụ nổ nhiều lớp: lõi chớp, tia xạ, sóng xung kích viền lăng kính, tia lửa kéo vệt, mảnh pha lê lộn, bụi lấp lánh, mây màu.
// Tất cả vẽ trên một lớp nửa độ phân giải rồi cộng thêm bản thu nhỏ để toả sáng (bloom) mà vẫn nhẹ máy.
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (t) => 1 - (1 - t) ** 3;
const make = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const LIMIT = { spark: 520, shard: 150, glit: 260, puff: 40, ring: 24, core: 16 };

function coreSprite(col) {
  const [c, q] = make(256);
  const gr = q.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, 'rgba(255,255,255,.95)'); gr.addColorStop(0.32, `rgba(${col},.8)`); gr.addColorStop(1, `rgba(${col},0)`);
  q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
  return c;
}
// chùm tia dài ngắn không đều
function raySprite(col) {
  const [c, q] = make(256);
  q.translate(128, 128);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU + rnd(-0.08, 0.08), len = i % 3 ? rnd(50, 90) : rnd(100, 126), w = i % 3 ? 0.018 : 0.034;
    const gr = q.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.35, `rgba(${col},.75)`); gr.addColorStop(1, `rgba(${col},0)`);
    q.fillStyle = gr; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a - w) * len * 0.55, Math.sin(a - w) * len * 0.55); q.lineTo(Math.cos(a) * len, Math.sin(a) * len); q.lineTo(Math.cos(a + w) * len * 0.55, Math.sin(a + w) * len * 0.55); q.fill();
  }
  return c;
}
// vòng sóng: viền trắng sắc, quầng màu, hai viền lệch xanh và hồng như tán sắc
function ringSprite(col) {
  const [c, q] = make(256);
  const band = (r, w, color) => { const gr = q.createRadialGradient(128, 128, r - w, 128, 128, r + w); gr.addColorStop(0, `rgba(${color},0)`); gr.addColorStop(0.5, `rgba(${color},1)`); gr.addColorStop(1, `rgba(${color},0)`); q.fillStyle = gr; q.beginPath(); q.arc(128, 128, r + w, 0, TAU); q.arc(128, 128, Math.max(0, r - w), 0, TAU, true); q.fill(); };
  q.globalCompositeOperation = 'lighter';
  q.globalAlpha = 0.5; band(100, 26, col); q.globalAlpha = 0.65; band(111, 5, '80,220,255'); band(103, 5, '255,80,200'); q.globalAlpha = 1; band(107, 3.5, '255,255,255');
  return c;
}
// mảnh pha lê có mặt cắt sáng tối
function shardSprites(pal) {
  const shapes = [[[32, 2], [50, 26], [38, 62], [16, 36]], [[32, 4], [58, 48], [10, 56]], [[24, 2], [44, 14], [40, 60], [22, 50]]];
  const col = (k, a = 1) => `rgba(${pal[k].join(',')},${a})`;
  return shapes.map((P) => {
    const [c, q] = make(64);
    const mid = P.reduce((m, p) => [m[0] + p[0] / P.length, m[1] + p[1] / P.length], [0, 0]);
    P.forEach((p, i) => { const n = P[(i + 1) % P.length]; q.fillStyle = col(['m', 'l', 'm', 'a'][i % 4]); q.beginPath(); q.moveTo(...mid); q.lineTo(...p); q.lineTo(...n); q.fill(); });
    q.strokeStyle = 'rgba(255,255,255,.9)'; q.lineWidth = 2; q.beginPath(); P.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); q.stroke();
    q.beginPath(); q.moveTo(...P[0]); q.lineTo(...mid); q.lineTo(...P[2]); q.stroke();
    return c;
  });
}
function puffSprite(col) {
  const [c, q] = make(128);
  for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * 36, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rnd(14, 28), gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},.17)`); gr.addColorStop(1, `rgba(${col},0)`); q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2); }
  return c;
}

export function createBoom() {
  const cache = new Map();
  const art = (pal) => { let a = cache.get(pal); if (!a) cache.set(pal, (a = { core: coreSprite(pal.g), ray: raySprite(pal.g), ring: ringSprite(pal.g), shards: shardSprites(pal), puff: puffSprite(pal.g), col: pal.g })); return a; };
  const P = { spark: [], shard: [], glit: [], puff: [], ring: [], core: [] };
  const push = (kind, o) => { const list = P[kind]; list.push({ age: -(o.delay || 0), ...o }); if (list.length > LIMIT[kind]) list.splice(0, list.length - LIMIT[kind]); };
  const [layer, lg] = make(2), [small, sg] = make(2), [tiny, tg] = make(2);

  const sparks = (x, y, n, A, speed, spread = TAU, dir = 0, delay = 0) => {
    for (let i = 0; i < n; i++) { const a = dir + (Math.random() - 0.5) * spread, v = speed * rnd(0.3, 1.25); push('spark', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: rnd(1.4, 3.6), col: Math.random() < 0.3 ? '255,255,255' : A.col, life: rnd(280, 720), delay }); }
  };

  return {
    get busy() { return Object.values(P).some((l) => l.length); },
    clear() { for (const l of Object.values(P)) l.length = 0; },
    // k: 0.7 viên nhỏ · 1 vừa · 1.6 to · 2.6 khổng lồ
    explode(x, y, r, pal, k = 1, delay = 0) {
      const A = art(pal), n = (v) => Math.round(v * Math.min(2, k));
      push('core', { x, y, img: A.core, ray: A.ray, size: r * 3.5 * Math.sqrt(k), rot: rnd(0, TAU), life: 220 + k * 60, delay, streak: k >= 1.5 });
      push('ring', { x, y, img: A.ring, size: r * 5.4 * Math.sqrt(k), a: 0.85, life: 420 + k * 90, delay });
      if (k >= 1.5) { push('ring', { x, y, img: A.ring, size: r * 8.5, a: 0.4, life: 600, delay: delay + 110 }); push('ring', { x, y, img: A.ring, size: r * 11, a: 0.22, life: 780, delay: delay + 240 }); }
      sparks(x, y, n(34), A, 640 * Math.sqrt(k), TAU, 0, delay);
      for (let i = 0; i < n(9); i++) { const a = rnd(0, TAU), v = rnd(130, 460) * Math.sqrt(k); push('shard', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 170, img: A.shards[i % 3], size: r * rnd(0.22, 0.55), rot: rnd(0, TAU), vr: rnd(-11, 11), flip: rnd(6, 15), life: rnd(650, 1200), delay }); }
      for (let i = 0; i < n(16); i++) { const a = rnd(0, TAU), v = rnd(20, 240) * Math.sqrt(k); push('glit', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(4, 11), col: A.col, ph: rnd(0, TAU), life: rnd(900, 1900), delay: delay + rnd(0, 120) }); }
      for (let i = 0; i < n(3); i++) push('puff', { x: x + rnd(-r, r) * 0.6, y: y + rnd(-r, r) * 0.6, img: A.puff, size: r * rnd(2.6, 4.2) * Math.sqrt(k), rot: rnd(0, TAU), vr: rnd(-1, 1), life: rnd(700, 1200), delay });
    },
    // tia toé dọc đường chém (hai đầu nhát cắt)
    slash(x, y, ang, r, pal) {
      const A = art(pal);
      for (const d of [0, Math.PI]) sparks(x + Math.cos(ang + d) * r * 0.5, y + Math.sin(ang + d) * r * 0.5, 11, A, 900, 0.5, ang + d);
      push('core', { x, y, img: A.core, size: r * 2.4, rot: ang, life: 150, streak: true });
    },
    update(ms, g) {
      const s = ms / 1000;
      for (const [kind, list] of Object.entries(P)) {
        let n = 0;
        for (const p of list) {
          p.age += ms;
          if (p.age > 0) {
            if (kind === 'spark') { const d = Math.pow(0.9, ms / 16); p.vx *= d; p.vy = p.vy * d + g * 0.5 * s; p.x += p.vx * s; p.y += p.vy * s; }
            else if (kind === 'shard') { p.vy += g * 0.85 * s; p.vx *= Math.pow(0.985, ms / 16); p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s; }
            else if (kind === 'glit') { const d = Math.pow(0.93, ms / 16); p.vx *= d; p.vy = p.vy * d + 90 * s; p.x += p.vx * s; p.y += p.vy * s; }
            else if (kind === 'puff') p.rot += p.vr * s;
          }
          if (p.age < p.life) list[n++] = p;
        }
        list.length = n;
      }
    },
    draw(main, W, H) {
      if (!this.busy) return;
      const w = Math.max(2, Math.round(W / 2)), h = Math.max(2, Math.round(H / 2));
      if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; small.width = w >> 2; small.height = h >> 2; tiny.width = w >> 3; tiny.height = h >> 3; }
      const q = lg;
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h); q.setTransform(w / W, 0, 0, h / H, 0, 0);
      q.globalCompositeOperation = 'lighter';
      const at = (img, x, y, sw, sh, a, rot = 0) => { if (a <= 0.01) return; q.save(); q.globalAlpha = Math.min(1, a); q.translate(x, y); if (rot) q.rotate(rot); q.drawImage(img, -sw / 2, -sh / 2, sw, sh); q.restore(); };
      for (const p of P.puff) if (p.age > 0) { const t = p.age / p.life, s = p.size * (0.5 + ease(t)); at(p.img, p.x, p.y, s, s, (1 - t) * 0.75, p.rot); }
      for (const p of P.ring) if (p.age > 0) { const t = p.age / p.life, s = p.size * (0.15 + 0.85 * ease(t)); at(p.img, p.x, p.y, s, s, (1 - t) ** 1.8 * (p.a || 0.85)); }
      for (const p of P.core) if (p.age > 0) {
        const t = p.age / p.life;
        if (p.ray) { const s = p.size * (0.55 + 1.1 * ease(t)); at(p.ray, p.x, p.y, s, s, (1 - t) ** 1.5, p.rot + t * 0.5); }
        const s = p.size * (0.8 - 0.35 * t); at(p.img, p.x, p.y, s, s, (1 - t) ** 2 * 0.85);
        if (p.streak) at(p.img, p.x, p.y, p.size * (1.6 + 2 * ease(t)), p.size * 0.09, 1 - t, p.ray ? 0 : p.rot);
      }
      q.lineCap = 'round';
      for (const p of P.spark) if (p.age > 0) {
        const t = p.age / p.life, a = 1 - t * t;
        q.strokeStyle = `rgba(${p.col},${a})`; q.lineWidth = p.w * (1 - t * 0.6) + 0.6;
        q.beginPath(); q.moveTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); q.lineTo(p.x, p.y); q.stroke();
      }
      for (const p of P.glit) if (p.age > 0) { // lấp lánh nhấp nháy, rơi chậm
        const t = p.age / p.life, tw = Math.abs(Math.sin(p.age * 0.016 + p.ph)), z = p.size * tw * (1 - t * 0.5), a = (1 - t) * (0.35 + 0.65 * tw);
        q.fillStyle = `rgba(${p.col},${a})`; q.beginPath(); q.moveTo(p.x - z, p.y); q.quadraticCurveTo(p.x, p.y, p.x, p.y - z); q.quadraticCurveTo(p.x, p.y, p.x + z, p.y); q.quadraticCurveTo(p.x, p.y, p.x, p.y + z); q.quadraticCurveTo(p.x, p.y, p.x - z, p.y); q.fill();
        q.fillStyle = `rgba(255,255,255,${a})`; q.fillRect(p.x - 1, p.y - 1, 2, 2);
      }
      q.globalCompositeOperation = 'source-over';
      for (const p of P.shard) if (p.age > 0) { // mảnh lộn: co giãn một trục như đang xoay, loé khi quay mặt
        const t = p.age / p.life, f = Math.cos(p.age * 0.001 * p.flip);
        q.save(); q.globalAlpha = t < 0.7 ? 1 : (1 - t) / 0.3; q.translate(p.x, p.y); q.rotate(p.rot); q.scale(0.2 + 0.8 * Math.abs(f), 1); q.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
        if (Math.abs(f) > 0.96) { q.globalCompositeOperation = 'lighter'; q.globalAlpha *= 0.8; q.drawImage(p.img, -p.size * 0.65, -p.size * 0.65, p.size * 1.3, p.size * 1.3); }
        q.restore();
      }
      sg.clearRect(0, 0, small.width, small.height); sg.drawImage(layer, 0, 0, small.width, small.height);
      tg.clearRect(0, 0, tiny.width, tiny.height); tg.drawImage(small, 0, 0, tiny.width, tiny.height);
      main.save(); main.imageSmoothingEnabled = true; main.drawImage(layer, 0, 0, W, H);
      main.globalCompositeOperation = 'lighter'; main.globalAlpha = 0.45; main.drawImage(small, 0, 0, W, H); main.globalAlpha = 0.55; main.drawImage(tiny, 0, 0, W, H);
      main.restore();
    },
  };
}
