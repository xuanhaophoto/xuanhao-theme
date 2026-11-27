// Nút "Về đầu trang" nằm cố định trong footer (dùng chung mọi trang): bấm là cuộn mượt lên đầu
export function initToTop(gsap, lenis) {
  const toTop = document.querySelector('.to-top');
  if (!toTop) return;
  toTop.addEventListener('click', () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 3) });
    else scrollTo({ top: 0, behavior: 'smooth' });
  });
}
