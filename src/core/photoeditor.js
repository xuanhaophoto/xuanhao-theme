// Bộ chỉnh ảnh WebGL chạy 100% trên máy khách (ảnh KHÔNG rời máy).
// - Làn da: lõi Studio V11 (core/skinV11.js) — kim tự tháp song phương đẳng hướng 4 dải tần số giữ hạt da thật.
// - Ngũ quan & Vóc dáng: lõi GPU Liquify (core/liquifyEngine.js + faceReshape.js + bodyReshape.js) — 256 toán tử C2 + kéo dài chân không méo mặt + Cọ nắn thủ công Pro (WebGL2 RGBA16F/RGBA32F, fallback WebGL1).
// - Ánh sáng · Đường cong · Màu sắc · Chi tiết: Bradford LMS WB, kim tự tháp giữ biên 2 tầng (sạch halo), Filmic S-curve giữ sắc da, LUT 1024 mức float + chế độ Giữ màu Luma, Trộn màu C2 Raised-Cosine, Phối màu Soft-Gamut neo đen/trắng, Khử mờ Kênh tối cục bộ, Rõ nét triệt halo, Khử nhiễu YCbCr, Bloom RGBA16F.

import { healDot } from './healbrush.js';
import { createSkinV11, SKIN_V11_DEFAULTS, isSkinV11Active } from './skinV11.js';
import { createLiquifyEngine } from './liquifyEngine.js';
import { buildPersonRoster, compileReshapePlan, computeBustAnchors } from './bodyReshape.js';

import { CR_CURVES } from './crCurves.js';
import { CR_HSL } from './crHsl.js';
import { makeView, geoIsId } from './geometry.js';
const VS = `attribute vec2 p; uniform vec4 gm; uniform vec2 gt; varying vec2 uv, vuv, ouv; void main(){ uv = ouv = p * .5 + .5; vuv = vec2(dot(gm.xy, uv), dot(gm.zw, uv)) + gt; gl_Position = vec4(p, 0., 1.); }`;

// Pyramid downsample & separable 9-tap Gaussian blur (Bloom & Clarity/Dehaze)
const FS_BL = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 dir, thr; uniform float sig, mode;
void main(){
  vec3 s = vec3(0.);
  if (mode > .5) {
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec3 c = texture2D(tex, uv + (vec2(float(i), float(j)) - 1.5) * dir * thr.x).rgb;
      if (thr.y > 0.) c *= smoothstep(sig, sig + thr.y, dot(c, vec3(.299, .587, .114)));
      s += c;
    }
    gl_FragColor = vec4(s / 16., 1.); return;
  }
  float ws = 0.;
  for (int i = -4; i <= 4; i++) { float x = float(i), w = exp(-x * x / (2. * sig * sig)); s += texture2D(tex, uv + dir * x).rgb * w; ws += w; }
  gl_FragColor = vec4(s / ws, 1.);
}`;

const FS_BLU = `precision highp float; varying vec2 uv; uniform sampler2D a, b; uniform vec2 bsz; uniform float wa, wb;
vec4 cubicW(float v){ vec4 n = vec4(1., 2., 3., 4.) - v; vec4 s = n * n * n; float x = s.x, y = s.y - 4. * s.x, z = s.z - 4. * s.y + 6. * s.x, w = 6. - x - y - z; return vec4(x, y, z, w) / 6.; }
vec3 bic(sampler2D t, vec2 p, vec2 sz){
  p = p * sz - .5; vec2 f = fract(p); p -= f; vec4 xc = cubicW(f.x), yc = cubicW(f.y);
  vec4 c = p.xxyy + vec2(-.5, 1.5).xyxy; vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) * vec4(1. / sz.x, 1. / sz.x, 1. / sz.y, 1. / sz.y);
  vec3 s0 = texture2D(t, o.xz).rgb, s1 = texture2D(t, o.yz).rgb, s2 = texture2D(t, o.xw).rgb, s3 = texture2D(t, o.yw).rgb;
  return mix(mix(s3, s2, s.x / (s.x + s.y)), mix(s1, s0, s.x / (s.x + s.y)), s.z / (s.z + s.w));
}
void main(){ vec3 r = texture2D(a, uv).rgb * wa; if (wb > 0.) r += bic(b, uv, bsz) * wb; gl_FragColor = vec4(r, 1.); }`;

// Separable 1D Edge-Aware Bilateral Filter (replaces slow 40MP 32-tap random-jitter FS_SMOOTH -> < 2ms, zero noise, zero sky halo!)
// Lọc dẫn hướng nhanh (fast guided filter) cho Vùng tối THEO VÙNG như Camera Raw: chạy trên ảnh thu nhỏ (cạnh dài 188 ô), bán kính 4 ô, eps .01
// mode 0: thu nhỏ → (Y, Y²) · mode 1: hộp 9 ô theo dir · mode 2: từ (trung bình Y, Y²) tính (a, b) rồi hộp 9 ô theo dir
const FS_GF = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 dir; uniform float mode;
float yl(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec2 ab(vec2 m) { float v = max(m.y - m.x * m.x, 0.), a = v / (v + .01); return vec2(a, m.x - a * m.x); }
void main(){
  vec2 r = vec2(0.);
  if (mode < .5) { for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { float y = yl(texture2D(tex, uv + (vec2(float(i), float(j)) - 1.5) * .25 * dir).rgb); r += vec2(y, y * y); } r /= 16.; }
  else for (int i = -4; i <= 4; i++) { vec2 m = texture2D(tex, uv + dir * float(i)).rg; r += mode > 1.5 ? ab(m) : m; }
  if (mode > .5) r /= 9.;
  gl_FragColor = vec4(r, 0., 1.);
}`;
const FS_TONE_BI = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 dir; uniform float sigS, sigR;
void main(){
  vec3 c0 = texture2D(tex, uv).rgb;
  float y0 = dot(c0, vec3(.2126, .7152, .0722));
  vec3 sum = c0; float ws = 1.;
  float invS2 = .5 / (sigS * sigS), invR2 = .5 / (sigR * sigR);
  for (int i = -6; i <= 6; i++) {
    if (i == 0) continue;
    float fi = float(i);
    vec3 c = texture2D(tex, uv + dir * fi).rgb;
    float dy = dot(c, vec3(.2126, .7152, .0722)) - y0;
    vec3 dc = c - c0;
    float w = exp(-fi * fi * invS2 - (dy * dy * .7 + dot(dc, dc) * .3) * invR2);
    sum += c * w; ws += w;
  }
  gl_FragColor = vec4(sum / ws, 1.);
}`;

const FS_MAIN_SRC = `precision highp float; varying vec2 vuv, ouv; uniform vec4 crop; uniform sampler2D tex, sm, dsp, mA, mB, sm3, mC, lut; uniform vec2 px, gs; uniform float useSm, useD, useMk, dbg, dspFloat, showFreeze, lutW, lutH, curveLuma; uniform vec4 crE, crC, crH, crS, crW, crB, crT, crTn; uniform vec3 lipColor, uRef;
// ---- BIÊN DỊCH THEO TÍNH NĂNG: bản chuyên biệt (SPEC) chỉ giữ khối đang bật ----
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
uniform float exposure, contrast, highlights, shadows, temp, tint, sat, vib, sharp, skSmooth, lips, teeth, blush, lid, brow, eyes;
uniform float lipL, lipSoft, clarity, dehaze, vignette, vigSoft, vigRound, grain, grainSize, bloom, bloomR, bloomT, bloomA; uniform vec2 lipR; uniform vec3 bloomColor;
#ifdef HAS_BL
uniform sampler2D bl, cb;
#endif
#ifdef HAS_MN
uniform sampler2D mN;
#endif

uniform float dith, whites, blacks, mids, teethB, teethSoft, eyeSoft, browSoft, blushSoft; uniform vec3 blushColor;
uniform float lipTone, blushTone, browTone, lidTone; uniform vec3 browColor;
uniform float sculpt, sculptSoft, sculptNose, sculptHand, sculptHandSoft, sculptLi, sculptDa, handLi, handDa, handOn, denoise, useCurve, mkOn, useLocal, ctView; uniform vec4 mkView; uniform vec2 mkViewB;
uniform float useGrade, gShX, gShY, gShL, gMiX, gMiY, gMiL, gHiX, gHiY, gHiL, gBal;
uniform float useMix, hslRow;

vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 shade(vec3 c, float t) { return t >= 0. ? c * (1. - t * .5) : mix(c, 1. - (1. - c) * .45, -t); }
float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gv(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + vec2(1., 1.)), f.x), f.y); }

// ---- Không gian màu chuẩn Lightroom / Camera Raw: sRGB tuyến tính + OKLab + Bradford LMS ----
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

// Cân bằng trắng Bradford LMS (chuẩn Adobe Camera Raw / Lightroom): đổi nhiệt độ màu sâu mà sắc da & trời xanh vẫn trong trẻo, không xỉn vàng lục
vec3 applyBradfordWB(vec3 lin, float tVal, float gVal) {
  // Linear sRGB -> Bradford cone LMS (rows)
  vec3 lms = vec3(
    .38971 * lin.r + .68898 * lin.g - .07868 * lin.b,
   -.22981 * lin.r + 1.18340 * lin.g + .04641 * lin.b,
    .00000 * lin.r + .00000 * lin.g + 1.00000 * lin.b
  );
  // Warm (+temp) boosts L slightly & reduces S; Cool (-temp) boosts S; Tint (+magenta) lifts L/S relative to M
  float wL = exp( tVal * .15 + gVal * .09);
  float wM = exp(-tVal * .02 - gVal * .12);
  float wS = exp(-tVal * .34 + gVal * .08);
  vec3 wlms = lms * vec3(wL, wM, wS);
  // Bradford LMS -> Linear sRGB (exact inverse)
  vec3 outLin = vec3(
    1.91020 * wlms.x - 1.11212 * wlms.y + .20191 * wlms.z,
     .37095 * wlms.x +  .62905 * wlms.y - .00001 * wlms.z,
     .00000 * wlms.x +  .00000 * wlms.y + 1.00000 * wlms.z
  );
  // Giữ nguyên độ sáng biểu kiến (Luminance-preserving WB như Lightroom)
  float y0 = max(luma(lin), 1e-5), y1 = max(luma(max(outLin, 0.)), 1e-5);
  return max(outLin * (y0 / y1), 0.);
}

vec3 fitL(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); if (mx <= 1. && mn >= 0.) return c;
  float L = clamp(luma(c), 0., 1.), k = 1.;
  if (mx > 1.) k = min(k, (1. - L) / max(mx - L, 1e-5));
  if (mn < 0.) k = min(k, L / max(L - mn, 1e-5));
  return vec3(L) + (c - vec3(L)) * k; }

// Đường cong Camera Raw ĐO TỪ ẢNH (src/core/crCurves.js): hàng 1+ của texture lut (hàng 0 = Đường cong của người dùng).
// q = (hàng mức dưới, hàng mức trên, tỉ lệ giữa 2 mức, tỉ lệ "áp từng kênh"); kênh R = đường cong từng kênh, G = đường cong độ sáng.
vec3 crAt(float x, float row) { return texture2D(lut, vec2(clamp(x, 0., 1.) * (lutW - 1.) / lutW + .5 / lutW, (row + 1.5) / lutH)).rgb; }
vec3 crTone(vec3 c, vec4 q) {
  c = clamp(c, 0., 1.);
  float Y = luma(c);
  vec3 pa = mix(vec3(crAt(c.r, q.x).r, crAt(c.g, q.x).r, crAt(c.b, q.x).r), vec3(crAt(c.r, q.y).r, crAt(c.g, q.y).r, crAt(c.b, q.y).r), q.z);
  float yT = mix(crAt(Y, q.x).g, crAt(Y, q.y).g, q.z);
  vec3 pb = Y > 1e-4 ? fitL(c * (yT / Y)) : vec3(yT);
  return clamp(mix(pb, pa, q.w), 0., 1.);
}
// Nhiệt độ / Sắc thái như Camera Raw mở JPG: TRỘN KÊNH (ma trận trong ánh sáng tuyến tính, A/B = 2 mức đo gần nhất) rồi 3 đường cong riêng R, G, B
uniform mat3 wbA, wbB, tnA, tnB;
uniform float lvOn; uniform vec3 lvB, lvW;
vec3 crWB(vec3 c, vec4 q, mat3 A, mat3 B) {
  vec3 l = toLin(clamp(c, 0., 1.)), a = clamp(toSrgb(A * l), 0., 1.), b = clamp(toSrgb(B * l), 0., 1.);
  return mix(vec3(crAt(a.r, q.x).r, crAt(a.g, q.x).g, crAt(a.b, q.x).b), vec3(crAt(b.r, q.y).r, crAt(b.g, q.y).g, crAt(b.b, q.y).b), q.z);
}
// Vùng tối THEO VÙNG: kênh B của hàng = đường cong trên lớp nền B (độ sáng vùng quanh điểm ảnh); 75% theo vùng + 25% toàn ảnh (đo 3.12: lệch +100 từ 5,3 xuống 4,0)
vec3 crToneL(vec3 c, vec4 q, float B) {
  c = clamp(c, 0., 1.);
  float Y = luma(c);
  vec3 pa = mix(vec3(crAt(c.r, q.x).r, crAt(c.g, q.x).r, crAt(c.b, q.x).r), vec3(crAt(c.r, q.y).r, crAt(c.g, q.y).r, crAt(c.b, q.y).r), q.z);
  float yG = mix(crAt(Y, q.x).g, crAt(Y, q.y).g, q.z), fl = mix(crAt(B, q.x).b, crAt(B, q.y).b, q.z);
  float yT = Y * pow(max(fl, 1e-4) / B, .75) * pow(max(yG, 1e-4) / max(Y, 1e-3), .25);
  vec3 pb = Y > 1e-4 ? fitL(c * (yT / Y)) : vec3(yT);
  return clamp(mix(pb, pa, q.w), 0., 1.);
}
vec3 fitSoft(vec3 o, float amt) { vec3 g3 = vec3(o.x * o.x * o.x), d = ok2lin(o) - g3, lim = mix(g3 / max(-d, 1e-6), (1. - g3) / max(d, 1e-6), step(0., d)); float t = min(lim.x, min(lim.y, lim.z)), h = max(.15 - abs(1. - t), 0.) / .15; return toSrgb(g3 + d * (min(1., t) - h * h * .0375 * amt)); }

// Trộn màu 8 dải = đo từ Camera Raw (3.12): 18 hàng cuối của texture lut là độ đổi (sắc, bão hoà, độ sáng) theo sắc độ x,
// đã cộng sẵn mọi thanh đang kéo (JS: buildHsl). Hàng 0..10 theo bão hoà s = 0…1 (v = 1) · hàng 11..17 theo độ sáng v = .4…1 (phần cộng thêm).
vec3 hsvOf(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), d = mx - mn;
  if (d < 1e-5) return vec3(0., 0., mx);
  float h = mx == c.r ? mod((c.g - c.b) / d, 6.) : mx == c.g ? (c.b - c.r) / d + 2. : (c.r - c.g) / d + 4.;
  return vec3(h / 6., d / mx, mx);
}
vec3 hslAt(float h, float row) { return (texture2D(lut, vec2(h * (lutW - 1.) / lutW + .5 / lutW, (hslRow + row + .5) / lutH)).rgb * 2. - 1.); }
vec3 mixer(vec3 c) {
  vec3 k = hsvOf(c); if (k.y < 1e-3) return c;
  vec3 d = hslAt(k.x, k.y * 10.) + hslAt(k.x, 11. + (clamp(k.z, .4, 1.) - .4) * 10.) * smoothstep(0., .35, k.y);
  d *= smoothstep(0., .12, k.y); // gần xám: không đụng
  return hsv2rgb(vec3(fract(k.x + d.x * .5), clamp(k.y * (1. + d.y), 0., 1.), clamp(k.z * (1. + d.z), 0., 1.)));
}

vec2 okTint(float x, float y) { float s = min(1., length(vec2(x, y))); if (s < .001) return vec2(0.); vec3 t = lin2ok(toLin(hsv2rgb(vec3(fract(atan(y, x) / 6.28318 + 1.), 1., 1.)))); return normalize(t.yz) * s; }

// Phối màu 3 bánh xe Pro (OKLab + neo điểm đen/điểm trắng sạch + Soft Gamut Mapping)
vec3 grade(vec3 c) {
  float Ly = dot(c, vec3(.299, .587, .114)), bl = gBal * .25;
  float wS = 1. - smoothstep(0., .55 + bl, Ly), wH = smoothstep(.45 + bl, 1., Ly), wM = clamp(1. - wS - wH, 0., 1.);
  // Neo mềm hai đầu để vùng đen kịt không bị đục bùn và đỉnh sáng chói không bị bẩn màu
  float blkAnchor = smoothstep(.012, .11, Ly);
  float whtAnchor = 1. - smoothstep(.89, .995, Ly);
  vec3 o = lin2ok(toLin(c));
  vec2 add = okTint(gShX, gShY) * .09 * wS * blkAnchor + okTint(gMiX, gMiY) * .075 * wM + okTint(gHiX, gHiY) * .085 * wH * whtAnchor;
  float k = 1. + gShL * .4 * wS + gMiL * .3 * wM + gHiL * .22 * wH;
  o = vec3(clamp(o.x * k, 0., 1.), o.yz * k + add);
  float amt = clamp((length(add) * 14. + abs(k - 1.) * 3.), 0., 1.);
  return clamp(fitSoft(o, amt), 0., 1.);
}

vec3 shoulder(vec3 c) {
  c = max(c, 0.); float m = max(c.r, max(c.g, c.b));
  if (m <= 1.) return c;
  return mix(c / m, vec3(1.), smoothstep(1.15, 2.4, m) * .7);
}

vec4 blurG(sampler2D t, vec2 u, vec2 s) {
  vec4 acc = texture2D(t, u);
  vec2 s1 = s * .68, s2 = s * 1.75, s2d = s * 1.24;
  acc += (texture2D(t, u + vec2( s1.x,  s1.y)) + texture2D(t, u + vec2(-s1.x,  s1.y))
        + texture2D(t, u + vec2( s1.x, -s1.y)) + texture2D(t, u + vec2(-s1.x, -s1.y))) * .72;
  acc += (texture2D(t, u + vec2( s2.x, 0.)) + texture2D(t, u + vec2(-s2.x, 0.))
        + texture2D(t, u + vec2(0.,  s2.y)) + texture2D(t, u + vec2(0., -s2.y))
        + texture2D(t, u + vec2( s2d.x,  s2d.y)) + texture2D(t, u + vec2(-s2d.x,  s2d.y))
        + texture2D(t, u + vec2( s2d.x, -s2d.y)) + texture2D(t, u + vec2(-s2d.x, -s2d.y))) * .28;
  return acc * (1. / 6.12);
}
// Độ toả (5.12: toả rộng hơn ~2.3 lần ở mức 100, trộn 2 tầng mờ cho mép loang mượt, không lốm đốm)
vec4 smx(sampler2D t, vec2 u, vec4 sharp, float sr, float k) { if (k < .01) return sharp; vec2 r = lipR * sr * k * (1. + .8 * k); return blurG(t, u, r) * .55 + blurG(t, u, r * 2.1) * .45; }

// Bản đồ biến dạng thống nhất: WebGL2 dùng RGBA16F tuyến tính 1 lần đọc (0.2px, 60fps); WebGL1 dùng lưới 16-bit RGBA8
vec2 dval(vec2 t){ vec4 b = floor(texture2D(dsp, t) * 255. + .5); return vec2((b.r * 256. + b.g) / 65535. - .5, (b.b * 256. + b.a) / 65535. - .5); }
vec2 warp(vec2 u){
  if (dspFloat > .5) return clamp(u + texture2D(dsp, u).xy, 0., 1.);
  vec2 p = u * gs - .5; vec2 i = floor(p); vec2 f = p - i;
  vec2 a = clamp(i, vec2(0.), gs - 1.), b = clamp(i + 1., vec2(0.), gs - 1.);
  vec2 v00 = dval((a + .5) / gs), v10 = dval((vec2(b.x, a.y) + .5) / gs), v01 = dval((vec2(a.x, b.y) + .5) / gs), v11 = dval((b + .5) / gs);
  return clamp(u + mix(mix(v00, v10, f.x), mix(v01, v11, f.x), f.y), 0., 1.);
}

float skinMask(vec3 c, vec4 mb){
  if (uRef.z > 1.5) {
    float l = luma(c), lg = smoothstep(.04, .1, l) * (1. - smoothstep(.992, 1., l));
    return smoothstep(.34, .8, mb.a) * lg * (1. - mb.b);
  }
  float cb = -.169 * c.r - .331 * c.g + .5 * c.b + .5;
  float cr = .5 * c.r - .419 * c.g - .081 * c.b + .5;
  float d = uRef.z > .5 ? length(vec2(cb - uRef.x, cr - uRef.y)) : length(vec2(cb - .40, cr - .595)) * .55;
  float r0 = .026, r1 = .060;
  float l = luma(c);
  float lg = smoothstep(.12, .26, l) * (1. - smoothstep(.985, 1., l));
  float mc = (1. - smoothstep(r0, r1, d)) * lg;
  float mf = mb.a * (1. - smoothstep(r0 * 2.4, r1 * 2.4, d)) * lg;
  return max(mc, mf) * (1. - mb.b);
}

vec4 crmTex(sampler2D t, vec2 u){
  vec2 sz = 1. / px, p = u * sz, tc = floor(p - .5) + .5, f = p - tc, f2 = f * f, f3 = f2 * f;
  vec2 w0 = f2 - .5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1., w3 = .5 * (f3 - f2), w2 = 1. - w0 - w1 - w3, w12 = w1 + w2;
  vec2 t0 = (tc - 1.) / sz, t3 = (tc + 2.) / sz, t12 = (tc + w2 / w12) / sz;
  vec4 r = texture2D(t, vec2(t12.x, t0.y)) * (w12.x * w0.y) + texture2D(t, vec2(t0.x, t12.y)) * (w0.x * w12.y) + texture2D(t, t12) * (w12.x * w12.y)
         + texture2D(t, vec2(t3.x, t12.y)) * (w3.x * w12.y) + texture2D(t, vec2(t12.x, t3.y)) * (w12.x * w3.y);
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.);
}

void main(){
  vec2 uv = UD ? warp(vuv) : vuv;
  // Chỉ nội suy Catmull-Rom 5-tap tại đúng vùng pixel bị nắn hình; vùng không nắn (mắt, mi, tóc, phông) đọc thẳng 1:1 y hệt bản V11 gốc!
  bool warped = UD && (abs(uv.x - vuv.x) > 1.5e-5 || abs(uv.y - vuv.y) > 1.5e-5);
  if (!warped) uv = vuv;
  float mag = 0.;
  if (warped) { vec2 a = (warp(vuv + vec2(px.x * 4., 0.)) - uv) / (px.x * 4.), b = (warp(vuv + vec2(0., px.y * 4.)) - uv) / (px.y * 4.); mag = clamp((1. - sqrt(abs(a.x * b.y - a.y * b.x))) * 3.5 - .12, 0., .8); }
  vec3 c = warped ? crmTex(tex, uv).rgb : texture2D(tex, uv).rgb;
  vec3 cOrig = c;

  // Khử nhiễu tách Sáng / Màu YCbCr (như Lightroom Color + Luminance NR): sạch bệt màu ISO cao mà giữ nguyên sợi tóc, mi, vải
  if (K_DEN && denoise > 0.) {
    float y0 = dot(c, vec3(.299, .587, .114));
    vec2 cc0 = vec2(-.168736 * c.r - .331264 * c.g + .5 * c.b, .5 * c.r - .418688 * c.g - .081312 * c.b);
    float accY = y0, wsY = 1.;
    vec2 accC = cc0; float wsC = 1.;
    float sgY = .022 + .055 * denoise, sgC = .065 + .15 * denoise, rr = 1. + denoise * 2.4;
    float invY2 = .5 / (sgY * sgY), invC2 = .5 / (sgC * sgC);
    vec2 dp = px * rr;
    vec2 offs[12];
    offs[0] = vec2( 1., 0.);        offs[1] = vec2( .476,  .275); offs[2] = vec2( .5,   .866);
    offs[3] = vec2( 0., .55);       offs[4] = vec2(-.5,    .866); offs[5] = vec2(-.476, .275);
    offs[6] = vec2(-1., 0.);        offs[7] = vec2(-.476, -.275); offs[8] = vec2(-.5,  -.866);
    offs[9] = vec2( 0., -.55);      offs[10] = vec2( .5,  -.866); offs[11] = vec2( .476, -.275);
    for (int i = 0; i < 12; i++) {
      vec3 q = texture2D(tex, uv + offs[i] * dp).rgb;
      float yq = dot(q, vec3(.299, .587, .114));
      vec2 ccq = vec2(-.168736 * q.r - .331264 * q.g + .5 * q.b, .5 * q.r - .418688 * q.g - .081312 * q.b);
      float dy = yq - y0; vec2 dc = ccq - cc0;
      float ey = dy * dy * invY2, ec = dot(dc, dc) * invC2;
      float wY = exp(-ey - ec * .35);
      float wC = exp(-ey * .35 - ec);
      accY += yq * wY; wsY += wY;
      accC += ccq * wC; wsC += wC;
    }
    float yF = mix(y0, accY / wsY, min(1., denoise * .88));
    vec2 cF = mix(cc0, accC / wsC, min(1., denoise * 1.45));
    c = clamp(vec3(yF + 1.402 * cF.y, yF - .344136 * cF.x - .714136 * cF.y, yF + 1.772 * cF.x), 0., 1.);
  }

  vec4 mbv = texture2D(mB, uv);
  float m = 0.;
  if (dbg > .5) { // Xem vùng da V11: 1 = Trắng/Đen · 2 = Phủ hồng Ruby
    m = texture2D(sm, uv).a;
    if (dbg > 1.5) gl_FragColor = vec4(mix(cOrig * .45, vec3(1., .28, .50), m * .74), 1.);
    else gl_FragColor = vec4(vec3(m), 1.);
    return;
  }
  if (K_SKIN && useSm > .5) {
    vec4 skOut = warped ? crmTex(sm, uv) : texture2D(sm, uv);
    m = skOut.a;
    vec3 denDelta = c - cOrig;
    c = clamp(skOut.rgb + denDelta * (1. - m), 0., 1.);
  }
  float shp = sharp + mag * .42;
  if (K_SHARP && shp > 0.) {
    float rs = max(1., .6 / (px.y * 1600.)), y0 = luma(warped ? crmTex(tex, uv).rgb : texture2D(tex, uv).rgb), ys = y0, wsum = 1., mn = y0, mx = y0;
    vec2 r1 = px * (rs * .8), r2 = px * (rs * 1.7), r2d = px * (rs * 1.2);
    float q;
    q = luma(texture2D(tex, uv + vec2( r1.x,  r1.y)).rgb); ys += q * .72; wsum += .72; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(-r1.x,  r1.y)).rgb); ys += q * .72; wsum += .72; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2( r1.x, -r1.y)).rgb); ys += q * .72; wsum += .72; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(-r1.x, -r1.y)).rgb); ys += q * .72; wsum += .72; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2( r2.x, 0.)).rgb);    ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(-r2.x, 0.)).rgb);    ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(0.,  r2.y)).rgb);    ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(0., -r2.y)).rgb);    ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2( r2d.x,  r2d.y)).rgb); ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(-r2d.x,  r2d.y)).rgb); ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2( r2d.x, -r2d.y)).rgb); ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    q = luma(texture2D(tex, uv + vec2(-r2d.x, -r2d.y)).rgb); ys += q * .26; wsum += .26; mn = min(mn, q); mx = max(mx, q);
    float d = y0 - ys / wsum, ad = abs(d);
    float lw = smoothstep(.02, .16, y0) * (1. - smoothstep(.88, 1., y0));
    d *= mix(.3, 1., smoothstep(.002, .03, ad));
    d /= 1. + ad * 4.5;
    float skAmt = skSmooth * .01;
    float k = shp * 2.2 * lw * (1. - m * min(1., skAmt * 1.6) * .85 + mbv.b * .6);
    float yn = clamp(y0 + d * k, mn - .02, mx + .02);
    c += yn - y0;
  }
  if ((K_MK && useMk > .5)) {
    vec4 a = texture2D(mA, uv), b = mbv;
    vec2 far = lipR * 5.;
    float near = a.r + a.g + a.b + a.a + b.r + b.g + texture2D(mA, uv + vec2(far.x, 0.)).r + texture2D(mA, uv - vec2(far.x, 0.)).a + texture2D(mB, uv + vec2(0., far.y)).r + texture2D(mB, uv - vec2(0., far.y)).g;
    float nr = near > .003 ? 1. : 0.;
    if (K_SCULPT && (sculpt > 0. || sculptNose > 0. || handOn > .5)) {
      // Khối 3D theo ánh sáng & phấn khối thật (mC.rg) + Khối sống mũi tinh tế (mN.rg) + Cọ Dodge & Burn thủ công (mC.ba)
      vec4 cRaw = texture2D(mC, uv);
      vec2 sq = (sculpt > 0. && (mbv.a + cRaw.r + cRaw.g > .001)) ? smx(mC, uv, cRaw, 2.8, sculptSoft).rg : vec2(0.);
      vec2 sn = vec2(0.);
#ifdef HAS_MN
      if (sculptNose > 0.) {
        vec4 nRaw = texture2D(mN, uv);
        if (mbv.a + nRaw.r + nRaw.g > .001) sn = smx(mN, uv, nRaw, .72, .25 + .40 * sculptSoft).rg;
      }
#endif
      vec2 sq2 = handOn > .5 ? cRaw.ba : vec2(0.);
      // Khi bật Nhấn khối sống mũi: giữ rãnh sáng giữa sống mũi & 2 đường tối 2 bên thành mũi sạch rõ, tán phấn mềm mại không vạch cứng!
      float cHi = sq.r * sculpt * (sculptLi * 2.15) * (1. - sn.g * sculptNose * .88);
      float cDa = sq.g * sculpt * (sculptDa * 2.15) * (1. - sn.r * sculptNose * .92);
      float nHi = sn.r * sculptNose * (1.02 + sculptLi * .72);
      float nDa = sn.g * sculptNose * (1.06 + sculptDa * .78);
      float autoHi = max(cHi, nHi) + min(cHi, nHi) * .25;
      float autoDa = max(cDa, nDa) + min(cDa, nDa) * .25;
      float hHi = 2.2 * sq2.x * sculptHand * (handLi * 2.0);
      float hDa = 2.2 * sq2.y * sculptHand * (handDa * 2.0);
      // Bảo vệ tuyệt đối tóc, mắt, mi, môi, sticker (chỉ áp lên vùng da thật)
      float sk = skinMask(c, mbv) * smoothstep(.10, .28, luma(c));
      float hk = (autoHi + hHi) * sk;
      float dk = (autoDa + hDa) * sk;
      if (hk > .001 || dk > .001) {
        vec3 oc = lin2ok(toLin(c));
        // Dodge & Burn chuẩn Studio trong OKLab: sáng căng ánh ngọc trai ấm, tối sâu giữ sắc nâu da tự nhiên (tuyệt đối không ngả xám xanh trên da trắng!)
        float hiSafe = 1. - smoothstep(.82, .99, oc.x);
        float dLHi = (1. - exp(-.44 * hk)) * .22 * hiSafe;
        float shSafe = smoothstep(.14, .40, oc.x);
        float dLSh = (1. - exp(-.46 * dk)) * .21 * shSafe;
        float Lnew = clamp(oc.x + dLHi - dLSh, .04, .99);
        float chrScale = clamp(1. - dLHi * .32 + dLSh * .28, .86, 1.15);
        // Bù nhẹ sắc nâu ấm dưới da cho vùng khối tối (tránh xám lạnh/xanh khi đổ bóng trên da sáng)
        vec2 warmSh = vec2(.036, .054) * dLSh * (1. - smoothstep(.04, .11, length(oc.yz)));
        c = clamp(fitSoft(vec3(Lnew, oc.yz * chrScale + warmSh), clamp(hk + dk, 0., 1.)), 0., 1.);
      }
    }
    float mkL = luma(c), mkS = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    if (K_TEETH) {
      float tg = smx(mA, uv, a, 1.0, teethSoft * nr).g * smoothstep(.32, .56, mkL);
      if (tg > .002) {
        vec3 oc = lin2ok(toLin(c));
        float enamel = (1. - smoothstep(.035, .095, oc.y)) * (1. - smoothstep(.18, .42, mkS));
        float wT = tg * enamel;
        if (wT > .002) {
          float bNew = oc.z > 0. ? oc.z * (1. - wT * teeth * .85) : oc.z;
          float aNew = oc.y * (1. - wT * teeth * .45);
          float lNew = clamp(oc.x + wT * (teeth * .035 + teethB * .12) * (1. - smoothstep(.86, .99, oc.x)), 0., .99);
          c = clamp(fitSoft(vec3(lNew, aNew, bNew), wT * max(teeth, teethB)), 0., 1.);
        }
      }
    }
    if (K_EYES) {
      float em = smx(mA, uv, a, 1.0, eyeSoft * nr).b * eyes * smoothstep(.36, .62, mkL) * (1. - smoothstep(.16, .38, mkS));
      if (em > .002) {
        vec3 oc = lin2ok(toLin(c));
        vec3 outOk = vec3(clamp(oc.x + em * .085 * (1. - smoothstep(.85, .99, oc.x)), 0., .98), oc.yz * (1. - em * .72));
        c = clamp(fitSoft(outOk, em), 0., 1.);
      }
    }
    if (K_LIPS) {
      float arBlur = smx(mA, uv, a, .75, lipSoft * nr).r;
      // Độ toả son làm mềm mép trong kiểu son nhung Hàn Quốc — không bao giờ nở lem ra da ngoài viền môi!
      float arTight = mix(a.r, min(a.r, arBlur * 1.15), lipSoft * .72);
      float lmk = smoothstep(.14, .78 + .16 * lipSoft, arTight);
      if (lmk > .002) {
        vec3 lc0 = clamp(shade(lipColor, lipTone), .01, .99);
        vec3 oc = lin2ok(toLin(c));
        vec3 ol = lin2ok(toLin(lc0));
        // 6.12: GIỮ ĐÚNG màu son đã chọn. Độ sáng trung bình của môi = độ sáng màu son; vân môi (nếp, bóng) = độ lệch sáng tối
        // của từng điểm so với độ sáng trung bình môi gốc (luma ~ L^(3/2.2) → mũ .72). Sắc độ lấy hẳn từ màu son, không pha màu môi gốc.
        // Thanh "Son môi" = độ phủ: kéo hết là phủ đủ màu son (trước chỉ tới 82% và pha 12–40% màu môi gốc nên đậm không lên).
        float relL = clamp(mkL / max(.08, lipL), .18, 2.2);
        float lipTargetL = clamp(ol.x * pow(relL, .72), .04, .97);
        float darkCrease = smoothstep(.05, .32, mkL);
        float gloss = smoothstep(.62, .92, mkL) * smoothstep(-.02, .24, mkL - lipL);
        vec2 lipAB = ol.yz * mix(.82, 1., darkCrease) * (1. - gloss * .5);
        lipTargetL = mix(lipTargetL, max(lipTargetL, oc.x), gloss * .7);
        vec3 lipRgb = clamp(fitSoft(vec3(lipTargetL, lipAB), .85), 0., 1.);
        c = mix(c, lipRgb, lmk * lips);
      }
    }
    if (K_BROW) {
      float bm = smx(mA, uv, a, .75, browSoft * nr).a;
      if (bm > .002) {
        vec3 bc = clamp(shade(browColor, browTone), .015, .95);
        vec3 oc = lin2ok(toLin(c));
        vec3 ob = lin2ok(toLin(bc));
        // Bám chuẩn từng sợi lông mày thật trong OKLab (tuyệt đối không ám xanh rêu, không tô khối bệt lên trán)
        float hairW = mix(.32, 1., 1. - smoothstep(.18, .62, mkL));
        float eff = clamp(bm * brow * .88 * hairW, 0., .88);
        float targetL = mix(oc.x, min(oc.x, ob.x * .88 + oc.x * .22), eff);
        if (ob.x > oc.x) targetL = mix(oc.x, mix(oc.x, ob.x, .55), eff * (.45 + .55 * max(0., -browTone)));
        vec2 targetAB = mix(oc.yz, ob.yz, eff * .92);
        c = clamp(fitSoft(vec3(clamp(targetL, .02, .96), targetAB), eff), 0., 1.);
      }
    }
    if (K_BLUSH) {
      float bm = smx(mB, uv, b, 3.0, blushSoft * nr).r;
      // Chỉ bám trên vùng da gò má thật: tránh sạch sợi tóc đen, viền kính & phụ kiện trên má
      float skB = skinMask(c, mbv) * smoothstep(.16, .36, mkL) * (1. - smoothstep(.95, 1., mkL));
      float eff = clamp(bm * skB * blush * .72, 0., .78);
      if (eff > .002) {
        vec3 bc0 = clamp(shade(blushColor, blushTone), .04, .99);
        vec3 oc = lin2ok(toLin(c));
        vec3 ob = lin2ok(toLin(bc0));
        float lDrop = mix(.015, .055, clamp((blushTone + 1.) * .5, 0., 1.));
        vec3 outOk = vec3(clamp(oc.x - lDrop * eff, .05, .98), mix(oc.yz, ob.yz * .82, eff * .68));
        c = clamp(fitSoft(outOk, eff), 0., 1.);
      }
    }
    if (K_LID) {
      float lm = smx(mB, uv, b, 1.5, eyeSoft * nr).g;
      // Bảo vệ trọn vẹn lông mi đen, kẻ mắt & tròng mắt — chỉ tán phấn nâu hồng champagne lên da mí
      float lashProt = smoothstep(.14, .34, mkL) * (1. - smoothstep(.95, 1., mkL));
      float skE = mix(.35, 1., smoothstep(.25, .72, mbv.a)) * lashProt;
      float eff = clamp(lm * skE * lid * .70, 0., .75);
      if (eff > .002) {
        vec3 lidBase = clamp(shade(vec3(.74, .48, .46), lidTone), .06, .96);
        vec3 oc = lin2ok(toLin(c));
        vec3 ol = lin2ok(toLin(lidBase));
        float deepen = mix(.04, .14, clamp((lidTone + 1.) * .5, 0., 1.));
        vec3 outOk = vec3(clamp(oc.x * (1. - deepen * eff), .05, .97), mix(oc.yz, ol.yz * .78, eff * .75));
        c = clamp(fitSoft(outOk, eff), 0., 1.);
      }
    }
  }

  // ---- Điểm đen / Điểm trắng (2 bút, như Levels của Photoshop): màu đã bấm trở thành đen / trắng tuyệt đối theo từng kênh ----
  if (lvOn > 0.) c = clamp((c - lvB) / max(lvW - lvB, vec3(.02)), 0., 1.);
  // ---- Nhiệt độ / Sắc thái = đường cong từng kênh đo từ Camera Raw (mở JPG) ----
  if (temp != 0.) c = crWB(c, crT, wbA, wbB);
  if (tint != 0.) c = crWB(c, crTn, tnA, tnB);
  // ---- Phơi sáng · Tương phản · Vùng sáng · Vùng tối · Màu trắng · Màu đen = ĐƯỜNG CONG ĐO TỪ CAMERA RAW (3.12) ----
  // đo trên 63 ảnh anh Hào xuất từ Lightroom (mỗi thanh −100/−50/+50/+100, Phơi sáng −2…+2): lệch trung bình 1–3/255 so với Camera Raw
  if (exposure != 0.) c = crTone(c, crE);
  if (contrast != 0.) c = crTone(c, crC);
  if (highlights != 0.) c = crTone(c, crH);
  if (shadows != 0.) {
    if (useLocal > .5) {
      vec2 gab = texture2D(sm3, uv).rg; vec3 bq = vec3(clamp(gab.x * luma(cOrig) + gab.y, .001, 1.)); // lớp nền của ảnh gốc, đi qua cùng Phơi sáng/Tương phản/Vùng sáng
      if (exposure != 0.) bq = crTone(bq, crE);
      if (contrast != 0.) bq = crTone(bq, crC);
      if (highlights != 0.) bq = crTone(bq, crH);
      c = crToneL(c, crS, max(luma(bq), .001));
    } else c = crTone(c, crS);
  }
  if (whites != 0.) c = crTone(c, crW);
  if (blacks != 0.) c = crTone(c, crB);
  if (mids != 0.) { float Y = luma(clamp(c, 0., 1.)); if (Y > 1e-4) { float T = mix(Y, pow(clamp(Y, .001, 1.), exp2(-mids * .55)), smoothstep(0., .04, Y)); c = fitL(clamp(c, 0., 1.) * (T / Y)); } } // vùng trung tính: cong gamma, 2 đầu giữ nguyên
  // ---- ĐƯỜNG CONG PRO (1024 bậc float nội suy + chế độ Giữ màu Luma tuỳ chọn) ----
  if (useCurve > .5) {
    float sc = (lutW - 1.) / lutW, off = .5 / lutW;
    if (curveLuma > .5) {
      // Kênh Alpha lưu Master LUT thuần; R/G/B lưu per-channel LUT: áp Master lên độ sáng (giữ màu da), rồi R/G/B tinh chỉnh sắc độ
      float lIn = clamp(luma(c), 0., 1.);
      float lOut = texture2D(lut, vec2(lIn * sc + off, .5 / lutH)).a;
      vec3 lScaled = lIn > 1e-4 ? fitL(c * (lOut / lIn)) : vec3(lOut);
      vec3 cU = clamp(lScaled, 0., 1.) * sc + off;
      c = vec3(texture2D(lut, vec2(cU.r, .5 / lutH)).r, texture2D(lut, vec2(cU.g, .5 / lutH)).g, texture2D(lut, vec2(cU.b, .5 / lutH)).b);
    } else {
      vec3 cU = clamp(c, 0., 1.) * sc + off;
      c = vec3(texture2D(lut, vec2(cU.r, .5 / lutH)).r, texture2D(lut, vec2(cU.g, .5 / lutH)).g, texture2D(lut, vec2(cU.b, .5 / lutH)).b);
    }
  }

  if (sat != 0. || vib != 0.) { // Bão hoà / Sống động trong OKLab: đổi độ đậm, giữ độ sáng + sắc; màu sắp tràn khung được NÉN MỀM (không cắt → không bết, không lệch sắc)
    c = clamp(c, 0., 1.);
    if (vib < 0.) { // Sống động − như Camera Raw (mở JPG): nhạt về một màu xám nghiêng xanh dương (da/cam tối đi chút), màu rất đậm còn lại ~30%
      float Ys = dot(c, vec3(.2126, .7152, .0722)), sp = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      c = clamp(vec3(mix(Ys, dot(c, vec3(.136, .266, .582)), -vib)) + (c - Ys) * max(1. + vib * (1. - .3 * smoothstep(.1, .45, sp)), 0.), 0., 1.);
    }
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float skn = clamp((c.r - c.g) * 5., 0., 1.) * clamp((c.g - c.b) * 5., 0., 1.) * (1. - smoothstep(.3, .55, c.r - c.b)); // màu da người (cam nhạt)
    vec3 o = lin2ok(toLin(c)); float C = length(o.yz);
    if (C > 1e-4) {
      // hệ số ĐO TỪ CAMERA RAW 3.12 (ảnh anh Hào): Sống động + giữ da/đỏ/cam (sắc OKLab −20…70°) chỉ ×1,13 / ×1,6 ở +50 / +100, màu khác ×1,4 / ×2,35; Sống động − và Bão hoà đều cho mọi màu
      float hd = degrees(atan(o.z, o.y)), pw = smoothstep(-25., -5., hd) * (1. - smoothstep(62., 82., hd));
      // đo lại 3.12 tối trên Camera Raw MỞ FILE JPG (app luôn nhận JPG): màu gần xám (C < .03) không phải da tăng ít hơn; Sống động − giữ độ sáng, màu đậm còn lại ~15–30%
      float bw = smoothstep(-170., -140., hd) * (1. - smoothstep(-50., -20., hd)), gw = smoothstep(70., 95., hd) * (1. - smoothstep(170., 190., hd));
      float kv = vib > 0. ? 1. + mix((.25 * vib + 1.1 * vib * vib) * mix(.55, 1., smoothstep(.005, .03, C)), .6 * vib * vib, pw) : 1.;
      if (vib > 0.) o.x -= .02 * vib * vib * bw * smoothstep(0., .02, C); // Sống động +: xanh dương/tím đậm xuống nhẹ
      float ks = 1. + sat * (sat > 0. ? 1. - .23 * bw + .3 * gw : 1.); // Bão hoà +: xanh dương tăng ít hơn, lục/vàng nhiều hơn (như Camera Raw)
      float C2 = C * max(kv, 0.) * max(ks, 0.);
      // mép khung màu tính THẲNG (không vòng lặp → nhanh trên mọi GPU): đi từ màu xám cùng độ sáng tới màu đích trong ánh sáng tuyến tính, tìm chỗ chạm biên 0..1
      float gy = o.x * o.x * o.x; vec3 g3 = vec3(gy), d = ok2lin(vec3(o.x, o.yz * (C2 / C))) - g3;
      vec3 lim = mix(g3 / max(-d, 1e-6), (1. - g3) / max(d, 1e-6), step(0., d));
      float Cm = C2 * min(lim.x, min(lim.y, lim.z)), kn = min(Cm, max(.82 * Cm, C)), Cf = C2;
      if (Cf > kn) Cf = kn + (Cm - kn) * (1. - exp(-(Cf - kn) / max(Cm - kn, 1e-4)));                  // nén mềm sát mép khung màu
      c = toSrgb(g3 + d * (Cf / max(C2, 1e-5)));
    }
  }
  if (useMix > .5) c = mixer(clamp(c, 0., 1.));
  if (useGrade > .5) c = grade(clamp(c, 0., 1.));

  // ---- RÕ NÉT (CLARITY) TRIỆT HALO CHUẨN LIGHTROOM ----
  if (K_CLAR && clarity != 0.) {
#ifdef HAS_BL
    vec3 lo = warped ? crmTex(tex, uv).rgb : texture2D(tex, uv).rgb, Bc = texture2D(cb, uv).rgb;
    if (clarity > 0.) {
      float loY = dot(lo, vec3(.299, .587, .114)), bcY = dot(Bc, vec3(.299, .587, .114));
      float diff = loY - bcY;
      // Chặn hoàn toàn viền halo tại ranh giới tương phản mạnh (tóc vs nền trời), giữ nguyên khối chi tiết vừa
      float haloGate = 1. - smoothstep(.16, .40, abs(diff));
      float d = (diff / (1. + abs(diff) * 4.5)) * mix(.22, 1., haloGate);
      float lc = luma(c), wt = smoothstep(.05, .38, lc) * (1. - smoothstep(.74, 1., lc)) * (1. - .55 * m * min(1., skSmooth * .02));
      c += d * clarity * 1.25 * wt;
    } else c += (Bc - lo) * (-clarity) * .8;
#endif
  }

  // ---- KHỬ MỜ SƯƠNG (DEHAZE) KÊNH TỐI CỤC BỘ (DARK-CHANNEL TRANSMISSION) ----
  if (K_DEH && dehaze != 0.) {
    if (dehaze > 0.) {
#ifdef HAS_BL
      vec3 loc = texture2D(cb, uv).rgb;
      float darkLoc = min(loc.r, min(loc.g, loc.b));
      float darkPx = min(c.r, min(c.g, c.b));
      float dark = mix(darkPx, darkLoc, .62);
      vec3 air = mix(vec3(.92, .95, 1.), max(loc, vec3(.86)), .35);
      float veil = smoothstep(.03, .72, dark);
      float tr = clamp(1. - dehaze * .62 * veil, .34, 1.);
      vec3 rec = (c - air * (1. - tr)) / tr;
      // Bảo vệ chi tiết bóng tối (không bệt đen) + phục hồi sắc độ tự nhiên
      float shProt = smoothstep(.015, .14, luma(c));
      vec3 dh = mix(c, clamp(rec, 0., 1.2), mix(.35, 1., shProt));
      float ld = luma(dh);
      c = fitL(mix(vec3(ld), dh, 1. + .18 * dehaze * (1. - tr)));
#else
      c = (c - .055 * dehaze) / (1. - .075 * dehaze);
      c = mix(vec3(luma(c)), c, 1. + .20 * dehaze);
#endif
    } else {
      c = mix(c, vec3(.80, .81, .84), -dehaze * .32);
    }
  }

#ifdef HAS_BL
  if (K_BLOOM && bloom > 0.) {
    vec3 B = texture2D(bl, uv).rgb;
    vec3 bTint = bloomColor / max(.001, max(bloomColor.r, max(bloomColor.g, bloomColor.b)));
    vec3 g = mix(B, vec3(dot(B, vec3(.299, .587, .114))) * 1.35 * bTint, bloomA);
    vec3 add = g * bloom * 1.15 + (gh(gl_FragCoord.xy) - .5) / 255.;
    c = 1. - (1. - c) * (1. - clamp(add, 0., 1.));
    c = mix(c, c + (B - c) * .5, bloom * (1. - bloomT) * .22);
  }
#endif
  if (K_VIG && vignette != 0.) {
    float asp = crop.w * px.x / (crop.z * px.y), rd = vigRound, nn = mix(7., 2., smoothstep(0., .5, rd));
    vec2 q = abs((ouv - .5) * 2.); q.y *= mix(1., 1. / asp, smoothstep(.5, 1., rd));
    float dd = pow(pow(max(q.x, 1e-4), nn) + pow(max(q.y, 1e-4), nn), 1. / nn) / pow(2., 1. / nn), wd = .3 + .9 * vigSoft;
    float t = clamp((dd - (.7 - wd * .5)) / wd, 0., 1.), v = t * t * t * (t * (t * 6. - 15.) + 10.);
    if (vignette > 0.) c *= 1. - vignette * .6 * v; else c = 1. - (1. - c) * (1. + vignette * .75 * v);
    c += (gh(gl_FragCoord.xy) - .5) / 255. * v;
  }
  if (K_GRAIN && grain > 0.) {
    vec2 gp = vuv / px / (1. + grainSize * 2.4);
    float lg = dot(c, vec3(.299, .587, .114)), w = smoothstep(0., .3, lg) * (1. - .55 * smoothstep(.65, 1., lg));
    float n = (gv(gp) + gv(gp + 37.7) - 1.) * 1.35;
    vec3 nc = vec3(gv(gp + 71.3), gv(gp + 113.9), gv(gp + 211.1)) - .5;
    c += (vec3(n) + nc * .12) * grain * .085 * w;
  }
  c = clamp(shoulder(c), 0., 1.);
  if (dith > .5) c = clamp(c + (gh(gl_FragCoord.xy) + gh(gl_FragCoord.xy + 19.19) - 1.) / 255., 0., 1.);
  if ((K_MKV && mkOn > .5)) {
    float v = clamp(dot(texture2D(mA, uv), mkView) + dot(texture2D(mB, uv).rg, mkViewB), 0., 1.);
    c = mix(c, vec3(1., .28, .62), v * .55);
    if (ctView > .5) {
      vec4 q = texture2D(mC, uv);
      vec2 qn = vec2(0.);
#ifdef HAS_MN
      qn = texture2D(mN, uv).rg;
#endif
      float ka = sculpt > 0. ? min(1., sculpt * 2.) : (handOn < .5 && sculptNose <= 0. ? .78 : 0.);
      float kn = min(1., sculptNose * 1.6), kh = min(1., sculptHand * 2.);
      float skV = skinMask(c, mbv) * smoothstep(.10, .28, luma(c));
      float hiV = (q.r * ka * min(1.2, sculptLi * 1.8) * (1. - qn.g * kn * .9) + qn.r * kn * 1.25 + q.b * kh * min(1., handLi * 2.)) * skV;
      float shV = (q.g * ka * min(1.2, sculptDa * 1.8) * (1. - qn.r * kn * .95) + qn.g * kn * 1.25 + q.a * kh * min(1., handDa * 2.)) * skV;
      float hi = clamp(hiV - shV * .45, 0., 1.);
      float sh = clamp(shV - hiV * .45, 0., 1.);
      c = mix(c, vec3(1., .78, .25), hi * .68); c = mix(c, vec3(.22, .48, 1.), sh * .68);
    }
  }
  // Lớp phủ đỏ mờ Khóa nền (chỉ hiện khi đang bật Cọ nắn thủ công Pro, không bao giờ xuất ra tệp tải về)
  if (showFreeze > .5 && dspFloat > .5) {
    float fz = texture2D(dsp, vuv).z;
    if (fz > .005) c = mix(c, vec3(.98, .22, .38), clamp(fz, 0., 1.) * .44);
  }
  gl_FragColor = vec4(c, 1.);
}`;

const FS_MAIN_LOD = '#extension GL_EXT_shader_texture_lod : enable\n#ifdef GL_EXT_shader_texture_lod\n#define T2(s, u) texture2DLodEXT(s, u, 0.)\n#else\n#define T2(s, u) texture2D(s, u)\n#endif\n' + FS_MAIN_SRC.replace(/texture2D\(/g, 'T2(');

export const DEFAULTS = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, temp: 0, tint: 0, sat: 0, vib: 0, sharp: 0, ...SKIN_V11_DEFAULTS,
  lips: 0, teeth: 0, blush: 0, lid: 0, brow: 0, eyes: 0,
  whites: 0, blacks: 0, sculpt: 0, sculptSoft: 0.35, sculptNose: 0, sculptHand: 0.5, sculptHandSoft: 0.5, sculptLi: 0.55, sculptDa: 0.55, handLi: 0.5, handDa: 0.5, denoise: 0,
  lipTone: 0, blushTone: 0, browTone: 0, lidTone: 0,
  mids: 0, teethB: 0, teethSoft: 0.3, eyeSoft: 0.3, browSoft: 0.3, blushSoft: 0.5,
  lipSoft: 0.3, clarity: 0, dehaze: 0, vignette: 0, vigSoft: 0.5, vigRound: 0.5, grain: 0, grainSize: 0.3, bloom: 0, bloomR: 0.5, bloomT: 0.5,
  gShX: 0, gShY: 0, gShL: 0, gMiX: 0, gMiY: 0, gMiL: 0, gHiX: 0, gHiY: 0, gHiL: 0, gBal: 0,
  ...Object.fromEntries(['h', 's', 'l'].flatMap((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [t + i, 0]))),
};
const MIX = Object.keys(DEFAULTS).filter((k) => /^[hsl]\d$/.test(k));
const GRADE = Object.keys(DEFAULTS).filter((k) => /^g(Sh|Mi|Hi|Bal)/.test(k));
const MAKEUP = ['lips', 'teeth', 'teethB', 'blush', 'lid', 'brow', 'eyes', 'sculpt', 'sculptNose'];
const MAIN_DKEYS = Object.keys(DEFAULTS).filter((k) => !k.startsWith('sk') || k === 'skSmooth');

export function createEditor(canvas) {
  const ctxOpts = { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false };
  let gl = canvas.getContext('webgl2', ctxOpts);
  const isWebGL2 = !!gl;
  if (!gl) gl = canvas.getContext('webgl', ctxOpts);
  if (!gl) return null;
  const hasLodExt = !isWebGL2 && !!gl.getExtension('EXT_shader_texture_lod');
  const FS_MAIN = hasLodExt ? FS_MAIN_LOD : FS_MAIN_SRC;
  const mkShader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const make = (fs, names) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, mkShader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, mkShader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[Editor] Link error:', gl.getProgramInfoLog(prog)); return null; }
    const U = {}; names.forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
    return { prog, U };
  };
  const maxUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
  const canBloom = maxUnits >= 10;
  const mnUnit = canBloom ? (maxUnits >= 11 ? 10 : -1) : (maxUnits >= 9 ? 8 : -1);
  const canNose = mnUnit >= 0;
  const featDefs = (canBloom ? '#define HAS_BL\n' : '') + (canNose ? '#define HAS_MN\n' : '');
  const MAIN_NAMES = [
    'tex', 'sm', 'dsp', 'mA', 'mB', 'sm3', 'px', 'gs', 'useSm', 'useD', 'useMk', 'dbg', 'dspFloat', 'showFreeze', 'lutW', 'lutH', 'curveLuma', 'crE', 'crC', 'crH', 'crS', 'crW', 'crB', 'crT', 'crTn', 'wbA', 'wbB', 'tnA', 'tnB', 'gm', 'gt', 'lvOn', 'lvB', 'lvW',
    'lipColor', 'uRef', 'useMix', 'hslRow', 'useGrade', 'lipR', 'blushColor', 'browColor', 'crop', 'mC', 'mN', 'lut', 'useCurve', 'useLocal',
    'lipL', 'mkOn', 'mkView', 'mkViewB', 'ctView', 'handOn', 'dith', 'bl', 'cb', 'bloomA', 'bloomColor', ...MAIN_DKEYS,
  ];
  const main = make(featDefs + FS_MAIN, MAIN_NAMES); main.sent = {};
  const blur = make(FS_BL, ['tex', 'dir', 'thr', 'sig', 'mode']);
  const blUp = make(FS_BLU, ['a', 'b', 'bsz', 'wa', 'wb']);
  const blit = make('precision mediump float; varying vec2 uv; uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex, uv); }', ['tex']);
  const toneBi = make(FS_TONE_BI, ['tex', 'dir', 'sigS', 'sigR']);
  const gfP = make(FS_GF, ['tex', 'dir', 'mode']);
  if (!main || !toneBi || !blur || !blUp || !blit || !gfP) return null;
  // trộn xoá khuyết điểm tự động trên GPU khi đang kéo thanh (giống composeAuto): o = ảnh gốc, r = bản gốc của lõi, l = lớp vùng (mụn, nốt ruồi, sắc tố)
  const blemMix = make('#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 uv; uniform sampler2D o, r, l, e; uniform vec3 k; uniform float ev;'
    + 'void main(){ vec3 O = texture2D(o, uv).rgb, R = texture2D(r, uv).rgb; vec3 L = texture2D(l, uv).rgb * 255.0;'
    + ' float w = (k.x * L.r + k.z * L.g + k.y * L.b + 6.0) / (L.r + L.g + L.b + 6.0);'
    + ' vec3 c = (texture2D(e, uv).rgb * 255.0 - 128.0) * (ev / 1000.0);'  // lệch Cb, Cr, Y (0..1) của Làm đều màu da
    + ' gl_FragColor = vec4(O + (R - O) * w + c.z + vec3(1.402 * c.y, -0.344136 * c.x - 0.714136 * c.y, 1.772 * c.x), 1.0); }', ['o', 'r', 'l', 'e', 'k', 'ev']);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const skinV11 = createSkinV11(gl, isWebGL2, buf);
  if (!skinV11) return null;
  const halfFloatOk = skinV11.isHalfFloat && isWebGL2;
  const liquify = createLiquifyEngine(gl, isWebGL2, halfFloatOk, buf);

  const mkTex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const allocPyrTex = (t, W, H) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (halfFloatOk) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  };

  const tex = mkTex(), sm3Tex = mkTex(), sm3Tmp = mkTex(), sm3Half = mkTex(), sm3HalfTmp = mkTex();
  const gfA = mkTex(), gfB = mkTex();
  const mATex = mkTex(), mBTex = mkTex(), mCTex = mkTex(), mNTex = mkTex(), lutTex = mkTex();
  for (const t of [mATex, mBTex, mCTex, mNTex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  queueMicrotask(() => uploadLut(null)); // hàng Camera Raw phải có ngay cả khi chưa dùng Đường cong
  const fbo = gl.createFramebuffer();
  // điện thoại: ảnh làm việc cạnh dài 2048 (3072 cũ → bộ nhớ đồ hoạ gấp ~2.25 lần, iPhone hết bộ nhớ là Safari tự tải lại trang — 6.12)
  const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), matchMedia('(pointer: coarse)').matches ? 2048 : 8192);

  let params = { ...DEFAULTS };
  let sw = 1, sh = 1, geo = null, view = null, levels = null, crop = null, useCurve = false, curveLumaMode = false, lutWidth = 256, faceWpx = 0;
  // ---- texture `lut`: hàng 0 = Đường cong của người dùng (RGBA), hàng 1…N = đường cong Camera Raw (R = từng kênh, G = độ sáng) ----
  const CR_N = CR_CURVES.n, CR_ROWS = CR_CURVES.rows, CR_CH = CR_CURVES.ch || 2;
  const crData = (() => { const b = atob(CR_CURVES.b64), u = new Uint16Array(b.length / 2); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8); return u; })();
  const crVal = (row, ch, x) => { const f = x * (CR_N - 1), i = Math.min(CR_N - 2, Math.floor(f)), t = f - i, o = (row * CR_CH + ch) * CR_N; return (crData[o + i] * (1 - t) + crData[o + i + 1] * t) / 65535; };
  // ---- Trộn màu: bảng đo CR (core/crHsl.js) → 18 hàng cộng sẵn theo mức các thanh đang kéo ----
  const HSL_ROWS = 18, HSL0 = 1 + CR_ROWS, lutRows = HSL0 + HSL_ROWS;
  const hslData = (() => { const b = atob(CR_HSL), u = new Int16Array(b.length / 2); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8); return u; })();
  const HSL_LV = [-1, -0.5, 0, 0.5, 1];
  let hslSig = '';
  const hslRows = (p, W) => {
    const acc = new Float32Array(13 * 18 * 3);
    ['h', 's', 'l'].forEach((t, ti) => { for (let band = 0; band < 8; band++) {
      const v = Math.max(-1, Math.min(1, p[t + band] || 0)); if (!v) continue;
      let i = 0; while (i < 3 && v > HSL_LV[i + 1]) i++;
      const f = (v - HSL_LV[i]) / (HSL_LV[i + 1] - HSL_LV[i]);
      for (const [j, w] of [[i, 1 - f], [i + 1, f]]) {
        if (j === 2 || !w) continue; // mức 0 = không đổi
        const o = ((ti * 8 + band) * 4 + (j > 2 ? j - 1 : j)) * acc.length;
        for (let n = 0; n < acc.length; n++) acc[n] += w * hslData[o + n] / 32000;
      }
    } });
    const fl = isWebGL2, a = fl ? new Float32Array(W * 4 * HSL_ROWS) : new Uint8Array(W * 4 * HSL_ROWS);
    const at = (row, col, ch) => acc[(row * 18 + col) * 3 + ch];
    for (let r = 0; r < HSL_ROWS; r++) for (let x = 0; x < W; x++) {
      const hx = (x / (W - 1)) * 18, c0 = Math.floor(hx) % 18, c1 = (c0 + 1) % 18, t = hx - Math.floor(hx), o = (r * W + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const get = (row) => at(row, c0, ch) * (1 - t) + at(row, c1, ch) * t;
        let d;
        if (r <= 10) { // theo bão hoà: .5…1 là số đo; dưới .5 giữ như .5, riêng độ sáng nhạt dần về 0
          const sv = r / 10; d = get(Math.max(0, r - 5));
          if (sv < 0.5 && ch === 2) d *= sv / 0.5;
        } else d = get(6 + (r - 11)) - get(12); // theo độ sáng: chênh so với v = 1
        const val = Math.max(0, Math.min(1, d * 0.5 + 0.5));
        a[o + ch] = fl ? val : Math.round(val * 255);
      }
      a[o + 3] = fl ? 1 : 255;
    }
    return a;
  };
  const syncHsl = (p) => {
    const sig = lutWidth + ':' + MIX.map((k) => p[k]).join(',');
    if (sig === hslSig) return;
    hslSig = sig;
    const a = hslRows(p, lutWidth);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, HSL0, lutWidth, HSL_ROWS, gl.RGBA, isWebGL2 ? gl.FLOAT : gl.UNSIGNED_BYTE, a);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  };
  let userLut = null;
  const uploadLut = (lut) => {
    if (lut) userLut = lut;
    const fl = isWebGL2, u8 = userLut instanceof Uint8Array;
    const W = userLut ? userLut.length / 4 : 1024; lutWidth = W;
    const a = fl ? new Float32Array(W * 4 * lutRows) : new Uint8Array(W * 4 * lutRows);
    const put = (i, v) => { a[i] = fl ? v : Math.max(0, Math.min(255, Math.round(v * 255))); };
    for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) put(x * 4 + c, userLut ? userLut[x * 4 + c] / (u8 ? 255 : 1) : x / (W - 1));
    for (let r = 0; r < CR_ROWS; r++) for (let x = 0; x < W; x++) {
      const o = ((r + 1) * W + x) * 4, xx = x / (W - 1);
      put(o, crVal(r, 0, xx)); put(o + 1, crVal(r, 1, xx)); put(o + 2, CR_CH > 2 ? crVal(r, 2, xx) : xx); put(o + 3, 1);
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (fl) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, lutRows, 0, gl.RGBA, gl.FLOAT, a);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, lutRows, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    hslSig = ''; // vừa ghi lại cả texture: hàng Trộn màu phải đổ lại
  };
  // mức thanh → (hàng dưới, hàng trên, tỉ lệ, tỉ lệ từng kênh); thanh = 0 thì hàng 0 (shader bỏ qua)
  const CR_U = [['crE', 'exposure'], ['crC', 'contrast'], ['crH', 'highlights'], ['crS', 'shadows'], ['crW', 'whites'], ['crB', 'blacks'], ['crT', 'temp'], ['crTn', 'tint']];
  const crQ = (k, v) => {
    const I = CR_CURVES.info[k]; if (!I || !v) return [0, 0, 0, 0];
    const lv = [...I.lv, 0].sort((a, b) => a - b), at = (L) => I.lv.indexOf(L);
    const row = (L) => (L === 0 ? 0 : I.row[at(L)]), w = (L, other) => (L === 0 ? I.w[at(other)] : I.w[at(L)]);
    v = Math.max(lv[0], Math.min(lv[lv.length - 1], v));
    let i = 0; while (i < lv.length - 2 && v > lv[i + 1]) i++;
    const a = lv[i], b = lv[i + 1], t = (v - a) / (b - a);
    return [row(a), row(b), t, w(a, b) * (1 - t) + w(b, a) * t];
  };
  // ma trận trộn kênh của 2 mức Nhiệt độ/Sắc thái kẹp giá trị thanh (mức 0 = ma trận đơn vị); GLSL cần xếp theo cột
  const WB_U = [['wbA', 'wbB', 'temp'], ['tnA', 'tnB', 'tint']], EYE3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const wbMats = (k, v) => {
    const I = CR_CURVES.info[k]; if (!v) return [EYE3, EYE3];
    const lv = [...I.lv, 0].sort((a, b) => a - b), m = (L) => { if (L === 0) return EYE3; const r = I.m[I.lv.indexOf(L)]; return new Float32Array([r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]]); };
    v = Math.max(lv[0], Math.min(lv[lv.length - 1], v));
    let i = 0; while (i < lv.length - 2 && v > lv[i + 1]) i++;
    return [m(lv[i]), m(lv[i + 1])];
  };
  let mkSnap = null, mkSnapT = null, mkBase = null, mkCur = null, mkW = 0, mkH = 0, mkStrokes = [], mkStroke = null, mkViewCh = null;
  let ctBuf = null, ctBox = null, ctT = 0;
  // Cọ trang điểm (5.12): mỗi nét lấy độ phủ LỚN NHẤT theo khoảng cách tới đường cọ (không cộng dồn từng chấm → mép mềm không bị cứng lại).
  // soft 0 = mép sắc đúng vòng cọ · soft 1 = không lõi cứng, toả mềm ra gần gấp đôi vòng cọ. Trả [lõi, độ mềm σ, tầm với].
  const mkProf = (R, soft) => { const rc = R * (1 - soft) * 0.92, sg = Math.max(0.6, R * (0.06 + 0.9 * soft)); return [rc, sg, rc + 3 * sg]; };
  const isCt = (st) => st && (st[0] === 'hi' || st[0] === 'sh' || st[0] === 'hs');
  const ctReset = () => {
    if (!ctBuf || ctBuf.length !== mkW * mkH) { ctBuf = new Float32Array(mkW * mkH); ctBox = null; return; }
    if (ctBox) for (let y = ctBox[1]; y <= ctBox[3]; y++) ctBuf.fill(0, y * mkW + ctBox[0], y * mkW + ctBox[2] + 1);
    ctBox = null;
  };
  const MKCH = { lip: [0, 0], teeth: [0, 1], sclera: [0, 2], brow: [0, 3], blush: [1, 0], lid: [1, 1], hi: [2, 0], sh: [2, 1], hs: [2, 0] };
  let clKey = '', clSig = '', clLv = [], clOut = null;
  let blKey = '', blSig = '', blLv = [], blOut = null, bloomColor = [1, 0.85, 0.66], bloomA = 0.7;
  let loaded = false, raf = 0, smDone3 = false, sm3W = 1, sm3H = 1, dbgMask = 0, showFreezeOverlay = false;

  // Face + Body Reshape & Group Photo state
  let faces = [], poses = [], roster = [];
  let reshapeGlobal = {}, reshapePerPerson = null, bustOverrides = null;
  let work = null, pristine = null, heals = [];
  // Xoá khuyết điểm tự động: lõi chỉ tính 2 bản GỐC mỗi ảnh — 'r0' (mụn 1, nâu 1, nốt ruồi 0 = giữ) và 'r1' (nốt ruồi 1) — kèm lớp vùng
  // (a = mụn, b = nốt ruồi, p = sắc tố). Mức thanh bất kỳ = trộn từng điểm ảnh giữa ảnh gốc và bản gốc theo lớp vùng → kéo thanh thấy ngay.
  // Đo trên 2 ảnh mẫu (anh2, anh8): lệch so với tính thật trung bình ~1/255, tối đa 4–14/255 (riêng mụn 0 + nâu cao: tối đa ~50/255 ở ~0.5% điểm).
  const autoRefs = new Map();
  let healBox = null; // khung bao mọi điểm ảnh đang khác ảnh gốc (xoá tự động + chấm cọ) → chỉ tải lên GPU phần này
  let upBuf = null, cvDirty = null, cvT = 0;
  const syncCanvas = () => {
    clearTimeout(cvT); if (!cvDirty || !srcCanvas || !work) { cvDirty = null; return; }
    const [x0, y0, x1, y1] = cvDirty; cvDirty = null;
    srcCanvas.getContext('2d').putImageData(work, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  };
  const refOf = (key) => autoRefs.get(+key.split(',')[2] > 0 ? 'r1' : 'r0');
  const unionBox = (p, q) => !p ? q : !q ? p : [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])];
  // key = 'mụn,nâu,ruồi,đều' (0..1). Đều màu da: lớp e = lệch (Cb, Cr, Y) ×1000 +128 → đổi sang RGB (YCbCr JPEG), nhân theo thanh.
  const keyVals = (key) => { const v = key.split(',').map(Number); return [v[0], v[1], v[2], v[3] || 0]; };
  const composeAuto = (ref, key, dst) => {
    const [mu, nau, ru, ev] = keyVals(key), { R, a, b, p, e, idx } = ref, E = 6, s = ev * 0.255;
    for (let j = 0; j < idx.length; j++) {
      const i = idx[j], ai = a[i], bi = b[i], pi = p[i], w = (mu * ai + nau * pi + ru * bi + E) / (ai + bi + pi + E), q = 4 * i;
      const dcb = (e[3 * i] - 128) * s, dcr = (e[3 * i + 1] - 128) * s, dy = (e[3 * i + 2] - 128) * s;
      dst[q] = pristine[q] + (R[q] - pristine[q]) * w + dy + 1.402 * dcr;
      dst[q + 1] = pristine[q + 1] + (R[q + 1] - pristine[q + 1]) * w + dy - 0.344136 * dcb - 0.714136 * dcr;
      dst[q + 2] = pristine[q + 2] + (R[q + 2] - pristine[q + 2]) * w + dy + 1.772 * dcb;
    }
  };
  // Kéo thanh trên ảnh lớn: trộn bằng GPU (blemMix) thẳng vào texture ảnh, chỉ trong khung mặt → ~1ms thay vì ~100ms CPU ở 24MP.
  // ref.gpu = 3 texture cỡ khung (ảnh gốc, bản gốc của lõi, lớp vùng), tạo khi kéo lần đầu. Thả tay → setHeals tính lại đúng trên CPU.
  let gpuLive = false, gpuBox = null, dotBoxes = [];
  const GPU_MIN_PX = 4e6; // khung nhỏ hơn (điện thoại, ảnh vừa) thì CPU đủ nhanh, khỏi tốn bộ nhớ GPU
  const freeGpu = (ref) => { if (ref?.gpu) { ref.gpu.forEach((t) => gl.deleteTexture(t)); ref.gpu = null; } };
  const boxTex = (b, fillRow) => { // texture cỡ khung b, hàng lật dọc như texture ảnh; fillRow(buf, vị trí trong buf, chỉ số điểm ảnh đầu hàng, bề rộng)
    const w = b[2] - b[0] + 1, h = b[3] - b[1] + 1, buf = new Uint8Array(w * h * 4);
    for (let r = 0; r < h; r++) fillRow(buf, r * w * 4, (b[1] + h - 1 - r) * sw + b[0], w);
    gl.activeTexture(gl.TEXTURE0); const t = mkTex();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    return t;
  };
  const texUp = ([x0, y0, x1, y1], from) => { // chép vùng của `work` lên texture ảnh (lật dọc), không qua canvas 2D
    const w = x1 - x0 + 1, h = y1 - y0 + 1, d = from || work.data, n = w * h * 4;
    if (!upBuf || upBuf.length < n) upBuf = new Uint8Array(n);
    for (let r = 0; r < h; r++) { const s = ((y0 + h - 1 - r) * sw + x0) * 4; upBuf.set(d.subarray(s, s + w * 4), r * w * 4); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, sh - y0 - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, upBuf.subarray(0, n));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  };
  const inBox = (p, q) => !p || (!!q && p[0] >= q[0] && p[1] >= q[1] && p[2] <= q[2] && p[3] <= q[3]);
  let lipL = 0.45, browColor = [0.357, 0.239, 0.18], blushColor = [0.95, 0.62, 0.62], lipR = [0.002, 0.002], srcCanvas = null, lipColor = [0.78, 0.06, 0.18], hasMasks = false, skinRef = [0, 0, 0];

  const recompileReshape = () => {
    const plan = compileReshapePlan(roster, reshapeGlobal, reshapePerPerson, bustOverrides, sw / Math.max(1, sh));
    liquify.setPlan(plan.ops, plan.stretch);
  };

  let passRan = false;
  const bindQuad = () => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const fboTo = (dst, W, H) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0); gl.viewport(0, 0, W, H); };

  const blPass = (src, dst, W, H, dx, dy, mode, sig, st, knee) => {
    fboTo(dst, W, H); gl.useProgram(blur.prog); bindQuad(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    gl.uniform1i(blur.U.tex, 0); gl.uniform2f(blur.U.dir, dx, dy); gl.uniform2f(blur.U.thr, st, knee); gl.uniform1f(blur.U.sig, sig); gl.uniform1f(blur.U.mode, mode);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const upPass = (a, b, dst, W, H, bw, bh, wa, wb) => {
    fboTo(dst, W, H); gl.useProgram(blUp.prog); bindQuad(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b);
    gl.uniform1i(blUp.U.a, 0); gl.uniform1i(blUp.U.b, 1); gl.uniform2f(blUp.U.bsz, bw, bh); gl.uniform1f(blUp.U.wa, wa); gl.uniform1f(blUp.U.wb, wb);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const toneBiPass = (src, dst, W, H, dx, dy, sigS, sigR) => {
    fboTo(dst, W, H); gl.useProgram(toneBi.prog); bindQuad(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    gl.uniform1i(toneBi.U.tex, 0); gl.uniform2f(toneBi.U.dir, dx, dy); gl.uniform1f(toneBi.U.sigS, sigS); gl.uniform1f(toneBi.U.sigR, sigR);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // Lớp nền cho Vùng tối theo vùng (lọc dẫn hướng nhanh) → sm3Tex = (a, b); trong shader nền = a·Y + b
  const runGuide = (w, h) => {
    passRan = true;
    const k = 188 / Math.max(w, h), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k));
    for (const t of [gfA, gfB, sm3Tex]) allocPyrTex(t, W, H);
    sm3W = -1; sm3H = -1;
    const pass = (src, dst, dx, dy, mode) => { fboTo(dst, W, H); gl.useProgram(gfP.prog); bindQuad(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(gfP.U.tex, 0); gl.uniform2f(gfP.U.dir, dx, dy); gl.uniform1f(gfP.U.mode, mode); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    pass(tex, gfA, 1 / W, 1 / H, 0);
    pass(gfA, gfB, 1 / W, 0, 1);
    pass(gfB, gfA, 0, 1 / H, 1);
    pass(gfA, gfB, 1 / W, 0, 2);
    pass(gfB, sm3Tex, 0, 1 / H, 1);
    smDone3 = true;
  };
  // Kim tự tháp giữ biên 2 tầng cho Ánh sáng (Highlights / Shadows / Whites / Blacks): < 2ms cả trên ảnh 40MP, sạch halo!
  const runToneBase = (w, h) => {
    passRan = true;
    const scale = Math.min(1, 768 / Math.max(w, h));
    const W1 = Math.max(32, Math.round(w * scale)), H1 = Math.max(32, Math.round(h * scale));
    const W2 = Math.max(16, Math.round(W1 * 0.5)), H2 = Math.max(16, Math.round(H1 * 0.5));
    if (sm3W !== W1 || sm3H !== H1) {
      sm3W = W1; sm3H = H1;
      allocPyrTex(sm3Tex, W1, H1);
      allocPyrTex(sm3Tmp, W1, H1);
      allocPyrTex(sm3Half, W2, H2);
      allocPyrTex(sm3HalfTmp, W2, H2);
    }
    // Downsample source -> W1 (fine edge-aware scale)
    blPass(tex, sm3Tex, W1, H1, 1 / w, 1 / h, 1, 0, Math.max(0.5, (w / W1) * 0.25), 0);
    toneBiPass(sm3Tex, sm3Tmp, W1, H1, 1.5 / W1, 0, 3.2, 0.14);
    toneBiPass(sm3Tmp, sm3Tex, W1, H1, 0, 1.5 / H1, 3.2, 0.14);
    // Coarse scale -> W2 (broad shadow/highlight envelope)
    blPass(sm3Tex, sm3Half, W2, H2, 1 / W1, 1 / H1, 1, 0, 0.5, 0);
    toneBiPass(sm3Half, sm3HalfTmp, W2, H2, 2.0 / W2, 0, 3.8, 0.16);
    toneBiPass(sm3HalfTmp, sm3Half, W2, H2, 0, 2.0 / H2, 3.8, 0.16);
    // Blend 55% fine + 45% coarse bicubic into sm3Tex -> smooth multi-scale edge-aware tone map!
    upPass(sm3Tex, sm3Half, sm3Tmp, W1, H1, W2, H2, 0.55, 0.45);
    // Final gentle copy to sm3Tex
    toneBiPass(sm3Tmp, sm3Tex, W1, H1, 1.0 / W1, 0, 2.0, 0.16);
    smDone3 = true;
  };

  const runBloom = (p, w, h) => {
    passRan = true;
    const ds0 = Math.max(2, Math.round(Math.max(w, h) / 512)), sizes = []; let cw = Math.ceil(w / ds0), ch = Math.ceil(h / ds0);
    while (sizes.length < 7 && Math.min(cw, ch) >= 6) { sizes.push([cw, ch]); cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); }
    const key = sizes.map((z) => z.join('x')).join(',');
    if (key !== blSig) {
      for (const l of blLv) { gl.deleteTexture(l.A); gl.deleteTexture(l.B); }
      blLv = sizes.map(([W, H]) => { const A = mkTex(), B = mkTex(); allocPyrTex(A, W, H); allocPyrTex(B, W, H); return { A, B, W, H }; });
      blSig = key;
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

  const runClar = (modeKey, w, h) => {
    passRan = true;
    const ds0 = Math.max(2, Math.round(Math.max(w, h) / 640)), sizes = []; let cw = Math.ceil(w / ds0), ch = Math.ceil(h / ds0);
    while (sizes.length < 7 && Math.min(cw, ch) >= 6) { sizes.push([cw, ch]); cw = Math.ceil(cw / 2); ch = Math.ceil(ch / 2); }
    const key = sizes.map((z) => z.join('x')).join(',');
    if (key !== clSig) {
      for (const l of clLv) { gl.deleteTexture(l.A); gl.deleteTexture(l.B); }
      clLv = sizes.map(([W, H]) => { const A = mkTex(), B = mkTex(); allocPyrTex(A, W, H); allocPyrTex(B, W, H); return { A, B, W, H }; });
      clSig = key;
    }
    const L = clLv.length, SG = 1.6;
    for (let l = 0; l < L; l++) {
      const c = clLv[l], q = clLv[l - 1];
      if (l === 0) blPass(tex, c.A, c.W, c.H, 1 / w, 1 / h, 1, 0, ds0 / 4, 0); else blPass(q.A, c.A, c.W, c.H, 1 / q.W, 1 / q.H, 1, 0, 0.5, 0);
      blPass(c.A, c.B, c.W, c.H, 1 / c.W, 0, 0, SG, 0, 0); blPass(c.B, c.A, c.W, c.H, 0, 1 / c.H, 0, SG, 0, 0);
    }
    const ctr = Math.min(L - 1, modeKey === 'p' ? 3.2 : 0.4), wt = clLv.map((_, l) => Math.exp(-((l - ctr) ** 2) / (2 * 0.7 * 0.7)) + 0.005), ws = wt.reduce((a, b) => a + b, 0);
    for (let l = L - 1; l >= 0; l--) {
      const c = clLv[l], n = clLv[l + 1], wl = wt[l] / ws;
      if (n) upPass(c.A, n.B, c.B, c.W, c.H, n.W, n.H, wl, 1); else upPass(c.A, c.A, c.B, c.W, c.H, 1, 1, wl, 0);
    }
    clOut = clLv[0].B; clKey = modeKey;
  };

  const FLAG_NAMES = ['WARP', 'DEN', 'SHARP', 'SKIN', 'MK', 'CLAR', 'DEH', 'BLOOM', 'VIG', 'GRAIN', 'MKV', 'SCULPT', 'TEETH', 'EYES', 'LIPS', 'BROW', 'BLUSH', 'LID'], ALL_FLAGS = (1 << FLAG_NAMES.length) - 1;
  const pExt = gl.getExtension('KHR_parallel_shader_compile'), variants = new Map();
  const buildVariant = (fl) => {
    const def = '#define SPEC\n' + FLAG_NAMES.map((n, i) => (fl & (1 << i) ? '#define F_' + n + '\n' : '')).join('');
    const prog = gl.createProgram();
    gl.attachShader(prog, mkShader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mkShader(gl.FRAGMENT_SHADER, def + featDefs + FS_MAIN));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    return { prog, U: null, sent: {}, state: 0 };
  };
  const pickMain = (fl) => {
    if (fl === ALL_FLAGS) return main;
    let v = variants.get(fl);
    if (!v) {
      if (interacting) return main; // đang kéo: dùng ngay shader đầy đủ sẵn sàng, không khựng khung hình
      v = buildVariant(fl); variants.set(fl, v);
    }
    if (v.state === 0 && (!pExt || gl.getProgramParameter(v.prog, pExt.COMPLETION_STATUS_KHR))) {
      if (gl.getProgramParameter(v.prog, gl.LINK_STATUS)) { v.U = {}; MAIN_NAMES.forEach((k) => { v.U[k] = gl.getUniformLocation(v.prog, k); }); v.state = 1; } else v.state = 2;
    }
    if (v.state === 1) return v;
    return main;
  };

  let onDrawn = null; // gọi sau mỗi lần vẽ xong (trang dùng để vẽ lại bản hiển thị thu nhỏ mịn)
  const draw = (...a) => { drawGL(...a); if (loaded && onDrawn) onDrawn(); };
  const drawGL = (original = false, scale = 1, allowScissor = false) => {
    if (!loaded) return;
    const p = original ? DEFAULTS : params;
    const w = sw, h = sh;
    if (!original) lastScale = scale;
    const needSm = !original && isSkinV11Active(p);
    const wantDbg = !original && dbgMask > 0;
    const low = scale < 1 && !original, lw = Math.max(2, Math.round(canvas.width * scale)), lh = Math.max(2, Math.round(canvas.height * scale));
    const wantScissor = allowScissor && !original && !low && !boxIsFull(visBox) && (visBox[2] - visBox[0]) * (visBox[3] - visBox[1]) < 0.92;
    const wantD = !original && liquify.hasWarp;
    const drawBox = wantScissor ? padBox(visBox, wantD ? 0.065 : 0.025) : FULL_BOX;
    const V = view || makeView(sw, sh, geo, crop), moved = !!(crop || geo);
    const toTex = (b) => { // hộp trên khung hiện (toạ độ GL) → hộp bao trên ảnh gốc
      const xs = [], ys = [], m = V.glM, t = V.glT;
      for (const [u, v] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) { xs.push(m[0] * u + m[1] * v + t[0]); ys.push(m[2] * u + m[3] * v + t[1]); }
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    const skinRoi = wantScissor
      ? (moved ? padBox(toTex(drawBox), wantD ? 0.03 : 0.01) : drawBox)
      : null;

    let activeSmTex = tex;
    if (needSm || wantDbg) {
      const r = skinV11.render(p, { maskOnly: !needSm && wantDbg, interactive: low, roiBox: skinRoi });
      if (r.tex) activeSmTex = r.tex;
      if (r.ranHeavy) passRan = true;
    }
    const local = !original && p.shadows !== 0; // Vùng tối theo vùng như Camera Raw (lớp nền tính 1 lần mỗi ảnh)
    if (local && !smDone3) runGuide(w, h);
    const useBl = canBloom && !original && p.bloom > 0;
    if (useBl && blKey !== p.bloomR + '|' + p.bloomT) runBloom(p, w, h);
    const needClarBase = canBloom && !original && (p.clarity !== 0 || p.dehaze > 0);
    if (needClarBase) {
      const wantKey = p.clarity < 0 ? 'n' : 'p';
      if (clKey !== wantKey) runClar(wantKey, w, h);
    }
    const wantFreeze = !original && showFreezeOverlay && liquify.hasFreeze;
    if (wantD || wantFreeze) liquify.ensureBaked(low);

    if (low) {
      if (lowW !== lw || lowH !== lh) { lowW = lw; lowH = lh; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      fboTo(lowTex, lw, lh);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    const hand0 = !original && [...mkStrokes, mkStroke].some((st) => st && (st[0] === 'hi' || st[0] === 'sh')), mv0 = MKCH[mkViewCh];
    const wantMk = !original && hasMasks && (MAKEUP.some((k) => p[k] > 0) || hand0), wantMkv = !original && (mv0 || mkViewCh === 'ct') && hasMasks;
    const fl = (wantD ? 1 : 0) | (p.denoise > 0 ? 2 : 0) | (p.sharp > 0 || wantD ? 4 : 0) | (needSm ? 8 : 0) | (wantMk ? 16 : 0) | (canBloom && p.clarity !== 0 ? 32 : 0) | (p.dehaze !== 0 ? 64 : 0) | (canBloom && p.bloom > 0 ? 128 : 0) | (p.vignette !== 0 ? 256 : 0) | (p.grain > 0 ? 512 : 0) | (wantMkv ? 1024 : 0) | (p.sculpt > 0 || p.sculptNose > 0 || hand0 ? 2048 : 0) | (p.teeth !== 0 || p.teethB !== 0 ? 4096 : 0) | (p.eyes !== 0 ? 8192 : 0) | (p.lips !== 0 ? 16384 : 0) | (p.brow !== 0 ? 32768 : 0) | (p.blush !== 0 ? 65536 : 0) | (p.lid !== 0 ? 131072 : 0);
    const M = pickMain(fl);
    gl.useProgram(M.prog);
    bindQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, activeSmTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, liquify.texture);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mATex);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, mBTex);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm3Tex);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, mCTex);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.uniform1i(M.U.mC, 6); gl.uniform1i(M.U.lut, 7);
    if (canBloom) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, blOut || tex); gl.uniform1i(M.U.bl, 8); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, clOut || tex); gl.uniform1i(M.U.cb, 9); }
    if (canNose) { gl.activeTexture(gl.TEXTURE0 + mnUnit); gl.bindTexture(gl.TEXTURE_2D, mNTex); gl.uniform1i(M.U.mN, mnUnit); }
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3f(M.U.bloomColor, bloomColor[0], bloomColor[1], bloomColor[2]); gl.uniform1f(M.U.bloomA, bloomA);
    gl.uniform4f(M.U.crop, 0, 0, V.W / sw, V.H / sh); gl.uniform4f(M.U.gm, V.glM[0], V.glM[1], V.glM[2], V.glM[3]); gl.uniform2f(M.U.gt, V.glT[0], V.glT[1]);
    const lv = !original && levels; gl.uniform1f(M.U.lvOn, lv ? 1 : 0);
    if (lv) { gl.uniform3fv(M.U.lvB, lv.b || [0, 0, 0]); gl.uniform3fv(M.U.lvW, lv.w || [1, 1, 1]); }
    gl.uniform1f(M.U.useCurve, !original && useCurve ? 1 : 0);
    gl.uniform1f(M.U.lutW, lutWidth); gl.uniform1f(M.U.lutH, lutRows);
    for (const [u, k] of CR_U) { const q = crQ(k, original ? 0 : p[k]); gl.uniform4f(M.U[u], q[0], q[1], q[2], q[3]); }
    for (const [a, b, k] of WB_U) { const [A, B] = wbMats(k, original ? 0 : p[k]); gl.uniformMatrix3fv(M.U[a], false, A); gl.uniformMatrix3fv(M.U[b], false, B); }
    gl.uniform1f(M.U.curveLuma, !original && curveLumaMode ? 1 : 0);
    gl.uniform1f(M.U.useLocal, local ? 1 : 0);
    const hand = !original && [...mkStrokes, mkStroke].some((st) => st && (st[0] === 'hi' || st[0] === 'sh')); gl.uniform1f(M.U.handOn, hand ? 1 : 0);
    const mv = MKCH[mkViewCh]; gl.uniform1f(M.U.mkOn, !original && (mv || mkViewCh === 'ct') && hasMasks ? 1 : 0); gl.uniform1f(M.U.ctView, mkViewCh === 'ct' ? 1 : 0);
    gl.uniform4f(M.U.mkView, ...[0, 1, 2, 3].map((i) => (mv && mv[0] === 0 && mv[1] === i ? 1 : 0))); gl.uniform2f(M.U.mkViewB, mv && mv[0] === 1 && mv[1] === 0 ? 1 : 0, mv && mv[0] === 1 && mv[1] === 1 ? 1 : 0);
    gl.uniform1i(M.U.tex, 0); gl.uniform1i(M.U.sm, 1); gl.uniform1i(M.U.dsp, 2); gl.uniform1i(M.U.mA, 3); gl.uniform1i(M.U.mB, 4); gl.uniform1i(M.U.sm3, 5);
    gl.uniform2f(M.U.px, 1 / w, 1 / h);
    const [gw, gh] = liquify.gridSize;
    gl.uniform2f(M.U.gs, gw, gh);
    gl.uniform1f(M.U.useD, wantD ? 1 : 0);
    gl.uniform1f(M.U.dspFloat, liquify.isFloat ? 1 : 0);
    gl.uniform1f(M.U.showFreeze, wantFreeze ? 1 : 0);
    gl.uniform1f(M.U.useMk, !original && hasMasks && (MAKEUP.some((k) => p[k] > 0) || hand) ? 1 : 0);
    gl.uniform3f(M.U.lipColor, lipColor[0], lipColor[1], lipColor[2]);
    gl.uniform1f(M.U.dith, !original && (useCurve || Object.keys(DEFAULTS).some((k) => p[k] !== DEFAULTS[k])) ? 1 : 0);
    gl.uniform2f(M.U.lipR, lipR[0], lipR[1]); gl.uniform1f(M.U.lipL, lipL);
    gl.uniform3f(M.U.blushColor, blushColor[0], blushColor[1], blushColor[2]);
    gl.uniform3f(M.U.browColor, browColor[0], browColor[1], browColor[2]);
    gl.uniform3f(M.U.uRef, skinRef[0], skinRef[1], skinRef[2]);
    gl.uniform1f(M.U.useSm, needSm ? 1 : 0);
    gl.uniform1f(M.U.dbg, wantDbg ? dbgMask : 0);
    const mixOn = MIX.some((k) => p[k] !== 0); if (mixOn) syncHsl(p);
    gl.uniform1f(M.U.useMix, mixOn ? 1 : 0); gl.uniform1f(M.U.hslRow, HSL0);
    gl.uniform1f(M.U.useGrade, GRADE.some((k) => p[k] !== 0) ? 1 : 0);
    for (const k of MAIN_DKEYS) { const v = p[k]; if (M.sent[k] !== v) { M.sent[k] = v; gl.uniform1f(M.U[k], v); } }
    let didScissor = false;
    if (wantScissor) {
      const sx = Math.max(0, Math.floor(drawBox[0] * canvas.width) - 1);
      const sy = Math.max(0, Math.floor(drawBox[1] * canvas.height) - 1);
      const ex = Math.min(canvas.width, Math.ceil(drawBox[2] * canvas.width) + 1);
      const ey = Math.min(canvas.height, Math.ceil(drawBox[3] * canvas.height) + 1);
      if (ex > sx && ey > sy) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(sx, sy, ex - sx, ey - sy);
        didScissor = true;
      }
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (didScissor) gl.disable(gl.SCISSOR_TEST);
    if (!original) renderedBox = didScissor ? drawBox : FULL_BOX;
    if (low) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(blit.prog); bindQuad();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lowTex); gl.uniform1i(blit.U.tex, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  const FULL_BOX = [0, 0, 1, 1];
  const boxIsFull = (b) => !b || (b[0] <= 0.002 && b[1] <= 0.002 && b[2] >= 0.998 && b[3] >= 0.998);
  const boxCover = (h, n) => !!h && h[0] <= n[0] + 0.0005 && h[1] <= n[1] + 0.0005 && h[2] >= n[2] - 0.0005 && h[3] >= n[3] - 0.0005;
  const padBox = (b, pad) => [Math.max(0, b[0] - pad), Math.max(0, b[1] - pad), Math.min(1, b[2] + pad), Math.min(1, b[3] + pad)];
  const lowTex = mkTex(); let lowW = 0, lowH = 0, adaptive = false, kScale = 1, slowN = 0, settleT = 0, forceK = 0, interacting = false, displayLong = 0, lastScale = 1, visBox = FULL_BOX, renderedBox = FULL_BOX; const probe = new Uint8Array(4);
  const timed = (scale) => { passRan = false; const t0 = performance.now(); draw(false, scale); if (passRan) return -1; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe); return performance.now() - t0; };
  const lowOk = matchMedia('(pointer: coarse)').matches;
  // Đang kéo thanh ở khung vừa màn: vẽ cỡ ~1,3 lần ảnh trên màn hình (mắt không phân biệt được), thả tay 0,24 giây sau vẽ lại nét 100%.
  // 6.12: trước đây ảnh ≤ 28MP luôn vẽ đủ cỡ → sau Miracle (da + khối + mắt + răng + trong) ảnh 12MP tốn ~21 ms/khung, 24MP gấp đôi → giật.
  const desktopFitScale = () => {
    const longEdge = Math.max(canvas.width, canvas.height);
    const want = Math.max(1600, (displayLong || 1200) * 1.3);
    return longEdge > want * 1.15 ? want / longEdge : 1;
  };
  const frame = () => {
    if (forceK) { draw(false, forceK); clearTimeout(settleT); settleT = setTimeout(() => draw(), 160); return; }
    if (!lowOk || interacting) { // 6.12: điện thoại đang kéo thanh cũng đi đường này (vẽ cỡ màn hình, không chờ đo bằng readPixels mỗi khung)
      const zoomedScissor = !boxIsFull(visBox) && (visBox[2] - visBox[0]) * (visBox[3] - visBox[1]) < 0.92;
      if (interacting && zoomedScissor) {
        draw(false, 1, true); // Đang zoom: render 100% nét 1:1 chỉ trong vùng nhìn thấy (kiểu LR/PTS!)
        clearTimeout(settleT);
        settleT = setTimeout(() => { interacting = false; if (loaded && !boxIsFull(renderedBox)) draw(false, 1, false); }, 220);
        return;
      }
      const sc = interacting ? desktopFitScale() : 1;
      draw(false, sc, false);
      if (sc < 1) {
        clearTimeout(settleT);
        settleT = setTimeout(() => { interacting = false; if (loaded) draw(false, 1, false); }, 240);
      }
      return;
    }
    if (adaptive) {
      draw(false, kScale); clearTimeout(settleT);
      settleT = setTimeout(() => { const dt = timed(1); if (dt >= 0 && dt < 10) { adaptive = false; slowN = 0; } }, 200);
      return;
    }
    const dt = timed(1);
    if (dt < 0) return;
    if (dt > 24) { if (++slowN >= 3) { adaptive = true; kScale = Math.max(0.4, Math.min(0.75, Math.sqrt(14 / dt))); } } else slowN = 0;
  };
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };

  const maskMemo = new Map();
  return {
    async load(file) {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, maxTex / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const src = document.createElement('canvas'); src.width = w; src.height = h;
      const x = src.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      canvas.width = sw = w; canvas.height = sh = h; crop = null; geo = null; view = null; levels = null; faceWpx = 0; visBox = FULL_BOX; renderedBox = FULL_BOX; lastScale = 1;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      skinV11.setSource(tex, src, w, h);
      liquify.resize(w, h);
      bmp.close?.();
      work = x.getImageData(0, 0, w, h); pristine = new Uint8ClampedArray(work.data); heals = []; autoRefs.forEach(freeGpu); autoRefs.clear(); healBox = null; cvDirty = null; clearTimeout(cvT); gpuLive = false; gpuBox = null; dotBoxes = [];
      srcCanvas = src; faces = []; poses = []; roster = []; reshapeGlobal = {}; reshapePerPerson = null; bustOverrides = null;
      hasMasks = false; skinRef = [0, 0, 0];
      for (const [u, t] of [[gl.TEXTURE4, mBTex], [gl.TEXTURE6, mCTex], ...(canNose ? [[gl.TEXTURE0 + mnUnit, mNTex]] : [])]) { gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
      mkBase = mkCur = null; mkStrokes = []; mkViewCh = null;
      smDone3 = false; blKey = ''; clKey = '';
      loaded = true;
      draw();
      return { width: w, height: h };
    },
    set(patch) {
      const ts0 = params.sculptHandSoft; params = { ...params, ...patch }; schedule();
      if (params.sculptHandSoft !== ts0 && mkStrokes.some(isCt)) { clearTimeout(ctT); ctT = setTimeout(() => this._mkRebuild(), 30); }
    },
    reset() { params = { ...DEFAULTS }; skinV11.setMaskCfg({ auto: true }); schedule(); },
    showOriginal(on) {
      cancelAnimationFrame(raf);
      // đã xoá khuyết điểm: texture đang chứa ảnh đã xoá → tạm đưa vùng gốc lên để vẽ "Trước", vẽ xong trả lại
      const b = on && loaded ? unionBox(healBox, gpuLive ? gpuBox : null) : null;
      if (b) texUp(b, pristine);
      draw(on);
      if (b) texUp(b);
    },
    // ảnh gốc dạng canvas (khung "Trước"): chưa xoá khuyết điểm thì là `source`, có rồi thì dựng từ `pristine`
    get originalSource() {
      if (!heals.length) return this.source;
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      c.getContext('2d').putImageData(new ImageData(pristine, sw, sh), 0, 0);
      return c;
    },
    showMask(mode) { dbgMask = mode === true ? 1 : (mode ? Number(mode) : 0); draw(); },
    get maskMode() { return dbgMask; },
    pickSkin(nx, ny, expandLat = false) { const r = skinV11.pickSample(nx, ny, { expandLatitude: expandLat }); schedule(); return r; },
    getSkinMaskCfg() { return skinV11.getMaskCfg(); },
    setSkinMaskCfg(cfg) { skinV11.setMaskCfg(cfg); schedule(); },
    get skinInfo() { return { webgl2: isWebGL2, halfFloat: skinV11.isHalfFloat, gpuLiquify: liquify.isFloat }; },
    get loaded() { return loaded; },

    // ----- Xoá khuyết điểm -----
    // heals = danh sách thao tác, phát lại từ ảnh gốc: phần tử đầu có thể là { auto: 'mụn,nâu,ruồi' } (trộn từ bản gốc của lõi tự động,
    // core/blemish.js, tính trong worker rồi nhớ ở autoRefs), còn lại là chấm cọ [nx, ny, nr]. Hoàn tác/Làm lại chỉ cần đổi danh sách.
    heal(nx, ny, nr) { heals.push([nx, ny, nr]); const b = this._healOne(nx, ny, nr, true); healBox = unionBox(healBox, b); if (b) dotBoxes.push(b); },
    setHeals(list) {
      const same = list.length === heals.length && list.every((h, i) => h === heals[i] || JSON.stringify(h) === JSON.stringify(heals[i]));
      if ((same && !gpuLive) || !work) return;
      heals = list.slice();
      const key = this.autoKey, ref = key ? refOf(key) : null, old = unionBox(healBox, gpuLive ? gpuBox : null);
      gpuLive = false; gpuBox = null; dotBoxes = [];
      let box = null;
      if (old) { // chỉ đặt lại phần đang khác ảnh gốc (ảnh 12MP: chép cả ảnh ~48MB mỗi lần kéo là phí)
        const [x0, y0, x1, y1] = old, d = work.data;
        for (let y = y0; y <= y1; y++) { const o = (y * sw + x0) * 4; d.set(pristine.subarray(o, o + (x1 - x0 + 1) * 4), o); }
      }
      if (ref) { composeAuto(ref, key, work.data); box = ref.box; }
      for (const h of heals) if (Array.isArray(h)) { const b = this._healOne(h[0], h[1], h[2], false); if (b) dotBoxes.push(b); box = unionBox(box, b); }
      healBox = box;
      const up = unionBox(old, box);
      if (up) this._upload(up);
    },
    get heals() { return heals.slice(); },
    get pristineData() { return pristine; }, // ảnh gốc (chỉ đọc) — phóng kết quả xoá khuyết điểm đã nhớ về cỡ gốc
    get autoKey() { return heals[0] && !Array.isArray(heals[0]) ? heals[0].auto : null; },
    hasAuto(key) { return !!refOf(key); },
    // r = { rgba, layers: { a, b, p } } của lõi (tính ở mụn 1, nâu 1, nốt ruồi 0 hoặc 1) → nhớ kèm danh sách điểm ảnh có đổi + khung bao
    setAutoResult(key, r) {
      const R = r.rgba, n = sw * sh, idx = new Int32Array(n);
      let m = 0, x0 = sw, y0 = sh, x1 = -1, y1 = -1;
      const e = r.layers.e;
      for (let i = 0; i < n; i++) {
        const q = 4 * i;
        if (R[q] === pristine[q] && R[q + 1] === pristine[q + 1] && R[q + 2] === pristine[q + 2] && e[3 * i] === 128 && e[3 * i + 1] === 128 && e[3 * i + 2] === 128) continue;
        idx[m++] = i; const x = i % sw, y = (i - x) / sw;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      const tag = +key.split(',')[2] > 0 ? 'r1' : 'r0';
      freeGpu(autoRefs.get(tag));
      autoRefs.set(tag, { R, ...r.layers, idx: idx.slice(0, m), box: m ? [x0, y0, x1, y1] : null, gpu: null });
    },
    // Đang kéo thanh: hiện mức `key` ngay. Khung mặt lớn → trộn trên GPU (chưa đổi `work`/heals; thả tay gọi setHeals để chốt đúng);
    // khung nhỏ → setHeals luôn (CPU đủ nhanh). Trả false nếu chưa có bản gốc cho mức này.
    previewAuto(key) {
      if (!work || !this.autoKey) return false;
      const ref = refOf(key); if (!ref) return false;
      const b = ref.box;
      if (!b || !blemMix || (b[2] - b[0] + 1) * (b[3] - b[1] + 1) < GPU_MIN_PX || !inBox(healBox, b)) {
        this.setHeals([{ auto: key }, ...heals.filter(Array.isArray)]); return true;
      }
      if (!ref.gpu) {
        const { R, a, b: lb, p, e } = ref;
        ref.gpu = [
          boxTex(b, (buf, o, i, w) => buf.set(pristine.subarray(4 * i, 4 * (i + w)), o)),
          boxTex(b, (buf, o, i, w) => buf.set(R.subarray(4 * i, 4 * (i + w)), o)),
          boxTex(b, (buf, o, i, w) => { for (let x = 0; x < w; x++) { const q = o + 4 * x; buf[q] = a[i + x]; buf[q + 1] = lb[i + x]; buf[q + 2] = p[i + x]; buf[q + 3] = 255; } }),
          boxTex(b, (buf, o, i, w) => { for (let x = 0; x < w; x++) { const q = o + 4 * x; buf[q] = e[3 * (i + x)]; buf[q + 1] = e[3 * (i + x) + 1]; buf[q + 2] = e[3 * (i + x) + 2]; buf[q + 3] = 255; } }),
        ];
      }
      const [mu, nau, ru, ev] = keyVals(key), w = b[2] - b[0] + 1, h = b[3] - b[1] + 1;
      gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
      fboTo(tex, sw, sh); gl.viewport(b[0], sh - b[1] - h, w, h);
      gl.useProgram(blemMix.prog); bindQuad();
      ref.gpu.forEach((t, u) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(blemMix.U.o, 0); gl.uniform1i(blemMix.U.r, 1); gl.uniform1i(blemMix.U.l, 2); gl.uniform1i(blemMix.U.e, 3);
      gl.uniform3f(blemMix.U.k, mu, nau, ru); gl.uniform1f(blemMix.U.ev, ev);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const d of dotBoxes) texUp(d); // chấm cọ tay nằm trong `work` → đè lại cho khỏi mất khi đang kéo
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gpuLive = true; gpuBox = b;
      skinV11.sourceEdited();
      smDone3 = false; blKey = ''; clKey = ''; schedule();
      return true;
    },
    // dữ liệu cho lõi tự động: ảnh gốc, mặt nạ da V11 (tab Làn da), bản đồ mặt + 478 mốc (điểm ảnh), tỉ lệ k (mặt rộng 1900px = 1)
    blemishInputs() {
      if (!work) return null;
      const n = sw * sh, m8 = skinV11.readMask(params), skin = new Float32Array(n);
      if (m8) for (let i = 0; i < n; i++) skin[i] = m8[i] / 255; else skin.fill(1);
      let face = null; const memo = faces.length ? maskMemo.get(faces) : null;
      if (memo && memo.m.w === sw && memo.m.h === sh) {
        const B = memo.m.B, fm = new Float32Array(n), prot = new Float32Array(n);
        for (let i = 0; i < n; i++) { fm[i] = B[i * 4 + 3] / 255; prot[i] = B[i * 4 + 2] / 255; }
        face = { fm, prot };
      }
      const landmarks = faces.map((f) => f.map((p) => [p[0] * sw, p[1] * sh]));
      const k = faceWpx > 0 ? faceWpx / 1900 : Math.min(1.5, Math.max(0.3, Math.min(sw, sh) / 1700));
      return { rgba: new Uint8ClampedArray(pristine), W: sw, H: sh, skin, face, landmarks, k };
    },
    _healOne(nx, ny, nr, push) { const box = healDot(work, nx * sw, ny * sh, nr * sw); if (push && box) this._upload(box); return box; },
    // Đưa vùng vừa đổi của `work` lên GPU: chép thẳng các hàng (lật dọc như texture) → không đi vòng putImageData/getImageData qua
    // canvas 2D (ảnh 24MP: vài trăm ms mỗi lần). Canvas nguồn (srcCanvas: lược đồ, ảnh nhỏ, dò mặt…) đồng bộ sau khi ngừng tay 250ms.
    _upload([x0, y0, x1, y1]) {
      texUp([x0, y0, x1, y1]);
      cvDirty = unionBox(cvDirty, [x0, y0, x1, y1]); clearTimeout(cvT); cvT = setTimeout(syncCanvas, 250);
      skinV11.sourceEdited();
      smDone3 = false; blKey = ''; clKey = ''; schedule();
    },

    get source() { syncCanvas(); return srcCanvas; },
    get faceCount() { return faces.length; },
    get poseCount() { return poses.length; },
    get roster() { return roster; },

    // ----- Khuôn mặt (478pt) & Tư thế (33pt) -----
    setFaces(list, fx) {
      faces = list || []; hasMasks = faces.length > 0; this.fx = fx;
      if (hasMasks) {
        // tính mặt nạ mất ~1 giây → nhớ theo danh sách khuôn mặt, chuyển qua lại giữa các ảnh khỏi tính lại (giữ 6 ảnh gần nhất cho đỡ tốn bộ nhớ)
        let memo = maskMemo.get(faces);
        syncCanvas(); if (!memo || memo.w !== sw || memo.h !== sh) memo = { w: sw, h: sh, m: fx.buildMasks(faces, sw, sh, srcCanvas), ref: fx.sampleSkin(srcCanvas, faces) };
        maskMemo.delete(faces); maskMemo.set(faces, memo); if (maskMemo.size > 6) maskMemo.delete(maskMemo.keys().next().value);
        const m = memo.m;
        const mw = faces.reduce((a, f) => a + Math.hypot(f[61][0] - f[291][0], (f[61][1] - f[291][1]) * sh / sw), 0) / faces.length;
        lipR = [mw * 0.06, mw * 0.06 * sw / sh];
        faceWpx = Math.max(...faces.map((f) => Math.hypot((f[454][0] - f[234][0]) * sw, (f[454][1] - f[234][1]) * sh)));
        lipL = m.lipL || 0.45;
        mkBase = [m.A, m.B, m.C]; mkCur = [Uint8Array.from(m.A), Uint8Array.from(m.B), Uint8Array.from(m.C)]; mkW = m.w; mkH = m.h;
        for (const st of mkStrokes) this._mkReplay(st);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]], [gl.TEXTURE6, mCTex, mkCur[2]], ...(canNose && m.N ? [[gl.TEXTURE0 + mnUnit, mNTex, m.N]] : [])]) {
          gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m.w, m.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        }
        const ref = memo.ref;
        skinRef = m.skinMap ? [ref ? ref[0] : 0, ref ? ref[1] : 0, 2] : (ref ? [ref[0], ref[1], 1] : [0, 0, 0]);
      }
      syncCanvas(); roster = buildPersonRoster(faces, poses, srcCanvas);
      blKey = ''; clKey = '';
      recompileReshape();
      schedule();
    },
    setPoses(list) {
      poses = Array.isArray(list) ? list : [];
      syncCanvas(); roster = buildPersonRoster(faces, poses, srcCanvas);
      recompileReshape();
      schedule();
      return roster;
    },
    setReshape(globalParams, perPersonParams = null, overrides = null) {
      reshapeGlobal = globalParams ? { ...globalParams } : {};
      reshapePerPerson = perPersonParams || null;
      bustOverrides = overrides || null;
      recompileReshape();
      schedule();
    },
    setAuto(patch) { // tương thích ngược với code cũ
      reshapeGlobal = { ...reshapeGlobal, ...patch };
      recompileReshape();
      schedule();
    },
    getBustAnchors(personIdx = 0, override = null) {
      const p = roster[personIdx] || roster.find((x) => x.pose);
      if (!p || !p.pose) return null;
      return computeBustAnchors(p.pose, p.face, sw / Math.max(1, sh), override);
    },

    // ----- Cọ nắn thủ công Pro (Push / Pinch / Bloat / Freeze / Erase) -----
    liqBegin(mode, u, v, radiusIso, strength) { liquify.beginBrush(mode, u, v, radiusIso, strength); schedule(); },
    liqMove(u, v) { liquify.moveBrush(u, v); schedule(); },
    liqEnd() { const st = liquify.endBrush(); schedule(); return st; },
    liqClearWarp() { liquify.clearManualWarp(); schedule(); },
    liqClearFreeze() { liquify.clearFreezeMask(); schedule(); },
    clearWarp() { liquify.clearAllManual(); schedule(); },
    get liqStrokes() { return liquify.strokes; },
    setLiqStrokes(list) { liquify.setStrokes(list); schedule(); },
    setShowFreeze(on) { showFreezeOverlay = !!on; schedule(); },
    get hasWarp() { return liquify.hasManual || liquify.hasFreeze; },
    get hasFreezeMask() { return liquify.hasFreeze; },
    getGrid() { return liquify.strokes.slice(); },
    setGrid(g) { if (Array.isArray(g)) { liquify.setStrokes(g); schedule(); } },

    setLipColor(rgb) { lipColor = rgb; schedule(); },
    setBlushColor(rgb) { blushColor = rgb; schedule(); },
    setBloomColor(rgb, amt = 0.7) { bloomColor = rgb; bloomA = amt; schedule(); },
    setBrowColor(rgb) { browColor = rgb; schedule(); },
    get loadedSize() { return [sw, sh]; },

    // ----- Cắt ảnh -----
    setCrop(r, g) { // r = khung cắt (đo trên ảnh đã xoay/lật/nghiêng) · g = { r, fh, a }, bỏ trống = giữ nguyên
      crop = r && (r[2] < 0.9999 || r[3] < 0.9999) ? r.slice() : null;
      if (g !== undefined) geo = geoIsId(g) ? null : { ...g };
      view = makeView(sw, sh, geo, crop);
      if (canvas.width !== view.W || canvas.height !== view.H) { canvas.width = view.W; canvas.height = view.H; }
      visBox = FULL_BOX; renderedBox = FULL_BOX;
      draw();
    },
    get view() { return view || makeView(sw, sh, geo, crop); }, // phép đổi toạ độ giữa ảnh đang hiện và ảnh gốc (core/geometry.js)
    setLevels(lv) { levels = lv && (lv.b || lv.w) ? { b: lv.b || null, w: lv.w || null } : null; schedule(); },
    pickColor(x, y) { // màu trung bình một chấm nhỏ trên ảnh gốc (0..1)
      if (!srcCanvas) return null; syncCanvas();
      const r = Math.max(2, Math.round(sw / 900)), c = document.createElement('canvas'); c.width = c.height = 1;
      const cx = c.getContext('2d', { willReadFrequently: true });
      const d = document.createElement('canvas'); d.width = d.height = r * 2 + 1;
      const dx = d.getContext('2d', { willReadFrequently: true }); dx.drawImage(srcCanvas, Math.round(x * sw) - r, Math.round(y * sh) - r, d.width, d.height, 0, 0, d.width, d.height);
      const px = dx.getImageData(0, 0, d.width, d.height).data; let R = 0, G = 0, B = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3]) { R += px[i]; G += px[i + 1]; B += px[i + 2]; n++; }
      return n ? [R / n / 255, G / n / 255, B / n / 255] : null;
    },
    get crop() { return crop ? crop.slice() : null; },

    // ----- Đường cong Pro: hỗ trợ cả Float32Array (1024×4 WebGL2) lẫn Uint8Array (256×4 WebGL1) + chế độ Giữ màu Luma -----
    setCurve(lut, lumaMode = false) {
      useCurve = !!lut;
      curveLumaMode = !!lumaMode;
      if (lut) uploadLut(lut);
      schedule();
    },
    specInfo() { return [...variants].map(([k, v]) => k + ':' + v.state).join(' '); },
    lowTest(k) { forceK = k || 0; },
    setDisplayLong(px) { displayLong = Math.max(0, px | 0); },
    setViewport(box, dispLong) {
      if (dispLong != null) displayLong = Math.max(0, dispLong | 0);
      const next = (Array.isArray(box) && box.length === 4) ? box : FULL_BOX;
      visBox = next;
      if (loaded && !boxCover(renderedBox, visBox)) {
        const useScis = !boxIsFull(visBox) && (visBox[2] - visBox[0]) * (visBox[3] - visBox[1]) < 0.92;
        draw(false, 1, useScis);
      }
    },
    setInteracting(on) {
      const next = !!on;
      if (!next && interacting) {
        interacting = false; clearTimeout(settleT);
        if (loaded && (!boxIsFull(renderedBox) || lastScale < 1)) schedule();
      } else interacting = next;
    },
    set onDraw(f) { onDrawn = typeof f === 'function' ? f : null; },
    renderNow() { interacting = false; clearTimeout(settleT); cancelAnimationFrame(raf); draw(false, 1); },

    // ----- Cọ sửa vùng trang điểm & Đánh khối -----
    get hasMaskEdit() { return !!mkCur; },
    get mkStrokes() { return mkStrokes; },
    setMkView(ch) { mkViewCh = ch; schedule(); },
    mkBegin(ch, mode, nr) { if (!mkCur || !MKCH[ch]) return; mkStroke = [ch, mode, nr]; mkSnap = mkCur[2].slice(); ctReset(); if (!isCt(mkStroke)) mkSnapT = mkCur[MKCH[ch][0]].slice(); },
    mkPoint(nx, ny) {
      if (!mkStroke) return;
      const n = mkStroke.length, R = mkStroke[2];
      if (isCt(mkStroke)) {
        if (n > 3) { const px = mkStroke[n - 2], py = mkStroke[n - 1]; if (Math.hypot((nx - px) * mkW, (ny - py) * mkH) < 0.4) return; this._ctSeg(mkStroke, px, py, nx, ny, true); }
        else this._ctSeg(mkStroke, nx, ny, nx, ny, true);
        mkStroke.push(nx, ny); return;
      }
      if (n > 3) { const px = mkStroke[n - 2], py = mkStroke[n - 1]; if (Math.hypot((nx - px) * mkW, (ny - py) * mkH) < 0.4) return; this._mkSeg(mkStroke, px, py, nx, ny, true); }
      else this._mkSeg(mkStroke, nx, ny, nx, ny, true);
      mkStroke.push(nx, ny);
    },
    mkEnd() { if (mkStroke && mkStroke.length > 3) mkStrokes = [...mkStrokes, mkStroke]; mkStroke = null; return mkStrokes; },
    setMkStrokes(list) { if (list === mkStrokes) return; mkStrokes = list.slice(); this._mkRebuild(); },
    _mkRebuild() {
      if (!mkBase) return;
      mkCur = [Uint8Array.from(mkBase[0]), Uint8Array.from(mkBase[1]), Uint8Array.from(mkBase[2])];
      for (const st of mkStrokes) this._mkReplay(st);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]], [gl.TEXTURE6, mCTex, mkCur[2]]]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mkW, mkH, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); }
      schedule();
    },
    _mkReplay(st) {
      mkSnap = mkCur[2].slice();
      if (isCt(st)) { ctReset(); let qx = st[3], qy = st[4]; this._ctSeg(st, qx, qy, qx, qy, false); for (let i = 5; i < st.length; i += 2) { this._ctSeg(st, qx, qy, st[i], st[i + 1], false); qx = st[i]; qy = st[i + 1]; } return; }
      ctReset(); mkSnapT = mkCur[MKCH[st[0]][0]].slice();
      let qx = st[3], qy = st[4]; this._mkSeg(st, qx, qy, qx, qy, false);
      for (let i = 5; i < st.length; i += 2) { this._mkSeg(st, qx, qy, st[i], st[i + 1], false); qx = st[i]; qy = st[i + 1]; }
    },
    _mkSeg(st, ax, ay, bx, by, up) { // một đoạn của nét cọ sửa vùng trang điểm (tô thêm / xoá bớt)
      const [md, sv] = st[1].split('|'), add = md === 'add', soft = sv == null ? 1 : +sv, [ti, c] = MKCH[st[0]];
      const R = Math.max(1.5, st[2] * mkW), [rc, sg, reach] = mkProf(R, soft), is2 = 0.5 / (sg * sg), r2 = reach * reach;
      const Ax = ax * mkW, Ay = ay * mkH, Bx = bx * mkW, By = by * mkH, dx = Bx - Ax, dy = By - Ay, L2 = dx * dx + dy * dy;
      const x0 = Math.max(0, Math.floor(Math.min(Ax, Bx) - reach)), x1 = Math.min(mkW - 1, Math.ceil(Math.max(Ax, Bx) + reach));
      const y0 = Math.max(0, Math.floor(Math.min(Ay, By) - reach)), y1 = Math.min(mkH - 1, Math.ceil(Math.max(Ay, By) + reach));
      if (x1 < x0 || y1 < y0) return;
      const a = mkCur[ti], sn = mkSnapT;
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5; let t = L2 > 0 ? ((px - Ax) * dx + (py - Ay) * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = Ax + t * dx - px, ey = Ay + t * dy - py, d2 = ex * ex + ey * ey; if (d2 >= r2) continue;
          const d = Math.sqrt(d2), p = d <= rc ? 1 : Math.exp(-(d - rc) * (d - rc) * is2), i = y * mkW + x;
          if (p <= ctBuf[i]) continue;
          ctBuf[i] = p; const k = i * 4 + c;
          a[k] = add ? sn[k] + (255 - sn[k]) * p : sn[k] * (1 - p);
        }
      }
      ctBox = ctBox ? [Math.min(ctBox[0], x0), Math.min(ctBox[1], y0), Math.max(ctBox[2], x1), Math.max(ctBox[3], y1)] : [x0, y0, x1, y1];
      if (!up) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, sub = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) sub.set(a.subarray(((y0 + y) * mkW + x0) * 4, ((y0 + y) * mkW + x1 + 1) * 4), y * w * 4);
      gl.activeTexture([gl.TEXTURE3, gl.TEXTURE4, gl.TEXTURE6][ti]); gl.bindTexture(gl.TEXTURE_2D, [mATex, mBTex, mCTex][ti]);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, mkH - y0 - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sub);
      schedule();
    },
    _ctSeg(st, ax, ay, bx, by, up) {
      const [md, sv] = st[1].split('|'), soft = sv == null ? 1 : +sv, erase = md === 'erase', all = st[0] === 'hs', c = st[0] === 'sh' ? 1 : 0;
      const R = Math.max(1.5, st[2] * mkW), ts = params.sculptHandSoft ?? 0.5;
      const [rc, sg] = mkProf(R, soft), s = Math.max(0.7, Math.hypot(sg, lipR[0] * mkW * (0.4 + 5 * ts) * 0.6)), reach = rc + 3 * s, OP = 0.55;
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
          else if (erase) { a[k + c] = sn[k + c] * (1 - p); a[k + c + 2] = sn[k + c + 2] * (1 - p); }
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

    toBlob(type = 'image/jpeg', q = 0.98) {
      const savedDbg = dbgMask, savedFz = showFreezeOverlay;
      dbgMask = 0; showFreezeOverlay = false;
      draw();
      return new Promise((res) => canvas.toBlob((b) => {
        dbgMask = savedDbg; showFreezeOverlay = savedFz;
        if (savedDbg || savedFz) draw();
        res(b);
      }, type, q));
    },
  };
}
