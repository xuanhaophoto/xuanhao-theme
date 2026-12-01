// Bộ chỉnh ảnh chạy bằng WebGL ngay trên máy khách (ảnh KHÔNG tải lên web).
// Lượt "làm mịn" (chỉ chạy khi cần): lọc song phương giữ cạnh ra ảnh phụ — cỡ vừa (Mịn da) và cỡ lớn (Đều màu da).
// Lượt chính: đọc ảnh gốc + ảnh phụ + mặt nạ khuôn mặt + bản đồ biến dạng, áp biến dạng + làn da kiểu Portraiture + trang điểm + ánh sáng + màu + làm nét trong 1 lần.
// Dùng: const ed = createEditor(canvas); await ed.load(file); ed.set({ exposure: .3 }); ed.toBlob().

import { healSpot } from './heal.js';

// crop = vùng cắt (x, y, rộng, cao theo uv GL của ảnh gốc): uv = toạ độ khung ra, vuv = điểm ảnh gốc tương ứng, ouv = toạ độ khung ra (cho viền tối)
const VS = `attribute vec2 p; uniform vec4 crop; varying vec2 uv, vuv, ouv; void main(){ uv = ouv = p * .5 + .5; vuv = crop.xy + uv * crop.zw; gl_Position = vec4(p, 0., 1.); }`;

// Lọc song phương (bilateral) 32 điểm theo hình đĩa xoắn, xoay ngẫu nhiên từng điểm ảnh.
// Điểm nào có màu gần giống điểm giữa thì được trộn mạnh (xoá lỗ chân lông, mụn, vết thâm), điểm khác nhiều (mắt, môi, tóc, viền) bị bỏ qua → giữ cạnh.
// rad = bán kính (điểm ảnh, tính cho ảnh cao 1600px, tự co giãn theo cỡ ảnh), sig = độ "dễ tính" về màu.
const FS_BL = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 dir, thr; uniform float sig, mode;
void main(){
  vec3 s = vec3(0.);
  if (mode > .5) { // thu nhỏ: 16 mẫu bilinear = trung bình trọn ô; mức đầu có lọc ngưỡng (chỉ phần sáng mới toả)
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec3 c = texture2D(tex, uv + (vec2(float(i), float(j)) - 1.5) * dir * thr.x).rgb;
      if (thr.y > 0.) c *= smoothstep(sig, sig + thr.y, dot(c, vec3(.299, .587, .114)));
      s += c;
    }
    gl_FragColor = vec4(s / 16., 1.); return;
  }
  float ws = 0.; // Gaussian thật: 9 mẫu cách đúng 1 điểm ảnh
  for (int i = -4; i <= 4; i++) { float x = float(i), w = exp(-x * x / (2. * sig * sig)); s += texture2D(tex, uv + dir * x).rgb * w; ws += w; }
  gl_FragColor = vec4(s / ws, 1.);
}`;
const FS_BLU = `precision highp float; varying vec2 uv; uniform sampler2D a, b; uniform vec2 bsz; uniform float wa, wb;
vec4 cubicW(float v){ vec4 n = vec4(1., 2., 3., 4.) - v; vec4 s = n * n * n; float x = s.x, y = s.y - 4. * s.x, z = s.z - 4. * s.y + 6. * s.x, w = 6. - x - y - z; return vec4(x, y, z, w) / 6.; }
vec3 bic(sampler2D t, vec2 p, vec2 sz){ // nội suy bicubic B-spline bằng 4 lần lấy mẫu bilinear: mịn, không lộ ô vuông khi phóng từ bản nhỏ
  p = p * sz - .5; vec2 f = fract(p); p -= f; vec4 xc = cubicW(f.x), yc = cubicW(f.y);
  vec4 c = p.xxyy + vec2(-.5, 1.5).xyxy; vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) * vec4(1. / sz.x, 1. / sz.x, 1. / sz.y, 1. / sz.y);
  vec3 s0 = texture2D(t, o.xz).rgb, s1 = texture2D(t, o.yz).rgb, s2 = texture2D(t, o.xw).rgb, s3 = texture2D(t, o.yw).rgb;
  return mix(mix(s3, s2, s.x / (s.x + s.y)), mix(s1, s0, s.x / (s.x + s.y)), s.z / (s.z + s.w));
}
void main(){ vec3 r = texture2D(a, uv).rgb * wa; if (wb > 0.) r += bic(b, uv, bsz) * wb; gl_FragColor = vec4(r, 1.); }`;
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

const FS_MAIN_SRC = `precision highp float; varying vec2 vuv, ouv; uniform vec4 crop; uniform sampler2D tex, sm, dsp, mA, mB, sm3, mC, lut; uniform vec2 px, gs, texR; uniform float useSm, useD, useMk, dbg; uniform vec3 lipColor, uRef;
// ---- BIÊN DỊCH THEO TÍNH NĂNG: bản chuyên biệt (SPEC) chỉ giữ khối đang bật; khối tắt bị loại hẳn lúc biên dịch (nhanh hơn nhiều so với công tắc lúc chạy) ----
#ifdef SPEC
#ifdef F_WARP
#define UD (useD > .5)
#else
#define UD false
#endif
#ifdef F_DEN
#define K_DEN true
#else
#define K_DEN false
#endif
#ifdef F_SHARP
#define K_SHARP true
#else
#define K_SHARP false
#endif
#ifdef F_SKIN
#define K_SKIN true
#else
#define K_SKIN false
#endif
#ifdef F_MK
#define K_MK true
#else
#define K_MK false
#endif
#ifdef F_CLAR
#define K_CLAR true
#else
#define K_CLAR false
#endif
#ifdef F_DEH
#define K_DEH true
#else
#define K_DEH false
#endif
#ifdef F_BLOOM
#define K_BLOOM true
#else
#define K_BLOOM false
#endif
#ifdef F_VIG
#define K_VIG true
#else
#define K_VIG false
#endif
#ifdef F_GRAIN
#define K_GRAIN true
#else
#define K_GRAIN false
#endif
#ifdef F_MKV
#define K_MKV true
#else
#define K_MKV false
#endif
#ifdef F_SCULPT
#define K_SCULPT true
#else
#define K_SCULPT false
#endif
#ifdef F_TEETH
#define K_TEETH true
#else
#define K_TEETH false
#endif
#ifdef F_EYES
#define K_EYES true
#else
#define K_EYES false
#endif
#ifdef F_LIPS
#define K_LIPS true
#else
#define K_LIPS false
#endif
#ifdef F_BROW
#define K_BROW true
#else
#define K_BROW false
#endif
#ifdef F_BLUSH
#define K_BLUSH true
#else
#define K_BLUSH false
#endif
#ifdef F_LID
#define K_LID true
#else
#define K_LID false
#endif
#else
#define UD (useD > .5)
#define K_SCULPT true
#define K_TEETH true
#define K_EYES true
#define K_LIPS true
#define K_BROW true
#define K_BLUSH true
#define K_LID true
#define K_DEN true
#define K_SHARP true
#define K_SKIN true
#define K_MK true
#define K_CLAR true
#define K_DEH true
#define K_BLOOM true
#define K_VIG true
#define K_GRAIN true
#define K_MKV true
#endif
uniform float exposure, contrast, highlights, shadows, temp, tint, sat, vib, sharp, skin, glow, keep, even, redu, warm, skinR, tone, shine, blem, white, skinTone, form, lips, teeth, blush, lid, brow, eyes;
uniform float lipL, lipSoft, clarity, dehaze, vignette, vigSoft, vigRound, grain, grainSize, bloom, bloomR, bloomT, bloomA; uniform vec2 lipR; uniform vec3 bloomColor;
#ifdef HAS_BL
uniform sampler2D bl, cb;
#endif

uniform float dith, whites, blacks, mids, teethB, teethSoft, eyeSoft, browSoft, blushSoft; uniform vec3 blushColor;
uniform float lipTone, blushTone, browTone, lidTone; uniform vec3 browColor; // Đậm nhạt từng màu trang điểm · màu chân mày
uniform float skinDet, sculpt, sculptSoft, sculptHand, sculptHandSoft, sculptLi, sculptDa, handLi, handDa, handOn, denoise, useCurve, mkOn, useLocal, ctView; uniform vec4 mkView; uniform vec2 mkViewB; // chi tiết da · khối sáng tối · khử noise · đường cong · xem vùng cọ
uniform float useGrade, gShX, gShY, gShL, gMiX, gMiY, gMiL, gHiX, gHiY, gHiL, gBal;
uniform float useMix, h0, h1, h2, h3, h4, h5, h6, h7, s0, s1, s2, s3, s4, s5, s6, s7, l0, l1, l2, l3, l4, l5, l6, l7;
vec3 rgb2hsv(vec3 c) { vec4 K = vec4(0., -1. / 3., 2. / 3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
// Trộn màu (như Color Mixer của Lightroom): 8 dải Đỏ · Cam · Vàng · Xanh lá · Xanh ngọc · Xanh dương · Tím · Hồng.
// Mỗi điểm ảnh nhận phần chỉnh của 2 dải gần nhất theo trọng số tam giác (chuyển mượt, không vệt). Màu xám (bão hoà thấp) gần như không đổi.
// Phối màu (như Color Grading của Lightroom): 3 vòng màu cho vùng tối / trung tính / vùng sáng.
// (X, Y) = vị trí núm trên vòng: hướng = sắc màu (đỏ ở bên phải, đi theo chiều kim đồng hồ), khoảng cách tới tâm = độ đậm. L = độ sáng riêng từng vùng.
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
// Chống bạc màu khi đẩy sáng: cắt từng kênh ở 1 (cách cũ) làm kênh lớn dẹt lại → màu ngả trắng, lệch sắc.
// Ở đây chỉ xử lý phần VƯỢT 1: nén cả 3 kênh theo cùng tỉ lệ nên giữ sắc + độ đậm.
// Đậm nhạt một màu trang điểm: t > 0 đậm hơn (tối, giữ sắc) · t < 0 nhạt hơn (pha sáng như phấn)
vec3 shade(vec3 c, float t) { return t >= 0. ? c * (1. - t * .5) : mix(c, 1. - (1. - c) * .45, -t); }
float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } // hash không dùng sin: cùng kết quả trên mọi máy
float gv(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + vec2(1., 1.)), f.x), f.y); }
// ---- Màu chuẩn như Lightroom/Camera Raw cho ảnh JPG ----
// sRGB chuẩn (không dùng gamma 2.2 xấp xỉ) · OKLab = không gian màu theo cảm nhận mắt: đổi độ đậm màu mà không lệch sắc, không đổi độ sáng
vec3 toLin(vec3 c) { c = max(c, 0.); return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSrgb(vec3 l) { l = max(l, 0.); return mix(l * 12.92, 1.055 * pow(l, vec3(1. / 2.4)) - .055, step(.0031308, l)); }
float cbr(float x) { return sign(x) * pow(abs(x), 1. / 3.); }
vec3 lin2ok(vec3 c) {
  float l = cbr(.4122214708 * c.r + .5363325363 * c.g + .0514459929 * c.b), m = cbr(.2119034982 * c.r + .6806995451 * c.g + .1073969566 * c.b), s = cbr(.0883024619 * c.r + .2817188376 * c.g + .6299787005 * c.b);
  return vec3(.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s); }
vec3 ok2lin(vec3 o) {
  float l = o.x + .3963377774 * o.y + .2158037573 * o.z, m = o.x - .1055613458 * o.y - .0638541728 * o.z, s = o.x - .0894841775 * o.y - 1.291485548 * o.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s); }
// đưa màu vượt khung về khung bằng cách GIẢM ĐỘ ĐẬM, giữ độ sáng + sắc (thay cho cắt từng kênh → bệch, lệch sắc, bết)
vec3 fitL(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); if (mx <= 1. && mn >= 0.) return c;
  float L = clamp(luma(c), 0., 1.), k = 1.;
  if (mx > 1.) k = min(k, (1. - L) / max(mx - L, 1e-5));
  if (mn < 0.) k = min(k, L / max(L - mn, 1e-5));
  return vec3(L) + (c - vec3(L)) * k; }
// Trộn màu (như Color Mixer của Lightroom) trong OKLab: 8 dải Đỏ · Cam · Vàng · Xanh lá · Xanh ngọc · Xanh dương · Tím · Hồng.
// Sắc độ / độ đậm / độ sáng chỉnh theo cảm nhận của mắt → đổi một dải không làm dải kế bên bẩn màu, độ sáng không nhảy. Màu xám gần như không đổi.
// đưa màu OKLab vượt khung về khung bằng cách giảm độ đậm, giữ độ sáng + sắc; có ĐOẠN CHUYỂN MƯỢT sát mép khung (không gãy → không có vệt/đường cong lạ khi kéo thanh); amt = mức màu đã bị đổi (bằng 0 thì không đụng gì)
vec3 fitSoft(vec3 o, float amt) { vec3 g3 = vec3(o.x * o.x * o.x), d = ok2lin(o) - g3, lim = mix(g3 / max(-d, 1e-6), (1. - g3) / max(d, 1e-6), step(0., d)); float t = min(lim.x, min(lim.y, lim.z)), h = max(.15 - abs(1. - t), 0.) / .15; return toSrgb(g3 + d * (min(1., t) - h * h * .0375 * amt)); }
vec3 mixer(vec3 c) {
  vec3 o = lin2ok(toLin(c)); float C = length(o.yz); if (C < 1e-4) return c;
  float H[8]; float S[8]; float L[8]; float M[8]; float WN[8]; float WP[8];
  H[0] = h0; H[1] = h1; H[2] = h2; H[3] = h3; H[4] = h4; H[5] = h5; H[6] = h6; H[7] = h7;
  S[0] = s0; S[1] = s1; S[2] = s2; S[3] = s3; S[4] = s4; S[5] = s5; S[6] = s6; S[7] = s7;
  L[0] = l0; L[1] = l1; L[2] = l2; L[3] = l3; L[4] = l4; L[5] = l5; L[6] = l6; L[7] = l7;
  M[0] = 29.; M[1] = 42.; M[2] = 110.; M[3] = 142.5; M[4] = 195.; M[5] = 264.; M[6] = 301.; M[7] = 350.; // tâm dải = góc sắc OKLab của 8 màu chuẩn (độ)
  WN[0] = 24.; WN[1] = 68.; WN[2] = 32.5; WN[3] = 52.5; WN[4] = 69.; WN[5] = 37.; WN[6] = 49.; WN[7] = 39.; // khoảng tới dải kế bên phải
  WP[0] = 39.; WP[1] = 34.; WP[2] = 68.; WP[3] = 32.5; WP[4] = 52.5; WP[5] = 69.; WP[6] = 37.; WP[7] = 49.; // khoảng tới dải kế bên trái
  float hue = degrees(atan(o.z, o.y)); if (hue < 0.) hue += 360.;
  // dải Đỏ chỉ tác động màu ĐỦ ĐẬM (áo, môi, nơ): da hồng nhạt có sắc gần đỏ nhưng ít đậm nên không bị kéo theo — tách vùng màu giống Camera Raw
  float redGate = smoothstep(.05, .16, C);
  float dh = 0., ds = 0., dl = 0.;
  for (int i = 0; i < 8; i++) {
    float d = hue - M[i]; d = d - 360. * floor((d + 180.) / 360.);
    float w = max(0., 1. - abs(d) / (d >= 0. ? WN[i] : WP[i]));
    if (i == 0) w *= redGate;
    if (i == 1) w *= mix(1., 1. - smoothstep(.06, .13, C), smoothstep(0., 16., -d)); // (chuyển MƯỢT qua tâm Cam, không có đường cắt) // Cam: phía đỏ chỉ lấy màu NHẠT (da); màu đậm (môi, nơ, áo) thuộc dải Đỏ — như Camera Raw, da nằm hoàn toàn ở Cam
    dh += w * H[i] * (H[i] > 0. && i < 2 ? 1.5 : 1.); ds += w * S[i]; dl += w * L[i];
  }
  float sw = smoothstep(.004, .03, C);                      // màu càng nhạt càng ít bị đổi
  float ang = atan(o.z, o.y) + radians(dh * sw * 30.);      // sắc độ: lệch tối đa ±30°
  float C2 = C * max(1. + ds * (ds > 0. ? .9 : 1.), 0.);
  float L2 = clamp(o.x * (1. + dl * .4 * sw * smoothstep(0., .18, C)), 0., 1.); // độ sáng: chỉ tác động màu có sắc
  return clamp(fitSoft(vec3(L2, C2 * cos(ang), C2 * sin(ang)), clamp((abs(dh) + abs(ds) + abs(dl)) * 6., 0., 1.)), 0., 1.);
}
vec2 okTint(float x, float y) { float s = min(1., length(vec2(x, y))); if (s < .001) return vec2(0.); vec3 t = lin2ok(toLin(hsv2rgb(vec3(fract(atan(y, x) / 6.28318 + 1.), 1., 1.)))); return normalize(t.yz) * s; }
// Phối màu (như Color Grading của Lightroom) trong OKLab: 3 vòng màu cho vùng tối / trung tính / vùng sáng.
// Màu được CỘNG vào bảng sắc a–b (không cộng RGB) → vùng tối ngả màu mà không bị sáng/xám lên; L = độ sáng riêng từng vùng.
vec3 grade(vec3 c) {
  float Ly = dot(c, vec3(.299, .587, .114)), bl = gBal * .25;
  float wS = 1. - smoothstep(0., .55 + bl, Ly), wH = smoothstep(.45 + bl, 1., Ly), wM = clamp(1. - wS - wH, 0., 1.);
  vec3 o = lin2ok(toLin(c));
  vec2 add = okTint(gShX, gShY) * .09 * wS + okTint(gMiX, gMiY) * .075 * wM + okTint(gHiX, gHiY) * .085 * wH;
  float k = 1. + gShL * .4 * wS + gMiL * .3 * wM + gHiL * .22 * wH;
  o = vec3(o.x * k, o.yz * k + add);
  return clamp(fitL(toSrgb(ok2lin(o))), 0., 1.);
}

vec3 shoulder(vec3 c) {
  c = max(c, 0.); float m = max(c.r, max(c.g, c.b));
  if (m <= 1.) return c;                                   // trong khoảng hiển thị: giữ nguyên tuyệt đối (ảnh chưa chỉnh không đổi)
  return mix(c / m, vec3(1.), smoothstep(1.15, 2.4, m) * .7); // vượt trần: nén cả 3 kênh cùng tỉ lệ (giữ sắc), vượt nhiều mới chuyển dần về trắng như phim
}
// mặt nạ trang điểm làm mềm: trung bình 2 vòng 8 điểm quanh uv (bán kính r theo cỡ miệng) — dùng cho các thanh Độ toả
// làm mềm kiểu Gaussian blur: tâm + 3 vòng 12 điểm (0,8σ · 1,7σ · 2,6σ), trọng số exp(-d²/2σ²) → bông, mịn, không vòng nấc
vec4 blurG(sampler2D t, vec2 u, vec2 s) {
  vec4 acc = texture2D(t, u); float w = 1.;
  for (int j = 0; j < 3; j++) {
    float d = .8 + .9 * float(j), wt = exp(-.5 * d * d);
    for (int i = 0; i < 12; i++) { float a = float(i) * .5236 + float(j) * .26; acc += wt * texture2D(t, u + vec2(cos(a), sin(a)) * s * d); w += wt; }
  }
  return acc / w;
}
// Độ toả của trang điểm: nhoè Gaussian với σ = cỡ miệng × sr × k (k = giá trị thanh Độ toả; k≈0 → giữ nguyên mặt nạ sắc)
vec4 smx(sampler2D t, vec2 u, vec4 sharp, float sr, float k) { return k < .01 ? sharp : blurG(t, u, lipR * sr * k); }
vec4 blurM(sampler2D t, vec2 u, vec2 r) {
  vec4 acc = texture2D(t, u);
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 o = vec2(cos(a), sin(a)); acc += texture2D(t, u + o * r) + texture2D(t, u + o * r * .5); }
  return acc / 17.;
}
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
  if (uRef.z > 1.5) { // có BẢN ĐỒ DA dựng sẵn (mb.a = xác suất da: màu Lab học từ chính mặt + kết cấu + vị trí + bám cạnh) → thanh Phạm vi da chỉ dời ngưỡng
    float l = luma(c), lg = smoothstep(.04, .1, l) * (1. - smoothstep(.992, 1., l));
    return smoothstep(.34 - .24 * skinR, .8 - .22 * skinR, mb.a) * lg * (1. - mb.b);
  }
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
// lấy mẫu Catmull-Rom (5 lần đọc): giữ nét khi ảnh bị kéo/phình (nội suy tuyến tính làm mờ đúng chỗ biến dạng)
vec3 crm(vec2 u){
  vec2 sz = 1. / px, p = u * sz, tc = floor(p - .5) + .5, f = p - tc, f2 = f * f, f3 = f2 * f;
  vec2 w0 = f2 - .5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1., w3 = .5 * (f3 - f2), w2 = 1. - w0 - w1 - w3, w12 = w1 + w2;
  vec2 t0 = (tc - 1.) / sz, t3 = (tc + 2.) / sz, t12 = (tc + w2 / w12) / sz;
  vec3 r = texture2D(tex, vec2(t12.x, t0.y)).rgb * (w12.x * w0.y) + texture2D(tex, vec2(t0.x, t12.y)).rgb * (w0.x * w12.y) + texture2D(tex, t12).rgb * (w12.x * w12.y)
         + texture2D(tex, vec2(t3.x, t12.y)).rgb * (w3.x * w12.y) + texture2D(tex, vec2(t12.x, t3.y)).rgb * (w12.x * w3.y);
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.);
}
void main(){
  vec2 uv = UD ? warp(vuv) : vuv;
  float mag = 0.; // vùng bị phóng to (mắt to…): ảnh gốc bị kéo giãn → bù thêm làm nét
  if (UD) { vec2 a = (warp(vuv + vec2(px.x * 4., 0.)) - uv) / (px.x * 4.), b = (warp(vuv + vec2(0., px.y * 4.)) - uv) / (px.y * 4.); mag = clamp((1. - sqrt(abs(a.x * b.y - a.y * b.x))) * 5., 0., 1.); }               // điểm ảnh gốc cần lấy (đã tính biến dạng)
  vec3 c = UD ? crm(uv) : texture2D(tex, uv).rgb;
  if (K_DEN && denoise > 0.) { // Khử noise: trung bình giữ cạnh 12 điểm quanh; nhiễu màu (lốm đốm xanh đỏ) khử mạnh hơn nhiễu sáng để ảnh không bị bệt
    vec3 acc = c; float ws = 1., sg = .03 + .07 * denoise, rr = 1. + denoise * 2.2;
    for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 o = vec2(cos(a), sin(a)) * rr * (mod(float(i), 2.) < .5 ? 1. : .55);
      vec3 q = texture2D(tex, uv + o * px).rgb, d = q - c; float w = exp(-dot(d, d) / (2. * sg * sg)); acc += q * w; ws += w; }
    vec3 N = acc / ws; float lc = luma(c), ln = luma(N);
    c = mix(c - lc, N - ln, min(1., denoise * 1.6)) + mix(lc, ln, min(1., denoise * .9));
  }
  vec4 mbv = texture2D(mB, uv);
  float m = 0.;
  if ((K_SKIN && useSm > .5)) m = skinMask(texture2D(sm, uv).rgb, mbv);
  if (dbg > .5) { gl_FragColor = vec4(vec3(m), 1.); return; }
  float shp = sharp + mag * .5;
  if (K_SHARP && shp > 0.) { // Làm nét kiểu unsharp-mask chuyên nghiệp: chỉ trên độ sáng (không viền màu), Gaussian thật 3 vòng, cổng nhiễu (không khuếch đại hạt), nén cạnh mạnh, chặn quá đà theo min/max lân cận (không quầng sáng)
    float rs = max(1., .6 / (px.y * 1600.)), y0 = luma(UD ? crm(uv) : texture2D(tex, uv).rgb), ys = y0, wsum = 1., mn = y0, mx = y0;
    for (int j = 0; j < 3; j++) {
      float rr = (j == 0 ? .6 : (j == 1 ? 1.2 : 2.1)) * rs, wr = exp(-.5 * rr * rr / (rs * rs * .8));
      for (int i = 0; i < 8; i++) {
        float a = float(i) * .7853982 + float(j) * .3927; float q = luma(texture2D(tex, uv + vec2(cos(a), sin(a)) * px * rr).rgb);
        ys += q * wr; wsum += wr; mn = min(mn, q); mx = max(mx, q);
      }
    }
    float d = y0 - ys / wsum, ad = abs(d);
    float lw = smoothstep(.02, .16, y0) * (1. - smoothstep(.88, 1., y0));                  // không làm nét chỗ đen kịt / cháy trắng
    d *= mix(.3, 1., smoothstep(.002, .03, ad));                                           // cổng nhiễu: chênh lệch rất nhỏ (hạt) chỉ nét nhẹ
    d /= 1. + ad * 4.5;                                                                    // nén cạnh mạnh (tóc, mi, viền) → không gai
    float k = shp * 2.2 * lw * (1. - m * min(1., skin * 1.6) * .85 + mbv.b * .6);
    float yn = clamp(y0 + d * k, mn - .02, mx + .02);                                      // không vượt quá sáng nhất/tối nhất xung quanh → hết quầng
    c += yn - y0;
  }
  if ((K_SKIN && useSm > .5)) {
    vec3 S = texture2D(sm, uv).rgb;                                         // da đã làm mịn (cỡ vừa)
    // Tách tần số như thợ retouch, theo CỠ KHUÔN MẶT: kết cấu (lỗ chân lông, vân da, lông tơ) = ảnh − bản mờ giữ cạnh ở cỡ ~1% bề rộng mặt;
    // nền da (mảng loang, thâm, đốm) = S, làm mịn ở cỡ lớn hơn nhiều (ảnh thu nhỏ theo mặt). Da mới = nền mịn + kết cấu gốc → mịn đều mà còn nguyên texture.
    vec3 G = c; float gw = 1.;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * .5236; vec2 o = vec2(cos(a), sin(a)) * texR * (mod(float(i), 2.) < .5 ? 1. : .5);
      vec3 s = texture2D(tex, uv + o).rgb; vec3 d = s - c; float w = exp(-dot(d, d) / .08); G += s * w; gw += w; // gần như trung bình thường: hạt kim tuyến, sợi tóc, lông mi lẫn trên da đều nằm trong 'kết cấu' → được giữ nguyên
    }
    vec3 Gm = G / gw, hp = c - Gm;                                              // kết cấu da
    vec3 target = S + hp * (.6 + .55 * keep);                                   // Giữ kết cấu: 0 → 60%, mặc định ~80%, 1 → 115% (rõ hơn gốc chút)
    float strand = smoothstep(.1, .22, length(c - S));                       // điểm khác hẳn nền da (sợi tóc, mi, kim tuyến lẫn trên da) → giữ nguyên ảnh gốc, không làm mịn (tránh tóc đứt khúc)
    float mw = m * (1. - strand);
    vec3 Lr = (even > 0. || tone > 0. || shine > 0. || redu > 0. || form > 0.) ? texture2D(sm3, uv).rgb : S; // nền da cỡ lớn (màu da quanh vùng): chuẩn để so đều màu / đều tông / bóng / đỏ
    // Làm mịn TÁCH SÁNG–MÀU như thợ retouch: màu (lốm đốm đỏ, xanh, thâm) được làm đều mạnh hơn độ sáng → mịn màu mà vẫn giữ vân da
    // BẢO VỆ KHỐI: chỗ nền da có dốc sáng tối rõ (bóng sống mũi, rãnh má, gò má, viền hàm) → độ sáng được làm mịn ít đi; màu vẫn làm đều đủ → mịn mà không bẹt mặt
    vec2 go = texR * 3.5; float gxx = luma(texture2D(sm, uv + vec2(go.x, 0.)).rgb) - luma(texture2D(sm, uv - vec2(go.x, 0.)).rgb), gyy = luma(texture2D(sm, uv + vec2(0., go.y)).rgb) - luma(texture2D(sm, uv - vec2(0., go.y)).rgb);
    float vol = 1. - .7 * smoothstep(.014, .05, length(vec2(gxx, gyy)));
    float ws = mw * skin, yc = luma(c), yT = luma(target);
    c = yc + (yT - yc) * ws * vol + mix(c - yc, target - yT, min(1., ws * 1.35));
    // Xoá mụn / đốm tự động: phần cỡ nốt (lớn hơn lỗ chân lông) còn dư so với nền da → thay bằng nền da, GIỮ nguyên lỗ chân lông; đốm quá đậm (nốt ruồi, sẹo, tóc, mắt) để nguyên
    if (blem > 0.) { vec3 lo = Gm - S; float yl = luma(lo), dv = abs(yl) * 1.7 + length(lo - yl) * 2.4;
      c += (S - Gm) * min(1., smoothstep(.018, .06, dv) * (1. - smoothstep(.2, .34, dv)) * blem * 1.5) * mw; }
    { vec3 hpd = hp / (1. + 8. * abs(hp)); c += hpd * skinDet * 1.8 * mw; }  // Chi tiết da: làm rõ hạt da (hạn biên độ → không khuếch đại mảng loang, nhiễu)
    if (even > 0.) c += ((Lr - luma(Lr)) - (c - luma(c))) * even * m * .9;   // Đều màu da: kéo màu về mức trung bình vùng rộng, giữ nguyên sáng tối
    if (tone > 0.) { float bl = luma(S) - luma(Lr); bl /= 1. + 10. * abs(bl); c -= bl * tone * 1.8 * mw; } // Đều tông (dodge & burn): san phẳng mảng sáng/tối cỡ vừa (quầng thâm, đốm, mảng bóng) trên nền khối mặt; khối lớn (sống mũi, gò má) giữ
    if (shine > 0.) { float y = luma(c), sp = smoothstep(.012, .085, y - luma(Lr)) * (1. - smoothstep(.1, .24, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)))) * smoothstep(.45, .7, y); // vệt bóng dầu: sáng hơn da quanh, ít màu
      float y2 = y - (y - luma(Lr)) * .8 * shine * sp; c = mix(c * (y2 / max(y, .02)), (Lr / max(luma(Lr), .02)) * y2, sp * shine * .55) ;  } // kéo về độ sáng da quanh, trả lại sắc da (không xám bệch)
    { float exc = max(0., c.r - c.g - .10) * .75, rel = max(0., (c.r - c.g) - (Lr.r - Lr.g) - .008) * 1.15; // Giảm đỏ: đỏ tuyệt đối (da ửng, kích ứng) + đỏ hơn da quanh (mụn đỏ, vết muỗi đốt)
      c.r -= max(exc, rel) * redu * m; c.g += max(exc, rel) * redu * m * .08; }
    if (form > 0.) { // Tăng khối: khuếch đại khối sáng tối sẵn có của mặt (nền da cỡ vừa so với nền cỡ lớn), mạnh hơn ở vùng khối đã dựng (gò má, sống mũi, hõm má, viền hàm); nén biên độ → không cháy, không bẩn
      float fb = luma(S) - luma(Lr); fb /= 1. + 7. * abs(fb); vec4 fk = texture2D(mC, uv);
      c += fb * form * 2.6 * (1. + .9 * max(fk.r, fk.g)) * mw; }
    if (glow > 0. || white > 0. || skinTone != 0.) { // SÁNG – TRẮNG – TÔNG da trong không gian OKLab (đổi độ sáng/độ đậm màu thật, không nhân RGB → không bệch, không cháy)
      vec3 o = lin2ok(toLin(clamp(c, 0., 1.))); float L0 = o.x, wm = mw;
      o.x = pow(max(L0, .001), 1. - .3 * glow * wm);                                      // Sáng da: cong gamma độ sáng — nâng vùng trung tính, giữ đáy tối và đỉnh sáng (không phẳng, không cháy)
      o.yz *= 1. + (o.x - L0) * 1.6 * glow * wm;                                          // giữ da hồng hào khi sáng lên
      float wh = white * wm;                                                              // Trắng da: bớt vàng nhiều, bớt đỏ ít, sáng lên có vai mềm
      o.x += (1. - o.x) * wh * .3 * (1. - o.x * .4);
      o.y *= 1. - .2 * wh; o.z *= 1. - .55 * wh;
      float tp = max(skinTone, 0.) * wm, tc = max(-skinTone, 0.) * wm;                    // Tông: + hồng hào trong trẻo (bớt vàng, thêm hồng, sáng trong) · − trắng cam (ấm đào, bớt hồng)
      o.x += (1. - o.x) * (tp * .14 + tc * .1);
      o.y += tp * .02 - tc * .008; o.z = o.z * (1. - .5 * tp) + tc * .032;
      c = toSrgb(ok2lin(o)); }
    c *= mix(vec3(1.), vec3(1. + .05 * warm, 1., 1. - .06 * warm), m);      // Ấm da (+) / Lạnh da (−)
  }
  if ((K_MK && useMk > .5)) { // trang điểm theo mặt nạ khuôn mặt (mA: R môi · G răng · B lòng trắng mắt · A chân mày; mB: R má · G mí mắt)
    vec4 a = texture2D(mA, uv), b = mbv;
    // chỉ làm mềm mặt nạ ở gần khuôn mặt (lấy 4 điểm xa thử trước) cho đỡ nặng
    vec2 far = lipR * 5.;
    float near = a.r + a.g + a.b + a.a + b.r + b.g + texture2D(mA, uv + vec2(far.x, 0.)).r + texture2D(mA, uv - vec2(far.x, 0.)).a + texture2D(mB, uv + vec2(0., far.y)).r + texture2D(mB, uv - vec2(0., far.y)).g;
    float nr = near > .003 ? 1. : 0.; // ngoài vùng mặt thì khỏi nhoè
    if (K_SCULPT && (sculpt > 0. || handOn > .5)) { // Khối sáng tối: R = vùng bắt sáng (sống mũi, trán, gò má, cằm) · G = vùng tạo khối tối (hõm má, viền hàm)
      vec4 sq = sculpt > 0. ? blurG(mC, uv, lipR * (.4 + 5. * sculptSoft)) : vec4(0.), sq2 = handOn > .5 ? texture2D(mC, uv) : vec4(0.); // nét cọ (B/A) đã mềm sẵn từ lúc vẽ (Độ toả nét cọ tính trên CPU) → đọc thẳng, không nhoè vòng (hết vệt) // Độ toả khối = độ nhoè Gaussian: càng cao càng bông mịn (R/G = khối tự động, B/A = phần đánh thêm bằng cọ)
      vec2 sc = vec2(sq.r * sculpt * 2. * sculptLi + 2. * sq2.b * sculptHand * 2. * handLi, sq.g * sculpt * 2. * sculptDa + 2. * sq2.a * sculptHand * 2. * handDa); // Độ sáng / Độ tối của từng mask: 0.5 = giữ nguyên, 0 = tắt, 1 = gấp đôi; // MASK 1 (R/G, khối tự động): Mức khối + Độ toả khối · MASK 2 (B/A, nét cọ): Mức + Độ toả riêng, blur riêng
      float sk = skinMask(c, mbv);                                     // chỉ tô lên DA (không lem ra tóc, nền, môi, mắt) → không còn vệt xám
      float lc = luma(c);
      float hk = sc.r * sk * (1. - smoothstep(.8, .98, lc)); c += (1. - c) * (1. - exp(-.55 * hk)) + c * hk * .1; // bắt sáng như ánh phấn highlight (nâng rõ vùng trung tính, chỗ đã sáng thì thôi)
      vec3 tan = c * vec3(.8, .69, .6);                                                    // khối tối: như phấn tạo khối nâu ấm (giữ sắc da, không xám)
      float dk = sc.g * sk * 1.05; c *= pow(vec3(.8, .69, .6), vec3(dk)); c = shoulder(c); } // dk > 1 = đã tô chồng → tối thêm
    float l0 = luma(c), s0 = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    if (K_TEETH) {
    float tg = smx(mA, uv, a, 1.4, teethSoft * nr).g * smoothstep(.40, .62, l0) * (1. - smoothstep(.18, .42, s0)); // răng: chỉ chỗ sáng và ít màu (bỏ khoang miệng, lưỡi)
    c = mix(c, vec3(l0) * vec3(.985, 1., 1.035), tg * teeth * .85);                       // Trắng răng: khử ố vàng (giữ độ sáng)
    c = mix(c, min(vec3(1.), c * 1.2 + .035), tg * teethB * .9);                            // Sáng răng: nâng sáng
    }
    if (K_EYES) {
    float em = smx(mA, uv, a, 1.4, eyeSoft * nr).b * eyes * smoothstep(.45, .68, l0) * (1. - smoothstep(.2, .45, s0)); // lòng trắng mắt
    c = mix(c, vec3(min(1., l0 * 1.08 + .08)), em * .8);
    }
    if (K_LIPS) {
    float ar = smx(mA, uv, a, 1.4, lipSoft * nr).r, e = .22 + lipSoft * .3, lmk = smoothstep(.5 - e, .5 + e, ar); // mép môi: sắc (Độ toả 0) → mềm
    // son như thợ retouch: độ sáng mới = độ sáng của màu son × (độ sáng điểm này / độ sáng trung bình của môi)
    // → giữ nguyên vân môi, nếp, khối căng mọng, vệt bóng; chỉ đổi MÀU. Vệt bóng sáng ngả trắng tự nhiên, không bị nhuộm phẳng.
    vec3 lc0 = clamp(shade(lipColor, lipTone), .002, 1.); float Lc = max(.02, luma(lc0));
    float rt = l0 / max(.04, lipL), Lt = min(.97, Lc * pow(rt, .9) + max(0., l0 - lipL) * .12);
    vec3 tone = lc0 * (Lt / Lc); float mx = max(tone.r, max(tone.g, tone.b));
    if (mx > 1.) tone = mix(tone, vec3(Lt), (mx - 1.) / max(mx - Lt, .001));               // vượt trần: bớt bão hoà vừa đủ, giữ đúng độ sáng (không xám, không cháy)
    tone = mix(tone, vec3(Lt), smoothstep(.78, .98, l0) * .55);                                // vệt bóng thật trên môi ngả trắng tự nhiên
    c = mix(c, clamp(tone, 0., 1.), lmk * lips * .9);
    }
    if (K_BROW) {
    vec3 bw = browColor / max(.04, luma(browColor)) * (.3 + luma(browColor) * .4);              // chân mày: sắc theo màu chọn, màu sáng thì tô nhẹ hơn
    c = mix(c, clamp(shade(c * bw, browTone), 0., 1.), smx(mA, uv, a, 1.4, browSoft * nr).a * brow * .85);
    }
    if (K_BLUSH) {
    float bm = smx(mB, uv, b, 3.5, blushSoft * nr).r * (1. + .15 * blushSoft);                                              // má hồng: Độ toả càng cao càng loang rộng
    vec3 bt = clamp(c * blushColor / max(.08, luma(blushColor)), 0., 1.);                     // nhân màu má (giữ sáng tối của da)
    c = mix(c, mix(c, clamp(shade(bt, blushTone), 0., 1.), .6), clamp(bm, 0., 1.) * blush);
    }
    if (K_LID) {
    c = mix(c, shade(c * vec3(.78, .62, .66), lidTone), smx(mB, uv, b, 3.5, eyeSoft * nr).g * lid * .75);                 // phấn mắt
    }
  }
  if (exposure != 0. || temp != 0. || tint != 0.) { // Phơi sáng / Nhiệt màu / Sắc: không đổi thì bỏ qua
  vec3 lin = toLin(c);                                   // sang ánh sáng tuyến tính (sRGB chuẩn) để đổi độ sáng đúng như máy ảnh
  lin *= exp2(exposure);
  vec3 wb = vec3(1. + temp * .28, 1. - tint * .12, 1. - temp * .28); wb.rb *= 1. + tint * .06; // nhiệt màu: + ấm (vàng), − lạnh (xanh) · sắc: + hồng tím, − xanh lá
  lin *= wb / dot(wb, vec3(.2126, .7152, .0722));        // GIỮ ĐỘ SÁNG khi đổi nhiệt màu (như Lightroom): chỉ đổi màu, không sáng/tối theo
  { // vai mềm như phim khi kéo sáng: vùng sáng cong dần về trắng thay vì cháy phẳng; Phơi sáng 0 và WB mặc định → không đổi gì
    float m = max(lin.r, max(lin.g, lin.b)), kn = 1. - .34 * smoothstep(0., 1.6, exposure) - .1 * clamp(length(vec2(temp, tint)), 0., 1.);
    if (m > kn) { float m2 = kn + (1. - kn) * (1. - exp(-(m - kn) / max(1. - kn, 1e-4))); lin *= m2 / m; lin = mix(lin, vec3(m2), smoothstep(1.3, 4., m) * .75); }
  }
  c = toSrgb(lin);
  }
  float l = luma(c);
  // Vùng sáng · Vùng tối · Màu trắng · Màu đen như Lightroom: đường cong trên LỚP NỀN sáng tối (lọc giữ cạnh), chi tiết nhỏ giữ nguyên theo tỉ lệ
  // → kéo max vẫn còn lỗ chân lông, sợi tóc; Vùng sáng luôn giữ trắng ở trắng (không đẩy cháy), Màu trắng có vai mềm (không cắt phẳng)
  // độ sáng 'theo kiểu Lightroom': trộn độ sáng với kênh màu mạnh nhất → màu đậm (nơ đỏ, son) không bị coi là vùng tối mà dìm thành đen
  if (useLocal > .5) { // chưa kéo thanh Ánh sáng nào thì bỏ cả khối cho nhẹ (kết quả giống hệt)
  float B = mix(l, max(c.r, max(c.g, c.b)), .45);
  if (useLocal > .5) { vec3 q3 = clamp(toSrgb(toLin(texture2D(sm3, uv).rgb) * exp2(exposure)), 0., 1.); B = mix(B, mix(luma(q3), max(q3.r, max(q3.g, q3.b)), .45), .75); } // chi tiết nhỏ (mắt, mi) đi theo vùng quanh nó như Camera Raw
  float T = B;
  // (hệ số chỉnh theo 13 cặp ảnh so với Camera Raw anh Hào chụp 30.11)
  if (highlights > 0.) T += highlights * .85 * smoothstep(.3, .97, T) * (1. - T);            // vùng sáng +: nâng phần sáng, đỉnh trắng đứng yên (hệ số ≤ 1 → không gập ngược)
  else T += highlights * .17 * smoothstep(.35, 1., T) * T;                              // vùng sáng −: kéo cả phần gần trắng về (cứu phông, da cháy) như Camera Raw
  if (shadows > 0.) T += shadows * 1.5 * (1. - smoothstep(0., .55, T)) * (T + .03);    // vùng tối +: nâng tóc/vùng tối thấy chi tiết
  else T += shadows * .7 * (1. - smoothstep(.08, .5, T)) * T;                          // vùng tối −: tối sâu, điểm đen đứng yên
  // Màu trắng / Màu đen = dời ĐIỂM TRẮNG / ĐIỂM ĐEN như Levels của Camera Raw (tác động cả dải, mạnh dần về phía đầu), đầu sáng có vai mềm (không cắt phẳng)
  if (whites > 0.) { T += whites * .55 * T * T; if (T > .8) T = .8 + .2 * (1. - exp(-(T - .8) / .2)); }
  else T *= 1. + whites * .15 * T;
  if (blacks > 0.) T += blacks * .16 * (1. - T) * (1. - T);
  else T *= 1. + blacks * .8 * (1. - T) * (1. - T); // màu đen −: NHÂN (không ép về 0) → con ngươi, tóc tối sâu mà vẫn còn màu + chi tiết
  T = clamp(T, 0., 1.);
  if (mids != 0.) T = mix(T, pow(clamp(T, .001, 1.), exp2(-mids * .55)), smoothstep(0., .04, T)); // vùng trung tính: cong gamma, 2 đầu giữ nguyên
  { float r = T / max(B, .001); vec3 cm = c * r, ca = c + (T - B); // tối đi = nhân (giữ màu) · sáng lên = chủ yếu CỘNG như Camera Raw (tóc nâu nâng lên nâu xám, không ngả cam)
    c = fitL(r <= 1. ? mix(ca, cm, smoothstep(.01, .06, B)) : mix(ca, cm, .6 * smoothstep(.01, .06, B))); } // nâng: 60% nhân (giữ sắc ấm của con ngươi, tóc nâu) + 40% cộng (không ngả cam)
  } // hết khối Vùng sáng/tối/Màu trắng/Màu đen
  // tương phản = đường cong chữ S trên ĐỘ SÁNG, giữ chặt 2 đầu đen/trắng (như Lightroom): không cháy, không bết; − thì mềm dần chứ không xám phẳng
  if (contrast != 0.) { vec3 q = pow(clamp(c, 0., 1.), vec3(.82)); q = q + contrast * (q * q * (3. - 2. * q) - q); c = pow(max(q, 0.), vec3(1. / .82)); } // điểm tựa ~0,43 như Camera Raw → tăng tương phản thì phần sáng/phông trắng hẳn lên // tương phản = đường cong chữ S trên TỪNG KÊNH màu như Lightroom: tăng thì màu đậm lên, đỏ vẫn đỏ; 2 đầu đen/trắng đứng yên
  if (useCurve > .5) { c = clamp(c, 0., 1.) * (255. / 256.) + .5 / 256.; c = vec3(texture2D(lut, vec2(c.r, .5)).r, texture2D(lut, vec2(c.g, .5)).g, texture2D(lut, vec2(c.b, .5)).b); } // Đường cong (Curve): bảng tra 256 mức cho từng kênh
  if (sat != 0. || vib != 0.) { // Bão hoà / Sống động trong OKLab: đổi độ đậm, giữ độ sáng + sắc; màu sắp tràn khung được NÉN MỀM (không cắt → không bết, không lệch sắc)
    c = clamp(c, 0., 1.);
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float skn = clamp((c.r - c.g) * 5., 0., 1.) * clamp((c.g - c.b) * 5., 0., 1.) * (1. - smoothstep(.3, .55, c.r - c.b)); // màu da người (cam nhạt)
    vec3 o = lin2ok(toLin(c)); float C = length(o.yz);
    if (C > 1e-4) {
      float kv = 1. + vib * .9 * (1. - smoothstep(0., .3, C)) * (vib > 0. ? 1. - .85 * skn : 1.);       // sống động: tăng màu đang nhạt, da người tăng ít
      float ks = 1. + sat * (sat > 0. ? 1. - .45 * smoothstep(.08, .24, C) : 1.);                    // bão hoà: màu đã đậm thì tăng ít hơn
      float C2 = C * max(kv, 0.) * max(ks, 0.);
      // mép khung màu tính THẲNG (không vòng lặp → nhanh trên mọi GPU): đi từ màu xám cùng độ sáng tới màu đích trong ánh sáng tuyến tính, tìm chỗ chạm biên 0..1
      float gy = o.x * o.x * o.x; vec3 g3 = vec3(gy), d = ok2lin(vec3(o.x, o.yz * (C2 / C))) - g3;
      vec3 lim = mix(g3 / max(-d, 1e-6), (1. - g3) / max(d, 1e-6), step(0., d));
      float Cm = C2 * min(lim.x, min(lim.y, lim.z)), kn = min(Cm, max(.82 * Cm, C)), Cf = C2;
      if (Cf > kn) Cf = kn + (Cm - kn) * (1. - exp(-(Cf - kn) / max(Cm - kn, 1e-4)));                  // nén mềm sát mép khung màu
      c = toSrgb(g3 + d * (Cf / max(C2, 1e-5)));
    }
  }
  if (useMix > .5) c = mixer(clamp(c, 0., 1.));                     // trộn màu từng dải
  if (useGrade > .5) c = grade(clamp(c, 0., 1.));                   // phối màu 3 vùng
  if (K_CLAR && clarity != 0.) { // Rõ nét: nền = bản làm mờ Gaussian nhiều cấp (mịn, không răng cưa). + : tăng tương phản chi tiết vừa (nén cạnh mạnh, ưu tiên vùng trung tính) · − : mờ mềm như Gaussian blur
#ifdef HAS_BL
    vec3 lo = UD ? crm(uv) : texture2D(tex, uv).rgb, Bc = texture2D(cb, uv).rgb;
    if (clarity > 0.) {
      float d = dot(lo - Bc, vec3(.299, .587, .114)); d /= 1. + abs(d) * 4.;
      float lc = luma(c), wt = smoothstep(.04, .4, lc) * (1. - smoothstep(.72, 1., lc)) * (1. - .55 * m * min(1., skin * 2.)); // chỉ vùng trung tính; ít hơn trên da; không ép đen bóng tối / không cháy vùng sáng
      c += d * clarity * 1.15 * wt;
    } else c += (Bc - lo) * (-clarity) * .8;
#endif
  }
  if (K_DEH && dehaze != 0.) { // Khử mờ: + kéo lớp sương mù (đen sâu hơn, màu đậm hơn) · − thêm sương mờ ảo
    if (dehaze > 0.) { c = (c - .07 * dehaze) / (1. - .09 * dehaze); c = mix(vec3(dot(c, vec3(.299, .587, .114))), c, 1. + .22 * dehaze); }
    else c = mix(c, vec3(.78, .78, .8), -dehaze * .32);
  }
#ifdef HAS_BL
  if (K_BLOOM && bloom > 0.) { // Glow bông: bản làm mờ nhiều cấp của PHẦN SÁNG (đã lọc ngưỡng khi làm mờ) → nhuộm màu glow → trộn screen, có dither chống vằn
    vec3 B = texture2D(bl, uv).rgb;
    vec3 tint = bloomColor / max(.001, max(bloomColor.r, max(bloomColor.g, bloomColor.b)));
    vec3 g = mix(B, vec3(dot(B, vec3(.299, .587, .114))) * 1.35 * tint, bloomA);
    vec3 add = g * bloom * 1.15 + (gh(gl_FragCoord.xy) - .5) / 255.;
    c = 1. - (1. - c) * (1. - clamp(add, 0., 1.));
    c = mix(c, c + (B - c) * .5, bloom * (1. - bloomT) * .22); // ngưỡng thấp: thêm màn sương mơ nhẹ
  }
#endif
  if (K_VIG && vignette != 0.) { // Viền tối (−: viền sáng): độ toả (vigSoft) · độ bo (vigRound: 0 = vuông góc, 0,5 = bầu dục theo khung, 1 = tròn). Rìa smootherstep (không lộ vòng), có dither
    float asp = crop.w * px.x / (crop.z * px.y), rd = vigRound, nn = mix(7., 2., smoothstep(0., .5, rd));
    vec2 q = abs((ouv - .5) * 2.); q.y *= mix(1., 1. / asp, smoothstep(.5, 1., rd));
    float dd = pow(pow(max(q.x, 1e-4), nn) + pow(max(q.y, 1e-4), nn), 1. / nn) / pow(2., 1. / nn), wd = .3 + .9 * vigSoft;
    float t = clamp((dd - (.7 - wd * .5)) / wd, 0., 1.), v = t * t * t * (t * (t * 6. - 15.) + 10.);
    if (vignette > 0.) c *= 1. - vignette * .6 * v; else c = 1. - (1. - c) * (1. + vignette * .75 * v);
    c += (gh(gl_FragCoord.xy) - .5) / 255. * v;
  }
  if (K_GRAIN && grain > 0.) { // Hạt phim: hạt mịn 1 lớp gắn vào điểm ảnh gốc (không có hạt tụ → không bẩn ảnh), yếu ở bóng tối và vùng cháy sáng, chỉ chút hạt màu
    vec2 gp = vuv / px / (1. + grainSize * 2.4);
    float lg = dot(c, vec3(.299, .587, .114)), w = smoothstep(0., .3, lg) * (1. - .55 * smoothstep(.65, 1., lg));
    float n = (gv(gp) + gv(gp + 37.7) - 1.) * 1.35;
    vec3 nc = vec3(gv(gp + 71.3), gv(gp + 113.9), gv(gp + 211.1)) - .5;
    c += (vec3(n) + nc * .12) * grain * .085 * w;
  }
  c = clamp(shoulder(c), 0., 1.);
  if (dith > .5) c = clamp(c + (gh(gl_FragCoord.xy) + gh(gl_FragCoord.xy + 19.19) - 1.) / 255., 0., 1.); // dither tam giác ±1 mức: hết vằn bậc thang khi kéo mạnh (ảnh chưa chỉnh: không đụng)
  if ((K_MKV && mkOn > .5)) { float v = clamp(dot(texture2D(mA, uv), mkView) + dot(texture2D(mB, uv).rg, mkViewB) , 0., 1.); c = mix(c, vec3(1., .28, .62), v * .55);
    if (ctView > .5) { vec4 q = texture2D(mC, uv); float ka = min(1., sculpt * 2.), kh = min(1., sculptHand * 2.), hi = min(1., q.r * ka * min(1., sculptLi * 2.) + q.b * kh * min(1., handLi * 2.)), sh = min(1., q.g * ka * min(1., sculptDa * 2.) + q.a * kh * min(1., handDa * 2.)); c = mix(c, vec3(1., .78, .25), hi * .62); c = mix(c, vec3(.25, .45, 1.), sh * .62); } } // Xem vùng đánh khối: vàng = chỗ sáng, xanh = chỗ tối (cả nét cọ và khối tự động) // đang dùng cọ sửa vùng: tô hồng vùng đang được áp
  gl_FragColor = vec4(c, 1.); // chốt cuối giữ sắc
}`;
// Đọc texture bằng texture2DLod(…, 0): các texture ở đây KHÔNG có mipmap nên kết quả giống hệt texture2D, nhưng không cần đạo hàm → trình dịch Direct3D (ANGLE/Windows) không còn phải chạy cả nhánh `if` không dùng tới (vòng lặp mờ Gaussian của mặt nạ chạy cho MỌI điểm ảnh)
const FS_MAIN = '#extension GL_EXT_shader_texture_lod : enable\n#ifdef GL_EXT_shader_texture_lod\n#define T2(s, u) texture2DLodEXT(s, u, 0.)\n#else\n#define T2(s, u) texture2D(s, u)\n#endif\n' + FS_MAIN_SRC.replace(/texture2D\(/g, 'T2(');

// mặc định của từng thanh (khớp tên uniform float trong shader chính). keep = Giữ kết cấu mặc định 35%.
export const DEFAULTS = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temp: 0, tint: 0, sat: 0, vib: 0, sharp: 0, skin: 0, glow: 0, keep: 0.35, even: 0, redu: 0, warm: 0, skinR: 0, tone: 0, shine: 0, blem: 0, white: 0, skinTone: 0, form: 0, lips: 0, teeth: 0, blush: 0, lid: 0, brow: 0, eyes: 0,
  whites: 0, blacks: 0, skinDet: 0, sculpt: 0, sculptSoft: 0.5, sculptHand: 0.5, sculptHandSoft: 0.5, sculptLi: 0.5, sculptDa: 0.5, handLi: 0.5, handDa: 0.5, denoise: 0, // chi tiết da · khối sáng tối · khử noise
  lipTone: 0, blushTone: 0, browTone: 0, lidTone: 0, // Đậm nhạt màu son · má · chân mày · phấn mắt
  mids: 0, teethB: 0, teethSoft: 0.3, eyeSoft: 0.3, browSoft: 0.3, blushSoft: 0.5, // vùng trung tính · răng sáng · các thanh Độ toả
  lipSoft: 0.3, clarity: 0, dehaze: 0, vignette: 0, vigSoft: 0.5, vigRound: 0.5, grain: 0, grainSize: 0.3, bloom: 0, bloomR: 0.5, bloomT: 0.5, // + Glow bông: độ mạnh · độ lan · ngưỡng vùng sáng
   // Độ toả son · Chi tiết
  gShX: 0, gShY: 0, gShL: 0, gMiX: 0, gMiY: 0, gMiL: 0, gHiX: 0, gHiY: 0, gHiL: 0, gBal: 0, // Phối màu
  ...Object.fromEntries(['h', 's', 'l'].flatMap((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [t + i, 0]))) }; // Trộn màu: h = sắc độ, s = bão hoà, l = độ sáng của 8 dải
const MIX = Object.keys(DEFAULTS).filter((k) => /^[hsl]\d$/.test(k));
const GRADE = Object.keys(DEFAULTS).filter((k) => /^g(Sh|Mi|Hi|Bal)/.test(k));
const MAKEUP = ['lips', 'teeth', 'teethB', 'blush', 'lid', 'brow', 'eyes', 'sculpt'];
const SKINFX = ['skin', 'glow', 'even', 'redu', 'skinDet', 'tone', 'shine', 'blem', 'white', 'form']; // dương thì cần ảnh làm mịn
const COARSE = { rad: 30, sig: 0.13 };           // bộ lọc cỡ lớn cho Đều màu da

export function createEditor(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null; // máy không hỗ trợ WebGL
  gl.getExtension('EXT_shader_texture_lod'); // bật cho FS_MAIN (xem T2); máy không có thì T2 = texture2D như cũ
  const mkShader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const make = (fs, names) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, mkShader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, mkShader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const U = {}; names.forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
    return { prog, U };
  };
  const canBloom = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) >= 10; // glow + rõ nét cần 10 bộ texture; máy nào chỉ có 8 thì bỏ glow, các chức năng khác vẫn chạy
  const MAIN_NAMES = ['tex', 'sm', 'dsp', 'mA', 'mB', 'sm3', 'px', 'gs', 'useSm', 'useD', 'useMk', 'dbg', 'lipColor', 'uRef', 'useMix', 'useGrade', 'lipR', 'blushColor', 'browColor', 'crop', 'mC', 'lut', 'useCurve', 'useLocal', 'texR', 'lipL', 'mkOn', 'mkView', 'mkViewB', 'ctView', 'handOn', 'dith', 'bl', 'cb', 'bloomA', 'bloomColor', ...Object.keys(DEFAULTS)];
  const main = make((canBloom ? '#define HAS_BL\n' : '') + FS_MAIN, MAIN_NAMES); main.sent = {};
  const blur = make(FS_BL, ['tex', 'dir', 'thr', 'sig', 'mode']);
  const blUp = make(FS_BLU, ['a', 'b', 'bsz', 'wa', 'wb']);
  const blit = make('precision mediump float; varying vec2 uv; uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex, uv); }', ['tex']); // chỉ dùng khi tự hạ độ phân giải lúc kéo thanh
  const smooth = make(FS_SMOOTH, ['tex', 'px', 'rad', 'sig']);
  if (!main || !smooth || !blur || !blUp || !blit) return null;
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
  const tex = mkTex(), smTex = mkTex(), sm3Tex = mkTex(), dspTex = mkTex(), mATex = mkTex(), mBTex = mkTex(), mCTex = mkTex(), lutTex = mkTex();
  for (const t of [mATex, mBTex, mCTex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } // mặt nạ khuôn mặt (khi chưa thấy mặt: trống)
  gl.bindTexture(gl.TEXTURE_2D, dspTex); // bản đồ biến dạng đọc từng ô (NEAREST), nội suy làm trong shader
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fbo = gl.createFramebuffer();
  const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), matchMedia('(pointer: coarse)').matches ? 3072 : 8192); // máy tính: giữ cỡ gốc tới 8192px (ảnh 24 MP = 6000px) để ảnh tải về nét như ảnh gốc

  let params = { ...DEFAULTS };
  let sw = 1, sh = 1, crop = null, useCurve = false, faceWpx = 0, smDs = 1; // faceWpx = bề rộng mặt lớn nhất (px ảnh gốc) → cỡ làm mịn + cỡ kết cấu da // cỡ ảnh gốc · vùng cắt [x, y, rộng, cao] (0..1, gốc trên trái) · có đường cong
  // cọ sửa vùng trang điểm: mặt nạ gốc (máy dựng) + bản đang dùng (gốc + các nét cọ) — vẽ lại từ gốc khi Hoàn tác
  let mkSnap = null, mkBase = null, mkCur = null, mkW = 0, mkH = 0, mkStrokes = [], mkStroke = null, mkViewCh = null;
  let ctBuf = null, ctBox = null, ctT = 0; // cọ đánh khối: độ phủ lớn nhất của nét đang vẽ tại từng điểm (0..1) + vùng đã chạm
  const isCt = (st) => st && (st[0] === 'hi' || st[0] === 'sh' || st[0] === 'hs');
  const ctReset = () => { // xoá bộ đệm nét (chỉ vùng nét trước đã chạm)
    if (!ctBuf || ctBuf.length !== mkW * mkH) { ctBuf = new Float32Array(mkW * mkH); ctBox = null; return; }
    if (ctBox) for (let y = ctBox[1]; y <= ctBox[3]; y++) ctBuf.fill(0, y * mkW + ctBox[0], y * mkW + ctBox[2] + 1);
    ctBox = null; };
  const MKCH = { lip: [0, 0], teeth: [0, 1], sclera: [0, 2], brow: [0, 3], blush: [1, 0], lid: [1, 1], hi: [2, 0], sh: [2, 1], hs: [2, 0] }; // hi/sh = cọ ĐÁNH SÁNG / ĐÁNH TỐI sửa thẳng vào khối tự động (mC.R = vùng bắt sáng, mC.G = vùng tối) → cùng độ toả, cùng cách áp · hs = xoá cả hai // [mặt nạ A/B, kênh]
  let clKey = '', clSig = '', clLv = [], clOut = null; // Rõ nét: kim tự tháp làm mờ cả ảnh (không lọc ngưỡng)
  let blKey = '', blSig = '', blLv = [], blOut = null, bloomColor = [1, 0.85, 0.66], bloomA = 0.7; // Glow bông: khoá để làm lại khi đổi độ lan / ảnh đổi · màu glow · mức nhuộm màu
  let loaded = false, raf = 0, smKey = -1, smDone3 = false, dbgMask = false;

  // ---------- Biến dạng: lưới ≤512 ô cạnh dài. `grid` = nét cọ (CPU), `auto` = thanh khuôn mặt tự động; GPU nhận tổng hai lưới ----------
  let gw = 1, gh = 1, grid = new Float32Array(2), hasWarp = false, dirtyD = false, gridSnap = null;
  let auto = new Float32Array(2), hasAuto = false, autoP = {};
  let work = null, pristine = null, heals = []; // Xoá mụn: ảnh đang làm việc (ImageData), bản gốc nguyên vẹn, danh sách nốt đã xoá [nx, ny, nr]
  let lipL = 0.45, browColor = [0.357, 0.239, 0.18], blushColor = [0.95, 0.62, 0.62], lipR = [0.002, 0.002], faces = [], srcCanvas = null, lipColor = [0.78, 0.06, 0.18], hasMasks = false, skinRef = [0, 0, 0];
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

  let passRan = false; // có lượt nặng (làm mịn / glow / rõ nét) chạy trong khung này → không dùng để đo tốc độ
  const runSmooth = (target, rad, sig, w, h) => {
    passRan = true; // lượt làm mịn → ghi vào texture `target`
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

  const fboTo = (dst, W, H) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0); gl.viewport(0, 0, W, H); };
  const blPass = (src, dst, W, H, dx, dy, mode, sig, st, knee) => {
    fboTo(dst, W, H); gl.useProgram(blur.prog); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    gl.uniform1i(blur.U.tex, 0); gl.uniform2f(blur.U.dir, dx, dy); gl.uniform2f(blur.U.thr, st, knee); gl.uniform1f(blur.U.sig, sig); gl.uniform1f(blur.U.mode, mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const upPass = (a, b, dst, W, H, bw, bh, wa, wb) => {
    fboTo(dst, W, H); gl.useProgram(blUp.prog); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b);
    gl.uniform1i(blUp.U.a, 0); gl.uniform1i(blUp.U.b, 1); gl.uniform2f(blUp.U.bsz, bw, bh); gl.uniform1f(blUp.U.wa, wa); gl.uniform1f(blUp.U.wb, wb);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
  };
  // Glow bông kiểu Photoshop nhiều bước: (1) lọc phần sáng + thu nhỏ, (2) kim tự tháp làm mờ Gaussian thật ở nhiều cấp (mỗi cấp nhỏ đi một nửa), (3) cộng các cấp theo độ lan,
  // phóng dần từ cấp nhỏ lên bằng bicubic → vầng sáng cực mịn, không lộ ô vuông, không vằn
  const runBloom = (p, w, h) => {
    passRan = true;
    const ds0 = Math.max(2, Math.round(Math.max(w, h) / 1024)), sizes = []; let cw = Math.ceil(w / ds0), ch = Math.ceil(h / ds0);
    while (sizes.length < 7 && Math.min(cw, ch) >= 6) { sizes.push([cw, ch]); cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); }
    const key = sizes.map((z) => z.join('x')).join(',');
    if (key !== blSig) {
      for (const l of blLv) { gl.deleteTexture(l.A); gl.deleteTexture(l.B); }
      blLv = sizes.map(([W, H]) => { const A = mkTex(), B = mkTex(); for (const t of [A, B]) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } return { A, B, W, H }; }); blSig = key;
    }
    const L = blLv.length, SG = 1.6, t0 = p.bloomT * 0.75, knee = 0.05 + 0.3 * p.bloomT;
    for (let l = 0; l < L; l++) {
      const c = blLv[l], q = blLv[l - 1];
      if (l === 0) blPass(tex, c.A, c.W, c.H, 1 / w, 1 / h, 1, t0, ds0 / 4, knee); else blPass(q.A, c.A, c.W, c.H, 1 / q.W, 1 / q.H, 1, 0, 0.5, 0);
      blPass(c.A, c.B, c.W, c.H, 1 / c.W, 0, 0, SG, 0, 0); blPass(c.B, c.A, c.W, c.H, 0, 1 / c.H, 0, SG, 0, 0);
    }
    const ctr = p.bloomR * (L - 1), wt = blLv.map((_, l) => Math.exp(-((l - ctr) ** 2) / (2 * 0.85 * 0.85)) + 0.04), ws = wt.reduce((a, b) => a + b, 0);
    for (let l = L - 1; l >= 0; l--) {
      const c = blLv[l], n = blLv[l + 1], wl = wt[l] / ws;
      if (n) upPass(c.A, n.B, c.B, c.W, c.H, n.W, n.H, wl, 1); else upPass(c.A, c.A, c.B, c.W, c.H, 1, 1, wl, 0);
    }
    blOut = blLv[0].B; blKey = p.bloomR + '|' + p.bloomT;
  };

  const runClar = (p, w, h) => {
    passRan = true; // cùng cách làm với Glow nhưng không lọc sáng: nền mờ = tổng các cấp Gaussian quanh cỡ đã chọn (+ : cỡ ~2–4% cạnh dài, − : nhỏ hơn cho mờ mịn)
    const ds0 = Math.max(2, Math.round(Math.max(w, h) / 1024)), sizes = []; let cw = Math.ceil(w / ds0), ch = Math.ceil(h / ds0);
    while (sizes.length < 7 && Math.min(cw, ch) >= 6) { sizes.push([cw, ch]); cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); }
    const key = sizes.map((z) => z.join('x')).join(',');
    if (key !== clSig) {
      for (const l of clLv) { gl.deleteTexture(l.A); gl.deleteTexture(l.B); }
      clLv = sizes.map(([W, H]) => { const A = mkTex(), B = mkTex(); for (const t of [A, B]) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } return { A, B, W, H }; }); clSig = key;
    }
    const L = clLv.length, SG = 1.6;
    for (let l = 0; l < L; l++) {
      const c = clLv[l], q = clLv[l - 1];
      if (l === 0) blPass(tex, c.A, c.W, c.H, 1 / w, 1 / h, 1, 0, ds0 / 4, 0); else blPass(q.A, c.A, c.W, c.H, 1 / q.W, 1 / q.H, 1, 0, 0.5, 0);
      blPass(c.A, c.B, c.W, c.H, 1 / c.W, 0, 0, SG, 0, 0); blPass(c.B, c.A, c.W, c.H, 0, 1 / c.H, 0, SG, 0, 0);
    }
    const ctr = Math.min(L - 1, p.clarity > 0 ? 3.2 : 0.4), wt = clLv.map((_, l) => Math.exp(-((l - ctr) ** 2) / (2 * 0.7 * 0.7)) + 0.005), ws = wt.reduce((a, b) => a + b, 0);
    for (let l = L - 1; l >= 0; l--) {
      const c = clLv[l], n = clLv[l + 1], wl = wt[l] / ws;
      if (n) upPass(c.A, n.B, c.B, c.W, c.H, n.W, n.H, wl, 1); else upPass(c.A, c.A, c.B, c.W, c.H, 1, 1, wl, 0);
    }
    clOut = clLv[0].B; clKey = p.clarity > 0 ? 'p' : 'n';
  };

  const DKEYS = Object.keys(DEFAULTS);
  // Bản biên dịch chuyên biệt theo tính năng đang bật (cờ bit): WARP 1 · DEN 2 · SHARP 4 · SKIN 8 · MK 16 · CLAR 32 · DEH 64 · BLOOM 128 · VIG 256 · GRAIN 512 · MKV 1024.
  // Bản đủ (main) luôn có sẵn và cho kết quả giống hệt; bản chuyên biệt biên dịch ở nền (KHR_parallel_shader_compile), xong thì dùng — trong lúc chờ vẫn vẽ bằng bản đủ nên không khựng.
  const FLAG_NAMES = ['WARP', 'DEN', 'SHARP', 'SKIN', 'MK', 'CLAR', 'DEH', 'BLOOM', 'VIG', 'GRAIN', 'MKV', 'SCULPT', 'TEETH', 'EYES', 'LIPS', 'BROW', 'BLUSH', 'LID'], ALL_FLAGS = (1 << FLAG_NAMES.length) - 1;
  const pExt = gl.getExtension('KHR_parallel_shader_compile'), variants = new Map();
  const buildVariant = (fl) => {
    const def = '#define SPEC\n' + FLAG_NAMES.map((n, i) => (fl & (1 << i) ? '#define F_' + n + '\n' : '')).join('');
    const prog = gl.createProgram();
    gl.attachShader(prog, mkShader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mkShader(gl.FRAGMENT_SHADER, def + (canBloom ? '#define HAS_BL\n' : '') + FS_MAIN));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    return { prog, U: null, sent: {}, state: 0 }; // state: 0 đang biên dịch · 1 dùng được · 2 hỏng
  };
  const pickMain = (fl) => {
    if (fl === ALL_FLAGS) return main;
    let v = variants.get(fl); if (!v) { v = buildVariant(fl); variants.set(fl, v); }
    if (v.state === 0 && (!pExt || gl.getProgramParameter(v.prog, pExt.COMPLETION_STATUS_KHR))) {
      if (gl.getProgramParameter(v.prog, gl.LINK_STATUS)) { v.U = {}; MAIN_NAMES.forEach((k) => { v.U[k] = gl.getUniformLocation(v.prog, k); }); v.state = 1; } else v.state = 2;
    }
    if (v.state === 1) return v;
    if (v.state === 0) setTimeout(() => { if (loaded) schedule(); }, 60); // chưa xong → vẽ bằng bản đủ, lát nữa vẽ lại bằng bản chuyên biệt
    return main;
  };
  const draw = (original = false, scale = 1) => {
    if (!loaded) return;
    const p = original ? DEFAULTS : params;
    const w = sw, h = sh; // làm mịn + px theo ảnh gốc; khung ra (canvas) = vùng cắt
    const needSm = !original && (SKINFX.some((k) => p[k] > 0) || p.warm !== 0 || p.skinTone !== 0);
    const skE = Math.max(p.skin, p.blem * 0.55, p.tone * 0.5, p.form * 0.5); // độ mịn nền da thực dùng: Xoá mụn / Đều tông cũng cần nền da mịn dù Mịn da = 0
    if (needSm && smKey !== skE) { // làm mịn nền da: có mặt thì làm trên ảnh thu nhỏ sao cho mặt ~450px (mảng loang lớn cũng mịn được, nhẹ máy)
      const ds = faceWpx ? Math.max(1, Math.min(8, Math.round(faceWpx / 450))) : 1, W2 = Math.ceil(w / ds), H2 = Math.ceil(h / ds);
      if (ds !== smDs) { smDs = ds; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, smTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W2, H2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      const radPx = faceWpx ? (faceWpx / ds) * (0.012 + 0.03 * skE) : (3 + 14 * skE) * H2 / 1600;
      runSmooth(smTex, radPx * 1600 / H2, 0.06 + 0.11 * skE, W2, H2); smKey = skE;
    }
    const local = !original && (p.highlights !== 0 || p.shadows !== 0 || p.whites !== 0 || p.blacks !== 0 || p.mids !== 0);
    if (((needSm && (p.even > 0 || p.tone > 0 || p.shine > 0 || p.redu > 0 || p.form > 0)) || local) && !smDone3) { runSmooth(sm3Tex, COARSE.rad, COARSE.sig, w, h); smDone3 = true; } // cỡ lớn: chỉ cần 1 lần cho mỗi ảnh
    const useBl = canBloom && !original && p.bloom > 0;
    if (useBl && blKey !== p.bloomR + '|' + p.bloomT) runBloom(p, w, h);
    if (canBloom && !original && p.clarity !== 0 && clKey !== (p.clarity > 0 ? 'p' : 'n')) runClar(p, w, h);
    if (dirtyD) uploadD();
    const low = scale < 1 && !original, lw = Math.max(2, Math.round(canvas.width * scale)), lh = Math.max(2, Math.round(canvas.height * scale));
    if (low) { // hạ độ phân giải: vẽ vào texture nhỏ rồi phóng lên canvas (xong thì vẽ lại đủ nét)
      if (lowW !== lw || lowH !== lh) { lowW = lw; lowH = lh; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      fboTo(lowTex, lw, lh);
    } else gl.viewport(0, 0, canvas.width, canvas.height);
    const hand0 = !original && [...mkStrokes, mkStroke].some((st) => st && (st[0] === 'hi' || st[0] === 'sh')), mv0 = MKCH[mkViewCh], wantD = !original && (hasWarp || hasAuto);
    const wantMk = !original && hasMasks && (MAKEUP.some((k) => p[k] > 0) || hand0), wantMkv = !original && (mv0 || mkViewCh === 'ct') && hasMasks;
    const fl = (wantD ? 1 : 0) | (p.denoise > 0 ? 2 : 0) | (p.sharp > 0 || wantD ? 4 : 0) | (needSm ? 8 : 0) | (wantMk ? 16 : 0) | (canBloom && p.clarity !== 0 ? 32 : 0) | (p.dehaze !== 0 ? 64 : 0) | (canBloom && p.bloom > 0 ? 128 : 0) | (p.vignette !== 0 ? 256 : 0) | (p.grain > 0 ? 512 : 0) | (wantMkv ? 1024 : 0) | (p.sculpt > 0 || hand0 ? 2048 : 0) | (p.teeth !== 0 || p.teethB !== 0 ? 4096 : 0) | (p.eyes !== 0 ? 8192 : 0) | (p.lips !== 0 ? 16384 : 0) | (p.brow !== 0 ? 32768 : 0) | (p.blush !== 0 ? 65536 : 0) | (p.lid !== 0 ? 131072 : 0);
    const M = pickMain(fl);
    gl.useProgram(M.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, smTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dspTex);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mATex);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, mBTex);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm3Tex);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, mCTex);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.uniform1i(M.U.mC, 6); gl.uniform1i(M.U.lut, 7);
    if (canBloom) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, blOut || tex); gl.uniform1i(M.U.bl, 8); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, clOut || tex); gl.uniform1i(M.U.cb, 9); gl.activeTexture(gl.TEXTURE0); }
    gl.uniform3f(M.U.bloomColor, bloomColor[0], bloomColor[1], bloomColor[2]); gl.uniform1f(M.U.bloomA, bloomA);
    const cr = crop || [0, 0, 1, 1]; gl.uniform4f(M.U.crop, cr[0], 1 - cr[1] - cr[3], cr[2], cr[3]); // vùng cắt đổi sang uv GL (y hướng lên)
    gl.uniform1f(M.U.useCurve, !original && useCurve ? 1 : 0);
    gl.uniform1f(M.U.useLocal, local ? 1 : 0);
    const hand = !original && [...mkStrokes, mkStroke].some((st) => st && (st[0] === 'hi' || st[0] === 'sh')); gl.uniform1f(M.U.handOn, hand ? 1 : 0); // có nét cọ đánh khối → bật mask 2
    const mv = MKCH[mkViewCh]; gl.uniform1f(M.U.mkOn, !original && (mv || mkViewCh === 'ct') && hasMasks ? 1 : 0); gl.uniform1f(M.U.ctView, mkViewCh === 'ct' ? 1 : 0);
    gl.uniform4f(M.U.mkView, ...[0, 1, 2, 3].map((i) => (mv && mv[0] === 0 && mv[1] === i ? 1 : 0))); gl.uniform2f(M.U.mkViewB, mv && mv[0] === 1 && mv[1] === 0 ? 1 : 0, mv && mv[0] === 1 && mv[1] === 1 ? 1 : 0);
        gl.uniform1i(M.U.tex, 0); gl.uniform1i(M.U.sm, 1); gl.uniform1i(M.U.dsp, 2); gl.uniform1i(M.U.mA, 3); gl.uniform1i(M.U.mB, 4); gl.uniform1i(M.U.sm3, 5);
    gl.uniform2f(M.U.px, 1 / w, 1 / h);
    const tr = faceWpx ? faceWpx * 0.0045 : Math.max(2, 3.5 * h / 1600); gl.uniform2f(M.U.texR, tr / w, tr / h); // cỡ kết cấu da (px ảnh gốc)
    gl.uniform2f(M.U.gs, gw, gh);
    gl.uniform1f(M.U.useD, !original && (hasWarp || hasAuto) ? 1 : 0);
    gl.uniform1f(M.U.useMk, !original && hasMasks && (MAKEUP.some((k) => p[k] > 0) || hand) ? 1 : 0);
    gl.uniform3f(M.U.lipColor, lipColor[0], lipColor[1], lipColor[2]);
    gl.uniform1f(M.U.dith, !original && Object.keys(DEFAULTS).some((k) => p[k] !== DEFAULTS[k]) ? 1 : 0); // có chỉnh gì mới dither
    gl.uniform2f(M.U.lipR, lipR[0], lipR[1]); gl.uniform1f(M.U.lipL, lipL);
    gl.uniform3f(M.U.blushColor, blushColor[0], blushColor[1], blushColor[2]);
    gl.uniform3f(M.U.browColor, browColor[0], browColor[1], browColor[2]);
    gl.uniform3f(M.U.uRef, skinRef[0], skinRef[1], skinRef[2]);
    gl.uniform1f(M.U.useSm, needSm ? 1 : 0);
    gl.uniform1f(M.U.dbg, dbgMask && needSm ? 1 : 0);
    gl.uniform1f(M.U.useMix, MIX.some((k) => p[k] !== 0) ? 1 : 0);
    gl.uniform1f(M.U.useGrade, GRADE.some((k) => p[k] !== 0) ? 1 : 0); // chưa chỉnh dải nào thì bỏ qua cho nhẹ
    for (const k of DKEYS) { const v = p[k]; if (M.sent[k] !== v) { M.sent[k] = v; gl.uniform1f(M.U[k], v); } } // chỉ đẩy lên GPU những thanh vừa đổi (giá trị uniform được GPU giữ nguyên giữa các lần vẽ)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (low) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(blit.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lowTex); gl.uniform1i(blit.U.tex, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
  // Tự hạ độ phân giải khi kéo thanh CHỈ KHI máy giật (khung > 24 ms liên tiếp): kéo thì vẽ nhỏ cho mượt, buông tay ~0,2 s thì vẽ lại đủ nét. Máy nhanh: không bao giờ bật.
  const lowTex = mkTex(); let lowW = 0, lowH = 0, adaptive = false, kScale = 1, slowN = 0, settleT = 0, forceK = 0; const probe = new Uint8Array(4);
  const timed = (scale) => { passRan = false; const t0 = performance.now(); draw(false, scale); if (passRan) return -1; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe); return performance.now() - t0; };
  const lowOk = matchMedia('(pointer: coarse)').matches; // chỉ điện thoại/máy bảng mới được tự hạ độ phân giải; máy tính luôn vẽ đủ nét
  const frame = () => {
    if (!lowOk && !forceK) { draw(); return; }
    if (forceK) { draw(false, forceK); clearTimeout(settleT); settleT = setTimeout(() => draw(), 200); return; }
    if (adaptive) {
      draw(false, kScale); clearTimeout(settleT);
      settleT = setTimeout(() => { const dt = timed(1); if (dt >= 0 && dt < 10) { adaptive = false; slowN = 0; } }, 200); // máy đã nhanh lại → tắt
      return;
    }
    const dt = timed(1);
    if (dt < 0) return;
    if (dt > 24) { if (++slowN >= 3) { adaptive = true; kScale = Math.max(0.4, Math.min(0.75, Math.sqrt(14 / dt))); } } else slowN = 0;
  };
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };

  return {
    // nạp ảnh từ File (xoay đúng chiều theo EXIF, thu nhỏ nếu quá lớn so với GPU). Trả về { width, height }
    async load(file) {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, maxTex / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      // luôn đi qua canvas 2D: thu nhỏ mịn khi ảnh quá lớn, và UNPACK_FLIP_Y chỉ có tác dụng với canvas (bị bỏ qua với ImageBitmap → ảnh ngược)
      const src = document.createElement('canvas'); src.width = w; src.height = h;
      const x = src.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      canvas.width = sw = w; canvas.height = sh = h; crop = null; faceWpx = 0; smDs = 1;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      for (const t of [smTex, sm3Tex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      bmp.close?.();
      work = x.getImageData(0, 0, w, h); pristine = new Uint8ClampedArray(work.data); heals = [];
      srcCanvas = src; faces = []; hasMasks = false; hasAuto = false; autoP = {}; skinRef = [0, 0, 0];
      for (const [u, t] of [[gl.TEXTURE4, mBTex], [gl.TEXTURE6, mCTex]]) { gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } // xoá mặt nạ ảnh cũ
      mkBase = mkCur = null; mkStrokes = []; mkViewCh = null;
      smKey = -1; smDone3 = false; blKey = ''; clKey = '';
      const cell = Math.max(2, Math.round(Math.max(w, h) / 512)); // ô vuông ~2–8px
      gw = Math.max(2, Math.ceil(w / cell)); gh = Math.max(2, Math.ceil(h / cell));
      grid = new Float32Array(gw * gh * 2); auto = new Float32Array(gw * gh * 2); hasWarp = false; gridSnap = null; uploadD();
      loaded = true;
      draw();
      return { width: w, height: h };
    },
    set(patch) {
      const ts0 = params.sculptHandSoft; params = { ...params, ...patch }; schedule();
      if (params.sculptHandSoft !== ts0 && mkStrokes.some(isCt)) { clearTimeout(ctT); ctT = setTimeout(() => this._mkRebuild(), 30); } // đổi Độ toả nét cọ → vẽ lại các nét khối với độ toả mới
    },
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
      this._upload([0, 0, sw - 1, sh - 1]);
    },
    get heals() { return heals.slice(); },
    _healOne(nx, ny, nr, push) {
      const box = healSpot(work, nx * sw, ny * sh, nr * sw);
      if (push && box) this._upload(box);
    },
    _upload([x0, y0, x1, y1]) { // đẩy vùng đã sửa lên ảnh 2D (để nhận diện mặt, tự chỉnh sáng) và lên GPU
      const w = x1 - x0 + 1, h = y1 - y0 + 1, ctx = srcCanvas.getContext('2d');
      ctx.putImageData(work, 0, 0, x0, y0, w, h);
      const sub = ctx.getImageData(x0, y0, w, h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, sh - y0 - h, gl.RGBA, gl.UNSIGNED_BYTE, sub); // ảnh lật dọc trên GPU → đổi toạ độ y
      smKey = -1; smDone3 = false; blKey = ''; clKey = ''; schedule(); // ảnh đổi → làm mịn lại
    },
    get source() { return srcCanvas; }, // ảnh đã nạp (canvas 2D) — đưa cho bộ nhận diện khuôn mặt và khung so sánh
    get faceCount() { return faces.length; },
    // ----- Khuôn mặt: faces = [[ [x,y] × 478 ] …] (0..1, gốc trên trái). Dựng mặt nạ + màu da mẫu + áp lại các thanh khuôn mặt -----
    setFaces(list, fx) {
      faces = list; hasMasks = list.length > 0; this.fx = fx;
      if (hasMasks) {
        const m = fx.buildMasks(list, sw, sh, srcCanvas);
        // bán kính "Độ toả" của son theo cỡ miệng (trung bình các mặt), đơn vị uv
        const mw = list.reduce((a, f) => a + Math.hypot(f[61][0] - f[291][0], (f[61][1] - f[291][1]) * sh / sw), 0) / list.length;
        lipR = [mw * 0.06, mw * 0.06 * sw / sh];
        faceWpx = Math.max(...list.map((f) => Math.hypot((f[454][0] - f[234][0]) * sw, (f[454][1] - f[234][1]) * sh)));
        lipL = m.lipL || 0.45;
        mkBase = [m.A, m.B, m.C]; mkCur = [Uint8Array.from(m.A), Uint8Array.from(m.B), Uint8Array.from(m.C)]; mkW = m.w; mkH = m.h;
        for (const st of mkStrokes) this._mkReplay(st);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]], [gl.TEXTURE6, mCTex, mkCur[2]]]) {
          gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        }
        const ref = fx.sampleSkin(srcCanvas, list); // màu da mẫu (Cb, Cr) trên má và trán
        skinRef = m.skinMap ? [ref ? ref[0] : 0, ref ? ref[1] : 0, 2] : (ref ? [ref[0], ref[1], 1] : [0, 0, 0]);
      }
      smKey = -1; blKey = ''; clKey = '';
      this.setAuto({});
    },
    // thanh khuôn mặt tự động: { jaw, chin, eyeBig, nose, smile } ∈ [-1, 1]
    setAuto(patch) {
      autoP = { ...autoP, ...patch };
      hasAuto = faces.length > 0 && this.fx.buildAuto(faces, autoP, gw, gh, sw, sh, auto);
      if (!hasAuto) auto.fill(0);
      dirtyD = true; schedule();
    },
    setLipColor(rgb) { lipColor = rgb; schedule(); },
    setBlushColor(rgb) { blushColor = rgb; schedule(); },
    setBloomColor(rgb, amt = 0.7) { bloomColor = rgb; bloomA = amt; schedule(); },
    setBrowColor(rgb) { browColor = rgb; schedule(); },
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
    get loadedSize() { return [sw, sh]; },
    // ----- Cắt ảnh: r = [x, y, rộng, cao] theo 0..1 của ảnh gốc (gốc trên trái), null = cả ảnh. Khung ra (canvas) đổi cỡ theo vùng cắt -----
    setCrop(r) {
      crop = r && (r[2] < 0.9999 || r[3] < 0.9999) ? r.slice() : null;
      const c = crop || [0, 0, 1, 1], W = Math.max(1, Math.round(sw * c[2])), H = Math.max(1, Math.round(sh * c[3]));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      draw();
    },
    get crop() { return crop ? crop.slice() : null; },
    // ----- Đường cong: lut = 256×4 byte (R, G, B đã gộp kênh tổng), null = thẳng -----
    setCurve(lut) {
      useCurve = !!lut;
      if (lut) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); }
      schedule();
    },
    specInfo() { return [...variants].map(([k, v]) => k + ':' + v.state).join(' '); }, // chỉ để thử: các bản biên dịch chuyên biệt và trạng thái
    lowTest(k) { forceK = k || 0; }, // chỉ để thử: ép hạ độ phân giải với tỉ lệ k (0 = tắt)
    renderNow() { cancelAnimationFrame(raf); draw(); }, // vẽ ngay (ảnh nhỏ xem trước kiểu màu)
    // ----- Cọ sửa vùng trang điểm: tô thêm / xoá bớt vùng máy nhận (môi, răng, lòng trắng, chân mày, má, phấn mắt) -----
    // nét cọ = [vùng, 'add'|'erase', bán kính theo bề rộng ảnh gốc, x0, y0, x1, y1, …] (0..1 ảnh gốc, gốc trên trái)
    get hasMaskEdit() { return !!mkCur; },
    get mkStrokes() { return mkStrokes; },
    setMkView(ch) { mkViewCh = ch; schedule(); },
    mkBegin(ch, mode, nr) { if (!mkCur || !MKCH[ch]) return; mkStroke = [ch, mode, nr]; mkSnap = mkCur[2].slice(); if (isCt(mkStroke)) ctReset(); }, // mkSnap = mặt nạ khối lúc bắt đầu nét: nét này chỉ "tô chồng" lên chỗ đã đậm TRƯỚC nét
    mkPoint(nx, ny) {
      if (!mkStroke) return;
      const n = mkStroke.length, R = mkStroke[2];
      if (isCt(mkStroke)) { // đánh khối: nét = ống mềm liền quanh đường kéo (không chấm rời)
        if (n > 3) { const px = mkStroke[n - 2], py = mkStroke[n - 1]; if (Math.hypot((nx - px) * mkW, (ny - py) * mkH) < 0.4) return; this._ctSeg(mkStroke, px, py, nx, ny, true); }
        else this._ctSeg(mkStroke, nx, ny, nx, ny, true);
        mkStroke.push(nx, ny); return;
      }
      if (n > 3) { // chấm thêm dọc đường kéo cho nét liền
        const px = mkStroke[n - 2], py = mkStroke[n - 1], d = Math.hypot((nx - px) * sw, (ny - py) * sh), step = R * sw * 0.3;
        if (d < step) return;
        const k = Math.ceil(d / step);
        for (let i = 1; i <= k; i++) this._mkDab(mkStroke, px + (nx - px) * i / k, py + (ny - py) * i / k, true);
      } else this._mkDab(mkStroke, nx, ny, true);
      mkStroke.push(nx, ny);
    },
    mkEnd() { if (mkStroke && mkStroke.length > 3) mkStrokes = [...mkStrokes, mkStroke]; mkStroke = null; return mkStrokes; },
    setMkStrokes(list) { // Hoàn tác / đổi ảnh: dựng lại từ mặt nạ gốc
      if (list === mkStrokes) return;
      mkStrokes = list.slice(); this._mkRebuild();
    },
    _mkRebuild() {
      if (!mkBase) return;
      mkCur = [Uint8Array.from(mkBase[0]), Uint8Array.from(mkBase[1]), Uint8Array.from(mkBase[2])];
      for (const st of mkStrokes) this._mkReplay(st);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]], [gl.TEXTURE6, mCTex, mkCur[2]]]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mkW, mkH, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); }
      schedule();
    },
    _mkReplay(st) { // vẽ lại một nét đã lưu đúng như lúc tô (cùng khoảng cách chấm)
      mkSnap = mkCur[2].slice(); // như lúc tô: chỉ "tô chồng" lên phần đã có trước nét này
      if (isCt(st)) { ctReset(); let qx = st[3], qy = st[4]; this._ctSeg(st, qx, qy, qx, qy, false); for (let i = 5; i < st.length; i += 2) { this._ctSeg(st, qx, qy, st[i], st[i + 1], false); qx = st[i]; qy = st[i + 1]; } return; }
      let px = st[3], py = st[4]; this._mkDab(st, px, py, false);
      for (let i = 5; i < st.length; i += 2) {
        const nx = st[i], ny = st[i + 1], d = Math.hypot((nx - px) * sw, (ny - py) * sh), k = Math.ceil(d / (st[2] * sw * 0.3));
        for (let j = 1; j <= k; j++) this._mkDab(st, px + (nx - px) * j / k, py + (ny - py) * j / k, false);
        px = nx; py = ny;
      }
    },
    _mkDab(st, nx, ny, up) { // một chấm cọ mềm lên kênh của vùng
      const isC = st[0] === 'hi' || st[0] === 'sh' || st[0] === 'hs';
      const [md, sv] = st[1].split('|'), add = md === 'add', soft = sv == null ? 1 : +sv; // cọ mềm: phần toả lan ra ngoài vòng cọ (mức 100: rộng gấp đôi) (vòng = chỗ còn ~nửa đậm)
      const tg = st[0] === 'hs' ? [MKCH.hi, MKCH.sh] : [MKCH[st[0]]], ti = tg[0][0], a = mkCur[ti], R = Math.max(1.5, st[2] * mkW * (1 + 1.1 * soft * soft)), cx = nx * mkW, cy = ny * mkH;
      // Độ mềm cọ: cọ cứng = lõi đặc gần kín vòng, mép gọn; cọ mềm = đầu cọ Gaussian như cọ mềm Photoshop (đậm ở tâm, toả dần tới mép vòng),
      // lượng sơn mỗi chấm ít đi để tô chồng lên nhau mượt, không thành vệt
      const core = (1 - soft) * 0.9, flow = 0.45 + 0.5 * (1 - soft), kk = 1.5 + 0.5 * soft, e0 = Math.exp(-kk * kk);
      const edge = Math.max(0.5 / R, 1 - core);
      const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(mkW - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(mkH - 1, Math.ceil(cy + R));
      if (x1 < x0 || y1 < y0) return;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R; if (t >= 1) continue;
        const u = Math.max(0, (t - core) / edge), f = (Math.exp(-u * u * kk * kk) - e0) / (1 - e0) * flow;
        if (isC) { const k = (y * mkW + x) * 4; // đánh khối: kênh chính (khối tự động) đầy rồi thì phần tô chồng dồn sang kênh phụ → tô thêm là sáng/tối thêm
          if (st[0] === 'hs') { for (let c = 0; c < 4; c++) a[k + c] *= (1 - f); }
          else { const j = k + MKCH[st[0]][1] + 2; a[j] += (255 - a[j]) * f; } // nét cọ ghi vào MASK 2 (kênh B = sáng, A = tối), tách khỏi khối tự động (R/G)
          continue; }
        for (const [, ch] of tg) { const k = (y * mkW + x) * 4 + ch; a[k] = add ? a[k] + (255 - a[k]) * f : a[k] * (1 - f); }
      }
      if (!up) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, sub = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) sub.set(a.subarray(((y0 + y) * mkW + x0) * 4, ((y0 + y) * mkW + x1 + 1) * 4), y * w * 4);
      gl.activeTexture([gl.TEXTURE3, gl.TEXTURE4, gl.TEXTURE6][ti]); gl.bindTexture(gl.TEXTURE_2D, [mATex, mBTex, mCTex][ti]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, mkH - y0 - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sub);
      schedule();
    },
    // Cọ đánh khối kiểu airbrush: mỗi điểm lấy độ phủ LỚN NHẤT trong cả nét (không cộng dồn từng chấm → không vệt/hạt),
    // mặt cắt nét = lõi đặc (cọ cứng) + đuôi Gaussian (Độ mềm cọ × Độ toả nét cọ), rồi trộn 1 lần lên mặt nạ lúc bắt đầu nét.
    // Một nét phủ tối đa 55% → đánh chồng 2–3 nét mới đậm dần. Xoá: trả về 0 mềm theo đúng mặt cắt đó, chỉ loại đang chọn (sáng hoặc tối).
    _ctSeg(st, ax, ay, bx, by, up) {
      const [md, sv] = st[1].split('|'), soft = sv == null ? 1 : +sv, erase = md === 'erase', all = st[0] === 'hs', c = st[0] === 'sh' ? 1 : 0;
      const R = Math.max(1.5, st[2] * mkW), ts = params.sculptHandSoft ?? 0.5; // độ toả tính theo CỠ MẶT (như khối tự động) cộng độ mềm của cọ → zoom sâu, cọ nhỏ vẫn mềm, không thành đường kẻ
      const rc = R * (1 - soft) * 0.85, s = Math.max(0.7, Math.hypot(R * (0.2 + 0.45 * soft), lipR[0] * mkW * (0.4 + 5 * ts) * 0.6)), reach = rc + 3 * s, OP = 0.55;
      const Ax = ax * mkW, Ay = ay * mkH, Bx = bx * mkW, By = by * mkH, dx = Bx - Ax, dy = By - Ay, L2 = dx * dx + dy * dy;
      const x0 = Math.max(0, Math.floor(Math.min(Ax, Bx) - reach)), x1 = Math.min(mkW - 1, Math.ceil(Math.max(Ax, Bx) + reach));
      const y0 = Math.max(0, Math.floor(Math.min(Ay, By) - reach)), y1 = Math.min(mkH - 1, Math.ceil(Math.max(Ay, By) + reach));
      if (x1 < x0 || y1 < y0) return;
      const a = mkCur[2], sn = mkSnap, r2 = reach * reach, is2 = 0.5 / (s * s);
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5; let t = L2 > 0 ? ((px - Ax) * dx + (py - Ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = Ax + t * dx - px, ey = Ay + t * dy - py, d2 = ex * ex + ey * ey; if (d2 >= r2) continue;
          const d = Math.sqrt(d2), p = d <= rc ? 1 : Math.exp(-(d - rc) * (d - rc) * is2), i = y * mkW + x;
          if (p <= ctBuf[i]) continue;
          ctBuf[i] = p; const k = i * 4;
          if (all) { for (let q = 0; q < 4; q++) a[k + q] = sn[k + q] * (1 - p); }
          else if (erase) { a[k + c] = sn[k + c] * (1 - p); a[k + c + 2] = sn[k + c + 2] * (1 - p); } // xoá đúng loại: sáng (R+B) hoặc tối (G+A), cả khối tự động lẫn nét cọ
          else { const j = k + c + 2; a[j] = sn[j] + (255 - sn[j]) * p * OP; }
        }
      }
      ctBox = ctBox ? [Math.min(ctBox[0], x0), Math.min(ctBox[1], y0), Math.max(ctBox[2], x1), Math.max(ctBox[3], y1)] : [x0, y0, x1, y1];
      if (!up) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, sub = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) sub.set(a.subarray(((y0 + y) * mkW + x0) * 4, ((y0 + y) * mkW + x1 + 1) * 4), y * w * 4);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, mCTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, mkH - y0 - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sub);
      schedule();
    },
    toBlob(type = 'image/jpeg', q = 0.95) {
      draw();
      return new Promise((res) => canvas.toBlob(res, type, q));
    },
  };
}
