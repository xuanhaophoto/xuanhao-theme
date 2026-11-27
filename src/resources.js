// Trang Tài nguyên (/tai-nguyen/) + trang một món (/tai-nguyen/<slug>/) — templates/tai-nguyen.php, templates/resource.php
// Nền tối "phòng chiếu" dùng chung với Portfolio (core/pfshell.js); ảnh lớn: core/pfbox.js.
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
import './styles/resources.css';
import { initPfShell, splitWords } from './core/pfshell.js';
import { createPfbox } from './core/pfbox.js';

const { gsap, ScrollTrigger, lenis, reduced, curtainOpened } = initPfShell(); // nền màu cố định (resources.css), không đổi theo ảnh
const items = JSON.parse(document.getElementById('rs-data')?.textContent || '[]');

// ---------- trang một món: ảnh phụ → đổi ảnh lớn; bấm ảnh lớn → xem ảnh lớn ----------
const main = document.querySelector('.rs-one__main[data-i]');
const thumbs = [...document.querySelectorAll('.rs-one__thumbs button')];
if (main && items.length) {
  const box = createPfbox(gsap, { reduced, lenis });
  const img = main.querySelector('img');
  thumbs.forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.i;
    if (+main.dataset.i === i) return;
    main.dataset.i = i;
    thumbs.forEach((t) => t.classList.toggle('is-on', t === b));
    const d = items[i];
    const show = () => { img.src = d.full; img.width = b.querySelector('img').width; img.height = b.querySelector('img').height; };
    if (reduced) return show();
    gsap.to(img, { opacity: 0, duration: 0.2, onComplete: () => { show(); gsap.to(img, { opacity: 1, duration: 0.4 }); } });
  }));
  main.addEventListener('click', () => box.open(items, +main.dataset.i));
}

// ---------- lọc theo Loại (trang danh sách); ?loai=<slug> để gửi link đã lọc ----------
const chips = [...document.querySelectorAll('.rs-types button')];
const listCards = [...document.querySelectorAll('.rs > .rs-grid .rs-card')];
function filter(type, animate = true) {
  if (!chips.some((c) => c.dataset.type === type)) type = 'all';
  chips.forEach((c) => { const on = c.dataset.type === type; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', on); });
  const shown = listCards.filter((el) => { const ok = type === 'all' || el.dataset.type === type; el.hidden = !ok; return ok; });
  if (animate && !reduced) gsap.fromTo(shown, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', overwrite: true });
  else gsap.set(shown, { opacity: 1, y: 0 });
  const u = new URL(location.href);
  type === 'all' ? u.searchParams.delete('loai') : u.searchParams.set('loai', type);
  history.replaceState(history.state, '', u);
  ScrollTrigger.refresh();
}
chips.forEach((c) => c.addEventListener('click', () => filter(c.dataset.type)));
const startType = new URLSearchParams(location.search).get('loai');

// ---------- mở đầu ----------
const title = document.querySelector('.rs-head__title, .rs-one__title');
const wordEls = title ? splitWords(title, lang) : [];
await curtainOpened;
if (reduced) { title?.classList.add('is-done'); }
else {
  const tl = gsap.timeline();
  tl.fromTo('.rs-head__label, .rs-one__type, .rs-back', { opacity: 0, letterSpacing: '0.4em' }, { opacity: 1, letterSpacing: '0.22em', duration: 1.2, ease: 'power3.out' }, 0.2)
    .fromTo(wordEls, { yPercent: 110, opacity: 0, filter: 'blur(12px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.1, stagger: 0.07, ease: 'expo.out', clearProps: 'filter', onComplete: () => title.classList.add('is-done') }, 0.35)
    .fromTo('.rs-head__lead, .rs-head__note, .rs-types, .rs-one__info > :not(.rs-one__type):not(.rs-one__title)', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out' }, 0.8)
    .fromTo('.rs-one__media', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out' }, 0.3);
  // thẻ món trượt lên khi cuộn tới
  const cards = gsap.utils.toArray('.rs-card');
  if (cards.length) {
    gsap.set(cards, { opacity: 0, y: 50 });
    ScrollTrigger.batch(cards, { start: 'top 95%', once: true, onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }) });
  }
}
if (startType) filter(startType, false);
document.fonts?.ready.then(() => ScrollTrigger.refresh());
