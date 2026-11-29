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

const FS_MAIN = `precision highp float; varying vec2 vuv, ouv; uniform vec4 crop; uniform sampler2D tex, sm, dsp, mA, mB, sm3, mC, lut; uniform vec2 px, gs, texR; uniform float useSm, useD, useMk, dbg; uniform vec3 lipColor, uRef;
uniform float exposure, contrast, highlights, shadows, temp, tint, sat, vib, sharp, skin, glow, keep, even, redu, warm, skinR, lips, teeth, blush, lid, brow, eyes;
uniform float lipL, lipSoft, clarity, dehaze, vignette, grain, grainSize; uniform vec2 lipR;
uniform float mids, teethB, teethSoft, eyeSoft, browSoft, blushSoft; uniform vec3 blushColor;
uniform float lipTone, blushTone, browTone, lidTone; uniform vec3 browColor; // Đậm nhạt từng màu trang điểm · màu chân mày
uniform float skinDet, sculpt, sculptSoft, denoise, useCurve, mkOn, useLocal; uniform vec4 mkView; uniform vec2 mkViewB; // chi tiết da · khối sáng tối · khử noise · đường cong · xem vùng cọ
uniform float useGrade, gShX, gShY, gShL, gMiX, gMiY, gMiL, gHiX, gHiY, gHiL, gBal;
uniform float useMix, h0, h1, h2, h3, h4, h5, h6, h7, s0, s1, s2, s3, s4, s5, s6, s7, l0, l1, l2, l3, l4, l5, l6, l7;
vec3 rgb2hsv(vec3 c) { vec4 K = vec4(0., -1. / 3., 2. / 3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-10)), d / (q.x + 1e-10), q.x); }
vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1., 2. / 3., 1. / 3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
// Trộn màu (như Color Mixer của Lightroom): 8 dải Đỏ · Cam · Vàng · Xanh lá · Xanh ngọc · Xanh dương · Tím · Hồng.
// Mỗi điểm ảnh nhận phần chỉnh của 2 dải gần nhất theo trọng số tam giác (chuyển mượt, không vệt). Màu xám (bão hoà thấp) gần như không đổi.
// Phối màu (như Color Grading của Lightroom): 3 vòng màu cho vùng tối / trung tính / vùng sáng.
// (X, Y) = vị trí núm trên vòng: hướng = sắc màu (đỏ ở bên phải, đi theo chiều kim đồng hồ), khoảng cách tới tâm = độ đậm. L = độ sáng riêng từng vùng.
vec3 tintOf(float x, float y) { float s = min(1., length(vec2(x, y))); if (s < .001) return vec3(0.); vec3 t = hsv2rgb(vec3(fract(atan(y, x) / 6.28318 + 1.), 1., 1.)); return (t - dot(t, vec3(.299, .587, .114))) * s; }
vec3 grade(vec3 c) {
  float L = dot(c, vec3(.299, .587, .114)), b = gBal * .25;
  float wS = 1. - smoothstep(0., .55 + b, L), wH = smoothstep(.45 + b, 1., L), wM = clamp(1. - wS - wH, 0., 1.);
  c += tintOf(gShX, gShY) * .32 * wS + tintOf(gMiX, gMiY) * .26 * wM + tintOf(gHiX, gHiY) * .3 * wH;
  c *= 1. + gShL * .4 * wS + gMiL * .3 * wM + gHiL * .22 * wH; // nhân theo tỉ lệ → sáng/tối hơn mà không bạc màu
  return c;
}
vec3 mixer(vec3 c) {
  float H[8]; float S[8]; float L[8]; float C[8]; float WN[8]; float WP[8];
  H[0] = h0; H[1] = h1; H[2] = h2; H[3] = h3; H[4] = h4; H[5] = h5; H[6] = h6; H[7] = h7;
  S[0] = s0; S[1] = s1; S[2] = s2; S[3] = s3; S[4] = s4; S[5] = s5; S[6] = s6; S[7] = s7;
  L[0] = l0; L[1] = l1; L[2] = l2; L[3] = l3; L[4] = l4; L[5] = l5; L[6] = l6; L[7] = l7;
  C[0] = 0.; C[1] = 30.; C[2] = 60.; C[3] = 120.; C[4] = 180.; C[5] = 225.; C[6] = 275.; C[7] = 320.; // tâm dải (độ)
  WN[0] = 30.; WN[1] = 30.; WN[2] = 60.; WN[3] = 60.; WN[4] = 45.; WN[5] = 50.; WN[6] = 45.; WN[7] = 40.; // khoảng tới dải kế bên phải
  WP[0] = 40.; WP[1] = 30.; WP[2] = 30.; WP[3] = 60.; WP[4] = 60.; WP[5] = 45.; WP[6] = 50.; WP[7] = 45.; // khoảng tới dải kế bên trái
  vec3 hsv = rgb2hsv(c); float hue = hsv.x * 360.;
  float dh = 0., ds = 0., dl = 0.;
  for (int i = 0; i < 8; i++) {
    float d = hue - C[i]; d = d - 360. * floor((d + 180.) / 360.); // về khoảng −180..180
    float w = max(0., 1. - abs(d) / (d >= 0. ? WN[i] : WP[i]));
    dh += w * H[i]; ds += w * S[i]; dl += w * L[i];
  }
  float sw = smoothstep(.02, .2, hsv.y);                   // màu càng nhạt càng ít bị đổi
  hsv.x = fract(hsv.x + dh * sw * 30. / 360. + 1.);        // sắc độ: lệch tối đa ±30°
  hsv.y = clamp(hsv.y * (1. + ds * (ds > 0. ? .9 : 1.)), 0., 1.);
  hsv.z = clamp(hsv.z * (1. + dl * .45 * sw * hsv.y), 0., 1.); // độ sáng: chỉ tác động màu có sắc
  return hsv2rgb(hsv);
}
float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
// Chống bạc màu khi đẩy sáng: cắt từng kênh ở 1 (cách cũ) làm kênh lớn dẹt lại → màu ngả trắng, lệch sắc.
// Ở đây chỉ xử lý phần VƯỢT 1: nén cả 3 kênh theo cùng tỉ lệ nên giữ sắc + độ đậm.
// Đậm nhạt một màu trang điểm: t > 0 đậm hơn (tối, giữ sắc) · t < 0 nhạt hơn (pha sáng như phấn)
vec3 shade(vec3 c, float t) { return t >= 0. ? c * (1. - t * .5) : mix(c, 1. - (1. - c) * .45, -t); }
vec3 shoulder(vec3 c) {
  c = max(c, 0.); float m = max(c.r, max(c.g, c.b));
  if (m <= 1.) return c;                                   // trong khoảng hiển thị: giữ nguyên tuyệt đối (ảnh chưa chỉnh không đổi)
  return mix(c / m, vec3(1.), smoothstep(1.15, 2.4, m) * .7); // vượt trần: nén cả 3 kênh cùng tỉ lệ (giữ sắc), vượt nhiều mới chuyển dần về trắng như phim
}
// mặt nạ trang điểm làm mềm: trung bình 2 vòng 8 điểm quanh uv (bán kính r theo cỡ miệng) — dùng cho các thanh Độ toả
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
  if (denoise > 0.) { // Khử noise: trung bình giữ cạnh 12 điểm quanh; nhiễu màu (lốm đốm xanh đỏ) khử mạnh hơn nhiễu sáng để ảnh không bị bệt
    vec3 acc = c; float ws = 1., sg = .03 + .07 * denoise, rr = 1. + denoise * 2.2;
    for (int i = 0; i < 12; i++) { float a = float(i) * .5236; vec2 o = vec2(cos(a), sin(a)) * rr * (mod(float(i), 2.) < .5 ? 1. : .55);
      vec3 q = texture2D(tex, uv + o * px).rgb, d = q - c; float w = exp(-dot(d, d) / (2. * sg * sg)); acc += q * w; ws += w; }
    vec3 N = acc / ws; float lc = luma(c), ln = luma(N);
    c = mix(c - lc, N - ln, min(1., denoise * 1.6)) + mix(lc, ln, min(1., denoise * .9));
  }
  vec4 mbv = texture2D(mB, uv);
  float m = 0.;
  if (useSm > .5) m = skinMask(texture2D(sm, uv).rgb, mbv);
  if (dbg > .5) { gl_FragColor = vec4(vec3(m), 1.); return; }
  if (sharp > 0.) { // làm nét: cộng phần chênh giữa điểm ảnh và 4 điểm xung quanh (ít hơn trên da)
    // làm nét theo độ phân giải (ảnh càng lớn bán kính càng lớn, ~1px ở ảnh 1600 → 2,5px ở ảnh 4000), 8 điểm; mắt, mi, chân mày, môi nét thêm
    float rs = max(1., .6 / (px.y * 1600.)); vec3 b = vec3(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * .7853982; vec2 o = vec2(cos(a), sin(a)) * px; b += texture2D(tex, uv + o * rs).rgb + texture2D(tex, uv + o * rs * .5).rgb; } b *= .5; // 2 vòng → nhân làm nét mượt, sợi mảnh không bị chấm chấm
    float lw = smoothstep(.02, .14, luma(c)) * (1. - smoothstep(.9, 1., luma(c)));         // không làm nét chỗ đen kịt / cháy trắng (tránh viền)
    vec3 dd = c - b / 8.; dd /= 1. + length(dd) * 7.;                                      // nén biên độ: cạnh mạnh (tóc, mi) không bị gai/viền trắng, chi tiết nhỏ vẫn rõ
    c += dd * sharp * 1.9 * lw * (1. - m * min(1., skin * 1.6) * .85 + mbv.b * .6);
  }
  if (useSm > .5) {
    vec3 S = texture2D(sm, uv).rgb;                                         // da đã làm mịn (cỡ vừa)
    // Tách tần số như thợ retouch, theo CỠ KHUÔN MẶT: kết cấu (lỗ chân lông, vân da, lông tơ) = ảnh − bản mờ giữ cạnh ở cỡ ~1% bề rộng mặt;
    // nền da (mảng loang, thâm, đốm) = S, làm mịn ở cỡ lớn hơn nhiều (ảnh thu nhỏ theo mặt). Da mới = nền mịn + kết cấu gốc → mịn đều mà còn nguyên texture.
    vec3 G = c; float gw = 1.;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * .5236; vec2 o = vec2(cos(a), sin(a)) * texR * (mod(float(i), 2.) < .5 ? 1. : .5);
      vec3 s = texture2D(tex, uv + o).rgb; vec3 d = s - c; float w = exp(-dot(d, d) / .08); G += s * w; gw += w; // gần như trung bình thường: hạt kim tuyến, sợi tóc, lông mi lẫn trên da đều nằm trong 'kết cấu' → được giữ nguyên
    }
    vec3 hp = c - G / gw;                                                       // kết cấu da
    vec3 target = S + hp * (.6 + .55 * keep);                                   // Giữ kết cấu: 0 → 60%, mặc định ~80%, 1 → 115% (rõ hơn gốc chút)
    float strand = smoothstep(.1, .22, length(c - S));                       // điểm khác hẳn nền da (sợi tóc, mi, kim tuyến lẫn trên da) → giữ nguyên ảnh gốc, không làm mịn (tránh tóc đứt khúc)
    c = mix(c, target, m * skin * (1. - strand));
    c += hp * skinDet * 1.6 * m * (1. - strand);                                                // Chi tiết da: làm rõ thêm kết cấu (chỉ trên da)
    if (even > 0.) { vec3 L = texture2D(sm3, uv).rgb; c += ((L - luma(L)) - (c - luma(c))) * even * m * .9; } // Đều màu da: kéo màu về mức trung bình vùng rộng, giữ nguyên sáng tối
    float exc = max(0., c.r - c.g - .10); c.r -= exc * redu * m * .75;       // Giảm đỏ (mụn đỏ, da kích ứng)
    c = shoulder(c * (1. + m * glow * .22));                                // Sáng da: nhân sáng (giữ màu da hồng hào), vai mềm chống cháy — không cộng trắng gây bệch
    c *= mix(vec3(1.), vec3(1. + .05 * warm, 1., 1. - .06 * warm), m);      // Ấm da (+) / Lạnh da (−)
  }
  if (useMk > .5) { // trang điểm theo mặt nạ khuôn mặt (mA: R môi · G răng · B lòng trắng mắt · A chân mày; mB: R má · G mí mắt)
    vec4 a = texture2D(mA, uv), b = mbv, aS = a, bL = b;
    // chỉ làm mềm mặt nạ ở gần khuôn mặt (lấy 4 điểm xa thử trước) cho đỡ nặng
    vec2 far = lipR * 5.;
    float near = a.r + a.g + a.b + a.a + b.r + b.g + texture2D(mA, uv + vec2(far.x, 0.)).r + texture2D(mA, uv - vec2(far.x, 0.)).a + texture2D(mB, uv + vec2(0., far.y)).r + texture2D(mB, uv - vec2(0., far.y)).g;
    if (near > .003) { aS = blurM(mA, uv, lipR * 1.8); bL = blurM(mB, uv, lipR * 4.5); }
    if (sculpt > 0.) { // Khối sáng tối: R = vùng bắt sáng (sống mũi, trán, gò má, cằm) · G = vùng tạo khối tối (hõm má, viền hàm)
      vec2 sc = mix(texture2D(mC, uv).rg, blurM(mC, uv, lipR * (2. + 9. * sculptSoft)).rg, min(1., sculptSoft * 1.4)); // Độ toả khối: càng cao càng loang mềm
      float sk = skinMask(c, mbv);                                     // chỉ tô lên DA (không lem ra tóc, nền, môi, mắt) → không còn vệt xám
      float lc = luma(c);
      float hk = sc.r * sk * sculpt * (1. - smoothstep(.8, .98, lc)); c += (1. - c) * hk * .42 + c * hk * .1; // bắt sáng như ánh phấn highlight (nâng rõ vùng trung tính, chỗ đã sáng thì thôi)
      vec3 tan = c * vec3(.8, .69, .6);                                                    // khối tối: như phấn tạo khối nâu ấm (giữ sắc da, không xám)
      c = mix(c, tan, min(1., sc.g * sk * sculpt * 1.05)); c = shoulder(c); }
    float l0 = luma(c), s0 = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float tg = mix(a.g, aS.g, teethSoft) * smoothstep(.40, .62, l0) * (1. - smoothstep(.18, .42, s0)); // răng: chỉ chỗ sáng và ít màu (bỏ khoang miệng, lưỡi)
    c = mix(c, vec3(l0) * vec3(.985, 1., 1.035), tg * teeth * .85);                       // Trắng răng: khử ố vàng (giữ độ sáng)
    c = mix(c, min(vec3(1.), c * 1.2 + .035), tg * teethB * .9);                            // Sáng răng: nâng sáng
    float em = mix(a.b, aS.b, eyeSoft) * eyes * smoothstep(.45, .68, l0) * (1. - smoothstep(.2, .45, s0)); // lòng trắng mắt
    c = mix(c, vec3(min(1., l0 * 1.08 + .08)), em * .8);
    float ar = mix(a.r, aS.r, lipSoft), e = .22 + lipSoft * .3, lmk = smoothstep(.5 - e, .5 + e, ar); // mép môi: sắc (Độ toả 0) → mềm
    // son như thợ retouch: độ sáng mới = độ sáng của màu son × (độ sáng điểm này / độ sáng trung bình của môi)
    // → giữ nguyên vân môi, nếp, khối căng mọng, vệt bóng; chỉ đổi MÀU. Vệt bóng sáng ngả trắng tự nhiên, không bị nhuộm phẳng.
    vec3 lc0 = clamp(shade(lipColor, lipTone), .002, 1.); float Lc = max(.02, luma(lc0));
    float rt = l0 / max(.04, lipL), Lt = min(.97, Lc * pow(rt, .9) + max(0., l0 - lipL) * .12);
    vec3 tone = lc0 * (Lt / Lc); float mx = max(tone.r, max(tone.g, tone.b));
    if (mx > 1.) tone = mix(tone, vec3(Lt), (mx - 1.) / max(mx - Lt, .001));               // vượt trần: bớt bão hoà vừa đủ, giữ đúng độ sáng (không xám, không cháy)
    tone = mix(tone, vec3(Lt), smoothstep(.78, .98, l0) * .55);                                // vệt bóng thật trên môi ngả trắng tự nhiên
    c = mix(c, clamp(tone, 0., 1.), lmk * lips * .9);
    vec3 bw = browColor / max(.04, luma(browColor)) * (.3 + luma(browColor) * .4);              // chân mày: sắc theo màu chọn, màu sáng thì tô nhẹ hơn
    c = mix(c, clamp(shade(c * bw, browTone), 0., 1.), mix(a.a, aS.a, browSoft) * brow * .85);
    float bm = mix(b.r, bL.r * 1.15, blushSoft);                                              // má hồng: Độ toả càng cao càng loang rộng
    vec3 bt = clamp(c * blushColor / max(.08, luma(blushColor)), 0., 1.);                     // nhân màu má (giữ sáng tối của da)
    c = mix(c, mix(c, clamp(shade(bt, blushTone), 0., 1.), .6), clamp(bm, 0., 1.) * blush);
    c = mix(c, shade(c * vec3(.78, .62, .66), lidTone), mix(b.g, bL.g, eyeSoft) * lid * .75);                 // phấn mắt
  }
  vec3 lin = pow(max(c, 0.), vec3(2.2));              // sang ánh sáng tuyến tính để đổi độ sáng đúng như máy ảnh
  lin *= exp2(exposure);
  lin *= vec3(1. + temp * .28, 1. - tint * .12, 1. - temp * .28); // nhiệt màu: + ấm (vàng), − lạnh (xanh)
  lin.rb *= 1. + tint * .06;                                       // sắc: + hồng tím, − xanh lá
  c = pow(shoulder(lin), vec3(1. / 2.2));            // vai mềm giữ sắc thay cho cắt cứng ở 1
  float l = luma(c);
  // vùng sáng / trung tính / tối: đổi độ sáng bằng NHÂN theo tỉ lệ → màu giữ nguyên độ đậm (không bệch khi nâng tối, không xỉn khi hạ sáng)
  float lt = l;
  if (useLocal > .5) lt = mix(l, clamp(luma(texture2D(sm3, uv).rgb) * exp2(exposure / 2.2), 0., 1.), .75); // nền sáng tối vùng rộng (lọc giữ cạnh) → nâng vùng tối / kéo vùng sáng theo CẢ VÙNG, chi tiết nhỏ giữ nguyên
  float g = 1. + highlights * .45 * smoothstep(.5, 1., lt) + shadows * .7 * (1. - smoothstep(0., .55, lt));
  if (mids != 0.) g *= pow(clamp(l, .001, 1.), exp2(-mids * .55)) / max(l, .001) * smoothstep(0., .04, l) + (1. - smoothstep(0., .04, l)); // vùng trung tính: cong gamma, 2 đầu đen/trắng giữ nguyên
  c *= g;
  // tương phản trên ĐỘ SÁNG (không kéo từng kênh về xám): vùng sáng nhân theo tỉ lệ, chỗ rất tối cộng đều để khỏi nhiễu màu
  l = luma(c); float l2 = (l - .5) * (1. + contrast * .85) + .5, wc = smoothstep(.008, .05, l);
  c = mix(c + (l2 - l), c * (l2 / max(l, .001)), wc);
  c = shoulder(c);
  if (useCurve > .5) { c = clamp(c, 0., 1.) * (255. / 256.) + .5 / 256.; c = vec3(texture2D(lut, vec2(c.r, .5)).r, texture2D(lut, vec2(c.g, .5)).g, texture2D(lut, vec2(c.b, .5)).b); } // Đường cong (Curve): bảng tra 256 mức cho từng kênh
  l = luma(c);
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float skn = clamp((c.r - c.g) * 5., 0., 1.) * clamp((c.g - c.b) * 5., 0., 1.) * (1. - smoothstep(.3, .55, c.r - c.b)); // màu da người (cam nhạt)
  c = mix(vec3(l), c, 1. + vib * (1. - (mx - mn)) * (vib > 0. ? 1. - .85 * skn : 1.)); // sống động: tăng màu đang nhạt, da người tăng ít (không đỏ cam)
  float sp = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(luma(c)), c, 1. + sat * (sat > 0. ? 1. - .55 * smoothstep(.25, .8, sp) : 1.)); // bão hoà: màu đã đậm thì tăng ít → không bị gắt, bết màu
  if (useMix > .5) c = mixer(clamp(c, 0., 1.));                     // trộn màu từng dải
  if (useGrade > .5) c = grade(clamp(c, 0., 1.));                   // phối màu 3 vùng
  if (clarity != 0.) { // Rõ nét (Clarity): tăng/giảm tương phản chi tiết vừa, chủ yếu ở vùng trung tính (không cháy vùng sáng, không bết vùng tối)
    vec2 r = px * max(4., 1.6 / max(px.x, px.y) / 400.); float b = 0.;
    for (int i = 0; i < 8; i++) { float t = float(i) * .7854; b += dot(texture2D(tex, uv + vec2(cos(t), sin(t)) * r).rgb, vec3(.299, .587, .114)); }
    float lc = dot(c, vec3(.299, .587, .114)), d = dot(texture2D(tex, uv).rgb, vec3(.299, .587, .114)) - b / 8.;
    c += d * clarity * 1.1 * (1. - abs(lc * 2. - 1.) * .7);
  }
  if (dehaze != 0.) { // Khử mờ: + kéo lớp sương mù (đen sâu hơn, màu đậm hơn) · − thêm sương mờ ảo
    if (dehaze > 0.) { c = (c - .07 * dehaze) / (1. - .09 * dehaze); c = mix(vec3(dot(c, vec3(.299, .587, .114))), c, 1. + .22 * dehaze); }
    else c = mix(c, vec3(.78, .78, .8), -dehaze * .32);
  }
  if (vignette != 0.) { // Viền tối (−: viền sáng) quanh khung, theo tỉ lệ ảnh
    vec2 q = (ouv - .5) * vec2(1., crop.w * px.x / (crop.z * px.y)); float v = smoothstep(.25, .85, length(q) * 1.25);
    c *= 1. - vignette * .62 * v;
  }
  if (grain > 0.) { // Hạt phim: nhiễu sáng-tối mịn (nội suy), đậm ở vùng trung tính như phim thật; cỡ hạt theo điểm ảnh gốc
    vec2 g = vuv / px / (1. + grainSize * 3.); vec2 i0 = floor(g), f = fract(g); f = f * f * (3. - 2. * f);
    float n = mix(mix(fract(sin(dot(i0, vec2(12.9898, 78.233))) * 43758.5453), fract(sin(dot(i0 + vec2(1., 0.), vec2(12.9898, 78.233))) * 43758.5453), f.x),
                  mix(fract(sin(dot(i0 + vec2(0., 1.), vec2(12.9898, 78.233))) * 43758.5453), fract(sin(dot(i0 + vec2(1., 1.), vec2(12.9898, 78.233))) * 43758.5453), f.x), f.y) - .5;
    float lg = dot(c, vec3(.299, .587, .114));
    c += n * grain * .13 * (1. - abs(lg * 2. - 1.) * .6);
  }
  c = clamp(shoulder(c), 0., 1.);
  if (mkOn > .5) { float v = clamp(dot(texture2D(mA, uv), mkView) + dot(texture2D(mB, uv).rg, mkViewB), 0., 1.); c = mix(c, vec3(1., .28, .62), v * .55); } // đang dùng cọ sửa vùng: tô hồng vùng đang được áp
  gl_FragColor = vec4(c, 1.); // chốt cuối giữ sắc
}`;

// mặc định của từng thanh (khớp tên uniform float trong shader chính). keep = Giữ kết cấu mặc định 35%.
export const DEFAULTS = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, temp: 0, tint: 0, sat: 0, vib: 0, sharp: 0, skin: 0, glow: 0, keep: 0.35, even: 0, redu: 0, warm: 0, skinR: 0, lips: 0, teeth: 0, blush: 0, lid: 0, brow: 0, eyes: 0,
  skinDet: 0, sculpt: 0, sculptSoft: 0.5, denoise: 0, // chi tiết da · khối sáng tối · khử noise
  lipTone: 0, blushTone: 0, browTone: 0, lidTone: 0, // Đậm nhạt màu son · má · chân mày · phấn mắt
  mids: 0, teethB: 0, teethSoft: 0.3, eyeSoft: 0.3, browSoft: 0.3, blushSoft: 0.5, // vùng trung tính · răng sáng · các thanh Độ toả
  lipSoft: 0.3, clarity: 0, dehaze: 0, vignette: 0, grain: 0, grainSize: 0.3, // Độ toả son · Chi tiết
  gShX: 0, gShY: 0, gShL: 0, gMiX: 0, gMiY: 0, gMiL: 0, gHiX: 0, gHiY: 0, gHiL: 0, gBal: 0, // Phối màu
  ...Object.fromEntries(['h', 's', 'l'].flatMap((t) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [t + i, 0]))) }; // Trộn màu: h = sắc độ, s = bão hoà, l = độ sáng của 8 dải
const MIX = Object.keys(DEFAULTS).filter((k) => /^[hsl]\d$/.test(k));
const GRADE = Object.keys(DEFAULTS).filter((k) => /^g(Sh|Mi|Hi|Bal)/.test(k));
const MAKEUP = ['lips', 'teeth', 'teethB', 'blush', 'lid', 'brow', 'eyes', 'sculpt'];
const SKINFX = ['skin', 'glow', 'even', 'redu', 'skinDet']; // dương thì cần ảnh làm mịn
const COARSE = { rad: 30, sig: 0.13 };           // bộ lọc cỡ lớn cho Đều màu da

export function createEditor(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return null; // máy không hỗ trợ WebGL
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
  const main = make(FS_MAIN, ['tex', 'sm', 'dsp', 'mA', 'mB', 'sm3', 'px', 'gs', 'useSm', 'useD', 'useMk', 'dbg', 'lipColor', 'uRef', 'useMix', 'useGrade', 'lipR', 'blushColor', 'browColor', 'crop', 'mC', 'lut', 'useCurve', 'useLocal', 'texR', 'lipL', 'mkOn', 'mkView', 'mkViewB', ...Object.keys(DEFAULTS)]);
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
  const tex = mkTex(), smTex = mkTex(), sm3Tex = mkTex(), dspTex = mkTex(), mATex = mkTex(), mBTex = mkTex(), mCTex = mkTex(), lutTex = mkTex();
  for (const t of [mATex, mBTex, mCTex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } // mặt nạ khuôn mặt (khi chưa thấy mặt: trống)
  gl.bindTexture(gl.TEXTURE_2D, dspTex); // bản đồ biến dạng đọc từng ô (NEAREST), nội suy làm trong shader
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fbo = gl.createFramebuffer();
  const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), matchMedia('(pointer: coarse)').matches ? 3072 : 4096);

  let params = { ...DEFAULTS };
  let sw = 1, sh = 1, crop = null, useCurve = false, faceWpx = 0, smDs = 1; // faceWpx = bề rộng mặt lớn nhất (px ảnh gốc) → cỡ làm mịn + cỡ kết cấu da // cỡ ảnh gốc · vùng cắt [x, y, rộng, cao] (0..1, gốc trên trái) · có đường cong
  // cọ sửa vùng trang điểm: mặt nạ gốc (máy dựng) + bản đang dùng (gốc + các nét cọ) — vẽ lại từ gốc khi Hoàn tác
  let mkBase = null, mkCur = null, mkW = 0, mkH = 0, mkStrokes = [], mkStroke = null, mkViewCh = null;
  const MKCH = { lip: [0, 0], teeth: [0, 1], sclera: [0, 2], brow: [0, 3], blush: [1, 0], lid: [1, 1] }; // [mặt nạ A/B, kênh]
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
    const w = sw, h = sh; // làm mịn + px theo ảnh gốc; khung ra (canvas) = vùng cắt
    const needSm = !original && (SKINFX.some((k) => p[k] > 0) || p.warm !== 0);
    if (needSm && smKey !== p.skin) { // làm mịn nền da: có mặt thì làm trên ảnh thu nhỏ sao cho mặt ~450px (mảng loang lớn cũng mịn được, nhẹ máy)
      const ds = faceWpx ? Math.max(1, Math.min(8, Math.round(faceWpx / 450))) : 1, W2 = Math.ceil(w / ds), H2 = Math.ceil(h / ds);
      if (ds !== smDs) { smDs = ds; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, smTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W2, H2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
      const radPx = faceWpx ? (faceWpx / ds) * (0.012 + 0.03 * p.skin) : (3 + 14 * p.skin) * H2 / 1600;
      runSmooth(smTex, radPx * 1600 / H2, 0.06 + 0.11 * p.skin, W2, H2); smKey = p.skin;
    }
    const local = !original && (p.highlights !== 0 || p.shadows !== 0);
    if (((needSm && p.even > 0) || local) && !smDone3) { runSmooth(sm3Tex, COARSE.rad, COARSE.sig, w, h); smDone3 = true; } // cỡ lớn: chỉ cần 1 lần cho mỗi ảnh
    if (dirtyD) uploadD();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(main.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, smTex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, dspTex);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, mATex);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, mBTex);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm3Tex);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, mCTex);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.uniform1i(main.U.mC, 6); gl.uniform1i(main.U.lut, 7);
    const cr = crop || [0, 0, 1, 1]; gl.uniform4f(main.U.crop, cr[0], 1 - cr[1] - cr[3], cr[2], cr[3]); // vùng cắt đổi sang uv GL (y hướng lên)
    gl.uniform1f(main.U.useCurve, !original && useCurve ? 1 : 0);
    gl.uniform1f(main.U.useLocal, local ? 1 : 0);
    const mv = MKCH[mkViewCh]; gl.uniform1f(main.U.mkOn, !original && mv && hasMasks ? 1 : 0);
    gl.uniform4f(main.U.mkView, ...[0, 1, 2, 3].map((i) => (mv && mv[0] === 0 && mv[1] === i ? 1 : 0))); gl.uniform2f(main.U.mkViewB, mv && mv[0] === 1 && mv[1] === 0 ? 1 : 0, mv && mv[0] === 1 && mv[1] === 1 ? 1 : 0);
    gl.uniform1i(main.U.tex, 0); gl.uniform1i(main.U.sm, 1); gl.uniform1i(main.U.dsp, 2); gl.uniform1i(main.U.mA, 3); gl.uniform1i(main.U.mB, 4); gl.uniform1i(main.U.sm3, 5);
    gl.uniform2f(main.U.px, 1 / w, 1 / h);
    const tr = faceWpx ? faceWpx * 0.0045 : Math.max(2, 3.5 * h / 1600); gl.uniform2f(main.U.texR, tr / w, tr / h); // cỡ kết cấu da (px ảnh gốc)
    gl.uniform2f(main.U.gs, gw, gh);
    gl.uniform1f(main.U.useD, !original && (hasWarp || hasAuto) ? 1 : 0);
    gl.uniform1f(main.U.useMk, !original && hasMasks && MAKEUP.some((k) => p[k] > 0) ? 1 : 0);
    gl.uniform3f(main.U.lipColor, lipColor[0], lipColor[1], lipColor[2]);
    gl.uniform2f(main.U.lipR, lipR[0], lipR[1]); gl.uniform1f(main.U.lipL, lipL);
    gl.uniform3f(main.U.blushColor, blushColor[0], blushColor[1], blushColor[2]);
    gl.uniform3f(main.U.browColor, browColor[0], browColor[1], browColor[2]);
    gl.uniform3f(main.U.uRef, skinRef[0], skinRef[1], skinRef[2]);
    gl.uniform1f(main.U.useSm, needSm ? 1 : 0);
    gl.uniform1f(main.U.dbg, dbgMask && needSm ? 1 : 0);
    gl.uniform1f(main.U.useMix, MIX.some((k) => p[k] !== 0) ? 1 : 0);
    gl.uniform1f(main.U.useGrade, GRADE.some((k) => p[k] !== 0) ? 1 : 0); // chưa chỉnh dải nào thì bỏ qua cho nhẹ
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
      smKey = -1; smDone3 = false; schedule(); // ảnh đổi → làm mịn lại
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
        mkBase = [m.A, m.B]; mkCur = [Uint8Array.from(m.A), Uint8Array.from(m.B)]; mkW = m.w; mkH = m.h;
        for (const st of mkStrokes) this._mkReplay(st);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]], [gl.TEXTURE6, mCTex, m.C]]) {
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
      hasAuto = faces.length > 0 && this.fx.buildAuto(faces, autoP, gw, gh, sw, sh, auto);
      if (!hasAuto) auto.fill(0);
      dirtyD = true; schedule();
    },
    setLipColor(rgb) { lipColor = rgb; schedule(); },
    setBlushColor(rgb) { blushColor = rgb; schedule(); },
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
    renderNow() { cancelAnimationFrame(raf); draw(); }, // vẽ ngay (ảnh nhỏ xem trước kiểu màu)
    // ----- Cọ sửa vùng trang điểm: tô thêm / xoá bớt vùng máy nhận (môi, răng, lòng trắng, chân mày, má, phấn mắt) -----
    // nét cọ = [vùng, 'add'|'erase', bán kính theo bề rộng ảnh gốc, x0, y0, x1, y1, …] (0..1 ảnh gốc, gốc trên trái)
    get hasMaskEdit() { return !!mkCur; },
    get mkStrokes() { return mkStrokes; },
    setMkView(ch) { mkViewCh = ch; schedule(); },
    mkBegin(ch, mode, nr) { if (!mkCur || !MKCH[ch]) return; mkStroke = [ch, mode, nr]; },
    mkPoint(nx, ny) {
      if (!mkStroke) return;
      const n = mkStroke.length, R = mkStroke[2];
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
      mkStrokes = list.slice(); if (!mkBase) return;
      mkCur = [Uint8Array.from(mkBase[0]), Uint8Array.from(mkBase[1])];
      for (const st of mkStrokes) this._mkReplay(st);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [unit, t, data] of [[gl.TEXTURE3, mATex, mkCur[0]], [gl.TEXTURE4, mBTex, mkCur[1]]]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mkW, mkH, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); }
      schedule();
    },
    _mkReplay(st) { // vẽ lại một nét đã lưu đúng như lúc tô (cùng khoảng cách chấm)
      let px = st[3], py = st[4]; this._mkDab(st, px, py, false);
      for (let i = 5; i < st.length; i += 2) {
        const nx = st[i], ny = st[i + 1], d = Math.hypot((nx - px) * sw, (ny - py) * sh), k = Math.ceil(d / (st[2] * sw * 0.3));
        for (let j = 1; j <= k; j++) this._mkDab(st, px + (nx - px) * j / k, py + (ny - py) * j / k, false);
        px = nx; py = ny;
      }
    },
    _mkDab(st, nx, ny, up) { // một chấm cọ mềm lên kênh của vùng
      const [md, sv] = st[1].split('|'), add = md === 'add', soft = sv == null ? 1 : +sv; // cọ mềm: phần toả lan ra ngoài vòng cọ (mức 100: rộng gấp đôi) (vòng = chỗ còn ~nửa đậm)
      const [ti, ch] = MKCH[st[0]], a = mkCur[ti], R = Math.max(1.5, st[2] * mkW * (1 + 1.1 * soft * soft)), cx = nx * mkW, cy = ny * mkH;
      // Độ mềm cọ: cọ cứng = lõi đặc gần kín vòng, mép gọn; cọ mềm = đầu cọ Gaussian như cọ mềm Photoshop (đậm ở tâm, toả dần tới mép vòng),
      // lượng sơn mỗi chấm ít đi để tô chồng lên nhau mượt, không thành vệt
      const core = (1 - soft) * 0.9, flow = 0.45 + 0.5 * (1 - soft), kk = 1.5 + 0.5 * soft, e0 = Math.exp(-kk * kk);
      const edge = Math.max(0.5 / R, 1 - core);
      const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(mkW - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(mkH - 1, Math.ceil(cy + R));
      if (x1 < x0 || y1 < y0) return;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const t = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R; if (t >= 1) continue;
        const u = Math.max(0, (t - core) / edge), f = (Math.exp(-u * u * kk * kk) - e0) / (1 - e0) * flow, k = (y * mkW + x) * 4 + ch;
        a[k] = add ? a[k] + (255 - a[k]) * f : a[k] * (1 - f);
      }
      if (!up) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, sub = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) sub.set(a.subarray(((y0 + y) * mkW + x0) * 4, ((y0 + y) * mkW + x1 + 1) * 4), y * w * 4);
      gl.activeTexture(ti ? gl.TEXTURE4 : gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, ti ? mBTex : mATex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, mkH - y0 - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sub);
      schedule();
    },
    toBlob(type = 'image/jpeg', q = 0.93) {
      draw();
      return new Promise((res) => canvas.toBlob(res, type, q));
    },
  };
}
