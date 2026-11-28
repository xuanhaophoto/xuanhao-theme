// Con trỏ AF (chỉ desktop có chuột)
import { sound } from './sound.js';

export function initCursor(gsap) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.documentElement.classList.add('has-cursor');
  const cur = document.querySelector('.cursor');
  const box = cur.querySelector('.cursor__box');
  const flash = document.querySelector('.flash');
  // chấm đỏ đi theo chuột tức thì (không trễ); khung AF bám theo rất nhanh cho cảm giác mượt
  const dot = cur.querySelector('.cursor__dot');
  const dX = gsap.quickSetter(dot, 'x', 'px'), dY = gsap.quickSetter(dot, 'y', 'px');
  const xTo = gsap.quickTo(box, 'x', { duration: 0.1, ease: 'power2.out' });
  const yTo = gsap.quickTo(box, 'y', { duration: 0.1, ease: 'power2.out' });
  let hoverEl = null;
  gsap.set(cur, { opacity: 0 });
  window.addEventListener('pointermove', () => gsap.to(cur, { opacity: 1, duration: 0.3 }), { once: true });

  window.addEventListener('pointermove', (e) => {
    dX(e.clientX); dY(e.clientY);
    if (hoverEl && cur.classList.contains('is-btn')) {
      const r = hoverEl.getBoundingClientRect();
      xTo(r.left + r.width / 2); yTo(r.top + r.height / 2);
    } else { xTo(e.clientX); yTo(e.clientY); }
  }, { passive: true });

  const reset = () => {
    hoverEl = null;
    cur.classList.remove('is-focus', 'is-btn', 'is-text');
    gsap.to(box, { width: 36, height: 36, scale: 1, duration: 0.3, ease: 'power3.out' });
  };

  document.addEventListener('pointerover', (e) => {
    cur.classList.toggle('is-light', !!e.target.closest('.footer, [data-dark]')); // vùng nền tối (footer, hero tối): con trỏ đổi màu kem
    const media = e.target.closest('img, video, canvas.hero__canvas, .ep__cover');
    const btn = e.target.closest('a, button, select, label, .shot, .pf-item');
    const text = e.target.closest('input, textarea, p, h1, h2, h3, li');
    if (btn && !btn.matches('.shot, .pf-item')) { // ô ảnh: lấy nét như ảnh, không ôm cả khung
      hoverEl = btn;
      cur.classList.add('is-btn'); cur.classList.remove('is-text', 'is-focus');
      const r = btn.getBoundingClientRect();
      gsap.to(box, { width: r.width + 14, height: r.height + 12, scale: 1, duration: 0.35, ease: 'power3.out' });
    } else if (media || btn) {
      hoverEl = null;
      cur.classList.remove('is-btn', 'is-text');
      gsap.to(box, { width: 56, height: 44, duration: 0.25 });
      // "bíp" lấy nét: co 130→100%, nháy 2 lần, góc chuyển cam
      cur.classList.remove('is-focus');
      gsap.timeline()
        .fromTo(box, { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'power3.out' })
        .to(box, { opacity: 0.2, duration: 0.06, repeat: 3, yoyo: true })
        .add(() => { cur.classList.add('is-focus'); sound.beep(); });
    } else if (text) {
      hoverEl = null;
      cur.classList.remove('is-btn', 'is-focus');
      cur.classList.add('is-text');
      gsap.to(box, { width: 36, height: 36, duration: 0.2 });
    } else reset();
  });
  document.addEventListener('pointerleave', () => gsap.to(cur, { opacity: 0, duration: 0.2 }));
  document.addEventListener('pointerenter', () => gsap.to(cur, { opacity: 1, duration: 0.2 }));
  window.addEventListener('pointerdown', () => {
    gsap.fromTo(box, { scale: 0.8 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
    gsap.fromTo(flash, { autoAlpha: 0.12 }, { autoAlpha: 0, duration: 0.25, ease: 'power2.out' });
  });
}
