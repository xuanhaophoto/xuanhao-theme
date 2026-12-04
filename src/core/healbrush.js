// CỌ CHỮA kiểu Healing Brush (bước 4 lõi xoá khuyết điểm, 5.12; chép từ gu-miracle/thu-mun/co-tay/heal.js — sửa ở đây thì sửa cả bản nháp).
// LÕI CỌ TAY (bước 4, 5.12) — viết tách riêng để sau đưa thẳng vào web /chinh-anh/.
//  heal():    cọ CHỮA kiểu Healing Brush: chép nguyên hạt da (mọi cỡ chi tiết) từ chỗ da sạch gần đó, rồi khớp màu/độ sáng
//             theo VIỀN chỗ quét (lan chênh lệch từ viền vào trong bằng pull-push) → giữ lỗ chân lông, không bệt, không lệch tông.
//  restore(): cọ TRẢ GỐC: đưa lại điểm ảnh gốc theo nét cọ, mép mềm.
// px = Uint8ClampedArray RGBA cả ảnh (W×H). mask = Uint8Array cho khung (mx,my,mw,mh), 1 = chỗ quét.

const lumAt = (p, i) => 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2];

// làm mờ hộp (2 chiều, bán kính r), có thể chuẩn hoá theo trọng số
function boxBlur(src, w, h, r) {
  if (r < 1) return Float32Array.from(src);
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let s = 0; const row = y * w;
    for (let x = -r; x <= r; x++) s += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / (2 * r + 1);
      s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / (2 * r + 1);
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

// pull-push: lấp chỗ trọng số 0 bằng giá trị lan mượt từ chỗ có trọng số (như lõi Python)
export function pullPush(val, wt, w, h) {
  let full = true;
  for (let i = 0; i < wt.length; i++) if (wt[i] < 0.999) { full = false; break; }
  if (full) return val;
  if (w <= 2 || h <= 2) {
    let s = 0, n = 0;
    for (let i = 0; i < val.length; i++) { s += val[i] * wt[i]; n += wt[i]; }
    const m = n > 0 ? s / n : 0, out = new Float32Array(val.length);
    for (let i = 0; i < val.length; i++) out[i] = wt[i] * val[i] + (1 - wt[i]) * m;
    return out;
  }
  const w2 = (w + 1) >> 1, h2 = (h + 1) >> 1;
  const v2 = new Float32Array(w2 * h2), t2 = new Float32Array(w2 * h2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = (y >> 1) * w2 + (x >> 1);
    v2[j] += val[i] * wt[i]; t2[j] += wt[i];
  }
  for (let j = 0; j < v2.length; j++) { v2[j] = t2[j] > 1e-6 ? v2[j] / t2[j] : 0; t2[j] = Math.min(1, t2[j]); }
  const c = pullPush(v2, t2, w2, h2);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(h2 - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h2 - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(w2 - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w2 - 1, x0 + 1), tx = fx - x0;
      const up = (c[y0 * w2 + x0] * (1 - tx) + c[y0 * w2 + x1] * tx) * (1 - ty) + (c[y1 * w2 + x0] * (1 - tx) + c[y1 * w2 + x1] * tx) * ty;
      const i = y * w + x;
      out[i] = wt[i] * val[i] + (1 - wt[i]) * up;
    }
  }
  return out;
}

// khung làm việc quanh nét cọ
function frame(W, H, mx, my, mw, mh, padK) {
  const pad = Math.max(4, Math.round(Math.max(mw, mh) * padK));
  const x0 = Math.max(0, mx - pad), y0 = Math.max(0, my - pad);
  const x1 = Math.min(W, mx + mw + pad), y1 = Math.min(H, my + mh + pad);
  return { x0, y0, bw: x1 - x0, bh: y1 - y0, pad };
}

function placeMask(mask, mx, my, mw, mh, f) {
  const M = new Float32Array(f.bw * f.bh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    if (!mask[y * mw + x]) continue;
    const X = mx + x - f.x0, Y = my + y - f.y0;
    if (X >= 0 && Y >= 0 && X < f.bw && Y < f.bh) M[Y * f.bw + X] = 1;
  }
  return M;
}

// mép mềm: bằng 1 trong nét cọ, giảm dần ra ngoài ~feather điểm ảnh
function softEdge(M, w, h, feather) {
  const A = boxBlur(boxBlur(M, w, h, feather), w, h, feather);
  for (let i = 0; i < A.length; i++) A[i] = M[i] ? 1 : Math.min(1, A[i] * 2.2);
  return A;
}

export function restore(px, orig, W, H, mask, mx, my, mw, mh) {
  const f = frame(W, H, mx, my, mw, mh, 0.15);
  const M = placeMask(mask, mx, my, mw, mh, f);
  const A = softEdge(M, f.bw, f.bh, Math.max(1, Math.round(Math.max(mw, mh) * 0.04)));
  for (let y = 0; y < f.bh; y++) for (let x = 0; x < f.bw; x++) {
    const a = A[y * f.bw + x]; if (a <= 0) continue;
    const i = ((f.y0 + y) * W + f.x0 + x) * 4;
    for (let c = 0; c < 3; c++) px[i + c] = px[i + c] * (1 - a) + orig[i + c] * a;
  }
  return { x: f.x0, y: f.y0, w: f.bw, h: f.bh };
}

// heal(): nét dài được chia thành từng ô ~2.4R chữa lần lượt (như chấm cọ liên tiếp) → mỗi ô lấy da ở NGAY CẠNH, cùng ánh sáng;
// phần nét chưa chữa coi như "chưa biết" (không lấy làm viền, không lấy làm nguồn).
export function heal(px, W, H, mask, mx, my, mw, mh, R) {
  R = R || Math.max(mw, mh) / 2;
  const pend = Uint8Array.from(mask);
  const isPend = (X, Y) => { const x = X - mx, y = Y - my; return x >= 0 && y >= 0 && x < mw && y < mh && pend[y * mw + x] === 1; };
  const cell = Math.max(8, Math.round(2.4 * R));
  let cells = [];
  if (Math.max(mw, mh) <= 3.2 * R) cells = [[0, 0, mw, mh]];
  else {
    for (let y = 0; y < mh; y += cell) for (let x = 0; x < mw; x += cell) cells.push([x, y, Math.min(cell, mw - x), Math.min(cell, mh - y)]);
    const ax = mw >= mh ? 0 : 1; cells.sort((a, b) => a[ax] - b[ax] || a[1 - ax] - b[1 - ax]);
  }
  let box = null;
  for (const [cx, cy, cw, ch] of cells) {
    const part = new Uint8Array(cw * ch); let any = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (pend[(cy + y) * mw + cx + x]) { part[y * cw + x] = 1; any = 1; }
    if (!any) continue;
    const r = healPart(px, W, H, part, mx + cx, my + cy, cw, ch, isPend);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (part[y * cw + x]) pend[(cy + y) * mw + cx + x] = 0;
    if (!r) continue;
    box = box ? { x0: Math.min(box.x0, r.x), y0: Math.min(box.y0, r.y), x1: Math.max(box.x1, r.x + r.w), y1: Math.max(box.y1, r.y + r.h), src: r.src }
              : { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h, src: r.src };
  }
  return box && { x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0, src: box.src, n: cells.length };
}

function healPart(px, W, H, mask, mx, my, mw, mh, isPend) {
  const f = frame(W, H, mx, my, mw, mh, 0.45);
  const { x0, y0, bw, bh } = f;
  const M = placeMask(mask, mx, my, mw, mh, f);
  const n = bw * bh, U = new Uint8Array(n);                    // U = phần nét cọ khác chưa chữa → chưa biết
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (!M[y * bw + x] && isPend(x0 + x, y0 + y)) U[y * bw + x] = 1;
  const s = Math.max(mw, mh);
  const near = boxBlur(M, bw, bh, Math.max(2, Math.round(s * 0.18)));
  const ring = new Uint8Array(n), rl = [];
  for (let i = 0; i < n; i++) if (!M[i] && !U[i] && near[i] > 0.001) { ring[i] = 1; if ((i & 1) === 0) rl.push(i); }
  if (rl.length < 8) return null;

  const L = (X, Y) => lumAt(px, (Y * W + X) * 4);
  const stat = (ox, oy, sel) => {
    let c = 0, sl = 0, sl2 = 0, sg = 0, sr = 0;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (!sel[y * bw + x]) continue;
      const X = x0 + x + ox, Y = y0 + y + oy;
      if (X < 0 || Y < 0 || X >= W - 1 || Y >= H) return null;
      const i = (Y * W + X) * 4, l = lumAt(px, i);
      c++; sl += l; sl2 += l * l; sg += Math.abs(l - lumAt(px, i + 4)); sr += px[i] - px[i + 1];
    }
    if (!c) return null;
    const m = sl / c;
    return { m, sd: Math.sqrt(Math.max(0, sl2 / c - m * m)), g: sg / c, r: sr / c };
  };
  const dst = stat(0, 0, ring);
  if (!dst) return null;
  const dl = rl.map((i) => L(x0 + i % bw, y0 + (i / bw | 0)));

  // chọn chỗ lấy da: gần, không đè lên nét cọ (cả phần chưa chữa), VIỀN giống viền đích TỪNG ĐIỂM (bắt được vệt sáng, mép bóng),
  // độ sần/màu giống, bản thân sạch
  let best = null, bestScore = Infinity;
  for (const d of [1.2, 1.6, 2.2, 3.0, 4.0]) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2 + d;
      const ox = Math.round(Math.cos(a) * d * s), oy = Math.round(Math.sin(a) * d * s);
      if (x0 + ox < 0 || y0 + oy < 0 || x0 + bw + ox > W - 1 || y0 + bh + oy > H) continue;
      let hit = false;
      for (let y = 0; y < bh && !hit; y++) for (let x = 0; x < bw; x++) {
        const j = y * bw + x; if (!M[j]) continue;
        const X = x0 + x + ox, Y = y0 + y + oy;
        if (isPend(X, Y) || (X >= x0 && Y >= y0 && X < x0 + bw && Y < y0 + bh && M[(Y - y0) * bw + X - x0])) { hit = true; break; }
      }
      if (hit) continue;
      const src = stat(ox, oy, M), srcRing = stat(ox, oy, ring);
      if (!src || !srcRing) continue;
      let e = 0;
      for (let q = 0; q < rl.length; q++) {
        const i = rl[q], v = (dl[q] - dst.m) - (L(x0 + i % bw + ox, y0 + (i / bw | 0) + oy) - srcRing.m); e += v * v;
      }
      e = Math.sqrt(e / rl.length);
      let bad = 0, c = 0;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        if (!M[y * bw + x]) continue;
        const i = ((y0 + y + oy) * W + x0 + x + ox) * 4; c++;
        if (lumAt(px, i) < srcRing.m - 2.5 * srcRing.sd - 3 || px[i] - px[i + 1] > srcRing.r + 18) bad++;
      }
      const sc = 2 * e / (dst.sd + 3) + 0.5 * Math.abs(srcRing.m - dst.m) / (dst.sd + 3)
        + Math.abs(src.m - srcRing.m) / (srcRing.sd + 3)                          // bên trong nguồn phẳng như viền của nó (không vệt bóng/mép)
        + 1.5 * Math.abs(src.g - dst.g) / (dst.g + 0.5) + Math.abs(src.r - dst.r) / 12 + 12 * bad / c + 0.08 * d;
      if (sc < bestScore) { bestScore = sc; best = { ox, oy }; }
    }
  }
  if (!best) return null;

  // chênh lệch đích − nguồn, chỉ lấy ở chỗ biết (ngoài nét cọ), làm mượt nhẹ để hạt da không lọt vào phần màu; rồi lan vào trong
  const wt = new Float32Array(n);
  for (let i = 0; i < n; i++) wt[i] = M[i] || U[i] ? 0 : 1;
  const out = [];
  for (let c = 0; c < 3; c++) {
    const D = new Float32Array(n);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const j = y * bw + x; if (!wt[j]) continue;
      const i = ((y0 + y) * W + x0 + x) * 4, k = ((y0 + y + best.oy) * W + x0 + x + best.ox) * 4;
      D[j] = px[i + c] - px[k + c];
    }
    const r = Math.max(1, Math.round(s * 0.04));
    const Dw = boxBlur(D, bw, bh, r), Ww = boxBlur(wt, bw, bh, r);
    for (let i = 0; i < n; i++) Dw[i] = Ww[i] > 1e-4 ? Dw[i] / Ww[i] : 0;
    out.push(pullPush(Dw, Ww.map((v, i) => (wt[i] ? 1 : 0)), bw, bh));
  }
  const A = softEdge(M, bw, bh, Math.max(1, Math.round(s * 0.06)));
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const j = y * bw + x, a = A[j]; if (a <= 0) continue;
    const i = ((y0 + y) * W + x0 + x) * 4, k = ((y0 + y + best.oy) * W + x0 + x + best.ox) * 4;
    for (let c = 0; c < 3; c++) px[i + c] = px[i + c] * (1 - a) + (px[k + c] + out[c][j]) * a;
  }
  return { x: x0, y: y0, w: bw, h: bh, src: best };
}

// Chấm cọ tròn tại (cx, cy) bán kính r (điểm ảnh) trên ImageData → [x0, y0, x1, y1] vùng đã đổi hoặc null
export function healDot(img, cx, cy, r) {
  r = Math.max(2, r); const R = Math.ceil(r), mw = 2 * R + 1, mask = new Uint8Array(mw * mw);
  for (let y = 0; y < mw; y++) for (let x = 0; x < mw; x++) mask[y * mw + x] = (x - R) ** 2 + (y - R) ** 2 <= r * r ? 1 : 0;
  const mx = Math.round(cx) - R, my = Math.round(cy) - R;
  const b = heal(img.data, img.width, img.height, mask, mx, my, mw, mw, r);
  return b ? [b.x, b.y, b.x + b.w - 1, b.y + b.h - 1] : null;
}
