// LÕI XOÁ KHUYẾT ĐIỂM — chép 1:1 từ gu-miracle/thu-mun/retouch.py (bản nháp 8d, 5.12) + vung.py, sang JS thuần.
// Không DOM, không import → chạy được trong Web Worker và trong Node (thu-js.mjs đo độ khớp với bản Python).
// Các bước: vùng da → dò đốm + luật xét → nốt ruồi → tách đốm nâu → đắp da (pull-push, giữ gợn 5–16k, hạt 'own', mượn hạt cho lõi mụn)
//           → lớp sắc tố (tàn nhang) → đều màu YCbCr → vùng cấm → kết quả.
// KHÁC bản Python: bỏ các vùng khoanh tay theo tên ảnh (anh1/anh4, khi không nhận được mặt) — web phải chạy chung cho mọi ảnh.
// Tách vùng tóc/da (vung.build): truyền seg = { hair, skinA, skinB } (3 kênh R,G,B của -tach.png, 0..1) để lõi tự dựng skin_ok y như vung.py,
//   hoặc truyền thẳng skinOk (0..1). Không có cả hai → skin_ok = 1 khắp nơi (chế độ web hiện tại); vùng cấm theo mốc mặt + nét tối vẫn dựng.
//   Khi không có seg, trung vị độ sáng da để kiểm mốc mắt (trust) lấy theo mặt nạ da của bước 1 thay cho kênh da của model.
// landmarks: mảng các mặt, mỗi mặt 478 điểm [x, y] tính bằng ĐIỂM ẢNH (đúng định dạng -moc.json). _dbg (tuỳ chọn, chỉ để đo): object nhận các lớp trung gian.

const f32 = Math.fround;

// ---------- công cụ chung ----------
function roundHE(x) {                      // làm tròn kiểu numpy (nửa → số chẵn)
  const r = Math.round(x);
  if (Math.abs(x % 1) === 0.5) return 2 * Math.round(x / 2);
  return r;
}
function blurRadius(s) { return Math.max(1, roundHE((Math.sqrt(4 * s * s + 1) - 1) / 2)); }

// hộp trượt theo trục dọc (axis 0), mép kẹp như np.pad mode='edge'. Hai tổng cộng dồn float64 (đầu/đuôi cửa sổ) cộng theo đúng
// thứ tự np.cumsum → hiệu (c[i+2r+1] - c[i]) giống numpy từng bit, và không bao giờ âm với dữ liệu không âm.
function boxV(src, dst, w, h, r, lead, lag) {
  const d = 2 * r + 1, hm = h - 1;
  lead.fill(0, 0, w); lag.fill(0, 0, w);
  for (let p = 0; p <= 2 * r; p++) {                 // lead = c[2r]
    const o = Math.min(hm, Math.max(0, p - r - 1)) * w;
    for (let x = 0; x < w; x++) lead[x] += src[o + x];
  }
  for (let y = 0; y < h; y++) {
    const oa = Math.min(hm, y + r) * w, os = Math.min(hm, Math.max(0, y - r - 1)) * w, o = y * w;
    for (let x = 0; x < w; x++) { lead[x] += src[oa + x]; lag[x] += src[os + x]; dst[o + x] = (lead[x] - lag[x]) / d; }
  }
}
// hộp trượt theo trục ngang (axis 1), cùng cách
function boxH(src, dst, w, h, r) {
  const d = 2 * r + 1, wm = w - 1;
  // giữa hàng (r+1 ≤ x < w−r) không cần kẹp mép → vòng riêng không Math.min/max; cùng thứ tự cộng nên kết quả y hệt từng bit
  const xa = Math.min(w, r + 1), xb = Math.max(xa, w - r);
  let y = 0;
  // 4 hàng chạy xen kẽ: 4 chuỗi cộng dồn độc lập → CPU không phải chờ từng phép cộng (mỗi hàng vẫn cộng đúng thứ tự cũ)
  for (; y + 4 <= h && xb > xa; y += 4) {
    const o0 = y * w, o1 = o0 + w, o2 = o1 + w, o3 = o2 + w;
    let l0 = 0, l1 = 0, l2 = 0, l3 = 0, g0 = 0, g1 = 0, g2 = 0, g3 = 0, x = 0;
    for (let p = 0; p <= 2 * r; p++) { const c = Math.min(wm, Math.max(0, p - r - 1)); l0 += src[o0 + c]; l1 += src[o1 + c]; l2 += src[o2 + c]; l3 += src[o3 + c]; }
    for (; x < xa; x++) {
      const a = Math.min(wm, x + r), b = Math.max(0, x - r - 1);
      l0 += src[o0 + a]; g0 += src[o0 + b]; dst[o0 + x] = (l0 - g0) / d;
      l1 += src[o1 + a]; g1 += src[o1 + b]; dst[o1 + x] = (l1 - g1) / d;
      l2 += src[o2 + a]; g2 += src[o2 + b]; dst[o2 + x] = (l2 - g2) / d;
      l3 += src[o3 + a]; g3 += src[o3 + b]; dst[o3 + x] = (l3 - g3) / d;
    }
    for (; x < xb; x++) {
      const a = x + r, b = x - r - 1;
      l0 += src[o0 + a]; g0 += src[o0 + b]; dst[o0 + x] = (l0 - g0) / d;
      l1 += src[o1 + a]; g1 += src[o1 + b]; dst[o1 + x] = (l1 - g1) / d;
      l2 += src[o2 + a]; g2 += src[o2 + b]; dst[o2 + x] = (l2 - g2) / d;
      l3 += src[o3 + a]; g3 += src[o3 + b]; dst[o3 + x] = (l3 - g3) / d;
    }
    for (; x < w; x++) {
      const a = Math.min(wm, x + r), b = Math.min(wm, Math.max(0, x - r - 1));
      l0 += src[o0 + a]; g0 += src[o0 + b]; dst[o0 + x] = (l0 - g0) / d;
      l1 += src[o1 + a]; g1 += src[o1 + b]; dst[o1 + x] = (l1 - g1) / d;
      l2 += src[o2 + a]; g2 += src[o2 + b]; dst[o2 + x] = (l2 - g2) / d;
      l3 += src[o3 + a]; g3 += src[o3 + b]; dst[o3 + x] = (l3 - g3) / d;
    }
  }
  for (; y < h; y++) {
    const o = y * w;
    let lead = 0, lag = 0, x = 0;
    for (let p = 0; p <= 2 * r; p++) lead += src[o + Math.min(wm, Math.max(0, p - r - 1))];
    for (; x < xa; x++) { lead += src[o + Math.min(wm, x + r)]; lag += src[o + Math.max(0, x - r - 1)]; dst[o + x] = (lead - lag) / d; }
    for (let i = o + x; x < xb; x++, i++) { lead += src[i + r]; lag += src[i - r - 1]; dst[i] = (lead - lag) / d; }
    for (; x < w; x++) { lead += src[o + Math.min(wm, x + r)]; lag += src[o + Math.min(wm, Math.max(0, x - r - 1))]; dst[o + x] = (lead - lag) / d; }
  }
}
// blur(a, s) = 3 lượt (hộp dọc rồi hộp ngang), bán kính r theo s — y như retouch.py
function blurWH(a, w, h, s, out, tmp, acc, acc2) {
  if (s >= 8 && w * h > 65536) return blurLow(a, w, h, s, out);
  const r = blurRadius(s);
  out = out || new Float32Array(w * h);
  tmp = tmp || new Float32Array(w * h);
  acc = acc || new Float64Array(w); acc2 = acc2 || new Float64Array(w);
  let src = a;
  for (let i = 0; i < 3; i++) { boxV(src, tmp, w, h, r, acc, acc2); boxH(tmp, out, w, h, r); src = out; }
  return out;
}

// làm mờ bán kính lớn (s ≥ 8, tăng tốc 5.12): kết quả vốn rất mượt → thu nhỏ f lần (trung bình khối), làm mờ s/f, phóng lại song tuyến.
// Sai khác < 1/255 so với làm mờ đủ cỡ, nhưng nhẹ hơn ~f² lần. `out` được phép trùng `a`.
function blurLow(a, w, h, s, out) {
  const f = Math.min(8, Math.floor(s / 4)), wl = Math.ceil(w / f), hl = Math.ceil(h / f), lo = new Float32Array(wl * hl);
  for (let y = 0; y < h; y++) {
    const r = y * w, rl = ((y / f) | 0) * wl;
    for (let x = 0; x < w; x++) lo[rl + ((x / f) | 0)] += a[r + x];
  }
  for (let yl = 0; yl < hl; yl++) {
    const nh = Math.min(f, h - yl * f);
    for (let xl = 0; xl < wl; xl++) lo[yl * wl + xl] /= nh * Math.min(f, w - xl * f);
  }
  const b = blurWH(lo, wl, hl, s / f, null, null, null, null);
  out = out || new Float32Array(w * h);
  const xi = new Int32Array(w), xf = new Float32Array(w), wm = wl - 1, hm = hl - 1;
  for (let x = 0; x < w; x++) { const u = Math.min(wm, Math.max(0, (x + 0.5) / f - 0.5)); xi[x] = Math.min(wm - 1, u | 0); xf[x] = u - xi[x]; if (wm === 0) { xi[x] = 0; xf[x] = 0; } }
  for (let y = 0; y < h; y++) {
    const v = Math.min(hm, Math.max(0, (y + 0.5) / f - 0.5)), j = hm === 0 ? 0 : Math.min(hm - 1, v | 0), fy = hm === 0 ? 0 : v - j;
    const r0 = j * wl, r1 = hm === 0 ? r0 : r0 + wl, o = y * w;
    for (let x = 0; x < w; x++) {
      const i = xi[x], fx = xf[x], i1 = wm === 0 ? i : i + 1;
      const top = b[r0 + i] + (b[r0 + i1] - b[r0 + i]) * fx, bot = b[r1 + i] + (b[r1 + i1] - b[r1 + i]) * fx;
      out[o + x] = top + (bot - top) * fy;
    }
  }
  return out;
}

// chọn phần tử thứ k (Floyd–Rivest), arr bị xáo
function quickselect(arr, k, left, right) {
  while (right > left) {
    if (right - left > 600) {
      const n = right - left + 1, m = k - left + 1, z = Math.log(n), s = 0.5 * Math.exp(2 * z / 3);
      const sd = 0.5 * Math.sqrt(z * s * (n - s) / n) * (m - n / 2 < 0 ? -1 : 1);
      quickselect(arr, k, Math.max(left, Math.floor(k - m * s / n + sd)), Math.min(right, Math.floor(k + (n - m) * s / n + sd)));
    }
    const t = arr[k];
    let i = left, j = right, tmp;
    tmp = arr[left]; arr[left] = arr[k]; arr[k] = tmp;
    if (arr[right] > t) { tmp = arr[left]; arr[left] = arr[right]; arr[right] = tmp; }
    while (i < j) {
      tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; i++; j--;
      while (arr[i] < t) i++;
      while (arr[j] > t) j--;
    }
    if (arr[left] === t) { tmp = arr[left]; arr[left] = arr[j]; arr[j] = tmp; }
    else { j++; tmp = arr[j]; arr[j] = arr[right]; arr[right] = tmp; }
    if (j <= k) left = j + 1;
    if (k <= j) right = j - 1;
  }
}
// np.percentile(..., q) kiểu 'linear' (kết quả float32 như numpy với mảng float32); arr bị xáo
function percentile(arr, q) {
  const n = arr.length;
  if (n === 0) return NaN;
  const idx = q / 100 * (n - 1), lo = Math.floor(idx), t = idx - lo;
  if (n > 64) quickselect(arr, lo, 0, n - 1); else arr.sort();
  const a = arr[lo];
  if (t === 0 || lo + 1 >= n) return f32(a);
  let b = Infinity;
  if (n > 64) { for (let i = lo + 1; i < n; i++) if (arr[i] < b) b = arr[i]; } else b = arr[lo + 1];
  const diff = b - a;
  return f32(t >= 0.5 ? b - diff * (1 - t) : a + diff * t);
}
function median(arr) {                        // np.median (float32): trung bình 2 phần tử giữa
  const n = arr.length;
  if (n === 0) return NaN;
  const h = n >> 1;
  if (n > 64) quickselect(arr, h, 0, n - 1); else arr.sort();
  if (n & 1) return arr[h];
  let a = -Infinity;
  if (n > 64) { for (let i = 0; i < h; i++) if (arr[i] > a) a = arr[i]; } else a = arr[h - 1];
  return f32(f32(a + arr[h]) / 2);
}

// PCG64 + SeedSequence của numpy → np.random.default_rng(3).random() ra đúng dãy số như Python (texture() dùng)
class PCG64 {
  constructor(seed) {
    const INIT_A = 0x43b0d7e5, MULT_A = 0x931e8875, INIT_B = 0x8b51f9dd, MULT_B = 0x58f38ded, MIX_L = 0xca01f9dd, MIX_R = 0x4973f715;
    let hc = INIT_A;
    const hashmix = (v) => { v = (v ^ hc) >>> 0; hc = Math.imul(hc, MULT_A) >>> 0; v = Math.imul(v, hc) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
    const mix = (x, y) => { let r = (Math.imul(MIX_L, x) - Math.imul(MIX_R, y)) >>> 0; return (r ^ (r >>> 16)) >>> 0; };
    const ent = [seed >>> 0], pool = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) pool[i] = hashmix(i < ent.length ? ent[i] : 0);
    for (let s = 0; s < 4; s++) for (let d = 0; d < 4; d++) if (s !== d) pool[d] = mix(pool[d], hashmix(pool[s]));
    let hb = INIT_B; const words = [];
    for (let i = 0; i < 8; i++) { let v = (pool[i % 4] ^ hb) >>> 0; hb = Math.imul(hb, MULT_B) >>> 0; v = Math.imul(v, hb) >>> 0; words.push((v ^ (v >>> 16)) >>> 0); }
    const u64 = (j) => (BigInt(words[2 * j + 1]) << 32n) | BigInt(words[2 * j]);
    const s = (u64(0) << 64n) | u64(1), inc = (u64(2) << 64n) | u64(3);
    this.M = (2549297995355413924n << 64n) | 4865540595714422341n;
    this.MASK = (1n << 128n) - 1n;
    this.inc = ((inc << 1n) | 1n) & this.MASK;
    this.state = 0n; this.step(); this.state = (this.state + s) & this.MASK; this.step();
  }
  step() { this.state = (this.state * this.M + this.inc) & this.MASK; }
  nextU64() {
    this.step();
    const hi = this.state >> 64n, lo = this.state & 0xffffffffffffffffn, x = hi ^ lo, rot = hi >> 58n;
    return ((x >> rot) | (x << ((64n - rot) & 63n))) & 0xffffffffffffffffn;
  }
  random() { return Number(this.nextU64() >> 11n) * (1 / 9007199254740992); }
}

// ---------- vung.py: vùng cấm từ 478 mốc mặt ----------
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const LID_R = [33, 246, 161, 160, 159, 158, 157, 173, 133, 55, 65, 52, 53, 46];
const LID_L = [263, 466, 388, 387, 386, 385, 384, 398, 362, 285, 295, 282, 283, 276];
const BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const BROW_L = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
const ALA_R = [49, 129, 102, 64, 98, 97, 75, 235, 219, 48, 115, 60];
const ALA_L = [279, 358, 331, 294, 327, 326, 305, 455, 439, 278, 344, 290];

// tô đa giác (toạ độ px), quét từng hàng như vung.fill → {x0,y0,w,h,m} chỉ trong khung bao
function fillPoly(poly, H, W) {
  let miny = Infinity, maxy = -Infinity, minx = Infinity, maxx = -Infinity;
  for (const p of poly) { miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); }
  const y0 = Math.max(0, Math.floor(miny)), y1 = Math.min(H - 1, Math.ceil(maxy));
  const bx0 = Math.max(0, Math.floor(minx) - 1), bx1 = Math.min(W, Math.ceil(maxx) + 2);
  if (y1 < y0 || bx1 <= bx0) return null;
  const bw = bx1 - bx0, bh = y1 - y0 + 1, m = new Uint8Array(bw * bh);
  const n = poly.length;
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
    }
    if (!xs.length) continue;
    xs.sort((p, q) => p - q);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      const s = Math.max(0, Math.ceil(xs[j] - 0.5)), e = Math.max(0, Math.min(W, Math.floor(xs[j + 1] - 0.5) + 1));
      for (let x = s; x < e; x++) if (x >= bx0 && x < bx1) m[(y - y0) * bw + x - bx0] = 1;
    }
  }
  return { x0: bx0, y0, w: bw, h: bh, m };
}
function hull(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (seq) => {
    const h = [];
    for (const q of seq) {
      while (h.length >= 2 && (h[h.length - 1][0] - h[h.length - 2][0]) * (q[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (q[0] - h[h.length - 2][0]) <= 0) h.pop();
      h.push(q);
    }
    return h;
  };
  const lo = half(p), up = half(p.slice().reverse());
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

function trustFace(P, med, lum, W, H) {
  let bad = false;
  for (const [o, ii, pts] of [[33, 133, [468, 159, 158, 160, 145, 144, 153]], [263, 362, [473, 386, 385, 387, 374, 373, 380]]]) {
    const ew = Math.hypot(P[o][0] - P[ii][0], P[o][1] - P[ii][1]);
    const r = Math.max(1, Math.trunc(.06 * ew));
    const vals = [];
    for (const j of pts) {
      const x = roundHE(P[j][0]), y = roundHE(P[j][1]);
      if (r <= x && x < W - r && r <= y && y < H - r) {
        const a = new Float32Array((2 * r + 1) ** 2); let q = 0;
        for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) a[q++] = lum[yy * W + xx];
        vals.push(percentile(a, 10));
      }
    }
    if (vals.length < 4 || f32(Math.min(...vals) / med) > f32(.55)) bad = true;
  }
  return !bad;
}

// số liệu chung của CẢ khuôn mặt (để chạy lõi theo dải song song mà các dải vẫn cùng một chuẩn): phân vị 90 mặt nạ da, mặt nào tin được mốc
export function blemishGlobals({ rgba, W, H, skin, face = null, landmarks = null }) {
  const N = W * H, skinP90 = percentile(Float32Array.from(skin), 90);
  if (!landmarks || !landmarks.length) return { skinP90, trustFaces: null };
  const lum = new Float32Array(N), cL0 = f32(.2126), cL1 = f32(.7152), cL2 = f32(.0722);
  for (let i = 0; i < N; i++) lum[i] = f32(f32(f32(cL0 * f32(rgba[4 * i] / 255)) + f32(cL1 * f32(rgba[4 * i + 1] / 255))) + f32(cL2 * f32(rgba[4 * i + 2] / 255)));
  const d = f32(Math.max(skinP90, 1e-3)), sel = [];
  for (let i = 0; i < N; i++) { const m = Math.min(1, f32(skin[i] / d)); if (face?.fm ? (face.fm[i] > .55 && m > .6) : m > .6) sel.push(lum[i]); }
  const med = median(sel.length ? Float32Array.from(sel) : Float32Array.from(lum));
  return { skinP90, trustFaces: landmarks.map((P) => !!(P && P.length >= 478 && trustFace(P, med, lum, W, H))) };
}

// ---------- LÕI ----------
export function removeBlemishes({
  rgba, W, H, skin: skinIn, face = null, landmarks = null, skinOk = null, seg = null, k,
  mun = 1, nau = 1, ruoi = 0, onProgress = null, _dbg = null,
  skinP90 = null, trustFaces = null,   // chạy theo dải song song (blemishFast): số liệu chung của cả mặt tính sẵn 1 lần
}) {
  const dbg = (key, a) => { if (_dbg) _dbg[key] = Array.isArray(a) ? a.map((p) => Float32Array.from(p)) : Float32Array.from(a); };
  const T0 = (typeof performance !== 'undefined' ? performance : Date).now();
  const N = W * H, kk = k * k;
  const prog = (f, l) => { if (onProgress) onProgress(f, l); };
  const XOA_MUN = mun, XOA_NAU = nau, XOA_RUOI = ruoi;
  const F = () => new Float32Array(N), U = () => new Uint8Array(N);
  const TMP = new Float32Array(N), ACC = new Float64Array(W), ACC2 = new Float64Array(W);
  const blur = (a, s, out) => blurWH(a, W, H, s, out, TMP, ACC, ACC2);
  const blurU = (m, s) => { const a = F(); for (let i = 0; i < N; i++) a[i] = m[i]; return blur(a, s, a); };   // blur mặt nạ 0/1
  const gt = (a, t) => { const m = U(), tt = f32(t); for (let i = 0; i < N; i++) m[i] = a[i] > tt ? 1 : 0; return m; };
  const any = (m) => { for (let i = 0; i < N; i++) if (m[i]) return true; return false; };
  const E5 = f32(1e-5);
  // nblur(a, w, s) = blur(a*w)/max(blur(w),1e-5); den = blur(w) có sẵn thì truyền vào
  const nblur = (a, w, s, den, out) => {
    out = out || F();
    for (let i = 0; i < N; i++) out[i] = a[i] * w[i];
    blur(out, s, out);
    if (!den) den = blur(w, s);
    for (let i = 0; i < N; i++) out[i] = out[i] / Math.max(den[i], E5);
    return out;
  };

  // ảnh gốc (float32 0..1), sáng, đỏ, log sáng
  const R = F(), G = F(), B = F(), lum = F(), red = F(), lg = F();
  const cL0 = f32(.2126), cL1 = f32(.7152), cL2 = f32(.0722), c02 = f32(.02);
  for (let i = 0; i < N; i++) {
    const r = f32(rgba[4 * i] / 255), g = f32(rgba[4 * i + 1] / 255), b = f32(rgba[4 * i + 2] / 255);
    R[i] = r; G[i] = g; B[i] = b;
    const l = f32(f32(f32(cL0 * r) + f32(cL1 * g)) + f32(cL2 * b));
    lum[i] = l;
    red[i] = Math.log(f32(r + c02)) - Math.log(f32(g + c02));
    lg[i] = Math.log(f32(l + c02));
  }
  const img = [R, G, B];
  prog(0.02, 'vùng da');

  // ---------- 1) VÙNG DA ----------
  const m11 = Float32Array.from(skinIn);
  {
    const p90 = skinP90 ?? percentile(Float32Array.from(skinIn), 90), d = f32(Math.max(p90, 1e-3));
    for (let i = 0; i < N; i++) m11[i] = Math.min(1, Math.max(0, f32(m11[i] / d)));   // ảnh "xem vùng da" tô xám → chuẩn hoá về 1
  }
  const hasFace = !!(face && face.fm);
  let skin = F();
  let protect;
  const t06 = f32(.6);
  if (hasFace) {
    const fm = face.fm, t55 = f32(.55);
    for (let i = 0; i < N; i++) skin[i] = (fm[i] > t55 && m11[i] > t06) ? 1 : 0;       // bản đồ da theo khuôn mặt + mặt nạ da V11
    protect = gt(blurU(gt(face.prot, .3), 8 * k), .03);                                 // mắt, mày, môi
  } else {
    // không nhận được khuôn mặt: V11 + điều kiện màu (bỏ các vùng khoanh tay theo tên ảnh của bản Python)
    const br = blur(red, 4 * k), c299 = f32(.299), c587 = f32(.587), c114 = f32(.114), c564 = f32(.564), c713 = f32(.713);
    const t525 = f32(.525), t68 = f32(.68), t33 = f32(.33), t50 = f32(.5), t22 = f32(.22), t135 = f32(.135);
    for (let i = 0; i < N; i++) {
      const Y = f32(f32(f32(c299 * R[i]) + f32(c587 * G[i])) + f32(c114 * B[i]));
      const cb = f32(f32(f32(B[i] - Y) * c564) + .5), cr = f32(f32(f32(R[i] - Y) * c713) + .5);
      skin[i] = (m11[i] > t06 && cr > t525 && cr < t68 && cb > t33 && cb < t50 && Y > t22 && br[i] > t135) ? 1 : 0;
    }
    protect = U();
  }
  { const b = blur(skin, 30 * k), t = f32(.70); for (let i = 0; i < N; i++) if (b[i] > t) skin[i] = 1; }   // tâm nốt quá đỏ vẫn là da

  // BƯỚC 1 (bản 8): vùng cấm từ 478 mốc mặt + tóc/nền theo model tách vùng (vung.build)
  const cam = U();
  {
    const grow = (fp, px) => {                     // nở mask ra px điểm ảnh — blur trong khung cắt đủ rộng (kết quả y như blur cả ảnh)
      if (!fp) return;
      const s = Math.max(1.0, px / 2), r = blurRadius(s), mg = 3 * r + 2;
      const cx0 = Math.max(0, fp.x0 - mg), cy0 = Math.max(0, fp.y0 - mg), cx1 = Math.min(W, fp.x0 + fp.w + mg), cy1 = Math.min(H, fp.y0 + fp.h + mg);
      const cw = cx1 - cx0, ch = cy1 - cy0, a = new Float32Array(cw * ch);
      for (let y = 0; y < fp.h; y++) for (let x = 0; x < fp.w; x++) if (fp.m[y * fp.w + x]) a[(y + fp.y0 - cy0) * cw + x + fp.x0 - cx0] = 1;
      blurWH(a, cw, ch, s, a, null, null, null);
      const t = f32(.03);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (a[y * cw + x] > t) cam[(y + cy0) * W + x + cx0] = 1;
    };
    const disc = (c, r) => {
      const x0 = Math.max(0, Math.floor(c[0] - r) - 1), x1 = Math.min(W - 1, Math.ceil(c[0] + r) + 1);
      const y0 = Math.max(0, Math.floor(c[1] - r) - 1), y1 = Math.min(H - 1, Math.ceil(c[1] + r) + 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x - c[0]) ** 2 + (y - c[1]) ** 2 <= r * r) cam[y * W + x] = 1;
    };
    const pick = (P, idx) => idx.map((j) => P[j]);
    const faceZones = (P) => {
      for (const [eye, lid, brow, o, ii] of [[EYE_R, LID_R, BROW_R, 33, 133], [EYE_L, LID_L, BROW_L, 263, 362]]) {
        const O = P[o], I = P[ii];
        const ew = Math.max(Math.hypot(O[0] - I[0], O[1] - I[1]), 1.0);
        const u = [(O[0] - I[0]) / ew, (O[1] - I[1]) / ew];
        let n = [-u[1], u[0]];
        let bm0 = 0, bm1 = 0; for (const j of brow) { bm0 += P[j][0]; bm1 += P[j][1]; } bm0 /= brow.length; bm1 /= brow.length;
        if ((bm0 - O[0]) * n[0] + (bm1 - O[1]) * n[1] < 0) n = [-n[0], -n[1]];        // n hướng lên phía lông mày
        grow(fillPoly(pick(P, eye), H, W), .14 * ew);                                     // mắt + hàng mi
        grow(fillPoly(pick(P, lid), H, W), .05 * ew);                                     // mí trên
        grow(fillPoly(pick(P, brow), H, W), .10 * ew);                                    // lông mày
        const tail = [[O[0] - u[0] * .10 * ew + n[0] * .34 * ew, O[1] - u[1] * .10 * ew + n[1] * .34 * ew],
          [O[0] + u[0] * .55 * ew + n[0] * .22 * ew, O[1] + u[1] * .55 * ew + n[1] * .22 * ew],
          [O[0] + u[0] * .55 * ew - n[0] * .08 * ew, O[1] + u[1] * .55 * ew - n[1] * .08 * ew],
          [O[0] - u[0] * .10 * ew - n[0] * .24 * ew, O[1] - u[1] * .10 * ew - n[1] * .24 * ew]];
        grow(fillPoly(tail, H, W), .04 * ew);                                             // đuôi mắt: hình thang theo trục mắt
        disc([I[0] - u[0] * .04 * ew, I[1] - u[1] * .04 * ew], .15 * ew);                 // góc trong mắt
      }
      const L0 = P[61], L1 = P[291];
      const lw = Math.max(Math.hypot(L1[0] - L0[0], L1[1] - L0[1]), 1.0);
      grow(fillPoly(pick(P, LIPS), H, W), .06 * lw);                                      // môi
      for (const [c, d] of [[L0, [(L0[0] - L1[0]) / lw, (L0[1] - L1[1]) / lw]], [L1, [(L1[0] - L0[0]) / lw, (L1[1] - L0[1]) / lw]]])
        disc([c[0] + d[0] * .05 * lw, c[1] + d[1] * .05 * lw], .11 * lw);                 // khoé môi
      const nw = Math.max(Math.hypot(P[294][0] - P[64][0], P[294][1] - P[64][1]), 1.0);
      for (const ala of [ALA_R, ALA_L]) grow(fillPoly(hull(pick(P, ala)), H, W), .10 * nw); // cánh mũi + lỗ mũi
    };
    // mốc lệch cả khuôn (ảnh cận / mặt bị cắt): quanh mắt phải có điểm thật tối so với da, không thì bỏ mặt đó
    if (landmarks && landmarks.length && trustFaces) landmarks.forEach((P, fi) => { if (P && P.length >= 478 && trustFaces[fi]) faceZones(P); });
    else if (landmarks && landmarks.length) {
      // trung vị độ sáng da: theo kênh da của model (như vung.py); không có model thì theo mặt nạ da bước 1
      const sel = [];
      if (seg) { const t = f32(.6); for (let i = 0; i < N; i++) if (seg.skinA[i] > t) sel.push(i); }
      else { const t = f32(.5); for (let i = 0; i < N; i++) if (skin[i] > t) sel.push(i); }
      let arr;
      if (sel.length) { arr = new Float32Array(sel.length); for (let j = 0; j < sel.length; j++) arr[j] = lum[sel[j]]; }
      else arr = Float32Array.from(lum);
      const med = median(arr);
      for (const P of landmarks) if (P && P.length >= 478 && trustFace(P, med, lum, W, H)) faceZones(P);
    }
    // lưới an toàn không cần mốc: mảng tối chi tiết lớn (mi, mày, lỗ mũi, khe môi, tóc con)
    {
      const loc = blur(lum, 18 * k), dk = U(), t38 = f32(.38), e3 = f32(1e-3);
      for (let i = 0; i < N; i++) dk[i] = f32(f32(loc[i] - lum[i]) / Math.max(loc[i], e3)) > t38 ? 1 : 0;
      const big = gt(blurU(dk, 24 * k), .20);
      for (let i = 0; i < N; i++) dk[i] = dk[i] & big[i];
      const dd = gt(blurU(dk, 6 * k), .04);
      for (let i = 0; i < N; i++) cam[i] |= dd[i];
    }
  }
  // da theo model tách vùng: tóc/nền nở ra một chút (model chỉ nhìn 256x256)
  let skinOkA = skinOk;
  if (!skinOkA && seg) {
    const S = Math.max(H, W) / 1900, t45 = f32(.45), t35 = f32(.35);
    let bad = U();
    for (let i = 0; i < N; i++) bad[i] = (seg.hair[i] > t45 || f32(seg.skinA[i] + seg.skinB[i]) < t35) ? 1 : 0;
    const b1 = gt(blurU(bad, 25 * S), .3);
    for (let i = 0; i < N; i++) bad[i] &= b1[i];                                            // lỗ nhỏ giữa da (nốt ruồi đậm) vẫn là da
    bad = gt(blurU(bad, 2.0 * S), .08);
    const nb = F(); for (let i = 0; i < N; i++) nb[i] = bad[i] ? 0 : 1;
    blur(nb, 2.0 * S, nb);
    const c16 = f32(1.6), c3 = f32(.3);
    for (let i = 0; i < N; i++) nb[i] = Math.min(1, Math.max(0, f32(f32(nb[i] * c16) - c3)));
    skinOkA = nb;
  }
  const okM = U();                                                                         // skin_ok > .5
  if (skinOkA) { const t = f32(.5); for (let i = 0; i < N; i++) okM[i] = skinOkA[i] > t ? 1 : 0; } else okM.fill(1);
  for (let i = 0; i < N; i++) { protect[i] |= cam[i]; if (!okM[i]) skin[i] = 0; }
  const coreF = F();
  { const b = blur(skin, 18 * k), t = f32(.96); for (let i = 0; i < N; i++) coreF[i] = b[i] > t ? 1 : 0; }
  // chốt thêm: mảng đỏ lớn = môi (khi mốc khuôn mặt lệch)
  const lipsNear = U();
  if (hasFace) {
    const t40 = f32(.40), t12 = f32(.12), m = U();
    for (let i = 0; i < N; i++) m[i] = (red[i] > t40 && lum[i] > t12) ? 1 : 0;
    const big = gt(blurU(m, 8 * k), .5), lips = F(); let anyL = false;
    for (const c of components(big, W, H)) if (c.length > 9000 * kk) { for (let j = 0; j < c.length; j++) lips[c[j]] = 1; anyL = true; }
    if (anyL) { const b = blur(lips, 12 * k), t = f32(.03); for (let i = 0; i < N; i++) lipsNear[i] = b[i] > t ? 1 : 0; }
  }
  const dark = (() => { const m = U(), t = f32(.12); for (let i = 0; i < N; i++) m[i] = lum[i] < t ? 1 : 0; return gt(blurU(m, 8 * k), .03); })();   // lỗ mũi, mi, tóc, khe môi
  const edge = U();
  { const b = blur(lg, 26 * k), gx = F(), gy = F(); gradient(b, W, H, gy, gx); const t = f32(.011), kf = f32(k);
    for (let i = 0; i < N; i++) edge[i] = f32(f32(Math.hypot(gx[i], gy[i])) * kf) > t ? 1 : 0; }
  const liner = U();
  if (hasFace) {
    const nearEye = gt(blurU(gt(face.prot, .3), 26 * k), .02);
    const bl = blur(lum, 18 * k), m = U(), c8 = f32(.80);
    for (let i = 0; i < N; i++) m[i] = lum[i] < f32(bl[i] * c8) ? 1 : 0;
    const b = gt(blurU(m, 9 * k), .06);
    for (let i = 0; i < N; i++) liner[i] = nearEye[i] & b[i];
  }
  const allow = U(), w = F();
  for (let i = 0; i < N; i++) { const a = coreF[i] && !liner[i] && !protect[i] && !lipsNear[i] && !dark[i] && !edge[i] ? 1 : 0; allow[i] = a; w[i] = a; }
  dbg('allow', allow); dbg('protect', protect); dbg('skin', skin); dbg('cam', cam); dbg('liner', liner); dbg('dark', dark); dbg('edge', edge); dbg('core', coreF);
  prog(0.15, 'dò khuyết điểm');

  // ---------- 2) DÒ KHUYẾT ĐIỂM ----------
  const b_red = blur(red, 2.2 * k), b_lg = blur(lg, 2.2 * k);
  let mask0 = Float32Array.from(w);
  const dr = F(), dl = F(), score = F();
  let t_red = 0, t_lum = 0;
  {
    let nAllow = 0; for (let i = 0; i < N; i++) nAllow += allow[i];
    const buf = new Float32Array(nAllow), bg1 = F(), bg2 = F();
    const t055 = f32(.55), tm01 = f32(-.01);
    for (let it = 0; it < 2; it++) {
      const den = blur(mask0, 18 * k);
      nblur(red, mask0, 18 * k, den, bg1); nblur(lg, mask0, 18 * k, den, bg2);
      for (let i = 0; i < N; i++) { dr[i] = b_red[i] - bg1[i]; dl[i] = bg2[i] - b_lg[i]; }
      // ngưỡng tự co theo độ sần của từng làn da
      let q = 0; for (let i = 0; i < N; i++) if (allow[i]) buf[q++] = Math.abs(dr[i]);
      t_red = f32(Math.max(.060, 7 * median(buf)));
      q = 0; for (let i = 0; i < N; i++) if (allow[i]) buf[q++] = Math.abs(dl[i]);
      t_lum = f32(Math.max(.085, 7 * median(buf)));
      for (let i = 0; i < N; i++) {
        const s = f32(f32(f32(Math.max(dr[i], 0) / t_red) + f32(f32(Math.max(dl[i], 0) / t_lum) * (dr[i] > tm01 ? 1 : 0))) * w[i]);
        score[i] = s; mask0[i] = s < t055 ? w[i] : 0;
      }
    }
  }
  const notAllow = F(); for (let i = 0; i < N; i++) notAllow[i] = allow[i] ? 0 : 1;
  const hug = gt(blur(notAllow, 3 * k), .04);
  const touch = gt(blur(notAllow, 1.2 * k, notAllow), .04);                               // sát mép (vài điểm ảnh)
  const minN = Math.max(4, 14 * kk), maxN = 7000 * kk, reachAdd = Math.max(3, 7 * k);
  const judge = (c) => {                     // 'mun' = xoá · 'ruoi' = nốt ruồi · null = bóng, nếp, viền
    const n = c.length;
    if (!(minN <= n && n <= maxN)) return null;
    let nh = 0, nt = 0;
    for (let j = 0; j < n; j++) { nh += hug[c[j]]; nt += touch[c[j]]; }
    if (nh / n > .5) return null;
    const tf = nt / n;
    if ((n > 40 * kk && tf > .08) || (n > 600 * kk && tf > .01)) return null;     // đốm chạm vùng cấm = vệt bóng kéo ra từ bộ phận
    let cy = 0, cx = 0;
    for (let j = 0; j < n; j++) { const y = (c[j] / W) | 0; cy += y; cx += c[j] - y * W; }
    cy /= n; cx /= n;
    if (n > 60 * kk) {
      let syy = 0, sxx = 0, sxy = 0;
      for (let j = 0; j < n; j++) { const y = (c[j] / W) | 0, x = c[j] - y * W, dy = y - cy, dx = x - cx; syy += dy * dy; sxx += dx * dx; sxy += dy * dx; }
      const a = syy / (n - 1), d = sxx / (n - 1), b = sxy / (n - 1);
      const m = (a + d) / 2, rr = Math.sqrt(((a - d) / 2) ** 2 + b * b);
      if ((m + rr) / Math.max(m - rr, 1e-3) > 14) return null;
    }
    // vệt dài theo nếp (rãnh cánh mũi, nếp mắt — anh báo 5.12: thanh Mụn 100 đắp phẳng rãnh mũi): mụn gần tròn, nếp thì dài
    if (n >= 8) {
      let syy = 0, sxx = 0, sxy = 0;
      for (let j = 0; j < n; j++) { const y = (c[j] / W) | 0, x = c[j] - y * W, dy = y - cy, dx = x - cx; syy += dy * dy; sxx += dx * dx; sxy += dy * dx; }
      const a = syy / n, d = sxx / n, b = sxy / n, m = (a + d) / 2, rr = Math.sqrt(((a - d) / 2) ** 2 + b * b);
      if ((m + rr) / Math.max(m - rr, .25) > 6.5 && 4 * Math.sqrt(m + rr) > 9 * k) return null;   // dài gấp >2.5 lần bề ngang và dài hơn ~9k
    }
    const sc = new Float32Array(n); for (let j = 0; j < n; j++) sc[j] = score[c[j]];
    const p60 = percentile(Float32Array.from(sc), 60);
    let nt2 = 0; for (let j = 0; j < n; j++) if (sc[j] >= p60) nt2++;
    const vr = new Float32Array(nt2), vl = new Float32Array(nt2); nt2 = 0;
    for (let j = 0; j < n; j++) if (sc[j] >= p60) { vr[nt2] = b_red[c[j]]; vl[nt2++] = b_lg[c[j]]; }
    const in_red = median(vr), in_lg = median(vl);
    let ok = 0;
    for (let a = 0; a < 8; a++) {
      const ang = a * Math.PI / 4, dy = Math.sin(ang), dx = Math.cos(ang);
      let mx = -Infinity;
      for (let j = 0; j < n; j++) { const y = (c[j] / W) | 0, x = c[j] - y * W; const v = (y - cy) * dy + (x - cx) * dx; if (v > mx) mx = v; }
      const reach = mx + reachAdd;
      const yy = Math.trunc(Math.min(H - 1, Math.max(0, cy + dy * reach))), xx = Math.trunc(Math.min(W - 1, Math.max(0, cx + dx * reach)));
      const p = yy * W + xx;
      if (!allow[p]) continue;
      const r_ = f32(in_red - b_red[p]), l_ = f32(b_lg[p] - in_lg);
      ok += Math.max(f32(r_ / t_red), f32(l_ / t_lum)) > .25 ? 1 : 0;
    }
    if (ok < (n > 150 * kk ? 6 : 5)) return null;
    // nốt ruồi: sậm rõ mà gần như không đỏ hơn da quanh nó
    let di = c[0], dv = b_lg[c[0]];
    for (let j = 1; j < n; j++) if (b_lg[c[j]] < dv) { dv = b_lg[c[j]]; di = c[j]; }
    const d_l = dl[di], d_r = dr[di];
    if (n < 1500 * kk && d_l > f32(.30) && d_r < f32(f32(.7) * d_l)) return 'ruoi';
    return 'mun';
  };
  let spots = []; const moles = [];
  for (const c of components(gt(score, .70), W, H)) { const v = judge(c); if (v === 'mun') spots.push(c); else if (v === 'ruoi') moles.push(c); }
  for (const c of components(gt(score, 2.2), W, H)) if (c.length <= 1500 * kk) { const v = judge(c); if (v === 'mun') spots.push(c); else if (v === 'ruoi') moles.push(c); }
  dbg('score', score); dbg('mask0', mask0);
  prog(0.3, 'tách đốm nâu');

  // đốm thiên NÂU (tàn nhang, thâm) để cho thanh tàn nhang làm mờ cả lớp sắc tố, không đắp từng đốm
  const Mx = [[.299, .587, .114], [-.168736, -.331264, .5], [.5, -.418688, -.081312]].map((r) => r.map(f32));
  const Mi = inv3(Mx).map((r) => r.map(f32));
  let spotsNau = [];
  if (spots.length) {
    const bR = blur(R, 1.2 * k), bG = blur(G, 1.2 * k), bB = blur(B, 1.2 * k);
    const ys = [F(), F(), F()];
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) ys[c][i] = Mx[c][0] * bR[i] + Mx[c][1] * bG[i] + Mx[c][2] * bB[i];
    const den = blur(mask0, 18 * k);
    const bg = ys.map((p, c) => nblur(p, mask0, 18 * k, den, c === 0 ? bR : c === 1 ? bG : bB));
    const brownness = (c) => {
      const n = c.length, sc = new Float32Array(n); for (let j = 0; j < n; j++) sc[j] = score[c[j]];
      const p60 = percentile(Float32Array.from(sc), 60);
      let d0 = 0, d1 = 0, d2 = 0, m = 0;
      for (let j = 0; j < n; j++) if (sc[j] >= p60) { const p = c[j]; d0 += ys[0][p] - bg[0][p]; d1 += ys[1][p] - bg[1][p]; d2 += ys[2][p] - bg[2][p]; m++; }
      d0 /= m; d1 /= m; d2 /= m;
      return Math.min(1, Math.max(0, (.12 - (d2 + d1) / Math.max(-d0, 1e-3)) / .14));
    };
    const keep = [];
    for (const c of spots) { if (brownness(c) > .6) spotsNau.push(c); else keep.push(c); }
    spots = keep;
  }
  prog(0.4, 'đắp da');

  // ---------- 3) ĐẮP DA, GIỮ HẠT ----------
  const paintBlur = (cs, s, t) => { if (!cs.length) return U(); const m = F(); for (const c of cs) for (let j = 0; j < c.length; j++) m[c[j]] = 1; return gt(blur(m, s, m), t); };
  const mole_m = paintBlur(moles, 3 * k, .08);
  const hole_r = F(), hole = F(), hole_n = F();
  {
    const hs = paintBlur(spots, 3.4 * k, .10), hn = paintBlur(spotsNau, 3.4 * k, .10);
    for (let i = 0; i < N; i++) {
      hole_r[i] = mole_m[i] & allow[i];                                                   // nốt ruồi: chỉ đắp theo thanh nốt ruồi
      hole[i] = hs[i] & allow[i] & (mole_m[i] ^ 1);                                       // mụn / đốm đỏ
      hole_n[i] = hn[i] & allow[i] & (mole_m[i] ^ 1);                                     // đốm nâu: không lấy làm mẫu da
    }
  }
  const keepMole = XOA_RUOI <= 0 ? mole_m : U();
  const clean = F();
  {
    const t6 = f32(.6);
    for (let i = 0; i < N; i++) clean[i] = w[i] * (1 - hole[i]) * (1 - hole_r[i]) * (score[i] < t6 ? 1 : 0);
    const b = blur(clean, 2 * k), t9 = f32(.9);
    for (let i = 0; i < N; i++) if (!(b[i] > t9)) clean[i] = 0;
  }
  // hạt da cao tần (so với nền 4k)
  const hi = [F(), F(), F()], hl = F();
  {
    const den = blur(w, 4 * k);
    for (let c = 0; c < 3; c++) { nblur(img[c], w, 4 * k, den, hi[c]); for (let i = 0; i < N; i++) hi[c][i] = img[c][i] - hi[c][i]; }
    for (let i = 0; i < N; i++) hl[i] = f32(f32(f32(hi[0][i] * cL0) + f32(hi[1][i] * cL1)) + f32(hi[2][i] * cL2));
  }
  // MÀU NỀN CHỖ ĐẮP: lan từ mép da sạch sát chỗ đắp vào trong (pull-push)
  const ref = F();
  for (let i = 0; i < N; i++) ref[i] = w[i] * (1 - hole[i]) * (1 - hole_r[i]) * (1 - hole_n[i]);
  { const b = blur(ref, 1.5 * k), t = f32(.85); for (let i = 0; i < N; i++) if (!(b[i] > t)) ref[i] = 0; }   // bỏ viền quầng sát đốm
  const ppWeight = (b) => { const c35 = f32(.35), c4 = f32(.4); for (let i = 0; i < N; i++) b[i] = Math.min(1, Math.max(0, f32(f32(b[i] - c35) / c4))); return b; };
  let low;
  {
    const den = blur(ref, 5 * k), base = img.map((p) => nblur(p, ref, 5 * k, den));
    low = pullpush(base, ppWeight(den), W, H);
  }

  // GIỮ LỖ CHÂN LÔNG GỐC: hạt 'own' nén mềm theo độ sần da sạch quanh đó (8d: chấm sáng li ti ≤1.6k nới rộng)
  const own = F();
  {
    const bx = blur(lum, Math.max(3.5, 5 * k)), bf = blur(lum, Math.max(1.0, 1.6 * k));
    const fx = F();
    for (let i = 0; i < N; i++) fx[i] = lum[i] - bf[i];
    const x2 = F(); for (let i = 0; i < N; i++) x2[i] = fx[i] * fx[i];
    const sl = nblur(x2, clean, 16 * k);
    let sum = 0, cnt = 0; const t5 = f32(.5);
    for (let i = 0; i < N; i++) if (clean[i] > t5) { sum += x2[i]; cnt++; }
    const g = f32(.25 * (cnt ? Math.sqrt(f32(sum / cnt)) : .004));
    const HI = 6, LO = 3, cmn = f32(-.045), cmx = f32(.028);
    for (let i = 0; i < N; i++) {
      const s = Math.max(f32(Math.sqrt(sl[i])), g), x = fx[i];
      const v = x > 0 ? HI * s * Math.tanh(x / (HI * s)) : LO * s * Math.tanh(x / (LO * s));
      own[i] = f32(f32(v) + Math.min(cmx, Math.max(cmn, f32(f32(lum[i] - bx[i]) - x))));
    }
  }
  // lõi nốt đậm (sần, đầu mụn) mới thay bằng hạt da mượn
  let strong = F();
  {
    const t22 = f32(2.2), t13 = f32(1.3);
    for (const c of XOA_RUOI > 0 ? spots.concat(moles) : spots) {
      let mx = -Infinity; for (let j = 0; j < c.length; j++) if (score[c[j]] > mx) mx = score[c[j]];
      if (mx > t22) for (let j = 0; j < c.length; j++) strong[c[j]] = score[c[j]] > t13 ? 1 : 0;
    }
    blur(strong, 2 * k, strong);
    const c22 = f32(2.2);
    for (let i = 0; i < N; i++) strong[i] = Math.min(1, Math.max(0, f32(strong[i] * c22)));
  }
  let anyStrong = false; for (let i = 0; i < N; i++) if (strong[i] > 0) { anyStrong = true; break; }
  dbg('hole', hole); dbg('clean', clean); dbg('ref', ref); dbg('low', low); dbg('own', own); dbg('strong', strong);
  prog(0.55, 'mượn hạt da');
  const tex = anyStrong ? texture() : null;
  const grain = [F(), F(), F()];
  for (let c = 0; c < 3; c++) {
    const g = grain[c], t = tex && tex[c];
    for (let i = 0; i < N; i++) { const s = strong[i]; g[i] = f32(f32(own[i] * f32(1 - s)) + (t ? f32(t[i] * s) : 0)); }
  }

  // mượn miếng hạt da sạch gần đó cho các lõi mụn đậm (texture() của retouch.py, cùng dãy ngẫu nhiên seed 3)
  function texture() {
    const n = Math.floor(Math.max(12, Math.trunc(28 * k)) / 2) * 2, step = n / 2, lim = .09, nn = n * n;
    const han = new Float64Array(n + 2);
    for (let i = 0; i < n + 2; i++) han[i] = 0.5 + 0.5 * Math.cos(Math.PI * (1 - (n + 2) + 2 * i) / (n + 1));
    const win = new Float32Array(nn);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) win[i * n + j] = han[i + 1] * han[j + 1];
    const W1 = W + 1;
    const integ = (get) => {                    // ảnh tích phân float64, có hàng/cột 0 ở đầu
      const I = new Float64Array((H + 1) * W1), col = new Float64Array(W);
      for (let y = 0; y < H; y++) {
        let s = 0; const o = (y + 1) * W1 + 1;
        for (let x = 0; x < W; x++) { col[x] += get(y * W + x); s += col[x]; I[o + x] = s; }
      }
      return I;
    };
    const I_c = integ((i) => clean[i]), I_e = integ((i) => f32(f32(hl[i] * hl[i]) * clean[i])), I_l = integ((i) => lum[i]);
    const area = (I, y, x, m) => I[(y + m) * W1 + x + m] - I[y * W1 + x + m] - I[(y + m) * W1 + x] + I[y * W1 + x];
    const acc = [F(), F(), F()], q = F();
    const rng = new PCG64(3);
    const DIST = [1.1, 1.6, 2.3, 3.2, 4.5, 6.5, 9.0];
    const t0 = f32(0);
    const patchAny = (m, y, x) => { for (let yy = y; yy < y + n; yy++) { const o = yy * W; for (let xx = x; xx < x + n; xx++) if (m[o + xx] > t0) return true; } return false; };
    for (let y = 0; y < H - n; y += step) {
      for (let x = 0; x < W - n; x += step) {
        if (!(patchAny(hole, y, x) || (XOA_RUOI > 0 && patchAny(hole_r, y, x)))) continue;
        let rn = 0, re_ = 0;
        for (const r of [2 * n, 4 * n]) {
          const y0 = Math.max(0, y - r), x0 = Math.max(0, x - r), m = Math.min(2 * r, H - y0, W - x0);
          rn = area(I_c, y0, x0, m); re_ = area(I_e, y0, x0, m);
          if (rn > nn) break;
        }
        const e_ref = Math.sqrt(Math.max(re_, 0) / Math.max(rn, 1));
        const tone = area(I_l, y, x, n) / nn;
        let by = -1, bx = -1, bs = 1e9;
        for (const dist of DIST) {
          const off = rng.random();
          for (let i = 0; i < 14; i++) {
            const a = i * (Math.PI / 7) + off;
            const sy = y + roundHE(Math.sin(a) * dist * n), sx = x + roundHE(Math.cos(a) * dist * n);
            if (sy < 0 || sx < 0 || sy + n > H || sx + n > W) continue;
            const frac = area(I_c, sy, sx, n) / nn;
            const e = Math.sqrt(Math.max(area(I_e, sy, sx, n), 0) / Math.max(frac * n * n, 1));
            const sc = (1 - frac) * 12 + Math.abs(e - e_ref) / (e_ref + 1e-4) + Math.abs(area(I_l, sy, sx, n) / nn - tone) * 1.5 + dist * .03 + rng.random() * .05;
            if (sc < bs) { by = sy; bx = sx; bs = sc; }
          }
        }
        if (by < 0) continue;
        if (!patchAny(strong, y, x)) continue;                                             // miếng này không rơi vào lõi đậm nào → không cần cộng
        for (let i = 0; i < n; i++) {
          const od = (y + i) * W + x, os = (by + i) * W + bx;
          for (let j = 0; j < n; j++) {
            const cs = clean[os + j], wv = win[i * n + j], wc = f32(wv * cs);
            for (let c = 0; c < 3; c++) acc[c][od + j] = f32(acc[c][od + j] + f32(f32(hi[c][os + j] * cs) * wv));
            q[od + j] = f32(q[od + j] + f32(wc * wc));
          }
        }
      }
    }
    const t12 = f32(.12);
    for (let i = 0; i < N; i++) {
      const d = f32(Math.sqrt(Math.max(q[i], t12)));
      for (let c = 0; c < 3; c++) acc[c][i] = Math.min(lim, Math.max(-lim, f32(acc[c][i] / d)));
    }
    return acc;
  }

  // độ đắp (alpha) theo các thanh
  const alpha = F();
  // lớp vùng (0..255) cho app trộn lại khi kéo thanh mà không tính lại lõi: lA = độ đắp phần mụn, lB = phần nốt ruồi (chưa nhân thanh)
  const lA = new Uint8Array(N), lB = new Uint8Array(N);
  {
    const bh = blur(hole, 2.0 * k), bhr = XOA_RUOI > 0 ? blur(hole_r, 2.0 * k) : null;
    const bc = blur(clean, 18 * k), bw = blur(w, 3 * k), bco = blur(coreF, 5 * k);
    const c13 = f32(1.3), c60 = f32(60), c15 = f32(1.5), c25 = f32(.25), mu = f32(XOA_MUN), ru = f32(XOA_RUOI);
    for (let i = 0; i < N; i++) {
      const pa = Math.min(1, Math.max(0, f32(bh[i] * c13))), pr = bhr ? Math.min(1, Math.max(0, f32(bhr[i] * c13))) : 0;
      let a = f32(mu * pa);
      if (bhr) a = Math.max(a, f32(ru * pr));
      const g = Math.min(1, Math.max(0, f32(bc[i] * c60))) * Math.min(1, Math.max(0, f32(bw[i] * 2))) * Math.min(1, Math.max(0, f32(f32(bco[i] * c15) - c25)));
      a = f32(a * Math.min(1, Math.max(0, f32(bc[i] * c60))));
      a = f32(a * Math.min(1, Math.max(0, f32(bw[i] * 2))));
      a = f32(a * Math.min(1, Math.max(0, f32(f32(bco[i] * c15) - c25))));
      alpha[i] = keepMole[i] ? 0 : a;
      if (!keepMole[i]) { lA[i] = Math.round(pa * g * 255); lB[i] = Math.round(pr * g * 255); }
    }
    // giữ blur(core,5k) cho bước 4
    coreF.set(bco);
  }
  const coreB5 = coreF;

  // BƯỚC 2 (5.12): GIỮ GỢN DA 5–16k ở mảng mụn dày: nén mềm phần vượt mức gợn của da sạch
  const wide = blur(hole, 5 * k);
  let anyWide = false;
  { const c5 = f32(.5), c3 = f32(.3), t = f32(.05); for (let i = 0; i < N; i++) { const v = Math.min(1, Math.max(0, f32(f32(wide[i] - c5) / c3))); wide[i] = v; if (v > t) anyWide = true; } }
  const healed = [F(), F(), F()];
  if (anyWide) {
    const b5 = blur(lum, 5 * k), b16 = blur(lum, 16 * k), mid = F();
    for (let i = 0; i < N; i++) mid[i] = b5[i] - b16[i];
    let sum = 0, cnt = 0; const t5 = f32(.5);
    for (let i = 0; i < N; i++) if (clean[i] > t5) { sum += f32(mid[i] * mid[i]); cnt++; }
    const sig = cnt ? Math.sqrt(f32(sum / cnt)) : .01, s = f32(1.6 * sig);
    const mid_c = mid; for (let i = 0; i < N; i++) mid_c[i] = f32(s * Math.tanh(f32(mid[i] / s)));
    const den = blur(ref, 16 * k), b16i = img.map((p) => nblur(p, ref, 16 * k, den));
    const low16 = pullpush(b16i, ppWeight(den), W, H);
    // đốm nhỏ lẻ: nền 5k + gợn gốc đã nén; mảng lớn: nền 16k + gợn gốc đã nén
    const low_l = b5;
    for (let i = 0; i < N; i++) low_l[i] = f32(f32(f32(low[0][i] * cL0) + f32(low[1][i] * cL1)) + f32(low[2][i] * cL2));
    const bll = blur(low_l, 16 * k, b16);
    for (let i = 0; i < N; i++) {
      let ms = f32(mid_c[i] - f32(low_l[i] - bll[i]));
      ms = f32(s * Math.tanh(f32(ms / s)));
      const wd = wide[i], a = alpha[i];
      for (let c = 0; c < 3; c++) {
        const fill = f32(f32(f32(f32(low[c][i] + ms) + grain[c][i]) * f32(1 - wd)) + f32(f32(f32(low16[c][i] + mid_c[i]) + grain[c][i]) * wd));
        healed[c][i] = f32(f32(img[c][i] * f32(1 - a)) + f32(fill * a));
      }
    }
  } else {
    for (let i = 0; i < N; i++) {
      const a = alpha[i];
      for (let c = 0; c < 3; c++) healed[c][i] = f32(f32(img[c][i] * f32(1 - a)) + f32(f32(low[c][i] + grain[c][i]) * a));
    }
  }
  dbg('grain', grain); dbg('alpha', alpha); dbg('wide', wide); dbg('healed0', healed);
  low = null;
  prog(0.7, 'tàn nhang');

  // ---------- 3b) THANH TÀN NHANG / THÂM: làm mờ LỚP SẮC TỐ (dải > 2.5k), chỉ phần tối hơn và thiên nâu ----------
  let pig = null;
  // 5.12: bóng đổ tự nhiên ngay sát mắt/mũi/môi (rãnh cánh mũi, nếp mí dưới, đuôi mắt) tối + ngả nâu y như vết thâm → lớp sắc tố
  // làm phẳng thành mảng "đắp". Nới vùng không làm sắc tố (và không làm đều màu) ra ngoài vùng cấm ~1.5 lần 12k.
  const protG = gt(blurU(protect, 12 * k), .02);
  if (XOA_NAU > 0) {
    const ycc = [F(), F(), F()];
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) ycc[c][i] = Mx[c][0] * healed[0][i] + Mx[c][1] * healed[1][i] + Mx[c][2] * healed[2][i];
    const sm = ycc.map((p) => blur(p, 2.5 * k));                                        // bỏ hẳn cỡ lỗ chân lông (<2.5k)
    const t5 = f32(.5);
    const pa = F();
    for (let i = 0; i < N; i++) pa[i] = (skin[i] > t5 && okM[i] && !protG[i] && !liner[i] && !dark[i] && !lipsNear[i]) ? 1 : 0;
    const wb = Float32Array.from(pa), dev = [F(), F(), F()], bw = F();
    const c255_4 = f32(4 / 255), c255_25 = f32(2.5 / 255), c25 = f32(.25), c2 = f32(.2), c05 = f32(.05), c24 = f32(.24), c06 = f32(.06);
    for (let it = 0; it < 3; it++) {
      const den = blur(wb, 8 * k);
      for (let c = 0; c < 3; c++) { nblur(sm[c], wb, 8 * k, den, dev[c]); for (let i = 0; i < N; i++) dev[c][i] = sm[c][i] - dev[c][i]; }
      for (let i = 0; i < N; i++) {
        const dY = -dev[0][i];
        const hue = Math.min(1, Math.max(0, f32(f32(c25 - f32(f32(dev[2][i] + dev[1][i]) / Math.max(dY, c255_4))) / c2)));
        const rel = f32(dY / Math.max(f32(sm[0][i] - dev[0][i]), c05));             // sậm hơn da quanh bao nhiêu %
        const b = f32(f32(Math.min(1, Math.max(0, f32(f32(dY - c255_25) / c255_4))) * hue) * Math.min(1, Math.max(0, f32(f32(c24 - rel) / c06))));
        bw[i] = b;
        wb[i] = f32(pa[i] * f32(1 - Math.min(1, Math.max(0, f32(b * 2)))));
      }
    }
    const feather = blur(pa, 4 * k), km = XOA_RUOI <= 0 && any(keepMole) ? blurU(keepMole, 2 * k) : null;
    // 5.12: bóng của khối mặt (sườn mũi, rãnh má) = độ sáng đổi dần trên diện rộng → dốc lớn ở cỡ 6k; đốm thâm/tàn nhang nhỏ thì dốc nhỏ.
    // Chỗ dốc lớn không làm sắc tố (tránh làm phẳng bóng thành mảng "đắp").
    const shade = F();
    { const b = blur(lg, 6 * k), gx = F(), gy = F(); gradient(b, W, H, gy, gx); const kf = f32(k), c5m = f32(.0035);
      for (let i = 0; i < N; i++) shade[i] = Math.min(1, Math.max(0, f32(f32(f32(f32(Math.hypot(gx[i], gy[i])) * kf) - c5m) / c5m)));
      blur(shade, 3 * k, shade); }
    pig = F();
    const c3 = f32(.3), c5 = f32(.5), nf = f32(XOA_NAU), c15 = f32(1.5);
    for (let i = 0; i < N; i++) {
      const fe = Math.min(1, Math.max(0, f32(f32(feather[i] - c3) / c5)));
      const kmv = km ? f32(1 - Math.min(1, Math.max(0, f32(km[i] * 3)))) : 1;
      pig[i] = f32(f32(f32(f32(nf * bw[i]) * fe) * kmv) * f32(1 - shade[i]));
    }
    // 5.12 (2): rãnh cánh mũi / nếp nhăn = VỆT DÀI MẢNH; tàn nhang, thâm = đốm tròn. Mảng sắc tố nào dài ≥ 22k và dài gấp ≥ 3.2 lần
    // bề ngang (theo mô-men bậc hai) thì bỏ — không làm phẳng đường rãnh thành mảng "đắp".
    {
      const line = F(); let anyLine = false;
      for (const c of components(gt(pig, .08 * nf), W, H)) {
        if (c.length < 20 * kk) continue;
        let sx = 0, sy = 0; for (let j = 0; j < c.length; j++) { sx += c[j] % W; sy += (c[j] / W) | 0; }
        const mx = sx / c.length, my = sy / c.length; let xx = 0, yy = 0, xy = 0;
        for (let j = 0; j < c.length; j++) { const dx = c[j] % W - mx, dy = ((c[j] / W) | 0) - my; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
        xx /= c.length; yy /= c.length; xy /= c.length;
        const tr = (xx + yy) / 2, dd = Math.sqrt(Math.max(0, tr * tr - (xx * yy - xy * xy))), l1 = tr + dd, l2 = Math.max(tr - dd, .25);
        if (4 * Math.sqrt(l1) >= 15 * k && Math.sqrt(l1 / l2) >= 2.6) { for (let j = 0; j < c.length; j++) line[c[j]] = 1; anyLine = true; }
      }
      if (anyLine) { blur(line, 3 * k, line); for (let i = 0; i < N; i++) pig[i] = f32(pig[i] * f32(1 - Math.min(1, f32(line[i] * 4)))); }
    }
    blur(pig, 1.0 * k, pig);                                                               // mép mềm
    for (let i = 0; i < N; i++) {
      const p = f32(pig[i] * f32(1 - Math.min(1, Math.max(0, f32(alpha[i] * c15)))));   // chỗ đã đắp mụn thì thôi
      pig[i] = p;
      const y0 = f32(ycc[0][i] - f32(p * dev[0][i])), y1 = f32(ycc[1][i] - f32(p * dev[1][i])), y2 = f32(ycc[2][i] - f32(p * dev[2][i]));
      for (let c = 0; c < 3; c++) healed[c][i] = Math.min(1, Math.max(0, f32(Mi[c][0] * y0 + Mi[c][1] * y1 + Mi[c][2] * y2)));
    }
  }
  if (pig) dbg('pig', pig); dbg('healed', healed);
  const lP = new Uint8Array(N);                                                              // lớp sắc tố (chưa nhân thanh tàn nhang)
  if (pig) { const inv = XOA_NAU > 0 ? 255 / XOA_NAU : 0; for (let i = 0; i < N; i++) lP[i] = Math.min(255, Math.round(pig[i] * inv)); }
  prog(0.82, 'đều màu');

  // ---------- 4) ĐỀU MÀU quanh chỗ có khuyết điểm (YCbCr), không đổi hạt da / khối / độ sáng chung ----------
  const soft = F();
  {
    const near = blur(hole, 22 * k), sa = blur(Float32Array.from(allow), 22 * k), bs9 = blur(skin, 9 * k);
    const c5 = f32(.5), c45 = f32(.45), c85 = f32(.85), c14 = f32(.14);
    for (let i = 0; i < N; i++) sa[i] = Math.min(1, Math.max(0, f32(f32(sa[i] - c5) / c45)));
    blur(sa, 14 * k, sa);
    for (let i = 0; i < N; i++) {
      const nr = Math.min(1, Math.max(0, f32(near[i] * 5)));
      let v = f32(sa[i] * Math.min(1, Math.max(0, f32(f32(bs9[i] - c85) / c14))));
      v = f32(f32(v * coreB5[i]) * nr);
      soft[i] = keepMole[i] ? 0 : v;
    }
  }
  const flat = F();
  {
    const b = blur(lg, 18 * k), gx = F(), gy = F(); gradient(b, W, H, gy, gx);
    for (let i = 0; i < N; i++) gx[i] = Math.hypot(gx[i], gy[i]);
    blur(gx, 18 * k, gx);
    const kf = f32(k), c003 = f32(.003), c004 = f32(.004);
    for (let i = 0; i < N; i++) flat[i] = Math.min(1, Math.max(0, f32(1 - f32(f32(f32(gx[i] * kf) - c003) / c004))));
  }
  const ycc = [F(), F(), F()];
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) ycc[c][i] = Mx[c][0] * healed[0][i] + Mx[c][1] * healed[1][i] + Mx[c][2] * healed[2][i];
  const d = [F(), F(), F()];
  {
    const den48 = blur(w, 48 * k), den5 = blur(w, 5 * k), den16 = blur(w, Math.max(11, 16 * k));
    const tmpA = F(), tmpB = F();
    const c85 = f32(.85), c35 = f32(.35), c014 = f32(.014), c022 = f32(.022), c25 = f32(.25), c75 = f32(.75);
    nblur(ycc[0], w, Math.max(11, 16 * k), den16, tmpA); nblur(ycc[0], w, 48 * k, den48, tmpB);
    for (let i = 0; i < N; i++) {
      let v = f32(c35 * f32(tmpA[i] - tmpB[i]));
      const fl = flat[i];
      v = f32(v * f32(f32(fl * fl) * Math.min(1, Math.max(0, f32(1 - f32(f32(Math.abs(v) - c014) / c022))))));
      d[0][i] = f32(v * soft[i]);
    }
    for (let c = 1; c < 3; c++) {
      nblur(ycc[c], w, 5 * k, den5, tmpA); nblur(ycc[c], w, 48 * k, den48, tmpB);
      for (let i = 0; i < N; i++) d[c][i] = f32(f32(f32(f32(tmpA[i] - tmpB[i]) * c85) * f32(c25 + f32(c75 * flat[i]))) * soft[i]);
    }
    // bù lại để độ sáng và màu CHUNG của da không đổi
    let n = 0, s0 = 0, s1 = 0, s2 = 0, ss = 0; const t02 = f32(.02);
    for (let i = 0; i < N; i++) if (soft[i] > t02) { n++; s0 += d[0][i]; s1 += d[1][i]; s2 += d[2][i]; ss += soft[i]; }
    if (n) {
      const md = [f32(s0 / n), f32(s1 / n), f32(s2 / n)], sm = Math.max(f32(ss / n), 1e-3);
      for (let c = 0; c < 3; c++) for (let i = 0; i < N; i++) d[c][i] = f32(d[c][i] - f32(f32(md[c] * soft[i]) / sm));
    }
  }
  // vùng cấm (mắt, mày, môi, mi, tóc/nền) trả về ảnh gốc, mép mềm
  const guard = F();
  for (let i = 0; i < N; i++) guard[i] = (protect[i] || liner[i] || !okM[i]) ? 1 : 0;
  blur(guard, 3 * k, guard);
  dbg('soft', soft); dbg('flat', flat); dbg('d', d); dbg('guard', guard);

  // ---------- 5) LÀM ĐỀU MÀU DA (thanh riêng, 5.12): vết đỏ còn lại sau mụn → kéo SẮC (Cb, Cr) về màu da sạch kế cận ----------
  // Không đổi độ sáng (giữ hạt da, khối). Không gộp vào ảnh kết quả: trả lớp lệch sắc riêng (lE, ×1000, +128) để app nhân theo thanh.
  // Vết đỏ thường tối hơn da quanh → chỉ bớt đỏ thì thành vệt xám: nâng cả độ sáng, nhưng đo trên ảnh đã làm mờ 2k (bỏ lỗ chân lông) nên hạt da giữ nguyên.
  let MB = null, MR = null;                                                                   // sắc da sạch kế cận (Cb, Cr) — dùng cả cho chỗ đắp mụn
  const lE = new Uint8Array(N * 3).fill(128);                                                 // Cb, Cr, Y (×1000, +128)
  {
    const ew = F(), t5 = f32(.5);
    for (let i = 0; i < N; i++) ew[i] = (skin[i] > t5 && okM[i] && !protG[i] && !liner[i] && !dark[i] && !lipsNear[i]) ? 1 : 0;
    const cb = F(), cr = F(), yy = F();
    for (let i = 0; i < N; i++) { yy[i] = ycc[0][i] - d[0][i]; cb[i] = ycc[1][i] - d[1][i]; cr[i] = ycc[2][i] - d[2][i]; }
    const ys = blur(yy, 2 * k);
    // màu da kế cận: trung bình có trọng số trong 20k, bỏ dần chỗ đỏ hơn hẳn xung quanh (2 lượt) để vết đỏ không kéo màu nền lên
    const wb = Float32Array.from(ew), mb = F(), mr = F(), my = F(), S = 20 * k;
    const R1 = 1.5 / 255, R2 = 4 / 255;
    for (let it = 0; it < 2; it++) {
      const den = blur(wb, S); nblur(cb, wb, S, den, mb); nblur(cr, wb, S, den, mr); if (it) nblur(ys, wb, S, den, my);
      for (let i = 0; i < N; i++) wb[i] = ew[i] * (1 - Math.min(1, Math.max(0, (cr[i] - mr[i] - R1) / R2)));
    }
    MB = mb; MR = mr;
    const dcb = F(), dcr = F(), dy = F(), LIM = .15;
    for (let i = 0; i < N; i++) {
      const ex = cr[i] - mr[i], r = Math.min(1, Math.max(0, (ex - R1) / R2)) * ew[i];
      dcr[i] = Math.max(-LIM, -ex * r); dcb[i] = Math.min(LIM, Math.max(-LIM, (mb[i] - cb[i]) * r));
      dy[i] = Math.min(.12, Math.max(0, my[i] - ys[i]) * r);                                  // chỉ làm sáng lên, không làm tối
    }
    blur(dcb, 1.5 * k, dcb); blur(dcr, 1.5 * k, dcr); blur(dy, 1.5 * k, dy);                  // mép mềm, không lốm đốm
    const fe = blur(ew, 3 * k);
    for (let i = 0; i < N; i++) {
      const g = Math.min(1, Math.max(0, guard[i] * 2)), m = Math.min(1, fe[i] * 1.5) * (1 - g);
      lE[3 * i] = Math.max(0, Math.min(255, Math.round(dcb[i] * m * 1000) + 128));
      lE[3 * i + 1] = Math.max(0, Math.min(255, Math.round(dcr[i] * m * 1000) + 128));
      lE[3 * i + 2] = Math.max(0, Math.min(255, Math.round(dy[i] * m * 1000) + 128));
    }
    dbg('even', dcr);
  }
  const out = new Uint8ClampedArray(N * 4);
  const t001 = f32(0.001);
  for (let i = 0; i < N; i++) {
    const p = 4 * i;
    out[p + 3] = rgba[p + 3];
    const on = f32(f32(soft[i] + alpha[i]) + (pig ? pig[i] : 0)) > t001;              // ngoài vùng xử lý: giữ nguyên từng điểm ảnh
    const g = Math.min(1, Math.max(0, f32(guard[i] * 2)));
    if (!on || g >= 1) { out[p] = rgba[p]; out[p + 1] = rgba[p + 1]; out[p + 2] = rgba[p + 2]; continue; }
    let y0 = f32(ycc[0][i] - d[0][i]), y1 = f32(ycc[1][i] - d[1][i]), y2 = f32(ycc[2][i] - d[2][i]);
    // chỗ đắp mụn không được TỐI hơn ảnh gốc (mụn đỏ vốn tối hơn da; đắp ở vùng đổ bóng sống mũi từng ra mảng xám — anh báo 5.12)
    if (alpha[i] > 0) { const yo = Mx[0][0] * img[0][i] + Mx[0][1] * img[1][i] + Mx[0][2] * img[2][i]; if (y0 < yo - .012) y0 = f32(yo - .012);
      if (MB) { const t = Math.min(1, alpha[i]); y1 = f32(y1 + (MB[i] - y1) * t); y2 = f32(y2 + (MR[i] - y2) * t); } }   // sắc theo da sạch quanh đó, không xám
    for (let c = 0; c < 3; c++) {
      let v = Math.min(1, Math.max(0, f32(Mi[c][0] * y0 + Mi[c][1] * y1 + Mi[c][2] * y2)));
      v = f32(f32(v * f32(1 - g)) + f32(img[c][i] * g));
      out[p + c] = Math.floor(f32(f32(Math.min(1, Math.max(0, v)) * 255) + .5));
    }
  }
  prog(1, 'xong');
  const T1 = (typeof performance !== 'undefined' ? performance : Date).now();
  return { rgba: out, layers: { a: lA, b: lB, p: lP, e: lE }, stats: { spots: spots.length, brown: spotsNau.length, moles: moles.length, ms: Math.round(T1 - T0) } };
}

// np.gradient 2D (sai phân giữa, mép một phía) → gy (trục 0), gx (trục 1)
function gradient(a, W, H, gy, gx) {
  for (let y = 0; y < H; y++) {
    const o = y * W;
    for (let x = 0; x < W; x++) {
      gx[o + x] = W < 2 ? 0 : x === 0 ? a[o + 1] - a[o] : x === W - 1 ? a[o + x] - a[o + x - 1] : f32(a[o + x + 1] - a[o + x - 1]) / 2;
      gy[o + x] = H < 2 ? 0 : y === 0 ? a[o + W + x] - a[o + x] : y === H - 1 ? a[o + x] - a[o - W + x] : f32(a[o + W + x] - a[o - W + x]) / 2;
    }
  }
}

// nhóm liền nhau 4 hướng, duyệt như retouch.components (hạt giống theo hàng, ngăn xếp DFS) → mảng Int32Array chỉ số y*W+x
function components(m, W, H) {
  const N = W * H, lab = new Uint8Array(N), out = [];
  let st = new Int32Array(4096), px = new Int32Array(4096);
  for (let i0 = 0; i0 < N; i0++) {
    if (!m[i0] || lab[i0]) continue;
    let sp = 0, np_ = 0;
    st[sp++] = i0; lab[i0] = 1;
    while (sp) {
      const p = st[--sp];
      if (np_ >= px.length) { const t = new Int32Array(px.length * 2); t.set(px); px = t; }
      px[np_++] = p;
      const y = (p / W) | 0, x = p - y * W;
      if (sp + 4 > st.length) { const t = new Int32Array(st.length * 2); t.set(st); st = t; }
      let q;
      if (y + 1 < H) { q = p + W; if (m[q] && !lab[q]) { lab[q] = 1; st[sp++] = q; } }
      if (y - 1 >= 0) { q = p - W; if (m[q] && !lab[q]) { lab[q] = 1; st[sp++] = q; } }
      if (x + 1 < W) { q = p + 1; if (m[q] && !lab[q]) { lab[q] = 1; st[sp++] = q; } }
      if (x - 1 >= 0) { q = p - 1; if (m[q] && !lab[q]) { lab[q] = 1; st[sp++] = q; } }
    }
    out.push(px.slice(0, np_));
  }
  return out;
}

// pull-push: lấp chỗ trọng số thấp bằng màu lan từ chỗ trọng số cao (kim tự tháp 2x2), 3 kênh
function pullpush(a, wt, w, h) {
  if (h < 4 || w < 4) return a;
  let mn = Infinity; for (let i = 0; i < w * h; i++) if (wt[i] < mn) mn = wt[i];
  if (mn > f32(.999)) return a;
  const H2 = (h + 1) >> 1, W2 = (w + 1) >> 1, n2 = H2 * W2;
  const As = [new Float32Array(n2), new Float32Array(n2), new Float32Array(n2)], Ws = new Float32Array(n2);
  const e6 = f32(1e-6);
  for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) {
    let s0 = 0, s1 = 0, s2 = 0, sw = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const yy = Math.min(2 * Y + dy, h - 1), xx = Math.min(2 * X + dx, w - 1), i = yy * w + xx, wv = wt[i];
      s0 += f32(a[0][i] * wv); s1 += f32(a[1][i] * wv); s2 += f32(a[2][i] * wv); sw += wv;
    }
    const j = Y * W2 + X, dd = Math.max(f32(sw), e6);
    As[0][j] = f32(f32(s0) / dd); As[1][j] = f32(f32(s1) / dd); As[2][j] = f32(f32(s2) / dd);
    Ws[j] = Math.min(1, Math.max(0, f32(sw)));
  }
  const C = pullpush(As, Ws, W2, H2);
  const out = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
  const up = new Float32Array(w * h), tmp = new Float32Array(w * h), acc = new Float64Array(w), acc2 = new Float64Array(w);
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < h; y++) { const o = y * w, oc = (y >> 1) * W2; for (let x = 0; x < w; x++) up[o + x] = C[c][oc + (x >> 1)]; }
    boxV(up, tmp, w, h, 1, acc, acc2); boxH(tmp, up, w, h, 1);
    const o = out[c], ac = a[c];
    for (let i = 0; i < w * h; i++) { const wv = wt[i]; o[i] = f32(f32(ac[i] * wv) + f32(up[i] * f32(1 - wv))); }
  }
  return out;
}

function inv3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
