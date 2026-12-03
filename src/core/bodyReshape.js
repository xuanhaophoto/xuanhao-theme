// BodyReshape — 16-slider 33-point MediaPipe Pose Body Reshape Compiler + Group Person Roster.
// Ported from Studio V16 locked math; strictly respects neighborBounds in group photos.

import { MAX_WARP_OPS, createWarpOpBuffer, appendFaceWarpOps, normalizeFaceLandmarks } from './faceReshape.js';

export const DEFAULT_BODY_RESHAPE = {
  // Thân & Eo (6)
  bodySlim: 0,       //   0 .. 100
  headSize: 0,       //   0 .. 100
  shoulderWidth: 0,  // -50 .. +50
  armSlim: 0,        //   0 .. 100
  waistSlim: 0,      //   0 .. 100
  bellySlim: 0,      //   0 .. 100

  // Vòng 1 (5)
  bustSize: 0,       // -50 .. +50
  bustLift: 0,       //   0 .. 100
  bustGather: 0,     // -50 .. +50
  bustUpper: 0,      // -50 .. +50
  armpitSlim: 0,     //   0 .. 100

  // Hông & Chân (5)
  hipWidth: 0,       // -50 .. +50
  legLength: 0,      //   0 .. 100
  heightBoost: 0,    //   0 .. 100
  thighSlim: 0,      //   0 .. 100
  calfSlim: 0,       //   0 .. 100
};

export const BODY_RESHAPE_KEYS = Object.keys(DEFAULT_BODY_RESHAPE);

export function hasActiveBodyReshape(params) {
  if (!params) return false;
  for (const k of BODY_RESHAPE_KEYS) {
    if (Math.abs(params[k] || 0) > 0.01) return true;
  }
  return false;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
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

function pt(lm, idx, aspect) {
  const p = lm[idx];
  const x = Array.isArray(p) ? p[0] : p.x;
  const y = Array.isArray(p) ? p[1] : p.y;
  return [x * aspect, 1.0 - y];
}

function isVis(lm, idx, minVis = 0.30, maxOut = 0.08) {
  const p = lm?.[idx];
  if (!p) return false;
  const vis = p.visibility !== undefined ? p.visibility : 1.0;
  return vis >= minVis && p.x >= -maxOut && p.x <= 1 + maxOut && p.y >= -maxOut && p.y <= 1 + maxOut;
}

export function describePoseCoverage(poses) {
  if (!poses || poses.length === 0) return { detected: false, label: 'Không thấy dáng người' };
  const lm = poses[0];
  const hasShoulders = isVis(lm, 11, 0.25, 0.2) && isVis(lm, 12, 0.25, 0.2);
  const hasHips = isVis(lm, 23, 0.25, 0.15) && isVis(lm, 24, 0.25, 0.15);
  const hasKnees = isVis(lm, 25, 0.25, 0.08) || isVis(lm, 26, 0.25, 0.08);
  const hasAnkles = isVis(lm, 27, 0.25, 0.08) || isVis(lm, 28, 0.25, 0.08);
  const countPrefix = poses.length > 1 ? `${poses.length} người · ` : '';

  if (hasAnkles && hasHips) return { detected: true, label: `${countPrefix}Toàn thân` };
  if (hasKnees && hasHips) return { detected: true, label: `${countPrefix}3/4 thân` };
  if (hasHips && hasShoulders) return { detected: true, label: `${countPrefix}Bán thân` };
  if (hasShoulders) return { detected: true, label: `${countPrefix}Thân trên` };
  return { detected: true, label: `${countPrefix}33 khớp` };
}

export function buildPersonRoster(rawFaces, poses, imageSource = null) {
  const fList = Array.isArray(rawFaces) ? rawFaces.map(normalizeFaceLandmarks).filter(Boolean) : [];
  const pList = Array.isArray(poses) ? poses : [];
  const usedPoses = new Set();
  const persons = [];

  for (const face of fList) {
    const fx = face[1].x;
    const fy = face[1].y;
    const fSize = Math.max(0.03, Math.hypot(face[263].x - face[33].x, face[263].y - face[33].y));

    let bestIdx = -1;
    let bestDist = Infinity;
    for (let j = 0; j < pList.length; j++) {
      if (usedPoses.has(j)) continue;
      const pose = pList[j];
      if (!pose || !pose[0]) continue;
      const d = Math.hypot(pose[0].x - fx, pose[0].y - fy);
      if (d < Math.max(0.14, fSize * 2.8) && d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    }
    const matchedPose = bestIdx >= 0 ? pList[bestIdx] : null;
    if (bestIdx >= 0) usedPoses.add(bestIdx);

    persons.push({
      face,
      pose: matchedPose,
      sortX: fx,
      headX: fx,
      headY: fy,
      headR: Math.max(0.04, fSize * 1.35),
      thumb: null,
    });
  }

  for (let j = 0; j < pList.length; j++) {
    if (usedPoses.has(j)) continue;
    const pose = pList[j];
    if (!pose || pose.length < 13) continue;
    const hx = pose[0]?.x ?? 0.5 * (pose[11].x + pose[12].x);
    const hy = pose[0]?.y ?? Math.max(0.05, 0.5 * (pose[11].y + pose[12].y) - 0.08);
    const shSpan = Math.hypot(pose[11].x - pose[12].x, pose[11].y - pose[12].y);
    persons.push({
      face: null,
      pose,
      sortX: hx,
      headX: hx,
      headY: hy,
      headR: Math.max(0.045, shSpan * 0.45),
      thumb: null,
    });
  }

  persons.sort((a, b) => a.sortX - b.sortX);

  if (imageSource && typeof document !== 'undefined') {
    const natW = imageSource.naturalWidth || imageSource.videoWidth || imageSource.width || 0;
    const natH = imageSource.naturalHeight || imageSource.videoHeight || imageSource.height || 0;
    if (natW > 0 && natH > 0) {
      const minDim = Math.min(natW, natH);
      for (const person of persons) {
        const box = Math.max(48, Math.round(person.headR * 2.2 * minDim));
        const cx = person.headX * natW;
        const cy = person.headY * natH;
        const sx = Math.max(0, Math.min(natW - box, Math.round(cx - box * 0.5)));
        const sy = Math.max(0, Math.min(natH - box, Math.round(cy - box * 0.5)));
        const sw = Math.min(box, natW - sx);
        const sh = Math.min(box, natH - sy);
        if (sw > 8 && sh > 8) {
          const c = document.createElement('canvas');
          c.width = 48;
          c.height = 48;
          c.getContext('2d').drawImage(imageSource, sx, sy, sw, sh, 0, 0, 48, 48);
          person.thumb = c.toDataURL('image/jpeg', 0.82);
        }
      }
    }
  }

  return persons;
}

function solveVerticalStretchKnots(sBot, sTop, sHead, stretchFactor) {
  if (stretchFactor <= 1.001 || sTop <= sBot + 0.06) {
    return { outK: [0, 0, 0, 0], srcK: [0, 0, 0, 0] };
  }
  const L_floor = Math.max(0.0, sBot);
  const L_zone = sTop - sBot;
  const L_upper = Math.max(0.0, sHead - sTop);
  const L_sky = Math.max(0.0, 1.0 - sHead);

  const wantedDelta = L_zone * (stretchFactor - 1.0);
  const canTakeSky = L_sky * 0.60;

  let o1, o2, o3, s1, s2, s3;
  if (L_floor >= 0.03) {
    const canTakeFloor = L_floor * 0.60;
    const avail = canTakeFloor + canTakeSky;
    const delta = Math.min(wantedDelta, Math.max(0.02, avail));
    const dFloor = avail > 1e-5 ? delta * (canTakeFloor / avail) : 0.0;
    const dSky = avail > 1e-5 ? delta * (canTakeSky / avail) : 0.0;

    o1 = Math.max(0.005, sBot - dFloor);
    o2 = Math.min(0.95, sTop + dSky);
    o3 = Math.min(0.99, o2 + L_upper);
    s1 = sBot;
    s2 = sTop;
    s3 = Math.min(0.995, s2 + (o3 - o2));
  } else {
    const dSky = Math.min(wantedDelta * 0.42, canTakeSky);
    const dDown = Math.min(wantedDelta - dSky, L_zone * 0.35);

    o1 = 0.0;
    s1 = Math.min(sTop - 0.05, dDown);
    o2 = Math.min(0.94, sTop + dSky);
    s2 = sTop;
    o3 = Math.min(0.99, o2 + L_upper);
    s3 = Math.min(0.995, s2 + (o3 - o2));
  }

  return { outK: [o1, o2, o3, 1.0], srcK: [s1, s2, s3, 0.0] };
}

export function buildVerticalStretch(poses, rawFaces, params) {
  const zero = {
    legOut: [0, 0, 0, 0],
    legSrc: [0, 0, 0, 0],
    heightOut: [0, 0, 0, 0],
    heightSrc: [0, 0, 0, 0],
    active: false,
  };
  if (!poses || poses.length === 0 || !params) return zero;

  const legT = (params.legLength || 0) / 100;
  const heightT = (params.heightBoost || 0) / 100;
  if (legT <= 0.005 && heightT <= 0.005) return zero;

  let maxHeadTopY = 0.0;
  let sumShY = 0, cntSh = 0;
  let sumHipY = 0, cntHip = 0;
  let sumAnkY = 0, cntAnk = 0;

  if (rawFaces && rawFaces.length > 0) {
    for (const rawF of rawFaces) {
      const f = normalizeFaceLandmarks(rawF);
      if (!f) continue;
      const foreheadY = 1.0 - f[10].y;
      const chinY = 1.0 - f[152].y;
      const faceH = Math.max(0.04, foreheadY - chinY);
      maxHeadTopY = Math.max(maxHeadTopY, clamp(foreheadY + faceH * 0.24, 0.15, 0.98));
    }
  }

  for (const lm of poses) {
    if (!lm || lm.length < 29) continue;
    const shY = 1.0 - 0.5 * (lm[11].y + lm[12].y);
    sumShY += shY;
    cntSh++;

    if (lm[0]) {
      const noseY = 1.0 - lm[0].y;
      maxHeadTopY = Math.max(maxHeadTopY, clamp(noseY + Math.max(0.04, (noseY - shY) * 0.85), 0.15, 0.98));
    }

    if (isVis(lm, 23, 0.22, 0.25) && isVis(lm, 24, 0.22, 0.25)) {
      const hipY = 1.0 - 0.5 * (lm[23].y + lm[24].y);
      sumHipY += hipY;
      cntHip++;
      const visAnkL = isVis(lm, 27, 0.28, 0.05);
      const visAnkR = isVis(lm, 28, 0.28, 0.05);
      if (visAnkL && visAnkR) {
        sumAnkY += clamp(1.0 - Math.max(lm[27].y, lm[28].y), 0.0, hipY - 0.08);
        cntAnk++;
      } else if (visAnkL) {
        sumAnkY += clamp(1.0 - lm[27].y, 0.0, hipY - 0.08);
        cntAnk++;
      } else if (visAnkR) {
        sumAnkY += clamp(1.0 - lm[28].y, 0.0, hipY - 0.08);
        cntAnk++;
      }
    }
  }

  if (cntSh === 0) return zero;
  const headTopY = maxHeadTopY > 0.15 ? maxHeadTopY : 0.90;
  const shY = sumShY / cntSh;
  const hasHip = cntHip > 0;
  const hipY = hasHip ? sumHipY / cntHip : 0.0;
  const ankleY = cntAnk > 0 ? sumAnkY / cntAnk : 0.0;

  let legRes = { outK: [0, 0, 0, 0], srcK: [0, 0, 0, 0] };
  if (legT > 0.005 && hasHip && hipY > 0.10) {
    const legTop = clamp(hipY - 0.01, ankleY + 0.08, headTopY - 0.08);
    legRes = solveVerticalStretchKnots(ankleY, legTop, headTopY, 1.0 + legT * 0.28);
  }

  let heightRes = { outK: [0, 0, 0, 0], srcK: [0, 0, 0, 0] };
  if (heightT > 0.005 && shY > 0.14) {
    const bodyTop = clamp(shY - 0.015, ankleY + 0.10, headTopY - 0.06);
    heightRes = solveVerticalStretchKnots(ankleY, bodyTop, headTopY, 1.0 + heightT * 0.20);
  }

  return {
    legOut: legRes.outK,
    legSrc: legRes.srcK,
    heightOut: heightRes.outK,
    heightSrc: heightRes.srcK,
    active: legRes.outK[3] > 0.5 || heightRes.outK[3] > 0.5,
  };
}

export function computeBustAnchors(lm, matchedFace, aspect, bustOverride = null) {
  if (!lm || lm.length < 25) return null;
  const hasShoulders = isVis(lm, 11, 0.14, 0.35) && isVis(lm, 12, 0.14, 0.35);
  if (!hasShoulders) return null;

  const p11 = pt(lm, 11, aspect);
  const p12 = pt(lm, 12, aspect);
  const swapSides = p12[0] > p11[0];
  const idxL = { sh: swapSides ? 11 : 12, hip: swapSides ? 23 : 24 };
  const idxR = { sh: swapSides ? 12 : 11, hip: swapSides ? 24 : 23 };

  const shL = pt(lm, idxL.sh, aspect);
  const shR = pt(lm, idxR.sh, aspect);
  const shMid = lerpPt(shL, shR, 0.5);
  const shW = dist(shL, shR);
  if (shW < 0.025) return null;

  const faceObj = normalizeFaceLandmarks(matchedFace);
  let headH = 0;
  if (faceObj) {
    headH = dist(pt(faceObj, 10, aspect), pt(faceObj, 152, aspect));
  } else if (lm[0]) {
    headH = Math.max(shW * 0.36, dist(pt(lm, 0, aspect), shMid) * 0.78);
  }

  const hipsTrulyVisible =
    isVis(lm, idxL.hip, 0.52, 0.02) &&
    isVis(lm, idxR.hip, 0.52, 0.02) &&
    lm[idxL.hip].y < 0.96 &&
    lm[idxR.hip].y < 0.96;

  const hipL = hipsTrulyVisible ? pt(lm, idxL.hip, aspect) : add(shL, [0, -Math.max(shW * 1.38, headH * 2.75)]);
  const hipR = hipsTrulyVisible ? pt(lm, idxR.hip, aspect) : add(shR, [0, -Math.max(shW * 1.38, headH * 2.75)]);
  const hipMid = lerpPt(hipL, hipR, 0.5);

  const rawAxisX = normalize(sub(shR, shL));
  let axisY = hipsTrulyVisible ? normalize(sub(hipMid, shMid)) : [rawAxisX[1], -rawAxisX[0]];
  if (axisY[1] > 0) axisY = [-axisY[0], -axisY[1]];
  let axisX = [-axisY[1], axisY[0]];
  if (dot(axisX, rawAxisX) < 0) axisX = [-axisX[0], -axisX[1]];

  const torsoLen = hipsTrulyVisible
    ? Math.max(shW * 0.95, dist(shMid, hipMid))
    : Math.max(shW * 1.38, headH * 2.75);
  const bodyScale = Math.max(shW, torsoLen * 0.60);

  let turnBias = 0.0;
  if (lm[0]) {
    const nosePt = pt(lm, 0, aspect);
    const noseOff = dot(sub(nosePt, shMid), axisX) / Math.max(0.02, bodyScale);
    const frontFactor = clamp(shW / Math.max(0.02, bodyScale), 0.2, 1.0);
    turnBias = clamp(noseOff * (1.15 - frontFactor * 0.75), -0.26, 0.26);
  }

  const bustDrop = hipsTrulyVisible
    ? clamp(torsoLen * 0.41, headH > 0.02 ? headH * 0.65 : torsoLen * 0.36, torsoLen * 0.46)
    : (headH > 0.02 ? Math.max(shW * 0.46, headH * 0.80) : shW * 0.50);

  const chestCenter = add(add(shMid, mul(axisY, bustDrop)), mul(axisX, turnBias * bodyScale));
  const bustSpread = clamp(shW * 0.25, 0.15 * bodyScale, 0.26 * bodyScale);

  let bustL = add(chestCenter, mul(axisX, -bustSpread));
  let bustR = add(chestCenter, mul(axisX, bustSpread));
  const cupRx = 0.26 * bodyScale;
  const cupRy = 0.20 * torsoLen;

  if (bustOverride && bustOverride.leftUv && bustOverride.rightUv) {
    bustL = [bustOverride.leftUv[0] * aspect, bustOverride.leftUv[1]];
    bustR = [bustOverride.rightUv[0] * aspect, bustOverride.rightUv[1]];
  }

  return {
    bustL,
    bustR,
    cupRx,
    cupRy,
    axisX,
    axisY,
    shMid,
    hipMid,
    torsoLen,
    bodyScale,
    bustSpread: Math.max(0.10 * bodyScale, dist(bustL, bustR) * 0.5),
    leftUv: [bustL[0] / aspect, bustL[1]],
    rightUv: [bustR[0] / aspect, bustR[1]],
    rxUv: cupRx / aspect,
    ryUv: cupRy,
  };
}

export function appendOneBodyWarpOps(lm, matchedFace, params, aspect, ops, neighborBounds = null, bustOverride = null) {
  if (!lm || lm.length < 29 || !hasActiveBodyReshape(params)) return ops;

  const leftWall = neighborBounds && Number.isFinite(neighborBounds.leftX) ? neighborBounds.leftX : -1e6;
  const rightWall = neighborBounds && Number.isFinite(neighborBounds.rightX) ? neighborBounds.rightX : 1e6;

  const pushOp = (cx, cy, rx, ry, dx, dy, type, axX, axY) => {
    if (ops.count >= MAX_WARP_OPS) return;
    if (rx <= 1e-5 || ry <= 1e-5) return;

    let cX = cx;
    let rX = rx;
    let dX = dx;
    let dY = dy;
    if (cX < leftWall || cX > rightWall) {
      cX = clamp(cX, leftWall + 0.005, rightWall - 0.005);
    }
    const maxAllowedRx = Math.min(cX - leftWall, rightWall - cX);
    if (maxAllowedRx < rX && maxAllowedRx > 0.012) {
      const scale = maxAllowedRx / rX;
      rX = maxAllowedRx;
      if (type === 0) {
        const mag = Math.hypot(dX, dY);
        const cap = rX * 0.34;
        if (mag > cap && mag > 1e-6) {
          dX *= cap / mag;
          dY *= cap / mag;
        }
      } else {
        dX *= Math.max(0.45, scale);
      }
    } else if (maxAllowedRx <= 0.012) {
      return;
    }

    const o = ops.count * 4;
    ops.geom[o] = cX;
    ops.geom[o + 1] = cy;
    ops.geom[o + 2] = rX;
    ops.geom[o + 3] = ry;

    ops.param[o] = dX;
    ops.param[o + 1] = dY;
    ops.param[o + 2] = type;
    ops.param[o + 3] = 0;

    ops.axis[o] = axX[0];
    ops.axis[o + 1] = axX[1];
    ops.axis[o + 2] = axY[0];
    ops.axis[o + 3] = axY[1];
    ops.count++;
  };

  const hasShoulders = isVis(lm, 11, 0.14, 0.35) && isVis(lm, 12, 0.14, 0.35);
  if (!hasShoulders) return ops;

  const p11 = pt(lm, 11, aspect);
  const p12 = pt(lm, 12, aspect);
  const leftIdxSh = p12[0] <= p11[0] ? 12 : 11;
  const swapSides = leftIdxSh === 11;
  const idxL = {
    sh: swapSides ? 11 : 12,
    el: swapSides ? 13 : 14,
    hip: swapSides ? 23 : 24,
    knee: swapSides ? 25 : 26,
    ankle: swapSides ? 27 : 28,
    ear: swapSides ? 7 : 8,
  };
  const idxR = {
    sh: swapSides ? 12 : 11,
    el: swapSides ? 14 : 13,
    hip: swapSides ? 24 : 23,
    knee: swapSides ? 26 : 25,
    ankle: swapSides ? 28 : 27,
    ear: swapSides ? 8 : 7,
  };

  const shL = pt(lm, idxL.sh, aspect);
  const shR = pt(lm, idxR.sh, aspect);
  const shMid = lerpPt(shL, shR, 0.5);
  const shW = dist(shL, shR);
  if (shW < 0.025) return ops;

  const hasHips = lm[idxL.hip] && lm[idxR.hip] && lm[idxL.hip].y < 1.45 && lm[idxR.hip].y < 1.45;
  const hipL = hasHips ? pt(lm, idxL.hip, aspect) : add(shL, [0, -shW * 1.45]);
  const hipR = hasHips ? pt(lm, idxR.hip, aspect) : add(shR, [0, -shW * 1.45]);
  const hipMid = lerpPt(hipL, hipR, 0.5);

  const rawAxisX = normalize(sub(shR, shL));
  let axisY = hasHips ? normalize(sub(hipMid, shMid)) : [rawAxisX[1], -rawAxisX[0]];
  if (axisY[1] > 0) axisY = [-axisY[0], -axisY[1]];
  let axisX = [-axisY[1], axisY[0]];
  if (dot(axisX, rawAxisX) < 0) axisX = [-axisX[0], -axisX[1]];

  const torsoLen = Math.max(shW * 0.95, dist(shMid, hipMid));
  const bodyScale = Math.max(shW, torsoLen * 0.62);

  const overallT = (params.bodySlim || 0) / 100;
  const headT = (params.headSize || 0) / 100;
  const shoulderT = clamp((params.shoulderWidth || 0) / 50 + overallT * 0.34, -1.0, 1.15);
  const armT = clamp((params.armSlim || 0) / 100 + overallT * 0.48, 0.0, 1.2);
  const waistT = clamp((params.waistSlim || 0) / 100 + overallT * 0.72, 0.0, 1.25);
  const bellyT = clamp((params.bellySlim || 0) / 100 + overallT * 0.50, 0.0, 1.25);
  const hipT = clamp((params.hipWidth || 0) / 50 - overallT * 0.45, -1.15, 1.0);
  const thighT = clamp((params.thighSlim || 0) / 100 + overallT * 0.58, 0.0, 1.2);
  const calfT = clamp((params.calfSlim || 0) / 100 + overallT * 0.45, 0.0, 1.2);

  const bustSizeT = (params.bustSize || 0) / 50;
  const bustLiftT = (params.bustLift || 0) / 100;
  const bustGatherT = (params.bustGather || 0) / 50;
  const bustUpperT = (params.bustUpper || 0) / 50;
  const armpitT = (params.armpitSlim || 0) / 100;

  if (headT > 0.005) {
    let headCenter;
    let headR;
    const faceObj = normalizeFaceLandmarks(matchedFace);
    if (faceObj) {
      const fTop = pt(faceObj, 10, aspect);
      const fBot = pt(faceObj, 152, aspect);
      headCenter = lerpPt(fTop, fBot, 0.45);
      headR = Math.max(bodyScale * 0.34, dist(fTop, fBot) * 0.95);
    } else {
      const earL = pt(lm, idxL.ear, aspect);
      const earR = pt(lm, idxR.ear, aspect);
      headCenter = lerpPt(earL, earR, 0.5);
      headR = Math.max(bodyScale * 0.38, dist(earL, earR) * 1.15);
    }
    pushOp(headCenter[0], headCenter[1], headR * 1.15, headR * 1.25, -headT * 0.14, 0, 1, axisX, axisY);
  }

  if (Math.abs(shoulderT) > 0.01) {
    const outerL = add(shL, mul(axisX, -0.14 * bodyScale));
    const outerR = add(shR, mul(axisX, 0.14 * bodyScale));
    const dL = mul(axisX, shoulderT * 0.14 * bodyScale);
    const dR = mul(axisX, -shoulderT * 0.14 * bodyScale);
    pushOp(outerL[0], outerL[1], 0.44 * bodyScale, 0.42 * bodyScale, dL[0], dL[1], 0, axisX, axisY);
    pushOp(outerR[0], outerR[1], 0.44 * bodyScale, 0.42 * bodyScale, dR[0], dR[1], 0, axisX, axisY);
  }

  if (armT > 0.005) {
    for (const [sIdx, eIdx] of [[idxL.sh, idxL.el], [idxR.sh, idxR.el]]) {
      if (!isVis(lm, eIdx, 0.28, 0.15)) continue;
      const pSh = pt(lm, sIdx, aspect);
      const pEl = pt(lm, eIdx, aspect);
      const armLen = dist(pSh, pEl);
      if (armLen < bodyScale * 0.22) continue;
      const armAxisY = normalize(sub(pEl, pSh));
      const armAxisX = [-armAxisY[1], armAxisY[0]];
      const armMid = lerpPt(pSh, pEl, 0.46);
      pushOp(armMid[0], armMid[1], Math.max(0.22 * bodyScale, armLen * 0.34), armLen * 0.56, -armT * 0.26, 0, 2, armAxisX, armAxisY);
    }
  }

  if (
    Math.abs(bustSizeT) > 0.01 ||
    bustLiftT > 0.005 ||
    Math.abs(bustGatherT) > 0.01 ||
    Math.abs(bustUpperT) > 0.01 ||
    armpitT > 0.005
  ) {
    const ba = computeBustAnchors(lm, matchedFace, aspect, bustOverride);
    if (ba) {
      const { bustL, bustR, cupRx, cupRy } = ba;
      const bScale = ba.bodyScale;
      const bTorso = ba.torsoLen;
      const bMid = lerpPt(bustL, bustR, 0.5);

      if (Math.abs(bustSizeT) > 0.01) {
        pushOp(bustL[0], bustL[1], cupRx, cupRy, bustSizeT * 0.27, 0, 1, axisX, axisY);
        pushOp(bustR[0], bustR[1], cupRx, cupRy, bustSizeT * 0.27, 0, 1, axisX, axisY);
        const lowL = add(bustL, add(mul(axisX, -0.05 * bScale), mul(axisY, 0.035 * bTorso)));
        const lowR = add(bustR, add(mul(axisX, 0.05 * bScale), mul(axisY, 0.035 * bTorso)));
        const outL = add(mul(axisX, -bustSizeT * 0.06 * bScale), mul(axisY, bustSizeT * 0.015 * bTorso));
        const outR = add(mul(axisX, bustSizeT * 0.06 * bScale), mul(axisY, bustSizeT * 0.015 * bTorso));
        pushOp(lowL[0], lowL[1], cupRx * 0.85, cupRy * 0.82, outL[0], outL[1], 0, axisX, axisY);
        pushOp(lowR[0], lowR[1], cupRx * 0.85, cupRy * 0.82, outR[0], outR[1], 0, axisX, axisY);
      }

      if (bustLiftT > 0.005) {
        const underL = add(bustL, mul(axisY, 0.06 * bTorso));
        const underR = add(bustR, mul(axisY, 0.06 * bTorso));
        const liftVec = mul(axisY, -bustLiftT * 0.11 * bTorso);
        pushOp(underL[0], underL[1], cupRx * 1.02, 0.19 * bTorso, liftVec[0], liftVec[1], 0, axisX, axisY);
        pushOp(underR[0], underR[1], cupRx * 1.02, 0.19 * bTorso, liftVec[0], liftVec[1], 0, axisX, axisY);
      }

      if (Math.abs(bustGatherT) > 0.01) {
        const flankL = add(bustL, mul(axisX, -0.10 * bScale));
        const flankR = add(bustR, mul(axisX, 0.10 * bScale));
        const dL = add(mul(axisX, bustGatherT * 0.095 * bScale), mul(axisY, -Math.max(0, bustGatherT) * 0.028 * bTorso));
        const dR = add(mul(axisX, -bustGatherT * 0.095 * bScale), mul(axisY, -Math.max(0, bustGatherT) * 0.028 * bTorso));
        pushOp(flankL[0], flankL[1], 0.23 * bScale, 0.20 * bTorso, dL[0], dL[1], 0, axisX, axisY);
        pushOp(flankR[0], flankR[1], 0.23 * bScale, 0.20 * bTorso, dR[0], dR[1], 0, axisX, axisY);
      }

      if (Math.abs(bustUpperT) > 0.01) {
        const upL = add(lerpPt(bustL, bMid, 0.15), mul(axisY, -0.075 * bTorso));
        const upR = add(lerpPt(bustR, bMid, 0.15), mul(axisY, -0.075 * bTorso));
        pushOp(upL[0], upL[1], 0.21 * bScale, 0.15 * bTorso, 0, bustUpperT * 0.26, 2, axisX, axisY);
        pushOp(upR[0], upR[1], 0.21 * bScale, 0.15 * bTorso, 0, bustUpperT * 0.26, 2, axisX, axisY);
      }

      if (armpitT > 0.005) {
        const axMid = add(shMid, mul(axisY, 0.26 * bTorso));
        const axL = add(axMid, mul(axisX, -0.40 * bScale));
        const axR = add(axMid, mul(axisX, 0.40 * bScale));
        const dL = mul(axisX, armpitT * 0.11 * bScale);
        const dR = mul(axisX, -armpitT * 0.11 * bScale);
        pushOp(axL[0], axL[1], 0.23 * bScale, 0.16 * bTorso, dL[0], dL[1], 0, axisX, axisY);
        pushOp(axR[0], axR[1], 0.23 * bScale, 0.16 * bTorso, dR[0], dR[1], 0, axisX, axisY);
      }
    }
  }

  if (waistT > 0.005 && hasHips) {
    const waistMid = lerpPt(shMid, hipMid, 0.68);
    const waistL = add(waistMid, mul(axisX, -0.44 * bodyScale));
    const waistR = add(waistMid, mul(axisX, 0.44 * bodyScale));
    const ryW = 0.35 * torsoLen;

    const dL = mul(axisX, waistT * 0.165 * bodyScale);
    const dR = mul(axisX, -waistT * 0.165 * bodyScale);
    pushOp(waistL[0], waistL[1], 0.48 * bodyScale, ryW, dL[0], dL[1], 0, axisX, axisY);
    pushOp(waistR[0], waistR[1], 0.48 * bodyScale, ryW, dR[0], dR[1], 0, axisX, axisY);
    pushOp(waistMid[0], waistMid[1], 0.68 * bodyScale, ryW * 0.95, -waistT * 0.14, 0, 2, axisX, axisY);
  }

  if (bellyT > 0.005 && hasHips) {
    const bellyMid = lerpPt(shMid, hipMid, 0.86);
    const bellyL = add(bellyMid, mul(axisX, -0.46 * bodyScale));
    const bellyR = add(bellyMid, mul(axisX, 0.46 * bodyScale));
    const ryB = 0.30 * torsoLen;
    const dL = mul(axisX, bellyT * 0.16 * bodyScale);
    const dR = mul(axisX, -bellyT * 0.16 * bodyScale);
    pushOp(bellyL[0], bellyL[1], 0.46 * bodyScale, ryB, dL[0], dL[1], 0, axisX, axisY);
    pushOp(bellyR[0], bellyR[1], 0.46 * bodyScale, ryB, dR[0], dR[1], 0, axisX, axisY);
    pushOp(bellyMid[0], bellyMid[1], 0.64 * bodyScale, ryB, -bellyT * 0.15, 0, 2, axisX, axisY);
  }

  if (Math.abs(hipT) > 0.01 && isVis(lm, idxL.hip, 0.22, 0.15) && isVis(lm, idxR.hip, 0.22, 0.15)) {
    const hipCenter = lerpPt(shMid, hipMid, 1.03);
    const outerHipL = add(hipCenter, mul(axisX, -0.48 * bodyScale));
    const outerHipR = add(hipCenter, mul(axisX, 0.48 * bodyScale));
    const dL = mul(axisX, -hipT * 0.145 * bodyScale);
    const dR = mul(axisX, hipT * 0.145 * bodyScale);
    pushOp(outerHipL[0], outerHipL[1], 0.48 * bodyScale, 0.34 * torsoLen, dL[0], dL[1], 0, axisX, axisY);
    pushOp(outerHipR[0], outerHipR[1], 0.48 * bodyScale, 0.34 * torsoLen, dR[0], dR[1], 0, axisX, axisY);
  }

  if (thighT > 0.005) {
    for (const [hIdx, kIdx] of [[idxL.hip, idxL.knee], [idxR.hip, idxR.knee]]) {
      if (!isVis(lm, hIdx, 0.25, 0.15) || !isVis(lm, kIdx, 0.25, 0.15)) continue;
      const pHip = pt(lm, hIdx, aspect);
      const pKnee = pt(lm, kIdx, aspect);
      const thighLen = dist(pHip, pKnee);
      if (thighLen < bodyScale * 0.30) continue;
      const tAxisY = normalize(sub(pKnee, pHip));
      const tAxisX = [-tAxisY[1], tAxisY[0]];
      const tMid = lerpPt(pHip, pKnee, 0.44);
      pushOp(tMid[0], tMid[1], Math.max(0.26 * bodyScale, thighLen * 0.32), thighLen * 0.56, -thighT * 0.25, 0, 2, tAxisX, tAxisY);
    }
  }

  if (calfT > 0.005) {
    for (const [kIdx, aIdx] of [[idxL.knee, idxL.ankle], [idxR.knee, idxR.ankle]]) {
      if (!isVis(lm, kIdx, 0.25, 0.12) || !isVis(lm, aIdx, 0.25, 0.15)) continue;
      const pKnee = pt(lm, kIdx, aspect);
      const pAnkle = pt(lm, aIdx, aspect);
      const shinLen = dist(pKnee, pAnkle);
      if (shinLen < bodyScale * 0.26) continue;
      const sAxisY = normalize(sub(pAnkle, pKnee));
      const sAxisX = [-sAxisY[1], sAxisY[0]];
      const cMid = lerpPt(pKnee, pAnkle, 0.38);
      pushOp(cMid[0], cMid[1], Math.max(0.20 * bodyScale, shinLen * 0.28), shinLen * 0.52, -calfT * 0.26, 0, 2, sAxisX, sAxisY);
    }
  }

  return ops;
}

/**
 * Compile Face + Body warp ops & vertical stretch across all persons (supporting per-person edits & bust overrides).
 * @param {Array} roster - result of buildPersonRoster(faces, poses)
 * @param {Object} globalParams - combined face+body params applied when perPersonParams[i] is absent
 * @param {Object} perPersonParams - map { [idx]: params } for individual group edits
 * @param {Object} bustOverrides - map { [idx]: { leftUv, rightUv } }
 * @param {number} aspect - sw / sh
 */
export function compileReshapePlan(roster, globalParams, perPersonParams, bustOverrides, aspect) {
  const ops = createWarpOpBuffer();
  if (!roster || roster.length === 0) {
    return {
      ops,
      stretch: { legOut: [0, 0, 0, 0], legSrc: [0, 0, 0, 0], heightOut: [0, 0, 0, 0], heightSrc: [0, 0, 0, 0], active: false },
    };
  }

  // Compute strict neighbor walls in isotropic X so adjacent people in group photos never bleed into each other
  const xs = roster.map((p) => p.sortX * aspect);
  const allPoses = [];
  const allFaces = [];
  let maxLeg = 0;
  let maxHeight = 0;

  for (let i = 0; i < roster.length; i++) {
    const person = roster[i];
    const p = (perPersonParams && perPersonParams[i]) ? perPersonParams[i] : globalParams;
    const leftX = i > 0 ? 0.5 * (xs[i - 1] + xs[i]) : -1e6;
    const rightX = i < roster.length - 1 ? 0.5 * (xs[i] + xs[i + 1]) : 1e6;
    const bounds = roster.length > 1 ? { leftX, rightX } : null;

    if (person.face) {
      allFaces.push(person.face);
      appendFaceWarpOps(person.face, p, aspect, ops);
    }
    if (person.pose) {
      allPoses.push(person.pose);
      const ov = (bustOverrides && bustOverrides[i]) || null;
      appendOneBodyWarpOps(person.pose, person.face, p, aspect, ops, bounds, ov);
    }
    maxLeg = Math.max(maxLeg, p?.legLength || 0);
    maxHeight = Math.max(maxHeight, p?.heightBoost || 0);
  }

  const stretch = buildVerticalStretch(allPoses, allFaces, { legLength: maxLeg, heightBoost: maxHeight });
  return { ops, stretch };
}
