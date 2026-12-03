// Từ 478 điểm khuôn mặt (MediaPipe) tạo ra: (1) mặt nạ trang điểm (môi, răng, lòng trắng mắt, chân mày, má, mí mắt)
// và (2) trường biến dạng "tự động" cho các thanh Thon mặt, Cằm, Mắt to, Mũi thon, Nụ cười.
// Chỉ số điểm theo bản đồ FaceMesh chuẩn của MediaPipe.

const LIPS_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LIPS_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]; // mắt phải của người trong ảnh
const EYE_L = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const UPPER_LID_R = [33, 246, 161, 160, 159, 158, 157, 173, 133];
const UPPER_LID_L = [362, 398, 384, 385, 386, 387, 388, 466, 263];
const LOWER_LID_R = [33, 7, 163, 144, 145];
const LOWER_LID_L = [263, 249, 390, 373, 374];
const BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const BROW_L = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- mặt nạ ----------
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const MASK_LONG = 1536; // mặt nạ cạnh dài 1536px: đủ mịn để mép môi sắc, GPU nội suy tiếp

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); return [c, x]; };
// làm mềm mép bằng cách thu nhỏ rồi phóng lại (chạy ở mọi trình duyệt, không cần ctx.filter)
function soften(c, k) {
  if (k <= 1) return;
  const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(c.width / k)); t.height = Math.max(1, Math.round(c.height / k));
  const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(c, 0, 0, t.width, t.height);
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, c.width, c.height);
}
const path = (x, pts, idx) => { idx.forEach((i, k) => (k ? x.lineTo(pts[i][0], pts[i][1]) : x.moveTo(pts[i][0], pts[i][1]))); x.closePath(); };

// ---------- MÔI: nhận diện như thợ retouch tách vùng (không chỉ tô theo khung điểm mốc) ----------
// 1) Khung môi từ điểm mốc → "khoảng cách có dấu" tới mép khung (trong +, ngoài −) = niềm tin vị trí.
// 2) Học màu từ chính ảnh: màu MÔI lấy ở lõi khung, màu DA lấy ở vành quanh miệng (trung vị, chống lệch) → mỗi điểm ảnh
//    được chấm "giống môi hay giống da" theo màu Lab. Màu môi tách bạch khỏi da → tin màu nhiều; môi nhạt gần màu da → tin khung.
// 3) Cộng 2 nguồn (logit) → xác suất môi; lọc dẫn hướng theo ảnh (guided filter) cho mép bám đúng mép môi thật, mượt, không răng cưa.
// Làm ở độ phân giải gốc vùng miệng (miệng rộng tối đa ~520px) rồi thu về mặt nạ → mép khử răng cưa tự nhiên.
const SRGB_LIN = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const labF = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
function chamfer(bin, W, H) { // khoảng cách (px) từ mỗi điểm có bin=1 tới điểm bin=0 gần nhất (chamfer 3-4)
  const D = new Float32Array(W * H), BIG = 1e9;
  for (let i = 0; i < D.length; i++) D[i] = bin[i] ? BIG : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!D[i]) continue; let d = D[i];
    if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + 1.414); if (x < W - 1) d = Math.min(d, D[i - W + 1] + 1.414); } D[i] = d; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!D[i]) continue; let d = D[i];
    if (x < W - 1) d = Math.min(d, D[i + 1] + 1); if (y < H - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + 1.414); if (x > 0) d = Math.min(d, D[i + W - 1] + 1.414); } D[i] = d; }
  return D;
}
function boxMean(src, W, H, r) { // trung bình hộp (2r+1)² bằng ảnh tích phân, mép tự co
  const I = new Float64Array((W + 1) * (H + 1)), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { s += src[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s; } }
  for (let y = 0; y < H; y++) { const ya = Math.max(0, y - r), yb = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) { const xa = Math.max(0, x - r), xb = Math.min(W, x + r + 1);
      out[y * W + x] = (I[yb * (W + 1) + xb] - I[ya * (W + 1) + xb] - I[yb * (W + 1) + xa] + I[ya * (W + 1) + xa]) / ((yb - ya) * (xb - xa)); } }
  return out;
}
function guided(I, p, W, H, r, eps) { // lọc dẫn hướng (He et al.): mép của p bám theo mép của ảnh dẫn I
  const n = W * H, Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mI = boxMean(I, W, H, r), mp = boxMean(p, W, H, r), mIp = boxMean(Ip, W, H, r), mII = boxMean(II, W, H, r), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = mII[i] - mI[i] * mI[i]; A[i] = (mIp[i] - mI[i] * mp[i]) / (v + eps); B[i] = mp[i] - A[i] * mI[i]; }
  const mA = boxMean(A, W, H, r), mB = boxMean(B, W, H, r), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = Math.min(1, Math.max(0, mA[i] * I[i] + mB[i]));
  return q;
}
// Vẽ mặt nạ môi của một khuôn mặt lên lipCtx (toạ độ mặt nạ = toạ độ gốc × sc). Trả về [Σ độ sáng môi, Σ trọng số] để tính độ sáng môi trung bình.
function drawLips(src, f, cw, ch, sc, lipCtx) {
  const Ps = f.map(([x, y]) => [x * cw, y * ch]), mw = dist(Ps[61], Ps[291]) || 1;
  const xs = LIPS_OUT.map((i) => Ps[i][0]), ys = LIPS_OUT.map((i) => Ps[i][1]), pad = 0.24 * mw;
  const X0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), Y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), X1 = Math.min(cw, Math.ceil(Math.max(...xs) + pad)), Y1 = Math.min(ch, Math.ceil(Math.max(...ys) + pad));
  if (X1 - X0 < 4 || Y1 - Y0 < 4) return [0, 0];
  const k = Math.min(1, 520 / mw), W = Math.max(4, Math.round((X1 - X0) * k)), H = Math.max(4, Math.round((Y1 - Y0) * k)), mwR = mw * k;
  const T = (p) => [(p[0] - X0) * k, (p[1] - Y0) * k];
  // khung môi (ngoài trừ trong) → nhị phân
  const rc = document.createElement('canvas'); rc.width = W; rc.height = H; const rx = rc.getContext('2d', { willReadFrequently: true });
  rx.fillStyle = '#fff'; rx.beginPath(); for (const loop of [LIPS_OUT, LIPS_IN]) loop.forEach((i, j) => { const q = T(Ps[i]); j ? rx.lineTo(q[0], q[1]) : rx.moveTo(q[0], q[1]); });
  rx.fill('evenodd'); const rb = rx.getImageData(0, 0, W, H).data, n = W * H, bin = new Uint8Array(n), nbin = new Uint8Array(n);
  for (let i = 0; i < n; i++) { bin[i] = rb[i * 4] > 127 ? 1 : 0; nbin[i] = 1 - bin[i]; }
  rx.fillStyle = '#000'; rx.fillRect(0, 0, W, H); rx.fillStyle = '#fff'; rx.beginPath(); LIPS_IN.forEach((i, j) => { const q = T(Ps[i]); j ? rx.lineTo(q[0], q[1]) : rx.moveTo(q[0], q[1]); }); rx.fill();
  const ib = rx.getImageData(0, 0, W, H).data, inner = new Uint8Array(n); for (let i = 0; i < n; i++) inner[i] = ib[i * 4] > 127 ? 1 : 0; // lòng miệng (răng, lưỡi, khoang tối)
  const dInner = chamfer(inner, W, H);
  const dIn = chamfer(bin, W, H), dOut = chamfer(nbin, W, H), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) sd[i] = (bin[i] ? dIn[i] - 0.5 : -(dOut[i] - 0.5)) / mwR; // khoảng cách có dấu, theo bề rộng miệng
  // ảnh vùng miệng → Lab (làm mịn 3×3 trước để hạt nhiễu không thành lỗ chỗ)
  const ic = document.createElement('canvas'); ic.width = W; ic.height = H; const ix = ic.getContext('2d', { willReadFrequently: true });
  ix.imageSmoothingQuality = 'high'; ix.drawImage(src, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, W, H);
  const px = ix.getImageData(0, 0, W, H).data, Lc = new Float32Array(n), Ac = new Float32Array(n), Bc = new Float32Array(n), Y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = SRGB_LIN[px[i * 4]], g = SRGB_LIN[px[i * 4 + 1]], b = SRGB_LIN[px[i * 4 + 2]];
    const fx = labF((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), fy = labF(0.2126 * r + 0.7152 * g + 0.0722 * b), fz = labF((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    Lc[i] = 116 * fy - 16; Ac[i] = 500 * (fx - fy); Bc[i] = 200 * (fy - fz); Y[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
  }
  const F = [boxMean(Ac, W, H, 1), boxMean(Bc, W, H, 1), boxMean(Lc, W, H, 1)], WT = [1, 0.55, 0.3]; // a* (đỏ) quan trọng nhất, rồi b*, độ sáng ít
  // mẫu: lõi môi trên, lõi môi dưới (2 màu riêng — môi trên thường tối, nâu hơn môi dưới) và vành da quanh miệng
  const [ax, ay] = T(Ps[61]), [bx, by] = T(Ps[291]), [ux, uy] = T(Ps[0]), side = (x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax), upS = Math.sign(side(ux, uy)) || -1;
  const cores = [[], []], ring = [];
  for (let i = 0; i < n; i++) { if (sd[i] > 0.03) cores[Math.sign(side(i % W, (i / W) | 0)) === upS ? 0 : 1].push(i); else if (sd[i] < -0.08 && sd[i] > -0.22) ring.push(i); }
  const robust = (idx, ch) => { const v = idx.map((i) => F[ch][i]).sort((a, b) => a - b), m = v[v.length >> 1], dev = v.map((x) => Math.abs(x - m)).sort((a, b) => a - b); return [m, Math.max(ch === 2 ? 3 : 1.6, 1.4826 * dev[dev.length >> 1])]; };
  let conf = 0, Ss = null; const Ls = [];
  if (ring.length > 30) {
    Ss = [0, 1, 2].map((c) => robust(ring, c));
    for (const cr of cores) if (cr.length > 20) { const S = [0, 1, 2].map((c) => robust(cr, c)); if (S[0][0] > 6 && S[0][0] > Ss[0][0] - 3) Ls.push(S); } // lõi bị che (hoa, tay…) → màu không ra màu môi → bỏ
    for (const Sl of Ls) { // màu môi tách khỏi da bao nhiêu (lấy môi tách rõ nhất)
      let sep = 0; for (let c = 0; c < 3; c++) sep += WT[c] * (Sl[c][0] - Ss[c][0]) ** 2 / ((Sl[c][1] ** 2 + Ss[c][1] ** 2) / 2);
      const t = Math.min(1, Math.max(0, (Math.sqrt(sep) - 0.7) / 1.6)); conf = Math.max(conf, t * t * (3 - 2 * t));
    }
  }
  const p = new Float32Array(n), G = new Float32Array(n), Sl = Ls[0];
  let dz = 0; // khoảng cách (theo độ lệch chuẩn) tới màu môi gần nhất
  const ll = (S, i, s, lip) => { let r = 0, d = 0; for (let c = 0; c < 3; c++) { const v = F[c][i]; if (lip && c === 2 && v > S[2][0] && s > 0) continue; // vệt bóng trên môi: không vì sáng mà loại
    const z = (v - S[c][0]) / S[c][1], zc = Math.min(4, Math.abs(z)); r += WT[c] * (-0.5 * zc * zc - Math.log(S[c][1])); d += WT[c] * z * z; } if (lip) dz = Math.min(dz, Math.sqrt(d)); return r; };
  const cL = T(Ps[61]), cR = T(Ps[291]);
  const sstp = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let i = 0; i < n; i++) {
    const s = sd[i];
    // Chặn lem sát viền môi thật: ngoài mép LIPS_OUT rơi nhanh để son không tràn ra da mép môi & khoé miệng
    let prior = Math.max(-6, Math.min(6, s / 0.044));
    if (s < -0.008) prior -= (-0.008 - s) / 0.011;
    if (inner[i]) prior -= 2.2 + dInner[i] / mwR / 0.012;
    let llr = 0, proj = 0;
    if (conf > 0) {
      dz = Infinity; const lsk = ll(Ss, i, s, false); let best = -Infinity;
      for (const S of Ls) {
        let lr = ll(S, i, s, true), q = 0; best = Math.max(best, lr);
        let num = 0, den = 0; for (let c = 0; c < 3; c++) { const dmu = S[c][0] - Ss[c][0], w2 = WT[c] / ((S[c][1] ** 2 + Ss[c][1] ** 2) / 2); num += w2 * (F[c][i] - Ss[c][0]) * dmu; den += w2 * dmu * dmu; }
        q = den > 0 ? num / den : 0; proj = Math.max(proj, q);
      }
      llr = best - lsk - Math.max(0, dz - 2.4) * 1.9;
    }
    const edgeTrust = s < 0.03 ? 0.96 : 0.78;
    let lg = conf * Math.max(-6.5, Math.min(6, llr * edgeTrust)) + prior;
    const av = F[0][i];
    if (av < 6.5 && F[2][i] > 18 && (inner[i] || s < 0.018)) lg -= (6.5 - av) * 1.15; // loại răng, da trắng ngoài viền, cánh hoa (giữ trọn vệt bóng ẩm trên thân môi!)
    if (inner[i] && F[2][i] > 66 && av < 12) lg -= 5.2; // loại răng sáng tuyệt đối trong khoang miệng
    let prob = 1 / (1 + Math.exp(-lg));
    // Giảm mạnh hai khoé miệng (61, 291) để son không kéo vệt nhọn giả ra ngoài khóe môi
    const px0 = i % W, py0 = (i / W) | 0;
    const dCor = Math.min(Math.hypot(px0 - cL[0], py0 - cL[1]), Math.hypot(px0 - cR[0], py0 - cR[1])) / mwR;
    prob *= 0.28 + 0.72 * sstp(0.018, 0.13, dCor);
    p[i] = prob;
    G[i] = conf > 0.3 ? Math.max(-0.5, Math.min(1.5, proj)) : Lc[i] / 100;
  }
  const q = guided(G, p, W, H, Math.max(1, Math.round(mwR * 0.011)), conf > 0.3 ? 0.006 : 0.0012);
  const out = rx.createImageData(W, H); let sY = 0, sW = 0;
  for (let i = 0; i < n; i++) {
    const qv = Math.min(1, Math.max(0, q[i]));
    const v = Math.round(qv * 255);
    out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255;
    if (qv > 0.5) { sY += Y[i] * qv; sW += qv; }
  }
  rx.putImageData(out, 0, 0);
  lipCtx.save(); lipCtx.globalCompositeOperation = 'lighten'; lipCtx.imageSmoothingQuality = 'high';
  lipCtx.drawImage(rc, X0 * sc, Y0 * sc, (X1 - X0) * sc, (Y1 - Y0) * sc); lipCtx.restore();
  return [sY, sW];
}

// ---------- CHÂN MÀY PRO: bám đúng sợi lông mày thật + phẩy bột mềm lõi giữa (không vẽ khối hộp bệt ra trán) ----------
function drawBrows(src, f, cw, ch, sc, browCtx) {
  const Ps = f.map(([x, y]) => [x * cw, y * ch]);
  const sstp = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (const [loop, headIdx, tailIdx] of [[BROW_R, 107, 70], [BROW_L, 336, 300]]) {
    const xs = loop.map((i) => Ps[i][0]), ys = loop.map((i) => Ps[i][1]);
    const bw = Math.max(8, dist(Ps[headIdx], Ps[tailIdx])), pad = bw * 0.28;
    const X0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), Y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
    const X1 = Math.min(cw, Math.ceil(Math.max(...xs) + pad)), Y1 = Math.min(ch, Math.ceil(Math.max(...ys) + pad));
    if (X1 - X0 < 6 || Y1 - Y0 < 6) continue;
    const k = Math.min(1, 260 / bw), W = Math.max(6, Math.round((X1 - X0) * k)), H = Math.max(6, Math.round((Y1 - Y0) * k));
    const bwR = bw * k;
    const T = (q) => [(q[0] - X0) * k, (q[1] - Y0) * k];

    const rc = document.createElement('canvas'); rc.width = W; rc.height = H; const rx = rc.getContext('2d', { willReadFrequently: true });
    rx.fillStyle = '#000'; rx.fillRect(0, 0, W, H);
    rx.fillStyle = '#fff'; rx.beginPath(); loop.forEach((i, j) => { const q = T(Ps[i]); j ? rx.lineTo(q[0], q[1]) : rx.moveTo(q[0], q[1]); }); rx.closePath(); rx.fill();
    const rb = rx.getImageData(0, 0, W, H).data, n = W * H, bin = new Uint8Array(n), nbin = new Uint8Array(n);
    for (let i = 0; i < n; i++) { bin[i] = rb[i * 4] > 127 ? 1 : 0; nbin[i] = 1 - bin[i]; }
    const dIn = chamfer(bin, W, H), dOut = chamfer(nbin, W, H);
    let maxIn = 1; for (let i = 0; i < n; i++) if (dIn[i] > maxIn) maxIn = dIn[i];

    const ic = document.createElement('canvas'); ic.width = W; ic.height = H; const ix = ic.getContext('2d', { willReadFrequently: true });
    ix.imageSmoothingQuality = 'high'; ix.drawImage(src, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, W, H);
    const px = ix.getImageData(0, 0, W, H).data, L = new Float32Array(n);
    const skinRing = [];
    for (let i = 0; i < n; i++) {
      const l = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
      L[i] = l;
      if (!bin[i] && dOut[i] > maxIn * 0.4 && dOut[i] < maxIn * 1.8 && l > 0.22) skinRing.push(l);
    }
    const skinL = skinRing.length > 15 ? Float32Array.from(skinRing).sort()[Math.floor(skinRing.length * 0.65)] : 0.68;

    const pH = T(Ps[headIdx]), pT = T(Ps[tailIdx]);
    const bx = pT[0] - pH[0], by = pT[1] - pH[1], bl2 = Math.max(1, bx * bx + by * by);
    const p = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = bin[i] ? dIn[i] / maxIn : -dOut[i] / maxIn;
      if (s < -0.45) { p[i] = 0; continue; }
      const qx = i % W, qy = (i / W) | 0;
      // Vị trí dọc lông mày: t = 0 ở đầu mày (phẩy mềm tự nhiên kiểu bột lông mày Hàn, tránh khối vuông cứng), t = 1 ở đuôi mày (thuôn nhọn)
      const tAlong = Math.max(0, Math.min(1, ((qx - pH[0]) * bx + (qy - pH[1]) * by) / bl2));
      const headSoft = 0.22 + 0.78 * sstp(0.0, 0.30, tAlong);
      const tailShape = 0.38 + 0.62 * (1 - sstp(0.84, 1.0, tAlong));
      // Độ đậm sợi lông mày thật so với vùng da trán quanh đó
      const dark = sstp(0.03, 0.18, skinL - L[i]);
      // Trong khung mày: bám sát sợi lông mày thật + phủ bột thật khẽ dọc sống lõi giữa (tuyệt đối không tạo mảng hộp trên da trán!)
      const zone = sstp(-0.20, 0.32, s);
      const spine = sstp(0.32, 0.90, s) * 0.20 * sstp(0.08, 0.34, tAlong);
      const hair = zone * dark * 0.96;
      p[i] = Math.min(1, Math.max(hair, spine * zone) * headSoft * tailShape);
    }
    const q = guided(L, p, W, H, Math.max(1, Math.round(bwR * 0.028)), 0.0022);
    const out = rx.createImageData(W, H);
    for (let i = 0; i < n; i++) {
      const v = Math.round(Math.min(1, Math.max(0, q[i])) * 255);
      out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255;
    }
    rx.putImageData(out, 0, 0);
    browCtx.save(); browCtx.globalCompositeOperation = 'lighten'; browCtx.imageSmoothingQuality = 'high';
    browCtx.drawImage(rc, X0 * sc, Y0 * sc, (X1 - X0) * sc, (Y1 - Y0) * sc); browCtx.restore();
  }
}

// ---------- DA: bản đồ xác suất da (như "chọn vùng da" của thợ retouch chuyên nghiệp) ----------
// 1) HỌC da từ chính khuôn mặt: lấy mọi điểm trong lõi mặt (trừ mắt, mày, môi) → màu Lab (a, b) trung vị + hiệp phương sai (da bóng/da trong bóng đổ nằm dọc một trục màu),
//    cắt bỏ điểm lạc (sợi tóc, râu, bóng) rồi tính lại. Khoảng cách Mahalanobis → "giống da" kể cả khi da sáng-tối khác nhau; thiên về dễ tính với phía ĐỎ (mụn, má hồng, kích ứng cần được làm mịn).
// 2) LOẠI tóc/lông: độ lệch chuẩn độ sáng cục bộ (tóc, mi, lông mày mọc dày dao động mạnh hơn da nhiều) + cổng độ sáng.
// 3) VỊ TRÍ: trong bầu mặt = chắc là da (chỉ cần màu không quá lạ); cổ/ngực dưới cằm = da (dễ vừa); xa mặt (tay, vai) = chỉ nhận khi màu rất khớp và mịn.
// 4) Lọc dẫn hướng theo độ sáng ảnh → mép vùng da bám đúng mép thật (viền tóc, cổ áo), không loang, không răng cưa.
// Trả về Uint8Array(w*h) (0..255) hoặc null nếu không học được màu da.
function skinMap(faces, src, w, h, sc, df, dp, cw, ch) {
  const t = document.createElement('canvas'); t.width = w; t.height = h;
  const tx = t.getContext('2d', { willReadFrequently: true }); tx.imageSmoothingQuality = 'high'; tx.drawImage(src, 0, 0, w, h);
  const rgb = tx.getImageData(0, 0, w, h).data, n = w * h;
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const r = SRGB_LIN[rgb[k]], g = SRGB_LIN[rgb[k + 1]], b = SRGB_LIN[rgb[k + 2]];
    const fx = labF((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), fy = labF(0.2126 * r + 0.7152 * g + 0.0722 * b), fz = labF((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    L[i] = 116 * fy - 16; A[i] = 500 * (fx - fy); B[i] = 200 * (fy - fz);
  }
  const out = new Float32Array(n); let learned = 0;
  const sstp = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (const f of faces) {
    const P = f.map(([x, y]) => [x * cw * sc, y * ch * sc]), Fw = dist(P[234], P[454]);
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (const q of P) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(w - 1, Math.ceil(x1)); y1 = Math.min(h - 1, Math.ceil(y1));
    // ---- học màu da từ lõi mặt ----
    const idx = [], step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 7000)));
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) { const i = y * w + x; if (df[i * 4] > 235 && dp[i * 4] < 20 && L[i] > 12) idx.push(i); }
    if (idx.length < 150) continue;
    const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };
    let keep = idx;
    let ma = med(keep.map((i) => A[i])), mb = med(keep.map((i) => B[i])), ml = med(keep.map((i) => L[i]));
    const mad = (arr, m) => 1.4826 * med(arr.map((v) => Math.abs(v - m))) + 0.5;
    const sa = mad(keep.map((i) => A[i]), ma), sb = mad(keep.map((i) => B[i]), mb), sl = mad(keep.map((i) => L[i]), ml);
    keep = keep.filter((i) => Math.abs(A[i] - ma) < 2.6 * sa && Math.abs(B[i] - mb) < 2.6 * sb && Math.abs(L[i] - ml) < 3.2 * sl);
    if (keep.length < 100) keep = idx;
    let ea = 0, eb = 0, el = 0; for (const i of keep) { ea += A[i]; eb += B[i]; el += L[i]; } ea /= keep.length; eb /= keep.length; el /= keep.length;
    let caa = 0, cbb = 0, cab = 0; for (const i of keep) { const da = A[i] - ea, db = B[i] - eb; caa += da * da; cbb += db * db; cab += da * db; }
    caa = caa / keep.length + 1.6; cbb = cbb / keep.length + 1.6; cab /= keep.length; // + sàn phương sai: ảnh da quá đều vẫn có độ dung sai
    const det = caa * cbb - cab * cab, iaa = cbb / det, ibb = caa / det, iab = -cab / det;
    // ---- kết cấu da mẫu: độ lệch chuẩn độ sáng cục bộ ở cỡ lỗ chân lông ----
    const tr = Math.max(1, Math.round(Fw * 0.009)), mL = boxMean(L, w, h, tr), L2 = new Float32Array(n); for (let i = 0; i < n; i++) L2[i] = L[i] * L[i];
    const mL2 = boxMean(L2, w, h, tr), sd = new Float32Array(n); for (let i = 0; i < n; i++) sd[i] = Math.sqrt(Math.max(0, mL2[i] - mL[i] * mL[i]));
    const sdRef = Math.max(0.8, med(keep.map((i) => sd[i])));
    let Ls = Float32Array.from(keep.map((i) => L[i])).sort(); const lLo = Ls[Math.floor(Ls.length * 0.04)], lHi = Ls[Math.floor(Ls.length * 0.97)];
    // ---- vị trí: cổ/ngực = hình thang đi xuống từ cằm theo trục mặt ----
    const nk = document.createElement('canvas'); nk.width = w; nk.height = h; const nx = nk.getContext('2d', { willReadFrequently: true });
    nx.fillStyle = '#000'; nx.fillRect(0, 0, w, h);
    { const dv = [P[152][0] - P[10][0], P[152][1] - P[10][1]], dl = Math.hypot(...dv) || 1, ux = dv[0] / dl, uy = dv[1] / dl, vx = -uy, vy = ux; // xuống · ngang
      const ch0 = P[152], pt = (a, b) => [ch0[0] + ux * a * Fw + vx * b * Fw, ch0[1] + uy * a * Fw + vy * b * Fw];
      nx.fillStyle = '#fff'; nx.beginPath(); [P[58], P[172], P[136], P[150], P[149], P[176], P[148], P[152], P[377], P[400], P[378], P[379], P[365], P[397], P[288]].forEach((q, k) => (k ? nx.lineTo(q[0], q[1]) : nx.moveTo(q[0], q[1])));
      for (const [a, b] of [[0.2, 0.5], [0.9, 0.62], [1.7, 0.95], [1.7, -0.95], [0.9, -0.62], [0.2, -0.5]]) nx.lineTo(...pt(a, b)); nx.closePath(); nx.fill(); }
    soften(nk, Math.max(2, Math.round(Fw / 45)));
    const nd = nx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, da = A[i] - ea, db = B[i] - eb;
      const daa = da > 0 ? da * 0.62 : da; // phía đỏ dễ tính (mụn, ửng đỏ)
      const d2 = daa * daa * iaa + db * db * ibb + 2 * daa * db * iab, d = Math.sqrt(Math.max(0, d2));
      const lik = 1 - sstp(1.9, 3.9, d), wide = 1 - sstp(4.2, 8.5, d); // lik = khớp chặt (xa mặt) · wide = dễ tính (trong mặt)
      const lg = sstp(Math.max(6, lLo * 0.35), Math.max(14, lLo * 0.75), L[i]) ; // bóng đổ vẫn là da; đen kịt (tóc, khoang miệng) thì không
      const tex = 1 - sstp(2.2, 5.2, sd[i] / sdRef);
      const inF = df[i * 4] / 255, neck = nd[i * 4] / 255 * 0.8;
      const prior = Math.max(inF, neck);
      const inside = prior * (0.12 + 0.88 * wide) * lg * (1 - (1 - tex) * (1 - prior * 0.9) * 0.9);
      const outside = (1 - prior) * lik * tex * lg * 0.92;
      const v = Math.min(1, inside + outside);
      if (v > out[i]) out[i] = v;
    }
    learned++;
  }
  if (!learned) return null;
  const G = new Float32Array(n); for (let i = 0; i < n; i++) G[i] = L[i] / 100;
  const Fmax = Math.max(...faces.map((f) => Math.hypot((f[454][0] - f[234][0]) * cw * sc, (f[454][1] - f[234][1]) * ch * sc)));
  const q = guided(G, out, w, h, Math.max(2, Math.round(Fmax * 0.016)), 0.0009);
  const res = new Uint8Array(n); for (let i = 0; i < n; i++) res[i] = Math.round(Math.min(1, Math.max(0, q[i])) * 255);
  return res;
}

// ---------- NỔI KHỐI 3D THEO ÁNH SÁNG & PHẤN KHỐI THẬT (Portrait Volumes Pro) ----------
// Đọc trực tiếp bản đồ sáng-tối mảng rộng (30–140px) trên ĐÚNG vùng da thật của khuôn mặt bằng tích chập chuẩn hoá (loại sạch tóc, mắt, mi, môi & phụ kiện/sticker),
// kích đúng chỗ đèn & MUA đã đánh sáng/tối sẵn + bảo vệ tuyệt đối quầng thâm dưới mắt và rãnh cười để mặt nổi khối 3D tự nhiên mà không rập khuôn!
function drawPortraitVolumes(src, f, cw, ch, sc, volHiCtx, volShCtx) {
  const Ps = f.map(([x, y]) => [x * cw, y * ch]);
  const FwSrc = dist(Ps[234], Ps[454]);
  if (FwSrc < 24) return;
  const xs = FACE_OVAL.map((i) => Ps[i][0]), ys = FACE_OVAL.map((i) => Ps[i][1]);
  const pad = FwSrc * 0.12;
  const X0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), Y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
  const X1 = Math.min(cw, Math.ceil(Math.max(...xs) + pad)), Y1 = Math.min(ch, Math.ceil(Math.max(...ys) + pad));
  if (X1 - X0 < 16 || Y1 - Y0 < 16) return;

  const k = Math.min(1, 180 / FwSrc);
  const W = Math.max(16, Math.round((X1 - X0) * k)), H = Math.max(16, Math.round((Y1 - Y0) * k)), n = W * H;
  const FwR = FwSrc * k;
  const T = (q) => [(q[0] - X0) * k, (q[1] - Y0) * k];
  const P = Ps.map(T);
  const L2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const sstp = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

  // 1) Lấy ảnh vùng mặt & quy đổi Lab + độ sáng tuyến tính
  const ic = document.createElement('canvas'); ic.width = W; ic.height = H;
  const ix = ic.getContext('2d', { willReadFrequently: true });
  ix.imageSmoothingQuality = 'high'; ix.drawImage(src, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, W, H);
  const px = ix.getImageData(0, 0, W, H).data;
  const L01 = new Float32Array(n), Llab = new Float32Array(n), Alab = new Float32Array(n), Blab = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = SRGB_LIN[px[j]], g = SRGB_LIN[px[j + 1]], b = SRGB_LIN[px[j + 2]];
    const fx = labF((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
    const fy = labF(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const fz = labF((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    Llab[i] = 116 * fy - 16; Alab[i] = 500 * (fx - fy); Blab[i] = 200 * (fy - fz);
    L01[i] = (0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]) / 255;
  }

  // 2) Khung bầu mặt sạch (trừ trọn ổ mắt + mí trên + chân mày + môi) để học màu da thật và loại sạch phấn mắt, tóc đen, sticker/phụ kiện
  const ORBIT_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 55, 107, 66, 105, 63, 70, 46];
  const ORBIT_L = [362, 382, 381, 380, 374, 373, 390, 249, 263, 276, 300, 293, 334, 296, 336, 285];
  const [fmC, fm] = mk(W, H);
  fm.fillStyle = '#fff'; fm.beginPath(); path(fm, P, FACE_OVAL); fm.fill();
  fm.fillStyle = fm.strokeStyle = '#000'; fm.lineWidth = Math.max(2, FwR * 0.032); fm.lineJoin = 'round';
  for (const loop of [ORBIT_R, ORBIT_L, EYE_R, EYE_L, BROW_R, BROW_L, LIPS_OUT]) { fm.beginPath(); path(fm, P, loop); fm.fill(); fm.stroke(); }
  soften(fmC, Math.max(2, Math.round(FwR * 0.020)));
  const fmd = fm.getImageData(0, 0, W, H).data;

  const sA = [], sB = [], sL = [];
  for (let i = 0; i < n; i += 2) {
    if (fmd[i * 4] > 210 && Llab[i] > 24 && Llab[i] < 96) { sA.push(Alab[i]); sB.push(Blab[i]); sL.push(Llab[i]); }
  }
  if (sA.length < 40) return;
  const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };
  const medA = med(sA), medB = med(sB), medL = med(sL);
  const madA = Math.max(2.2, 1.4826 * med(sA.map((v) => Math.abs(v - medA))));
  const madB = Math.max(2.2, 1.4826 * med(sB.map((v) => Math.abs(v - medB))));

  // Loại sợi tóc mái (kể cả tóc nâu trùng tông ấm da) bằng độ biến thiên cục bộ + ngưỡng sáng tương đối so với da mặt
  const rTex = Math.max(1, Math.round(FwR * 0.011));
  const mL1 = boxMean(L01, W, H, rTex);
  const L01Sq = new Float32Array(n); for (let i = 0; i < n; i++) L01Sq[i] = L01[i] * L01[i];
  const mL2 = boxMean(L01Sq, W, H, rTex);
  const sdLoc = new Float32Array(n), sSd = [];
  for (let i = 0; i < n; i++) {
    sdLoc[i] = Math.sqrt(Math.max(0, mL2[i] - mL1[i] * mL1[i]));
    if (fmd[i * 4] > 210 && Llab[i] > medL * 0.72) sSd.push(sdLoc[i]);
  }
  const sdRef = Math.max(0.014, sSd.length > 30 ? med(sSd) : 0.025);

  const Wskin = new Float32Array(n), Lweighted = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const inM = fmd[i * 4] / 255;
    if (inM < 0.02) continue;
    const da = (Alab[i] - medA) / (madA * 2.4);
    const db = (Blab[i] - medB) / (madB * 2.4);
    const colOk = 1 - sstp(1.05, 2.30, Math.hypot(da, db));
    const lumOk = sstp(Math.max(18, medL * 0.44), Math.max(34, medL * 0.70), Llab[i]);
    const texOk = 1 - sstp(2.1, 4.3, sdLoc[i] / sdRef);
    const w0 = inM * colOk * lumOk * texOk;
    Wskin[i] = w0;
    Lweighted[i] = L01[i] * w0;
  }

  // 3) Tích chập chuẩn hoá 2 tầng (bỏ hoàn toàn tóc/mi/phấn mắt/sticker -> KHÔNG quầng giả, KHÔNG nổi lại hạt da/mụn!)
  const normBlur2 = (r) => {
    const num = boxMean(boxMean(Lweighted, W, H, r), W, H, r);
    const den = boxMean(boxMean(Wskin, W, H, r), W, H, r);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = den[i] > 0.035 ? num[i] / den[i] : -1;
    return out;
  };
  const rMid = Math.max(3, Math.round(FwR * 0.042)); // mảng khối 3D (sống mũi, thành mũi, đỉnh gò má, hõm má, trán, cằm)
  const rEnv = Math.max(10, Math.round(FwR * 0.19)); // nền sáng rộng xung quanh mặt
  const Lmid = normBlur2(rMid), Lenv = normBlur2(rEnv);

  const validL = [];
  for (let i = 0; i < n; i++) if (Wskin[i] > 0.50 && Lmid[i] >= 0) validL.push(Lmid[i]);
  if (validL.length < 40) return;
  const Lface = med(validL);
  const Lmad = Math.max(0.016, 1.4826 * med(validL.map((v) => Math.abs(v - Lface))));
  const normScale = Math.max(0.028, Math.min(0.082, Lmad * 1.75));

  // 4) Lớp bảo vệ & tăng cường giải phẫu chuẩn Beauty (luôn thuận sáng thật, không bao giờ rập khuôn ngược đèn):
  //    - CẤM làm tối ổ mắt/mí trên, quầng thâm dưới mắt & rãnh cười (giữ mẫu trẻ trung, sạch phấn mắt!)
  //    - Tăng cường nhẹ các mặt phẳng khối MUA (tam giác trán, sống mũi, gò má sáng, cằm / 2 thành mũi, hõm má, hàm, thái dương) CHỈ KHI thuận chiều sáng thật
  const up = [P[168][0] - P[4][0], P[168][1] - P[4][1]], ul = Math.hypot(...up) || 1, ux = up[0] / ul, uy = up[1] / ul;
  const dR = dist(P[1], P[234]), dL = dist(P[1], P[454]);
  const vR = sstp(0.30, 0.44, dR / (dR + dL)), vL = sstp(0.30, 0.44, dL / (dR + dL)), vM = Math.min(vR, vL) * 0.6 + 0.4;
  const softBlob = (ctx, pt, r, rgba) => {
    const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r);
    g.addColorStop(0, rgba); g.addColorStop(0.58, rgba.replace(/[\d.]+\)$/, (m) => (parseFloat(m) * 0.45).toFixed(2) + ')'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(pt[0] - r, pt[1] - r, 2 * r, 2 * r);
  };
  const strokeMask = (ctx, ids, width, color, dyOff = 0) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ids.forEach((id, j) => {
      const q = [P[id][0] - ux * dyOff, P[id][1] - uy * dyOff];
      j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
    });
    ctx.stroke();
  };
  const spraySeg = (ctx, a, b, rad, alpha, steps = 6) => {
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      softBlob(ctx, L2(a, b, t), rad * (1 - 0.30 * Math.abs(t - 0.5) * 2), `rgba(255,255,255,${alpha.toFixed(2)})`);
    }
  };

  // Bản đồ cho phép TỐI (allowSh): mặc định 1.0 trên da mặt, trừ sạch ổ mắt/mí trên, quầng thâm mắt, rãnh cười, vùng nhân trung/môi & sống mũi-ấn đường
  const [shGC, shG] = mk(W, H);
  shG.fillStyle = '#fff'; shG.fillRect(0, 0, W, H);
  // Cấm hoàn toàn vùng ổ mắt + mí trên (bảo vệ phấn mắt & bầu mắt trên)
  shG.fillStyle = shG.strokeStyle = '#000'; shG.lineWidth = Math.max(2, FwR * 0.036); shG.lineJoin = 'round';
  for (const loop of [ORBIT_R, ORBIT_L]) { shG.beginPath(); path(shG, P, loop); shG.fill(); shG.stroke(); }
  // Bảo vệ quầng thâm dưới 2 mắt
  strokeMask(shG, [33, 7, 163, 144, 145, 153, 154, 155, 133], FwR * 0.088, 'rgba(0,0,0,0.96)', FwR * 0.052);
  strokeMask(shG, [263, 249, 390, 373, 374, 380, 381, 382, 362], FwR * 0.088, 'rgba(0,0,0,0.96)', FwR * 0.052);
  // Bảo vệ ấn đường giữa 2 mày + toàn bộ sống mũi & chóp mũi (không tạo vệt tối nhíu mày hay bầm sống mũi)
  strokeMask(shG, [151, 9, 168, 6, 197, 195, 5, 4], FwR * 0.068, 'rgba(0,0,0,0.94)', 0);
  // Bảo vệ chân mũi, nhân trung, viền môi trên/dưới & khóe miệng (tuyệt đối không làm tối nhân trung hay tạo bóng ria!)
  strokeMask(shG, [64, 2, 294], FwR * 0.075, 'rgba(0,0,0,0.95)', 0);
  strokeMask(shG, [2, 0], FwR * 0.090, 'rgba(0,0,0,0.96)', 0);
  strokeMask(shG, [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291], FwR * 0.082, 'rgba(0,0,0,0.95)', 0);
  strokeMask(shG, [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291], FwR * 0.072, 'rgba(0,0,0,0.92)', 0);
  softBlob(shG, P[61], FwR * 0.078, 'rgba(0,0,0,0.94)');
  softBlob(shG, P[291], FwR * 0.078, 'rgba(0,0,0,0.94)');
  // Bảo vệ 2 đường rãnh cười (từ cánh mũi xuống khóe miệng & má dưới)
  strokeMask(shG, [64, 203, 206, 216, 212], FwR * 0.088, 'rgba(0,0,0,0.95)', 0);
  strokeMask(shG, [294, 423, 426, 436, 432], FwR * 0.088, 'rgba(0,0,0,0.95)', 0);
  // Bảo vệ đỉnh cằm sáng
  softBlob(shG, L2(P[152], P[17], 0.45), FwR * 0.092, 'rgba(0,0,0,0.88)');
  soften(shGC, Math.max(2, Math.round(FwR * 0.022)));
  const shAllow = shG.getImageData(0, 0, W, H).data;

  // Bản đồ cho phép SÁNG (allowHi): mạnh nhất ở mặt phẳng trung tâm (trán, sống mũi, gò má, dưới mắt, cằm), dịu dần ra rìa hàm/tóc
  const [hiGC, hiG] = mk(W, H);
  hiG.fillStyle = 'rgb(145,145,145)'; hiG.fillRect(0, 0, W, H);
  softBlob(hiG, P[151], FwR * 0.22, 'rgba(255,255,255,0.95)'); // tam giác trán
  strokeMask(hiG, [9, 168, 6, 197, 195, 5, 4], FwR * 0.085, 'rgba(255,255,255,0.95)', 0); // sống mũi + chóp mũi
  if (vR > 0.1) softBlob(hiG, L2(P[145], P[205], 0.52), FwR * 0.16, 'rgba(255,255,255,0.92)'); // tam giác sáng dưới mắt & gò má phải
  if (vL > 0.1) softBlob(hiG, L2(P[374], P[425], 0.52), FwR * 0.16, 'rgba(255,255,255,0.92)'); // tam giác sáng dưới mắt & gò má trái
  softBlob(hiG, L2(P[152], P[17], 0.45), FwR * 0.11, 'rgba(255,255,255,0.92)'); // giữa cằm
  // Giảm sáng sát mép rìa ngoài hàm & thái dương để tránh quầng sáng quanh viền mặt/tóc
  strokeMask(hiG, [21, 54, 103, 67, 10, 297, 332, 284, 251], FwR * 0.09, 'rgba(0,0,0,0.65)', 0);
  strokeMask(hiG, [132, 58, 172, 136, 150, 149, 152, 378, 379, 365, 397, 288, 361], FwR * 0.09, 'rgba(0,0,0,0.70)', 0);
  soften(hiGC, Math.max(2, Math.round(FwR * 0.030)));
  const hiAllow = hiG.getImageData(0, 0, W, H).data;

  // Bản đồ ưu tiên mặt phẳng Beauty MUA (CHỈ cộng nhẹ khi thuận ánh sáng thật — tạo độ nổi khối chuẩn studio trên cả ảnh ánh sáng dịu!)
  const [pHC, pHx] = mk(W, H);
  // Tam giác ngược trán (rộng phía trên, thuôn về giữa hai mày)
  softBlob(pHx, L2(P[10], P[151], 0.55), FwR * 0.145, 'rgba(255,255,255,0.82)');
  softBlob(pHx, L2(P[151], P[9], 0.55), FwR * 0.095, 'rgba(255,255,255,0.78)');
  // Sống mũi & chóp mũi
  strokeMask(pHx, [168, 6, 197, 195], FwR * 0.036, `rgba(255,255,255,${(0.76 * vM).toFixed(2)})`, 0);
  softBlob(pHx, L2(P[4], P[1], 0.25), FwR * 0.044, `rgba(255,255,255,${(0.84 * vM).toFixed(2)})`);
  // 2 tam giác sáng gò má trên / dưới mắt
  if (vR > 0.1) softBlob(pHx, L2(P[118], P[205], 0.50), FwR * 0.125, `rgba(255,255,255,${(0.76 * vR).toFixed(2)})`);
  if (vL > 0.1) softBlob(pHx, L2(P[347], P[425], 0.50), FwR * 0.125, `rgba(255,255,255,${(0.76 * vL).toFixed(2)})`);
  // Đỉnh cằm
  softBlob(pHx, L2(P[152], P[17], 0.45), FwR * 0.075, 'rgba(255,255,255,0.80)');
  soften(pHC, Math.max(2, Math.round(FwR * 0.025)));
  const pHi = pHx.getImageData(0, 0, W, H).data;

  const [pSC, pSx] = mk(W, H);
  // 2 thành sống mũi (luôn giữ cả 2 bên song song kể cả khi mặt nghiêng 3/4 nhờ khoảng cách tới 2 khóe mắt trong!)
  const eR2 = dist(P[6], P[133]), eL2 = dist(P[6], P[362]), eSum2 = Math.max(1, eR2 + eL2);
  const nvR = sstp(0.14, 0.32, eR2 / eSum2), nvL = sstp(0.14, 0.32, eL2 / eSum2);
  if (nvR > 0.08) strokeMask(pSx, [193, 122, 196, 3, 51], FwR * 0.032, `rgba(255,255,255,${(0.76 * nvR).toFixed(2)})`, 0);
  if (nvL > 0.08) strokeMask(pSx, [417, 351, 419, 248, 281], FwR * 0.032, `rgba(255,255,255,${(0.76 * nvL).toFixed(2)})`, 0);
  // Hõm má xéo từ mang tai hướng về khoé miệng (dừng sớm ngoài rãnh cười)
  if (vR > 0.08) spraySeg(pSx, L2(P[234], P[93], 0.45), L2(L2(P[234], P[93], 0.45), P[61], 0.46), FwR * 0.072, 0.46 * vR, 6);
  if (vL > 0.08) spraySeg(pSx, L2(P[454], P[323], 0.45), L2(L2(P[454], P[323], 0.45), P[291], 0.46), FwR * 0.072, 0.46 * vL, 6);
  // Viền xương hàm & 2 góc thái dương
  if (vR > 0.08) strokeMask(pSx, [132, 58, 172, 136, 150], FwR * 0.068, `rgba(255,255,255,${(0.68 * vR).toFixed(2)})`, 0);
  if (vL > 0.08) strokeMask(pSx, [361, 288, 397, 365, 379], FwR * 0.068, `rgba(255,255,255,${(0.68 * vL).toFixed(2)})`, 0);
  if (vR > 0.12) strokeMask(pSx, [21, 54, 103], FwR * 0.080, `rgba(255,255,255,${(0.55 * vR).toFixed(2)})`, 0);
  if (vL > 0.12) strokeMask(pSx, [251, 284, 332], FwR * 0.080, `rgba(255,255,255,${(0.55 * vL).toFixed(2)})`, 0);
  soften(pSC, Math.max(2, Math.round(FwR * 0.025)));
  const pSh = pSx.getImageData(0, 0, W, H).data;

  // 5) Tổng hợp bản đồ Nổi khối Sáng (Dodge) & Nổi khối Tối (Burn) thuận 100% theo ánh sáng + phấn khối MUA sẵn có
  const hiArr = new Float32Array(n), shArr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ws = Wskin[i];
    if (ws < 0.02 || Lmid[i] < 0 || Lenv[i] < 0) continue;
    const delta = 0.74 * (Lmid[i] - Lenv[i]) + 0.26 * (Lmid[i] - Lface);
    const dn = delta / normScale;
    const aH = hiAllow[i * 4] / 255;
    const aS = shAllow[i * 4] / 255;
    const sH = dn > 0 ? sstp(0.03, 0.98, dn) : 0;
    const sS = dn < 0 ? sstp(0.03, 0.96, -dn) : 0;
    // Chỉ tăng cường vùng khối MUA nếu cùng chiều với ánh sáng thực tế (hiCons / shCons = 0 nếu ngược sáng!)
    const hiCons = sstp(-0.32, 0.25, dn);
    const shCons = sstp(-0.32, 0.25, -dn);
    const rawH = Math.min(1, (sH + 0.30 * (pHi[i * 4] / 255) * hiCons) * aH * ws);
    const rawS = Math.min(1, (sS + 0.32 * (pSh[i * 4] / 255) * shCons) * aS * ws);
    hiArr[i] = Math.max(0, rawH - rawS * 0.65);
    shArr[i] = Math.max(0, rawS - rawH * 0.65);
  }
  const rSm = Math.max(2, Math.round(FwR * 0.020));
  const hiSm = boxMean(hiArr, W, H, rSm), shSm = boxMean(shArr, W, H, rSm);

  const blitVol = (arr, dstCtx) => {
    const tc = document.createElement('canvas'); tc.width = W; tc.height = H;
    const tx = tc.getContext('2d'); const img = tx.createImageData(W, H);
    for (let i = 0; i < n; i++) {
      const v = Math.round(Math.min(1, Math.max(0, arr[i])) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    tx.putImageData(img, 0, 0);
    dstCtx.save(); dstCtx.globalCompositeOperation = 'lighten'; dstCtx.imageSmoothingQuality = 'high';
    dstCtx.drawImage(tc, X0 * sc, Y0 * sc, (X1 - X0) * sc, (Y1 - Y0) * sc); dstCtx.restore();
  };
  blitVol(hiSm, volHiCtx);
  blitVol(shSm, volShCtx);
}

export function buildMasks(faces, cw, ch, src = null) {
  const sc = Math.min(1, MASK_LONG / Math.max(cw, ch));
  const w = Math.max(2, Math.round(cw * sc)), h = Math.max(2, Math.round(ch * sc));
  const [lipC, lip] = mk(w, h), [teethC, teeth] = mk(w, h), [scleraC, sclera] = mk(w, h), [browC, brow] = mk(w, h), [blushC, blush] = mk(w, h), [shadowC, shadow] = mk(w, h);
  const [hlC, hl] = mk(w, h), [ctC, ct] = mk(w, h), [nsC, ns] = mk(w, h), [hnC, hn] = mk(w, h); // hl/ct = Khối 3D theo sáng thật · hn/ns = Khối sống mũi tinh tế (tùy chọn)
  const [protC, prot] = mk(w, h), [faceC, faceM] = mk(w, h); let lipY = 0, lipW = 0; // prot: vùng bảo vệ khi làm mịn da (mắt, chân mày, môi) · faceM: bên trong khuôn mặt
  for (const f of faces) {
    const P = f.map(([x, y]) => [x * cw * sc, y * ch * sc]);
    const Fw = dist(P[234], P[454]);
    if (src) { const r = drawLips(src, f, cw, ch, sc, lip); lipY += r[0]; lipW += r[1]; } // môi: khung điểm mốc + màu thật của môi (xem drawLips)
    else { lip.fillStyle = '#fff'; lip.beginPath(); path(lip, P, LIPS_OUT); path(lip, P, LIPS_IN); lip.fill('evenodd'); }
    prot.fillStyle = prot.strokeStyle = '#fff'; prot.lineWidth = Fw * 0.03; prot.lineJoin = 'round'; // bảo vệ mắt, chân mày, môi (nở ra 1,5% mỗi bên)
    for (const loop of [EYE_R, EYE_L, BROW_R, BROW_L, LIPS_OUT]) { prot.beginPath(); path(prot, P, loop); prot.fill(); prot.stroke(); }
    faceM.fillStyle = '#fff'; faceM.beginPath(); path(faceM, P, FACE_OVAL); faceM.fill();
    teeth.fillStyle = '#fff'; teeth.beginPath(); path(teeth, P, LIPS_IN); teeth.fill();
    const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const blob = (x, pt, r, a = 0.9) => { if (a <= 0.01) return; const g = x.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(pt[0] - r, pt[1] - r, 2 * r, 2 * r); };
    const spray = (x, a, b, r, al, n = 7) => { for (let k = 0; k <= n; k++) { const t = k / n; blob(x, L(a, b, t), r * (1 - 0.35 * Math.abs(t - 0.5) * 2), al); } }; // dải phấn: dày giữa, mỏng 2 đầu
    const path2 = (x, ids, r, al) => { for (let k = 0; k < ids.length - 1; k++) spray(x, P[ids[k]], P[ids[k + 1]], r, al, 4); }; // dải theo chuỗi điểm mốc
    // mặt quay nghiêng: bên khuất giảm dần (mũi gần mép mặt bên đó)
    const dR = dist(P[1], P[234]), dL = dist(P[1], P[454]), sm = (t) => Math.min(1, Math.max(0, (t - 0.32) / 0.12)), vR = sm(dR / (dR + dL)), vL = sm(dL / (dR + dL)), vM = Math.min(vR, vL) * 0.6 + 0.4;
    // hướng "lên" của khuôn mặt (từ chóp mũi lên giữa 2 mắt)
    const up = [P[168][0] - P[4][0], P[168][1] - P[4][1]], ul = Math.hypot(...up) || 1, ux = up[0] / ul, uy = up[1] / ul;
    const cl = (t) => Math.min(1, Math.max(0, t));
    const bigNose = cl((dist(P[129], P[358]) / Fw - 0.22) / 0.08);

    // 1) NỔI KHỐI 3D THEO ÁNH SÁNG & PHẤN KHỐI THẬT (Portrait Volumes Pro)
    if (src) {
      drawPortraitVolumes(src, f, cw, ch, sc, hl, ct);
    } else {
      blob(hl, P[151], Fw * 0.15, 0.65);
      blob(hl, L(P[152], P[17], 0.45), Fw * 0.07, 0.65);
      for (const [ear, mouth, v] of [[L(P[234], P[93], 0.5), P[61], vR], [L(P[454], P[323], 0.5), P[291], vL]])
        if (v > 0.05) spray(ct, ear, L(ear, mouth, 0.45), Fw * 0.06, 0.45 * v, 7);
    }

    // 2) KHỐI SỐNG MŨI 3D CHUẨN MAKEUP CHUYÊN NGHIỆP (MUA Nose Contouring):
    //    - Khối sáng (hn): dải sáng mảnh gọn CHÍNH GIỮA sống mũi (168→6→197→195) + chấm ngọc trai chóp mũi (!)
    //    - Khối tối (ns): HAI đường song song ôm đều CẢ 2 thành mũi từ hốc đầu mày xuống cánh mũi + chữ V/U nâng chóp mũi
    //    - Dùng khoảng cách khóe mắt trong tới sống mũi (eR/eL) để mặt nghiêng 3/4 vẫn giữ ĐỦ cả 2 thành sống mũi!
    const eR = dist(P[6], P[133]), eL = dist(P[6], P[362]), eSum = Math.max(1, eR + eL);
    const nVisR = cl((eR / eSum - 0.14) / 0.18), nVisL = cl((eL / eSum - 0.14) / 0.18);
    const nVisM = Math.max(0.55, Math.min(nVisR, nVisL) * 0.5 + 0.5);
    // Trục ngang của mũi (từ mắt trái sang mắt phải = theo góc nghiêng mặt)
    const rx0 = P[133][0] - P[362][0], ry0 = P[133][1] - P[362][1], rl0 = Math.hypot(rx0, ry0) || 1;
    const rx = rx0 / rl0, ry = ry0 / rl0;
    const ridgePts = [168, 6, 197, 195].map((id) => P[id]);
    const tipPt = L(P[4], P[5], 0.16);
    const strokeSmooth = (ctx, pts, width, alpha) => {
      if (alpha <= 0.01 || pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length - 1; k++) {
        const mx = (pts[k][0] + pts[k + 1][0]) * 0.5, my = (pts[k][1] + pts[k + 1][1]) * 0.5;
        ctx.quadraticCurveTo(pts[k][0], pts[k][1], mx, my);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      ctx.stroke();
      ctx.restore();
    };

    // (a) Khối SÁNG chính giữa sống mũi (mảnh gọn, thẳng trục sống mũi) + chấm sáng đầu mũi (!)
    const bridgeW = Math.max(2, Fw * 0.025);
    strokeSmooth(hn, ridgePts, bridgeW, 0.94 * nVisM);
    strokeSmooth(hn, ridgePts, bridgeW * 0.55, 0.72 * nVisM); // lõi sáng tập trung đỉnh sống mũi
    blob(hn, tipPt, Math.max(3, Fw * 0.030), 0.96 * nVisM);

    // (b) HAI đường khối TỐI song song ôm sát 2 bên thành sống mũi (từ hốc đầu chân mày → dọc thành mũi → ôm chữ U gọn chóp mũi)
    const wallSpan = Math.min(Fw * 0.072, eSum * 0.25);
    const buildWall = (browInner, eyeInner, wallIds, sideSign, vis) => {
      if (vis <= 0.05) return;
      const persp = sideSign > 0 ? Math.max(0.58, Math.min(1.12, (eR / eSum) * 2.0)) : Math.max(0.58, Math.min(1.12, (eL / eSum) * 2.0));
      const off = wallSpan * persp;
      // Điểm hốc đầu mày nối mượt chữ C vào gốc mũi (kỹ thuật MUA tạo hốc mắt sâu & sống mũi cao tự nhiên)
      const pSocket = L(P[browInner], P[wallIds[0]], 0.42);
      const pTop = L(P[wallIds[0]], [P[168][0] + rx * sideSign * off * 1.05, P[168][1] + ry * sideSign * off * 1.05], 0.55);
      const pMid1 = L(P[wallIds[1]], [P[6][0] + rx * sideSign * off * 0.92, P[6][1] + ry * sideSign * off * 0.92], 0.62);
      const pMid2 = L(P[wallIds[2]], [P[197][0] + rx * sideSign * off * 0.90, P[197][1] + ry * sideSign * off * 0.90], 0.65);
      const pLow = L(P[wallIds[3]], [P[195][0] + rx * sideSign * off * 0.94, P[195][1] + ry * sideSign * off * 0.94], 0.60);
      const pTipSide = L(P[wallIds[4]], [P[5][0] + rx * sideSign * off * 1.08, P[5][1] + ry * sideSign * off * 1.08], 0.52);
      const wallW = Math.max(2.6, Fw * 0.032 * (0.76 + 0.24 * persp));
      const wallA = Math.min(0.92, (0.72 + 0.16 * bigNose) * vis);
      // Đoạn nối hốc đầu chân mày (tán rất mềm để hòa vào hốc mắt tự nhiên, không tạo vệt đậm sắc)
      strokeSmooth(ns, [pSocket, pTop, pMid1], wallW * 1.15, wallA * 0.36);
      // Thân thành sống mũi thẳng song song (tán phấn mềm 2 lớp: viền rộng êm + lõi mảnh rõ trục)
      strokeSmooth(ns, [pTop, pMid1, pMid2, pLow, pTipSide], wallW * 1.32, wallA * 0.44);
      strokeSmooth(ns, [pTop, pMid1, pMid2, pLow, pTipSide], wallW * 0.78, wallA * 0.68);
      // Khối chữ U nhẹ ôm sát bờ dưới chóp mũi & cánh mũi (thu gọn đầu mũi, tuyệt đối không lem xuống nhân trung!)
      const wingPt = L(P[wallIds[5]], P[2], 0.22);
      strokeSmooth(ns, [pTipSide, wingPt], wallW * 0.92, wallA * 0.42);
    };
    buildWall(55, 133, [193, 122, 196, 3, 45, 64], 1, nVisR);
    buildWall(285, 362, [417, 351, 419, 248, 275, 294], -1, nVisL);
    // Nếp nhấn thật khẽ ngay trên đầu chóp mũi (supratip break) giúp chóp mũi bay cao kiểu Hàn
    blob(ns, L(P[195], P[5], 0.62), Math.max(2, Fw * 0.017), 0.34 * nVisM);
    // Bóng chữ V tinh tế ngay dưới đáy chóp mũi (giữ gọn sát chóp, tách khỏi nhân trung)
    blob(ns, L(P[4], P[2], 0.62), Math.max(2.2, Fw * 0.022), 0.42 * nVisM);
    // Cắt sạch tròng mắt khỏi mặt nạ khối mũi
    ns.fillStyle = '#000';
    for (const loop of [EYE_R, EYE_L]) { ns.beginPath(); path(ns, P, loop); ns.fill(); }
    for (const [eye, iris] of [[EYE_R, 468], [EYE_L, 473]]) {
      sclera.fillStyle = '#fff'; sclera.beginPath(); path(sclera, P, eye); sclera.fill();
      const r = (dist(P[iris], P[iris + 1]) + dist(P[iris], P[iris + 2]) + dist(P[iris], P[iris + 3]) + dist(P[iris], P[iris + 4])) / 4;
      sclera.fillStyle = '#000'; sclera.beginPath(); sclera.arc(P[iris][0], P[iris][1], r * 1.15, 0, 7); sclera.fill(); // bỏ tròng đen
    }
    // Chân mày Pro: tách sợi lông mày thật bằng Guided Filter theo độ sáng ảnh (thay vì tô khối đa giác cứng)
    if (src) drawBrows(src, f, cw, ch, sc, brow);
    else { brow.fillStyle = '#fff'; [BROW_R, BROW_L].forEach((b) => { brow.beginPath(); path(brow, P, b); brow.fill(); }); }

    // Má hồng Pro: tán chéo mềm theo đỉnh gò má hướng về thái dương (draping blush tự nhiên, không tụ cục gần cánh mũi)
    for (const [apple, outer, v] of [[L(P[118], P[50], 0.45), L(P[123], P[117], 0.5), vR], [L(P[347], P[280], 0.45), L(P[352], P[346], 0.5), vL]]) {
      if (v < 0.05) continue;
      spray(blush, apple, outer, Fw * 0.135, 0.52 * v, 6);
    }

    // Phấn mắt Pro: ôm cong theo nếp mí trên + loang nhẹ đuôi mắt (cat-eye mềm) + viền dưới đuôi mắt tinh tế, trừ sạch tròng mắt & lông mày
    for (const [uIds, lIds, lid, bw, inner, outer, eye, br] of [
      [UPPER_LID_R, LOWER_LID_R, 159, 105, 133, 33, EYE_R, BROW_R],
      [UPPER_LID_L, LOWER_LID_L, 386, 334, 362, 263, EYE_L, BROW_L],
    ]) {
      const eyeW = Math.max(4, dist(P[inner], P[outer]));
      const lidGap = Math.max(3, dist(P[lid], P[bw]));
      // Dải phấn mí trên bám cong theo bờ mí, dày dần về đuôi mắt ngoài
      for (let k = 0; k < uIds.length; k++) {
        const t = k / (uIds.length - 1); // 0 = đuôi ngoài (R) hoặc đầu trong (L)
        const outW = uIds === UPPER_LID_R ? (1 - t) : t; // 1 = đuôi mắt ngoài, 0 = khóe trong
        const lift = lidGap * (0.14 + 0.16 * outW);
        const rad = Math.min(lidGap * 0.42, eyeW * (0.14 + 0.12 * outW));
        const q = P[uIds[k]];
        blob(shadow, [q[0] + ux * lift, q[1] + uy * lift], rad, 0.42 + 0.34 * outW);
      }
      // Nhấn nhẹ đuôi mí dưới (tạo chiều sâu mắt Hàn)
      for (let k = 0; k < Math.min(3, lIds.length); k++) {
        const w = 1 - k * 0.3;
        const q = P[lIds[k]];
        blob(shadow, [q[0] - ux * lidGap * 0.08, q[1] - uy * lidGap * 0.08], eyeW * 0.11, 0.24 * w);
      }
      shadow.fillStyle = '#000';
      shadow.beginPath(); path(shadow, P, eye); shadow.fill();
      shadow.beginPath(); path(shadow, P, br); shadow.fill();
    }
  }
  if (!src) { soften(hlC, 12); soften(ctC, 14); } else { soften(hlC, 4); soften(ctC, 4); }
  soften(nsC, 5); soften(hnC, 4);
  soften(teethC, 2); soften(scleraC, 2); if (!src) soften(browC, 2); soften(blushC, 6); soften(shadowC, 5); soften(protC, 3); soften(faceC, 10);
  // Cắt sạch lại vùng tròng mắt & lông mày trên lớp phấn mắt SAU khi làm mềm để phấn không bao giờ phủ mờ mắt/mi
  for (const f of faces) {
    const P = f.map(([x, y]) => [x * cw * sc, y * ch * sc]);
    shadow.fillStyle = '#000';
    for (const loop of [EYE_R, EYE_L, BROW_R, BROW_L]) { shadow.beginPath(); path(shadow, P, loop); shadow.fill(); }
  }
  soften(shadowC, 2);
  const data = (x) => x.getImageData(0, 0, w, h).data;
  const dl = data(lip);
  const dt = data(teeth), ds = data(sclera), db = data(brow), dbl = data(blush), dsh = data(shadow), dp = data(prot), df = data(faceM);
  const dhl = data(hl), dct = data(ct), dns = data(ns), dhn = data(hn);
  const A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), C = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4);
  const skinA = src ? skinMap(faces, src, w, h, sc, df, dp, cw, ch) : null; // bản đồ da (null → dùng bầu mặt như cũ)
  for (let i = 0, n = w * h; i < n; i++) {
    const k = i * 4;
    A[k] = dl[k]; A[k + 1] = dt[k]; A[k + 2] = ds[k]; A[k + 3] = db[k];
    B[k] = dbl[k]; B[k + 1] = dsh[k]; B[k + 2] = dp[k]; B[k + 3] = skinA ? skinA[i] : df[k]; // B.b = bảo vệ, B.a = xác suất da (bản đồ da; không có thì = trong khuôn mặt)
    const inF = df[k] / 255, pr = 1 - dp[k] / 255;
    const skP = skinA ? Math.min(1, (skinA[i] / 255) * 1.15) : 1;
    C[k] = Math.round(dhl[k] * inF * pr * skP);
    C[k + 1] = Math.round(dct[k] * Math.min(1, inF * 1.45) * pr * skP);
    // Tách sạch tuyệt đối khối Sáng giữa sống mũi (N.r) & 2 đường khối Tối 2 bên thành mũi (N.g) để không bao giờ triệt tiêu nhau!
    const rawNH = dhn[k] * inF * pr * skP;
    const rawNS = dns[k] * inF * pr * skP;
    N[k] = Math.round(Math.max(0, rawNH - rawNS * 0.85));
    N[k + 1] = Math.round(Math.max(0, rawNS - rawNH * 0.90));
  }
  return { A, B, C, N, w, h, skinMap: !!skinA, lipL: lipW > 0 ? lipY / lipW : 0.45 }; // C = Portrait Volumes theo sáng thật · N = Khối sống mũi 3D riêng
}

// Màu da mẫu (Cb, Cr, thang 0..1) lấy trung vị trên má và trán của các khuôn mặt — để mặt nạ da tự thích ứng với màu da của người trong ảnh.
export function sampleSkin(canvas, faces) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true }), cb = [], cr = [];
  for (const f of faces) for (const i of [205, 425, 151, 117, 346]) {
    const x = Math.round(f[i][0] * canvas.width), y = Math.round(f[i][1] * canvas.height), r = Math.max(2, Math.round(canvas.height / 400));
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), ww = Math.min(canvas.width - x0, 2 * r + 1), hh = Math.min(canvas.height - y0, 2 * r + 1);
    if (ww < 1 || hh < 1) continue;
    const d = ctx.getImageData(x0, y0, ww, hh).data;
    for (let k = 0; k < d.length; k += 4) {
      const R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255;
      if (0.2126 * R + 0.7152 * G + 0.0722 * B < 0.15) continue; // bỏ điểm quá tối (tóc, bóng)
      cb.push(-0.169 * R - 0.331 * G + 0.5 * B + 0.5); cr.push(0.5 * R - 0.419 * G - 0.081 * B + 0.5);
    }
  }
  if (cb.length < 10) return null;
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  return [med(cb), med(cr)];
}

// ---------- chỉnh khuôn mặt tự động ----------
// Mỗi thanh = vài "điểm kéo" bám theo điểm khuôn mặt thật (hàm, cằm, khoé miệng, cánh mũi). Trường dịch chuyển là TRUNG BÌNH CÓ TRỌNG SỐ (Shepard) của các điểm kéo
// (không cộng dồn) nên mịn, không gồ ghề, và mức kéo tối đa đúng bằng mức đã định. Có "cổng" để không động tới mắt, mũi, miệng khi thon hàm.
// out: Float32Array(gw*gh*2) theo quy ước của photoeditor (ảnh ra tại u lấy từ u + d). Toạ độ lưới: x sang phải, y hướng LÊN (GL).
export const AUTO_KEYS = ['jaw', 'faceTop', 'contSm', 'chin', 'eyeBig', 'nose', 'smile', 'mouthW', 'lipT', 'lipU', 'lipD'];

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// đường hàm từ tai tới gần cằm, kèm hệ số kéo vào (lớn nhất ở góc hàm, nhỏ dần về tai và cằm)
const JAW_R = [[234, 0.0], [93, 0.3], [132, 0.65], [58, 1.0], [172, 1.0], [136, 0.85], [150, 0.6], [149, 0.4], [176, 0.22], [148, 0.1]];
const JAW_L = [[454, 0.0], [323, 0.3], [361, 0.65], [288, 1.0], [397, 1.0], [365, 0.85], [379, 0.6], [378, 0.4], [400, 0.22], [377, 0.1]];

// nửa TRÊN mặt (thái dương, gò má, tới sát trán): hệ số kéo vào, lớn nhất ở gò má
const TOP_R = [[109, 0.2], [67, 0.5], [103, 0.75], [54, 0.95], [21, 1.0], [162, 1.0], [127, 1.0], [234, 0.8], [93, 0.5], [132, 0.22], [58, 0.07]];
const TOP_L = [[338, 0.2], [297, 0.5], [332, 0.75], [284, 0.95], [251, 1.0], [389, 1.0], [356, 1.0], [454, 0.8], [323, 0.5], [361, 0.22], [288, 0.07]];
// viền mặt khép kín (theo thứ tự) + hệ số "được làm mượt": trán 0 (tóc), thái dương nhẹ, gò má → cằm đầy đủ
const OVAL = [[10, 0], [338, 0], [297, 0.15], [332, 0.4], [284, 0.7], [251, 0.9], [389, 1], [356, 1], [454, 1], [323, 1], [361, 1], [288, 1], [397, 1], [365, 1], [379, 1], [378, 1], [400, 1], [377, 1], [152, 1], [148, 1], [176, 1], [149, 1], [150, 1], [136, 1], [172, 1], [58, 1], [132, 1], [93, 1], [234, 1], [127, 1], [162, 1], [21, 0.9], [54, 0.7], [103, 0.4], [67, 0.15], [109, 0]];

export function buildAuto(faces, p, gw, gh, cw, ch, out) {
  out.fill(0);
  if (!faces.length || AUTO_KEYS.every((k) => !p[k])) return false;
  const cellPx = cw / gw;
  // trường dịch chuyển nội dung (điểm ảnh, y hướng xuống) tại q = Σ w·v / (Σ w + w0) · gate(q). hs = [[x, y, vx, vy], …] (điểm ảnh)
  const shepard = (hs, sigma, gate) => {
    const R = sigma * 3.2, w0 = 0.3;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const h of hs) { x0 = Math.min(x0, h[0]); x1 = Math.max(x1, h[0]); y0 = Math.min(y0, h[1]); y1 = Math.max(y1, h[1]); }
    const gx0 = Math.max(0, Math.floor((x0 - R) / cellPx)), gx1 = Math.min(gw - 1, Math.ceil((x1 + R) / cellPx));
    const gy0 = Math.max(0, Math.floor((1 - (y1 + R) / ch) * gh)), gy1 = Math.min(gh - 1, Math.ceil((1 - (y0 - R) / ch) * gh));
    const inv = 1 / (2 * sigma * sigma);
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const qx = ((gx + 0.5) / gw) * cw, qy = (1 - (gy + 0.5) / gh) * ch;
      let W = 0, vx = 0, vy = 0;
      for (const h of hs) { const w = Math.exp(-((qx - h[0]) ** 2 + (qy - h[1]) ** 2) * inv); W += w; vx += w * h[2]; vy += w * h[3]; }
      const g = (gate ? gate(qx, qy) : 1) / (W + w0); if (g <= 1e-4) continue;
      const i = (gy * gw + gx) * 2;
      out[i] -= (vx * g) / cw; out[i + 1] -= (-vy * g) / ch; // nội dung dời (vx, vy) ⇒ ảnh ra lấy từ điểm ngược lại (uv: y hướng lên)
    }
  };
  // co (k > 0) / phình (k < 0) quanh một điểm, rìa mềm
  const radial = (px0, py0, r, k) => {
    const gx = (px0 / cw) * gw, gy = (1 - py0 / ch) * gh, rc = r / cellPx;
    const x0 = Math.max(0, Math.floor(gx - rc)), x1 = Math.min(gw - 1, Math.ceil(gx + rc)), y0 = Math.max(0, Math.floor(gy - rc)), y1 = Math.min(gh - 1, Math.ceil(gy + rc));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - gx, dy = y + 0.5 - gy, t = Math.hypot(dx, dy) / rc; if (t >= 1) continue;
      const f = (1 - t * t) * (1 - t * t), i = (y * gw + x) * 2;
      out[i] += (dx / gw) * f * k; out[i + 1] += (dy / gh) * f * k;
    }
  };
  for (const face of faces) {
    const P = face.map(([x, y]) => [x * cw, y * ch]);
    const Fh = dist(P[10], P[152]), S = Math.max(dist(P[234], P[454]), 0.72 * Fh); // bề rộng mặt (mặt quay nghiêng thì khoảng cách hai má bị co → lấy theo chiều cao)
    // trục mặt: từ trán (10) xuống cằm (152). Mọi hướng kéo tính theo trục này nên đúng cả khi đầu nghiêng / ảnh xoay
    const ux = (P[152][0] - P[10][0]) / Fh, uy = (P[152][1] - P[10][1]) / Fh;          // hướng "xuống" theo mặt
    const along = (x, y) => (x - P[10][0]) * ux + (y - P[10][1]) * uy;                   // vị trí dọc trục (0 = trán, Fh = cằm)
    const inward = (i) => { // hướng từ điểm i vuông góc vào trục giữa mặt
      const t = along(P[i][0], P[i][1]), qx = P[10][0] + ux * t - P[i][0], qy = P[10][1] + uy * t - P[i][1], n = Math.hypot(qx, qy) || 1;
      return [qx / n, qy / n];
    };
    const eyeT = along((P[33][0] + P[263][0]) / 2, (P[33][1] + P[263][1]) / 2), mouthT = along(P[17][0], P[17][1]), noseT = along(P[2][0], P[2][1]);
    // mặt quay nghiêng: bên khuất bị ép lại → kéo ít đi để không méo (vis 0..1 cho bên phải / trái của người trong ảnh)
    const dR = dist(P[1], P[234]), dL = dist(P[1], P[454]), yaw = dR / (dR + dL || 1);
    const visR = sstep(0.1, 0.32, yaw), visL = sstep(0.1, 0.32, 1 - yaw);
    if (p.jaw) { // thon hàm: kéo đường hàm vào phía trục giữa mặt (hơi nhích lên); cổng: tránh mắt/mũi/miệng và chỉ phần dưới đường mắt
      const A = 0.085 * S * p.jaw, hs = [];
      for (const [list, vis] of [[JAW_R, visR], [JAW_L, visL]]) for (const [i, k] of list) { const [dx, dy] = inward(i); hs.push([P[i][0], P[i][1], (dx - 0.12 * ux) * A * k * vis, (dy - 0.12 * uy) * A * k * vis]); }
      const core = [61, 291, 17, 0, 13, 14, 1, 129, 358, 98, 327, 33, 133, 362, 263, 159, 386, 145, 374, 168].map((i) => P[i]); // mắt, mũi, miệng: được bảo vệ
      shepard(hs, 0.12 * S, (qx, qy) => {
        let d = 1e9; for (const c of core) d = Math.min(d, Math.hypot(qx - c[0], qy - c[1]));
        return sstep(0.07 * S, 0.16 * S, d) * sstep(eyeT, eyeT + 0.16 * Fh, along(qx, qy));
      });
    }
    if (p.faceTop) { // Thon nửa TRÊN mặt (thái dương → gò má), thanh riêng cho cân với Thon mặt (nửa dưới): kéo viền vào phía trục giữa. Cổng: tránh mắt, chân mày; chỉ từ trán xuống quá mắt một chút
      const A = 0.08 * S * p.faceTop, hs = [];
      for (const [list, vis] of [[TOP_R, visR], [TOP_L, visL]]) for (const [i, k] of list) { const [dx, dy] = inward(i); hs.push([P[i][0], P[i][1], dx * A * k * vis, dy * A * k * vis]); }
      for (const i of [172, 136, 150, 149, 176, 148, 152, 400, 377, 378, 379, 365, 397]) hs.push([P[i][0], P[i][1], 0, 0]); // neo đứng yên ở hàm dưới: hết cục ở chỗ nối với nửa dưới
      const core = [33, 133, 362, 263, 159, 386, 145, 374, 168, 107, 336, 105, 334].map((i) => P[i]);
      shepard(hs, 0.16 * S, (qx, qy) => {
        let d = 1e9; for (const c of core) d = Math.min(d, Math.hypot(qx - c[0], qy - c[1]));
        return sstep(0.06 * S, 0.14 * S, d) * (1 - sstep(eyeT + 0.2 * Fh, eyeT + 0.7 * Fh, along(qx, qy)));
      });
    }
    if (p.contSm) { // làm mềm đường viền mặt: kéo từng điểm viền về đường cong trơn (gọt chỗ gấp khúc, góc cạnh, gồ ghề), không đổi độ rộng mặt nhiều
      const n = OVAL.length; let Q = OVAL.map(([i]) => [P[i][0], P[i][1]]);
      for (let it = 0; it < 12; it++) Q = Q.map((_, j) => [0.25 * Q[(j + n - 1) % n][0] + 0.5 * Q[j][0] + 0.25 * Q[(j + 1) % n][0], 0.25 * Q[(j + n - 1) % n][1] + 0.5 * Q[j][1] + 0.25 * Q[(j + 1) % n][1]]);
      const hs = [], cap = 0.06 * S;
      OVAL.forEach(([i, k], j) => {
        if (!k) return; const side = dist(P[i], P[234]) < dist(P[i], P[454]) ? visR : visL; let vx = (Q[j][0] - P[i][0]) * p.contSm * 4, vy = (Q[j][1] - P[i][1]) * p.contSm * 4; const m = Math.hypot(vx, vy); if (m > cap) { vx *= cap / m; vy *= cap / m; }
        hs.push([P[i][0], P[i][1], vx * k * side, vy * k * side]);
      });
      const core = [61, 291, 17, 0, 13, 14, 1, 129, 358, 33, 133, 362, 263, 159, 386, 145, 374].map((i) => P[i]);
      shepard(hs, 0.07 * S, (qx, qy) => {
        let d = 1e9; for (const c of core) d = Math.min(d, Math.hypot(qx - c[0], qy - c[1]));
        return sstep(0.08 * S, 0.17 * S, d);
      });
    }
    if (p.chin) { // Cằm V-line: + = gọt hàm dưới thành chữ V (mỗi điểm hàm kéo về đường thẳng góc hàm → đỉnh cằm), cằm thon nhẹ, GIỮ độ dài cằm · − = hàm tròn đầy hơn
      const s = p.chin, hs = [];
      for (const [C, list, vis] of [[132, [58, 172, 136, 150, 149, 176, 148], visR], [361, [288, 397, 365, 379, 378, 400, 377], visL]]) {
        const a = P[C], b = P[152], abx = b[0] - a[0], aby = b[1] - a[1], L2 = abx * abx + aby * aby || 1;
        list.forEach((i, n) => {
          const J = P[i], t = Math.min(1, Math.max(0, ((J[0] - a[0]) * abx + (J[1] - a[1]) * aby) / L2));
          const px = a[0] + abx * t - J[0], py = a[1] + aby * t - J[1]; // từ điểm hàm tới đường V
          const [ix, iy] = inward(i), near = n >= list.length - 2 ? 0.02 * S : 0; // 2 điểm sát cằm: gom thêm chút cho cằm thon
          hs.push([J[0], J[1], (px * 0.8 + ix * near) * s * vis, (py * 0.8 + iy * near) * s * vis]);
        });
      }
      // điểm neo đứng yên: đỉnh cằm, môi, khoé miệng, cổ dưới cằm → cằm không dài/ngắn đi, miệng không méo
      for (const i of [152, 17, 0, 14, 61, 291, 2]) hs.push([P[i][0], P[i][1], 0, 0]);
      for (const k of [-0.25, 0, 0.25]) { const nx = P[152][0] + ux * 0.22 * Fh - uy * k * S, ny = P[152][1] + uy * 0.22 * Fh + ux * k * S; hs.push([nx, ny, 0, 0]); }
      shepard(hs, 0.065 * S, (qx, qy) => sstep(noseT, noseT + 0.08 * Fh, along(qx, qy)));
    }
    if (p.eyeBig) { // mắt to: phình nhẹ quanh tâm mỗi mắt (tối đa ~1,25 lần ở tâm)
      for (const [a, b] of [[33, 133], [362, 263]]) radial((P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2, 0.16 * S, -0.2 * p.eyeBig);
    }
    if (p.nose) { // mũi thon: kéo hai cánh mũi vào + co nhẹ đầu mũi
      const s = p.nose, hs = [129, 358].map((i) => { const [dx, dy] = inward(i); return [P[i][0], P[i][1], dx * 0.03 * S * s, dy * 0.03 * S * s]; });
      shepard(hs, 0.05 * S);
      radial(P[1][0], P[1][1], 0.09 * S, 0.15 * s);
    }
    if (p.mouthW) { // miệng rộng / nhỏ: co giãn các điểm viền môi theo đường ngang miệng (khoé miệng đi xa nhất, giữa môi đứng yên)
      let ex = P[291][0] - P[61][0], ey = P[291][1] - P[61][1]; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
      const mx = (P[61][0] + P[291][0]) / 2, my = (P[61][1] + P[291][1]) / 2, vis = Math.min(visR, visL) * 0.5 + 0.5, hs = [];
      for (const i of [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 146, 91, 181, 84, 17, 314, 405, 321, 375, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 95, 88, 178, 87, 14, 317, 402, 318, 324]) {
        const t = (P[i][0] - mx) * ex + (P[i][1] - my) * ey, k = t * 0.3 * p.mouthW * vis; hs.push([P[i][0], P[i][1], ex * k, ey * k]);
      }
      for (const i of [2, 152]) hs.push([P[i][0], P[i][1], 0, 0]);
      shepard(hs, 0.055 * S);
    }
    if (p.lipT || p.lipU || p.lipD) { // độ dày môi: môi trên dịch lên / môi dưới dịch xuống (đường môi trong và khoé miệng đứng yên) → môi dày hoặc mỏng
      const su = Math.max(-1, Math.min(1, (p.lipT || 0) + (p.lipU || 0))), sd = Math.max(-1, Math.min(1, (p.lipT || 0) + (p.lipD || 0)));
      if (su) {
        const hs = [[0, 1], [37, 0.9], [267, 0.9], [39, 0.7], [269, 0.7], [40, 0.45], [270, 0.45], [185, 0.2], [409, 0.2]].map(([i, w]) => [P[i][0], P[i][1], -ux * 0.03 * S * su * w, -uy * 0.03 * S * su * w]);
        for (const i of [13, 82, 312, 61, 291, 2]) hs.push([P[i][0], P[i][1], 0, 0]);
        shepard(hs, 0.04 * S);
      }
      if (sd) {
        const hs = [[17, 1], [84, 0.9], [314, 0.9], [181, 0.75], [405, 0.75], [91, 0.5], [321, 0.5], [146, 0.2], [375, 0.2]].map(([i, w]) => [P[i][0], P[i][1], ux * 0.034 * S * sd * w, uy * 0.034 * S * sd * w]);
        for (const i of [14, 87, 317, 61, 291, 152]) hs.push([P[i][0], P[i][1], 0, 0]);
        shepard(hs, 0.04 * S);
      }
    }
    if (p.smile) { // nụ cười: nâng hai khoé miệng (về phía trán) và kéo ra nhẹ
      const s = p.smile, hs = [61, 291].map((i) => { const [dx, dy] = inward(i); return [P[i][0], P[i][1], (-dx * 0.012 - ux * 0.035) * S * s, (-dy * 0.012 - uy * 0.035) * S * s]; });
      shepard(hs, 0.06 * S);
    }
  }
  return true;
}
