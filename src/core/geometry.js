// Khung nhìn của ảnh: Xoay 90° + Lật gương + Xoay nghiêng + Cắt, gom thành MỘT phép biến đổi affine.
// Mọi toạ độ 0..1, y hướng xuống. "gốc" = ảnh vừa mở · "khung" = ảnh sau xoay/lật/nghiêng (khung cắt đo trên đây) · "ra" = ảnh đang hiện / xuất.
// Xử lý ảnh (da, mặt nạ, cọ, xoá mụn) vẫn nằm trên ảnh gốc, nên xoay/lật không làm lệch những gì đã chỉnh.
export const GEO_ID = { r: 0, fh: false, a: 0 }; // r: xoay cùng chiều kim đồng hồ 0/90/180/270 · fh: lật ngang (sau khi xoay) · a: nghiêng −45…45 độ
export const geoIsId = (g) => !g || (!g.r && !g.fh && !g.a);

export function makeView(sw, sh, geo, crop) {
  const g = geo || GEO_ID, c = crop || [0, 0, 1, 1], side = g.r % 180 !== 0;
  const Fw = side ? sh : sw, Fh = side ? sw : sh;
  const t = (g.a || 0) * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t);
  const k = Math.abs(cs) + Math.abs(sn) * Math.max(Fw / Fh, Fh / Fw); // phóng vừa đủ để nghiêng không lộ góc trống (như Lightroom)
  const map = ([ox, oy]) => { // ra → gốc
    const px = (c[0] + ox * c[2] - 0.5) * Fw, py = (c[1] + oy * c[3] - 0.5) * Fh;
    let qx = (px * cs + py * sn) / k; const qy = (-px * sn + py * cs) / k;
    if (g.fh) qx = -qx;
    const [x, y] = g.r === 90 ? [qy, -qx] : g.r === 180 ? [-qx, -qy] : g.r === 270 ? [-qy, qx] : [qx, qy];
    return [x / sw + 0.5, y / sh + 0.5];
  };
  const b = map([0, 0]), ex = map([1, 0]), ey = map([0, 1]);
  const a00 = ex[0] - b[0], a01 = ey[0] - b[0], a10 = ex[1] - b[1], a11 = ey[1] - b[1], det = a00 * a11 - a01 * a10 || 1;
  const inv = ([x, y]) => { const dx = x - b[0], dy = y - b[1]; return [(a11 * dx - a01 * dy) / det, (-a10 * dx + a00 * dy) / det]; }; // gốc → ra
  const W = Math.max(1, Math.round(Fw * c[2] / k)), H = Math.max(1, Math.round(Fh * c[3] / k));
  return {
    W, H, Fw, Fh, map, inv,
    key: [g.r, g.fh ? 1 : 0, g.a, ...c].join(','),
    // cho WebGL (y hướng lên cả hai phía): vuv = (dot(m.xy, uv), dot(m.zw, uv)) + t
    glM: [a00, -a01, -a10, a11], glT: [b[0] + a01, 1 - b[1] - a11],
    // vẽ ảnh gốc theo khung nhìn này vào canvas 2D cỡ w×h
    draw(ctx, src, w, h) {
      const o = inv([0, 0]), u = inv([1, 0]), v = inv([0, 1]);
      ctx.save();
      ctx.setTransform((u[0] - o[0]) * w / src.width, (u[1] - o[1]) * h / src.width, (v[0] - o[0]) * w / src.height, (v[1] - o[1]) * h / src.height, o[0] * w, o[1] * h);
      ctx.drawImage(src, 0, 0);
      ctx.restore();
    },
  };
}
