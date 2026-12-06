// Lõi làm mịn da Studio V11 (Maika Retouch Studio) — chạy client-side trên WebGL2 (RGBA16F) & tương thích fallback WebGL1.
// Kiến trúc 3 tầng giữ nguyên 100% toán học V11 đã chốt:
//   1. Adaptive Skin Mask + Edge-Aware Joint Bilateral Mask Feathering (không Guided Filter, không khóa đa giác mắt/môi cứng).
//   2. Kim tự tháp Song phương Đẳng hướng 4 dải tần số (S0 inline micro 1-1.7px, S1 0°/90°, S2Half ±45° chéo, S3Quarter 0°/90°)
//      + 5-tap Joint Bilateral Upsampling + bảo toàn khối 3D & specular highlight.
//   3. Hoàn thiện & Màu da: Optical Studio Softbox Brightness, Whitening khử vàng, Softness giữ khối, Pinpoint Micro-Pore Sharpness.

export const SKIN_V11_DEFAULTS = {
  // Làm mịn đa tầng (mặc định skSmooth = 0 để ảnh vừa mở giữ nguyên 100% ảnh gốc; các thanh cấu hình đặt sẵn Điểm ngọt V11)
  skSmooth: 0,
  skFine: 0, // mặc định 0 (giữa thanh); 14/12/2 chỉ là khuyến nghị (SWEET_SPOT), áp khi bật mịn da
  skMed: 0,
  skLarge: 0,
  skThr: 40,
  skSize: 0,
  // Vùng chọn da
  skFeath: 100,
  skOpac: 58,
  skFuzz: 100,
  // Hoàn thiện & Màu da
  skUseMask: 90,
  skSharp: 0,
  skSoft: 0,
  skWarm: 0,
  skTint: 0,
  skBright: 0,
  skWhite: 0,
  skCont: 0,
};

export const SKIN_V11_SWEET_SPOT = {
  skSmooth: 100,
  skFine: 14,
  skMed: 12,
  skLarge: 2,
  skThr: 40,
  skSize: 0,
  skFeath: 100,
  skOpac: 58,
  skFuzz: 100,
  skUseMask: 90,
  skSharp: 40,
  skSoft: 6,
  skWarm: 0,
  skTint: 0,
  skBright: 0,
  skWhite: 0,
  skCont: 0,
};

export const SKIN_V11_PRESETS = {
  sweet: {
    label: 'Điểm ngọt V11',
    ...SKIN_V11_SWEET_SPOT,
  },
  natural: {
    label: 'Mịn nhẹ',
    ...SKIN_V11_SWEET_SPOT,
    skFine: 9,
    skMed: 10,
    skLarge: 8,
    skSmooth: 85,
    skOpac: 52,
    skSharp: 28,
    skSoft: 4,
  },
  beauty: {
    label: 'Beauty Studio',
    ...SKIN_V11_SWEET_SPOT,
    skFine: 16,
    skMed: 18,
    skLarge: 15,
    skSmooth: 100,
    skOpac: 78,
    skUseMask: 95,
    skSharp: 35,
    skSoft: 8,
    skWarm: 2,
    skTint: 1,
    skBright: 4,
    skWhite: 15,
    skCont: 2,
  },
  highkey: {
    label: 'Trắng High-Key',
    ...SKIN_V11_SWEET_SPOT,
    skOpac: 65,
    skUseMask: 95,
    skSharp: 28,
    skSoft: 8,
    skWarm: -1,
    skTint: 1,
    skBright: 10,
    skWhite: 40,
    skCont: -1,
  },
};

export const SKIN_V11_KEYS = Object.keys(SKIN_V11_DEFAULTS);

export const DEFAULT_MASK_CFG = {
  auto: true,
  hue: 26,
  sat: 39,
  lum: 54,
  lat: 85,
};

export function isSkinV11Active(p) {
  return (
    (p.skSmooth || 0) > 0 ||
    (p.skSharp || 0) > 0 ||
    (p.skSoft || 0) > 0 ||
    (p.skWarm || 0) !== 0 ||
    (p.skTint || 0) !== 0 ||
    (p.skBright || 0) !== 0 ||
    (p.skWhite || 0) > 0 ||
    (p.skCont || 0) !== 0
  );
}

const QUAD_VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() {
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const SKIN_MASK_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uOrigRgb;
uniform int uAutoMask;

uniform vec3 uAutoMeanYcc;
uniform vec3 uAutoSpread;

uniform float uTargetHue;
uniform float uTargetSat;
uniform float uTargetLum;
uniform float uLatitude;
uniform float uFuzziness;
uniform float uMaskOff;

vec3 rgbToHslSkin(vec3 c) {
  float maxC = max(max(c.r, c.g), c.b);
  float minC = min(min(c.r, c.g), c.b);
  float d = maxC - minC;
  float h = 0.0;
  if (d > 1e-5) {
    if (maxC == c.r) {
      h = mod((c.g - c.b) / d, 6.0);
    } else if (maxC == c.g) {
      h = (c.b - c.r) / d + 2.0;
    } else {
      h = (c.r - c.g) / d + 4.0;
    }
    h *= 60.0;
    if (h < 0.0) h += 360.0;
  }
  float sat = maxC > 1e-5 ? (d / maxC) : 0.0;
  float lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return vec3(h, sat, lum);
}

void main() {
  vec3 rgb = texture2D(uOrigRgb, vUv).rgb;
  vec3 hsl = rgbToHslSkin(rgb);
  float h = hsl.x;
  float s = hsl.y;
  float l = hsl.z;

  float cb = -0.168736 * rgb.r - 0.331264 * rgb.g + 0.500000 * rgb.b + 0.5;
  float cr =  0.500000 * rgb.r - 0.418688 * rgb.g - 0.081312 * rgb.b + 0.5;
  float warmthDiff = cr - cb;

  float fuzz = 0.16 + uFuzziness * 0.84;
  float edge0 = max(0.32, 1.02 - fuzz * 0.42);
  float edge1 = 1.24 + fuzz * 0.78;

  float mask = 0.0;

  if (uAutoMask == 1) {
    float lat = 0.45 + uLatitude * 1.35;
    float dY  = (l  - uAutoMeanYcc.x) / (uAutoSpread.x * lat);
    float dCb = (cb - uAutoMeanYcc.y) / (uAutoSpread.y * lat);
    float dCr = (cr - uAutoMeanYcc.z) / (uAutoSpread.z * lat);

    float dist = sqrt(dCb * dCb * 0.90 + dCr * dCr * 0.90 + dY * dY * 0.16);
    float locusMask = 1.0 - smoothstep(edge0, edge1, dist);

    float scleraGuard = smoothstep(0.014, 0.038, warmthDiff);
    float redClothGuard = 1.0 - smoothstep(0.68, 0.84, s) * smoothstep(0.66, 0.73, cr);
    mask = locusMask * scleraGuard * redClothGuard;
  } else {
    float lat = 0.30 + uLatitude * 1.40;
    float tolH = 16.0 + lat * 24.0;
    float tolS = 0.18 + lat * 0.30;
    float tolL = 0.28 + lat * 0.42;

    float dh = abs(h - uTargetHue);
    dh = min(dh, 360.0 - dh);
    float ds = abs(s - uTargetSat);
    float dl = abs(l - uTargetLum);

    float chromaConf = smoothstep(0.02, 0.08, s);
    float normH = (dh / tolH) * mix(0.25, 1.0, chromaConf);
    float normS = ds / tolS;
    float normL = dl / tolL;

    float dist = sqrt(normH * normH * 1.1 + normS * normS * 1.0 + normL * normL * 0.55);
    float scleraGuard = smoothstep(0.010, 0.028, warmthDiff);
    mask = (1.0 - smoothstep(edge0, edge1, dist)) * scleraGuard;
  }

  float darkGuard = smoothstep(0.06, 0.20, l);
  mask = clamp(mask * darkGuard, 0.0, 1.0);
  if (uMaskOff > 0.5) mask = 1.0; // tắt "Dùng vùng chọn": áp dụng lên toàn ảnh

  gl_FragColor = vec4(mask, mask, mask, 1.0);
}
`;

// Edge-Aware Joint Bilateral Mask Feathering (1px bám sát viền mi/mắt/tóc, không quầng tối)
const MASK_BLUR_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uOrigRgb;
uniform vec2 uDir;
uniform int uRadius;
uniform float uSigmaL;
uniform float uSigmaC;
uniform int uFinalPass;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

void main() {
  float m = texture2D(uTex, vUv).r;
  vec3 cRgb = texture2D(uOrigRgb, vUv).rgb;

  if (uRadius > 0) {
    float sum = m;
    float wSum = 1.0;
    float rf = float(uRadius);
    float spSigma2 = 2.0 * max(1.0, rf * rf) * 0.42;
    float invSigL = 1.0 / max(uSigmaL, 1e-4);
    float invSigC = 1.0 / max(uSigmaC, 1e-4);

    for (int i = -14; i <= 14; i++) {
      if (i == 0 || i < -uRadius || i > uRadius) continue;
      float fi = float(i);
      vec2 uv = vUv + fi * uDir;
      float nm = texture2D(uTex, uv).r;
      vec3 nRgb = texture2D(uOrigRgb, uv).rgb;

      vec3 diff = nRgb - cRgb;
      float dL = dot(diff, LUMA);
      float dC = length(diff - vec3(dL));

      float rL = dL * invSigL;
      float rC = dC * invSigC;
      float wEdge = exp(-0.85 * (rL * rL + rC * rC));
      float wSpatial = exp(-(fi * fi) / spSigma2);
      float w = wSpatial * wEdge;

      sum += nm * w;
      wSum += w;
    }
    m = sum / max(wSum, 1e-5);
  }

  if (uFinalPass == 1) {
    float y  =  0.299000 * cRgb.r + 0.587000 * cRgb.g + 0.114000 * cRgb.b;
    float cb = -0.168736 * cRgb.r - 0.331264 * cRgb.g + 0.500000 * cRgb.b + 0.5;
    float cr =  0.500000 * cRgb.r - 0.418688 * cRgb.g - 0.081312 * cRgb.b + 0.5;
    float maxC = max(max(cRgb.r, cRgb.g), cRgb.b);
    float minC = min(min(cRgb.r, cRgb.g), cRgb.b);
    float sat = maxC > 1e-5 ? (maxC - minC) / maxC : 0.0;

    float brightNeutral = smoothstep(0.24, 0.44, y)
      * (1.0 - smoothstep(0.014, 0.038, cr - cb))
      * (1.0 - smoothstep(0.07, 0.16, sat));
    m *= (1.0 - brightNeutral);
  }

  m = clamp(m, 0.0, 1.0);
  gl_FragColor = vec4(m, m, m, 1.0);
}
`;

// Lọc Song phương Đẳng hướng 1D tách trục (hỗ trợ cả 0°/90° và chéo ±45° chống răng cưa viền hàm)
const BILATERAL_1D_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uOrig;
uniform vec2 uDir;
uniform int uRadius;
uniform float uSigmaL;
uniform float uSigmaC;
uniform float uOrigLock;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

void main() {
  vec3 c = texture2D(uTex, vUv).rgb;
  vec3 o = texture2D(uOrig, vUv).rgb;

  vec3 sum = c;
  float wSum = 1.0;
  float rf = float(uRadius);
  float spSigma2 = 2.0 * max(1.0, rf * rf) * 0.36;
  float invSigL = 1.0 / max(uSigmaL, 1e-4);
  float invSigC = 1.0 / max(uSigmaC, 1e-4);

  for (int i = -14; i <= 14; i++) {
    if (i == 0 || i < -uRadius || i > uRadius) continue;
    float fi = float(i);
    vec2 uv = vUv + fi * uDir;
    vec3 n = texture2D(uTex, uv).rgb;

    vec3 dCur = n - c;
    float dL = dot(dCur, LUMA);
    float dC = length(dCur - vec3(dL));

    float rL = abs(dL) * invSigL;
    float rC = dC * invSigC;

    if (uOrigLock > 0.001) {
      vec3 on = texture2D(uOrig, uv).rgb;
      vec3 dOrg = on - o;
      float dOL = dot(dOrg, LUMA);
      float dOC = length(dOrg - vec3(dOL));
      rL = max(rL, abs(dOL) * uOrigLock * invSigL);
      rC = max(rC, dOC * uOrigLock * invSigC);
    }

    float r2 = rL * rL + rC * rC;
    float wRange = exp(-0.68 * r2 * (1.0 + 0.18 * r2));
    float wSpatial = exp(-(fi * fi) / spSigma2);
    float w = wSpatial * wRange;

    sum += n * w;
    wSum += w;
  }

  gl_FragColor = vec4(sum / wSum, 1.0);
}
`;

// Tầng ghép 4 dải tần số V11 (D_micro + D_fine + D_med + D_large) giữ hạt da thật 1-1.7px
const SMOOTH_COMPOSE_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uOrigRgb;
uniform sampler2D uS1;
uniform sampler2D uS2Half;
uniform sampler2D uS3Quarter;
uniform sampler2D uMaskTex;
uniform vec2 uMicroStep;
uniform vec2 uHalfTexel;
uniform vec2 uQuarterTexel;

uniform float uFine;
uniform float uMedium;
uniform float uLarge;
uniform float uSmoothing;
uniform float uMaskOpacity;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float safeTanh(float x) {
  float c = clamp(x, -10.0, 10.0);
  float e2 = exp(2.0 * c);
  return (e2 - 1.0) / (e2 + 1.0);
}

float bandWeight(float paramNorm, float atMidSmooth, float atMaxSmooth, float maxBoost) {
  if (paramNorm <= 0.0) {
    return 1.0 + (-paramNorm) * maxBoost;
  }
  float atten = paramNorm <= 0.5
    ? mix(0.0, atMidSmooth, paramNorm * 2.0)
    : mix(atMidSmooth, atMaxSmooth, (paramNorm - 0.5) * 2.0);
  return 1.0 - atten;
}

vec3 adjustLumaChroma(vec3 band, float wY, float wC) {
  float y = dot(band, LUMA);
  vec3 c = band - vec3(y);
  return vec3(y * wY) + c * wC;
}

vec3 computeS0(vec3 center) {
  vec2 d = uMicroStep;
  return (
    texture2D(uOrigRgb, vUv + vec2(-d.x, -d.y)).rgb +
    texture2D(uOrigRgb, vUv + vec2( 0.0, -d.y)).rgb * 2.0 +
    texture2D(uOrigRgb, vUv + vec2( d.x, -d.y)).rgb +
    texture2D(uOrigRgb, vUv + vec2(-d.x,  0.0)).rgb * 2.0 +
    center * 4.0 +
    texture2D(uOrigRgb, vUv + vec2( d.x,  0.0)).rgb * 2.0 +
    texture2D(uOrigRgb, vUv + vec2(-d.x,  d.y)).rgb +
    texture2D(uOrigRgb, vUv + vec2( 0.0,  d.y)).rgb * 2.0 +
    texture2D(uOrigRgb, vUv + vec2( d.x,  d.y)).rgb
  ) / 16.0;
}

vec3 sampleJoint(sampler2D lowTex, vec2 d, vec3 guide) {
  vec3 s0 = texture2D(lowTex, vUv).rgb;
  vec3 s1 = texture2D(lowTex, vUv + vec2( d.x, 0.0)).rgb;
  vec3 s2 = texture2D(lowTex, vUv + vec2(-d.x, 0.0)).rgb;
  vec3 s3 = texture2D(lowTex, vUv + vec2(0.0,  d.y)).rgb;
  vec3 s4 = texture2D(lowTex, vUv + vec2(0.0, -d.y)).rgb;

  float gL = dot(guide, LUMA);
  float invSig2 = 1.0 / (0.09 * 0.09);
  float d0 = dot(s0, LUMA) - gL;
  float d1 = dot(s1, LUMA) - gL;
  float d2 = dot(s2, LUMA) - gL;
  float d3 = dot(s3, LUMA) - gL;
  float d4 = dot(s4, LUMA) - gL;
  float w0 = exp(-d0 * d0 * invSig2) * 2.0;
  float w1 = exp(-d1 * d1 * invSig2);
  float w2 = exp(-d2 * d2 * invSig2);
  float w3 = exp(-d3 * d3 * invSig2);
  float w4 = exp(-d4 * d4 * invSig2);

  float wSum = w0 + w1 + w2 + w3 + w4;
  return wSum > 1e-4 ? (s0 * w0 + s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4) / wSum : guide;
}

void main() {
  vec3 I = texture2D(uOrigRgb, vUv).rgb;
  float rawMask = texture2D(uMaskTex, vUv).r;
  float skinMask = clamp(rawMask * uMaskOpacity, 0.0, 1.0);

  vec3 smoothedRgb = I;

  if (uSmoothing > 0.001 && skinMask > 0.001) {
    vec3 S0 = computeS0(I);
    vec3 S1 = texture2D(uS1, vUv).rgb;
    vec3 S2 = sampleJoint(uS2Half, uHalfTexel, S1);
    vec3 S3 = sampleJoint(uS3Quarter, uQuarterTexel, S2);

    vec3 D_micro = I  - S0;
    vec3 D_fine  = S0 - S1;
    vec3 D_med   = S1 - S2;
    vec3 D_large = S2 - S3;

    float microY = dot(D_micro, LUMA);
    vec3 microC = D_micro - vec3(microY);
    float wMicroC = bandWeight(uFine, 0.90, 0.98, 0.25);
    vec3 recMicro;
    if (uFine <= 0.0) {
      recMicro = vec3(microY * (1.0 + (-uFine) * 0.50)) + microC * wMicroC;
    } else {
      float asymPit = microY < 0.0 ? mix(1.0, 0.62, uFine) : 1.0;
      float cleanMicroY = 0.038 * safeTanh((microY * asymPit) / 0.038);
      float wMicroY = mix(1.0, 0.56, uFine);
      recMicro = vec3(cleanMicroY * wMicroY) + microC * wMicroC;
    }

    float wFineY  = bandWeight(uFine,   0.70, 0.93, 0.45);
    float wFineC  = bandWeight(uFine,   0.90, 0.98, 0.30);

    float wMedY   = bandWeight(uMedium, 0.78, 0.95, 0.40);
    float wMedC   = bandWeight(uMedium, 0.90, 0.98, 0.30);

    float largeYVal = dot(D_large, LUMA);
    float contourKeep = smoothstep(0.042, 0.115, abs(largeYVal)) * 0.72;
    float wLargeYRaw = bandWeight(uLarge, 0.56, 0.86, 0.30);
    float wLargeY = uLarge > 0.0 ? mix(wLargeYRaw, 1.0, contourKeep) : wLargeYRaw;
    float wLargeC = bandWeight(uLarge, 0.82, 0.96, 0.25);

    // Trả lại VÂN LỖ CHÂN LÔNG (6.12): da đẹp = tông đều (bỏ vết đỏ, loang màu ở kênh màu) nhưng còn vân li ti ở kênh sáng.
    // Phần sáng của dải mịn bị bớt đi được trả lại một phần, chỉ với biên độ nhỏ (tanh kẹp ±0.03): vân lỗ chân lông quay lại,
    // còn nốt mụn / chỗ lồi lõm biên độ lớn thì KHÔNG được trả (vẫn do thanh mịn và công cụ xoá khuyết điểm lo).
    float fineYv = dot(D_fine, LUMA);
    float poreBack = 0.034 * safeTanh(fineYv / 0.034) * (1.0 - wFineY) * 0.62;
    vec3 rec = S3
      + adjustLumaChroma(D_large, wLargeY, wLargeC)
      + adjustLumaChroma(D_med,   wMedY,   wMedC)
      + adjustLumaChroma(D_fine,  wFineY,  wFineC) + vec3(poreBack)
      + recMicro;

    float s2Y  = dot(S2, LUMA);
    float recY = dot(rec, LUMA);
    float lostHi = max(0.0, s2Y - recY);
    float hiPlane = smoothstep(0.56, 0.86, s2Y);
    rec += vec3(lostHi * hiPlane * 0.55);

    rec = clamp(rec, 0.0, 1.0);
    smoothedRgb = mix(I, rec, skinMask * uSmoothing);
  }

  gl_FragColor = vec4(smoothedRgb, skinMask);
}
`;

// Tầng Hoàn thiện & Màu da V11: Optical Porcelain Brightness + Whitening + Softness + Pinpoint Micro-Pore Sharpness
// Ghi vec4(finalRgb, skinMask) vào FBO đầu ra để shader chính của Miracle Glow đọc trực tiếp trong 1 texture lookup.
const FINAL_ENHANCE_FRAG = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uSmoothedTex;
uniform sampler2D uS3Quarter;
uniform sampler2D uRawMaskTex;
uniform vec2 uTexel;
uniform float uUsmStep;

uniform float uUseMask;
uniform float uSharpness;
uniform float uSoftness;
uniform float uWarmth;
uniform float uTint;
uniform float uBrightness;
uniform float uWhitening;
uniform float uContrast;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float safeTanh(float x) {
  float c = clamp(x, -10.0, 10.0);
  float e2 = exp(2.0 * c);
  return (e2 - 1.0) / (e2 + 1.0);
}

vec3 rgbToYcbcr(vec3 c) {
  float y  =  0.299000 * c.r + 0.587000 * c.g + 0.114000 * c.b;
  float cb = -0.168736 * c.r - 0.331264 * c.g + 0.500000 * c.b + 0.5;
  float cr =  0.500000 * c.r - 0.418688 * c.g - 0.081312 * c.b + 0.5;
  return vec3(y, cb, cr);
}

vec3 ycbcrToRgb(vec3 ycc) {
  float y  = ycc.x;
  float cb = ycc.y - 0.5;
  float cr = ycc.z - 0.5;
  float r = y + 1.402000 * cr;
  float g = y - 0.344136 * cb - 0.714136 * cr;
  float b = y + 1.772000 * cb;
  return clamp(vec3(r, g, b), 0.0, 1.0);
}

vec3 applyToneGrade(vec3 c) {
  vec3 res = c;

  if (uBrightness > 0.0) {
    float lum = dot(res, LUMA);
    float blackAnchor = smoothstep(0.02, 0.22, lum);
    float lift = uBrightness * 0.60 * blackAnchor;
    res = res + (1.0 - res) * lift;
  } else if (uBrightness < 0.0) {
    float lum = dot(res, LUMA);
    float drop = -uBrightness * 0.48;
    res = res * (1.0 - drop * smoothstep(0.0, 0.35, lum));
  }

  if (uWhitening > 0.001) {
    vec3 wYcc = rgbToYcbcr(res);
    float yellowExcess = max(0.0, 0.495 - wYcc.y);
    wYcc.y += yellowExcess * (uWhitening * 0.52);
    float redExcess = max(0.0, wYcc.z - 0.535);
    wYcc.z -= redExcess * (uWhitening * 0.24);
    res = ycbcrToRgb(wYcc);

    float wLum = dot(res, LUMA);
    float wAnchor = smoothstep(0.05, 0.28, wLum);
    float midWeight = 1.0 - smoothstep(0.75, 0.98, wLum) * 0.45;
    vec3 ivoryTarget = vec3(1.0, 0.990, 0.994);
    res = mix(res, ivoryTarget, uWhitening * 0.36 * wAnchor * midWeight);
  }

  if (abs(uContrast) > 0.001 || abs(uWarmth) > 0.001 || abs(uTint) > 0.001) {
    vec3 ycc = rgbToYcbcr(res);
    float y = ycc.x;
    if (abs(uContrast) > 0.001) {
      float cf = uContrast * 0.42;
      float sCurve = y * y * (3.0 - 2.0 * y);
      y = mix(y, sCurve, cf);
    }
    ycc.x = clamp(y, 0.0, 1.0);
    ycc.z += uWarmth * 0.026 + uTint * 0.020;
    ycc.y -= uWarmth * 0.022 - uTint * 0.016;
    res = ycbcrToRgb(ycc);
  }

  return clamp(res, 0.0, 1.0);
}

void main() {
  vec4 smSample = texture2D(uSmoothedTex, vUv);
  vec3 smoothedRgb = smSample.rgb;
  float skinMask = smSample.a;
  float rawMask = clamp(texture2D(uRawMaskTex, vUv).r, 0.0, 1.0);

  vec3 finalRgb = smoothedRgb;
  bool hasEnh = uSharpness > 0.001 || uSoftness > 0.001 || abs(uWarmth) > 0.001 || abs(uTint) > 0.001 || abs(uBrightness) > 0.001 || uWhitening > 0.001 || abs(uContrast) > 0.001;

  float enhMask = mix(1.0, rawMask, uUseMask);
  if (hasEnh && enhMask > 0.001) {
    vec3 enhRgb = applyToneGrade(smoothedRgb);

    if (uSoftness > 0.001) {
      vec3 s3Matched = applyToneGrade(texture2D(uS3Quarter, vUv).rgb);
      float curL = dot(enhRgb, LUMA);
      float hiWeight = smoothstep(0.25, 0.80, curL);
      float softBlend = min(1.0, uSoftness * 0.42 * mix(0.28, 1.0, hiWeight)); // thanh tới 100 (uSoftness 2.5)
      enhRgb = mix(enhRgb, s3Matched, softBlend);
    }

    if (uSharpness > 0.001) {
      vec2 s = uTexel * uUsmStep;
      vec3 blur = (
        texture2D(uSmoothedTex, vUv + vec2(-s.x, -s.y)).rgb +
        texture2D(uSmoothedTex, vUv + vec2( 0.0, -s.y)).rgb * 2.0 +
        texture2D(uSmoothedTex, vUv + vec2( s.x, -s.y)).rgb +
        texture2D(uSmoothedTex, vUv + vec2(-s.x,  0.0)).rgb * 2.0 +
        smoothedRgb * 4.0 +
        texture2D(uSmoothedTex, vUv + vec2( s.x,  0.0)).rgb * 2.0 +
        texture2D(uSmoothedTex, vUv + vec2(-s.x,  s.y)).rgb +
        texture2D(uSmoothedTex, vUv + vec2( 0.0,  s.y)).rgb * 2.0 +
        texture2D(uSmoothedTex, vUv + vec2( s.x,  s.y)).rgb
      ) / 16.0;

      float rawDetail = dot(smoothedRgb - blur, LUMA);
      float gated = sign(rawDetail) * max(0.0, abs(rawDetail) - 0.0012);
      float shaped = gated < 0.0 ? gated * 0.76 : gated;
      float cleanDetail = 0.048 * safeTanh(shaped / 0.048);
      float curL = dot(enhRgb, LUMA);
      float hiSafe = 1.0 - smoothstep(0.86, 0.99, curL);
      enhRgb = clamp(enhRgb + vec3(cleanDetail * (uSharpness * 1.48) * hiSafe), 0.0, 1.0);
    }

    finalRgb = mix(finalRgb, enhRgb, enhMask);
  }

  gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), skinMask);
}
`;

export function createSkinV11(gl, isWebGL2, quadBuf) {
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('SkinV11 shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  };
  const makeProg = (fsSrc) => {
    const vs = compile(gl.VERTEX_SHADER, QUAD_VERT);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('SkinV11 link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    const U = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      U[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, U };
  };

  const progs = {
    skinMask: makeProg(SKIN_MASK_FRAG),
    maskBlur: makeProg(MASK_BLUR_FRAG),
    bilateral1D: makeProg(BILATERAL_1D_FRAG),
    smoothCompose: makeProg(SMOOTH_COMPOSE_FRAG),
    finalEnhance: makeProg(FINAL_ENHANCE_FRAG),
  };
  if (Object.values(progs).some((x) => !x)) return null;

  // Chọn độ chính xác FBO cao nhất máy hỗ trợ: ưu tiên 16-bit Half-Float (chống banding tuyệt đối trên ảnh 24-40MP), fallback RGBA8.
  let colorFmt = { internal: gl.RGBA, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
  const testFboFmt = (internal, format, type) => {
    const f = gl.createFramebuffer();
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, format, type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteTexture(t);
    gl.deleteFramebuffer(f);
    return ok;
  };

  if (isWebGL2) {
    if (gl.getExtension('EXT_color_buffer_float') && testFboFmt(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)) {
      colorFmt = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
    } else if (gl.getExtension('EXT_color_buffer_half_float') && testFboFmt(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)) {
      colorFmt = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
    }
  } else {
    const hf = gl.getExtension('OES_texture_half_float');
    const hfl = gl.getExtension('OES_texture_half_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
    if (hf && hfl && testFboFmt(gl.RGBA, gl.RGBA, hf.HALF_FLOAT_OES)) {
      colorFmt = { internal: gl.RGBA, format: gl.RGBA, type: hf.HALF_FLOAT_OES };
    }
  }

  const maskFmt =
    isWebGL2 && testFboFmt(gl.R8, gl.RED, gl.UNSIGNED_BYTE)
      ? { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE }
      : { internal: gl.RGBA, format: gl.RGBA, type: gl.UNSIGNED_BYTE };

  let width = 0;
  let height = 0;
  let srcTex = null;
  let samplerPixels = null;
  let samplerW = 0;
  let samplerH = 0;

  let autoMeanYcc = [0.58, 0.44, 0.57];
  let autoSpread = [0.36, 0.085, 0.088];
  let maskCfg = { ...DEFAULT_MASK_CFG };

  const FULL_BOX = [0, 0, 1, 1];
  const boxIsFull = (b) => !b || (b[0] <= 0.002 && b[1] <= 0.002 && b[2] >= 0.998 && b[3] >= 0.998);
  const boxCover = (h, n) => !!h && h[0] <= n[0] + 0.0005 && h[1] <= n[1] + 0.0005 && h[2] >= n[2] - 0.0005 && h[3] >= n[3] - 0.0005;
  const padBox = (b, pad) => [Math.max(0, b[0] - pad), Math.max(0, b[1] - pad), Math.min(1, b[2] + pad), Math.min(1, b[3] + pad)];
  const mkPool = () => ({ fbos: null, w: 0, h: 0, maskSig: '', pyrSig: '', smoothSig: '', enhanceSig: '', maskBox: null, pyrBox: null, smoothBox: null, enhanceBox: null });
  const fullPool = mkPool();
  const intPool = mkPool();
  let sourceVer = 0, healVer = 0; // healVer: ảnh bị xoá khuyết điểm (đổi vài vùng nhỏ) → chỉ tính lại lớp mịn, giữ mặt nạ da

  const makeFbo = (w, h, fmt) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internal, w, h, 0, fmt.format, fmt.type, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  };

  const disposePool = (pool) => {
    if (!pool.fbos) return;
    for (const f of Object.values(pool.fbos)) {
      if (!f) continue;
      gl.deleteTexture(f.tex);
      gl.deleteFramebuffer(f.fbo);
    }
    pool.fbos = null;
    pool.w = 0;
    pool.h = 0;
    pool.maskSig = pool.pyrSig = pool.smoothSig = pool.enhanceSig = '';
    pool.maskBox = pool.pyrBox = pool.smoothBox = pool.enhanceBox = null;
  };

  const clearPoolSigs = (all = true) => {
    for (const pool of [fullPool, intPool]) {
      pool.maskSig = '';
      pool.maskBox = null;
      if (all) { pool.pyrSig = ''; pool.pyrBox = null; }
      pool.smoothSig = '';
      pool.smoothBox = null;
      pool.enhanceSig = '';
      pool.enhanceBox = null;
    }
  };

  const ensurePool = (pool, w, h, needPyr) => {
    if (pool.fbos && pool.w === w && pool.h === h) {
      if (needPyr && !pool.fbos.s1) {
        const w2 = Math.max(1, Math.round(w / 2));
        const h2 = Math.max(1, Math.round(h / 2));
        const w4 = Math.max(1, Math.round(w / 4));
        const h4 = Math.max(1, Math.round(h / 4));
        pool.fbos.s1 = makeFbo(w, h, colorFmt);
        pool.fbos.tempHalf = makeFbo(w2, h2, colorFmt);
        pool.fbos.s2Half = makeFbo(w2, h2, colorFmt);
        pool.fbos.tempQuarter = makeFbo(w4, h4, colorFmt);
        pool.fbos.s3Quarter = makeFbo(w4, h4, colorFmt);
      }
      return;
    }
    disposePool(pool);
    const w2 = Math.max(1, Math.round(w / 2));
    const h2 = Math.max(1, Math.round(h / 2));
    const w4 = Math.max(1, Math.round(w / 4));
    const h4 = Math.max(1, Math.round(h / 4));
    pool.fbos = {
      maskA: makeFbo(w, h, maskFmt),
      maskB: makeFbo(w, h, maskFmt),
      temp: makeFbo(w, h, colorFmt),
      out: makeFbo(w, h, colorFmt),
      s1: needPyr ? makeFbo(w, h, colorFmt) : null,
      tempHalf: needPyr ? makeFbo(w2, h2, colorFmt) : null,
      s2Half: needPyr ? makeFbo(w2, h2, colorFmt) : null,
      tempQuarter: needPyr ? makeFbo(w4, h4, colorFmt) : null,
      s3Quarter: needPyr ? makeFbo(w4, h4, colorFmt) : null,
    };
    pool.w = w;
    pool.h = h;
    pool.maskSig = pool.pyrSig = pool.smoothSig = pool.enhanceSig = '';
  };

  const bindTex = (unit, tex, loc) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  };

  const drawPass = (progObj, targetFbo, setup, scissorBox = null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo.fbo);
    gl.viewport(0, 0, targetFbo.w, targetFbo.h);
    if (scissorBox && !boxIsFull(scissorBox)) {
      const sx = Math.max(0, Math.floor(scissorBox[0] * targetFbo.w) - 1);
      const sy = Math.max(0, Math.floor(scissorBox[1] * targetFbo.h) - 1);
      const ex = Math.min(targetFbo.w, Math.ceil(scissorBox[2] * targetFbo.w) + 1);
      const ey = Math.min(targetFbo.h, Math.ceil(scissorBox[3] * targetFbo.h) + 1);
      if (ex <= sx || ey <= sy) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(sx, sy, ex - sx, ey - sy);
    } else {
      gl.disable(gl.SCISSOR_TEST);
    }
    gl.useProgram(progObj.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    setup(progObj.U);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const analyzePhotoSkinStats = () => {
    if (!samplerPixels) return;
    const data = samplerPixels;
    let sumY = 0, sumCb = 0, sumCr = 0;
    let sumY2 = 0, sumCb2 = 0, sumCr2 = 0;
    let sumR = 0, sumG = 0, sumB = 0;
    let count = 0;

    for (let i = 0; i < data.length; i += 8) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 1e-5 ? (maxC - minC) / maxC : 0;

      const y  =  0.299000 * r + 0.587000 * g + 0.114000 * b;
      const cb = -0.168736 * r - 0.331264 * g + 0.500000 * b + 0.5;
      const cr =  0.500000 * r - 0.418688 * g - 0.081312 * b + 0.5;

      if (
        y > 0.16 && y < 0.94 &&
        cb > 0.33 && cb < 0.505 &&
        cr > 0.515 && cr < 0.675 &&
        cr - cb > 0.025 &&
        sat > 0.06 && sat < 0.66
      ) {
        sumY += y; sumCb += cb; sumCr += cr;
        sumY2 += y * y; sumCb2 += cb * cb; sumCr2 += cr * cr;
        sumR += r; sumG += g; sumB += b;
        count++;
      }
    }

    if (count < 30) {
      autoMeanYcc = [0.58, 0.44, 0.57];
      autoSpread = [0.36, 0.085, 0.088];
      return;
    }

    const mY  = sumY / count;
    const mCb = sumCb / count;
    const mCr = sumCr / count;
    const stdY  = Math.sqrt(Math.max(0.0, sumY2 / count - mY * mY));
    const stdCb = Math.sqrt(Math.max(0.0, sumCb2 / count - mCb * mCb));
    const stdCr = Math.sqrt(Math.max(0.0, sumCr2 / count - mCr * mCr));

    autoMeanYcc = [mY, mCb, mCr];
    autoSpread = [
      Math.max(0.32, Math.min(0.55, stdY * 3.0)),
      Math.max(0.062, Math.min(0.115, stdCb * 2.8)),
      Math.max(0.065, Math.min(0.120, stdCr * 2.8)),
    ];

    if (maskCfg.auto) {
      const R = sumR / count;
      const G = sumG / count;
      const B = sumB / count;
      const maxC = Math.max(R, G, B);
      const minC = Math.min(R, G, B);
      const d = maxC - minC;
      let h = 20;
      if (d > 1e-5) {
        if (maxC === R) h = ((G - B) / d) % 6;
        else if (maxC === G) h = (B - R) / d + 2;
        else h = (R - G) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
      }
      maskCfg = {
        ...maskCfg,
        hue: Math.round(h),
        sat: Math.round(maxC > 1e-5 ? (d / maxC) * 100 : 30),
        lum: Math.round(mY * 100),
        // Dung sai tự đo: da trong ảnh càng loang màu thì dung sai càng rộng (70–100)
        lat: Math.round(70 + 30 * Math.min(1, Math.max(0, (
          (autoSpread[0] - 0.32) / 0.23 + (autoSpread[1] - 0.062) / 0.053 + (autoSpread[2] - 0.065) / 0.055) / 3))),
      };
    }
  };

  const runMask = (pool, p, roiBox = null) => {
    const f = pool.fbos, pw = pool.w, ph = pool.h;
    const midBox = roiBox && !boxIsFull(roiBox) ? padBox(roiBox, 0.012) : null;
    drawPass(progs.skinMask, f.maskA, (u) => {
      bindTex(0, srcTex, u.uOrigRgb);
      gl.uniform1i(u.uAutoMask, maskCfg.auto ? 1 : 0);
      gl.uniform1f(u.uMaskOff, maskCfg.off ? 1 : 0);
      gl.uniform3fv(u.uAutoMeanYcc, autoMeanYcc);
      gl.uniform3fv(u.uAutoSpread, autoSpread);
      gl.uniform1f(u.uTargetHue, maskCfg.hue);
      gl.uniform1f(u.uTargetSat, maskCfg.sat / 100);
      gl.uniform1f(u.uTargetLum, maskCfg.lum / 100);
      gl.uniform1f(u.uLatitude, maskCfg.lat / 100);
      gl.uniform1f(u.uFuzziness, p.skFuzz / 100);
    }, midBox);

    const featherNorm = p.skFeath / 100;
    const sizeScale = Math.min(2.2, Math.max(0.65, Math.min(pw, ph) / 1400));
    const blurRadius =
      p.skFeath <= 0 ? 0 : Math.min(14, Math.max(1, Math.round(featherNorm * 9 * sizeScale)));
    const maskSigL = 0.095 + featherNorm * 0.045;
    const maskSigC = 0.048 + featherNorm * 0.022;

    drawPass(progs.maskBlur, f.maskB, (u) => {
      bindTex(0, f.maskA.tex, u.uTex);
      bindTex(1, srcTex, u.uOrigRgb);
      gl.uniform2f(u.uDir, 1.0 / pw, 0.0);
      gl.uniform1i(u.uRadius, blurRadius);
      gl.uniform1f(u.uSigmaL, maskSigL);
      gl.uniform1f(u.uSigmaC, maskSigC);
      gl.uniform1i(u.uFinalPass, 0);
    }, midBox);
    drawPass(progs.maskBlur, f.maskA, (u) => {
      bindTex(0, f.maskB.tex, u.uTex);
      bindTex(1, srcTex, u.uOrigRgb);
      gl.uniform2f(u.uDir, 0.0, 1.0 / ph);
      gl.uniform1i(u.uRadius, blurRadius);
      gl.uniform1f(u.uSigmaL, maskSigL);
      gl.uniform1f(u.uSigmaC, maskSigC);
      gl.uniform1i(u.uFinalPass, 1);
    }, roiBox);
  };

  const runBilateralAxes = (inputTex, tempFbo, outFbo, radius, dir1, dir2, sigmaL, sigmaC, origLock, roiBox = null) => {
    const midBox = roiBox && !boxIsFull(roiBox) ? padBox(roiBox, 0.008) : null;
    drawPass(progs.bilateral1D, tempFbo, (u) => {
      bindTex(0, inputTex, u.uTex);
      bindTex(1, srcTex, u.uOrig);
      gl.uniform2f(u.uDir, dir1[0], dir1[1]);
      gl.uniform1i(u.uRadius, radius);
      gl.uniform1f(u.uSigmaL, sigmaL);
      gl.uniform1f(u.uSigmaC, sigmaC);
      gl.uniform1f(u.uOrigLock, origLock);
    }, midBox);
    drawPass(progs.bilateral1D, outFbo, (u) => {
      bindTex(0, tempFbo.tex, u.uTex);
      bindTex(1, srcTex, u.uOrig);
      gl.uniform2f(u.uDir, dir2[0], dir2[1]);
      gl.uniform1i(u.uRadius, radius);
      gl.uniform1f(u.uSigmaL, sigmaL);
      gl.uniform1f(u.uSigmaC, sigmaC);
      gl.uniform1f(u.uOrigLock, origLock);
    }, roiBox);
  };

  const runPyramid = (pool, p, roiBox = null) => {
    const f = pool.fbos, pw = pool.w, ph = pool.h;
    const minDim = Math.min(pw, ph);
    const resScale = Math.min(3.2, Math.max(0.75, minDim / 1200));
    // "Cỡ khuôn mặt" = cỡ vùng được làm mịn: 1 → chỉ mịn lỗ chân lông li ti (giữ vân da), 50 ≈ Tự động, 100 → mịn cả mảng lớn (mượt kiểu airbrush).
    // 0.3×…3× (lũy thừa: mỗi 10 nấc ≈ ×1.26). Bán kính shader có trần → phần vượt trần đổi thành bước nhảy lấy mẫu (stride), nên ảnh lớn vẫn thấy rõ.
    const portraitMul = p.skSize <= 0 ? 1.0 : 0.3 * Math.pow(10, p.skSize / 100);
    const s = resScale * portraitMul;
    const fit = (want, cap, lo) => { const r = Math.min(cap, Math.max(lo, Math.round(want))); return [r, Math.max(1, want / r)]; };

    const t = Math.min(1, Math.max(0, p.skThr / 40));
    const baseSig = 0.115 + t * 0.105;

    const tx = 1.0 / pw;
    const ty = 1.0 / ph;
    const s1Box = roiBox && !boxIsFull(roiBox) ? padBox(roiBox, 0.018) : null;
    const s2Box = roiBox && !boxIsFull(roiBox) ? padBox(roiBox, 0.010) : null;

    // 1. S1 (Full Res, 0° & 90°)
    const [r1, st1] = fit(2.8 * s, 9, 2);
    runBilateralAxes(srcTex, f.temp, f.s1, r1, [tx * st1, 0], [0, ty * st1],baseSig * 0.84, baseSig * 0.72, 0.30, s1Box);

    // 2. S2Half (Half Res, +45° & -45° chéo)
    const tx2 = 1.0 / f.s2Half.w;
    const ty2 = 1.0 / f.s2Half.h;
    const [r2, e2] = fit((4.6 * s) / (minDim > 2200 ? 1.35 : 1.0), 11, 4);
    const stride2 = (minDim > 2200 ? 1.35 : 1.0) * e2;
    const dx2 = tx2 * stride2 * 0.7071;
    const dy2 = ty2 * stride2 * 0.7071;
    runBilateralAxes(f.s1.tex, f.tempHalf, f.s2Half, r2, [dx2, dy2], [dx2, -dy2], baseSig * 0.96, baseSig * 0.82, 0.85, s2Box);

    // 3. S3Quarter (Quarter Res, 0° & 90°)
    const tx4 = 1.0 / f.s3Quarter.w;
    const ty4 = 1.0 / f.s3Quarter.h;
    const [r3, e3] = fit((5.2 * s) / (minDim > 2200 ? 1.6 : 1.1), 12, 5);
    const stride3 = (minDim > 2200 ? 1.6 : 1.1) * e3;
    runBilateralAxes(f.s2Half.tex, f.tempQuarter, f.s3Quarter, r3, [tx4 * stride3, 0], [0, ty4 * stride3], baseSig * 1.12, baseSig * 0.90, 0.88, roiBox);
  };

  const runSmooth = (pool, p, hasPyr, overrideMaskTex = null, overridePyrFbos = null, roiBox = null) => {
    const f = pool.fbos, pf = overridePyrFbos || f, pw = pool.w, ph = pool.h;
    const minDim = Math.min(pw, ph);
    const microPx = Math.min(1.75, Math.max(0.85, minDim / 2200));
    const fallbackTex = srcTex;

    drawPass(progs.smoothCompose, f.temp, (u) => {
      bindTex(0, srcTex, u.uOrigRgb);
      bindTex(1, hasPyr ? pf.s1.tex : fallbackTex, u.uS1);
      bindTex(2, hasPyr ? pf.s2Half.tex : fallbackTex, u.uS2Half);
      bindTex(3, hasPyr ? pf.s3Quarter.tex : fallbackTex, u.uS3Quarter);
      bindTex(4, overrideMaskTex || f.maskA.tex, u.uMaskTex);
      gl.uniform2f(u.uMicroStep, microPx / pw, microPx / ph);
      gl.uniform2f(u.uHalfTexel, 1.0 / (hasPyr ? pf.s2Half.w : pw), 1.0 / (hasPyr ? pf.s2Half.h : ph));
      gl.uniform2f(u.uQuarterTexel, 1.0 / (hasPyr ? pf.s3Quarter.w : pw), 1.0 / (hasPyr ? pf.s3Quarter.h : ph));
      gl.uniform1f(u.uFine, p.skFine / 20);
      gl.uniform1f(u.uMedium, p.skMed / 20);
      gl.uniform1f(u.uLarge, p.skLarge / 20);
      gl.uniform1f(u.uSmoothing, p.skSmooth / 100);
      gl.uniform1f(u.uMaskOpacity, p.skOpac / 100);
    }, roiBox);
  };

  const runEnhance = (pool, p, hasPyr, overrideMaskTex = null, overrideS3Tex = null, overrideSmoothTex = null, roiBox = null) => {
    const f = pool.fbos, pw = pool.w, ph = pool.h;
    const minDim = Math.min(pw, ph);
    const fallbackTex = srcTex;
    const usmStep = Math.min(1.65, Math.max(0.85, minDim / 2400));
    drawPass(progs.finalEnhance, f.out, (u) => {
      bindTex(0, overrideSmoothTex || f.temp.tex, u.uSmoothedTex);
      bindTex(1, overrideS3Tex || (hasPyr ? f.s3Quarter.tex : fallbackTex), u.uS3Quarter);
      bindTex(2, overrideMaskTex || f.maskA.tex, u.uRawMaskTex);
      gl.uniform2f(u.uTexel, 1.0 / pw, 1.0 / ph);
      gl.uniform1f(u.uUsmStep, usmStep);
      gl.uniform1f(u.uUseMask, p.skUseMask / 100);
      gl.uniform1f(u.uSharpness, p.skSharp / 40);
      gl.uniform1f(u.uSoftness, p.skSoft / 40);
      gl.uniform1f(u.uWarmth, p.skWarm / 20);
      gl.uniform1f(u.uTint, p.skTint / 20);
      gl.uniform1f(u.uBrightness, p.skBright / 20);
      gl.uniform1f(u.uWhitening, p.skWhite / 100);
      gl.uniform1f(u.uContrast, p.skCont / 20);
    }, roiBox);
  };

  return {
    setSource(tex, srcCanvas, w, h) {
      srcTex = tex;
      width = w;
      height = h;
      sourceVer++;
      clearPoolSigs(true);

      const sScale = Math.min(1, 512 / Math.max(w, h));
      samplerW = Math.max(1, Math.round(w * sScale));
      samplerH = Math.max(1, Math.round(h * sScale));
      const sc = document.createElement('canvas');
      sc.width = samplerW;
      sc.height = samplerH;
      const sx = sc.getContext('2d', { willReadFrequently: true });
      sx.drawImage(srcCanvas, 0, 0, samplerW, samplerH);
      samplerPixels = sx.getImageData(0, 0, samplerW, samplerH).data;
      maskCfg = { ...DEFAULT_MASK_CFG };
      analyzePhotoSkinStats();
    },

    invalidateSource(srcCanvas) {
      if (!srcCanvas || !width || !height) return;
      this.setSource(srcTex, srcCanvas, width, height);
    },
    // Xoá khuyết điểm / cọ xoá vừa đổi vài vùng da trong srcTex: chỉ tính lại lớp mịn + kết quả (giữ mặt nạ da và cấu hình vùng da
    // người dùng đã chọn — setSource sẽ đặt lại cả hai và bắt dựng lại mặt nạ ở cỡ thật mỗi lần kéo thanh, rất chậm ở ảnh 24MP)
    sourceEdited() {
      healVer++;
      // pyrSig để nguyên: nó lệch healVer → tự tính lại, và needsHeavy vẫn biết đây là việc nặng (đang kéo thì vẽ bản nhỏ)
      for (const pool of [fullPool, intPool]) { pool.smoothSig = ''; pool.smoothBox = null; pool.enhanceSig = ''; pool.enhanceBox = null; }
    },

    getMaskCfg() {
      return { ...maskCfg };
    },

    setMaskCfg(cfg) {
      const next = { ...DEFAULT_MASK_CFG, ...cfg };
      const turnedAuto = !maskCfg.auto && next.auto;
      maskCfg = next;
      if (next.auto) analyzePhotoSkinStats(); // luôn đo lại để 4 thanh hiện đúng số đo của ảnh
      clearPoolSigs(false);
    },

    pickSample(uNorm, vNormTopLeft, { expandLatitude = false } = {}) {
      if (!samplerPixels || !samplerW || !samplerH) return null;
      const cx = Math.min(samplerW - 1, Math.max(0, Math.round(uNorm * samplerW)));
      const cy = Math.min(samplerH - 1, Math.max(0, Math.round(vNormTopLeft * samplerH)));
      let sumR = 0, sumG = 0, sumB = 0, count = 0;
      const r = 2;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const px = Math.min(samplerW - 1, Math.max(0, cx + dx));
          const py = Math.min(samplerH - 1, Math.max(0, cy + dy));
          const idx = (py * samplerW + px) * 4;
          sumR += samplerPixels[idx] / 255;
          sumG += samplerPixels[idx + 1] / 255;
          sumB += samplerPixels[idx + 2] / 255;
          count++;
        }
      }
      const R = sumR / count;
      const G = sumG / count;
      const B = sumB / count;
      const maxC = Math.max(R, G, B);
      const minC = Math.min(R, G, B);
      const d = maxC - minC;
      let h = 0;
      if (d > 1e-5) {
        if (maxC === R) h = ((G - B) / d) % 6;
        else if (maxC === G) h = (B - R) / d + 2;
        else h = (R - G) / d + 4;
        h *= 60;
        if (h < 0) h += 360;
      }
      const sat = maxC > 1e-5 ? (d / maxC) * 100 : 0;
      const lum = (0.299 * R + 0.587 * G + 0.114 * B) * 100;
      maskCfg = {
        off: maskCfg.off,
        auto: false,
        hue: Math.round(h),
        sat: Math.round(sat),
        lum: Math.round(lum),
        lat: expandLatitude ? Math.min(100, maskCfg.lat + 12) : maskCfg.lat,
      };
      clearPoolSigs(false);
      return { rgb: [Math.round(R * 255), Math.round(G * 255), Math.round(B * 255)], ...maskCfg };
    },

    // Chạy các pass cần thiết và trả về { tex, ranHeavy } với tex chứa vec4(finalRgb, skinMask)
    needsHeavy(p) {
      if (!srcTex || !width || !height || width * height <= 4000000) return false;
      if (!isSkinV11Active(p)) return false;
      const needPyr = p.skSmooth > 0 || p.skSoft > 0;
      const hasFull = !!(fullPool.fbos && fullPool.w === width && fullPool.h === height);
      if (!hasFull || !fullPool.maskSig) return false; // lần bật đầu tiên chạy 1 lần ở full-res để không nhảy mờ → rõ
      const mKey = `${sourceVer}|${maskCfg.auto ? 1 : 0}${maskCfg.off ? 'x' : ''}|${maskCfg.hue}|${maskCfg.sat}|${maskCfg.lum}|${maskCfg.lat}|${p.skFuzz}|${p.skFeath}`;
      const pKey = `${sourceVer}.${healVer}|${p.skThr}|${p.skSize}`;
      if (fullPool.maskSig !== mKey || !boxIsFull(fullPool.maskBox)) return true;
      if (needPyr && fullPool.pyrSig && (fullPool.pyrSig !== pKey || !boxIsFull(fullPool.pyrBox))) return true;
      return false;
    },

    // Đọc mặt nạ da V11 (đủ độ phân giải ảnh, hàng trên cùng trước) cho lõi xoá khuyết điểm (core/blemish.js) — dùng đúng vùng da của tab Làn da
    readMask(p) {
      if (!srcTex || !width || !height) return null;
      ensurePool(fullPool, width, height, false);
      const mKey = `${sourceVer}|${maskCfg.auto ? 1 : 0}${maskCfg.off ? 'x' : ''}|${maskCfg.hue}|${maskCfg.sat}|${maskCfg.lum}|${maskCfg.lat}|${p.skFuzz}|${p.skFeath}`;
      if (fullPool.maskSig !== mKey || !boxIsFull(fullPool.maskBox)) {
        runMask(fullPool, p, null);
        fullPool.maskSig = mKey; fullPool.maskBox = FULL_BOX;
        fullPool.smoothSig = ''; fullPool.smoothBox = null; fullPool.enhanceSig = ''; fullPool.enhanceBox = null;
      }
      gl.disable(gl.SCISSOR_TEST);
      const raw = new Uint8Array(width * height * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fullPool.fbos.maskA.fbo);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const out = new Uint8Array(width * height); // texture lật dọc (UNPACK_FLIP_Y) → đảo hàng
      for (let y = 0; y < height; y++) { const src = (height - 1 - y) * width * 4, dst = y * width; for (let x = 0; x < width; x++) out[dst + x] = raw[src + x * 4]; }
      return out;
    },

    render(p, { maskOnly = false, interactive = false, roiBox = null } = {}) {
      if (!srcTex || !width || !height) return { tex: null, ranHeavy: false };
      const wantBox = (!roiBox || boxIsFull(roiBox)) ? FULL_BOX : roiBox;
      const isZoomRoi = !boxIsFull(wantBox);
      const needPyr = !maskOnly && (p.skSmooth > 0 || p.skSoft > 0);
      const mKey = `${sourceVer}|${maskCfg.auto ? 1 : 0}${maskCfg.off ? 'x' : ''}|${maskCfg.hue}|${maskCfg.sat}|${maskCfg.lum}|${maskCfg.lat}|${p.skFuzz}|${p.skFeath}`;
      const pKey = `${sourceVer}.${healVer}|${p.skThr}|${p.skSize}`;
      const sKey = `${mKey}|${needPyr ? pKey : 'nop' + healVer}|${p.skSmooth}|${p.skFine}|${p.skMed}|${p.skLarge}|${p.skOpac}`;
      const eKey = `${sKey}|${p.skUseMask}|${p.skSharp}|${p.skSoft}|${p.skWarm}|${p.skTint}|${p.skBright}|${p.skWhite}|${p.skCont}`;

      const hasFull = !!(fullPool.fbos && fullPool.w === width && fullPool.h === height);
      // Khi đang zoom (isZoomRoi): LUÔN chạy full-res 1:1 trong vùng nhìn với gl.scissor — nét tuyệt đối, 0% mờ!
      const useInt = !isZoomRoi && interactive && Math.max(width, height) > 2200;
      let pw = width, ph = height;
      if (useInt) {
        const sc = 1800 / Math.max(width, height);
        pw = Math.max(1, Math.round(width * sc));
        ph = Math.max(1, Math.round(height * sc));
      }

      if (hasFull && fullPool.enhanceSig === eKey && boxCover(fullPool.enhanceBox, wantBox)) {
        return { tex: fullPool.fbos.out.tex, ranHeavy: false };
      }
      if (useInt && intPool.fbos && intPool.w === pw && intPool.h === ph && intPool.enhanceSig === eKey) {
        return { tex: intPool.fbos.out.tex, ranHeavy: false };
      }

      if (useInt && hasFull && fullPool.smoothSig === sKey && boxIsFull(fullPool.smoothBox) && boxIsFull(fullPool.maskBox) && (!needPyr || boxIsFull(fullPool.pyrBox))) {
        ensurePool(intPool, pw, ph, false);
        runEnhance(intPool, p, needPyr, fullPool.fbos.maskA.tex, needPyr ? fullPool.fbos.s3Quarter.tex : null, fullPool.fbos.temp.tex, null);
        gl.disable(gl.SCISSOR_TEST);
        intPool.enhanceSig = eKey;
        gl.activeTexture(gl.TEXTURE0);
        return { tex: intPool.fbos.out.tex, ranHeavy: false };
      }

      const pool = useInt ? intPool : fullPool;
      const poolBox = isZoomRoi ? wantBox : FULL_BOX;
      const wantMaskBox = isZoomRoi ? padBox(poolBox, 0.025) : FULL_BOX;
      const wantPyrBox = isZoomRoi ? padBox(poolBox, 0.04) : FULL_BOX;
      const wantSmoothBox = isZoomRoi ? padBox(poolBox, 0.012) : FULL_BOX;

      const canReuseFullMask = useInt && hasFull && fullPool.maskSig === mKey && boxIsFull(fullPool.maskBox) && pool.maskSig !== mKey;
      const canReuseFullPyr = useInt && needPyr && hasFull && fullPool.pyrSig === pKey && boxIsFull(fullPool.pyrBox) && pool.pyrSig !== pKey;
      ensurePool(pool, pw, ph, needPyr && !canReuseFullPyr);

      let ranHeavy = false;
      let maskTex = pool.fbos.maskA.tex;
      if (canReuseFullMask) {
        maskTex = fullPool.fbos.maskA.tex;
      } else if (pool.maskSig !== mKey || !boxCover(pool.maskBox, wantMaskBox)) {
        runMask(pool, p, isZoomRoi ? wantMaskBox : null);
        pool.maskSig = mKey;
        pool.maskBox = wantMaskBox;
        pool.smoothSig = ''; pool.smoothBox = null;
        pool.enhanceSig = ''; pool.enhanceBox = null;
        ranHeavy = true;
      }

      let pyrSrc = pool.fbos;
      if (needPyr) {
        if (canReuseFullPyr) {
          pyrSrc = fullPool.fbos;
        } else if (pool.pyrSig !== pKey || !boxCover(pool.pyrBox, wantPyrBox)) {
          runPyramid(pool, p, isZoomRoi ? wantPyrBox : null);
          pool.pyrSig = pKey;
          pool.pyrBox = wantPyrBox;
          pool.smoothSig = ''; pool.smoothBox = null;
          pool.enhanceSig = ''; pool.enhanceBox = null;
          ranHeavy = true;
        }
      }

      if (pool.smoothSig !== sKey || !boxCover(pool.smoothBox, wantSmoothBox)) {
        runSmooth(pool, p, needPyr, maskTex, needPyr ? pyrSrc : null, isZoomRoi ? wantSmoothBox : null);
        pool.smoothSig = sKey;
        pool.smoothBox = wantSmoothBox;
        pool.enhanceSig = ''; pool.enhanceBox = null;
      }

      if (pool.enhanceSig !== eKey || !boxCover(pool.enhanceBox, poolBox)) {
        runEnhance(pool, p, needPyr, maskTex, needPyr ? pyrSrc.s3Quarter.tex : null, null, isZoomRoi ? poolBox : null);
        pool.enhanceSig = eKey;
        pool.enhanceBox = poolBox;
      }

      gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
      return { tex: pool.fbos.out.tex, ranHeavy };
    },

    get isHalfFloat() {
      return colorFmt.type !== gl.UNSIGNED_BYTE;
    },

    dispose() {
      disposePool(fullPool);
      disposePool(intPool);
    },
  };
}
