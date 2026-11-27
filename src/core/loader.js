// Lá khẩu 6 lá (dùng cho menu điện thoại). Màn loading / chuyển trang nằm ở core/curtain.js.
export function buildIris(svg, n = 6, R = 260) {
  const ns = 'http://www.w3.org/2000/svg';
  const blades = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const g = document.createElementNS(ns, 'g');
    const p = document.createElementNS(ns, 'path');
    const s = (360 / n / 2 + 14) * (Math.PI / 180);
    const x1 = Math.cos(a - s) * R, y1 = Math.sin(a - s) * R;
    const x2 = Math.cos(a + s) * R, y2 = Math.sin(a + s) * R;
    // lá khẩu cong nhẹ, mũi chạm tâm
    p.setAttribute('d', `M ${Math.cos(a + 2.4) * 14} ${Math.sin(a + 2.4) * 14} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`);
    g.appendChild(p);
    svg.appendChild(g);
    blades.push({ el: g, a });
  }
  return blades;
}

// p = 0: khép kín, p = 1: mở toang. Tự ghi transform cho chắc (không phụ thuộc svgOrigin)
export function setIris(blades, p) {
  blades.p = p;
  blades.forEach((b) => b.el.setAttribute('transform', `translate(${Math.cos(b.a) * 230 * p} ${Math.sin(b.a) * 230 * p}) rotate(${40 * p})`));
}
export function irisTween(gsap, blades, open, opts = {}) {
  const o = { p: blades.p ?? 0 };
  return gsap.to(o, {
    p: open ? 1 : 0,
    duration: opts.duration ?? 1.1,
    ease: opts.ease ?? 'power3.inOut',
    onUpdate: () => setIris(blades, o.p),
  });
}
