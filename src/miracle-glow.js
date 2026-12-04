// Trang giới thiệu Miracle Glow (/miracle-glow/): nút pha lê đầu trang chạy đúng hiệu ứng trong app, các khung kéo so trước/sau.
import '@fontsource-variable/manrope';
import './styles/tokens.css';
import './styles/base.css';
import './styles/portfolio.css'; // nền tối + con trỏ sáng dùng chung các trang "phòng chiếu"
import './styles/miracle-glow.css';
import { initPfShell } from './core/pfshell.js';
import { crystalGem } from './core/crystalslider.js';
import { createMagic } from './core/magicfx.js';
import { drawTag, tagSize } from './core/glowtag.js';

const shell = initPfShell();
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ảnh đóng gói cùng theme
const IMG = Object.fromEntries(Object.entries(import.meta.glob('./assets/glow/*.webp', { eager: true, query: '?url', import: 'default' })).map(([p, u]) => [p.split('/').pop().replace('.webp', ''), u]));
$$('img[data-img]').forEach((im) => { im.src = IMG[im.dataset.img]; });

// nhãn Trước / Sau cùng kiểu trong app (core/glowtag.js); chữ lấy từ trang để bản EN/JA tự đổi
const paintTags = () => $$('.glw-tag').forEach((tag) => {
  const cv = $('canvas', tag), text = $('span', tag).textContent.trim(), hot = tag.classList.contains('glw-tag--b');
  const fs = innerWidth > 900 ? 15 : 12, { w, h } = tagSize(text, fs, hot), P = Math.ceil(fs * 1.2), W = Math.ceil(w) + 2 * P, H = Math.ceil(h) + 2 * P, d = Math.min(3, devicePixelRatio || 1);
  cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.cssText = `width:${W}px;height:${H}px;margin:${-P}px`;
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); drawTag(g, text, P, H / 2, fs, hot);
});
document.fonts.ready.then(paintTags);
addEventListener('resize', paintTags);

// khung kéo so trước/sau
$$('.glw-cmp').forEach((box) => {
  const range = $('.glw-cmp__range', box);
  const set = () => box.style.setProperty('--f', (range.value / 10) + '%');
  range.addEventListener('input', set); set();
});

// tab ảnh chụp tính năng
const ui = $('.glw-ui');
$$('.glw-tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('.glw-tabs button').forEach((o) => o.setAttribute('aria-selected', String(o === b)));
  ui.src = IMG[b.dataset.ui];
}));

// nút pha lê: bấm = hiệu ứng Miracle, ảnh gốc đổi thành ảnh sau, rồi mở thanh kéo so; bấm lần nữa để xem lại
const gem = $('.glw-gem'), hero = $('.glw-cmp--hero'), before = $('.glw-cmp__before', hero);
const hintA = $('.glw-hint__a'), hintB = $('.glw-hint__b');
crystalGem(gem, shell.reduced);
let busy = false;
const magic = createMagic({
  parent: document.body,
  ready: () => before.complete && before.naturalWidth > 0,
  canPrime: () => false,
  stamp: () => 0,
  snapshot: () => { // chụp ảnh gốc che lên trong lúc chờ đường sáng quét qua
    const g = document.createElement('canvas'); g.width = before.naturalWidth; g.height = before.naturalHeight; g.getContext('2d').drawImage(before, 0, 0);
    g.className = 'glw-ghost'; g.setAttribute('aria-hidden', 'true'); before.after(g);
    return g;
  },
  follow: () => {},
  casting: () => {},
  render: () => {},
  area: () => { const r = hero.getBoundingClientRect(), y = Math.max(0, r.top); return { x: r.left, y, w: r.width, h: Math.min(innerHeight, r.bottom) - y }; },
  button: () => gem,
  magic: (on) => hero.classList.toggle('is-magic', on),
});
gem.addEventListener('click', () => {
  if (busy) return;
  if (!hero.classList.contains('is-before')) { hero.classList.add('is-before'); hintA.hidden = false; hintB.hidden = true; return; }
  busy = true; shell.lenis?.stop();
  const done = () => { busy = false; shell.lenis?.start(); hero.classList.add('is-done'); hintA.hidden = true; hintB.hidden = false; };
  const play = () => magic.play(() => { const r = $('.glw-cmp__range', hero); r.value = 500; r.dispatchEvent(new Event('input')); hero.classList.remove('is-before', 'is-done'); }, done);
  // ảnh đang khuất (cuộn dở) thì đưa vào tầm nhìn trước rồi mới phóng tia
  const r = hero.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(play)); } else play();
});
