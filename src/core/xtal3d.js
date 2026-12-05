// Khối pha lê 3D thật (WebGL thuần, không thư viện): viên đá nhiều mặt cắt xoay quanh trục đứng, ánh sáng tính từng điểm ảnh.
// Lấy cảm hứng từ "crystal" của ykob/sketch-threejs (MIT): quầng sáng cuộn BÊN TRONG đá, rìa sáng theo góc nhìn, không kẻ viền.
// Chỉ dùng MỘT ngữ cảnh WebGL cho mọi nơi (nút Miracle, biểu tượng nhỏ): vẽ ở canvas ẩn rồi chép sang canvas đích.
const SIZE = 448;

const VS = `
attribute vec3 p, n;
attribute float tone;
varying float vTone;
uniform float spin, lean, size, wide, tip; uniform vec2 at; // wide = độ mập của viên đá
varying vec3 vP, vN, vView;
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
void main() {
  mat3 tilt = rotX(tip), roll = rotZ(lean), M = roll * tilt * rotY(spin);
  vTone = tone;
  vec3 w = M * (p * vec3(wide, 1., wide));
  vP = p; vN = M * normalize(n / vec3(wide, 1., wide));
  vView = vec3(0., 0., 1.) * M; // hướng nhìn trong hệ toạ độ của viên đá (nhân chuyển vị)
  float persp = 1.0 + w.z * 0.09;
  gl_Position = vec4(at + w.xy * size * persp, -w.z * 0.3 * size, 1.0);
}`;

const FS = `
precision mediump float;
uniform float t, power, seed, ramp;
uniform vec3 cD, cM, cL, cA;
varying vec3 vP, vN, vView;
varying float vTone;
float hash(vec3 q) { q = fract(q * 0.3183099 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 q) { return 0.55 * noise(q) + 0.3 * noise(q * 2.13 + 3.1) + 0.15 * noise(q * 4.31 + 7.7); }
void main() {
  vec3 N = normalize(vN), V = vec3(0., 0., 1.), D = normalize(vView);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0), fres = pow(1.0 - ndv, 2.0);
  // nhìn SÂU vào trong đá: lấy mây sáng ở nhiều lớp lùi dần theo hướng nhìn (khúc xạ nhẹ theo mặt đá)
  float deep = 0.0, hot = 0.0, hue = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec3 q = vP - D * (0.16 * k + 0.02) + N * 0.05 * k;
    vec3 flow = q * vec3(2.6, 1.5, 2.6) + vec3(seed, -t * (0.32 + 0.05 * k), seed * 1.7);
    float f = fbm(flow + 1.3 * noise(flow * 0.8 + t * 0.12));
    float w = 1.0 - k * 0.18;
    deep += f * w; hot = max(hot, smoothstep(0.60, 0.86, f) * w); hue += noise(q * 1.4 + vec3(0., t * 0.18, seed + 4.0)) * w;
  }
  deep /= 2.92; hue /= 2.92;
  // bảng màu theo viên đá cũ: tím đậm → tím oải hương → hồng lilac, điểm xanh lơ nhạt
  vec3 col = mix(vec3(0.20, 0.09, 0.60), vec3(0.62, 0.42, 1.00), smoothstep(0.36, 0.62, deep));
  col = mix(col, vec3(0.94, 0.58, 1.00), smoothstep(0.54, 0.76, hue) * 0.8);
  col = mix(col, vec3(0.52, 0.62, 1.00), smoothstep(0.48, 0.30, hue) * 0.8);
  col += vec3(1.0, 0.86, 1.0) * hot * (0.75 + 0.6 * power);
  float core = exp(-3.2 * length((vP - D * 0.3) * vec3(1.25, 0.8, 1.25)));
  col += vec3(1.0, 0.88, 1.0) * core * (0.28 + 0.12 * sin(t * 2.2 + seed) + 1.1 * power);
  // mặt cắt: mỗi mặt một sắc độ, đón sáng thì loé trắng như đá quý
  vec3 L1 = normalize(vec3(-0.5, 0.62, 0.6)), L2 = normalize(vec3(0.82, 0.05, 0.45)), R = reflect(-V, N);
  float diff = max(dot(N, L1), 0.0), flash = fract(vTone * 3.7 + dot(N, vec3(1.3, 0.7, 0.9)));
  col = mix(col, vec3(0.22, 0.10, 0.62), smoothstep(0.52, 0.08, vTone) * 0.8);
  col = mix(col, vec3(0.72, 0.55, 1.0), smoothstep(0.45, 0.95, vTone) * 0.45);
  col *= 0.50 + 0.38 * vTone + 0.55 * diff * diff + 0.22 * max(dot(N, L2), 0.0);
  col = mix(col, vec3(1.0, 0.96, 1.0), smoothstep(0.76, 0.98, flash) * (0.35 + 0.55 * diff));
  col += vec3(0.88, 0.9, 1.0) * (pow(max(dot(R, L1), 0.0), 14.0) * 0.7 + pow(max(dot(R, L2), 0.0), 22.0) * 0.55);
  col += vec3(0.72, 0.58, 1.0) * fres * 0.75;
  col = col / (1.0 + col * 0.2) * 1.18;
  col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 1.12);
  // đổi tông theo màu của tab (ramp = 0: giữ nguyên màu tím gốc)
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  vec3 rc = mix(cD, cM, smoothstep(0.16, 0.62, lum));
  rc = mix(rc, cL, smoothstep(0.60, 1.02, lum));
  rc = mix(rc, cA, smoothstep(0.50, 0.78, hue) * 0.55 * (1.0 - smoothstep(0.8, 1.0, lum)));
  gl_FragColor = vec4(mix(col, rc, ramp), 1.0);
}`;

// Dáng theo viên đá vẽ cũ (assets/ce-xtal.svg): đỉnh nhọn cao, phình rộng ở giữa thấp dần, đáy vát; 6 cạnh, các vòng xoay so le → nhiều mặt cắt tam giác.
function geometry() {
  const N = 6, rnd = (i) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); }, data = [];
  const rings = [[0.54, 0.46], [0.02, 0.68], [-0.42, 0.62], [-0.84, 0.30]].map(([y, r], k) => Array.from({ length: N }, (_, i) => {
    const a = ((i + k * 0.5) / N) * Math.PI * 2, rr = r * (1 + (rnd(i + 11 * k) - 0.5) * 0.2);
    return [Math.cos(a) * rr, y + (rnd(i * 3 + 29 * k) - 0.5) * 0.17, Math.sin(a) * rr];
  }));
  const top = [0.02, 1.16, 0], bot = [0.04, -1.0, 0.02]; let face = 0;
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = Math.hypot(...n) || 1, out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) < 0 ? -1 : 1;
    n = n.map((x) => (x / d) * out);
    const tone = rnd(face++ * 7 + 3); // mỗi mặt cắt một sắc độ riêng
    for (const q of [a, b, c]) data.push(...q, ...n, tone);
  };
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tri(top, rings[0][i], rings[0][j]);
    for (let k = 0; k < rings.length - 1; k++) { const A = rings[k], B = rings[k + 1]; tri(A[i], A[j], B[i]); tri(B[i], A[j], B[j]); }
    tri(bot, rings[3][j], rings[3][i]);
  }
  return new Float32Array(data);
}

// Đá hình thoi đối xứng (núm thanh kéo + cột tab, anh chọn 6.12): 6 cạnh, 2 vòng ở giữa so le, đỉnh và đáy bằng nhau, không xê dịch ngẫu nhiên.
function geometryThoi() {
  const N = 6, rnd = (i) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); }, data = [];
  const rings = [0.14, -0.14].map((y, k) => Array.from({ length: N }, (_, i) => { const a = ((i + k * 0.5) / N) * Math.PI * 2; return [Math.cos(a) * 0.7, y, Math.sin(a) * 0.7]; }));
  const top = [0, 1.14, 0], bot = [0, -1.14, 0]; let face = 0;
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = Math.hypot(...n) || 1, out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) < 0 ? -1 : 1;
    n = n.map((x) => (x / d) * out);
    const tone = rnd(face++ * 7 + 3);
    for (const q of [a, b, c]) data.push(...q, ...n, tone);
  };
  const [A, B] = rings;
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(top, A[i], A[j]); tri(A[i], A[j], B[i]); tri(B[i], A[j], B[j]); tri(bot, B[j], B[i]); }
  return new Float32Array(data);
}

let ctx; // null = máy không có WebGL
function init() {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg);
  if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) { console.warn('[xtal3d]', gl.getProgramInfoLog(pg)); return null; }
  gl.useProgram(pg);
  const attrs = [['p', 3, 0], ['n', 3, 12], ['tone', 1, 24]].map(([name, len, off]) => [gl.getAttribLocation(pg, name), len, off]);
  const mesh = (data) => { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return { buf, count: data.length / 7 }; };
  const use = (m) => { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); for (const [l, len, off] of attrs) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, len, gl.FLOAT, false, 28, off); } };
  const cluster = mesh(geometry()), thoi = mesh(geometryThoi());
  use(cluster);
  const U = Object.fromEntries(['spin', 'lean', 'size', 'wide', 'tip', 'at', 't', 'power', 'seed', 'ramp', 'cD', 'cM', 'cL', 'cA'].map((k) => [k, gl.getUniformLocation(pg, k)]));
  gl.enable(gl.DEPTH_TEST);
  gl.uniform1f(U.tip, 0.2); gl.uniform1f(U.ramp, 0);
  return { cv, gl, U, count: cluster.count, use, cluster, thoi };
}

// Một viên lớn ở giữa + 4 viên nhỏ tách rời, lơ lửng xung quanh (bố cục anh vẽ). target: canvas vuông, rộng hơn nút 50%.
// [x, y, cỡ, độ mập, tốc độ xoay, độ nghiêng, hạt giống, biên độ bay, pha bay]
const STONES = [
  [0, -0.03, 0.62, 1.04, 0.7, 0.03, 1.3, 0.012, 0],
  [-0.72, 0.4, 0.2, 0.86, -1.1, 0.42, 5.2, 0.045, 1.4],   // trên trái
  [0.62, 0.66, 0.18, 0.84, 1.3, -0.46, 9.1, 0.05, 3.1],    // trên phải
  [-0.64, -0.14, 0.11, 0.9, 1.6, -0.3, 3.7, 0.06, 4.6],   // nhỏ bên trái
  [0.67, -0.19, 0.095, 0.9, -1.8, 0.36, 7.4, 0.065, 2.2], // nhỏ bên phải
];
export function drawCluster(target, t, power) {
  const s = target.clientWidth, px = Math.min(SIZE, Math.round(s * Math.min(2.5, window.devicePixelRatio || 1)));
  if (!px) return;
  if (ctx === undefined) ctx = init();
  if (!ctx || ctx.gl.isContextLost()) return;
  const { cv, gl, U, count } = ctx;
  if (target.width !== px || target.height !== px) { target.width = px; target.height = px; }
  gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(U.t, t % 600); gl.uniform1f(U.power, power);
  for (const [x2, y2, size, wide, sp, lean, seed, amp, ph] of STONES) {
    const bob = Math.sin(t * 1.5 + ph);
    gl.uniform2f(U.at, x2, y2 + amp * bob); gl.uniform1f(U.size, size); gl.uniform1f(U.wide, wide); gl.uniform1f(U.spin, (t * sp + seed) % (Math.PI * 2));
    gl.uniform1f(U.lean, lean + (seed > 2 ? 0.12 * Math.sin(t * 0.9 + ph) : 0)); gl.uniform1f(U.seed, seed); gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  const g = target.getContext('2d'); g.clearRect(0, 0, px, px);
  g.drawImage(cv, 0, SIZE - px, px, px, 0, 0, px, px);
}

// Một viên đá đơn (bầu trời pha lê của trang /miracle-glow/): o = { spin, lean, wide, seed }, xoay theo t.
export function drawStone(target, t, o) {
  const s = target.clientWidth, px = Math.min(SIZE, Math.round(s * Math.min(2, window.devicePixelRatio || 1)));
  if (!px) return false;
  if (ctx === undefined) ctx = init();
  if (!ctx || ctx.gl.isContextLost()) return false;
  const { cv, gl, U, count } = ctx;
  if (target.width !== px || target.height !== px) { target.width = px; target.height = px; }
  gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(U.t, t % 600); gl.uniform1f(U.power, 0);
  gl.uniform2f(U.at, 0, 0); gl.uniform1f(U.size, 0.78); gl.uniform1f(U.wide, o.wide);
  gl.uniform1f(U.spin, (t * o.spin + o.seed) % (Math.PI * 2)); gl.uniform1f(U.lean, o.lean + 0.1 * Math.sin(t * 0.7 + o.seed)); gl.uniform1f(U.seed, o.seed);
  gl.drawArrays(gl.TRIANGLES, 0, count);
  const g = target.getContext('2d'); g.clearRect(0, 0, px, px);
  g.drawImage(cv, 0, SIZE - px, px, px, 0, 0, px, px);
  return true;
}

// Dải hình 1 viên đá xoay đủ 1 vòng (n khung, mỗi khung px×px) để làm hình động nhẹ máy (CSS steps). null = không có WebGL.
export function stoneSheet(px, n, o) {
  if (ctx === undefined) ctx = init();
  if (!ctx || ctx.gl.isContextLost()) return null;
  const { cv, gl, U, count } = ctx, sheet = document.createElement('canvas');
  px = Math.min(SIZE, px); sheet.width = px * n; sheet.height = px;
  const g = sheet.getContext('2d');
  for (let f = 0; f < n; f++) {
    gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.t, o.seed * 7 + f * 0.04); gl.uniform1f(U.power, 0);
    gl.uniform2f(U.at, 0, 0); gl.uniform1f(U.size, 0.8); gl.uniform1f(U.wide, o.wide);
    gl.uniform1f(U.spin, o.seed + (f / n) * Math.PI * 2 * Math.sign(o.spin)); gl.uniform1f(U.lean, o.lean); gl.uniform1f(U.seed, o.seed);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    g.drawImage(cv, 0, SIZE - px, px, px, f * px, 0, px, px);
  }
  return sheet;
}

function setThoi(pal) {
  const { gl, U, use, thoi } = ctx;
  use(thoi); gl.uniform1f(U.tip, 0.07); gl.uniform1f(U.ramp, pal.ramp ?? 1);
  for (const [u, k] of [['cD', 'd'], ['cM', 'm'], ['cL', 'l'], ['cA', 'a']]) gl.uniform3fv(U[u], pal[k].map((v) => v / 255));
  gl.uniform2f(U.at, 0, 0); gl.uniform1f(U.size, 0.8); gl.uniform1f(U.wide, 0.9); gl.uniform1f(U.lean, 0); gl.uniform1f(U.seed, 2.4); gl.uniform1f(U.power, 0);
}

// Vẽ trực tiếp một viên đá thoi lên canvas (cỡ lớn, nét): mục Bộ đá ở trang giới thiệu.
export function drawThoi(target, t, pal) {
  const s = target.clientWidth, px = Math.min(SIZE, Math.round(s * Math.min(2, window.devicePixelRatio || 1)));
  if (!px) return;
  if (ctx === undefined) ctx = init();
  if (!ctx || ctx.gl.isContextLost()) return;
  const { cv, gl, U, use, cluster, thoi } = ctx;
  if (target.width !== px) { target.width = px; target.height = px; }
  setThoi(pal);
  gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(U.t, 16.8 + 0.9 * Math.sin(t * 0.5)); gl.uniform1f(U.spin, (t * 0.55) % (Math.PI * 2));
  gl.drawArrays(gl.TRIANGLES, 0, thoi.count);
  use(cluster); gl.uniform1f(U.tip, 0.2); gl.uniform1f(U.ramp, 0);
  const g = target.getContext('2d'); g.clearRect(0, 0, px, px);
  g.drawImage(cv, 0, SIZE - px, px, px, 0, 0, px, px);
}

// Dải hình đá hình thoi xoay đủ 1 vòng theo màu pal (core/gemcolors.js). null = không có WebGL.
export function thoiSheet(px, n, pal) {
  if (ctx === undefined) ctx = init();
  if (!ctx || ctx.gl.isContextLost()) return null;
  const { cv, gl, U, use, cluster, thoi } = ctx, sheet = document.createElement('canvas');
  px = Math.min(SIZE, px); sheet.width = px * n; sheet.height = px;
  const g = sheet.getContext('2d');
  setThoi(pal);
  for (let f = 0; f < n; f++) {
    gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.t, 16.8 + Math.min(f, n - f) * 0.045); // mây sáng chạy tới rồi lui: vòng lặp không giật
    gl.uniform1f(U.spin, 2.4 + (f / n) * Math.PI * 2);
    gl.drawArrays(gl.TRIANGLES, 0, thoi.count);
    g.drawImage(cv, 0, SIZE - px, px, px, f * px, 0, px, px);
  }
  use(cluster); gl.uniform1f(U.tip, 0.2); gl.uniform1f(U.ramp, 0); // trả lại cho khối pha lê nút Miracle
  return sheet;
}

// Các dáng đá đối xứng ở mẫu docs/mockups/tia-da-doi-xung (game Săn đá dùng). rings = [cao, bán kính].
const SHAPES = {
  nhon: { N: 6, rings: [[0.46, 0.5], [0, 0.66], [-0.46, 0.5]], top: 1.14, twist: 0.5 },
  lang: { N: 6, rings: [[0.56, 0.52], [-0.56, 0.52]], top: 1.1, twist: 0 },
  nuoc: { N: 8, rings: [[0.68, 0.36], [0.3, 0.63], [-0.3, 0.63], [-0.68, 0.36]], top: 1.08, twist: 0.5 },
};
function geometryShape({ N, rings: spec, top: h, twist }) {
  const rnd = (i) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); }, data = [];
  const rings = spec.map(([y, r], k) => Array.from({ length: N }, (_, i) => { const a = ((i + k * twist) / N) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }));
  const top = [0, h, 0], bot = [0, -h, 0]; let face = 0;
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = Math.hypot(...n) || 1, out = n[0] * (a[0] + b[0] + c[0]) + n[1] * (a[1] + b[1] + c[1]) + n[2] * (a[2] + b[2] + c[2]) < 0 ? -1 : 1;
    n = n.map((x) => (x / d) * out);
    const tone = rnd(face++ * 7 + 3);
    for (const q of [a, b, c]) data.push(...q, ...n, tone);
  };
  const last = rings.length - 1;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    tri(top, rings[0][i], rings[0][j]);
    for (let k = 0; k < last; k++) { const A = rings[k], B = rings[k + 1]; tri(A[i], A[j], B[i]); tri(B[i], A[j], B[j]); }
    tri(bot, rings[last][j], rings[last][i]);
  }
  return new Float32Array(data);
}
// Nguồn shader + hình đá cho nơi tự dựng 3D mỗi khung hình (game/gemgl.js).
export const gemSource = () => ({ VS, FS, meshes: { thoi: geometryThoi(), ...Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, geometryShape(v)])) } });
