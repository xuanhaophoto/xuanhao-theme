// Hình khối đá cho game chém: mỗi viên là một hoặc vài khối LỒI, cắt thật bằng mặt phẳng nên chém đâu gãy đó.
// Mặt gãy mới sinh ra được đánh dấu tone = -1 để shader (gemgl.js) làm sáng như ruột pha lê.
import { gemSource } from '../core/xtal3d.js';

const EPS = 1e-5;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const d = Math.hypot(...a) || 1; return a.map((v) => v / d); };
const mean = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0]);
const tone = (i) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };

// xếp các điểm đồng phẳng thành đa giác (theo góc quanh tâm)
function ring(pts, n) {
  const c = mean(pts), u = norm(sub(pts[0], c)), v = cross(n, u);
  return pts.map((p) => [Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u)), p]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
}
// bao lồi của một đám điểm (vài chục điểm, chỉ tính một lần)
function hull(points, seed = 0) {
  const P = [];
  for (const p of points) if (!P.some((q) => Math.hypot(...sub(p, q)) < 1e-3)) P.push(p);
  const faces = [], seen = new Set();
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) {
    let n = cross(sub(P[j], P[i]), sub(P[k], P[i]));
    if (Math.hypot(...n) < 1e-6) continue;
    n = norm(n);
    let d = dot(n, P[i]), lo = 0, hi = 0;
    for (const p of P) { const s = dot(n, p) - d; if (s > 2e-3) hi++; else if (s < -2e-3) lo++; if (hi && lo) break; }
    if (hi && lo) continue;
    if (hi) { n = n.map((x) => -x); d = -d; }
    const key = [...n, d].map((x) => Math.round(x * 40)).join();
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push({ pts: ring(P.filter((p) => Math.abs(dot(n, p) - d) <= 2e-3), n), n, tone: tone(seed + faces.length * 7 + 3) });
  }
  return { faces };
}

// vòng n điểm: độ cao y, bán kính theo x và z
const loop = (n, y, rx, rz = rx, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + a0) / n) * Math.PI * 2; return [Math.cos(a) * rx, y, Math.sin(a) * rz]; });
// đa giác phẳng trong mặt xy dựng thành viên đá có mặt vát hai phía (tim, sao…)
function slab(outline, depth, inset, apex, seed) {
  const c = mean(outline.map(([x, y]) => [x, y, 0]));
  const lv = (z, k) => outline.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, z]);
  return hull([...lv(0, 1), ...lv(depth, inset), ...lv(-depth, inset), ...(apex ? [[c[0], c[1], apex], [c[0], c[1], -apex]] : [])], seed);
}
const pt = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

// 9 dáng thêm; flat = dáng dẹt, chỉ lắc nghiêng chứ không xoay hết vòng để luôn nhìn rõ hình
const NEW = {
  kimcuong: { parts: () => [hull([...loop(8, 0.62, 0.55), ...loop(16, 0.24, 0.96), ...loop(16, 0.16, 0.96), [0, -0.96, 0]])] },
  lucbao: { flat: true, parts: () => { const o = (w, h, k, z) => [[w - k, h], [w, h - k], [w, k - h], [w - k, -h], [k - w, -h], [-w, k - h], [-w, h - k], [k - w, h]].map(([x, y]) => [x, y, z]); return [hull([...o(0.74, 1.04, 0.28, 0), ...o(0.6, 0.9, 0.24, 0.3), ...o(0.38, 0.66, 0.18, 0.42), ...o(0.6, 0.9, 0.24, -0.3), ...o(0.38, 0.66, 0.18, -0.42)])]; } },
  lapphuong: { parts: () => { const P = [], a = 0.66, b = 0.46; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) P.push([x * a, y * b, z * b], [x * b, y * a, z * b], [x * b, y * b, z * a]); return [hull(P)]; } },
  batdien: { parts: () => [hull([...loop(4, 0, 0.86, 0.86, 0.5), [0, 1.12, 0], [0, -1.12, 0]])] },
  tamgiac: { flat: true, parts: () => { const o = []; for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; o.push(pt(a - 0.14, 1.08), pt(a + 0.14, 1.08), pt(a + Math.PI / 3, 0.68)); } return [slab(o, 0.26, 0.66, 0.44, 5)]; } },
  giotsuong: { parts: () => [hull([...loop(10, -0.9, 0.34), ...loop(10, -0.55, 0.68), ...loop(10, -0.18, 0.72, 0.72, 0.5), ...loop(10, 0.28, 0.5), [0, 1.14, 0], [0, -1.02, 0]])] },
  traitim: { flat: true, parts: () => { const half = [[0, 0.5], [0.22, 0.82], [0.55, 0.9], [0.86, 0.68], [0.98, 0.3], [0.82, -0.14], [0.45, -0.56], [0, -0.98]]; return [slab(half, 0.28, 0.62, 0.42, 11), slab(half.map(([x, y]) => [-x, y]), 0.28, 0.62, 0.42, 31)]; } },
  ngoisao: { flat: true, parts: () => { const inner = (i) => pt(Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2, 0.48); const parts = [slab([0, 1, 2, 3, 4].map(inner), 0.32, 0.5, 0.46, 2)]; for (let i = 0; i < 5; i++) parts.push(slab([inner(i + 4), pt(Math.PI / 2 + (i / 5) * Math.PI * 2, 1.14), inner(i)], 0.24, 0.55, 0, i * 13)); return parts; } },
  cumda: { parts: () => [[0, 0, 0, 0.46, 2.2, 0], [-0.46, -0.24, 0.18, 0.33, 1.45, 0.5], [0.47, -0.3, -0.1, 0.32, 1.35, -0.55], [0.12, -0.55, 0.36, 0.27, 0.9, -0.18]].map(([x, y, z, r, h, lean], k) => {
    const c = Math.cos(lean), s = Math.sin(lean);
    return hull([...loop(6, -h / 2 + r * 0.7, r), ...loop(6, h / 2 - r * 1.2, r), [0, h / 2, 0], [0, -h / 2, 0]].map(([px, py, pz]) => [x + px * c - py * s, y + px * s + py * c, z + pz]), k * 23);
  }) },
};

// danh sách dáng: 4 dáng cũ (lấy bao lồi từ lưới sẵn có) + 9 dáng thêm
export const SHAPES = (() => {
  const out = {}, src = gemSource().meshes;
  for (const k of ['thoi', 'nhon', 'lang', 'nuoc']) {
    const P = [];
    for (let i = 0; i < src[k].length; i += 7) P.push([src[k][i], src[k][i + 1], src[k][i + 2]]);
    out[k] = { flat: false, parts: [hull(P)] };
  }
  for (const [k, v] of Object.entries(NEW)) out[k] = { flat: !!v.flat, parts: v.parts() };
  return out;
})();
export const NAMES = { thoi: 'Hình thoi', nhon: 'Chóp nhọn', lang: 'Lăng trụ', nuoc: 'Tinh thể dài', kimcuong: 'Kim cương tròn', lucbao: 'Ngọc lục bảo', lapphuong: 'Lập phương vát', batdien: 'Bát diện', tamgiac: 'Tam giác', giotsuong: 'Giọt sương', traitim: 'Trái tim', ngoisao: 'Ngôi sao', cumda: 'Cụm tinh thể' };

export const center = (solid) => mean(solid.faces.flatMap((f) => f.pts));
export function volume(solid) {
  const c = center(solid);
  let v = 0;
  for (const { pts } of solid.faces) for (let i = 1; i < pts.length - 1; i++) v += Math.abs(dot(sub(pts[0], c), cross(sub(pts[i], c), sub(pts[i + 1], c)))) / 6;
  return v;
}

// cắt một khối lồi bằng mặt phẳng dot(n,p) = c; trả về [phía dương, phía âm], phía không có gì là null
export function split(solid, n, c) {
  const side = [1, -1].map((sg) => {
    const faces = [], edge = [];
    for (const f of solid.faces) {
      const out = [];
      for (let i = 0; i < f.pts.length; i++) {
        const a = f.pts[i], b = f.pts[(i + 1) % f.pts.length], da = (dot(n, a) - c) * sg, db = (dot(n, b) - c) * sg;
        if (da >= -EPS) out.push(a);
        if (Math.abs(da) <= EPS) edge.push(a);
        if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) { const k = da / (da - db), q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; out.push(q); edge.push(q); }
      }
      if (out.length > 2) faces.push({ pts: out, n: f.n, tone: f.tone });
    }
    const rim = [];
    for (const p of edge) if (!rim.some((q) => Math.hypot(...sub(p, q)) < 1e-4)) rim.push(p);
    if (rim.length > 2) { const m = n.map((x) => -x * sg); faces.push({ pts: ring(rim, m), n: m, tone: -1 }); }
    return faces.length > 3 ? { faces } : null;
  });
  return side[0] && side[1] ? side : (dot(n, center(solid)) >= c ? [solid, null] : [null, solid]);
}

// lưới tam giác cho GPU: vị trí (đã dời về tâm mảnh), pháp tuyến, sắc độ
export function triangles(solids, at = [0, 0, 0]) {
  const data = [];
  for (const s of solids) for (const f of s.faces) for (let i = 1; i < f.pts.length - 1; i++) for (const q of [f.pts[0], f.pts[i], f.pts[i + 1]]) data.push(q[0] - at[0], q[1] - at[1], q[2] - at[2], ...f.n, f.tone);
  return new Float32Array(data);
}
