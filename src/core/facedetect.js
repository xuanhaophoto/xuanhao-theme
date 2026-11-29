// Nhận diện khuôn mặt bằng MediaPipe Face Landmarker (Google), chạy ngay trên máy khách: ảnh không rời máy.
// Trả về, cho mỗi khuôn mặt, 478 điểm [x, y] đã chuẩn hoá (0..1, gốc ở góc trên trái ảnh GỐC).
// Bộ dò của MediaPipe nhìn ảnh rất nhỏ (~128px) và chỉ quen mặt gần thẳng đứng → mặt nghiêng nhiều hoặc mặt nhỏ trong ảnh toàn thân hay bị bỏ sót.
// Nên dò nhiều lượt: cả ảnh → xoay ảnh vài góc → cắt từng vùng phóng to; điểm tìm được đổi ngược về toạ độ ảnh gốc.
// Thư viện + mô hình chỉ tải khi khách mở ảnh đầu tiên (import động), file nằm trong theme (Vite phát ra dist/assets).
import wasmLoader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import modelUrl from '../assets/face_landmarker.task?url';

let landmarker = null;
let chain = Promise.resolve(); // MediaPipe chỉ chạy được MỘT ảnh một lúc (hai lệnh sát nhau bị lỗi "timestamp mismatch") → xếp hàng
const BASE = 1280; // cạnh dài ảnh đem dò (nhanh mà vẫn đủ chi tiết)
const ANGLES = [-25, 25, -50, 50, -90, 90]; // các góc thử xoay khi chưa thấy mặt

async function lm() {
  if (!landmarker) {
    const { FaceLandmarker } = await import('@mediapipe/tasks-vision');
    landmarker = await FaceLandmarker.createFromOptions(
      { wasmLoaderPath: wasmLoader, wasmBinaryPath: wasmBinary },
      { baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 5, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3 },
    );
  }
  return landmarker;
}
const queued = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

const scaled = (src, long) => { // bản thu nhỏ (cạnh dài ≤ long) để dò cho nhanh
  const k = Math.min(1, long / Math.max(src.width, src.height));
  if (k === 1) return src;
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
};
// dò trên một vùng (sx, sy, sw, sh) của ảnh `src`, xoay `deg` độ; trả điểm theo toạ độ 0..1 của `src`
function detectRegion(L, src, sx, sy, sw, sh, deg, out = 900) {
  const k = out / Math.max(sw, sh), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const r = (deg * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
  const W = Math.ceil(Math.abs(w * cos) + Math.abs(h * sin)), H = Math.ceil(Math.abs(w * sin) + Math.abs(h * cos));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.translate(W / 2, H / 2); x.rotate(r); x.drawImage(src, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  const faces = L.detect(c).faceLandmarks || [];
  return faces.map((f) => f.map((p) => {
    const dx = p.x * W - W / 2, dy = p.y * H - H / 2;              // điểm trên ảnh đã xoay, lấy tâm làm gốc
    const ux = dx * cos + dy * sin, uy = -dx * sin + dy * cos;       // xoay ngược về
    return [(sx + (ux + w / 2) / k) / src.width, (sy + (uy + h / 2) / k) / src.height];
  }));
}
// bỏ khuôn mặt trùng (cùng một người tìm thấy ở hai vùng cắt): so vị trí đầu mũi
function dedupe(list) {
  const out = [];
  for (const f of list) {
    const size = Math.hypot(f[10][0] - f[152][0], f[10][1] - f[152][1]);
    if (!out.some((g) => Math.hypot(g[1][0] - f[1][0], g[1][1] - f[1][1]) < size * 0.4)) out.push(f);
  }
  return out;
}

async function findFaces(canvas) {
  const L = await lm(), src = scaled(canvas, BASE), W = src.width, H = src.height;
  let faces = dedupe(detectRegion(L, src, 0, 0, W, H, 0, Math.max(W, H))); // 1) cả ảnh, đứng thẳng
  if (faces.length) return faces;
  for (const a of ANGLES) { faces = dedupe(detectRegion(L, src, 0, 0, W, H, a, 1000)); if (faces.length) return faces; } // 2) mặt nghiêng: xoay ảnh
  // 3) mặt nhỏ (ảnh toàn thân, ảnh nhóm): cắt từng vùng trên ảnh ĐỦ NÉT rồi phóng to. Vùng lớn thử cả nghiêng nhẹ; chưa thấy thì chia vùng nhỏ hơn
  const CW = canvas.width, CH = canvas.height, found = [];
  const grid = (frac, angles) => {
    const s = Math.min(CW, CH) * frac, step = s * 0.7, xs = [], ys = [];
    for (let x = 0; ; x += step) { xs.push(Math.min(x, CW - s)); if (x + s >= CW) break; }
    for (let y = 0; ; y += step) { ys.push(Math.min(y, CH - s)); if (y + s >= CH) break; }
    for (const y of ys) for (const x of xs) for (const a of angles) { const f = detectRegion(L, canvas, x, y, s, s, a, 900); if (f.length) { found.push(...f); break; } }
  };
  grid(0.6, [0, -30, 30]);
  if (!found.length) grid(0.32, [0]);
  return dedupe(found);
}
// khách chỉ giúp: dò quanh điểm (nx, ny) (0..1) với vài cỡ vùng và nhiều góc xoay, trên ảnh đủ nét
async function findAround(canvas, nx, ny) {
  const L = await lm(), W = canvas.width, H = canvas.height;
  for (const frac of [0.2, 0.35, 0.55, 0.85]) {
    const s = Math.min(W, H) * frac, x = Math.min(W - s, Math.max(0, nx * W - s / 2)), y = Math.min(H - s, Math.max(0, ny * H - s / 2));
    for (const a of [0, -25, 25, -50, 50, -90, 90, 180]) { const f = detectRegion(L, canvas, x, y, s, s, a, 900); if (f.length) return dedupe(f); }
  }
  return [];
}

// khách khoanh vùng (x0, y0, x1, y1 theo 0..1): cắt vùng vuông quanh đó (rộng dần) và thử nhiều góc xoay
async function findInBox(canvas, x0, y0, x1, y1) {
  const L = await lm(), W = canvas.width, H = canvas.height;
  const cx = ((x0 + x1) / 2) * W, cy = ((y0 + y1) / 2) * H, side = Math.max((x1 - x0) * W, (y1 - y0) * H);
  for (const k of [1.3, 1.0, 1.8]) {
    const s = Math.min(Math.min(W, H), side * k), x = Math.min(W - s, Math.max(0, cx - s / 2)), y = Math.min(H - s, Math.max(0, cy - s / 2));
    for (const a of [0, -25, 25, -50, 50, -90, 90, 180]) { const f = detectRegion(L, canvas, x, y, s, s, a, 900); if (f.length) return dedupe(f); }
  }
  return [];
}

export const detectFaces = (canvas) => queued(() => findFaces(canvas));
export const detectInBox = (canvas, x0, y0, x1, y1) => queued(() => findInBox(canvas, x0, y0, x1, y1));
export const detectAround = (canvas, nx, ny) => queued(() => findAround(canvas, nx, ny));
