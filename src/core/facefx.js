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

// Cr (độ đỏ, thang 0..1) của từng điểm ảnh trên ảnh gốc thu về cỡ mặt nạ — để vùng môi bám đúng màu môi thật
function crMap(src, w, h) {
  if (!src) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0, k = 0; i < out.length; i++, k += 4) out[i] = (0.5 * d[k] - 0.419 * d[k + 1] - 0.081 * d[k + 2]) / 255 + 0.5;
  return out;
}

export function buildMasks(faces, cw, ch, src = null) {
  const sc = Math.min(1, MASK_LONG / Math.max(cw, ch));
  const w = Math.max(2, Math.round(cw * sc)), h = Math.max(2, Math.round(ch * sc));
  const [lipC, lip] = mk(w, h), [teethC, teeth] = mk(w, h), [scleraC, sclera] = mk(w, h), [browC, brow] = mk(w, h), [blushC, blush] = mk(w, h), [shadowC, shadow] = mk(w, h);
  const [hlC, hl] = mk(w, h), [ctC, ct] = mk(w, h); // Khối sáng tối: hl = vùng bắt sáng, ct = vùng tạo khối tối
  const [protC, prot] = mk(w, h), [faceC, faceM] = mk(w, h), [bandC, band] = mk(w, h); // prot: vùng bảo vệ khi làm mịn da (mắt, chân mày, môi) · faceM: bên trong khuôn mặt
  for (const f of faces) {
    const P = f.map(([x, y]) => [x * cw * sc, y * ch * sc]);
    const Fw = dist(P[234], P[454]);
    // môi 2 lớp: lõi (gọt vào 1,2% bề rộng mặt) luôn tô; vùng tìm (nở ra 2,4%) chỉ tô chỗ có màu môi → mép son bám đúng môi thật dù điểm mặt lệch chút
    lip.fillStyle = '#fff'; lip.beginPath(); path(lip, P, LIPS_OUT); path(lip, P, LIPS_IN); lip.fill('evenodd');
    lip.strokeStyle = '#000'; lip.lineWidth = Math.max(1.2, Fw * 0.024); lip.lineJoin = 'round';
    lip.beginPath(); path(lip, P, LIPS_OUT); lip.stroke(); lip.beginPath(); path(lip, P, LIPS_IN); lip.stroke();
    band.fillStyle = band.strokeStyle = '#fff'; band.lineWidth = Math.max(2, Fw * 0.048); band.lineJoin = 'round';
    band.beginPath(); path(band, P, LIPS_OUT); band.fill(); band.stroke();
    band.fillStyle = band.strokeStyle = '#000'; band.lineWidth = Math.max(1, Fw * 0.012); band.beginPath(); path(band, P, LIPS_IN); band.fill(); band.stroke(); // không tràn vào răng
    prot.fillStyle = prot.strokeStyle = '#fff'; prot.lineWidth = Fw * 0.03; prot.lineJoin = 'round'; // bảo vệ mắt, chân mày, môi (nở ra 1,5% mỗi bên)
    for (const loop of [EYE_R, EYE_L, BROW_R, BROW_L, LIPS_OUT]) { prot.beginPath(); path(prot, P, loop); prot.fill(); prot.stroke(); }
    faceM.fillStyle = '#fff'; faceM.beginPath(); path(faceM, P, FACE_OVAL); faceM.fill();
    teeth.fillStyle = '#fff'; teeth.beginPath(); path(teeth, P, LIPS_IN); teeth.fill();
    // ---- khối sáng tối (kiểu contour + highlight của trang điểm), vẽ bằng nhiều chấm phấn mờ chồng nhau như cọ phun (không vẽ nét) ----
    const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const blob = (x, pt, r, a = 0.9) => { if (a <= 0.01) return; const g = x.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(pt[0] - r, pt[1] - r, 2 * r, 2 * r); };
    const spray = (x, a, b, r, al, n = 7) => { for (let k = 0; k <= n; k++) { const t = k / n; blob(x, L(a, b, t), r * (1 - 0.35 * Math.abs(t - 0.5) * 2), al); } }; // dải phấn: dày giữa, mỏng 2 đầu
    // mặt quay nghiêng: bên má bị khuất (mũi gần mép mặt bên đó) thì giảm dần khối của bên đó, tránh vệt sai chỗ
    const dR = dist(P[1], P[234]), dL = dist(P[1], P[454]), sm = (t) => Math.min(1, Math.max(0, (t - 0.32) / 0.12)), vR = sm(dR / (dR + dL)), vL = sm(dL / (dR + dL)), vM = Math.min(vR, vL) * 0.6 + 0.4;
    // bắt sáng
    spray(hl, P[168], P[195], Fw * 0.04, 0.5 * vM, 6);                                   // sống mũi (dừng trước chóp mũi)
    blob(hl, L(P[151], P[9], 0.25), Fw * 0.16, 0.6);                                       // giữa trán
    blob(hl, L(P[145], P[205], 0.55), Fw * 0.1, 0.7 * vR); blob(hl, L(P[374], P[425], 0.55), Fw * 0.1, 0.7 * vL); // đỉnh gò má dưới mắt
    blob(hl, L(P[152], P[17], 0.45), Fw * 0.065, 0.55);                                       // cằm
    // tạo khối tối: hõm dưới gò má (từ gần tai chéo về phía khoé miệng, dừng ở giữa má) + viền hàm
    for (const [side, mouth, eyeOut, v] of [[P[234], P[61], P[33], vR], [P[454], P[291], P[263], vL]]) {
      if (v < 0.05) continue;
      const a = L(L(side, eyeOut, 0.06), mouth, 0.04), b = L(side, mouth, 0.38);
      spray(ct, a, b, Fw * 0.065, 0.42 * v, 8);
    }
    for (const [ids, v] of [[[132, 58, 172, 136, 150], vR], [[361, 288, 397, 365, 379], vL]]) // viền hàm: chấm dọc mép hàm, nhẹ
      if (v > 0.05) for (let k = 0; k < ids.length - 1; k++) spray(ct, P[ids[k]], P[ids[k + 1]], Fw * 0.05, 0.28 * v, 3);
    blob(ct, L(P[54], P[21], 0.5), Fw * 0.09, 0.32 * vR); blob(ct, L(P[284], P[251], 0.5), Fw * 0.09, 0.32 * vL);         // thái dương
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
  soften(hlC, 12); soften(ctC, 14); // khối sáng tối: rất mềm, không có mép
  soften(teethC, 2); soften(scleraC, 2); soften(browC, 2); soften(blushC, 4); soften(shadowC, 6); soften(protC, 3); soften(faceC, 10); // môi KHÔNG làm mềm thêm: giữ mép gọn
  const data = (x) => x.getImageData(0, 0, w, h).data;
  const dl = data(lip), dband = data(band), cr = crMap(src, w, h), sk = src ? sampleSkin(src, faces) : null;
  if (cr && sk) { // vùng tìm: điểm nào đỏ hơn da rõ rệt (son, môi thật) thì tính là môi
    const lo = sk[1] + 0.012, hi = sk[1] + 0.05;
    for (let i = 0, n = w * h; i < n; i++) {
      const b = dband[i * 4]; if (!b) continue;
      const t = Math.min(1, Math.max(0, (cr[i] - lo) / (hi - lo))), v = t * t * (3 - 2 * t) * b;
      if (v > dl[i * 4]) dl[i * 4] = v;
    }
  }
  const dt = data(teeth), ds = data(sclera), db = data(brow), dbl = data(blush), dsh = data(shadow), dp = data(prot), df = data(faceM);
  const dhl = data(hl), dct = data(ct);
  const A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), C = new Uint8Array(w * h * 4);
  for (let i = 0, n = w * h; i < n; i++) {
    const k = i * 4;
    A[k] = dl[k]; A[k + 1] = dt[k]; A[k + 2] = ds[k]; A[k + 3] = db[k];
    B[k] = dbl[k]; B[k + 1] = dsh[k]; B[k + 2] = dp[k]; B[k + 3] = df[k]; // B.b = bảo vệ, B.a = trong khuôn mặt
    const inF = df[k] / 255, pr = 1 - dp[k] / 255; C[k] = dhl[k] * inF * pr; C[k + 1] = dct[k] * Math.min(1, inF * 1.6) * pr; // khối sáng tối chỉ trong mặt, tránh mắt/môi/chân mày
  }
  return { A, B, C, w, h };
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
export const AUTO_KEYS = ['jaw', 'chin', 'eyeBig', 'nose', 'smile'];

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// đường hàm từ tai tới gần cằm, kèm hệ số kéo vào (lớn nhất ở góc hàm, nhỏ dần về tai và cằm)
const JAW_R = [[234, 0.0], [93, 0.3], [132, 0.65], [58, 1.0], [172, 1.0], [136, 0.85], [150, 0.6], [149, 0.4], [176, 0.22], [148, 0.1]];
const JAW_L = [[454, 0.0], [323, 0.3], [361, 0.65], [288, 1.0], [397, 1.0], [365, 0.85], [379, 0.6], [378, 0.4], [400, 0.22], [377, 0.1]];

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
    if (p.smile) { // nụ cười: nâng hai khoé miệng (về phía trán) và kéo ra nhẹ
      const s = p.smile, hs = [61, 291].map((i) => { const [dx, dy] = inward(i); return [P[i][0], P[i][1], (-dx * 0.012 - ux * 0.035) * S * s, (-dy * 0.012 - uy * 0.035) * S * s]; });
      shepard(hs, 0.06 * S);
    }
  }
  return true;
}
