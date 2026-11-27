// Nền phông giấy: vòng thang lấy nét + các vòng đồng tâm ở giữa.
// Luôn xoay chậm; cuộn trang thì quay nhanh theo (như vặn vòng lấy nét), rồi chậm dần về nhịp cũ.
export function initBackdrop(gsap, ScrollTrigger, { reduced }) {
  const svg = document.querySelector('.backdrop__rings');
  if (!svg) return;

  // thang khoảng cách như vòng lấy nét
  let ticks = '';
  for (let i = 0; i < 180; i++) {
    const big = i % 10 === 0;
    ticks += `<line x1="0" y1="${big ? -452 : -446}" x2="0" y2="-438" stroke-width="${big ? 1.4 : 0.8}" transform="rotate(${i * 2})"/>`;
  }
  const marks = ['0.5', '0.7', '1', '1.5', '2', '3', '5', '10', '∞'];
  const nums = marks.map((m, i) => `<text class="${m === '∞' ? 'bd-acc' : ''}" text-anchor="middle" transform="rotate(${-120 + i * 30}) translate(0 -468)">${m}</text>`).join('');
  // vạch chia nhỏ phía trong (như vòng khẩu độ)
  let inner = '';
  for (let i = 0; i < 72; i++) inner += `<line x1="0" y1="-262" x2="0" y2="${i % 6 === 0 ? -276 : -268}" stroke-width="0.8" transform="rotate(${i * 5})"/>`;

  svg.innerHTML = `
    <g fill="none" stroke="currentColor">
      <g class="bd-faint bd-a" stroke-width="1"><circle r="480"/></g>
      <g class="bd-faint bd-mid" stroke-width="1"><circle r="400" stroke-dasharray="2 10"/><circle r="310"/><circle r="220" stroke-dasharray="40 8"/></g>
      <g class="bd-faint bd-in">${inner}</g>
      <g class="bd-scale">${ticks}${nums}</g>
      <g class="bd-orbit"><circle r="355" class="bd-arc" pathLength="360" stroke-dasharray="26 334" stroke-width="1.5"/><circle class="bd-dot" cx="0" cy="-355" r="3.5"/></g>
    </g>`;

  if (reduced) return;
  const q = (c) => svg.querySelector(c);
  const rings = [
    { el: q('.bd-scale'), speed: 1.2, push: 1 },   // độ/giây và độ cộng thêm theo cuộn
    { el: q('.bd-mid'), speed: -0.9, push: -0.75 },
    { el: q('.bd-in'), speed: 2, push: 1.4 },
    { el: q('.bd-orbit'), speed: -4, push: -1.6 },
  ];
  rings.forEach((r) => { r.a = 0; r.set = gsap.quickSetter(r.el, 'rotate', 'deg'); gsap.set(r.el, { svgOrigin: '0 0' }); });

  // vận tốc cuộn → lực quay, giảm dần mượt
  let boost = 0, lastY = scrollY;
  gsap.ticker.add((_, dt) => {
    const s = dt / 1000;
    const y = window.__lenis ? window.__lenis.scroll : scrollY;
    const dy = y - lastY; lastY = y;
    boost += (dy * 0.06 - boost) * 0.12;
    rings.forEach((r) => { r.a += r.speed * s + r.push * boost; r.set(r.a); });
  });
}
