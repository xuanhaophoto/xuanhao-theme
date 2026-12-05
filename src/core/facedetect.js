// Nhận diện khuôn mặt bằng MediaPipe (Google), chạy ngay trên máy khách: ảnh không rời máy.
// Trả về, cho mỗi khuôn mặt, 478 điểm [x, y] đã chuẩn hoá (0..1, gốc ở góc trên trái ảnh GỐC).
//
// Làm lại 30.11 (bản cũ dò thẳng cả ảnh → ảnh đông người chỉ bắt 1–2 mặt, mặt xa bị lệch, hay nhận nhầm váy/áo/bụi cây):
//  1) DÒ KHUNG MẶT: bộ dò nhanh (face_detector.tflite, tách từ gói face_landmarker.task) quét cả ảnh + từng ô ở 3 cỡ
//     (mặt to → mặt rất nhỏ trong ảnh nhóm), thêm 2 góc nghiêng ±30° cho đầu ngửa/nghiêng; gộp các khung trùng.
//  2) ĐẶT ĐIỂM MẶT: với từng khung, cắt sát quanh mặt trên ảnh ĐỦ NÉT, xoay cho hai mắt nằm ngang, rồi mới chạy bộ 478 điểm
//     → mặt xa vẫn được nhìn to và thẳng nên điểm mặt khớp hơn nhiều.
//  3) KIỂM TRA: điểm mặt phải nằm đúng khung đã dò và vùng trán/mũi/má phải có màu da (YCbCr) → loại váy đỏ, áo, bụi cây…
// Thư viện + mô hình chỉ tải khi khách mở ảnh đầu tiên (import động), file nằm trong theme (Vite phát ra dist/assets).
import wasmLoader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import modelUrl from '../assets/face_landmarker.task?url';
import detUrl from '../assets/face_detector.tflite?url';
import poseUrl from '../assets/pose_landmarker_full.task?url';

let det = null, lmk = null, poseLmk = null;
let chain = Promise.resolve(); // MediaPipe chỉ chạy được MỘT ảnh một lúc → xếp hàng
const queued = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

async function models() {
  if (!det) {
    const { FaceDetector, FaceLandmarker } = await import('@mediapipe/tasks-vision');
    const files = { wasmLoaderPath: wasmLoader, wasmBinaryPath: wasmBinary };
    det = await FaceDetector.createFromOptions(files, { baseOptions: { modelAssetPath: detUrl, delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: 0.55, minSuppressionThreshold: 0.3 });
    lmk = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 3, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.4 });
  }
}

async function poseModel() {
  if (!poseLmk) {
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const files = { wasmLoaderPath: wasmLoader, wasmBinaryPath: wasmBinary };
    poseLmk = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: poseUrl, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numPoses: 6,
      minPoseDetectionConfidence: 0.24,
      minPosePresenceConfidence: 0.24,
    });
  }
  return poseLmk;
}

// vẽ vùng (sx, sy, sw, sh) của `src`, xoay `deg` độ, cạnh dài = `out` px. Trả canvas + hàm đổi điểm (px trên canvas) về toạ độ px của `src`
function region(src, sx, sy, sw, sh, deg, out) {
  const k = out / Math.max(sw, sh), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const r = (deg * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
  const W = Math.ceil(Math.abs(w * cos) + Math.abs(h * sin)), H = Math.ceil(Math.abs(w * sin) + Math.abs(h * cos));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  x.translate(W / 2, H / 2); x.rotate(r); x.drawImage(src, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  const back = (px, py) => { // điểm trên ảnh đã xoay → toạ độ ảnh gốc (xoay ngược quanh tâm)
    const dx = px - W / 2, dy = py - H / 2, ux = dx * cos + dy * sin, uy = -dx * sin + dy * cos;
    return [sx + (ux + w / 2) / k, sy + (uy + h / 2) / k];
  };
  return { c, back, W, H };
}

// ---------- 1) dò khung mặt ----------
function detectBoxes(src, sx, sy, sw, sh, deg, out, list) {
  const { c, back, W, H } = region(src, sx, sy, sw, sh, deg, out);
  for (const d of det.detect(c).detections || []) {
    const b = d.boundingBox, kp = d.keypoints || [];
    const ctr = back(b.originX + b.width / 2, b.originY + b.height / 2);
    const scale = Math.max(sw, sh) / out; // px canvas → px ảnh gốc
    const eyes = kp.length >= 2 ? [back(kp[0].x * W, kp[0].y * H), back(kp[1].x * W, kp[1].y * H)] : null;
    list.push({ cx: ctr[0], cy: ctr[1], s: Math.max(b.width, b.height) * scale, score: d.categories?.[0]?.score || 0, eyes });
  }
}
function mergeBoxes(list) { // gộp khung trùng (cùng một mặt thấy ở nhiều ô/cỡ): giữ khung điểm cao hơn
  list.sort((a, b) => b.score - a.score);
  const out = [];
  for (const f of list) if (!out.some((g) => Math.hypot(g.cx - f.cx, g.cy - f.cy) < Math.max(g.s, f.s) * 0.5)) out.push(f);
  return out;
}
// nhường máy giữa các lượt dò (mỗi lượt vài ms) → đang nhận diện ngầm thì kéo thanh, chuyển ảnh vẫn mượt
const breathe = () => new Promise((r) => setTimeout(r, 0));
async function findBoxes(src) {
  const W = src.width, H = src.height, list = [];
  for (const a of [0, -30, 30]) detectBoxes(src, 0, 0, W, H, a, 640, list); // cả ảnh (mặt to), thêm 2 góc nghiêng
  // NHANH (6.12): ảnh chân dung — cả ảnh đã thấy mặt to rõ (≥22% cạnh ngắn, điểm cao) thì khỏi quét ô tìm mặt nhỏ (~60 lượt dò)
  const minSide = Math.min(W, H);
  if (mergeBoxes(list.slice()).some((b) => b.s >= minSide * 0.22 && b.score >= 0.75)) return mergeBoxes(list);
  let n = 0;
  const tiles = async (frac, angles) => { // chia ô vuông chồng nhau 35% để mặt nào cũng nằm trọn trong ít nhất một ô
    const s = minSide * frac, step = s * 0.65;
    for (let y = 0; ; y += step) {
      const yy = Math.min(y, H - s);
      for (let x = 0; ; x += step) {
        const xx = Math.min(x, W - s);
        for (const a of angles) { detectBoxes(src, xx, yy, s, s, a, 256, list); if (++n % 6 === 0) await breathe(); }
        if (x + s >= W) break;
      }
      if (y + s >= H) break;
    }
  };
  await tiles(0.55, [0, -30, 30]); // mặt vừa (chân dung nửa người, đầu nghiêng)
  await tiles(0.32, [0]);          // mặt nhỏ (toàn thân, nhóm vài người)
  await tiles(0.19, [0]);          // mặt rất nhỏ (ảnh nhóm đông, sự kiện)
  return mergeBoxes(list);
}

// ---------- 3) kiểm tra màu da quanh trán, sống mũi, hai má ----------
const SKIN_PTS = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 50, 280, 101, 330, 36, 266, 205, 425, 187, 411, 123, 352, 117, 346, 118, 347, 108, 337, 69, 299];
function skinRatio(src, pts) { // pts: px ảnh gốc. Tỉ lệ điểm có màu da theo YCbCr (rộng tay để không loại da sạm/ánh đèn ấm)
  const x = src.getContext ? src.getContext('2d', { willReadFrequently: true }) : null;
  if (!x) return 1;
  let ok = 0, n = 0;
  for (const i of SKIN_PTS) {
    const [px, py] = pts[i]; if (px < 1 || py < 1 || px >= src.width - 2 || py >= src.height - 2) continue;
    const d = x.getImageData(Math.round(px) - 1, Math.round(py) - 1, 3, 3).data; let r = 0, g = 0, b = 0;
    for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; }
    r /= 9; g /= 9; b /= 9; n++;
    const Y = 0.299 * r + 0.587 * g + 0.114 * b, Cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b, Cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
    if (Y > 35 && Cr >= 129 && Cr <= 182 && Cb >= 70 && Cb <= 135 && r > b) ok++;
  }
  return n ? ok / n : 0;
}

// ---------- 2) đặt 478 điểm mặt trong khung đã dò: cắt sát, xoay thẳng, chạy bộ điểm mặt ----------
function landmarksIn(src, box, rolls, minSkin) {
  const side = Math.min(Math.max(src.width, src.height), box.s * 2.3);
  const sx = box.cx - side / 2, sy = box.cy - side / 2;
  for (const deg of rolls) {
    const { c, back, W, H } = region(src, sx, sy, side, side, deg, 512);
    const faces = lmk.detect(c).faceLandmarks || [];
    let best = null, bd = Infinity;
    for (const f of faces) {
      const pts = f.map((p) => back(p.x * W, p.y * H));
      const nose = pts[1], d = Math.hypot(nose[0] - box.cx, nose[1] - box.cy);
      if (d < bd) { bd = d; best = pts; }
    }
    if (!best || bd > box.s * 0.75) continue; // điểm mặt không nằm trong khung đã dò → bỏ
    const size = Math.hypot(best[10][0] - best[152][0], best[10][1] - best[152][1]);
    if (size < box.s * 0.45 || size > box.s * 2.6) continue; // cỡ mặt lệch hẳn cỡ khung → nhận nhầm
    if (skinRatio(src, best) < minSkin) continue; // vùng trán/mũi/má không phải màu da → váy, áo, bụi cây…
    const small = size < 70; // mặt nhỏ (ảnh nhóm): phóng to lên bị mờ nên bộ dò chấm điểm thấp hơn → hạ ngưỡng, bù bằng kiểm tra vùng mắt
    if (small && !eyesDarker(src, best)) continue; // mặt nhỏ: vùng mắt phải tối hơn má (loại quả đèn, bóng tròn sáng đều)
    if (!confirm(src, best, minSkin < 0.4 ? 0.55 : small ? 0.55 : 0.72)) continue; // xác nhận lần 2: cắt sát lại, xoay thẳng, bộ dò phải thấy mặt thật ở giữa
    return best;
  }
  return null;
}
// độ sáng trung bình quanh các điểm (ô 3×3 px)
function lumAt(src, pts, ids) {
  const x = src.getContext('2d', { willReadFrequently: true }); let sum = 0, n = 0;
  for (const i of ids) { const [px, py] = pts[i]; if (px < 1 || py < 1 || px >= src.width - 2 || py >= src.height - 2) continue; const d = x.getImageData(Math.round(px) - 1, Math.round(py) - 1, 3, 3).data; for (let k = 0; k < d.length; k += 4) sum += 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]; n += 9; }
  return n ? sum / n : 0;
}
// mắt (đồng tử + mí) tối hơn má/trán rõ rệt — đúng với mặt thật, sai với đèn tròn, bóng sáng
const eyesDarker = (src, pts) => lumAt(src, pts, [468, 473, 159, 386, 145, 374]) < lumAt(src, pts, [50, 280, 205, 425, 151]) * 0.9;
// xác nhận lần 2: lấy khung theo chính các điểm mặt vừa đặt, xoay cho 2 mắt nằm ngang, dò lại khung mặt.
// Mặt thật luôn được bộ dò nhận lại với điểm cao ngay giữa ô; bàn tay, lá cây, đèn chùm… thì không.
function confirm(src, pts, minScore) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0) * 1.9, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const deg = (-Math.atan2(pts[263][1] - pts[33][1], pts[263][0] - pts[33][0]) * 180) / Math.PI;
  const { c, W, H } = region(src, cx - s / 2, cy - s / 2, s, s, deg, 256);
  return (det.detect(c).detections || []).some((d) => {
    const b = d.boundingBox, dx = b.originX + b.width / 2 - W / 2, dy = b.originY + b.height / 2 - H / 2;
    return (d.categories?.[0]?.score || 0) >= minScore && Math.hypot(dx, dy) < W * 0.22 && b.width > W * 0.2;
  });
}
const rollOf = (box) => (box.eyes ? (-Math.atan2(box.eyes[1][1] - box.eyes[0][1], box.eyes[1][0] - box.eyes[0][0]) * 180) / Math.PI : 0); // xoay bao nhiêu để 2 mắt nằm ngang

function norm(src, pts) { return pts.map(([x, y]) => [x / src.width, y / src.height]); }
function dedupe(list) { // bỏ mặt trùng: so vị trí đầu mũi
  const out = [];
  for (const f of list) {
    const size = Math.hypot(f[10][0] - f[152][0], f[10][1] - f[152][1]);
    if (!out.some((g) => Math.hypot(g[1][0] - f[1][0], g[1][1] - f[1][1]) < size * 0.4)) out.push(f);
  }
  return out;
}
// ảnh làm việc: cạnh dài ≤ 2048 (đủ nét cho mặt nhỏ, không quá nặng); luôn là canvas để đọc được màu
function workCanvas(src, long = 2048) {
  const k = Math.min(1, long / Math.max(src.width, src.height));
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
}

async function findFaces(canvas) {
  await models();
  const src = workCanvas(canvas);
  const boxes = (await findBoxes(src)).slice(0, 16); // tối đa 16 mặt (ảnh nhóm), ưu tiên khung chắc chắn nhất
  const faces = [];
  for (const b of boxes) {
    await breathe();
    const r = rollOf(b);
    const pts = landmarksIn(src, b, [r, r - 20, r + 20], 0.45);
    if (pts) faces.push(pts);
  }
  return dedupe(faces).map((f) => norm(src, f));
}

// khách chỉ giúp (bấm 1 chấm hoặc khoanh vùng): dò khung trong vùng đó trước, không có thì thử thẳng bộ điểm mặt với nhiều góc xoay
async function findNear(canvas, cx, cy, side) {
  await models();
  const src = workCanvas(canvas), W = src.width, H = src.height;
  const px = cx * W, py = cy * H;
  for (const k of [1, 1.6, 2.4]) {
    const s = Math.min(Math.min(W, H), side * Math.min(W, H) * k), sx = Math.min(W - s, Math.max(0, px - s / 2)), sy = Math.min(H - s, Math.max(0, py - s / 2));
    const list = [];
    for (const a of [0, -30, 30, -60, 60, -90, 90]) detectBoxes(src, sx, sy, s, s, a, 320, list);
    const boxes = mergeBoxes(list).sort((a, b) => Math.hypot(a.cx - px, a.cy - py) - Math.hypot(b.cx - px, b.cy - py));
    for (const b of boxes.slice(0, 3)) { const r = rollOf(b), pts = landmarksIn(src, b, [r, r - 25, r + 25], 0.3); if (pts) return [norm(src, pts)]; }
    // bộ dò khung không thấy (mặt nghiêng hẳn): coi cả vùng là khung, thử bộ điểm mặt nhiều góc
    const pts = landmarksIn(src, { cx: sx + s / 2, cy: sy + s / 2, s: s / 2.3 }, [0, -25, 25, -50, 50, -90, 90], 0.3);
    if (pts) return [norm(src, pts)];
  }
  return [];
}

async function findPoses(canvas, knownFaces = []) {
  const pl = await poseModel();
  const natW = canvas.width, natH = canvas.height;
  const scale = Math.min(1, 960 / Math.max(natW, natH));
  const w = Math.max(64, Math.round(natW * scale)), h = Math.max(64, Math.round(natH * scale));
  const detCv = document.createElement('canvas'); detCv.width = w; detCv.height = h;
  const dCtx = detCv.getContext('2d'); dCtx.imageSmoothingQuality = 'high'; dCtx.drawImage(canvas, 0, 0, w, h);

  const res = pl.detect(detCv);
  const poses = (res?.landmarks || []).slice();

  // Stage 2: Face-guided vertical column crop for group photos when full-frame Pose misses shoulder-to-shoulder people
  if (Array.isArray(knownFaces) && knownFaces.length > poses.length) {
    const hasNear = (fx, fy, tol = 0.085) => poses.some((p) => p && p[0] && Math.hypot(p[0].x - fx, p[0].y - fy) < tol);
    for (const f of knownFaces) {
      if (!f || f.length < 468) continue;
      const fx = Array.isArray(f[1]) ? f[1][0] : f[1].x;
      const fy = Array.isArray(f[1]) ? f[1][1] : f[1].y;
      if (hasNear(fx, fy)) continue;
      const x234 = Array.isArray(f[234]) ? f[234][0] : f[234].x, y234 = Array.isArray(f[234]) ? f[234][1] : f[234].y;
      const x454 = Array.isArray(f[454]) ? f[454][0] : f[454].x, y454 = Array.isArray(f[454]) ? f[454][1] : f[454].y;
      const x10 = Array.isArray(f[10]) ? f[10][0] : f[10].x, y10 = Array.isArray(f[10]) ? f[10][1] : f[10].y;
      const x152 = Array.isArray(f[152]) ? f[152][0] : f[152].x, y152 = Array.isArray(f[152]) ? f[152][1] : f[152].y;
      const faceW = Math.max(0.03, Math.hypot(x454 - x234, y454 - y234));
      const faceH = Math.max(0.04, Math.hypot(x152 - x10, y152 - y10));
      const colW = Math.round(Math.max(0.22, Math.min(0.56, faceW * 4.4)) * natW);
      const sx = Math.max(0, Math.min(natW - colW, Math.round(fx * natW - colW * 0.5)));
      const sy = Math.max(0, Math.round((fy - faceH * 1.45) * natH));
      const sw = Math.min(colW, natW - sx), sh = Math.max(64, natH - sy);
      const cs = Math.min(1, 640 / Math.max(sw, sh));
      const cw = Math.max(64, Math.round(sw * cs)), ch = Math.max(64, Math.round(sh * cs));
      const colCv = document.createElement('canvas'); colCv.width = cw; colCv.height = ch;
      colCv.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, cw, ch);
      const colPoses = pl.detect(colCv)?.landmarks || [];
      let best = null, bestD = 0.11;
      for (const cp of colPoses) {
        const mapped = cp.map((p) => ({ x: (sx + p.x * sw) / natW, y: (sy + p.y * sh) / natH, z: p.z * (sw / natW), visibility: p.visibility }));
        if (mapped[0]) {
          const d = Math.hypot(mapped[0].x - fx, mapped[0].y - fy);
          if (d < bestD) { bestD = d; best = mapped; }
        }
      }
      if (best && !hasNear(best[0].x, best[0].y, 0.06)) poses.push(best);
    }
  }

  // Deduplicate overlapping poses (e.g. MediaPipe returning 2 skeletons on one person)
  const unique = [];
  for (const p of poses) {
    if (!p || p.length < 13) continue;
    const hx = p[0]?.x ?? 0.5 * (p[11].x + p[12].x);
    const hy = p[0]?.y ?? 0.5 * (p[11].y + p[12].y);
    const sx = 0.5 * (p[11].x + p[12].x), sy = 0.5 * (p[11].y + p[12].y);
    const dup = unique.some((u) => {
      const uhx = u[0]?.x ?? 0.5 * (u[11].x + u[12].x), uhy = u[0]?.y ?? 0.5 * (u[11].y + u[12].y);
      const usx = 0.5 * (u[11].x + u[12].x), usy = 0.5 * (u[11].y + u[12].y);
      return Math.hypot(hx - uhx, hy - uhy) < 0.065 || Math.hypot(sx - usx, sy - usy) < 0.06;
    });
    if (!dup) unique.push(p);
  }
  unique.sort((a, b) => {
    const ax = a[0]?.x ?? 0.5 * ((a[11]?.x ?? 0.5) + (a[12]?.x ?? 0.5));
    const bx = b[0]?.x ?? 0.5 * ((b[11]?.x ?? 0.5) + (b[12]?.x ?? 0.5));
    return ax - bx;
  });
  return unique;
}

export const detectFaces = (canvas) => queued(() => findFaces(canvas));
export const detectPoses = (canvas, knownFaces = []) => queued(() => findPoses(canvas, knownFaces));
export const detectInBox = (canvas, x0, y0, x1, y1) => queued(() => findNear(canvas, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, (y1 - y0) * canvas.height / canvas.width) * canvas.width / Math.min(canvas.width, canvas.height) * 1.3));
export const detectAround = (canvas, nx, ny) => queued(() => findNear(canvas, nx, ny, 0.25));
