// Kiểu màu nhanh (trước gọi Blend màu): 4 nhóm — Chân dung, Sự kiện, Phong cảnh, Sản phẩm & món ăn (gộp 2 nhóm cũ: 20 kiểu) × 10 kiểu màu dựng sẵn. Bấm một kiểu = đặt lại các thanh màu/ánh sáng theo kiểu đó (giữ Độ sáng của người dùng).
// v = giá trị thanh (cùng tên tham số trong photoeditor.js) · sh / mi / hi = phủ màu vùng tối / trung tính / sáng [sắc độ °, độ đậm 0..1]
// (0° đỏ · 30° cam · 55° vàng · 120° lục · 180° ngọc · 220° lam · 275° tím · 320° hồng) · cv = đường cong tổng [[vào, ra] …] (0..1).
// Dải Trộn màu: 0 Đỏ · 1 Cam (da người) · 2 Vàng · 3 Xanh lá · 4 Xanh ngọc · 5 Xanh dương · 6 Tím · 7 Hồng — h = lệch sắc, s = bão hoà, l = độ sáng.
const FADE = [[0, 0.06], [0.5, 0.5], [1, 0.96]]; // phim mờ: đen hơi bạc, trắng dịu
const FADE2 = [[0, 0.09], [0.3, 0.3], [0.75, 0.76], [1, 0.94]];
const SOFT_S = [[0, 0.03], [0.25, 0.22], [0.75, 0.79], [1, 0.98]]; // S nhẹ kiểu phim

export const BLENDS = {
  portrait: [
    { id: 'p1', n: 'Da sáng trong', v: { mids: 0.15, highlights: -0.15, shadows: 0.15, vib: 0.12, s1: -0.05, l1: 0.14, temp: 0.03, clarity: -0.05 } },
    { id: 'p2', n: 'Hồng phấn', v: { tint: 0.07, mids: 0.1, sat: -0.06, l1: 0.1, s7: 0.15 }, hi: [330, 0.18], cv: [[0, 0.04], [1, 1]] },
    { id: 'p3', n: 'Nắng vàng', v: { temp: 0.16, vib: 0.1, highlights: -0.12, h2: -0.12, l1: 0.08 }, sh: [30, 0.14], hi: [42, 0.3] },
    { id: 'p4', n: 'Phim Kodak', v: { contrast: 0.08, sat: -0.08, h3: -0.3, s3: -0.2, grain: 0.22 }, sh: [200, 0.12], hi: [40, 0.2], cv: SOFT_S },
    { id: 'p5', n: 'Phim Fuji', v: { temp: -0.05, contrast: 0.06, h3: 0.2, s5: -0.1, grain: 0.15, l1: 0.06 }, sh: [180, 0.16], hi: [50, 0.1], cv: FADE },
    { id: 'p6', n: 'Hàn Quốc', v: { mids: 0.2, shadows: 0.2, highlights: -0.2, contrast: -0.15, sat: -0.1, l1: 0.15, tint: 0.04, dehaze: -0.08 }, hi: [200, 0.06] },
    { id: 'p7', n: 'Đen trắng', v: { sat: -1, contrast: 0.22, clarity: 0.12, vignette: 0.18, grain: 0.18 } },
    { id: 'p8', n: 'Trầm mộc', v: { sat: -0.25, contrast: -0.05, clarity: 0.1, vignette: 0.2 }, sh: [210, 0.16], hi: [35, 0.1], cv: FADE2 },
    { id: 'p9', n: 'Điện ảnh', v: { contrast: 0.14, sat: -0.05, s4: 0.2, s5: -0.1, h5: -0.2, vignette: 0.15 }, sh: [190, 0.3], hi: [35, 0.22] },
    { id: 'p10', n: 'Cổ tích ấm', v: { temp: 0.1, tint: 0.05, mids: 0.1, contrast: -0.1, dehaze: -0.15, sat: 0.05 }, hi: [45, 0.2], cv: FADE },
  ],
  landscape: [
    { id: 'l1', n: 'Trời xanh', v: { vib: 0.3, s5: 0.25, l5: -0.15, dehaze: 0.18, clarity: 0.18, highlights: -0.25, shadows: 0.2 } },
    { id: 'l2', n: 'Hoàng hôn', v: { temp: 0.2, sat: 0.1, l1: 0.1, contrast: 0.1, highlights: -0.2 }, sh: [275, 0.16], hi: [30, 0.34] },
    { id: 'l3', n: 'Rừng thẳm', v: { h3: 0.15, s3: -0.1, l3: -0.15, contrast: 0.1, clarity: 0.15, temp: -0.03 }, sh: [170, 0.18] },
    { id: 'l4', n: 'Thu vàng', v: { h3: -0.6, s2: 0.2, s1: 0.2, temp: 0.12, contrast: 0.1 }, hi: [40, 0.2] },
    { id: 'l5', n: 'Biển ngọc', v: { h5: -0.3, s4: 0.3, l4: 0.1, temp: -0.05, dehaze: 0.15, vib: 0.2 } },
    { id: 'l6', n: 'Sương sớm', v: { dehaze: -0.25, contrast: -0.15, temp: -0.06, sat: -0.15, highlights: 0.1 }, hi: [210, 0.1], cv: FADE },
    { id: 'l7', n: 'Kịch tính', v: { contrast: 0.25, clarity: 0.35, dehaze: 0.25, highlights: -0.4, shadows: 0.3, sat: -0.1, vignette: 0.3 } },
    { id: 'l8', n: 'Velvia rực', v: { sat: 0.2, vib: 0.2, contrast: 0.2, s5: 0.15, s3: 0.15, l5: -0.1 }, sh: [230, 0.1] },
    { id: 'l9', n: 'Đêm phố', v: { temp: -0.12, contrast: 0.15, s6: 0.2, s7: 0.15, clarity: 0.15 }, sh: [220, 0.26], hi: [30, 0.2] },
    { id: 'l10', n: 'Đông lạnh', v: { temp: -0.2, sat: -0.2, highlights: 0.1, contrast: -0.05 }, hi: [200, 0.12], cv: FADE },
  ],
  event: [
    { id: 'e1', n: 'Cưới tinh khôi', v: { mids: 0.15, shadows: 0.15, highlights: -0.2, sat: -0.08, l1: 0.1, contrast: -0.05 }, hi: [40, 0.08] },
    { id: 'e2', n: 'Tiệc ấm', v: { temp: 0.12, vib: 0.15, contrast: 0.1, l1: 0.08 }, hi: [35, 0.2] },
    { id: 'e3', n: 'Sân khấu', v: { contrast: 0.2, vib: 0.25, clarity: 0.15, dehaze: 0.1, s6: 0.15, s7: 0.15 } },
    { id: 'e4', n: 'Phóng sự', v: { sat: -1, contrast: 0.3, clarity: 0.2, grain: 0.25, vignette: 0.15 } },
    { id: 'e5', n: 'Pastel nhẹ', v: { contrast: -0.2, sat: -0.15, mids: 0.15, tint: 0.05 }, hi: [320, 0.1], cv: FADE },
    { id: 'e6', n: 'Cổ điển ngà', v: { temp: 0.08, sat: -0.2, grain: 0.2 }, sh: [35, 0.12], hi: [45, 0.12], cv: FADE2 },
    { id: 'e7', n: 'Ánh đèn vàng', v: { temp: 0.15, tint: 0.03, highlights: -0.15, shadows: 0.15 }, sh: [25, 0.1], hi: [40, 0.25] },
    { id: 'e8', n: 'Lễ hội neon', v: { tint: 0.1, vib: 0.3, contrast: 0.15, s6: 0.2 }, sh: [280, 0.26], hi: [320, 0.15] },
    { id: 'e9', n: 'Trang trọng', v: { contrast: 0.15, sat: -0.12, clarity: 0.1, vignette: 0.25, highlights: -0.1 }, sh: [210, 0.12] },
    { id: 'e10', n: 'Kỷ niệm', v: { grain: 0.3, sat: -0.1, contrast: 0.05, vignette: 0.15 }, sh: [190, 0.12], hi: [40, 0.15], cv: FADE },
  ],
  product: [
    { id: 'r1', n: 'Sạch trắng', v: { highlights: 0.2, mids: 0.1, shadows: 0.1, sat: -0.05, temp: -0.03, clarity: 0.1 } },
    { id: 'r2', n: 'Sắc nét', v: { clarity: 0.35, sharp: 0.3, contrast: 0.1, dehaze: 0.1 } },
    { id: 'r3', n: 'Màu rực', v: { vib: 0.3, sat: 0.1, contrast: 0.15, clarity: 0.1 } },
    { id: 'r4', n: 'Sang tối', v: { contrast: 0.25, highlights: -0.15, shadows: -0.1, sat: -0.05, vignette: 0.35, clarity: 0.15 } },
    { id: 'r5', n: 'Tối giản', v: { contrast: -0.15, sat: -0.2, mids: 0.15, tint: 0.03 }, cv: FADE },
    { id: 'r6', n: 'Ấm gỗ', v: { temp: 0.14, contrast: 0.1, s1: 0.1 }, sh: [25, 0.1], hi: [35, 0.15] },
    { id: 'r7', n: 'Kim loại lạnh', v: { temp: -0.15, sat: -0.15, clarity: 0.25, contrast: 0.15 }, hi: [210, 0.1] },
    { id: 'r8', n: 'Mỹ phẩm hồng', v: { tint: 0.08, mids: 0.1, s7: 0.15, contrast: -0.05 }, hi: [330, 0.15] },
    { id: 'r9', n: 'Catalog', v: { contrast: 0.05, vib: 0.05, highlights: -0.1, shadows: 0.15, mids: 0.05 } },
    { id: 'r10', n: 'Nổi khối', v: { clarity: 0.3, contrast: 0.2, dehaze: 0.15, highlights: -0.25, shadows: 0.2, vignette: 0.15 } },
  ],
  food: [
    { id: 'f1', n: 'Ngon mắt', v: { temp: 0.08, vib: 0.25, s1: 0.15, s2: 0.1, l3: 0.05, clarity: 0.1, contrast: 0.1 } },
    { id: 'f2', n: 'Ấm bếp', v: { temp: 0.15, contrast: 0.1, s0: 0.1 }, hi: [40, 0.2] },
    { id: 'f3', n: 'Rau tươi', v: { s3: 0.25, l3: 0.1, h3: -0.1, vib: 0.2, clarity: 0.15 } },
    { id: 'f4', n: 'Cà phê mộc', v: { temp: 0.1, sat: -0.15, contrast: 0.05, vignette: 0.2 }, sh: [30, 0.15], cv: FADE },
    { id: 'f5', n: 'Ngọt ngào', v: { tint: 0.06, mids: 0.15, contrast: -0.1, sat: 0.05 }, hi: [330, 0.12] },
    { id: 'f6', n: 'Nướng giòn', v: { contrast: 0.2, clarity: 0.3, temp: 0.1, s1: 0.15, dehaze: 0.1, vignette: 0.15 } },
    { id: 'f7', n: 'Sáng tự nhiên', v: { mids: 0.15, shadows: 0.2, highlights: -0.15, vib: 0.1 } },
    { id: 'f8', n: 'Tối sang', v: { contrast: 0.2, shadows: -0.15, highlights: -0.1, vignette: 0.35, sat: -0.05, clarity: 0.15 }, hi: [40, 0.1] },
    { id: 'f9', n: 'Đồ uống mát', v: { temp: -0.1, s4: 0.2, s5: 0.15, clarity: 0.15, vib: 0.15 } },
    { id: 'f10', n: 'Hoài cổ', v: { grain: 0.2, sat: -0.1, temp: 0.05 }, sh: [190, 0.12], hi: [45, 0.18], cv: FADE },
  ],
};

BLENDS.product = [...BLENDS.product, ...BLENDS.food]; delete BLENDS.food; // gộp Sản phẩm + Đồ ăn thành 1 nhóm

// Các thanh do Blend màu điều khiển (Độ sáng không nằm trong đây: giữ nguyên của người dùng). Thanh không có trong kiểu → về mặc định.
export const BLEND_KEYS = ['contrast', 'highlights', 'mids', 'shadows', 'temp', 'tint', 'sat', 'vib', 'clarity', 'dehaze', 'vignette', 'grain', 'sharp',
  'gShX', 'gShY', 'gMiX', 'gMiY', 'gHiX', 'gHiY', ...['h', 's', 'l'].flatMap((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => t + i))];

// giá trị các thanh của một kiểu ở cường độ k (0 = không áp, 1 = đúng kiểu, 1.5 = mạnh hơn)
export function blendValues(b, k) {
  const out = {};
  for (const key of BLEND_KEYS) out[key] = 0;
  for (const [key, val] of Object.entries(b.v)) out[key] = Math.max(-1, Math.min(1, val * k));
  for (const [z, w] of [['Sh', b.sh], ['Mi', b.mi], ['Hi', b.hi]]) if (w) { const a = w[1] * k, t = (w[0] * Math.PI) / 180; out['g' + z + 'X'] = Math.min(1, a) * Math.cos(t); out['g' + z + 'Y'] = Math.min(1, a) * Math.sin(t); }
  return out;
}
// đường cong tổng của kiểu ở cường độ k: kéo các điểm về đường chéo khi k nhỏ
export function blendCurve(b, k) {
  if (!b.cv) return null;
  const t = Math.min(1, k);
  return b.cv.map(([x, y]) => [x, x + (y - x) * t]);
}
