// Từ 478 điểm khuôn mặt (MediaPipe) tạo ra: (1) mặt nạ trang điểm (môi, răng, lòng trắng mắt, chân mày, má, mí mắt)
// và (2) trường biến dạng "tự động" cho các thanh Thon mặt, Cằm, Mắt to, Mũi thon, Nụ cười.
// Chỉ số điểm theo bản đồ FaceMesh chuẩn của MediaPipe.

const LIPS_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const LIPS_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]; // mắt phải của người trong ảnh
const EYE_L = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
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
  for (let i = 0; i < n; i++) {
    const s = sd[i];
    let prior = Math.max(-6, Math.min(6, s / 0.06)); if (s < -0.05) prior -= (-0.05 - s) / 0.02; // càng xa khung càng chắc không phải môi
    if (inner[i]) prior -= 1 + dInner[i] / mwR / 0.02;                     // trong lòng miệng: chắc chắn hơn nữa là không phải môi
    let llr = 0, proj = 0;
    if (conf > 0) {
      dz = Infinity; const lsk = ll(Ss, i, s, false); let best = -Infinity;
      for (const S of Ls) {
        let lr = ll(S, i, s, true), q = 0; best = Math.max(best, lr);
        let num = 0, den = 0; for (let c = 0; c < 3; c++) { const dmu = S[c][0] - Ss[c][0], w2 = WT[c] / ((S[c][1] ** 2 + Ss[c][1] ** 2) / 2); num += w2 * (F[c][i] - Ss[c][0]) * dmu; den += w2 * dmu * dmu; }
        q = den > 0 ? num / den : 0; proj = Math.max(proj, q);
      }
      llr = best - lsk - Math.max(0, dz - 3) * 1.5; // không giống màu môi nào (răng, lưỡi, khoang miệng, tóc…) → không phải môi
    }
    let lg = conf * Math.max(-6, Math.min(6, llr * 0.7)) + prior;
    const av = F[0][i]; if (av < 6 && F[2][i] > 18) lg -= (6 - av) * 0.9;   // không có sắc đỏ/hồng/nâu của môi (răng, cánh hoa, tóc, nền…) → không tô; khe tối giữa 2 môi vẫn giữ
    p[i] = 1 / (1 + Math.exp(-lg));
    G[i] = conf > 0.3 ? Math.max(-0.5, Math.min(1.5, proj)) : Lc[i] / 100; // ảnh dẫn: "độ giống môi" theo màu (hoặc độ sáng khi môi nhạt)
  }
  const q = guided(G, p, W, H, Math.max(2, Math.round(mwR * 0.018)), conf > 0.3 ? 0.012 : 0.0015);
  const out = rx.createImageData(W, H); let sY = 0, sW = 0;
  for (let i = 0; i < n; i++) { const v = Math.round(q[i] * 255); out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255; if (q[i] > 0.5) { sY += Y[i] * q[i]; sW += q[i]; } }
  rx.putImageData(out, 0, 0);
  lipCtx.save(); lipCtx.globalCompositeOperation = 'lighten'; lipCtx.imageSmoothingQuality = 'high';
  lipCtx.drawImage(rc, X0 * sc, Y0 * sc, (X1 - X0) * sc, (Y1 - Y0) * sc); lipCtx.restore();
  return [sY, sW];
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

export function buildMasks(faces, cw, ch, src = null) {
  const sc = Math.min(1, MASK_LONG / Math.max(cw, ch));
  const w = Math.max(2, Math.round(cw * sc)), h = Math.max(2, Math.round(ch * sc));
  const [lipC, lip] = mk(w, h), [teethC, teeth] = mk(w, h), [scleraC, sclera] = mk(w, h), [browC, brow] = mk(w, h), [blushC, blush] = mk(w, h), [shadowC, shadow] = mk(w, h);
  const sctx = src ? src.getContext('2d', { willReadFrequently: true }) : null; // đọc độ sáng má để biết hướng sáng
  const [hlC, hl] = mk(w, h), [ctC, ct] = mk(w, h), [nsC, ns] = mk(w, h), [hnC, hn] = mk(w, h); // ns = khối tối 2 bên sống mũi (làm mềm ít hơn để rõ nét mũi) // Khối sáng tối: hl = vùng bắt sáng, ct = vùng tạo khối tối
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
    // ---- KHỐI SÁNG TỐI theo bản đồ đánh khối chuẩn của thợ trang điểm (mỗi vùng bám đúng điểm mốc khuôn mặt) ----
    // SÁNG: sống mũi (thẳng từ giữa 2 đầu mày xuống) · đỉnh chóp mũi · giữa trán · tam giác dưới mắt (hình chữ Y ngược) · nhân trung · giữa cằm
    // TỐI : 2 bên sống mũi · hõm dưới gò má · thái dương + chân tóc 2 bên trán · viền hàm · dưới chóp mũi 2 bên cánh mũi (nhẹ)
    const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const blob = (x, pt, r, a = 0.9) => { if (a <= 0.01) return; const g = x.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(pt[0] - r, pt[1] - r, 2 * r, 2 * r); };
    const spray = (x, a, b, r, al, n = 7) => { for (let k = 0; k <= n; k++) { const t = k / n; blob(x, L(a, b, t), r * (1 - 0.35 * Math.abs(t - 0.5) * 2), al); } }; // dải phấn: dày giữa, mỏng 2 đầu
    const path2 = (x, ids, r, al) => { for (let k = 0; k < ids.length - 1; k++) spray(x, P[ids[k]], P[ids[k + 1]], r, al, 4); }; // dải theo chuỗi điểm mốc
    const poly = (x, pts, al) => { x.fillStyle = `rgba(255,255,255,${al})`; x.beginPath(); pts.forEach((q, k) => (k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); };
    const off = (q, dx, dy) => [q[0] + dx, q[1] + dy];
    // mặt quay nghiêng: bên khuất giảm dần (mũi gần mép mặt bên đó)
    const dR = dist(P[1], P[234]), dL = dist(P[1], P[454]), sm = (t) => Math.min(1, Math.max(0, (t - 0.32) / 0.12)), vR = sm(dR / (dR + dL)), vL = sm(dL / (dR + dL)), vM = Math.min(vR, vL) * 0.6 + 0.4;
    // hướng "xuống" của khuôn mặt (từ giữa 2 mắt tới chóp mũi) để đặt các dải đúng góc khi mặt nghiêng/cúi
    const up = [P[168][0] - P[4][0], P[168][1] - P[4][1]], ul = Math.hypot(...up) || 1, ux = up[0] / ul, uy = up[1] / ul; // hướng lên
    // PHÂN TÍCH (như thợ trang điểm nhìn mặt trước khi đánh khối):
    // · dáng mặt: rộng/tròn → nhấn hõm má + viền hàm; dài → tối nhẹ chân tóc giữa trán + đáy cằm · mũi to → nhấn 2 bên sống mũi
    // · hướng sáng: má nào sáng hơn → bên đó bắt sáng rõ hơn, bên tối tạo khối sâu hơn (thuận ánh sáng thật của ảnh, không "vẽ đè")
    const ratio = Fw / (dist(P[10], P[152]) || 1), cl = (t) => Math.min(1, Math.max(0, t));
    const wide = cl((ratio - 0.8) / 0.15), long = cl((0.72 - ratio) / 0.1), bigNose = cl((dist(P[129], P[358]) / Fw - 0.22) / 0.08);
    let dir = 0;
    if (sctx) { const lum = (q) => { const x0 = Math.round(q[0] / sc) - 6, y0 = Math.round(q[1] / sc) - 6; try { const d = sctx.getImageData(Math.max(0, x0), Math.max(0, y0), 13, 13).data; let t = 0; for (let k = 0; k < d.length; k += 4) t += 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; return t / (d.length / 4); } catch { return 0; } };
      const a = lum(P[205]), b = lum(P[425]); dir = Math.max(-1, Math.min(1, ((a - b) / (a + b + 1)) * 4)); }
    const hR = 1 + 0.3 * dir, hL = 1 - 0.3 * dir, cR = 1 - 0.3 * dir, cL = 1 + 0.3 * dir; // dir > 0: má phải (trái ảnh) sáng hơn
    // == MŨI (quan trọng nhất) — mặt nạ nét (hn/ns) làm mềm ít để mũi sắc, cao ==
    path2(hn, [9, 168, 6, 197, 195, 5], Fw * 0.024, 0.9 * vM);                          // sáng: sống mũi, dải hẹp thẳng từ giữa đầu mày xuống
    blob(hn, L(P[4], P[1], 0.3), Fw * 0.04, 0.95 * vM);                                   // sáng: đỉnh chóp mũi
    for (const [ids, v] of [[[193, 122, 196, 3, 51, 45], vR], [[417, 351, 419, 248, 281, 275], vL]]) // tối: 2 bên sống mũi, bám thành mũi từ đầu mày xuống cánh mũi
      if (v > 0.05) path2(ns, ids, Fw * 0.026, Math.min(0.9, 0.6 * v * (1 + 0.35 * bigNose)));
    for (const [w, v] of [[P[64], vR], [P[294], vL]]) if (v > 0.05) blob(ns, L(w, P[2], 0.25), Fw * 0.03, 0.35 * v); // tối nhẹ: hai bên dưới chóp, sát cánh mũi
    // == SÁNG khác ==
    blob(hl, P[151], Fw * 0.15, 0.7); blob(hl, L(P[151], P[9], 0.5), Fw * 0.1, 0.6);   // giữa trán (dải ngang mềm) nối xuống đầu sống mũi
    for (const [lo, li, lc, cheek, v] of [[P[33], P[133], P[145], P[205], vR], [P[263], P[362], P[374], P[425], vL]]) { // tam giác sáng dưới mắt (chữ Y ngược)
      if (v < 0.05) continue;
      const dn = Fw * 0.035; const a = off(L(lc, li, 0.55), -ux * dn, -uy * dn), b = off(L(lc, lo, 0.6), -ux * dn, -uy * dn), c3 = L(lc, cheek, 0.75);
      poly(hl, [a, b, c3], Math.min(0.95, 0.75 * v * (lo === P[33] ? hR : hL)));
      blob(hl, L(c3, lo, 0.45), Fw * 0.06, 0.45 * v * (lo === P[33] ? hR : hL)); // đỉnh gò má (nối tam giác ra phía đuôi mắt)
    }
    blob(hn, L(P[164], P[0], 0.5), Fw * 0.03, 0.65 * vM);                                  // nhân trung (trên môi trên)
    blob(hl, L(P[152], P[17], 0.45), Fw * 0.07, 0.75);                                       // giữa cằm
    // == TỐI khác ==
    for (const [ear, mouth, v] of [[L(P[234], P[93], 0.5), P[61], vR], [L(P[454], P[323], 0.5), P[291], vL]]) // hõm dưới gò má: từ trước tai chéo xuống, dừng giữa má
      if (v > 0.05) spray(ct, ear, L(ear, mouth, 0.42 + 0.1 * wide), Fw * 0.06, Math.min(0.8, 0.45 * v * (1 + 0.45 * wide) * (ear[0] < P[1][0] ? cR : cL)), 8);
    for (const [ids, v] of [[[21, 54, 103, 67], vR], [[251, 284, 332, 297], vL]]) if (v > 0.05) path2(ct, ids, Fw * 0.05, 0.32 * v * (1 + 0.3 * wide)); // thái dương + chân tóc 2 bên trán
    for (const [ids, v] of [[[132, 58, 172, 136, 150, 149], vR], [[361, 288, 397, 365, 379, 378], vL]]) if (v > 0.05) path2(ct, ids, Fw * 0.045, Math.min(0.7, 0.3 * v * (1 + 0.7 * wide))); // viền hàm (mặt tròn/rộng nhấn rõ hơn)
    if (long > 0.05) { blob(ct, L(P[10], P[151], 0.12), Fw * 0.14, 0.35 * long); blob(ct, P[152], Fw * 0.1, 0.3 * long); } // mặt dài: tối nhẹ chân tóc giữa trán + đáy cằm
    for (const [eye, iris] of [[EYE_R, 468], [EYE_L, 473]]) {
      sclera.fillStyle = '#fff'; sclera.beginPath(); path(sclera, P, eye); sclera.fill();
      const r = (dist(P[iris], P[iris + 1]) + dist(P[iris], P[iris + 2]) + dist(P[iris], P[iris + 3]) + dist(P[iris], P[iris + 4])) / 4;
      sclera.fillStyle = '#000'; sclera.beginPath(); sclera.arc(P[iris][0], P[iris][1], r * 1.2, 0, 7); sclera.fill(); // bỏ tròng đen
    }
    brow.fillStyle = '#fff'; [BROW_R, BROW_L].forEach((b) => { brow.beginPath(); path(brow, P, b); brow.fill(); });
    for (const c of [205, 425]) { // má hồng: quầng tròn mờ trên gò má
      const g = blush.createRadialGradient(P[c][0], P[c][1], 0, P[c][0], P[c][1], Fw * 0.17);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      blush.fillStyle = g; blush.fillRect(P[c][0] - Fw * 0.2, P[c][1] - Fw * 0.2, Fw * 0.4, Fw * 0.4);
    }
    for (const [lid, bw, inner, outer, eye] of [[159, 105, 133, 33, EYE_R], [386, 334, 362, 263, EYE_L]]) { // phấn mắt: elip giữa mí và chân mày, trừ phần mắt mở
      const a = P[lid], b = P[bw], ctr = [a[0] + (b[0] - a[0]) * 0.5, a[1] + (b[1] - a[1]) * 0.5];
      const rot = Math.atan2(P[outer][1] - P[inner][1], P[outer][0] - P[inner][0]);
      shadow.fillStyle = '#fff'; shadow.beginPath(); shadow.ellipse(ctr[0], ctr[1], dist(P[inner], P[outer]) * 0.62, Math.max(2, dist(a, b)) * 0.55, rot, 0, 7); shadow.fill();
      shadow.fillStyle = '#000'; shadow.beginPath(); path(shadow, P, eye); shadow.fill();
    }
  }
  soften(hlC, 12); soften(ctC, 14); soften(nsC, 5); soften(hnC, 4); // khối sáng tối: rất mềm, không có mép
  soften(teethC, 2); soften(scleraC, 2); soften(browC, 2); soften(blushC, 4); soften(shadowC, 6); soften(protC, 3); soften(faceC, 10); // môi KHÔNG làm mềm thêm: giữ mép gọn
  const data = (x) => x.getImageData(0, 0, w, h).data;
  const dl = data(lip);
  const dt = data(teeth), ds = data(sclera), db = data(brow), dbl = data(blush), dsh = data(shadow), dp = data(prot), df = data(faceM);
  const dhl = data(hl), dct = data(ct), dns = data(ns), dhn = data(hn);
  const A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), C = new Uint8Array(w * h * 4);
  const skinA = src ? skinMap(faces, src, w, h, sc, df, dp, cw, ch) : null; // bản đồ da (null → dùng bầu mặt như cũ)
  for (let i = 0, n = w * h; i < n; i++) {
    const k = i * 4;
    A[k] = dl[k]; A[k + 1] = dt[k]; A[k + 2] = ds[k]; A[k + 3] = db[k];
    B[k] = dbl[k]; B[k + 1] = dsh[k]; B[k + 2] = dp[k]; B[k + 3] = skinA ? skinA[i] : df[k]; // B.b = bảo vệ, B.a = xác suất da (bản đồ da; không có thì = trong khuôn mặt)
    const inF = df[k] / 255, pr = 1 - dp[k] / 255; C[k] = Math.max(dhl[k] * inF * pr, dhn[k] * inF); C[k + 1] = Math.max(dct[k] * Math.min(1, inF * 1.6) * pr, dns[k] * Math.min(1, inF * 1.6)); // khối sáng tối chỉ trong mặt, tránh mắt/môi/chân mày
  }
  return { A, B, C, w, h, skinMap: !!skinA, lipL: lipW > 0 ? lipY / lipW : 0.45 }; // lipL = độ sáng trung bình của môi (để tô son giữ nguyên vân, sáng tối)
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
