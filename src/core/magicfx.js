// Hiệu ứng "Làm đẹp Miracle" dùng chung: khung chỉnh ảnh (/chinh-anh/) và trang giới thiệu (/miracle-glow/).
// Nơi dùng đưa vào `host`: parent · ready() · canPrime() · stamp() (đổi ảnh thì bỏ hiệu ứng) · snapshot() (bản chụp ảnh cũ để che)
// · follow(ghost) trong snapshot style · casting(on) · render() · area() {x,y,w,h} của ảnh trên màn hình · button() · magic(on).
import { chargeGem, comet, crystalStar, crystalHalo, crystalImg } from './crystalslider.js';
import { stoneSheet } from './xtal3d.js';

export function createMagic(host) {
  // ~3,5 giây, theo nhịp: tụ MỘT nhịp → phóng 3 đợt (mỗi đợt 3 tia, đường bay ngẫu nhiên) → cả 9 tia chụm vào
  // một điểm giữa ảnh → chớp loé → sóng xung kích, mảnh tinh thể văng → màn sáng quét lên, ảnh đổi THEO đường sáng.
  // Cho mượt cả trên máy yếu: ảnh mới được tính NGAY lúc bấm (trước khi tia bay), che bằng bản chụp ảnh cũ (.ce-ghost);
  // trong lúc hiệu ứng chạy không còn việc nặng nào, đường sáng đi tới đâu thì bản chụp rút tới đó.
  const fx = document.createElement('canvas'); fx.className = 'ce-fxlayer'; fx.hidden = true; host.parent.append(fx);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['176,128,255', '255,170,232', '170,214,255', '214,180,255', '255,255,255'];
  const TAU = Math.PI * 2, HIT = 1620, END = 3470;
  const CHARGE = 700, SHOTS = [820, 950, 1080]; // dài của nhịp tụ và giờ của 3 đợt phóng (ms)
  const rnd = (i) => { const v = Math.sin(i * 91.7 + 13.1) * 43758.5453; return v - Math.floor(v); };
  const clamp = (v) => Math.max(0, Math.min(1, v)), out = (u) => 1 - (1 - u) ** 3;
  // mảnh vỡ = đá 3D thật: dựng sẵn 3 viên × 32 góc xoay (lúc máy rảnh), mảnh nào xoay tới đâu lấy khung góc đó
  const NF = 32, PX = 112, XS = [{ spin: 1, lean: 0.35, wide: 0.9, seed: 1.3 }, { spin: -1, lean: -0.4, wide: 0.86, seed: 5.2 }, { spin: 1, lean: -0.15, wide: 1, seed: 3.7 }];
  let sheets = null;
  setTimeout(() => { try { const a = XS.map((o) => stoneSheet(PX, NF, o)); if (a.every(Boolean)) sheets = a; } catch { /* không WebGL → giữ hình phẳng */ } }, 1200);
  const shard = (x, px, py, h, rot, a) => {
    if (a <= 0) return;
    if (sheets) {
      const v = Math.floor(h * 7) % 3, f = Math.floor((((rot * 0.9) / TAU) % 1 + 1) % 1 * NF) % NF, s = h * 1.35;
      x.save(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = a; x.translate(px, py); x.rotate(rot * 0.35); x.drawImage(sheets[v], f * PX, 0, PX, PX, -s / 2, -s / 2, s, s); x.restore();
      return;
    }
    if (!crystalImg.width) return;
    const w = (h * crystalImg.width) / crystalImg.height;
    x.save(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = a; x.translate(px, py); x.rotate(rot); x.drawImage(crystalImg, -w / 2, -h / 2, w, h); x.restore();
  };
  const zap = (x, pts, a, col) => { // nét điện 3 lớp
    if (pts.length < 2 || a <= 0) return;
    x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.lineCap = x.lineJoin = 'round';
    x.lineWidth = 9; x.strokeStyle = `rgba(${col},${0.16 * a})`; x.stroke(); x.lineWidth = 3.6; x.strokeStyle = `rgba(${col},${0.6 * a})`; x.stroke(); x.lineWidth = 1.3; x.strokeStyle = `rgba(250,244,255,${a})`; x.stroke();
  };
  let gen = 0, ghost = null, done = null; // done = việc còn chờ khi hiệu ứng của lần bấm trước chưa xong
  const flush = () => { const f = done; done = null; f?.(); };
  const follow = () => { if (ghost) host.follow(ghost); };
  // Lần đầu card đồ hoạ vẽ mỗi loại nét phải "học" (dịch chương trình vẽ) → khựng 0,05–0,12 giây giữa chừng.
  // prime() chạy nháp vài khung gần như vô hình lúc rảnh (sau khi mở ảnh) để lần bấm đầu tiên đã mượt.
  let primed = false;
  const PRIME = [350, 950, 1250, 1500, 1640, 1900, 2060, 2200, 2800];
  return {
    prime() { if (!primed && !calm && host.canPrime() && !done) { primed = true; this.play(null, null, true); } },
    // hold(): chụp ảnh đang thấy che lên TRƯỚC khi làm việc nặng đổi ảnh (vd. xoá khuyết điểm) → play() dùng luôn bản che này,
    // nên ảnh mới chỉ lộ ra theo đường sáng quét. release(): bỏ bản che nếu không chạy play nữa (đổi ảnh, lỗi).
    hold() { flush(); if (calm || !host.ready() || ghost) return; ghost = host.snapshot(); follow(); },
    release() { if (!done && ghost) { ghost.remove(); ghost = null; } },
    play(apply, after, warm = false) {
      flush(); // bấm dồn: dọn lần trước đã
      if (!warm) { primed = true; if (calm || !host.ready()) { this.release(); apply(); after?.(); return; } }
      const myGen = ++gen, photo = host.stamp();
      fx.style.opacity = warm ? '0.01' : '';
      if (!warm) {
        if (!ghost) ghost = host.snapshot(); follow(); // đã hold() thì giữ bản chụp ảnh gốc (trước khi xoá mụn)
        host.casting(true); // danh sách "đã làm" + thanh Mức phép thuật chỉ hiện khi đường sáng bắt đầu quét
        done = () => { ghost?.remove(); ghost = null; host.casting(false); after?.(); };
        apply(); host.render();
      }
      fx.hidden = false; fx.style.pointerEvents = warm ? 'none' : 'auto'; // chặn bấm chồng tới lúc nổ
      const start = () => {
      if (myGen !== gen) return;
      const W = innerWidth, H = innerHeight;
      const dpr = Math.max(1, Math.min(2, devicePixelRatio || 1, Math.sqrt(2.2e6 / (W * H)))); // màn Retina: giới hạn số điểm ảnh phải tô
      const { x: ix, y: iy, w: iw, h: ih } = host.area(); // phần ảnh đang thấy trên màn hình
      const cx = ix + iw / 2, cy = iy + ih * 0.44, big = Math.max(iw, ih), sc = Math.max(0.55, Math.min(1.4, big / 700));
      const mB = host.button(), ob = mB?.getBoundingClientRect(), ox = ob && ob.width ? ob.left + ob.width / 2 : cx, oy = ob && ob.width ? ob.top + ob.height / 2 : iy + ih;
      fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
      const x = fx.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      let cast = false;
      if (!warm) host.magic(true);
      let wi = 0;
      const dist = Math.hypot(cx - ox, cy - oy) || 1, ux = (cx - ox) / dist, uy = (cy - oy) / dist;
      // 9 tia, mỗi lần bấm một kiểu: hướng phóng và đường cong ngẫu nhiên, nhưng cùng chụm vào một điểm đúng một lúc
      const R = (lo, hi) => lo + Math.random() * (hi - lo), inW = (v) => Math.max(14, Math.min(W - 14, v)), inH = (v) => Math.max(14, Math.min(H - 14, v));
      const toImg = Math.atan2(cy - oy, cx - ox), order = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
      const rays = order.map((dir, n) => {
        const at = SHOTS[n % 3] + R(0, 40);
        const a1 = toImg + ((dir - 4) / 9) * TAU + R(-0.35, 0.35), d1 = R(220, 520) * sc, a2 = R(0, TAU), d2 = R(130, 380) * sc;
        return { n, at, dur: HIT - at, col: COL[(Math.random() * COL.length) | 0], wide: R(0.48, 0.75),
          p1: [inW(ox + Math.cos(a1) * d1), inH(oy + Math.sin(a1) * d1)], p2: [inW(cx + Math.cos(a2) * d2), inH(cy + Math.sin(a2) * d2)] };
      });
      const pos = (r, u) => { const e = u * u * (1.7 - 0.7 * u), q = 1 - e, a = q * q * q, b = 3 * q * q * e, c = 3 * q * e * e, d = e * e * e; return [a * ox + b * r.p1[0] + c * r.p2[0] + d * cx, a * oy + b * r.p1[1] + c * r.p2[1] + d * cy]; };
      let T0 = -1;
      const step = (now) => {
        if (myGen !== gen) return;
        if (T0 < 0) { T0 = now; if (!warm) chargeGem(host.button()); } // tia quanh khối tinh thể xoay nhanh dần cùng nhịp tụ
        if (ghost) { if (host.stamp() !== photo) flush(); else follow(); }
        const t = warm ? PRIME[wi++] : now - T0; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
        // 1) tụ năng lượng một nhịp: vòng thu dần, hạt xoáy vào, khối bừng lên rồi nín thở
        if (t < CHARGE) {
          const u = t / CHARGE, a = Math.sin(Math.PI * u);
          x.strokeStyle = `rgba(228,204,255,${a})`; x.lineWidth = 2.2; x.beginPath(); x.arc(ox, oy, 105 * (1 - out(u)) + 16, 0, TAU); x.stroke();
          for (let i = 0; i < 42; i++) {
            const v0 = clamp((u - rnd(i) * 0.36) / 0.62); if (v0 <= 0 || v0 >= 1) continue;
            const an = rnd(i + 7) * TAU, rr = 70 + 95 * rnd(i + 3);
            comet(x, (j) => { const v = v0 - j * 0.026; if (v < 0) return null; const d = rr * (1 - v * v), a2 = an + v * 1.8; return [ox + Math.cos(a2) * d, oy + Math.sin(a2) * d]; }, 13, 1.5, COL[i % 5], Math.sin(Math.PI * v0));
          }
        }
        { const u = (t - CHARGE * 0.45) / (SHOTS[0] - CHARGE * 0.45); if (u > 0 && u < 1) crystalHalo(x, ox, oy, 44 + 62 * u, 0.2 + 0.7 * u * u); } // khối bừng dần tới lúc phóng
        if (!warm && !cast && t >= SHOTS[0] - 200) { cast = true; mB?.classList.remove('is-cast'); void mB?.offsetWidth; mB?.classList.add('is-cast'); }
        SHOTS.forEach((s0, k) => { // mỗi đợt phóng: vòng giật lùi ở khối
          const u = (t - s0) / 300; if (u < 0 || u >= 1) return;
          crystalHalo(x, ox, oy, 50 + 60 * out(u), 0.8 * (1 - u) ** 2);
          x.strokeStyle = `rgba(255,250,255,${1 - u})`; x.lineWidth = 2 * (1 - u) + 0.5; x.beginPath(); x.arc(ox, oy, 24 + (60 + 12 * k) * out(u), 0, TAU); x.stroke();
        });
        { const u = (t - SHOTS[2]) / (HIT - SHOTS[2]); if (u > 0 && u < 1) crystalHalo(x, cx, cy, (30 + 70 * u * u) * sc, 0.55 * u); } // điểm hội tụ sáng dần
        // 2) đợt tia
        for (const r of rays) {
          const u = (t - r.at) / r.dur; if (u < 0) continue;
          const wk = sc * r.wide;
          if (u <= 1.25) {
            const fade = u < 1 ? 1 : 1 - (u - 1) * 4;
            {
              const pts = [];
              for (let j = 0; j <= 20; j++) {
                const v = Math.min(1, u) - j * 0.018; if (v < 0) break;
                const q0 = pos(r, v), q1 = pos(r, Math.min(1, v + 0.01)), dx = q1[0] - q0[0], dy = q1[1] - q0[1], d = Math.hypot(dx, dy) || 1;
                const off = (Math.sin(v * 38 + t * 0.018 + r.n) + 0.45 * Math.sin(v * 97 - t * 0.026)) * 11 * wk * Math.sin(Math.PI * j / 20);
                pts.push([q0[0] - (dy / d) * off, q0[1] + (dx / d) * off]);
              }
              zap(x, pts, fade * 0.75, r.col);
            }
            if (u <= 1) {
              comet(x, (j) => { const v = u - j * 0.015; return v >= 0 ? pos(r, v) : null; }, 46, 11 * wk, r.col, 0.18); // đuôi mờ dài
              for (let i = 3; i >= 1; i--) { const v = u - i * 0.085; if (v <= 0) continue; const g0 = pos(r, v), a = 0.34 / i; crystalHalo(x, g0[0], g0[1], (34 - i * 4) * wk, a * 1.6); x.fillStyle = `rgba(236,224,255,${a})`; x.beginPath(); x.arc(g0[0], g0[1], (7 - i * 1.2) * wk, 0, TAU); x.fill(); } // bóng đầu tia
              comet(x, (j) => { const v = u - j * 0.009; return v >= 0 ? pos(r, v) : null; }, 36, 6.2 * wk * (0.6 + 0.4 * u), r.col);
              const q = pos(r, u); crystalHalo(x, q[0], q[1], 46 * wk, 0.65);
            }
          }
          for (let i = 0; i < 18; i++) { // bụi sao rơi lại dọc đường bay
            const v = (i + rnd(i + r.n * 3)) / 19, a0 = (t - r.at - v * r.dur) / (260 + 260 * rnd(i * 5 + r.n)); if (a0 <= 0 || a0 >= 1) continue;
            const q = pos(r, v), a = (1 - a0) ** 1.3, px = q[0] + (rnd(i + r.n * 17) - 0.5) * 34 * wk * (0.4 + a0), py = q[1] + (rnd(i + r.n * 29) - 0.5) * 34 * wk * (0.4 + a0) + a0 * a0 * 20;
            if (i % 4 === 0) crystalStar(x, px, py, (5 + 7 * rnd(i + 2)) * sc * a, a);
            else { x.fillStyle = `rgba(${r.col},${a * 0.25})`; x.beginPath(); x.arc(px, py, (2.6 + 2.4 * rnd(i + 8)) * sc, 0, TAU); x.fill(); x.fillStyle = `rgba(255,250,255,${a})`; x.beginPath(); x.arc(px, py, (0.7 + 1.2 * rnd(i + 4)) * sc, 0, TAU); x.fill(); }
          }
        }
        const h = (t - HIT) * 1.1; // phần sau cú nổ
        if (h >= 0) {
          fx.style.pointerEvents = 'none';
          // 3) chớp loé (ngắn) + hào quang toả tia
          if (h < 420) {
            const a = (1 - h / 420) ** 2, g = x.createRadialGradient(cx, cy, 0, cx, cy, big * 0.8);
            g.addColorStop(0, `rgba(255,252,255,${0.95 * a})`); g.addColorStop(0.35, `rgba(214,180,255,${0.7 * a})`); g.addColorStop(1, 'rgba(130,90,255,0)');
            x.fillStyle = g; x.fillRect(cx - big, cy - big, big * 2, big * 2);
          }
          if (h < 1000) {
            const a = (1 - h / 1000) ** 1.6, L = big * (0.45 + 0.55 * out(h / 1000));
            const g = x.createRadialGradient(cx, cy, 0, cx, cy, L); g.addColorStop(0, `rgba(255,250,255,${0.55 * a})`); g.addColorStop(0.4, `rgba(176,128,255,${0.28 * a})`); g.addColorStop(1, 'rgba(176,128,255,0)');
            x.fillStyle = g;
            for (let i = 0; i < 16; i++) { const an = (i / 16) * TAU + h * 0.00035 * (i % 2 ? 1 : -1) + rnd(i), w = 0.025 + 0.06 * rnd(i + 9); x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, L * (0.6 + 0.4 * rnd(i + 4)), an - w, an + w); x.fill(); }
          }
          for (const [delay, dur, col, lw] of [[0, 800, '255,250,255', 1], [110, 950, '176,128,255', 1.6], [240, 1000, '255,170,232', 0.8]]) { // sóng xung kích
            const u = (h - delay) / dur; if (u < 0 || u >= 1) continue;
            const R = out(u) * big * 0.78, a = (1 - u) ** 1.4;
            x.beginPath(); x.arc(cx, cy, R, 0, TAU);
            x.lineWidth = 34 * lw * (1 - u) + 4; x.strokeStyle = `rgba(${col},${a * 0.16})`; x.stroke();
            x.lineWidth = 11 * lw * (1 - u) + 2; x.strokeStyle = `rgba(${col},${a * 0.4})`; x.stroke();
            x.lineWidth = 2.2; x.strokeStyle = `rgba(255,250,255,${a})`; x.stroke();
          }
          // tia lửa văng
          if (h < 1300) for (let i = 0; i < 90; i++) {
            const life = 550 + 700 * rnd(i + 2), u = h / life; if (u >= 1) continue;
            const an = rnd(i) * TAU, R = big * (0.2 + 0.55 * rnd(i + 5));
            comet(x, (j) => { const v = u - j * 0.022; if (v < 0) return null; const d = R * out(v); return [cx + Math.cos(an) * d, cy + Math.sin(an) * d + v * v * 90 * sc]; }, 9, (1 + 1.6 * rnd(i + 8)) * sc, COL[i % 5], 1 - u * u);
          }
          // mảnh tinh thể văng, xoay
          if (h < 1700) for (let i = 0; i < 30; i++) {
            const life = 950 + 750 * rnd(i + 31), u = h / life; if (u >= 1) continue;
            const an = (i / 30) * TAU + rnd(i + 40), d = big * (0.18 + 0.5 * rnd(i + 21)) * out(u), px = cx + Math.cos(an) * d, py = cy + Math.sin(an) * d + u * u * 130 * sc;
            const size = (14 + 46 * rnd(i + 17) ** 2) * sc * (0.6 + 0.4 * out(clamp(u * 3))), a = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
            crystalHalo(x, px, py, size * 0.9, 0.35 * a);
            shard(x, px, py, size, an + Math.PI / 2 + u * (rnd(i + 12) - 0.5) * 7, a);
          }
          // 4) màn ánh sáng quét từ chân ảnh lên đỉnh, để lại bụi sao bay lên
          const e = (h - 280) / 1350, ease = (v) => v * v * (3 - 2 * v);
          if (e > 0) host.casting(false);
          if (ghost && e > 0) { // phần dưới đường sáng là ảnh mới, phần trên còn là ảnh cũ
            if (e >= 1) flush();
            else { const gr = ghost.getBoundingClientRect(), y = iy + ih * (1.04 - 1.1 * ease(e)); ghost.style.clipPath = `inset(0 0 ${(clamp((gr.bottom - y) / (gr.height || 1)) * 100).toFixed(2)}% 0)`; }
          }
          if (e > 0 && e < 1) {
            const y = iy + ih * (1.04 - 1.1 * ease(e)), a = Math.min(1, e * 6, (1 - e) * 5), tail = ih * 0.24;
            x.save(); x.beginPath(); x.rect(ix, iy, iw, ih); x.clip();
            const g = x.createLinearGradient(0, y, 0, y + tail);
            g.addColorStop(0, `rgba(236,224,255,${0.5 * a})`); g.addColorStop(0.12, `rgba(190,150,255,${0.24 * a})`); g.addColorStop(0.5, `rgba(255,170,232,${0.09 * a})`); g.addColorStop(1, 'rgba(170,214,255,0)');
            x.fillStyle = g; x.fillRect(ix, y, iw, tail); x.restore();
            if (y > iy && y < iy + ih) {
              const pad = iw * 0.1, line = x.createLinearGradient(ix - pad, 0, ix + iw + pad, 0);
              line.addColorStop(0, 'rgba(176,128,255,0)'); line.addColorStop(0.2, `rgba(214,190,255,${0.8 * a})`); line.addColorStop(0.5, `rgba(255,255,255,${a})`); line.addColorStop(0.8, `rgba(255,200,240,${0.8 * a})`); line.addColorStop(1, 'rgba(255,170,232,0)');
              x.fillStyle = line; x.globalAlpha = 0.22; x.fillRect(ix - pad, y - 6, iw + pad * 2, 12); x.globalAlpha = 1; x.fillRect(ix - pad, y - 0.9, iw + pad * 2, 1.8);
              for (let i = 0; i < 3; i++) crystalStar(x, ix + iw * (0.18 + 0.32 * i + 0.08 * Math.sin(h * 0.004 + i * 2)), y, (7 + 5 * Math.sin(h * 0.011 + i * 2.1)) * sc * a, a);
            }
          }
          for (let i = 0; i < 90; i++) { // bụi sao: nảy ra đúng lúc màn sáng đi ngang
            const py = rnd(i + 81), born = 280 + 1350 * clamp((1.04 - py) / 1.1), u = (h - born) / (550 + 550 * rnd(i + 61)); if (u <= 0 || u >= 1) continue;
            const k = Math.sin(Math.PI * u), px = ix + rnd(i + 71) * iw + Math.sin(u * 5 + i) * 7, yy = iy + py * ih - out(u) * (24 + 60 * rnd(i + 33)) * sc;
            if (i % 4 === 0) crystalStar(x, px, yy, (6 + 11 * rnd(i + 91)) * sc * k, k);
            else { x.fillStyle = `rgba(${COL[i % 5]},${k * 0.2})`; x.beginPath(); x.arc(px, yy, (3 + 5 * rnd(i + 5)) * sc, 0, TAU); x.fill(); x.fillStyle = `rgba(255,250,255,${k})`; x.beginPath(); x.arc(px, yy, (0.8 + 1.3 * rnd(i + 9)) * sc, 0, TAU); x.fill(); }
          }
        }
        x.globalCompositeOperation = 'source-over';
        if (warm ? wi < PRIME.length : t < END) requestAnimationFrame(step);
        else { flush(); fx.hidden = true; x.clearRect(0, 0, W, H); host.magic(false); }
      };
      requestAnimationFrame(step);
      };
      requestAnimationFrame(() => requestAnimationFrame(start)); // để trình duyệt vẽ xong ảnh mới rồi mới chạy đồng hồ hiệu ứng
    },
  };
}
