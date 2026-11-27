// Trang Portfolio: ảnh lớn mở đầu → thanh lọc thể loại → lưới album (PHP in sẵn: inc/album.php → xh_pf_album_cards).
// Rê chuột lên album: bìa lướt qua vài ảnh trong album. Bấm album → trang album (src/album.js).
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
import { initPfShell, splitWords } from './core/pfshell.js';

const { gsap, ScrollTrigger, lenis, reduced, curtainOpened, tint } = initPfShell();
const pad = (n) => String(n).padStart(2, '0');
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

const cards = [...document.querySelectorAll('.al-card')];
// masonry: mỗi thẻ chiếm đủ số dòng 4px theo chiều cao thật (ảnh có aspect-ratio nên biết trước khi tải)
const gridEl = document.querySelector('.al-cards');
function masonry() {
  if (!gridEl) return;
  const gap = parseFloat(getComputedStyle(gridEl).getPropertyValue('--gap-y')) || 32;
  gridEl.classList.add('is-masonry');
  cards.forEach((c) => { if (!c.hidden) c.style.gridRowEnd = `span ${Math.ceil((c.offsetHeight + gap) / 4)}`; });
}
masonry();
const covers = cards.map((c) => ({ src: c.querySelector('img').currentSrc || c.querySelector('img').src }));
if (covers.length) tint(covers);

// ---------- 1. hero ----------
const hero = document.querySelector('.pf-hero');
const title = hero.querySelector('.pf-hero__title');
const wordEls = splitWords(title, lang);

// ---------- 2. thanh lọc thể loại ----------
const chips = document.querySelector('.pf-filter__chips');
const pill = chips.querySelector('.pf-filter__pill');
const chipEls = [...chips.querySelectorAll('button')];
const countEl = document.querySelector('.pf-filter__count b');
let filter = 'all';
function movePill(animate) {
  const on = chipEls.find((b) => b.dataset.cat === filter);
  if (on) gsap.to(pill, { x: on.offsetLeft, width: on.offsetWidth, duration: animate ? 0.5 : 0, ease: 'power3.inOut' });
}
function setFilter(c, animate = true) {
  if (!chipEls.some((b) => b.dataset.cat === c)) c = 'all';
  filter = c;
  chipEls.forEach((b) => { const on = b.dataset.cat === c; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  movePill(animate);
  const on = chipEls.find((b) => b.dataset.cat === c);
  if (on) chips.scrollTo({ left: on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2, behavior: animate ? 'smooth' : 'auto' });
  const shown = cards.filter((el) => c === 'all' || el.dataset.cat === c);
  countEl.textContent = pad(shown.length);
  const go = () => {
    cards.forEach((el) => { el.hidden = !shown.includes(el); });
    masonry();
    if (animate && !reduced) gsap.fromTo(shown, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true });
    ScrollTrigger.refresh();
  };
  if (animate && !reduced) gsap.to(cards, { opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: go, overwrite: true });
  else go();
  tint(shown.map((el) => ({ src: el.querySelector('img').src })));
  history.replaceState(null, '', c === 'all' ? location.pathname : `#${c}`);
}
chips.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.cat === filter) return;
  setFilter(b.dataset.cat);
  const grid = document.querySelector('.al-cards');
  if (grid.getBoundingClientRect().top < 0) lenis ? lenis.scrollTo(grid, { offset: -140, duration: 0.9 }) : grid.scrollIntoView();
});
setFilter(location.hash.slice(1) || 'all', false);
// thanh lọc dính trên đầu: khi dính thì thu gọn thành viên kính nhỏ (CSS .is-stuck)
const filterEl = document.querySelector('.pf-filter');
const stuckCheck = () => { const t = parseFloat(getComputedStyle(filterEl).top) || 0; filterEl.classList.toggle('is-stuck', scrollY > 10 && filterEl.getBoundingClientRect().top <= t + 1); };
addEventListener('scroll', stuckCheck, { passive: true }); stuckCheck();
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { movePill(false); masonry(); ScrollTrigger.refresh(); }, 150); });
document.fonts?.ready.then(() => { movePill(false); masonry(); ScrollTrigger.refresh(); });

// ---------- 3. rê chuột: bìa lướt qua vài ảnh trong album (chỉ máy có chuột) ----------
if (canHover && !reduced) cards.forEach((card) => {
  const peek = (card.dataset.peek || '').split('|').filter(Boolean);
  const media = card.querySelector('.al-card__media');
  const base = media.querySelector('img');
  if (!peek.length) return;
  const af = media.querySelector('.pf-item__af');
  let timer = null, k = 0, layer = null, gen = 0; // gen: lượt rê chuột; ảnh tải xong muộn của lượt cũ thì bỏ
  const show = () => {
    const my = gen;
    const src = k < peek.length ? peek[k] : base.src;
    k = (k + 1) % (peek.length + 1);
    const img = new Image();
    img.className = 'al-card__peek'; img.alt = ''; img.src = src;
    img.decode?.().catch(() => {}).finally(() => {
      if (my !== gen) return; // đã rời chuột
      media.insertBefore(img, af); // ảnh mới nằm trên các ảnh cũ
      gsap.fromTo(img, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out', onComplete: () => { if (layer && layer !== img) layer.remove(); layer = img; } });
    });
  };
  card.addEventListener('pointerenter', () => { gen++; k = 0; show(); timer = setInterval(show, 1100); tint([{ src: base.src }]); });
  card.addEventListener('pointerleave', () => {
    gen++; clearInterval(timer); timer = null; layer = null;
    media.querySelectorAll('.al-card__peek').forEach((im) => gsap.to(im, { opacity: 0, duration: 0.5, overwrite: true, onComplete: () => im.remove() }));
  });
});

// ---------- mở đầu ----------
await curtainOpened;
const heroImg = hero.querySelector('.pf-hero__media img');
if (reduced) title.classList.add('is-done');
if (!reduced) {
  gsap.timeline()
    .fromTo(heroImg, { scale: 1.14, filter: 'brightness(1.6) blur(6px)' }, { scale: 1.04, filter: 'brightness(1) blur(0px)', duration: 2.6, ease: 'power2.out', clearProps: 'filter' }, 0)
    .to(heroImg, { scale: 1, duration: 14, ease: 'none' }, 2.6)
    .fromTo('.pf-hero__label', { opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, letterSpacing: '0.24em', duration: 1.6, ease: 'power3.out' }, 0.4)
    .fromTo(wordEls, { yPercent: 110, opacity: 0, filter: 'blur(14px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.3, stagger: 0.12, ease: 'expo.out', clearProps: 'filter', onComplete: () => title.classList.add('is-done') }, 0.7)
    .fromTo('.pf-hero__line', { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power3.inOut' }, 1.5)
    .fromTo('.pf-hero__lead', { opacity: 0, y: 18, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out', clearProps: 'filter' }, 1.8)
    .fromTo(['.pf-hero__exif', '.pf-hero__down'], { opacity: 0 }, { opacity: 1, duration: 1, stagger: 0.15 }, 2.2);
  gsap.to('.pf-hero__media', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.pf-hero__text', { y: -70, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '10% top', end: '60% top', scrub: true } });
  // thẻ album trượt lên khi cuộn tới, so le
  gsap.set(cards, { translate: '0px 60px', opacity: 0 });
  ScrollTrigger.batch(cards, { start: 'top 92%', once: true, onEnter: (b) => gsap.to(b, { translate: '0px 0px', opacity: 1, duration: 0.9, stagger: 0.09, ease: 'power3.out' }) });
}
