// Nền sáng dùng chung (About, Portfolio): bụi bay trong nắng + đèn rọi theo chuột. Vệt sáng, vệt nắng, lưới, hạt phim là CSS (styles/lightbg.css)
export function initLightBg(gsap, reduced) {
  const bg = document.querySelector('.xh-bg');
  if (!bg || reduced) return;
  const r = gsap.utils.random;
  for (let i = 0; i < 22; i++) {
    const d = document.createElement('i');
    d.className = 'xh-bg__dust';
    d.style.cssText = `left:${r(0, 100)}%;--s:${r(2, 5)}px;--o:${r(0.35, 0.9)};--x:${r(-12, 12)}vw;--d:${r(16, 30)}s;--w:-${r(0, 30)}s`;
    bg.append(d);
  }
  if (matchMedia('(pointer: fine)').matches) {
    const spot = bg.querySelector('.xh-bg__spot');
    const sx = gsap.quickTo(spot, 'x', { duration: 1.4, ease: 'power3.out' });
    const sy = gsap.quickTo(spot, 'y', { duration: 1.4, ease: 'power3.out' });
    addEventListener('pointermove', (e) => { bg.classList.add('has-spot'); sx(e.clientX); sy(e.clientY); }, { passive: true });
  }
}
