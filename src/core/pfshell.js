// Khung chung cho các trang nền tối "phòng chiếu" (Portfolio, trang album):
// màn tách khung logo, cuộn mượt, menu, con trỏ AF, nền mảng màu loang theo ảnh + vệt đèn studio.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { renderIcons } from './icons.js';
import { initBackdrop } from './backdrop.js';
import { initCursor } from './cursor.js';
import { initSubpage } from './subpage.js';
import { initCurtain } from './curtain.js';

export function initPfShell() {
  gsap.registerPlugin(ScrollTrigger);
  const curtainOpened = initCurtain(gsap);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
  }
  renderIcons();
  initBackdrop(gsap, ScrollTrigger, { reduced });
  initCursor(gsap);
  initSubpage(gsap, ScrollTrigger, lenis);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const el = document.querySelector(a.getAttribute('href')); if (!el) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(el, { duration: 1.4 }) : el.scrollIntoView();
  });

  // nền: 3 mảng màu nhoè lấy từ ảnh, trôi chậm; tint(list) đổi theo ảnh đang xem
  const blobs = [...document.querySelectorAll('.pf-ambient i')];
  const tint = (items) => blobs.forEach((b, j) => { const d = items[(j * 3) % items.length]; if (d) b.style.backgroundImage = `url(${d.src})`; });
  if (!reduced) blobs.forEach((b, j) => gsap.to(b, { x: `random(-18, 18)vmax`, y: `random(-14, 14)vmax`, scale: `random(0.85, 1.25)`, duration: 14 + j * 4, ease: 'sine.inOut', repeat: -1, repeatRefresh: true, yoyo: true }));
  if (!reduced) document.querySelectorAll('.pf-beam').forEach((b, j) => {
    gsap.to(b, { x: `random(-14, 14)vw`, duration: 16 + j * 5, ease: 'sine.inOut', repeat: -1, yoyo: true, repeatRefresh: true });
    gsap.to(b, { opacity: 0.55, duration: 5 + j * 2, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: j * 1.5 });
    gsap.to(b, { rotation: j % 2 ? -8 : 8, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 } });
  });
  return { gsap, ScrollTrigger, lenis, reduced, curtainOpened, tint };
}

// tiêu đề lớn: tách từng chữ để "lấy nét" lần lượt (tiếng Nhật tách từng ký tự)
export function splitWords(el, lang) {
  const words = lang === 'ja' ? [...el.textContent.trim()] : el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="w"><span>${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(lang === 'ja' ? '' : ' ');
  return el.querySelectorAll('.w > span');
}
