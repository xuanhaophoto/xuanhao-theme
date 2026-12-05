// FaceReshape — 22-slider 478-point Facial Reshape Compiler (C2 compact-support GPU warp ops).
// Ported from Studio V16 locked math; accepts both {x, y} and [x, y] normalized landmarks (0..1, top-left origin).

export const MAX_WARP_OPS = 256;

export const DEFAULT_FACE_RESHAPE = {
  // Dáng mặt (9)
  smoothFace: 0,     //   0 .. 100
  slimFace: 0,       //   0 .. 100
  vLine: 0,          //   0 .. 100
  cheekbone: 0,      // -50 .. +50
  templePlump: 0,    // -50 .. +50
  cheekPlump: 0,     // -50 .. +50
  doubleChin: 0,     //   0 .. 100
  chinLength: 0,     // -50 .. +50
  forehead: 0,       // -50 .. +50

  // Mắt (4)
  eyeSize: 0,        // -50 .. +50
  eyeHeight: 0,      // -50 .. +50
  eyeDistance: 0,    // -50 .. +50
  eyeTilt: 0,        // -50 .. +50

  // Mũi (4)
  noseWing: 0,       //   0 .. 100
  noseBridge: 0,     //   0 .. 100
  noseLength: 0,     // -50 .. +50
  noseScale: 0,      // -50 .. +50

  // Môi & Miệng (5)
  mouthWidth: 0,     // -50 .. +50
  upperLip: 0,       // -50 .. +50
  lowerLip: 0,       // -50 .. +50
  smileLift: 0,      //   0 .. 100
  mouthHeight: 0,    // -50 .. +50
};

export const FACE_RESHAPE_KEYS = Object.keys(DEFAULT_FACE_RESHAPE);

export function hasActiveFaceReshape(params) {
  if (!params) return false;
  for (const k of FACE_RESHAPE_KEYS) {
    if (Math.abs(params[k] || 0) > 0.01) return true;
  }
  return false;
}

export function normLandmark(p) {
  if (!p) return null;
  if (Array.isArray(p)) return { x: p[0], y: p[1], z: p[2] || 0 };
  return p;
}

export function normalizeFaceLandmarks(lm) {
  if (!lm || lm.length < 468) return null;
  if (!Array.isArray(lm[0])) return lm;
  return lm.map((p) => ({ x: p[0], y: p[1], z: p[2] || 0 }));
}

function pt(lm, idx, aspect) {
  const p = lm[idx];
  const x = Array.isArray(p) ? p[0] : p.x;
  const y = Array.isArray(p) ? p[1] : p.y;
  return [x * aspect, 1.0 - y];
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const lerpPt = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const normalize = (v) => {
  const len = Math.hypot(v[0], v[1]) || 1e-6;
  return [v[0] / len, v[1] / len];
};
const smoothstepJS = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export function createWarpOpBuffer() {
  return {
    count: 0,
    geom: new Float32Array(MAX_WARP_OPS * 4),
    param: new Float32Array(MAX_WARP_OPS * 4),
    axis: new Float32Array(MAX_WARP_OPS * 4),
  };
}

export function appendFaceWarpOps(lm, params, aspect, ops) {
  if (!lm || lm.length < 468 || !hasActiveFaceReshape(params)) return ops;

  const pushOp = (cx, cy, rx, ry, dx, dy, type, axX, axY) => {
    if (ops.count >= MAX_WARP_OPS) return;
    if (rx <= 1e-5 || ry <= 1e-5) return;
    const o = ops.count * 4;
    ops.geom[o] = cx;
    ops.geom[o + 1] = cy;
    ops.geom[o + 2] = rx;
    ops.geom[o + 3] = ry;

    ops.param[o] = dx;
    ops.param[o + 1] = dy;
    ops.param[o + 2] = type; // 0 = PUSH, 1 = RADIAL_SCALE, 2 = AXIS_SCALE
    ops.param[o + 3] = 0;

    ops.axis[o] = axX[0];
    ops.axis[o + 1] = axX[1];
    ops.axis[o + 2] = axY[0];
    ops.axis[o + 3] = axY[1];
    ops.count++;
  };

  let eyeLOuter = pt(lm, 33, aspect);
  let eyeLInner = pt(lm, 133, aspect);
  let eyeLTop = pt(lm, 159, aspect);
  let eyeLBot = pt(lm, 145, aspect);
  let eyeLCenter = lm.length > 468
    ? pt(lm, 468, aspect)
    : lerpPt(lerpPt(eyeLOuter, eyeLInner, 0.5), lerpPt(eyeLTop, eyeLBot, 0.5), 0.5);

  let eyeRInner = pt(lm, 362, aspect);
  let eyeROuter = pt(lm, 263, aspect);
  let eyeRTop = pt(lm, 386, aspect);
  let eyeRBot = pt(lm, 374, aspect);
  let eyeRCenter = lm.length > 473
    ? pt(lm, 473, aspect)
    : lerpPt(lerpPt(eyeRInner, eyeROuter, 0.5), lerpPt(eyeRTop, eyeRBot, 0.5), 0.5);

  const mirrored = eyeLCenter[0] > eyeRCenter[0];
  if (mirrored) {
    [eyeLOuter, eyeROuter] = [eyeROuter, eyeLOuter];
    [eyeLInner, eyeRInner] = [eyeRInner, eyeLInner];
    [eyeLCenter, eyeRCenter] = [eyeRCenter, eyeLCenter];
  }

  const eyeMid = lerpPt(eyeLCenter, eyeRCenter, 0.5);
  const iod = dist(eyeLCenter, eyeRCenter);
  if (iod < 0.012) return ops;

  const axisX = normalize(sub(eyeRCenter, eyeLCenter));
  let axisY = [axisX[1], -axisX[0]];
  const chinPt = pt(lm, 152, aspect);
  if (dot(sub(chinPt, eyeMid), axisY) < 0) {
    axisY = [-axisY[0], -axisY[1]];
  }

  const eyeWL = dist(eyeLOuter, eyeLInner);
  const eyeWR = dist(eyeROuter, eyeRInner);
  const eyeW = Math.max(0.24 * iod, 0.5 * (eyeWL + eyeWR));

  const sidePt = (idxL, idxR, isRight) => {
    const idx = (!mirrored ? !isRight : isRight) ? idxL : idxR;
    return pt(lm, idx, aspect);
  };

  // Mặt nghiêng (quay 3/4): bên mặt phía xa bị co lại, viền hàm nằm sát mũi/miệng → đẩy viền hàm bên đó sẽ kéo méo mũi, miệng, cằm.
  // 6.12: mọi thanh đẩy theo từng bên (gọn mặt, V-line, gò má, thái dương, má) giảm dần lực ở bên xa, như Mịn viền mặt đã làm.
  const noseC0 = pt(lm, 1, aspect);
  const spanL0 = Math.max(0.01 * iod, dot(sub(noseC0, sidePt(93, 323, false)), axisX));
  const spanR0 = Math.max(0.01 * iod, dot(sub(sidePt(93, 323, true), noseC0), axisX));
  const yawSide = (isRight) => smoothstepJS(0.38, 0.82, isRight ? spanR0 / spanL0 : spanL0 / spanR0);

  // ==================== 1. DÁNG MẶT ====================
  const smoothT = (params.smoothFace || 0) / 100;
  if (smoothT > 0.005) {
    const noseCenter = pt(lm, 1, aspect);
    const midLineOrigin = lerpPt(eyeMid, noseCenter, 0.5);
    const yChin = dot(sub(chinPt, eyeMid), axisY);

    const refLeft = sidePt(93, 323, false);
    const refRight = sidePt(93, 323, true);
    const leftSpan = Math.max(0.01 * iod, dot(sub(noseCenter, refLeft), axisX));
    const rightSpan = Math.max(0.01 * iod, dot(sub(refRight, noseCenter), axisX));

    for (const isRight of [false, true]) {
      const sideRatio = isRight ? (rightSpan / leftSpan) : (leftSpan / rightSpan);
      const yawFade = smoothstepJS(0.38, 0.82, sideRatio);
      if (yawFade <= 0.02) continue;

      const outward = isRight ? axisX : mul(axisX, -1);
      const inward = mul(outward, -1);

      const pCheekB = lerpPt(sidePt(234, 454, isRight), sidePt(93, 323, isRight), 0.50);
      const pMidJaw = lerpPt(sidePt(58, 288, isRight), sidePt(172, 397, isRight), 0.50);
      const pLowJaw = lerpPt(sidePt(136, 365, isRight), sidePt(150, 379, isRight), 0.50);

      const rCheek = dot(sub(pCheekB, midLineOrigin), outward);
      const rMid = dot(sub(pMidJaw, midLineOrigin), outward);
      const rLow = dot(sub(pLowJaw, midLineOrigin), outward);

      const yCheek = dot(sub(pCheekB, eyeMid), axisY);
      const yMid = dot(sub(pMidJaw, eyeMid), axisY);
      const yLow = dot(sub(pLowJaw, eyeMid), axisY);
      const ySpan = Math.max(0.20 * iod, yChin - yCheek);

      const uMid = Math.max(0.0, Math.min(0.92, (yMid - yCheek) / ySpan));
      const uLow = Math.max(0.0, Math.min(0.95, (yLow - yCheek) / ySpan));
      const idealMid = rCheek * Math.pow(1.0 - uMid, 0.78);
      const idealLow = rCheek * Math.pow(1.0 - uLow, 0.84);

      const excessMid = Math.max(0.0, rMid - idealMid);
      const excessLow = Math.max(0.0, rLow - idealLow);
      const eff = smoothT * yawFade;

      const pullCheek = Math.min(0.065 * iod, 0.038 * iod * eff);
      const pullMid = Math.min(0.095 * iod, (excessMid * 0.85 + 0.045 * iod) * eff);
      const pullLow = Math.min(0.090 * iod, (excessLow * 0.90 + 0.042 * iod) * eff);

      const dCheek = mul(inward, pullCheek);
      const dMid = add(mul(inward, pullMid), mul(axisY, -pullMid * 0.14));
      const dLow = add(mul(inward, pullLow), mul(axisY, -pullLow * 0.22));

      pushOp(pCheekB[0], pCheekB[1], 0.48 * iod, 0.50 * iod, dCheek[0], dCheek[1], 0, axisX, axisY);
      pushOp(pMidJaw[0], pMidJaw[1], 0.50 * iod, 0.48 * iod, dMid[0], dMid[1], 0, axisX, axisY);
      pushOp(pLowJaw[0], pLowJaw[1], 0.46 * iod, 0.44 * iod, dLow[0], dLow[1], 0, axisX, axisY);
    }
  }

  const slimT = (params.slimFace || 0) / 100;
  if (slimT > 0.005) {
    for (const isRight of [false, true]) {
      const inward = isRight ? mul(axisX, -1) : axisX;
      const pMidCheek = add(lerpPt(sidePt(93, 323, isRight), sidePt(132, 361, isRight), 0.55), mul(inward, 0.05 * iod));
      const pJawAngle = lerpPt(sidePt(58, 288, isRight), sidePt(172, 397, isRight), 0.55);
      const pLowJaw = lerpPt(sidePt(136, 365, isRight), sidePt(150, 379, isRight), 0.50);

      const t = slimT * yawSide(isRight); if (t <= 0.003) continue;
      const d1 = mul(inward, t * 0.135 * iod);
      const d2 = mul(inward, t * 0.185 * iod);
      const d3 = add(mul(inward, t * 0.145 * iod), mul(axisY, -t * 0.025 * iod));

      pushOp(pMidCheek[0], pMidCheek[1], 0.56 * iod, 0.62 * iod, d1[0], d1[1], 0, axisX, axisY);
      pushOp(pJawAngle[0], pJawAngle[1], 0.58 * iod, 0.60 * iod, d2[0], d2[1], 0, axisX, axisY);
      pushOp(pLowJaw[0], pLowJaw[1], 0.52 * iod, 0.52 * iod, d3[0], d3[1], 0, axisX, axisY);
    }
  }

  const vLineT = (params.vLine || 0) / 100;
  if (vLineT > 0.005) {
    for (const isRight of [false, true]) {
      const inward = isRight ? mul(axisX, -1) : axisX;
      const pJawLower = lerpPt(sidePt(136, 365, isRight), sidePt(150, 379, isRight), 0.35);
      const pChinSide = lerpPt(sidePt(149, 378, isRight), sidePt(176, 400, isRight), 0.45);

      const t = vLineT * yawSide(isRight); if (t <= 0.003) continue;
      const d1 = add(mul(inward, t * 0.145 * iod), mul(axisY, -t * 0.032 * iod));
      const d2 = add(mul(inward, t * 0.115 * iod), mul(axisY, -t * 0.025 * iod));

      pushOp(pJawLower[0], pJawLower[1], 0.44 * iod, 0.42 * iod, d1[0], d1[1], 0, axisX, axisY);
      pushOp(pChinSide[0], pChinSide[1], 0.38 * iod, 0.36 * iod, d2[0], d2[1], 0, axisX, axisY);
    }
  }

  const cheekT = (params.cheekbone || 0) / 50;
  if (Math.abs(cheekT) > 0.01) {
    for (const isRight of [false, true]) {
      const inward = isRight ? mul(axisX, -1) : axisX;
      const pCheek = add(lerpPt(sidePt(234, 454, isRight), sidePt(93, 323, isRight), 0.50), mul(inward, 0.08 * iod));
      const yf = yawSide(isRight); if (yf <= 0.02) continue;
      const d = mul(inward, cheekT * yf * 0.135 * iod);
      pushOp(pCheek[0], pCheek[1], 0.46 * iod, 0.46 * iod, d[0], d[1], 0, axisX, axisY);
    }
  }

  const templeT = (params.templePlump || 0) / 50;
  if (Math.abs(templeT) > 0.01) {
    for (const isRight of [false, true]) {
      const outward = isRight ? axisX : mul(axisX, -1);
      const pTemple = lerpPt(sidePt(162, 389, isRight), sidePt(127, 356, isRight), 0.5);
      const yf = yawSide(isRight); if (yf <= 0.02) continue;
      const d = mul(outward, templeT * yf * 0.12 * iod);
      pushOp(pTemple[0], pTemple[1], 0.42 * iod, 0.40 * iod, d[0], d[1], 0, axisX, axisY);
    }
  }

  const cheekPlumpT = (params.cheekPlump || 0) / 50;
  if (Math.abs(cheekPlumpT) > 0.01) {
    for (const isRight of [false, true]) {
      const outward = isRight ? axisX : mul(axisX, -1);
      const pHollow = lerpPt(sidePt(132, 361, isRight), sidePt(58, 288, isRight), 0.5);
      const yf = yawSide(isRight); if (yf <= 0.02) continue;
      const d = mul(outward, cheekPlumpT * yf * 0.13 * iod);
      pushOp(pHollow[0], pHollow[1], 0.44 * iod, 0.46 * iod, d[0], d[1], 0, axisX, axisY);
    }
  }

  const dChinT = (params.doubleChin || 0) / 100;
  if (dChinT > 0.005) {
    const subChin = add(chinPt, mul(axisY, 0.14 * iod));
    const d = mul(axisY, -dChinT * 0.16 * iod);
    pushOp(subChin[0], subChin[1], 0.68 * iod, 0.36 * iod, d[0], d[1], 0, axisX, axisY);
  }

  const chinT = (params.chinLength || 0) / 50;
  if (Math.abs(chinT) > 0.01) {
    const lowerLipBot = pt(lm, 17, aspect);
    const chinHeight = Math.max(0.28 * iod, dist(chinPt, lowerLipBot));
    const d = mul(axisY, chinT * 0.165 * iod);
    pushOp(chinPt[0], chinPt[1], 0.62 * iod, Math.min(0.50 * iod, chinHeight * 0.92), d[0], d[1], 0, axisX, axisY);
  }

  const foreT = (params.forehead || 0) / 50;
  if (Math.abs(foreT) > 0.01) {
    const topFore = pt(lm, 10, aspect);
    const hairlineAnchor = add(topFore, mul(axisY, -0.14 * iod));
    const d = mul(axisY, foreT * 0.16 * iod);
    pushOp(hairlineAnchor[0], hairlineAnchor[1], 0.96 * iod, 0.48 * iod, d[0], d[1], 0, axisX, axisY);
  }

  // ==================== 2. MẮT ====================
  const eyeSizeT = (params.eyeSize || 0) / 50;
  if (Math.abs(eyeSizeT) > 0.01) {
    const k = eyeSizeT * 0.27;
    pushOp(eyeLCenter[0], eyeLCenter[1], eyeW * 1.18, eyeW * 1.00, k, 0, 1, axisX, axisY);
    pushOp(eyeRCenter[0], eyeRCenter[1], eyeW * 1.18, eyeW * 1.00, k, 0, 1, axisX, axisY);
  }

  const eyeH = (params.eyeHeight || 0) / 50;
  if (Math.abs(eyeH) > 0.01) {
    const sy = eyeH * 0.28;
    pushOp(eyeLCenter[0], eyeLCenter[1], eyeW * 1.05, eyeW * 0.92, 0, sy, 2, axisX, axisY);
    pushOp(eyeRCenter[0], eyeRCenter[1], eyeW * 1.05, eyeW * 0.92, 0, sy, 2, axisX, axisY);
  }

  const eyeDistT = (params.eyeDistance || 0) / 50;
  if (Math.abs(eyeDistT) > 0.01) {
    const dL = mul(axisX, -eyeDistT * 0.16 * eyeW);
    const dR = mul(axisX, eyeDistT * 0.16 * eyeW);
    pushOp(eyeLCenter[0], eyeLCenter[1], eyeW * 1.12, eyeW * 0.95, dL[0], dL[1], 0, axisX, axisY);
    pushOp(eyeRCenter[0], eyeRCenter[1], eyeW * 1.12, eyeW * 0.95, dR[0], dR[1], 0, axisX, axisY);
  }

  const eyeTiltT = (params.eyeTilt || 0) / 50;
  if (Math.abs(eyeTiltT) > 0.01) {
    const d = mul(axisY, -eyeTiltT * 0.22 * eyeW);
    pushOp(eyeLOuter[0], eyeLOuter[1], eyeW * 0.72, eyeW * 0.68, d[0], d[1], 0, axisX, axisY);
    pushOp(eyeROuter[0], eyeROuter[1], eyeW * 0.72, eyeW * 0.68, d[0], d[1], 0, axisX, axisY);
  }

  // ==================== 3. MŨI ====================
  const noseTop = pt(lm, 168, aspect);
  const noseMid = pt(lm, 197, aspect);
  const noseTip = pt(lm, 1, aspect);
  const noseBase = pt(lm, 2, aspect);
  const wingL = lerpPt(sidePt(129, 358, false), sidePt(49, 279, false), 0.5);
  const wingR = lerpPt(sidePt(129, 358, true), sidePt(49, 279, true), 0.5);
  const noseW = Math.max(0.28 * iod, dist(wingL, wingR));
  const noseLen = Math.max(0.55 * iod, dist(noseTop, noseBase));

  const wingT = (params.noseWing || 0) / 100;
  if (wingT > 0.005) {
    const dL = mul(axisX, wingT * 0.21 * noseW);
    const dR = mul(axisX, -wingT * 0.21 * noseW);
    pushOp(wingL[0], wingL[1], noseW * 0.68, noseW * 0.64, dL[0], dL[1], 0, axisX, axisY);
    pushOp(wingR[0], wingR[1], noseW * 0.68, noseW * 0.64, dR[0], dR[1], 0, axisX, axisY);
  }

  const bridgeT = (params.noseBridge || 0) / 100;
  if (bridgeT > 0.005) {
    const brL = add(noseMid, mul(axisX, -0.44 * noseW));
    const brR = add(noseMid, mul(axisX, 0.44 * noseW));
    const dL = mul(axisX, bridgeT * 0.16 * noseW);
    const dR = mul(axisX, -bridgeT * 0.16 * noseW);
    pushOp(brL[0], brL[1], noseW * 0.56, noseLen * 0.44, dL[0], dL[1], 0, axisX, axisY);
    pushOp(brR[0], brR[1], noseW * 0.56, noseLen * 0.44, dR[0], dR[1], 0, axisX, axisY);
  }

  const noseLenT = (params.noseLength || 0) / 50;
  if (Math.abs(noseLenT) > 0.01) {
    const tipAnchor = lerpPt(noseTip, noseBase, 0.35);
    const d = mul(axisY, -noseLenT * 0.22 * noseW);
    pushOp(tipAnchor[0], tipAnchor[1], noseW * 0.92, noseLen * 0.50, d[0], d[1], 0, axisX, axisY);
  }

  const noseScaleT = (params.noseScale || 0) / 50;
  if (Math.abs(noseScaleT) > 0.01) {
    const noseCenter = lerpPt(noseMid, noseTip, 0.65);
    pushOp(noseCenter[0], noseCenter[1], noseW * 1.15, noseLen * 0.65, noseScaleT * 0.24, 0, 1, axisX, axisY);
  }

  // ==================== 4. MÔI & MIỆNG ====================
  const cornerL = sidePt(61, 291, false);
  const cornerR = sidePt(61, 291, true);
  const upInner = pt(lm, 13, aspect);
  const loInner = pt(lm, 14, aspect);
  const mouthCenter = lerpPt(upInner, loInner, 0.5);
  const mouthW = Math.max(0.45 * iod, dist(cornerL, cornerR));

  const upPeakC = pt(lm, 0, aspect);
  const upPeakL = sidePt(37, 267, false);
  const upPeakR = sidePt(37, 267, true);
  const upperLipH = Math.max(0.08 * mouthW, dist(upPeakC, upInner));

  const loBotC = pt(lm, 17, aspect);
  const loBotL = sidePt(84, 314, false);
  const loBotR = sidePt(84, 314, true);
  const lowerLipH = Math.max(0.10 * mouthW, dist(loBotC, loInner));

  const mouthWT = (params.mouthWidth || 0) / 50;
  if (Math.abs(mouthWT) > 0.01) {
    const dL = mul(axisX, -mouthWT * 0.16 * mouthW);
    const dR = mul(axisX, mouthWT * 0.16 * mouthW);
    pushOp(cornerL[0], cornerL[1], mouthW * 0.46, mouthW * 0.34, dL[0], dL[1], 0, axisX, axisY);
    pushOp(cornerR[0], cornerR[1], mouthW * 0.46, mouthW * 0.34, dR[0], dR[1], 0, axisX, axisY);
  }

  const upLipT = (params.upperLip || 0) / 50;
  if (Math.abs(upLipT) > 0.01) {
    const ryUp = Math.min(mouthW * 0.24, upperLipH * 1.48);
    const rxUp = mouthW * 0.28;
    const dCenter = mul(axisY, -upLipT * upperLipH * 0.46);
    const dSide = mul(axisY, -upLipT * upperLipH * 0.38);

    const aL = add(upPeakL, mul(axisY, 0.18 * upperLipH));
    const aC = add(upPeakC, mul(axisY, 0.18 * upperLipH));
    const aR = add(upPeakR, mul(axisY, 0.18 * upperLipH));

    pushOp(aL[0], aL[1], rxUp, ryUp, dSide[0], dSide[1], 0, axisX, axisY);
    pushOp(aC[0], aC[1], rxUp, ryUp, dCenter[0], dCenter[1], 0, axisX, axisY);
    pushOp(aR[0], aR[1], rxUp, ryUp, dSide[0], dSide[1], 0, axisX, axisY);
  }

  const loLipT = (params.lowerLip || 0) / 50;
  if (Math.abs(loLipT) > 0.01) {
    const ryLo = Math.min(mouthW * 0.26, lowerLipH * 1.50);
    const rxLo = mouthW * 0.30;
    const dCenter = mul(axisY, loLipT * lowerLipH * 0.48);
    const dSide = mul(axisY, loLipT * lowerLipH * 0.38);

    const aL = add(loBotL, mul(axisY, -0.18 * lowerLipH));
    const aC = add(loBotC, mul(axisY, -0.18 * lowerLipH));
    const aR = add(loBotR, mul(axisY, -0.18 * lowerLipH));

    pushOp(aL[0], aL[1], rxLo, ryLo, dSide[0], dSide[1], 0, axisX, axisY);
    pushOp(aC[0], aC[1], rxLo, ryLo, dCenter[0], dCenter[1], 0, axisX, axisY);
    pushOp(aR[0], aR[1], rxLo, ryLo, dSide[0], dSide[1], 0, axisX, axisY);
  }

  const smileT = (params.smileLift || 0) / 100;
  if (smileT > 0.005) {
    const dL = add(mul(axisY, -smileT * 0.13 * mouthW), mul(axisX, -smileT * 0.035 * mouthW));
    const dR = add(mul(axisY, -smileT * 0.13 * mouthW), mul(axisX, smileT * 0.035 * mouthW));
    pushOp(cornerL[0], cornerL[1], mouthW * 0.34, mouthW * 0.30, dL[0], dL[1], 0, axisX, axisY);
    pushOp(cornerR[0], cornerR[1], mouthW * 0.34, mouthW * 0.30, dR[0], dR[1], 0, axisX, axisY);
  }

  const mouthHT = (params.mouthHeight || 0) / 50;
  if (Math.abs(mouthHT) > 0.01) {
    const d = mul(axisY, -mouthHT * 0.15 * mouthW);
    pushOp(mouthCenter[0], mouthCenter[1], mouthW * 0.85, mouthW * 0.56, d[0], d[1], 0, axisX, axisY);
  }

  return ops;
}
