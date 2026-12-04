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
import { drawStone } from './core/xtal3d.js';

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

// ---------- Bầu trời pha lê: 3 lớp tinh thể trôi theo cuộn (xa chậm, gần nhanh) và nghiêng theo chuột ----------
const { gsap, ScrollTrigger, reduced } = shell;
const phone = innerWidth <= 900;
const rnd = (a, b) => a + Math.random() * (b - a);
const back = Object.assign(document.createElement('div'), { className: 'glw-xt' }), front = Object.assign(document.createElement('div'), { className: 'glw-xt glw-xt--front' });
back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
document.body.append(back, front);
// [số viên PC, điện thoại, cỡ nhỏ, cỡ lớn, độ mờ, độ trong, tốc độ cuộn, độ lệch chuột, 3D?]
const LAYERS = [[12, 7, 14, 34, 3, 0.45, 0.12, 10, false], [8, 4, 36, 72, 0.6, 0.85, 0.32, 26, false], [4, 2, 120, 190, 0, 1, 0.62, 55, true]];
const stones = [];
LAYERS.forEach(([nd, nm, s0, s1, blur, op, speed, sway, is3d], li) => {
  const n = phone ? nm : nd;
  for (let i = 0; i < n; i++) {
    const size = rnd(s0, s1) * (phone ? 0.62 : 1);
    const el = document.createElement(is3d ? 'canvas' : 'i');
    el.style.width = size + 'px'; el.style.height = (is3d ? size : size * 1.55) + 'px';
    if (blur) el.style.filter = `blur(${blur}px)`;
    el.style.opacity = phone && li === 1 ? 0.5 : op; // điện thoại: chữ chiếm hết bề ngang nên viên vừa mờ bớt
    // viên gần chỉ ở hai mép để không che chữ và ảnh
    const edge = () => (i % 2 ? rnd(0.72, 0.98) : rnd(0.02, 0.28));
    const x = is3d ? (phone ? (i % 2 ? rnd(1, 1.06) : rnd(-0.06, 0)) : i % 2 ? rnd(0.86, 0.98) : rnd(-0.03, 0.09)) : li ? edge() : rnd(0, 1); // viên vừa né cột chữ giữa
    (is3d ? front : back).append(el);
    stones.push({ el, is3d, size, x, y: (i + Math.random() * 0.8) / n, speed, sway, rot: rnd(-40, 40), rs: rnd(-8, 8), ph: rnd(0, 6.3), o: { spin: rnd(0.35, 0.7) * (Math.random() < 0.5 ? -1 : 1), lean: rnd(-0.5, 0.5), wide: rnd(0.82, 1.02), seed: rnd(1, 9) } });
  }
});
let mx = 0, my = 0, tx = 0, ty = 0, last3d = 0;
if (!phone) addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
const sky = (now) => {
  const t = now / 1000, H = innerHeight, W = innerWidth, V = H * 1.7, sy = scrollY;
  mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
  const draw3d = now - last3d > 33; if (draw3d) last3d = now;
  for (const s of stones) {
    const h = s.is3d ? s.size : s.size * 1.55;
    let y = (s.y * V - sy * s.speed) % V; if (y < 0) y += V; y -= (V - H) / 2 + h / 2;
    const x = s.x * W - s.size / 2 - mx * s.sway, bob = reduced ? 0 : Math.sin(t * 0.8 + s.ph) * 10;
    s.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y + bob - my * s.sway).toFixed(1)}px,0)` + (s.is3d ? '' : ` rotate(${(s.rot + (reduced ? 0 : t * s.rs)).toFixed(1)}deg)`);
    if (s.is3d && draw3d && y > -h && y < H) drawStone(s.el, reduced ? 1 : t, s.o);
  }
  if (!reduced) requestAnimationFrame(sky);
};
requestAnimationFrame(sky);
if (reduced) addEventListener('scroll', () => requestAnimationFrame(sky), { passive: true });

// ---------- Chữ và ảnh xuất hiện khi cuộn ----------
if (!reduced) {
  // đầu trang
  gsap.timeline({ delay: 0.25 })
    .from('.glw-hero h1', { opacity: 0, scale: 0.86, filter: 'blur(14px)', duration: 1.4, ease: 'expo.out' })
    .from('.glw-hero__sub', { opacity: 0, y: 24, duration: 1, ease: 'expo.out' }, '-=1')
    .from('.glw-gem', { opacity: 0, y: -60, scale: 0.5, duration: 1.3, ease: 'elastic.out(1, .6)' }, '-=.8')
    .from('.glw-hint, .glw-hero__act .glw-btn', { opacity: 0, y: 16, stagger: 0.1, duration: 0.8 }, '-=.9')
    .from('.glw-stage', { opacity: 0, x: phone ? 0 : 80, y: phone ? 50 : 0, rotateY: phone ? 0 : -14, transformPerspective: 1200, duration: 1.6, ease: 'expo.out' }, 0.2);
  gsap.to('.glw-stage', { y: -60, ease: 'none', scrollTrigger: { trigger: '.glw-hero', start: 'top top', end: 'bottom top', scrub: true } });

  $$('.glw-head').forEach((head) => {
    const h = $('.glw-h', head);
    $$('.glw-h__t, .glw-h__b', head).forEach((l) => { l.innerHTML = `<span>${l.innerHTML}</span>`; });
    // đoạn mô tả: mỗi dòng (ngắt bằng <br>) bay lên riêng
    const p = $('p:not(.glw-eye)', head);
    if (p) p.innerHTML = p.innerHTML.split(/<br\s*\/?>/i).map((x) => `<span class="glw-ln" style="display:inline-block">${x}</span>`).join('<br>');
    const tl = gsap.timeline({ scrollTrigger: { trigger: head, start: 'top 82%', once: true }, onStart: () => h.classList.add('is-in') });
    tl.from($('.glw-eye', head), { opacity: 0, letterSpacing: '1.2em', duration: 1.2, ease: 'expo.out' })
      .from($$('.glw-h__t > span, .glw-h__b > span', head), { yPercent: 115, rotate: 4, duration: 1.2, stagger: 0.14, ease: 'expo.out' }, 0.1)
      .from($$('.glw-ln', head), { opacity: 0, y: 22, filter: 'blur(6px)', duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.5);
  });
  // ảnh bay vào, nghiêng như được nâng lên
  $$('.glw-sec .glw-cmp, .glw-shot, .glw-end .glw-btn').forEach((el) => gsap.from(el, { opacity: 0, y: 90, rotateX: 16, scale: 0.9, transformPerspective: 1100, transformOrigin: '50% 100%', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
  // bộ ba: mỗi khung trôi một tốc độ
  if (!phone) $$('.glw-trio > .glw-cmp').forEach((el, i) => gsap.fromTo(el, { yPercent: [6, 16, 2][i] }, { yPercent: [-6, -10, -12][i], ease: 'none', scrollTrigger: { trigger: '.glw-trio', start: 'top bottom', end: 'bottom top', scrub: true } }));
  // dải ảnh trượt ngang theo cuộn, từng ảnh hiện lần lượt
  gsap.fromTo('.glw-film', { xPercent: 7 }, { xPercent: -7, ease: 'none', scrollTrigger: { trigger: '.glw-film', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.glw-film img', { opacity: 0, y: 70, rotate: (i) => [-6, 4, -3, 5, -4][i], scale: 0.85, stagger: 0.09, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.glw-film', start: 'top 85%', once: true } });
  // ảnh màn hình + ảnh ghép nghiêng theo chuột
  if (!phone) $$('.glw-shot').forEach((f) => {
    const rx = gsap.quickTo(f, 'rotationX', { duration: 0.8, ease: 'power3' }), ry = gsap.quickTo(f, 'rotationY', { duration: 0.8, ease: 'power3' });
    gsap.set(f, { transformPerspective: 1400 });
    f.addEventListener('pointermove', (e) => { const r = f.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 8); rx(-((e.clientY - r.top) / r.height - 0.5) * 6); });
    f.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
  addEventListener('load', () => ScrollTrigger.refresh());
}
