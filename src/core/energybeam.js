// Dòng năng lượng trên thanh kéo (trang chỉnh ảnh): NHẸ và SẮC NÉT, chảy từ mốc 0 dồn vào núm.
// Lõi mảnh tím→hồng→vàng, 2 sợi tơ xoắn, vài hạt nhỏ chạy vào núm, thả tay phóng một xung.
// Thanh có rãnh tô màu (Nhiệt độ, Bão hoà, Trộn màu…): canvas nằm TRÊN thanh, chỉ vẽ tơ trắng mảnh để không che màu, khoét lỗ ở núm.
const H = 28, TAU = Math.PI * 2;
const rgba = (c, a) => `rgba(${c},${a < 0 ? 0 : a > 1 ? 1 : a})`;
const VIOLET = '168,124,255', PINK = '250,128,184', GOLD = '255,196,100', CREAM = '255,240,205', WHITE = '255,255,255';

const dot = (g, x, y, r, c, a) => { g.fillStyle = rgba(c, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

function draw(st, t, dt, drag, still) {
  const { g, w, inp, over } = st, y = H / 2;
  const min = +inp.min, max = +inp.max, zero = st.zero();
  const at = (v) => 9 + (w - 18) * ((v - min) / (max - min));
  const x0 = at(zero), x1 = at(+inp.value), len = Math.abs(x1 - x0), dir = x1 < x0 ? -1 : 1;
  g.clearRect(0, 0, w, H);
  if (len < 1) return;
  st.k += ((drag ? 1 : 0) - st.k) * Math.min(1, dt * 9); // 0 = nghỉ, 1 = đang kéo (chuyển mượt)
  st.born = Math.min(1, st.born + dt * 3.5);
  const k = st.k, X = (u) => x0 + dir * len * u; // u: 0 ở mốc 0, 1 ở núm
  const grad = (a0, a1, a2) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, rgba(over ? WHITE : VIOLET, a0)); gr.addColorStop(0.5, rgba(over ? WHITE : PINK, a1)); gr.addColorStop(1, rgba(over ? WHITE : GOLD, a2));
    return gr;
  };
  g.globalAlpha = st.born; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (lw, style) => { g.lineWidth = lw; g.strokeStyle = style; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };

  // 1) lõi: trên rãnh màu chỉ một sợi trắng mảnh
  if (over) line(1, grad(0.1, 0.6, 0.95));
  else { line(6 + 2 * k, grad(0.1, 0.14, 0.2 + 0.08 * k)); line(2, grad(0.95, 1, 1)); }

  // 2) hai sợi tơ xoắn, thắt ở hai đầu
  const amp = (over ? 5 : 4) * (1 + 0.5 * k) * Math.min(1, len / 40), speed = still ? 0 : t * (4 + 7 * k);
  [[over ? WHITE : VIOLET, 0.09, 0, 1], [over ? CREAM : GOLD, 0.14, 2.6, 0.7]].forEach(([c, f, ph, am]) => {
    g.beginPath();
    for (let d = 0; d <= len; d += 1.5) {
      const u = d / len, env = Math.sin(Math.PI * Math.pow(u, 0.8));
      const yy = y + Math.sin(d * f - speed * (1 + f * 3) + ph) * amp * am * Math.max(0, env);
      d ? g.lineTo(X(u), yy) : g.moveTo(X(u), yy);
    }
    g.lineWidth = 0.8; g.strokeStyle = rgba(c, over ? 0.9 : 0.8); g.stroke();
  });

  if (!still) {
    // 3) hạt nhỏ: tăng tốc dần khi tới núm
    const want = Math.ceil(Math.min(5, 1.5 + len / 55) * (1 + k * 0.6));
    while (st.com.length < want) st.com.push({ u: Math.random(), v: 0.3 + Math.random() * 0.45, o: (Math.random() - 0.5) * 6 });
    st.com.length = want;
    for (const p of st.com) {
      p.u += dt * p.v * (0.35 + p.u * 1.7) * (1 + k * 1.2);
      if (p.u >= 1) { p.u = 0; p.v = 0.3 + Math.random() * 0.45; p.o = (Math.random() - 0.5) * 6; }
      const x = X(p.u), tail = Math.min(p.u * len, 3 + p.u * 9 * (1 + k)), yy = y + p.o * (1 - p.u * p.u), a = Math.min(1, p.u * 4);
      g.strokeStyle = rgba(CREAM, 0.55 * a); g.lineWidth = 1; g.beginPath(); g.moveTo(x - dir * tail, yy); g.lineTo(x, yy); g.stroke();
      dot(g, x, yy, 1.15, WHITE, a);
    }
    // xung sáng định kỳ phóng vào núm (thả tay thì phóng ngay)
    st.next -= dt;
    if (st.next <= 0) { st.pulse.push({ u: 0, a: 0.8 }); st.next = drag ? 0.5 : 1.8 + Math.random() * 0.6; }
    for (let i = st.pulse.length - 1; i >= 0; i--) {
      const q = st.pulse[i]; q.u += dt * (0.9 + q.u * 2.4);
      if (q.u >= 1) { st.pulse.splice(i, 1); st.boom = Math.max(st.boom, q.a); continue; }
      g.fillStyle = rgba(WHITE, q.a); g.beginPath(); g.ellipse(X(q.u), y, 7, 1.2, 0, 0, TAU); g.fill();
    }
    st.boom = Math.max(0, st.boom - dt * 3);
  }

  // 4) núm: quầng nhỏ + vệt ngang mảnh
  const R = 11 + 2 * k + 2 * st.boom;
  const gr = g.createRadialGradient(x1, y, 0, x1, y, R);
  gr.addColorStop(0.5, rgba(over ? CREAM : GOLD, 0.45 + 0.2 * k + 0.2 * st.boom)); gr.addColorStop(1, rgba(over ? CREAM : PINK, 0));
  g.fillStyle = gr; g.fillRect(x1 - R, y - R, R * 2, R * 2);
  const L = 17 + 6 * k + 8 * st.boom, sg = g.createLinearGradient(x1 - L, 0, x1 + L, 0);
  sg.addColorStop(0, rgba(CREAM, 0)); sg.addColorStop(0.5, rgba(CREAM, 0.95)); sg.addColorStop(1, rgba(CREAM, 0));
  g.fillStyle = sg; g.fillRect(x1 - L, y - 0.5, L * 2, 1);
  if (over) { // khoét đúng chỗ núm để núm không bị vẽ đè
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; dot(g, x1, y, drag ? 11.5 : 9.5, '0,0,0', 1);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// rows: [{ row, canvas, inp, zero(), isShown(), width() }]
export function energyBeams(all, still) {
  const rows = all;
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
      if (!st) { st = { g: r.canvas.getContext('2d'), inp: r.inp, zero: r.zero, over: r.row.matches('.ce-row--trk, .ce-mixset .ce-row'), w: 0, k: 0, born: 0, com: [], pulse: [], next: 0.2, boom: 0, drag: false }; states.set(r, st); }
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (st.w !== w || st.dpr !== dpr) { st.w = w; st.dpr = dpr; r.canvas.width = Math.round(w * dpr); r.canvas.height = Math.round(H * dpr); r.canvas.style.width = r.canvas.width / dpr + 'px'; st.g.setTransform(dpr, 0, 0, dpr, 0, 0); }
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
