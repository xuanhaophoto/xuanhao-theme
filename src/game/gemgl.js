// Đá 3D dựng trực tiếp mỗi khung hình (game Săn đá): cùng shader với core/xtal3d.js, ngữ cảnh WebGL riêng phủ cả màn.
// Mỗi viên vẽ trong một ô vuông nhỏ (viewport) nên xoay, nghiêng, trôi đều mượt theo đúng tần số quét của màn hình.
import { gemSource } from '../core/xtal3d.js';
import { SHAPES, triangles } from './gemcut.js';

// mảnh vụn: tứ diện lệch, vài mặt cắt khác sắc độ
function shardMesh() {
  const P = [[0.05, 1.1, 0.1], [0.75, -0.35, 0.3], [-0.6, -0.5, 0.55], [-0.1, -0.2, -0.75]], data = [];
  [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]].forEach(([a, b, c], f) => {
    const A = P[a], B = P[b], C = P[c], u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const d = Math.hypot(...n) || 1, out = n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) < 0 ? -1 : 1;
    n = n.map((x) => (x / d) * out);
    for (const q of [A, B, C]) data.push(...q, ...n, [0.9, 0.35, 0.65, 0.15][f]);
  });
  return new Float32Array(data);
}

export function createGems() {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const src = gemSource();
  // shift: mảnh vỡ được dời về tâm riêng để xoay quanh chính nó (vẫn giữ vân sáng cũ); zoff: giữ đúng trước sau khi ghép các mảnh
  const VS = src.VS.replace('uniform float spin,', 'uniform vec3 shift; uniform float zoff;\nuniform float spin,').replace('vP = p;', 'vP = p + shift;').replace('-w.z * 0.3 * size', '-(w.z + zoff) * 0.3 * size');
  // tone âm = mặt gãy mới: sáng như ruột pha lê, có vân và loé theo hướng mặt
  const FS = src.FS.slice(0, src.FS.lastIndexOf('}')) + `  if (vTone < -0.5) {
    float f = fbm(vP * 3.6 + seed), glint = pow(max(dot(N, normalize(vec3(-0.4, 0.55, 0.74))), 0.0), 6.0);
    vec3 in1 = mix(cM, cL, smoothstep(0.28, 0.74, f)) * (0.92 + 0.5 * abs(N.z)) + 0.1;
    gl_FragColor = vec4(in1 + vec3(1.0) * (glint * 0.55 + smoothstep(0.68, 0.82, f) * 0.35), 1.0);
  }
}`;
  const meshes = { ...Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, triangles(v.parts)])), shard: shardMesh() };
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg);
  if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) { console.warn('[gemgl]', gl.getProgramInfoLog(pg)); return null; }
  gl.useProgram(pg);
  const attrs = [['p', 3, 0], ['n', 3, 12], ['tone', 1, 24]].map(([name, len, off]) => [gl.getAttribLocation(pg, name), len, off]);
  const buffers = Object.fromEntries(Object.entries(meshes).map(([k, data]) => { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return [k, { buf, count: data.length / 7 }]; }));
  const U = Object.fromEntries(['spin', 'lean', 'size', 'wide', 'tip', 'at', 't', 'power', 'seed', 'ramp', 'cD', 'cM', 'cL', 'cA', 'shift', 'zoff'].map((k) => [k, gl.getUniformLocation(pg, k)]));
  gl.enable(gl.DEPTH_TEST);
  const live = gl.createBuffer(); // lưới mảnh vỡ nạp lại mỗi khung (vài chục mảnh nhỏ, rất nhẹ)
  const bind = (buf) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [l, len, off] of attrs) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, len, gl.FLOAT, false, 28, off); } };
  const rgb01 = new Map(), color = (pal) => { let c = rgb01.get(pal); if (!c) rgb01.set(pal, (c = ['d', 'm', 'l', 'a'].map((k) => pal[k].map((v) => v / 255)))); return c; };

  return {
    canvas: cv,
    resize(w, h) { cv.width = w; cv.height = h; },
    // list: { x, y, d (cạnh ô vuông), pal, shape, spin, lean, tip, t, seed, power, data?, shift?, zoff?, keep? } — đơn vị điểm ảnh thật của canvas
    render(list) {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let shape = '';
      for (const o of list) {
        let count;
        if (o.data) { shape = ''; bind(live); gl.bufferData(gl.ARRAY_BUFFER, o.data, gl.STREAM_DRAW); count = o.data.length / 7; }
        else { if (o.shape !== shape) { shape = o.shape; bind(buffers[shape].buf); } count = buffers[shape].count; }
        const vp = Math.ceil(o.d) + 4, left = o.x - vp / 2, bottom = cv.height - o.y - vp / 2, vx = Math.floor(left), vy = Math.floor(bottom);
        gl.viewport(vx, vy, vp, vp);
        gl.uniform2f(U.at, ((left - vx) * 2) / vp, ((bottom - vy) * 2) / vp); // bù phần lẻ điểm ảnh để trôi chậm không rung
        gl.uniform1f(U.size, (0.8 * o.d) / vp); gl.uniform1f(U.wide, 0.9);
        gl.uniform1f(U.spin, o.spin); gl.uniform1f(U.lean, o.lean); gl.uniform1f(U.tip, o.tip);
        gl.uniform1f(U.t, o.t); gl.uniform1f(U.seed, o.seed); gl.uniform1f(U.power, o.power);
        const c = color(o.pal);
        gl.uniform1f(U.ramp, o.pal.ramp ?? 1); gl.uniform3fv(U.cD, c[0]); gl.uniform3fv(U.cM, c[1]); gl.uniform3fv(U.cL, c[2]); gl.uniform3fv(U.cA, c[3]);
        gl.uniform3fv(U.shift, o.shift || [0, 0, 0]); gl.uniform1f(U.zoff, o.zoff || 0);
        if (!o.keep) gl.clear(gl.DEPTH_BUFFER_BIT); // viên sau đè viên trước (keep: mảnh cùng một viên)
        gl.drawArrays(gl.TRIANGLES, 0, count);
      }
    },
  };
}
