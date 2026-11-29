// Bộ chỉnh ảnh chạy bằng WebGL ngay trên máy khách (ảnh KHÔNG tải lên web).
// Lượt "làm mịn" (chỉ chạy khi cần): lọc song phương giữ cạnh ra ảnh phụ — cỡ vừa (Mịn da) và cỡ lớn (Đều màu da).
// Lượt chính: đọc ảnh gốc + ảnh phụ + mặt nạ khuôn mặt + bản đồ biến dạng, áp biến dạng + làn da kiểu Portraiture + trang điểm + ánh sáng + màu + làm nét trong 1 lần.
// Dùng: const ed = createEditor(canvas); await ed.load(file); ed.set({ exposure: .3 }); ed.toBlob().

import { healSpot } from './heal.js';

const VS = `attribute vec2 p; varying vec2 uv, vuv; void main(){ uv = vuv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// Lọc song phương (bilateral) 32 điểm theo hình đĩa xoắn, xoay ngẫu nhiên từng điểm ảnh.
// Điểm nào có màu gần giống điểm giữa thì được trộn mạnh (xoá lỗ chân lông, mụn, vết thâm), điểm khác nhiều (mắt, môi, tóc, viền) bị bỏ qua → giữ cạnh.
// rad = bán kính (điểm ảnh, tính cho ảnh cao 1600px, tự co giãn theo cỡ ảnh), sig = độ "dễ tính" về màu.
const FS_SMOOTH = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 px; uniform float rad, sig;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec3 c0 = texture2D(tex, uv).rgb;
  float radPx = rad / (px.y * 1600.);
  float a0 = ign(gl_FragCoord.xy) * 6.2831853;
  vec3 sum = c0; float ws = 1.;
  for (int i = 0; i < 32; i++) {
    float fi = float(i);
    float r = sqrt((fi + .5) / 32.) * radPx;
    float th = fi * 2.39996 + a0;
    vec3 c = texture2D(tex, uv + vec2(cos(th), sin(th)) * r * px).rgb;
    vec3 d = c - c0;
    float w = exp(-dot(d, d) / (2. * sig * sig));
    sum += c * w; ws += w;
  }
  gl_FragColor = vec4(sum / ws, 1.);
}`;

const FS_MAIN = `precision highp float; varying vec2 vuv; uniform sampler2D tex, sm, dsp, mA, mB, sm3; uniform vec2 px, gs; uniform float useSm, useD, useMk, dbg; uniform vec3 lipColor, uRef;
uniform float exposure, contrast, highlights, shadows, temp, tint, sat, vib, sharp, skin, glow, keep, even, redu, warm, skinR, lips, teeth, blush, lid, brow, eyes;
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
// bản đồ biến dạng (Chỉnh dáng + khuôn mặt tự động): lưới gs ô, mỗi ô lưu 2 số 16-bit trong RGBA8 (dx: R,G · dy: B,A); đọc 4 ô gần nhất rồi nội suy tay
vec2 dval(vec2 t){ vec4 b = floor(texture2D(dsp, t) * 255. + .5); return vec2((b.r * 256. + b.g) / 65535. - .5, (b.b * 256. + b.a) / 65535. - .5); }
vec2 warp(vec2 u){
  vec2 p = u * gs - .5; vec2 i = floor(p); vec2 f = p - i;
  vec2 a = clamp(i, vec2(0.), gs - 1.), b = clamp(i + 1., vec2(0.), gs - 1.);
  vec2 v00 = dval((a + .5) / gs), v10 = dval((vec2(b.x, a.y) + .5) / gs), v01 = dval((vec2(a.x, b.y) + .5) / gs), v11 = dval((b + .5) / gs);
  return u + mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y);   // ảnh ra tại u lấy từ điểm u + d(u)
}
// Mặt nạ da thích ứng (như "tự chọn vùng da" của Portraiture): đo khoảng cách màu (Cb, Cr) tới màu da lấy mẫu trên má/trán của chính khuôn mặt trong ảnh;
// trong khuôn mặt thì dễ tính hơn (da trong bóng), trừ vùng cần bảo vệ (mắt, chân mày, môi). mb = mặt nạ B: b = bảo vệ, a = trong khuôn mặt.
float skinMask(vec3 c, vec4 mb){
  float cb = -.169 * c.r - .331 * c.g + .5 * c.b + .5;
  float cr = .5 * c.r - .419 * c.g - .081 * c.b + .5;
  float d = uRef.z > .5 ? length(vec2(cb - uRef.x, cr - uRef.y)) : length(vec2(cb - .40, cr - .595)) * .55; // chưa có mặt mẫu: dùng khoảng màu da chung
  float k = 1. + .7 * skinR;                                  // thanh Phạm vi da
  float r0 = .026 * k, r1 = .060 * k;
  float l = luma(c);
  float lg = smoothstep(.12, .26, l) * (1. - smoothstep(.985, 1., l)); // bỏ chỗ quá tối (tóc, khoang miệng) và cháy sáng
  float mc = (1. - smoothstep(r0, r1, d)) * lg;
  float mf = mb.a * (1. - smoothstep(r0 * 2.4, r1 * 2.4, d)) * lg;
  return max(mc, mf) * (1. - mb.b);
}
void main(){
  vec2 uv = useD > .5 ? warp(vuv) : vuv;               // điểm ảnh gốc cần lấy (đã tính biến dạng)
  vec3 c = texture2D(tex, uv).rgb;
  vec4 mbv = texture2D(mB, uv);
  float m = 0.;
  if (useSm > .5) m = skinMask(texture2D(sm, uv).rgb, mbv);
  if (dbg > .5) { gl_FragColor = vec4(vec3(m), 1.); return; }
  if (sharp > 0.) { // làm nét: cộng phần chênh giữa điểm ảnh và 4 điểm xung quanh (ít hơn trên da)
    vec3 b = (texture2D(tex, uv + vec2(px.x, 0.)).rgb + texture2D(tex, uv - vec2(px.x, 0.)).rgb + texture2D(tex, uv + vec2(0., px.y)).rgb + texture2D(tex, uv - vec2(0., px.y)).rgb) * .25;
    c += (c - b) * sharp * 2.2 * (1. - m * skin);
  }
  if (useSm > .5) {
    vec3 S = texture2D(sm, uv).rgb;                                         // da đã làm mịn (cỡ vừa)
    // chi tiết mịn (lỗ chân lông) = ảnh gốc trừ bản mờ nhẹ giữ cạnh 8 điểm → trả lại một phần để da mịn mà không nhựa
    float r = max(1., 1.4 / (px.y * 1600.));
    vec3 fine = c; float fw = 1.;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * .7853982;
      vec3 s = texture2D(tex, uv + vec2(cos(a), sin(a)) * r * px).rgb; vec3 d = s - c;
      float w = exp(-dot(d, d) / .0032); fine += s * w; fw += w;
    }
    vec3 target = S + (c - fine / fw) * keep;
    c = mix(c, target, m * skin);                                           // Mịn da + Giữ kết cấu
    if (even > 0.) { vec3 L = texture2D(sm3, uv).rgb; c += ((L - luma(L)) - (c - luma(c))) * even * m * .9; } // Đều màu da: kéo màu về mức trung bình vùng rộng, giữ nguyên sáng tối
    float exc = max(0., c.r - c.g - .10); c.r -= exc * redu * m * .75;       // Giảm đỏ (mụn đỏ, da kích ứng)
    c += m * glow * .16 * (1. - c);                                         // Sáng da: nâng nhẹ, vùng sáng không bị cháy
    c *= mix(vec3(1.), vec3(1. + .05 * warm, 1., 1. - .06 * warm), m);      // Ấm da (+) / Lạnh da (−)
  }
  if (useMk > .5) { // trang điểm theo mặt nạ khuôn mặt (mA: R môi · G răng · B lòng trắng mắt · A chân mày; mB: R má · G mí mắt)
    vec4 a = texture2D(mA, uv), b = mbv;
    float l0 = luma(c), s0 = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float tm = a.g * teeth * smoothstep(.40, .62, l0) * (1. - smoothstep(.18, .42, s0)); // răng: chỉ chỗ sáng và ít màu (bỏ khoang miệng, lưỡi)
    c = mix(c, vec3(min(1., l0 * 1.12 + .06)) * vec3(1., 1., 1.03), tm * .9);
    float em = a.b * eyes * smoothstep(.45, .68, l0) * (1. - smoothstep(.2, .45, s0));   // lòng trắng mắt
    c = mix(c, vec3(min(1., l0 * 1.08 + .08)), em * .8);
    float lmk = smoothstep(.3, .8, a.r);                                                      // làm gọn mép mặt nạ môi để son không lem ra ngoài
    float l1 = l0 - max(l0 - .6, 0.) * .7;                                                    // son lì: bớt vệt bóng
    vec3 tone = lipColor * clamp(l1 * 1.35 + .22, .15, 1.2);                                  // giữ sáng tối của môi, đổi màu
    c = mix(c, clamp(tone, 0., 1.), lmk * lips * .8);
    c = mix(c, c * vec3(.52, .42, .38), a.a * brow * .85);                                   // chân mày đậm hơn
    c = mix(c, c * vec3(1.06, .84, .86) + vec3(.07, .0, .015), b.r * blush * .85);           // má hồng
    c = mix(c, c * vec3(.78, .62, .66), b.g * lid * .75);                                    // phấn mắt
  }
  vec3 lin = pow(max(c, 0.), vec3(2.2));              // sang ánh sáng tuyến tính để đổi độ sáng đúng như máy ảnh
  lin *= exp2(exposure);
  lin *= vec3(1. + temp * .28, 1. - tint * .12, 1. - temp * .28); // nhiệt màu: + ấm (vàng), − lạnh (xanh)
  lin.rb *= 1. + tint * .06;                                       // sắc: + hồng tím, − xanh lá
  c = clamp(pow(max(lin, 0.), vec3(1. / 2.2)), 0., 1.);
  float l = luma(c);
  c *= 1. + highlights * .45 * smoothstep(.5, 1., l);               // vùng sáng: − kéo lại chi tiết bị cháy
  c *= 1. + shadows * .7 * (1. - smoothstep(0., .55, l));            // vùng tối: + nâng chi tiết bị tối
  c = (c - .5) * (1. + contrast * .85) + .5;
  l = luma(c);
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, 1. + vib * (1. - (mx - mn)));                 // sống động: chỉ tăng màu đang nhạt, màu đậm giữ nguyên
  c = mix(vec3(luma(c)), c, 1. + sat);                              // bão hoà: tăng/giảm đều mọi màu
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

// mặc định của từng thanh (khớp tên uniform float trong shader chính). keep = Giữ kết cấu mặc định 35%.
export const DEFAULTS = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temp: 0, tint: 0, sat: 0, vib: 0, sharp: 0, skin: 0, glow: 0, keep: 0.35, even: 0, redu: 0, warm: 0, skinR: 0, lips: 0, teeth: 0, blush: 0, lid: 0, brow: 0, eyes: 0 };
const MAKEUP = ['lips', 'teeth', 'blush', 'lid', 'brow', 'eyes'];
const SKINFX = ['skin', 'glow', 'even', 'redu']; // dương thì cần ảnh làm mịn
const COARSE = { rad: 30, sig: 0.13 };           // bộ lọc cỡ lớn cho Đều màu da

export function createEditor(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null; // máy không hỗ trợ WebGL
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const make = (fs, names) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const U = {}; names.forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
    return { prog, U };
  };
  const main = make(FS_MAIN, ['tex', 'sm', 'dsp', 'mA', 'mB', 'sm3', 'px', 'gs', 'useSm', 'useD', 'useMk', 'dbg', 'lipColor', 'uRef', ...Object.keys(DEFAULTS)]);
  const smooth = make(FS_SMOOTH, ['tex', 'px', 'rad', 'sig']);
  if (!main || !smooth) return null;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const mkTex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const tex = mkTex(), smTex = mkTex(), sm3Tex = mkTex(), dspTex = mkTex(), mATex = mkTex(), mBTex = mkTex();
  for (const t of [mATex, mBTex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } // mặt nạ khuôn mặt (khi chưa thấy mặt: trống)
  gl.bindTexture(gl.TEXTURE_2D, dspTex); // bản đồ biến dạng đọc từng ô (NEAREST), nội suy làm trong shader
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fbo = gl.createFramebuffer();
  const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), matchMedia('(pointer: coarse)').matches ? 3072 : 4096);

  let params = { ...DEFAULTS };
  let loaded = false, raf = 0, smKey = -1, smDone3 = false, dbgMask = false;

  // ---------- Biến dạng: lưới ≤512 ô cạnh dài. `grid` = nét cọ (CPU), `auto` = thanh khuôn mặt tự động; GPU nhận tổng hai lưới ----------
  let gw = 1, gh = 1, grid = new Float32Array(2), hasWarp = false, dirtyD = false, gridSnap = null;
  let auto = new Float32Array(2), hasAuto = false, autoP = {};
  let work = null, pristine = null, heals = []; // Xoá mụn: ảnh đang làm việc (ImageData), bản gốc nguyên vẹn, danh sách nốt đã xoá [nx, ny, nr]
  let faces = [], srcCanvas = null, lipColor = [0.78, 0.06, 0.18], hasMasks = false, skinRef = [0, 0, 0];
  const LIM = 0.4;
  const uploadD = () => {
    const a = new Uint8Array(gw * gh * 4);
    for (let i = 0, n = gw * gh; i < n; i++) {
      const x = Math.round((Math.min(LIM, Math.max(-LIM, grid[2 * i] + auto[2 * i])) + 0.5) * 65535), y = Math.round((Math.min(LIM, Math.max(-LIM, grid[2 * i + 1] + auto[2 * i + 1])) + 0.5) * 65535);
      a[4 * i] = x >> 8; a[4 * i + 1] = x & 255; a[4 * i + 2] = y >> 8; a[4 * i + 3] = y & 255;
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, dspTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // lưới giữ cùng chiều với uv của GL (y hướng lên)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    dirtyD = false;
  };
  const measure = () => { hasWarp = grid.some((v) => Math.abs(v) > 1e-5); };
  // chạy fn(i, f, dxCells, dyCells) cho mọi ô trong cọ (u, v: tâm theo uv GL; rU: bán kính theo bề rộng ảnh)
  const eachCell = (u, v, rU, fn) => {
    const cx = u * gw, cy = v * gh, rc = Math.max(1.5, rU * gw);
    const x0 = Math.max(0, Math.floor(cx - rc)), x1 = Math.min(gw - 1, Math.ceil(cx + rc));
    const y0 = Math.max(0, Math.floor(cy - rc)), y1 = Math.min(gh - 1, Math.ceil(cy + rc));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, t = Math.hypot(dx, dy) / rc;
      if (t >= 1) continue;
      const f = (1 - t * t) * (1 - t * t); // rìa mềm
      fn(y * gw + x, f, dx, dy);
    }
    hasWarp = true; dirtyD = true; gridSnap = null;
  };

  const runSmooth = (target, rad, sig, w, h) => { // lượt làm mịn → ghi vào texture `target`
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(smooth.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(smooth.U.tex, 0);
    gl.uniform2f(smooth.U.px, 1 / w, 1 / h);
    gl.uniform1f(smooth.U.rad, rad); gl.uniform1f(smooth.U.sig, sig);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const draw = (original = false) => {
    if (!loaded) return;
    const p = original ? DEFAULTS : params;
    const w = canvas.width, h = canvas.height;
    const needSm = !original && (SKINFX.some((k) => p[k] > 0) || p.warm !== 0);
    if (needSm && smKey !== p.skin) { runSmooth(smTex, 3 + 14 * p.skin, 0.06 + 0.11 * p.skin, w, h); smKey = p.skin; } // chỉ chạy lại khi thanh Mịn da đổi
    if (needSm && p.even > 0 && !smDone3) { runSmooth(sm3Tex, COARSE.rad, COARSE.sig, w, h); smDone3 = true; } // cỡ lớn: chỉ cần 1 lần cho mỗi ảnh
    if (dirtyD) uploadD();
    gl.viewport(0, 0, w, h);
    gl.useProgram(main.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, smTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dspTex);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mATex);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, mBTex);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm3Tex);
    gl.uniform1i(main.U.tex, 0); gl.uniform1i(main.U.sm, 1); gl.uniform1i(main.U.dsp, 2); gl.uniform1i(main.U.mA, 3); gl.uniform1i(main.U.mB, 4); gl.uniform1i(main.U.sm3, 5);
    gl.uniform2f(main.U.px, 1 / w, 1 / h);
    gl.uniform2f(main.U.gs, gw, gh);
    gl.uniform1f(main.U.useD, !original && (hasWarp || hasAuto) ? 1 : 0);
    gl.uniform1f(main.U.useMk, !original && hasMasks && MAKEUP.some((k) => p[k] > 0) ? 1 : 0);
    gl.uniform3f(main.U.lipColor, lipColor[0], lipColor[1], lipColor[2]);
    gl.uniform3f(main.U.uRef, skinRef[0], skinRef[1], skinRef[2]);
    gl.uniform1f(main.U.useSm, needSm ? 1 : 0);
    gl.uniform1f(main.U.dbg, dbgMask && needSm ? 1 : 0);
    for (const k of Object.keys(DEFAULTS)) gl.uniform1f(main.U[k], p[k]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw()); };

  return {
    // nạp ảnh từ File (xoay đúng chiều theo EXIF, thu nhỏ nếu quá lớn so với GPU). Trả về { width, height }
    async load(file) {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, maxTex / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      // luôn đi qua canvas 2D: thu nhỏ mịn khi ảnh quá lớn, và UNPACK_FLIP_Y chỉ có tác dụng với canvas (bị bỏ qua với ImageBitmap → ảnh ngược)
      const src = document.createElement('canvas'); src.width = w; src.height = h;
      const x = src.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      canvas.width = w; canvas.height = h;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      for (const t of [smTex, sm3Tex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      bmp.close?.();
      work = x.getImageData(0, 0, w, h); pristine = new Uint8ClampedArray(work.data); heals = [];
      srcCanvas = src; faces = []; hasMasks = false; hasAuto = false; autoP = {}; skinRef = [0, 0, 0];
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, mBTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // xoá mặt nạ ảnh cũ
      smKey = -1; smDone3 = false;
      const cell = Math.max(2, Math.round(Math.max(w, h) / 512)); // ô vuông ~2–8px
      gw = Math.max(2, Math.ceil(w / cell)); gh = Math.max(2, Math.ceil(h / cell));
      grid = new Float32Array(gw * gh * 2); auto = new Float32Array(gw * gh * 2); hasWarp = false; gridSnap = null; uploadD();
      loaded = true;
      draw();
      return { width: w, height: h };
    },
    set(patch) { params = { ...params, ...patch }; schedule(); },
    reset() { params = { ...DEFAULTS }; schedule(); },
    showOriginal(on) { cancelAnimationFrame(raf); draw(on); },
    showMask(on) { dbgMask = on; draw(); }, // xem vùng được coi là da (trắng = da)
    get loaded() { return loaded; },
    // ----- Xoá mụn: (nx, ny) = tâm nốt theo 0..1 của ảnh (gốc trên trái), nr = bán kính theo bề rộng ảnh -----
    heal(nx, ny, nr) { heals.push([nx, ny, nr]); this._healOne(nx, ny, nr, true); },
    setHeals(list) { // khôi phục đúng danh sách nốt (Hoàn tác/Làm lại, đổi ảnh): làm lại từ ảnh gốc nguyên vẹn
      const same = list.length === heals.length && list.every((h, i) => h === heals[i]);
      if (same || !work) return;
      heals = list.slice(); work.data.set(pristine);
      for (const h of heals) this._healOne(h[0], h[1], h[2], false);
      this._upload([0, 0, canvas.width - 1, canvas.height - 1]);
    },
    get heals() { return heals.slice(); },
    _healOne(nx, ny, nr, push) {
      const box = healSpot(work, nx * canvas.width, ny * canvas.height, nr * canvas.width);
      if (push && box) this._upload(box);
    },
    _upload([x0, y0, x1, y1]) { // đẩy vùng đã sửa lên ảnh 2D (để nhận diện mặt, tự chỉnh sáng) và lên GPU
      const w = x1 - x0 + 1, h = y1 - y0 + 1, ctx = srcCanvas.getContext('2d');
      ctx.putImageData(work, 0, 0, x0, y0, w, h);
      const sub = ctx.getImageData(x0, y0, w, h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, canvas.height - y0 - h, gl.RGBA, gl.UNSIGNED_BYTE, sub); // ảnh lật dọc trên GPU → đổi toạ độ y
      smKey = -1; smDone3 = false; schedule(); // ảnh đổi → làm mịn lại
    },
    get source() { return srcCanvas; }, // ảnh đã nạp (canvas 2D) — đưa cho bộ nhận diện khuôn mặt và khung so sánh
    get faceCount() { return faces.length; },
    // ----- Khuôn mặt: faces = [[ [x,y] × 478 ] …] (0..1, gốc trên trái). Dựng mặt nạ + màu da mẫu + áp lại các thanh khuôn mặt -----
    setFaces(list, fx) {
      faces = list; hasMasks = list.length > 0; this.fx = fx;
      if (hasMasks) {
        const m = fx.buildMasks(list, canvas.width, canvas.height);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        for (const [unit, t, data] of [[gl.TEXTURE3, mATex, m.A], [gl.TEXTURE4, mBTex, m.B]]) {
          gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        }
        const ref = fx.sampleSkin(srcCanvas, list); // màu da mẫu (Cb, Cr) trên má và trán
        skinRef = ref ? [ref[0], ref[1], 1] : [0, 0, 0];
      }
      smKey = -1;
      this.setAuto({});
    },
    // thanh khuôn mặt tự động: { jaw, chin, eyeBig, nose, smile } ∈ [-1, 1]
    setAuto(patch) {
      autoP = { ...autoP, ...patch };
      hasAuto = faces.length > 0 && this.fx.buildAuto(faces, autoP, gw, gh, canvas.width, canvas.height, auto);
      if (!hasAuto) auto.fill(0);
      dirtyD = true; schedule();
    },
    setLipColor(rgb) { lipColor = rgb; schedule(); },
    // ----- Chỉnh dáng bằng cọ: toạ độ (u, v) theo uv GL (0..1, v hướng LÊN), rU = bán kính cọ theo bề rộng ảnh, s = lực 0..1 -----
    push(u0, v0, u1, v1, rU, s) { // kéo vùng theo nét cọ (nội suy dọc nét để không đứt)
      const dx = u1 - u0, dy = v1 - v0, rc = Math.max(1.5, rU * gw);
      const n = Math.max(1, Math.ceil(Math.hypot(dx * gw, dy * gh) / (rc * 0.25)));
      for (let k = 0; k < n; k++) {
        const u = u0 + dx * (k + 0.5) / n, v = v0 + dy * (k + 0.5) / n;
        eachCell(u, v, rU, (i, f) => { grid[2 * i] -= dx / n * f * s; grid[2 * i + 1] -= dy / n * f * s; });
      }
      schedule();
    },
    dab(tool, u, v, rU, s) { // co / phình / hoàn lại: chạy mỗi khung hình khi giữ cọ
      if (tool === 'pinch' || tool === 'bloat') {
        const k = (tool === 'pinch' ? 1 : -1) * s * 0.05;
        eachCell(u, v, rU, (i, f, dx, dy) => { grid[2 * i] += dx / gw * f * k; grid[2 * i + 1] += dy / gh * f * k; });
      } else if (tool === 'restore') {
        const k = Math.min(1, s * 0.2);
        eachCell(u, v, rU, (i, f) => { grid[2 * i] *= 1 - f * k; grid[2 * i + 1] *= 1 - f * k; });
      }
      schedule();
    },
    endStroke() { measure(); },
    clearWarp() { grid.fill(0); hasWarp = false; dirtyD = true; gridSnap = null; schedule(); },
    // lịch sử Hoàn tác/Làm lại: chụp và khôi phục lưới nét cọ (bản chụp không đổi được chia sẻ giữa các bước, nên rẻ bộ nhớ)
    getGrid() { return (gridSnap ||= Float32Array.from(grid)); },
    setGrid(g) { grid = Float32Array.from(g); gridSnap = g; measure(); dirtyD = true; schedule(); },
    get hasWarp() { return hasWarp; },
    get loadedSize() { return [canvas.width, canvas.height]; },
    toBlob(type = 'image/jpeg', q = 0.93) {
      draw();
      return new Promise((res) => canvas.toBlob(res, type, q));
    },
  };
}
