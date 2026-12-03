// Dòng năng lượng trên thanh kéo (trang chỉnh ảnh): vẽ canvas cộng sáng, chảy từ mốc 0 DỒN VÀO núm.
// Lớp 1: quầng + lõi tia · Lớp 2: 3 sợi plasma xoắn · Lớp 3: sao chổi tăng tốc · Lớp 4: lõi loé ở núm (vệt ống kính + tia xoay)
// Đang kéo: sợi vung rộng, tia điện, tàn lửa bắn ra. Thả tay: một xung sáng phóng vào núm rồi nổ vòng sáng.
const H = 44, TAU = Math.PI * 2;
const rgba = (c, a) => `rgba(${c},${a < 0 ? 0 : a > 1 ? 1 : a})`;
const VIOLET = '158,108,255', PINK = '244,112,172', GOLD = '255,184,72', CREAM = '255,238,196', WHITE = '255,255,255';

const glow = (g, x, y, r, c, a) => {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(c, a)); gr.addColorStop(0.35, rgba(c, a * 0.45)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
};

function draw(st, t, dt, drag, still) {
  const { g, w, inp } = st, y = H / 2;
  const min = +inp.min, max = +inp.max, zero = st.zero();
  const at = (v) => 9 + (w - 18) * ((v - min) / (max - min));
  const x0 = at(zero), x1 = at(+inp.value), len = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1;
  g.clearRect(0, 0, w, H);
  if (len < 1) return;
  st.k += ((drag ? 1 : 0) - st.k) * Math.min(1, dt * 9); // 0 = nghỉ, 1 = đang kéo (chuyển mượt)
  st.born = Math.min(1, st.born + dt * 3.5);
  const k = st.k, X = (u) => x0 + dir * len * u; // u: 0 ở mốc 0, 1 ở núm
  const beam = (a0, a1, a2) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, rgba(VIOLET, a0)); gr.addColorStop(0.4, rgba(PINK, a1)); gr.addColorStop(0.78, rgba(GOLD, a2)); gr.addColorStop(1, rgba(CREAM, a2));
    return gr;
  };
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = st.born; g.lineCap = 'round'; g.lineJoin = 'round';
  const breathe = 0.5 + 0.5 * Math.sin(t * 2.6);

  // 1) quầng + lõi
  const line = (lw, style) => { g.lineWidth = lw; g.strokeStyle = style; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
  line(17 + 5 * k + 3 * breathe, beam(0.07, 0.12, 0.13 + 0.07 * k));
  line(8 + 2 * k, beam(0.3, 0.34, 0.34));
  line(3.6 + k, beam(0.8, 0.85, 0.9));
  line(1, beam(0, 0.12, 0.8));

  // 2) sợi plasma xoắn quanh lõi: thắt ở hai đầu, phình ở giữa
  const amp = (6.5 + 4 * k) * Math.min(1, len / 46), speed = still ? 0 : t * (5 + 9 * k);
  [[VIOLET, 0.08, 0, 1.2], [PINK, 0.115, 2.1, 0.95], [GOLD, 0.16, 4.2, 0.7]].forEach(([c, f, ph, am]) => {
    g.beginPath();
    for (let d = 0; d <= len; d += 2.5) {
      const u = d / len, env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.8);
      const yy = y + Math.sin(d * f - speed * (1 + f * 3) + ph) * amp * am * env;
      d ? g.lineTo(X(u), yy) : g.moveTo(X(u), yy);
    }
    g.lineWidth = 3.6; g.strokeStyle = rgba(c, 0.24); g.stroke();
    g.lineWidth = 1.2; g.strokeStyle = rgba(c, 0.95); g.stroke();
  });

  if (!still) {
    // 3) sao chổi: tăng tốc dần khi tới núm, đuôi dài theo tốc độ
    const want = Math.min(16, 3 + len / 16) * (1 + k * 0.6);
    while (st.com.length < want) st.com.push({ u: Math.random(), v: 0.35 + Math.random() * 0.5, o: (Math.random() - 0.5) * 7, r: 0.7 + Math.random() * 1.1 });
    st.com.length = Math.ceil(want);
    for (const p of st.com) {
      p.u += dt * p.v * (0.35 + p.u * 1.9) * (1 + k * 1.3);
      if (p.u >= 1) { p.u = 0; p.v = 0.35 + Math.random() * 0.5; p.o = (Math.random() - 0.5) * 7; }
      const x = X(p.u), tail = Math.min(p.u * len, 5 + p.u * 18 * (1 + k)), yy = y + p.o * (1 - p.u * p.u);
      const gr = g.createLinearGradient(x - dir * tail, 0, x, 0);
      gr.addColorStop(0, rgba(PINK, 0)); gr.addColorStop(1, rgba(CREAM, 0.9 * Math.min(1, p.u * 4)));
      g.strokeStyle = gr; g.lineWidth = p.r; g.beginPath(); g.moveTo(x - dir * tail, yy); g.lineTo(x, yy); g.stroke();
      g.fillStyle = rgba(WHITE, Math.min(1, p.u * 3)); g.beginPath(); g.arc(x, yy, p.r * 0.85, 0, TAU); g.fill();
    }
  }

  // xung sáng định kỳ phóng dọc tia vào núm (thả tay thì phóng ngay, sáng hơn)
  if (!still) {
    st.next -= dt;
    if (st.next <= 0) { st.pulse.push({ u: 0, a: 0.75 }); st.next = drag ? 0.42 : 1.5 + Math.random() * 0.5; }
    for (let i = st.pulse.length - 1; i >= 0; i--) {
      const q = st.pulse[i]; q.u += dt * (0.9 + q.u * 2.4);
      if (q.u >= 1) { st.pulse.splice(i, 1); st.boom = Math.max(st.boom, q.a); continue; }
      const x = X(q.u);
      g.save(); g.translate(x, y); g.scale(1.9, 1); glow(g, 0, 0, 8 + 3 * q.a, PINK, q.a); glow(g, 0, 0, 5, GOLD, q.a); g.restore(); // xung dẹt theo chiều tia, có màu
      g.fillStyle = rgba(WHITE, q.a); g.beginPath(); g.ellipse(x, y, 8, 1.8, 0, 0, TAU); g.fill();
    }
    st.boom = Math.max(0, st.boom - dt * 2.8);
  }

  // tia điện khi đang kéo (đổi hình ~20 lần/giây)
  if (k > 0.25 && len > 24 && !still) {
    if (t - st.arcT > 0.05) {
      st.arcT = t;
      st.arcs = [0, 1].map(() => {
        const a = 0.15 + Math.random() * 0.45, pts = [];
        for (let i = 0; i <= 9; i++) pts.push([a + (1 - a) * (i / 9), i === 0 || i === 9 ? 0 : (Math.random() - 0.5) * 17]);
        return pts;
      });
    }
    for (const pts of st.arcs) {
      g.beginPath(); pts.forEach(([u, o], i) => { i ? g.lineTo(X(u), y + o) : g.moveTo(X(u), y + o); });
      g.lineWidth = 2.4; g.strokeStyle = rgba(VIOLET, 0.35 * k); g.stroke();
      g.lineWidth = 0.7; g.strokeStyle = rgba(CREAM, 0.9 * k); g.stroke();
    }
  }

  // 4) lõi loé tại núm
  const flick = still ? 0.5 : 0.5 + 0.3 * Math.sin(t * 7.3) + 0.2 * Math.sin(t * 17.1);
  const R = 17 + 4 * k + 3 * breathe + 5 * st.boom;
  glow(g, x1, y, R * 1.25, PINK, 0.4 + 0.2 * k);
  glow(g, x1, y, R * 0.8, GOLD, 0.75 + 0.25 * st.boom);
  const streak = (24 + 22 * k + 10 * flick + 26 * st.boom); // vệt ống kính ngang
  g.save(); g.translate(x1, y); g.scale(streak / 10, 0.16); glow(g, 0, 0, 10, CREAM, 0.95); g.restore();
  g.save(); g.translate(x1, y); g.rotate(still ? 0 : t * (0.5 + 2 * k));
  for (let i = 0; i < 4; i++) { // 4 tia mảnh xoay chậm quanh núm
    g.rotate(TAU / 4); const L = (19 + 3 * k + 3 * st.boom) * (i % 2 ? 1 : 0.72 + 0.28 * flick);
    g.fillStyle = rgba(CREAM, 0.55 + 0.25 * k); g.beginPath(); g.moveTo(0, -1.1); g.lineTo(L, 0); g.lineTo(0, 1.1); g.closePath(); g.fill();
  }
  g.restore();
  if (st.boom > 0.02) { g.lineWidth = 1.4; g.strokeStyle = rgba(CREAM, st.boom); g.beginPath(); g.arc(x1, y, 9 + (1 - st.boom) * 13, 0, TAU); g.stroke(); }

  // tàn lửa bắn ngược khỏi núm khi kéo
  if (!still) {
    if (drag && st.spk.length < 36) for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, s = 25 + Math.random() * 70; st.spk.push({ x: x1, y, vx: Math.cos(a) * s - dir * 30, vy: Math.sin(a) * s * 0.7, life: 1 }); }
    for (let i = st.spk.length - 1; i >= 0; i--) {
      const p = st.spk[i]; p.life -= dt * 2.2; if (p.life <= 0) { st.spk.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt;
      g.strokeStyle = rgba(p.life > 0.55 ? CREAM : PINK, p.life); g.lineWidth = 1.1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); g.stroke();
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// rows: [{ row, canvas, inp, zero(), isShown(), width() }]
export function energyBeams(all, still) {
  const rows = all.filter((r) => !r.row.classList.contains('ce-row--trk') && !r.row.closest('.ce-mixset')); // thanh có rãnh tô màu sẵn thì không vẽ
  const states = new Map(); let raf = 0, last = 0, timer = 0;
  const frame = (now) => {
    raf = 0;
    if (document.hidden) return wait();
    const dragging = rows.some((r) => r.row.classList.contains('is-drag'));
    if (!dragging && now - last < 30) return go(); // nghỉ: ~30 khung/giây cho nhẹ máy, đang kéo: đủ 60
    const dt = Math.min(0.06, (now - (last || now)) / 1000); last = now;
    let any = false;
    for (const r of rows) {
      const drag = r.row.classList.contains('is-drag');
      let st = states.get(r);
      if (!((drag || +r.inp.value !== r.zero()) && r.isShown())) { // thanh nào có phần đã tô (kể cả mức mặc định khác 0) đều có dòng chảy
        if (st) { st.g.clearRect(0, 0, st.w, H); states.delete(r); }
        continue;
      }
      const w = Math.round(r.width()); if (w < 20) continue;
      if (!st) { st = { g: r.canvas.getContext('2d'), inp: r.inp, zero: r.zero, w: 0, k: 0, born: 0, com: [], pulse: [], spk: [], arcs: [], arcT: 0, next: 0.2, boom: 0, drag: false }; states.set(r, st); }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (st.w !== w || st.dpr !== dpr) { st.w = w; st.dpr = dpr; r.canvas.width = Math.round(w * dpr); r.canvas.height = Math.round(H * dpr); st.g.setTransform(dpr, 0, 0, dpr, 0, 0); }
      if (st.drag && !drag) { st.pulse.push({ u: 0, a: 1 }); st.next = 1.2; } // thả tay: phóng xung lớn
      st.drag = drag;
      if (still) st.born = 1;
      draw(st, now / 1000, dt, drag, still);
      any = true;
    }
    any && !still ? go() : wait();
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => { last = 0; go(); }, 250); }; // không có gì để chảy: 4 lần/giây ngó lại
  go();
  return { kick: () => { clearTimeout(timer); go(); } };
}
