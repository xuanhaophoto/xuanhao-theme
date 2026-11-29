// Xoá mụn kiểu "Spot Healing": khách bấm vào một nốt → lấy một mảng da sạch gần đó đắp lên, rồi chỉnh màu theo viền để liền mạch.
// Chạy trên ImageData (CPU) của ảnh gốc; photoeditor đẩy lại vùng đã sửa lên GPU. Kết quả chỉ phụ thuộc (toạ độ, bán kính) → làm lại y hệt khi Hoàn tác/Làm lại.
// img: ImageData · cx, cy, r: điểm ảnh. Trả về vùng đã đổi [x0, y0, x1, y1] (hoặc null).

const N = 32; // số điểm mẫu trên vòng viền

export function healSpot(img, cx, cy, r) {
  const W = img.width, H = img.height, d = img.data;
  r = Math.max(2, r);
  const R = Math.ceil(r * 1.3), ringR = r * 1.4;
  const at = (x, y) => { const xi = Math.min(W - 1, Math.max(0, Math.round(x))), yi = Math.min(H - 1, Math.max(0, Math.round(y))); return (yi * W + xi) * 4; };
  const ring = (ox, oy) => { const out = new Float32Array(N * 3); for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2, i = at(ox + Math.cos(a) * ringR, oy + Math.sin(a) * ringR); out[k * 3] = d[i]; out[k * 3 + 1] = d[i + 1]; out[k * 3 + 2] = d[i + 2]; } return out; };
  const T = ring(cx, cy);
  // chọn mảng da nguồn: 12 hướng quanh nốt, cách ~2.7r; ưu tiên chỗ có viền giống viền nốt và bên trong ít lộn xộn (không có mụn khác)
  let best = null, bestScore = Infinity;
  for (const dist of [2.7, 3.6]) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, sx = cx + Math.cos(a) * dist * r, sy = cy + Math.sin(a) * dist * r;
    if (sx - R < 0 || sy - R < 0 || sx + R >= W || sy + R >= H) continue;
    const S = ring(sx, sy);
    let diff = 0; for (let i = 0; i < N * 3; i++) diff += Math.abs(S[i] - T[i]);
    let m = 0, m2 = 0, n = 0;
    for (let yy = -r; yy <= r; yy += Math.max(1, r / 4)) for (let xx = -r; xx <= r; xx += Math.max(1, r / 4)) {
      if (xx * xx + yy * yy > r * r) continue;
      const i = at(sx + xx, sy + yy), l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; m += l; m2 += l * l; n++;
    }
    const sd = Math.sqrt(Math.max(0, m2 / n - (m / n) ** 2));
    const score = diff / (N * 3) + sd * 1.5;
    if (score < bestScore) { bestScore = score; best = { sx, sy, S }; }
  }
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  // đọc trước toàn bộ điểm nguồn (tránh đọc phải điểm vừa sửa)
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, dd = Math.hypot(dx, dy); if (dd > R) continue;
    const t = dd <= r ? 1 : 1 - (dd - r) / (R - r), a = t * t * (3 - 2 * t); // mép mềm
    // độ lệch màu nội suy theo góc trên vòng viền → miếng đắp khớp màu với da xung quanh
    const f = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * N, k0 = Math.floor(f) % N, k1 = (k0 + 1) % N, w = f - Math.floor(f);
    const i = (y * W + x) * 4, px = [];
    for (let c = 0; c < 3; c++) {
      const tc = T[k0 * 3 + c] * (1 - w) + T[k1 * 3 + c] * w;
      let v;
      if (best) { const sc = best.S[k0 * 3 + c] * (1 - w) + best.S[k1 * 3 + c] * w; v = d[at(best.sx + dx, best.sy + dy) + c] + (tc - sc); }
      else v = tc; // sát mép ảnh, không có chỗ lấy da: tô màu viền cho mịn
      px.push(d[i + c] * (1 - a) + v * a);
    }
    out.push(i, px[0], px[1], px[2]);
  }
  for (let j = 0; j < out.length; j += 4) { const i = out[j]; d[i] = out[j + 1]; d[i + 1] = out[j + 2]; d[i + 2] = out[j + 3]; }
  return [x0, y0, x1, y1];
}
