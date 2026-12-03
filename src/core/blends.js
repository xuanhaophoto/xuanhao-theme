// Bộ 36 Kiểu màu Pro (6 nhóm phong cách thực dụng chuẩn Studio & Nhiếp ảnh Việt Nam)
// v = giá trị thanh (cùng tên tham số trong photoeditor.js; giữ nguyên Độ sáng exposure của người dùng)
// sh / mi / hi = Phối màu OKLab [sắc độ °, độ đậm 0..1] (0° đỏ · 30° cam · 55° vàng · 120° lục · 180° ngọc · 215° lam · 275° tím · 330° hồng)
// cv = đường cong tổng [[vào, ra] …], luma = true để giữ sắc da không ám cam khi uốn đường cong
// Dải Trộn màu OKLab: 0 Đỏ · 1 Cam (da người) · 2 Vàng · 3 Xanh lá · 4 Xanh ngọc · 5 Xanh dương · 6 Tím · 7 Hồng

const CV_CLEAN   = [[0, 0], [0.22, 0.21], [0.52, 0.55], [0.82, 0.845], [1, 1]];
const CV_SOFT_S  = [[0, 0], [0.18, 0.155], [0.38, 0.36], [0.72, 0.745], [0.90, 0.92], [1, 1]];
const CV_KOREA   = [[0, 0.018], [0.22, 0.26], [0.52, 0.565], [0.82, 0.855], [1, 0.985]];
const CV_PORTRA  = [[0, 0.028], [0.22, 0.205], [0.52, 0.535], [0.82, 0.84], [1, 0.972]];
const CV_FUJI    = [[0, 0.036], [0.24, 0.25], [0.55, 0.57], [0.84, 0.86], [1, 0.978]];
const CV_MATTE   = [[0, 0.048], [0.24, 0.225], [0.55, 0.545], [0.82, 0.82], [1, 0.95]];
const CV_CINEMA  = [[0, 0.012], [0.20, 0.16], [0.48, 0.46], [0.78, 0.80], [1, 0.97]];
const CV_VOGUE   = [[0, 0], [0.18, 0.145], [0.46, 0.45], [0.78, 0.81], [1, 0.985]];
const CV_MONO_S  = [[0, 0], [0.16, 0.115], [0.48, 0.475], [0.78, 0.825], [1, 1]];
const CV_LOWKEY  = [[0, 0], [0.22, 0.13], [0.50, 0.43], [0.78, 0.78], [1, 0.96]];

export const BLEND_CATS = [
  { id: 'studio',  sec: 'bl-studio',  t: 'Studio & Chân dung' },
  { id: 'film',    sec: 'bl-film',    t: 'Phim & Nhật Bản' },
  { id: 'outdoor', sec: 'bl-outdoor', t: 'Nắng & Ngoại cảnh' },
  { id: 'wedding', sec: 'bl-wedding', t: 'Cưới & Tiệc' },
  { id: 'cinema',  sec: 'bl-cinema',  t: 'Điện ảnh & Cổ điển' },
  { id: 'mono',    sec: 'bl-mono',    t: 'Đen trắng Pro' },
];

export const BLENDS = {
  studio: [
    { id: 'st1', n: 'Studio Trong Trẻo', luma: true, cv: CV_CLEAN,
      v: { highlights: -0.14, shadows: 0.14, whites: 0.08, blacks: -0.04, mids: 0.10, vib: 0.10, s1: -0.05, l1: 0.10, s0: 0.08, clarity: 0.06, dehaze: 0.04 } },
    { id: 'st2', n: 'Hàn Quốc Sữa', luma: true, cv: CV_KOREA,
      v: { contrast: -0.08, highlights: -0.18, shadows: 0.18, mids: 0.14, tint: 0.04, sat: -0.07, l1: 0.14, s1: -0.08, s2: -0.14, bloom: 0.12, bloomR: 0.55, bloomT: 0.68 },
      hi: [340, 0.08] },
    { id: 'st3', n: 'Hồng Phấn Ngọt', luma: true, cv: CV_CLEAN,
      v: { tint: 0.07, highlights: -0.12, shadows: 0.12, mids: 0.09, sat: -0.04, vib: 0.08, l1: 0.11, s7: 0.16, h0: -0.06, bloom: 0.14, bloomR: 0.50, bloomT: 0.65 },
      hi: [332, 0.14], sh: [290, 0.05] },
    { id: 'st4', n: 'Ánh Ngọc Trai', luma: true, cv: CV_SOFT_S,
      v: { highlights: -0.10, shadows: 0.12, whites: 0.12, mids: 0.08, temp: -0.03, tint: 0.03, vib: 0.08, l1: 0.12, s1: -0.06, s2: -0.16, bloom: 0.16, bloomR: 0.52, bloomT: 0.72 },
      hi: [215, 0.06] },
    { id: 'st5', n: 'Beauty Sắc Khối', luma: true, cv: CV_SOFT_S,
      v: { contrast: 0.12, highlights: -0.16, shadows: 0.08, blacks: -0.08, clarity: 0.14, sharp: 0.12, vib: 0.08, s1: -0.04, l1: 0.06, vignette: 0.10 },
      sh: [215, 0.06], hi: [38, 0.07] },
    { id: 'st6', n: 'Tạp Chí Vogue', luma: true, cv: CV_VOGUE,
      v: { contrast: 0.14, highlights: -0.18, blacks: -0.10, sat: -0.12, vib: 0.06, h2: -0.14, s2: -0.22, s3: -0.28, l1: 0.07, clarity: 0.10, vignette: 0.16 },
      sh: [210, 0.10], hi: [40, 0.10] },
  ],
  film: [
    { id: 'fm1', n: 'Kodak Portra 400', luma: false, cv: CV_PORTRA,
      v: { temp: 0.07, contrast: 0.04, highlights: -0.16, shadows: 0.14, sat: -0.06, vib: 0.08, h3: -0.22, s3: -0.18, l1: 0.08, s2: -0.08, grain: 0.16, grainSize: 0.32 },
      sh: [195, 0.08], hi: [40, 0.14] },
    { id: 'fm2', n: 'Fuji Pro 400H', luma: false, cv: CV_FUJI,
      v: { temp: -0.05, tint: 0.02, highlights: -0.14, shadows: 0.16, sat: -0.08, h3: 0.18, s3: -0.10, s4: 0.14, l1: 0.10, grain: 0.14, grainSize: 0.28 },
      sh: [182, 0.14], hi: [48, 0.08] },
    { id: 'fm3', n: 'Nhật Thanh Xuân', luma: true, cv: CV_KOREA,
      v: { temp: -0.08, highlights: -0.12, shadows: 0.20, mids: 0.12, contrast: -0.06, h5: -0.16, s5: 0.14, l5: 0.08, s4: 0.16, l1: 0.12, s2: -0.14 },
      sh: [198, 0.12], hi: [200, 0.06] },
    { id: 'fm4', n: 'Kodak Gold 200', luma: false, cv: CV_PORTRA,
      v: { temp: 0.13, contrast: 0.08, highlights: -0.14, shadows: 0.08, vib: 0.10, h2: -0.10, s2: 0.12, h3: -0.26, s3: -0.14, grain: 0.20, grainSize: 0.35 },
      sh: [34, 0.10], hi: [44, 0.22] },
    { id: 'fm5', n: 'CineStill 800T', luma: false, cv: CV_CINEMA,
      v: { temp: -0.10, contrast: 0.12, highlights: -0.18, shadows: 0.10, s4: 0.18, s5: 0.12, s0: 0.14, bloom: 0.22, bloomR: 0.45, bloomT: 0.72, grain: 0.18 },
      sh: [196, 0.22], hi: [28, 0.20] },
    { id: 'fm6', n: 'Phim Nhựa 35mm', luma: false, cv: CV_MATTE,
      v: { temp: 0.04, contrast: 0.05, sat: -0.14, h3: -0.24, s3: -0.24, s5: -0.16, vignette: 0.14, grain: 0.24, grainSize: 0.38 },
      sh: [185, 0.12], hi: [42, 0.14] },
  ],
  outdoor: [
    { id: 'od1', n: 'Nắng Mật Ong', luma: true, cv: CV_CLEAN,
      v: { temp: 0.14, tint: 0.03, highlights: -0.18, shadows: 0.14, vib: 0.12, h2: -0.14, s2: 0.12, h3: -0.24, l1: 0.08, bloom: 0.18, bloomR: 0.58, bloomT: 0.66 },
      sh: [32, 0.10], hi: [42, 0.24] },
    { id: 'od2', n: 'Ngoại Cảnh Trong', luma: true, cv: CV_CLEAN,
      v: { highlights: -0.22, shadows: 0.22, whites: 0.10, dehaze: 0.10, clarity: 0.10, vib: 0.16, h3: 0.08, s3: 0.10, s5: 0.14, l1: 0.08 } },
    { id: 'od3', n: 'Biển Xanh Ngọc', luma: true, cv: CV_SOFT_S,
      v: { temp: -0.04, highlights: -0.20, shadows: 0.16, dehaze: 0.12, vib: 0.18, h5: -0.28, s4: 0.28, l4: 0.08, l5: -0.08, l1: 0.08 },
      sh: [192, 0.10], hi: [40, 0.10] },
    { id: 'od4', n: 'Thu Vàng Lãng Mạn', luma: true, cv: CV_PORTRA,
      v: { temp: 0.11, highlights: -0.16, shadows: 0.10, contrast: 0.06, h3: -0.58, s3: -0.10, h2: -0.16, s2: 0.16, s1: 0.06, l1: 0.06 },
      sh: [28, 0.10], hi: [38, 0.18] },
    { id: 'od5', n: 'Nàng Thơ Mơ Màng', luma: true, cv: CV_KOREA,
      v: { temp: 0.05, tint: 0.05, contrast: -0.12, highlights: -0.16, shadows: 0.18, mids: 0.12, sat: -0.08, dehaze: -0.10, l1: 0.12, bloom: 0.24, bloomR: 0.62, bloomT: 0.60 },
      hi: [35, 0.14], sh: [280, 0.06] },
    { id: 'od6', n: 'Rừng Xanh Trầm', luma: true, cv: CV_CINEMA,
      v: { temp: -0.03, contrast: 0.10, highlights: -0.20, shadows: 0.08, h3: 0.18, s3: -0.16, l3: -0.18, s2: -0.22, l1: 0.08, clarity: 0.10, vignette: 0.18 },
      sh: [172, 0.16], hi: [42, 0.08] },
  ],
  wedding: [
    { id: 'wd1', n: 'Cưới Tinh Khôi', luma: true, cv: CV_CLEAN,
      v: { highlights: -0.22, shadows: 0.18, whites: 0.10, mids: 0.12, sat: -0.06, vib: 0.08, s2: -0.22, l2: 0.08, l1: 0.10, s1: -0.05 },
      hi: [42, 0.06] },
    { id: 'wd2', n: 'Tiệc Đèn Ấm', luma: true, cv: CV_SOFT_S,
      v: { temp: -0.06, tint: 0.04, highlights: -0.22, shadows: 0.16, vib: 0.12, s2: -0.18, l1: 0.08, clarity: 0.08, bloom: 0.10, bloomR: 0.48, bloomT: 0.72 },
      hi: [38, 0.14] },
    { id: 'wd3', n: 'Châu Âu Thanh Lịch', luma: true, cv: CV_VOGUE,
      v: { contrast: 0.08, highlights: -0.20, shadows: 0.12, sat: -0.14, h3: -0.20, s3: -0.34, l3: -0.10, s2: -0.20, l1: 0.09, vignette: 0.12 },
      sh: [205, 0.10], hi: [42, 0.10] },
    { id: 'wd4', n: 'Áo Dài Đỏ Son', luma: true, cv: CV_SOFT_S,
      v: { highlights: -0.16, shadows: 0.12, whites: 0.08, vib: 0.10, s0: 0.16, l0: -0.05, l1: 0.12, s1: -0.06, s2: -0.10, clarity: 0.08 },
      hi: [38, 0.08] },
    { id: 'wd5', n: 'Dạ Tiệc Sang Trọng', luma: true, cv: CV_CINEMA,
      v: { contrast: 0.15, highlights: -0.18, shadows: 0.08, blacks: -0.08, sat: -0.06, vib: 0.12, clarity: 0.12, vignette: 0.22 },
      sh: [218, 0.14], hi: [38, 0.14] },
    { id: 'wd6', n: 'Kỷ Niệm Ngọt Ngào', luma: false, cv: CV_PORTRA,
      v: { temp: 0.08, tint: 0.04, highlights: -0.14, shadows: 0.14, contrast: -0.04, sat: -0.08, l1: 0.10, bloom: 0.14, bloomR: 0.55, bloomT: 0.66, grain: 0.10 },
      sh: [35, 0.08], hi: [40, 0.16] },
  ],
  cinema: [
    { id: 'cn1', n: 'Teal & Orange', luma: true, cv: CV_CINEMA,
      v: { contrast: 0.14, highlights: -0.18, shadows: 0.08, sat: -0.06, h5: -0.18, s4: 0.22, s5: -0.08, s1: 0.08, l1: 0.04, clarity: 0.10, vignette: 0.16 },
      sh: [192, 0.26], hi: [34, 0.20] },
    { id: 'cn2', n: 'Hồng Kông 90s', luma: false, cv: CV_MATTE,
      v: { temp: 0.06, tint: -0.04, contrast: 0.12, highlights: -0.16, s0: 0.16, s3: 0.10, s4: 0.18, bloom: 0.20, bloomR: 0.50, bloomT: 0.68, grain: 0.22, vignette: 0.18 },
      sh: [168, 0.24], hi: [44, 0.22] },
    { id: 'cn3', n: 'Trầm Ấm Cà Phê', luma: false, cv: CV_MATTE,
      v: { temp: 0.10, contrast: 0.06, highlights: -0.18, shadows: 0.06, sat: -0.22, h3: -0.35, s3: -0.38, s5: -0.28, l1: 0.04, clarity: 0.08, vignette: 0.22 },
      sh: [28, 0.16], hi: [38, 0.14] },
    { id: 'cn4', n: 'Cổ Điển Châu Âu', luma: false, cv: CV_PORTRA,
      v: { temp: 0.07, contrast: 0.08, highlights: -0.20, sat: -0.24, h3: -0.26, s3: -0.32, s5: -0.22, clarity: 0.08, vignette: 0.20, grain: 0.14 },
      sh: [212, 0.14], hi: [40, 0.16] },
    { id: 'cn5', n: 'Phố Đêm Neon', luma: true, cv: CV_CINEMA,
      v: { temp: -0.12, contrast: 0.16, highlights: -0.20, shadows: 0.12, s4: 0.20, s6: 0.22, s7: 0.18, clarity: 0.14, bloom: 0.18, bloomR: 0.45, bloomT: 0.70 },
      sh: [228, 0.24], hi: [330, 0.16] },
    { id: 'cn6', n: 'Vintage Nâu Phim', luma: false, cv: CV_MATTE,
      v: { temp: 0.12, contrast: -0.02, sat: -0.26, s1: 0.08, s3: -0.30, grain: 0.24, grainSize: 0.36, vignette: 0.20 },
      sh: [36, 0.18], hi: [46, 0.18] },
  ],
  mono: [
    { id: 'mn1', n: 'Đen Trắng Leica', luma: false, cv: CV_MONO_S,
      v: { sat: -1, contrast: 0.24, highlights: -0.12, shadows: 0.06, blacks: -0.10, clarity: 0.18, l1: 0.08, vignette: 0.18, grain: 0.14 } },
    { id: 'mn2', n: 'B&W Chân Dung Dịu', luma: false, cv: CV_PORTRA,
      v: { sat: -1, contrast: 0.08, highlights: -0.14, shadows: 0.16, mids: 0.08, l1: 0.14, clarity: 0.04, grain: 0.10, vignette: 0.10 } },
    { id: 'mn3', n: 'Phóng Sự Tri-X', luma: false, cv: CV_MONO_S,
      v: { sat: -1, contrast: 0.32, blacks: -0.14, clarity: 0.24, dehaze: 0.10, grain: 0.30, grainSize: 0.42, vignette: 0.16 } },
    { id: 'mn4', n: 'B&W Nâu Bạch Kim', luma: false, cv: CV_PORTRA,
      v: { sat: -1, contrast: 0.16, highlights: -0.10, shadows: 0.10, clarity: 0.12, grain: 0.14, vignette: 0.18 },
      sh: [36, 0.16], hi: [44, 0.14] },
    { id: 'mn5', n: 'High-Key Tinh Khiết', luma: false, cv: CV_KOREA,
      v: { sat: -1, contrast: -0.06, highlights: 0.14, whites: 0.16, shadows: 0.24, mids: 0.18, l1: 0.18 } },
    { id: 'mn6', n: 'Low-Key Kịch Tính', luma: false, cv: CV_LOWKEY,
      v: { sat: -1, contrast: 0.28, highlights: -0.16, shadows: -0.18, blacks: -0.16, clarity: 0.20, vignette: 0.36 } },
  ],
};

// Các thanh do Kiểu màu điều khiển (giữ nguyên Độ sáng exposure, da, mặt, trang điểm của người dùng)
const BLEND_DEFAULTS = { bloomR: 0.5, bloomT: 0.5, grainSize: 0.3, vigSoft: 0.5, vigRound: 0.5 };
export const BLEND_KEYS = [
  'contrast', 'highlights', 'mids', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'sat', 'vib',
  'clarity', 'dehaze', 'vignette', 'grain', 'grainSize', 'sharp', 'bloom', 'bloomR', 'bloomT',
  'gShX', 'gShY', 'gShL', 'gMiX', 'gMiY', 'gMiL', 'gHiX', 'gHiY', 'gHiL',
  ...['h', 's', 'l'].flatMap((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => t + i)),
];

// giá trị các thanh của một kiểu ở cường độ k (0 = không áp, 1 = đúng kiểu, 1.5 = mạnh hơn)
export function blendValues(b, k) {
  const out = {};
  for (const key of BLEND_KEYS) out[key] = BLEND_DEFAULTS[key] ?? 0;
  if (!b || !b.v || k <= 0) return out;
  for (const [key, val] of Object.entries(b.v)) {
    if (key in BLEND_DEFAULTS) out[key] = val;
    else if (key === 'sat' && val <= -0.99) out[key] = Math.max(-1, -Math.min(1, k)); // Đen trắng: 100% là B&W chuẩn, kéo thấp hơn để pha màu nhẹ
    else out[key] = Math.max(-1, Math.min(1, val * k));
  }
  for (const [z, w] of [['Sh', b.sh], ['Mi', b.mi], ['Hi', b.hi]]) {
    if (w) {
      const a = Math.min(1, w[1] * k), t = (w[0] * Math.PI) / 180;
      out['g' + z + 'X'] = a * Math.cos(t);
      out['g' + z + 'Y'] = a * Math.sin(t);
    }
  }
  return out;
}

// đường cong tổng của kiểu ở cường độ k: kéo các điểm về đường chéo khi k nhỏ
export function blendCurve(b, k) {
  if (!b?.cv || k <= 0) return null;
  const t = Math.min(1.25, k);
  return b.cv.map(([x, y]) => [x, Math.min(1, Math.max(0, x + (y - x) * t))]);
}
