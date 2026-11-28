// Nút "Về đầu trang" nằm cố định trong footer (dùng chung mọi trang): bấm là cuộn mượt lên đầu
export function initToTop(gsap, lenis) {
  const toTop = document.querySelector('.to-top');
  if (!toTop) return;
  toTop.addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 3) });
    else scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// Mã thời gian ở footer: chạy như máy quay đang ghi từ lúc vào trang, DỪNG ("END") khi cuộn tới footer
(() => {
  const tc = document.querySelector('.footer__tc');
  if (!tc || !('IntersectionObserver' in window)) return;
  const t0 = performance.now(), p = (n) => String(n).padStart(2, '0');
  const fmt = () => { const f = Math.floor((performance.now() - t0) / 40); return `${p(Math.floor(f / 90000) % 24)}:${p(Math.floor(f / 1500) % 60)}:${p(Math.floor(f / 25) % 60)}:${p(f % 25)}`; };
  let raf = 0;
  const run = () => { tc.textContent = fmt(); raf = requestAnimationFrame(run); };
  run();
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { cancelAnimationFrame(raf); raf = 0; tc.textContent = fmt(); } // tới footer: dừng
    else if (!raf) run(); // cuộn lên lại: ghi tiếp
  }, { threshold: 0.4 }).observe(tc.closest('.footer'));
})();

// Footer: cuộn tới thì vạch vàng chạy ngang ở mép trên (CSS .footer.is-in)
(() => {
  const ft = document.querySelector('.footer');
  if (!ft) return;
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { ft.classList.add('is-in'); ft.querySelector('.footer__pattern')?.pauseAnimations?.(); return; } // giảm chuyển động: lá khẩu đứng yên
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ft.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.12 });
  io.observe(ft);
})();
