// Trang album: bìa tràn màn hình → câu chuyện → lưới ảnh kiểu Flickr → album tiếp theo + đặt lịch.
// Dữ liệu ảnh: <script id="al-data"> (templates/album.php); ảnh lớn: core/pfbox.js (dùng chung).
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/pfbox.css';
import './styles/portfolio.css';
import './styles/album.css';
import { initPfShell, splitWords } from './core/pfshell.js';
import { justify } from './core/justify.js';
import { createPfbox } from './core/pfbox.js';

const { gsap, ScrollTrigger, lenis, reduced, curtainOpened, tint } = initPfShell();
const items = JSON.parse(document.getElementById('al-data')?.textContent || '[]');
if (items.length) tint(items);

// ---------- lưới ảnh kiểu Flickr ----------
const grid = document.querySelector('.al-grid');
const els = grid ? [...grid.querySelectorAll('.pf-item')] : [];
const R = Math.round;
function layout() {
  if (!grid || !els.length) return;
  const W = grid.clientWidth;
  const H = W < 768 ? 200 : 320;
  const gap = W < 600 ? 4 : 8;
  const { boxes, height } = justify(els.map((e) => +e.dataset.w / +e.dataset.h || 1.5), W, H, gap);
  grid.style.height = R(height) + 'px';
  els.forEach((el, i) => gsap.set(el, { x: R(boxes[i].x), y: R(boxes[i].y), width: R(boxes[i].w), height: R(boxes[i].h) }));
}
if (grid) { grid.classList.add('is-js'); layout(); }
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); ScrollTrigger.refresh(); }, 150); });

// ánh màu loang quanh ảnh đang rê chuột
if (grid) {
  const glow = document.createElement('span');
  glow.className = 'pf-glow';
  grid.append(glow);
  let hoverT;
  grid.addEventListener('pointerover', (e) => {
    const it = e.target.closest('.pf-item'); if (!it) return;
    const P = 36, first = !glow.classList.contains('is-on');
    glow.style.backgroundImage = `url(${items[+it.dataset.i]?.src})`;
    gsap.to(glow, { x: gsap.getProperty(it, 'x') - P, y: gsap.getProperty(it, 'y') - P, width: it.offsetWidth + P * 2, height: it.offsetHeight + P * 2, duration: first ? 0 : 0.45, ease: 'power3.out', overwrite: true });
    glow.classList.add('is-on');
    clearTimeout(hoverT); hoverT = setTimeout(() => tint([items[+it.dataset.i]]), 120);
  });
  grid.addEventListener('pointerleave', () => { glow.classList.remove('is-on'); clearTimeout(hoverT); hoverT = setTimeout(() => tint(items), 300); });
  // ảnh lớn
  const box = createPfbox(gsap, { reduced, lenis });
  grid.addEventListener('click', (e) => {
    const it = e.target.closest('.pf-item'); if (!it) return;
    const d = items[+it.dataset.i];
    if (e.target.closest('.pf-item__dl') && d?.dl) { // nút tải ảnh trên ô (rê chuột)
      const a = Object.assign(document.createElement('a'), { href: d.dl, download: 'XuanHao-' + d.dl.split('/').pop() });
      document.body.append(a); a.click(); a.remove(); return;
    }
    box.open(items, +it.dataset.i);
  });
}

// ---------- mở đầu ----------
const hero = document.querySelector('.al-hero');
const title = hero?.querySelector('.al-hero__title');
const wordEls = title ? splitWords(title, lang) : [];
await curtainOpened;
if (reduced || !hero) { title?.classList.add('is-done'); }
else {
  const img = hero.querySelector('.al-hero__media img');
  gsap.timeline()
    .fromTo(img, { scale: 1.12, filter: 'brightness(1.5) blur(6px)' }, { scale: 1.03, filter: 'brightness(1) blur(0px)', duration: 2.4, ease: 'power2.out', clearProps: 'filter' }, 0)
    .to(img, { scale: 1, duration: 12, ease: 'none' }, 2.4)
    .fromTo('.al-hero__back', { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.8, ease: 'power3.out' }, 0.5)
    .fromTo('.al-hero__label', { opacity: 0, letterSpacing: '0.5em' }, { opacity: 1, letterSpacing: '0.22em', duration: 1.4, ease: 'power3.out' }, 0.4)
    .fromTo(wordEls, { yPercent: 110, opacity: 0, filter: 'blur(14px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, stagger: 0.1, ease: 'expo.out', clearProps: 'filter', onComplete: () => title.classList.add('is-done') }, 0.6)
    .fromTo('.al-hero__meta', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, 1.4)
    .fromTo('.al-hero__down', { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.8);
  // cuộn xuống: chữ bay lên mờ dần, bìa tối lại nhẹ
  gsap.to('.al-hero__text', { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '15% top', end: '65% top', scrub: true } });
  gsap.to('.al-hero__media', { opacity: 0.35, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  // ảnh trong lưới trượt lên khi cuộn tới
  if (els.length) {
    gsap.set(els.map((e) => e.querySelector('img')), { opacity: 0 });
    gsap.set(els, { translate: '0px 60px' });
    ScrollTrigger.batch(els, {
      start: 'top 95%', once: true,
      onEnter: (b) => {
        gsap.to(b, { translate: '0px 0px', duration: 0.9, stagger: 0.07, ease: 'power3.out' });
        gsap.to(b.map((e) => e.querySelector('img')), { opacity: 1, duration: 0.6, stagger: 0.07, ease: 'power2.out' });
      },
    });
  }
  const story = document.querySelector('.al-story p');
  if (story) gsap.fromTo(story, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: story, start: 'top 88%', once: true } });
}
document.fonts?.ready.then(() => { layout(); ScrollTrigger.refresh(); });
