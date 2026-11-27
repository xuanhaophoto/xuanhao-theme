// Front-end: thanh "kéo để so sánh" bản thiết kế ↔ trang chạy thật. Chỉ chạy khi chạm/kéo (không gắn vào cuộn → nhẹ máy).
export function initFrontend(gsap, ScrollTrigger, { reduced }) {
  const sec = document.querySelector('.fe');
  const cmp = sec?.querySelector('.cmp');
  if (!cmp) return;
  const knob = cmp.querySelector('.cmp__knob');
  const state = { p: 100 };
  const set = (v) => {
    state.p = Math.min(100, Math.max(0, v));
    cmp.style.setProperty('--p', state.p + '%');
    knob.setAttribute('aria-valuenow', Math.round(state.p));
  };
  set(100);

  // vào tầm nhìn: wireframe "quét" sang trang thật rồi dừng ở giữa, gợi ý là kéo được
  let intro = null;
  const stopIntro = () => { intro?.kill(); intro = null; };
  if (reduced) set(50);
  else ScrollTrigger.create({ trigger: cmp, start: 'top 75%', once: true, onEnter: () => { intro = gsap.to(state, { p: 50, duration: 1.8, delay: 0.3, ease: 'power3.inOut', onUpdate: () => set(state.p) }); } });

  // kéo: chuột, cảm ứng, bút (cuộn dọc vẫn bình thường nhờ touch-action: pan-y)
  let drag = false;
  const move = (e) => { const r = cmp.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
  cmp.addEventListener('pointerdown', (e) => { drag = true; stopIntro(); cmp.setPointerCapture(e.pointerId); move(e); });
  cmp.addEventListener('pointermove', (e) => { if (drag) move(e); });
  const end = () => { drag = false; };
  cmp.addEventListener('pointerup', end);
  cmp.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0;
    if (d) { e.preventDefault(); stopIntro(); set(state.p + d); }
  });
}
