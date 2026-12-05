// Xoá khuyết điểm NHANH cho ảnh lớn (anh dặn 5.12: khách chỉ chờ ~10 giây).
// Kiểu "tách tần số" của dân retouch: lõi (blemish.js) chỉ chạy trên VÙNG MẶT, thu nhỏ sao cho mặt rộng ~1050px
// (và không quá ~1.6MP) → sửa phần màu/mảng (mụn đỏ, thâm, tàn nhang, đều màu). Kết quả phóng lại bằng nội suy:
// chỉ cộng PHẦN CHÊNH (bản sửa − bản gốc thu nhỏ) lên ảnh gốc đầy đủ → vân da, lỗ chân lông, sợi tóc giữ nguyên độ nét gốc.
// Đầu ra cùng khuôn với removeBlemishes (rgba + lớp a/b/p/e đủ cỡ ảnh) → phần trộn thanh kéo (photoeditor) không phải đổi.
import { removeBlemishes, blemishGlobals } from './blemish.js';

const TARGET_K = 0.55;   // k = bề ngang mặt / 1900px → mặt ~1050px: đốm mụn 2mm vẫn ~15px, đủ để dò
const MAX_PX = 1.6e6;    // trần điểm ảnh của vùng đưa vào lõi (~2.4s/MP trên máy bàn)

// thu nhỏ theo diện tích (trung bình khối) vùng [x0, y0, cw, ch] của ảnh rộng sW, chn kênh
function shrink(src, sW, x0, y0, cw, ch, chn, wl, hl, Out) {
  const out = new Out(wl * hl * chn), xs = new Int32Array(wl + 1), acc = new Float64Array(wl * chn);
  for (let x = 0; x <= wl; x++) xs[x] = Math.min(cw, Math.round((x * cw) / wl));
  for (let y = 0; y < hl; y++) {
    const ya = Math.min(ch - 1, Math.round((y * ch) / hl)), yb = Math.max(ya + 1, Math.min(ch, Math.round(((y + 1) * ch) / hl)));
    acc.fill(0);
    for (let sy = ya; sy < yb; sy++) {
      const row = ((y0 + sy) * sW + x0) * chn;
      for (let x = 0; x < wl; x++) {
        const xa = xs[x], xb = Math.max(xa + 1, xs[x + 1]), o = x * chn;
        for (let sx = xa; sx < xb; sx++) { const q = row + sx * chn; for (let c = 0; c < chn; c++) acc[o + c] += src[q + c]; }
      }
    }
    const rows = yb - ya, d = y * wl * chn;
    for (let x = 0; x < wl; x++) {
      const nn = rows * (Math.max(xs[x] + 1, xs[x + 1]) - xs[x]), o = x * chn;
      for (let c = 0; c < chn; c++) out[d + o + c] = acc[o + c] / nn;
    }
  }
  return out;
}

// hộp bao vùng cần xử lý: mặt nạ khuôn mặt (nếu có) hoặc mặt nạ da, nới thêm lề
function cropBox(W, H, mask, thr) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  if (mask) for (let y = 0; y < H; y += 2) { const r = y * W; for (let x = 0; x < W; x += 2) if (mask[r + x] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return [0, 0, W, H];
  const pad = Math.round(Math.max(W, H) * 0.03) + 16;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad + 2); y1 = Math.min(H, y1 + pad + 2);
  return [x0, y0, x1 - x0, y1 - y0];
}

// B1 (luồng chính hoặc worker): cắt vùng mặt + thu nhỏ → đầu vào cỡ nhỏ cho lõi, kèm số liệu chung của cả mặt
export function prepareFast(input) {
  const { rgba, W, H, skin, face, landmarks = [], k = 1 } = input;
  const [cx, cy, cw, ch] = cropBox(W, H, face?.fm || skin, face ? 0.02 : 0.05);
  let sc = Math.min(1, (input.targetK || TARGET_K) / k, Math.sqrt((input.maxPx || MAX_PX) / (cw * ch)));
  if (sc > 0.92) sc = 1; // gần đủ cỡ thì giữ nguyên, chỉ cắt vùng
  const wl = Math.max(16, Math.round(cw * sc)), hl = Math.max(16, Math.round(ch * sc)), sx = wl / cw, sy = hl / ch;
  const lowO = shrink(rgba, W, cx, cy, cw, ch, 4, wl, hl, Uint8ClampedArray);
  const low = {
    rgba: lowO, W: wl, H: hl, k: k * Math.sqrt(sx * sy), mun: input.mun ?? 1, nau: input.nau ?? 1, ruoi: input.ruoi ?? 0,
    skin: shrink(skin, W, cx, cy, cw, ch, 1, wl, hl, Float32Array),
    face: face ? { fm: shrink(face.fm, W, cx, cy, cw, ch, 1, wl, hl, Float32Array), prot: shrink(face.prot, W, cx, cy, cw, ch, 1, wl, hl, Float32Array) } : null,
    landmarks: landmarks.map((P) => P && P.map((p) => [(p[0] - cx) * sx, (p[1] - cy) * sy, p[2]])),
  };
  Object.assign(low, blemishGlobals(low));
  return { W, H, crop: [cx, cy, cw, ch], low };
}

// B2: chia ảnh nhỏ thành n dải (theo chiều dài hơn) có lề chồng nhau → mỗi dải chạy lõi ở một worker riêng
export function splitBands(low, n) {
  const { W, H, k } = low, alongX = W > H, len = alongX ? W : H;
  const T = Math.ceil(10 * k) + 4, M = Math.ceil(150 * k) + T + 8;   // T: dải trộn mềm; M: lề đủ cho làm mờ lớn nhất (48k ×3 lượt)
  n = Math.max(1, Math.min(n, Math.floor(len / (2 * M))));
  const out = [];
  for (let b = 0; b < n; b++) {
    const a0 = Math.round((b * len) / n), a1 = Math.round(((b + 1) * len) / n);
    const e0 = b ? Math.max(0, a0 - M) : 0, e1 = b < n - 1 ? Math.min(len, a1 + M) : len;
    const [x0, y0, w, h] = alongX ? [e0, 0, e1 - e0, H] : [0, e0, W, e1 - e0];
    const cut = (arr, chn, Ctor) => { const o = new Ctor(w * h * chn); for (let y = 0; y < h; y++) o.set(arr.subarray(((y0 + y) * W + x0) * chn, ((y0 + y) * W + x0 + w) * chn), y * w * chn); return o; };
    out.push({
      rect: [x0, y0, w, h], core: [a0, a1], alongX, T, first: b === 0, last: b === n - 1,
      input: {
        rgba: cut(low.rgba, 4, Uint8ClampedArray), W: w, H: h, k, mun: low.mun, nau: low.nau, ruoi: low.ruoi,
        skin: cut(low.skin, 1, Float32Array), face: low.face ? { fm: cut(low.face.fm, 1, Float32Array), prot: cut(low.face.prot, 1, Float32Array) } : null,
        landmarks: low.landmarks.map((P) => P && P.map((p) => [p[0] - x0, p[1] - y0, p[2]])), skinP90: low.skinP90, trustFaces: low.trustFaces,
      },
    });
  }
  return out;
}

// B3: ghép kết quả các dải về ảnh nhỏ, chỗ nối trộn tuyến tính trong ±T điểm ảnh (không lộ đường nối)
export function mergeBands(low, bands, results) {
  const { W, H } = low, n = W * H, wsum = new Float32Array(n);
  const R = new Float32Array(n * 3), A = new Float32Array(n), B = new Float32Array(n), P = new Float32Array(n), E = new Float32Array(n * 3);
  bands.forEach((bd, j) => {
    const r = results[j], [x0, y0, w, h] = bd.rect, [a0, a1] = bd.core, T = bd.T;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = bd.alongX ? x0 + x : y0 + y;
      let wt = 1;
      if (!bd.first) wt = Math.min(wt, Math.max(0, Math.min(1, (t - (a0 - T)) / (2 * T))));
      if (!bd.last) wt = Math.min(wt, Math.max(0, Math.min(1, ((a1 + T) - t) / (2 * T))));
      if (wt <= 0) continue;
      const i = (y0 + y) * W + x0 + x, s = y * w + x;
      wsum[i] += wt;
      for (let c = 0; c < 3; c++) { R[3 * i + c] += wt * r.rgba[4 * s + c]; E[3 * i + c] += wt * r.layers.e[3 * s + c]; }
      A[i] += wt * r.layers.a[s]; B[i] += wt * r.layers.b[s]; P[i] += wt * r.layers.p[s];
    }
  });
  const out = { rgba: new Uint8ClampedArray(n * 4), layers: { a: new Uint8Array(n), b: new Uint8Array(n), p: new Uint8Array(n), e: new Uint8Array(n * 3) } };
  for (let i = 0; i < n; i++) {
    const v = wsum[i] || 1;
    for (let c = 0; c < 3; c++) { out.rgba[4 * i + c] = R[3 * i + c] / v; out.layers.e[3 * i + c] = E[3 * i + c] / v + 0.5; }
    out.rgba[4 * i + 3] = 255;
    out.layers.a[i] = A[i] / v + 0.5; out.layers.b[i] = B[i] / v + 0.5; out.layers.p[i] = P[i] / v + 0.5;
  }
  out.stats = results.reduce((s, r) => ({ spots: s.spots + (r.stats?.spots || 0), brown: s.brown + (r.stats?.brown || 0), moles: s.moles + (r.stats?.moles || 0) }), { spots: 0, brown: 0, moles: 0 });
  return out;
}

// B4: phóng phần chênh (bản sửa − bản gốc nhỏ) về ảnh gốc đầy đủ; vân da gốc giữ nguyên
export function finishFast(rgba, prep, r) {
  const { W, H, crop: [cx, cy, cw, ch], low } = prep, wl = low.W, hl = low.H, sx = wl / cw, sy = hl / ch, lowO = low.rgba;
  const N = W * H, R = new Uint8ClampedArray(rgba), A = new Uint8Array(N), B = new Uint8Array(N), P = new Uint8Array(N), E = new Uint8Array(N * 3).fill(128);
  const Rl = r.rgba, L = r.layers;
  // phần chênh ở cỡ nhỏ (float) → nội suy song tuyến lên cỡ gốc
  const nl = wl * hl, dl = new Float32Array(nl * 3), ok = new Uint8Array(nl);
  for (let i = 0; i < nl; i++) {
    const q = 4 * i, a = Rl[q] - lowO[q], b = Rl[q + 1] - lowO[q + 1], c = Rl[q + 2] - lowO[q + 2];
    dl[3 * i] = a; dl[3 * i + 1] = b; dl[3 * i + 2] = c;
    ok[i] = (a || b || c || L.a[i] || L.b[i] || L.p[i] || L.e[3 * i] !== 128 || L.e[3 * i + 1] !== 128 || L.e[3 * i + 2] !== 128) ? 1 : 0;
  }
  const xi = new Int32Array(cw), xf = new Float32Array(cw);
  for (let x = 0; x < cw; x++) { const u = Math.min(wl - 1.001, Math.max(0, (x + 0.5) * sx - 0.5)); xi[x] = u | 0; xf[x] = u - (u | 0); }
  for (let y = 0; y < ch; y++) {
    const v = Math.min(hl - 1.001, Math.max(0, (y + 0.5) * sy - 0.5)), j0 = v | 0, fy = v - j0, r0 = j0 * wl, r1 = r0 + wl;
    const rowF = (cy + y) * W + cx;
    for (let x = 0; x < cw; x++) {
      const i0 = xi[x], fx = xf[x], a00 = r0 + i0, a01 = a00 + 1, a10 = r1 + i0, a11 = a10 + 1;
      if (!(ok[a00] | ok[a01] | ok[a10] | ok[a11])) continue;
      const w00 = (1 - fx) * (1 - fy), w01 = fx * (1 - fy), w10 = (1 - fx) * fy, w11 = fx * fy, i = rowF + x, q = 4 * i;
      for (let c = 0; c < 3; c++) R[q + c] = rgba[q + c] + (dl[3 * a00 + c] * w00 + dl[3 * a01 + c] * w01 + dl[3 * a10 + c] * w10 + dl[3 * a11 + c] * w11);
      A[i] = L.a[a00] * w00 + L.a[a01] * w01 + L.a[a10] * w10 + L.a[a11] * w11 + 0.5;
      B[i] = L.b[a00] * w00 + L.b[a01] * w01 + L.b[a10] * w10 + L.b[a11] * w11 + 0.5;
      P[i] = L.p[a00] * w00 + L.p[a01] * w01 + L.p[a10] * w10 + L.p[a11] * w11 + 0.5;
      for (let c = 0; c < 3; c++) E[3 * i + c] = L.e[3 * a00 + c] * w00 + L.e[3 * a01 + c] * w01 + L.e[3 * a10 + c] * w10 + L.e[3 * a11 + c] * w11 + 0.5;
    }
  }
  return { rgba: R, layers: { a: A, b: B, p: P, e: E }, stats: { ...r.stats, work: [wl, hl], crop: [cx, cy, cw, ch] } };
}

// bản chạy một luồng (worker cũ / thử trên Node): bands > 1 thì chạy lần lượt từng dải — để so với bản song song
export function removeBlemishesFast(input) {
  const prog = (f, l) => { if (input.onProgress) input.onProgress(f, l); };
  const t0 = Date.now();
  prog(0.01, 'thu vùng mặt');
  const prep = prepareFast(input), nb = input.bands || 1;
  let r;
  if (nb > 1) {
    const bands = splitBands(prep.low, nb);
    const res = bands.map((bd, j) => removeBlemishes({ ...bd.input, onProgress: (f, l) => prog(0.04 + ((j + f) / bands.length) * 0.86, l) }));
    r = mergeBands(prep.low, bands, res);
  } else r = removeBlemishes({ ...prep.low, rgba: new Uint8ClampedArray(prep.low.rgba), onProgress: (f, l) => prog(0.04 + f * 0.86, l) });
  prog(0.9, 'phóng về ảnh gốc');
  const out = finishFast(input.rgba, prep, r);
  prog(1, 'xong');
  out.stats.ms = Date.now() - t0;
  return out;
}
