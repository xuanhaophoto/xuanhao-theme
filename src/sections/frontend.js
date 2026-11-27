// Front-end — thanh trượt "Thiết kế ↔ Trang thật". JS chỉ đặt biến CSS --p (0–100) trên .fx__view.
// • Kéo bằng chuột / ngón tay (kéo ngang; cuộn dọc vẫn bình thường), phím ← → khi thanh đang được chọn.
// • Cuộn tới lần đầu: thanh tự chạy một vòng (50 → 12 → 88 → 50) rồi đứng yên. Không gắn vào cuộn. Ai chạm vào là dừng ngay.
export function initFrontend(gsap, ScrollTrigger, { reduced }) {
  const view = document.querySelector('.fx__view');
  if (!view) return;
  const handle = view.querySelector('.fx__handle');
  const state = { p: 50 };
  const setP = (v) => {
    state.p = Math.min(100, Math.max(0, v));
    view.style.setProperty('--p', state.p.toFixed(2));
    handle.setAttribute('aria-valuenow', Math.round(state.p));
  };

  let tl = null;
  const stopAuto = () => { if (tl) { tl.kill(); tl = null; } };

  let dragging = false;
  const fromEvent = (e) => {
    const r = view.getBoundingClientRect();
    setP(((e.clientX - r.left) / r.width) * 100);
  };
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopAuto();
    dragging = true;
    view.classList.add('is-drag');
    try { view.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
    fromEvent(e);
  });
  view.addEventListener('pointermove', (e) => { if (dragging) fromEvent(e); });
  const end = () => { dragging = false; view.classList.remove('is-drag'); };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('lostpointercapture', end);

  handle.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 15 : 5;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { stopAuto(); setP(state.p - step); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { stopAuto(); setP(state.p + step); e.preventDefault(); }
    else if (e.key === 'Home') { stopAuto(); setP(0); e.preventDefault(); }
    else if (e.key === 'End') { stopAuto(); setP(100); e.preventDefault(); }
  });

  setP(50);
  if (reduced) return;
  ScrollTrigger.create({
    trigger: view, start: 'top 70%', once: true,
    onEnter: () => {
      tl = gsap.timeline({ onComplete: () => { tl = null; } });
      tl.to(state, { p: 12, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setP(state.p) })
        .to(state, { p: 88, duration: 1.3, ease: 'power2.inOut', onUpdate: () => setP(state.p) })
        .to(state, { p: 50, duration: 0.8, ease: 'power2.inOut', onUpdate: () => setP(state.p) });
    },
  });
}
