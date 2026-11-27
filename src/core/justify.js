// Xếp hàng kiểu Flickr ("justified"): mỗi hàng cao bằng nhau, ảnh giữ đúng tỉ lệ, lấp kín bề ngang.
// Hàng cuối giữ chiều cao chuẩn (không kéo giãn ảnh lẻ). ratios = [rộng/cao, …]
export function justify(ratios, W, H, gap) {
  ratios = ratios.map((r) => (Number.isFinite(r) && r > 0 ? r : 1.5)); // ảnh thiếu kích thước (cao/rộng = 0) → tỉ lệ mặc định
  const boxes = [];
  let row = [], sum = 0, y = 0;
  const place = (h) => {
    let x = 0;
    row.forEach((i) => { const w = h * ratios[i]; boxes[i] = { x, y, w, h }; x += w + gap; });
    y += h + gap; row = []; sum = 0;
  };
  ratios.forEach((r, i) => {
    row.push(i); sum += r;
    if (sum * H + gap * (row.length - 1) >= W) place((W - gap * (row.length - 1)) / sum);
  });
  if (row.length) place(Math.min(H, (W - gap * (row.length - 1)) / sum));
  return { boxes, height: Math.max(0, y - gap) };
}
