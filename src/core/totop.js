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
  // chỉ chạy số khi chân trang vừa ló vào (nhìn thấy được); khuất hẳn thì nghỉ (khỏi vẽ 60 lần/giây vô ích — máy nóng, 6.12); tới 40% thì dừng "END"
  let raf = 0; // (hẹn giờ 25 khung/giây như timecode thật; trang đang khoá cuộn — khung chỉnh ảnh che — thì không ghi chữ)
  const run = () => { if (!document.documentElement.classList.contains('ce-locked')) tc.textContent = fmt(); raf = setTimeout(run, 40); };
  tc.textContent = fmt();
  new IntersectionObserver(([e]) => {
    const r = e.intersectionRatio;
    if (!e.isIntersecting || r >= 0.4) { clearTimeout(raf); raf = 0; tc.textContent = fmt(); }
    else if (!raf) run();
  }, { threshold: [0, 0.05, 0.4] }).observe(tc.closest('.footer'));
})();

// Footer: cuộn tới thì vạch vàng chạy ngang ở mép trên (CSS .footer.is-in)
(() => {
  const ft = document.querySelector('.footer');
  if (!ft) return;
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { ft.classList.add('is-in'); return; }
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ft.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.12 });
  io.observe(ft);
})();
