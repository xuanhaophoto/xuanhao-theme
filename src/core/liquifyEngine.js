// Unified GPU Liquify + Manual Brush Engine (WebGL2 RGBA16F/RGBA32F + WebGL1 16-bit CPU fallback).
// Produces a delta-UV displacement map sampled by photoeditor.js BEFORE Skin & Makeup so everything stays 100% in sync!

import { MAX_WARP_OPS } from './faceReshape.js';

const VS_300 = `#version 300 es
in vec2 p;
out vec2 vUv;
void main() {
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Photoshop-grade Semi-Lagrangian GPU Liquify Brush Dab (push, pinch, bloat, freeze, erase, clearWarp, clearFreeze)
const BRUSH_FRAG_300 = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uWarpTex;
uniform float uAspect;
uniform vec2 uPrevUv;
uniform vec2 uCurrUv;
uniform float uRadius;
uniform float uStrength;
uniform int uMode; // 0=push, 1=pinch, 2=bloat, 3=freeze, 4=erase, 5=clearWarp, 6=clearFreeze
out vec4 fragColor;

void main() {
  vec4 cur = texture(uWarpTex, vUv);
  if (uMode == 5) { fragColor = vec4(0.0, 0.0, cur.b, 0.0); return; }
  if (uMode == 6) { fragColor = vec4(cur.rg, 0.0, 0.0); return; }

  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec2 c = vec2(uCurrUv.x * uAspect, uCurrUv.y);
  vec2 rel = p - c;
  float r = length(rel) / max(uRadius, 1e-4);
  if (r >= 1.0) { fragColor = cur; return; }

  float w = 1.0 - r * r;
  w = w * w;

  if (uMode == 3) {
    float nf = clamp(cur.b + w * (0.45 + uStrength * 0.55), 0.0, 1.0);
    fragColor = vec4(cur.rg, nf, 0.0);
    return;
  }
  if (uMode == 4) {
    float fw = clamp(w * (0.20 + uStrength * 0.55), 0.0, 1.0);
    fragColor = vec4(cur.rg * (1.0 - fw), cur.b * (1.0 - clamp(w * 0.75, 0.0, 1.0)), 0.0);
    return;
  }

  float allow = 1.0 - clamp(cur.b, 0.0, 1.0);
  if (allow <= 1e-3) { fragColor = cur; return; }

  vec2 stepUv = vec2(0.0);
  if (uMode == 0) {
    vec2 deltaUv = uCurrUv - uPrevUv;
    vec2 deltaIso = vec2(deltaUv.x * uAspect, deltaUv.y);
    float dLen = length(deltaIso);
    float maxStep = uRadius * 0.35;
    if (dLen > maxStep) deltaUv *= (maxStep / dLen);
    stepUv = -deltaUv * (w * (0.45 + uStrength * 0.55) * allow);
  } else if (uMode == 1) {
    vec2 relUv = vec2(rel.x / uAspect, rel.y);
    stepUv = relUv * (0.14 * uStrength * w * allow);
  } else if (uMode == 2) {
    vec2 relUv = vec2(rel.x / uAspect, rel.y);
    stepUv = -relUv * (0.14 * uStrength * w * allow);
  }

  vec2 prevUv = clamp(vUv + stepUv, vec2(0.0), vec2(1.0));
  vec4 prevSample = texture(uWarpTex, prevUv);
  float srcAllow = 1.0 - clamp(prevSample.b, 0.0, 1.0);
  stepUv *= mix(0.25, 1.0, srcAllow);
  prevUv = clamp(vUv + stepUv, vec2(0.0), vec2(1.0));
  vec2 prevDisp = texture(uWarpTex, prevUv).rg;

  vec2 composed = clamp((prevUv + prevDisp) - vUv, vec2(-0.38), vec2(0.38));
  fragColor = vec4(composed, cur.b, 0.0);
}`;

// Bake combined Manual Brush + Vertical Stretch + 256 C2 AI Ops into RGBA16F delta-UV (duv.x, duv.y, freezeMask, 0)
const BAKE_WARP_300 = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uBrushTex;
uniform int uHasBrush;
uniform float uAspect;
uniform int uOpCount;
uniform sampler2D uOpsTex;
uniform vec4 uLegOut;
uniform vec4 uLegSrc;
uniform vec4 uHeightOut;
uniform vec4 uHeightSrc;
out vec4 fragColor;

float evalStretchRaw(float y, vec4 outK, vec4 srcK) {
  float o1 = outK.x, o2 = outK.y, o3 = outK.z;
  float s1 = srcK.x, s2 = srcK.y, s3 = srcK.z;
  if (y <= o1) return o1 > 1e-4 ? (y / o1) * s1 : s1;
  if (y <= o2) return s1 + ((y - o1) / max(o2 - o1, 1e-4)) * (s2 - s1);
  if (y <= o3) return s2 + ((y - o2) / max(o3 - o2, 1e-4)) * (s3 - s2);
  return s3 + ((y - o3) / max(1.0 - o3, 1e-4)) * (1.0 - s3);
}

float applyVerticalStretchInv(float y, vec4 outK, vec4 srcK) {
  if (outK.w < 0.5) return y;
  float e = 0.016;
  float ym2 = evalStretchRaw(clamp(y - 2.0 * e, 0.0, 1.0), outK, srcK);
  float ym1 = evalStretchRaw(clamp(y - e,       0.0, 1.0), outK, srcK);
  float y0  = evalStretchRaw(clamp(y,           0.0, 1.0), outK, srcK);
  float yp1 = evalStretchRaw(clamp(y + e,       0.0, 1.0), outK, srcK);
  float yp2 = evalStretchRaw(clamp(y + 2.0 * e, 0.0, 1.0), outK, srcK);
  float sm = (ym2 + 4.0 * ym1 + 6.0 * y0 + 4.0 * yp1 + yp2) / 16.0;
  float pin = smoothstep(0.0, 0.04, y) * smoothstep(1.0, 0.96, y);
  return mix(y0, sm, pin);
}

void main() {
  vec4 wf = uHasBrush == 1 ? texture(uBrushTex, vUv) : vec4(0.0);
  vec2 uvCur = vUv;
  bool warped = false;
  if (uHasBrush == 1 && (abs(wf.x) > 1e-6 || abs(wf.y) > 1e-6)) {
    uvCur = clamp(uvCur + wf.xy, vec2(0.0), vec2(1.0));
    warped = true;
  }

  vec2 p = vec2(uvCur.x * uAspect, uvCur.y);

  if (uHeightOut.w > 0.5) {
    float ny = applyVerticalStretchInv(p.y, uHeightOut, uHeightSrc);
    if (abs(ny - p.y) > 1e-6) { p.y = ny; warped = true; }
  }
  if (uLegOut.w > 0.5) {
    float ny = applyVerticalStretchInv(p.y, uLegOut, uLegSrc);
    if (abs(ny - p.y) > 1e-6) { p.y = ny; warped = true; }
  }

  for (int i = 0; i < 256; i++) {
    if (i >= uOpCount) break;
    vec4 g  = texelFetch(uOpsTex, ivec2(i, 0), 0);
    vec4 pr = texelFetch(uOpsTex, ivec2(i, 1), 0);
    vec4 ax = texelFetch(uOpsTex, ivec2(i, 2), 0);

    vec2 rel = p - g.xy;
    vec2 axX = ax.xy;
    vec2 axY = ax.zw;
    float lx = dot(rel, axX);
    float ly = dot(rel, axY);
    float nx = lx / g.z;
    float ny = ly / g.w;
    float r2 = nx * nx + ny * ny;

    if (r2 < 1.0) {
      float w = 1.0 - r2;
      w = w * w;
      warped = true;
      if (pr.z < 0.5) {
        p -= pr.xy * w;
      } else if (pr.z < 1.5) {
        p -= rel * (pr.x * w);
      } else {
        p -= (axX * (lx * pr.x) + axY * (ly * pr.y)) * w;
      }
    }
  }

  if (!warped) {
    fragColor = vec4(0.0, 0.0, wf.b, 0.0);
    return;
  }
  vec2 srcUv = clamp(vec2(p.x / uAspect, p.y), vec2(0.0), vec2(1.0));
  fragColor = vec4(srcUv - vUv, wf.b, 0.0);
}`;

const MODE_MAP = { push: 0, pinch: 1, bloat: 2, freeze: 3, erase: 4, clearWarp: 5, clearFreeze: 6 };

function evalStretchRawCPU(y, outK, srcK) {
  const [o1, o2, o3] = outK;
  const [s1, s2, s3] = srcK;
  if (y <= o1) return o1 > 1e-4 ? (y / o1) * s1 : s1;
  if (y <= o2) return s1 + ((y - o1) / Math.max(o2 - o1, 1e-4)) * (s2 - s1);
  if (y <= o3) return s2 + ((y - o2) / Math.max(o3 - o2, 1e-4)) * (s3 - s2);
  return s3 + ((y - o3) / Math.max(1.0 - o3, 1e-4)) * (1.0 - s3);
}

function applyStretchCPU(y, outK, srcK) {
  if (!outK || outK[3] < 0.5) return y;
  const cl = (v) => Math.max(0, Math.min(1, v));
  const e = 0.016;
  const sm = (
    evalStretchRawCPU(cl(y - 2 * e), outK, srcK) +
    4 * evalStretchRawCPU(cl(y - e), outK, srcK) +
    6 * evalStretchRawCPU(cl(y), outK, srcK) +
    4 * evalStretchRawCPU(cl(y + e), outK, srcK) +
    evalStretchRawCPU(cl(y + 2 * e), outK, srcK)
  ) / 16;
  const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const pin = ss(0, 0.04, y) * ss(1, 0.96, y);
  const y0 = evalStretchRawCPU(cl(y), outK, srcK);
  return y0 + (sm - y0) * pin;
}

export function createLiquifyEngine(gl, isWebGL2, halfFloatOk, quadBuf) {
  const useGpu = !!(isWebGL2 && halfFloatOk);

  const compile300 = (fsSrc, uniforms) => {
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, VS_300); gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) { console.warn('[Liquify] VS:', gl.getShaderInfoLog(vs)); return null; }
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) { console.warn('[Liquify] FS:', gl.getShaderInfoLog(fs)); return null; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[Liquify] Link:', gl.getProgramInfoLog(prog)); return null; }
    const U = {};
    for (const k of uniforms) U[k] = gl.getUniformLocation(prog, k);
    return { prog, U };
  };

  let brushProg = null, bakeProg = null;
  let gpuActive = false;
  if (useGpu) {
    brushProg = compile300(BRUSH_FRAG_300, ['uWarpTex', 'uAspect', 'uPrevUv', 'uCurrUv', 'uRadius', 'uStrength', 'uMode']);
    bakeProg = compile300(BAKE_WARP_300, ['uBrushTex', 'uHasBrush', 'uAspect', 'uOpCount', 'uOpsTex', 'uLegOut', 'uLegSrc', 'uHeightOut', 'uHeightSrc']);
    gpuActive = !!(brushProg && bakeProg);
  }

  const mkTex = (filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  const fbo = gl.createFramebuffer();
  const opsTex = gpuActive ? mkTex(gl.NEAREST) : null;
  const brushA = gpuActive ? mkTex(gl.LINEAR) : null;
  const brushB = gpuActive ? mkTex(gl.LINEAR) : null;
  const warpTex = mkTex(gpuActive ? gl.LINEAR : gl.NEAREST);
  const warpIntTex = gpuActive ? mkTex(gl.LINEAR) : null;

  if (gpuActive) {
    gl.bindTexture(gl.TEXTURE_2D, opsTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAX_WARP_OPS, 3, 0, gl.RGBA, gl.FLOAT, new Float32Array(MAX_WARP_OPS * 3 * 4));
  }

  let sw = 1, sh = 1, aspect = 1;
  let bw = 1, bh = 1, ww = 1, wh = 1, iww = 1, iwh = 1;
  let brushSrc = brushA, brushDst = brushB;
  let strokes = []; // [{ m: 'push'|..., r, s, pts: [u0, v0, u1, v1, ...] }]
  let activeStroke = null;
  let hasManualWarp = false;
  let hasFreeze = false;
  let curOps = { count: 0, geom: new Float32Array(MAX_WARP_OPS * 4), param: new Float32Array(MAX_WARP_OPS * 4), axis: new Float32Array(MAX_WARP_OPS * 4) };
  let curStretch = { legOut: [0, 0, 0, 0], legSrc: [0, 0, 0, 0], heightOut: [0, 0, 0, 0], heightSrc: [0, 0, 0, 0], active: false };
  let dirtyFullBake = true, dirtyIntBake = true, usingInt = false;
  const markDirtyBake = () => { dirtyFullBake = true; dirtyIntBake = true; };

  // CPU fallback grid (WebGL1)
  let cpuBrush = new Float32Array(3); // (dx, dy, freeze) per cell
  const opsPacked = new Float32Array(MAX_WARP_OPS * 3 * 4);

  const allocGpuTex = (t, w, h) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  };

  const bindQuad = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };

  const clearGpuBrush = () => {
    if (!gpuActive) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, bw, bh);
    for (const t of [brushA, brushB]) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    brushSrc = brushA;
    brushDst = brushB;
  };

  const applyGpuDab = (modeIdx, prevU, prevV, currU, currV, radiusIso, strength) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, brushDst, 0);
    gl.viewport(0, 0, bw, bh);
    gl.useProgram(brushProg.prog);
    bindQuad();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, brushSrc);
    gl.uniform1i(brushProg.U.uWarpTex, 0);
    gl.uniform1f(brushProg.U.uAspect, aspect);
    gl.uniform2f(brushProg.U.uPrevUv, prevU, prevV);
    gl.uniform2f(brushProg.U.uCurrUv, currU, currV);
    gl.uniform1f(brushProg.U.uRadius, radiusIso);
    gl.uniform1f(brushProg.U.uStrength, strength);
    gl.uniform1i(brushProg.U.uMode, modeIdx);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const tmp = brushSrc; brushSrc = brushDst; brushDst = tmp;
  };

  const applyCpuDab = (modeIdx, prevU, prevV, currU, currV, radiusIso, strength) => {
    if (modeIdx === 5) { for (let i = 0; i < bw * bh; i++) { cpuBrush[i * 3] = 0; cpuBrush[i * 3 + 1] = 0; } return; }
    if (modeIdx === 6) { for (let i = 0; i < bw * bh; i++) { cpuBrush[i * 3 + 2] = 0; } return; }
    const cx = currU * aspect, cy = currV, r = Math.max(1e-4, radiusIso);
    const x0 = Math.max(0, Math.floor(((cx - r) / aspect) * bw));
    const x1 = Math.min(bw - 1, Math.ceil(((cx + r) / aspect) * bw));
    const y0 = Math.max(0, Math.floor((cy - r) * bh));
    const y1 = Math.min(bh - 1, Math.ceil((cy + r) * bh));
    let dU = currU - prevU, dV = currV - prevV;
    if (modeIdx === 0) {
      const dl = Math.hypot(dU * aspect, dV), maxS = r * 0.35;
      if (dl > maxS && dl > 1e-6) { dU *= maxS / dl; dV *= maxS / dl; }
    }
    const snap = modeIdx <= 2 ? Float32Array.from(cpuBrush) : null;
    for (let y = y0; y <= y1; y++) {
      const v = (y + 0.5) / bh;
      for (let x = x0; x <= x1; x++) {
        const u = (x + 0.5) / bw;
        const rx = u * aspect - cx, ry = v - cy;
        const distN = Math.hypot(rx, ry) / r;
        if (distN >= 1) continue;
        const w0 = 1 - distN * distN, w = w0 * w0;
        const idx = (y * bw + x) * 3;
        if (modeIdx === 3) { cpuBrush[idx + 2] = Math.min(1, cpuBrush[idx + 2] + w * (0.45 + strength * 0.55)); continue; }
        if (modeIdx === 4) {
          const fw = Math.min(1, w * (0.20 + strength * 0.55));
          cpuBrush[idx] *= (1 - fw); cpuBrush[idx + 1] *= (1 - fw);
          cpuBrush[idx + 2] *= (1 - Math.min(1, w * 0.75));
          continue;
        }
        const allow = 1 - Math.max(0, Math.min(1, snap[idx + 2]));
        if (allow <= 1e-3) continue;
        let su = 0, sv = 0;
        if (modeIdx === 0) { su = -dU * w * (0.45 + strength * 0.55) * allow; sv = -dV * w * (0.45 + strength * 0.55) * allow; }
        else if (modeIdx === 1) { su = (rx / aspect) * 0.14 * strength * w * allow; sv = ry * 0.14 * strength * w * allow; }
        else if (modeIdx === 2) { su = -(rx / aspect) * 0.14 * strength * w * allow; sv = -ry * 0.14 * strength * w * allow; }
        const pu = Math.max(0, Math.min(1, u + su)), pv = Math.max(0, Math.min(1, v + sv));
        const sx = Math.min(bw - 1, Math.max(0, Math.floor(pu * bw))), sy = Math.min(bh - 1, Math.max(0, Math.floor(pv * bh)));
        const si = (sy * bw + sx) * 3;
        const srcAllow = 1 - Math.max(0, Math.min(1, snap[si + 2]));
        const fsu = su * (0.25 + 0.75 * srcAllow), fsv = sv * (0.25 + 0.75 * srcAllow);
        const fpu = Math.max(0, Math.min(1, u + fsu)), fpv = Math.max(0, Math.min(1, v + fsv));
        const fx = Math.min(bw - 1, Math.max(0, Math.floor(fpu * bw))), fy = Math.min(bh - 1, Math.max(0, Math.floor(fpv * bh)));
        const fi = (fy * bw + fx) * 3;
        cpuBrush[idx] = Math.max(-0.38, Math.min(0.38, (fpu + snap[fi]) - u));
        cpuBrush[idx + 1] = Math.max(-0.38, Math.min(0.38, (fpv + snap[fi + 1]) - v));
      }
    }
  };

  const dabRaw = (modeIdx, prevU, prevV, currU, currV, radiusIso, strength) => {
    if (gpuActive) applyGpuDab(modeIdx, prevU, prevV, currU, currV, radiusIso, strength);
    else applyCpuDab(modeIdx, prevU, prevV, currU, currV, radiusIso, strength);
  };

  const replayAllStrokes = () => {
    if (gpuActive) clearGpuBrush();
    else cpuBrush.fill(0);
    hasManualWarp = false;
    hasFreeze = false;
    for (const st of strokes) {
      const mi = MODE_MAP[st.m];
      if (mi === undefined) continue;
      if (mi === 5) { dabRaw(5, 0, 0, 0, 0, 0.1, 1); hasManualWarp = false; continue; }
      if (mi === 6) { dabRaw(6, 0, 0, 0, 0, 0.1, 1); hasFreeze = false; continue; }
      const pts = st.pts;
      if (!pts || pts.length < 2) continue;
      if (mi <= 2) hasManualWarp = true;
      if (mi === 3) hasFreeze = true;
      let pu = pts[0], pv = pts[1];
      if (mi !== 0) dabRaw(mi, pu, pv, pu, pv, st.r, st.s);
      for (let i = 2; i < pts.length; i += 2) {
        const cu = pts[i], cv = pts[i + 1];
        const distIso = Math.hypot((cu - pu) * aspect, cv - pv);
        const step = Math.max(0.002, st.r * (mi === 0 ? 0.22 : 0.25));
        const n = Math.max(1, Math.min(24, Math.ceil(distIso / step)));
        for (let k = 1; k <= n; k++) {
          const t0 = (k - 1) / n, t1 = k / n;
          dabRaw(mi, pu + (cu - pu) * t0, pv + (cv - pv) * t0, pu + (cu - pu) * t1, pv + (cv - pv) * t1, st.r, st.s);
        }
        pu = cu; pv = cv;
      }
    }
    markDirtyBake();
  };

  const uploadOps = () => {
    if (!gpuActive) return;
    opsPacked.set(curOps.geom, 0);
    opsPacked.set(curOps.param, MAX_WARP_OPS * 4);
    opsPacked.set(curOps.axis, MAX_WARP_OPS * 8);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, opsTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAX_WARP_OPS, 3, gl.RGBA, gl.FLOAT, opsPacked);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  };

  const bakeGpu = (useInt = false) => {
    const dstTex = useInt && warpIntTex ? warpIntTex : warpTex;
    const tw = useInt && warpIntTex ? iww : ww;
    const th = useInt && warpIntTex ? iwh : wh;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dstTex, 0);
    gl.viewport(0, 0, tw, th);
    gl.useProgram(bakeProg.prog);
    bindQuad();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, brushSrc);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, opsTex);
    gl.uniform1i(bakeProg.U.uBrushTex, 0);
    gl.uniform1i(bakeProg.U.uOpsTex, 1);
    gl.uniform1i(bakeProg.U.uHasBrush, (hasManualWarp || hasFreeze) ? 1 : 0);
    gl.uniform1f(bakeProg.U.uAspect, aspect);
    gl.uniform1i(bakeProg.U.uOpCount, curOps.count);
    gl.uniform4fv(bakeProg.U.uLegOut, curStretch.legOut);
    gl.uniform4fv(bakeProg.U.uLegSrc, curStretch.legSrc);
    gl.uniform4fv(bakeProg.U.uHeightOut, curStretch.heightOut);
    gl.uniform4fv(bakeProg.U.uHeightSrc, curStretch.heightSrc);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (useInt && warpIntTex) { dirtyIntBake = false; usingInt = true; }
    else { dirtyFullBake = false; usingInt = false; }
  };

  const bakeCpu = () => {
    // WebGL1 16-bit packed RGBA8 displacement grid (LIM = 0.4, matches photoeditor.js dspAt)
    const LIM = 0.4;
    const out = new Uint8Array(ww * wh * 4);
    const nOps = curOps.count;
    const G = curOps.geom, P = curOps.param, A = curOps.axis;
    const hasB = hasManualWarp || hasFreeze;
    for (let y = 0; y < wh; y++) {
      const v0 = (y + 0.5) / wh;
      for (let x = 0; x < ww; x++) {
        const u0 = (x + 0.5) / ww;
        let uc = u0, vc = v0;
        if (hasB) {
          const bi = (y * bw + x) * 3;
          uc = Math.max(0, Math.min(1, u0 + cpuBrush[bi]));
          vc = Math.max(0, Math.min(1, v0 + cpuBrush[bi + 1]));
        }
        let px = uc * aspect, py = vc;
        if (curStretch.heightOut[3] > 0.5) py = applyStretchCPU(py, curStretch.heightOut, curStretch.heightSrc);
        if (curStretch.legOut[3] > 0.5) py = applyStretchCPU(py, curStretch.legOut, curStretch.legSrc);
        for (let i = 0; i < nOps; i++) {
          const o = i * 4;
          const rx = px - G[o], ry = py - G[o + 1];
          const axX0 = A[o], axX1 = A[o + 1], axY0 = A[o + 2], axY1 = A[o + 3];
          const lx = rx * axX0 + ry * axX1;
          const ly = rx * axY0 + ry * axY1;
          const nx = lx / G[o + 2], ny = ly / G[o + 3];
          const r2 = nx * nx + ny * ny;
          if (r2 < 1) {
            const w0 = 1 - r2, w = w0 * w0;
            const tp = P[o + 2];
            if (tp < 0.5) { px -= P[o] * w; py -= P[o + 1] * w; }
            else if (tp < 1.5) { px -= rx * P[o] * w; py -= ry * P[o] * w; }
            else {
              px -= (axX0 * lx * P[o] + axY0 * ly * P[o + 1]) * w;
              py -= (axX1 * lx * P[o] + axY1 * ly * P[o + 1]) * w;
            }
          }
        }
        const su = Math.max(0, Math.min(1, px / aspect));
        const sv = Math.max(0, Math.min(1, py));
        const dx = Math.max(-LIM, Math.min(LIM, su - u0));
        const dy = Math.max(-LIM, Math.min(LIM, sv - v0));
        const ix = Math.round((dx + 0.5) * 65535);
        const iy = Math.round((dy + 0.5) * 65535);
        const k = (y * ww + x) * 4;
        out[k] = ix >> 8; out[k + 1] = ix & 255; out[k + 2] = iy >> 8; out[k + 3] = iy & 255;
      }
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, warpTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ww, wh, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    dirtyFullBake = false; dirtyIntBake = false; usingInt = false;
  };

  return {
    get isFloat() { return gpuActive; },
    get texture() { return (gpuActive && usingInt && warpIntTex) ? warpIntTex : warpTex; },
    get gridSize() { return (gpuActive && usingInt && warpIntTex) ? [iww, iwh] : [ww, wh]; },
    get active() { return curOps.count > 0 || curStretch.active || hasManualWarp || hasFreeze; },
    get hasWarp() { return curOps.count > 0 || curStretch.active || hasManualWarp; },
    get hasManual() { return hasManualWarp; },
    get hasFreeze() { return hasFreeze; },
    get strokes() { return strokes; },

    resize(w, h) {
      sw = Math.max(1, w); sh = Math.max(1, h); aspect = sw / sh;
      const maxDim = Math.max(sw, sh);
      if (gpuActive) {
        const bScale = Math.min(1, 1024 / maxDim);
        bw = Math.max(64, Math.round(sw * bScale));
        bh = Math.max(64, Math.round(sh * bScale));
        const wScale = Math.min(1, 1536 / maxDim);
        ww = Math.max(64, Math.round(sw * wScale));
        wh = Math.max(64, Math.round(sh * wScale));
        iww = Math.max(64, Math.round(ww / 2));
        iwh = Math.max(64, Math.round(wh / 2));
        allocGpuTex(brushA, bw, bh);
        allocGpuTex(brushB, bw, bh);
        allocGpuTex(warpTex, ww, wh);
        allocGpuTex(warpIntTex, iww, iwh);
        clearGpuBrush();
      } else {
        const cell = Math.max(2, Math.round(maxDim / 384));
        iww = ww = bw = Math.max(16, Math.ceil(sw / cell));
        iwh = wh = bh = Math.max(16, Math.ceil(sh / cell));
        cpuBrush = new Float32Array(bw * bh * 3);
      }
      strokes = [];
      activeStroke = null;
      hasManualWarp = false;
      hasFreeze = false;
      curOps = { count: 0, geom: new Float32Array(MAX_WARP_OPS * 4), param: new Float32Array(MAX_WARP_OPS * 4), axis: new Float32Array(MAX_WARP_OPS * 4) };
      curStretch = { legOut: [0, 0, 0, 0], legSrc: [0, 0, 0, 0], heightOut: [0, 0, 0, 0], heightSrc: [0, 0, 0, 0], active: false };
      markDirtyBake();
    },

    setPlan(ops, stretch) {
      curOps = ops || { count: 0, geom: new Float32Array(MAX_WARP_OPS * 4), param: new Float32Array(MAX_WARP_OPS * 4), axis: new Float32Array(MAX_WARP_OPS * 4) };
      curStretch = stretch || { legOut: [0, 0, 0, 0], legSrc: [0, 0, 0, 0], heightOut: [0, 0, 0, 0], heightSrc: [0, 0, 0, 0], active: false };
      uploadOps();
      markDirtyBake();
    },

    beginBrush(mode, u, v, radiusIso, strength) {
      const mi = MODE_MAP[mode];
      if (mi === undefined) return;
      activeStroke = { m: mode, r: radiusIso, s: strength, pts: [u, v] };
      if (mi <= 2) hasManualWarp = true;
      if (mi === 3) hasFreeze = true;
      if (mi !== 0) {
        dabRaw(mi, u, v, u, v, radiusIso, strength);
        markDirtyBake();
      }
    },

    moveBrush(u, v) {
      if (!activeStroke) return;
      const mi = MODE_MAP[activeStroke.m];
      const pts = activeStroke.pts;
      const pu = pts[pts.length - 2], pv = pts[pts.length - 1];
      const distIso = Math.hypot((u - pu) * aspect, v - pv);
      const minMove = activeStroke.r * 0.04;
      if (mi === 0 && distIso < minMove) return;
      const step = Math.max(0.002, activeStroke.r * (mi === 0 ? 0.22 : 0.25));
      const n = Math.max(1, Math.min(20, Math.ceil(distIso / step)));
      for (let k = 1; k <= n; k++) {
        const t0 = (k - 1) / n, t1 = k / n;
        dabRaw(mi, pu + (u - pu) * t0, pv + (v - pv) * t0, pu + (u - pu) * t1, pv + (v - pv) * t1, activeStroke.r, activeStroke.s);
      }
      pts.push(u, v);
      markDirtyBake();
    },

    endBrush() {
      if (activeStroke && activeStroke.pts.length >= 2) {
        strokes = [...strokes, activeStroke];
      }
      activeStroke = null;
      return strokes;
    },

    clearManualWarp() {
      strokes = [...strokes, { m: 'clearWarp', r: 0, s: 0, pts: [] }];
      dabRaw(5, 0, 0, 0, 0, 0.1, 1);
      hasManualWarp = false;
      markDirtyBake();
    },

    clearFreezeMask() {
      strokes = [...strokes, { m: 'clearFreeze', r: 0, s: 0, pts: [] }];
      dabRaw(6, 0, 0, 0, 0, 0.1, 1);
      hasFreeze = false;
      markDirtyBake();
    },

    clearAllManual() {
      strokes = [];
      activeStroke = null;
      if (gpuActive) clearGpuBrush();
      else cpuBrush.fill(0);
      hasManualWarp = false;
      hasFreeze = false;
      markDirtyBake();
    },

    setStrokes(list) {
      if (list === strokes) return;
      strokes = Array.isArray(list) ? list.slice() : [];
      activeStroke = null;
      replayAllStrokes();
    },

    ensureBaked(interactive = false) {
      if (!gpuActive) {
        if (!dirtyFullBake) return;
        bakeCpu();
        return;
      }
      const wantInt = !!(interactive && warpIntTex && Math.max(ww, wh) > 768);
      if (wantInt) {
        if (!dirtyFullBake) { usingInt = false; return; }
        if (!dirtyIntBake && usingInt) return;
        if (dirtyIntBake) bakeGpu(true);
        else usingInt = true;
        return;
      }
      usingInt = false;
      if (!dirtyFullBake) return;
      bakeGpu(false);
    },
  };
}
