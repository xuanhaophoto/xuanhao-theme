// Trang Bảng giá (/bang-gia/): đầu trang khung ngắm khoá nét + các gói theo nhóm (thẻ dùng chung kiểu trang chủ) + Gói nào cũng có + Quy trình + Hỏi đáp + Đặt lịch.
// HTML: templates/bang-gia.php · dữ liệu: inc/pricing.php
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/lightbg.css';
import './styles/sections/pricing.css';
import './styles/bang-gia.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { renderIcons } from './core/icons.js';
import { initCursor } from './core/cursor.js';
import { initSubpage } from './core/subpage.js';
import { initCurtain } from './core/curtain.js';
import { countUp } from './core/motion.js';
import { railNav } from './core/plan-rail.js';
import { initLightBg } from './core/lightbg.js';
import { initViewfinder, viewfinder } from './core/viewfinder.js';

gsap.registerPlugin(ScrollTrigger);
const curtainOpened = initCurtain(gsap); // màn tách khung logo: vào web + chuyển trang
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
}
renderIcons();
initCursor(gsap);
initSubpage(gsap, ScrollTrigger, lenis); // menu giống trang chủ
initLightBg(gsap, reduced); // nền sáng: vệt nắng, bụi, lưới 1/3
initViewfinder(gsap, ScrollTrigger); // khung ngắm bay theo thẻ gói đang rê chuột
document.querySelectorAll('.bg-tile').forEach((t) => { t.addEventListener('mouseenter', () => viewfinder.hover(t)); t.addEventListener('mouseleave', () => viewfinder.unhover(t)); }); // + các ô "luôn đi kèm"

const goTo = (el) => (lenis ? lenis.scrollTo(el, { offset: -70, duration: 1.4 }) : el.scrollIntoView());
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const el = document.querySelector(a.getAttribute('href')); if (!el) return;
  e.preventDefault(); goTo(el);
});

const vnd = (v) => (Math.round(v / 1000) * 1000).toLocaleString('vi-VN');
const flash = document.querySelector('.flash');

// ---------- chữ: tách từng từ (tiếng Nhật: từng chữ) để trồi lên từ khe ----------
const splitWords = (el, accentLast = 0) => {
  // giữ chỗ xuống dòng <br> do anh đặt: tách từng dòng rồi ghép lại bằng <br>
  const lines = el.innerHTML.split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, '').trim());
  const text = lines.join(' ');
  const total = lines.reduce((n, l) => n + (lang === 'ja' ? [...l].length : l.split(/\s+/).length), 0);
  let k = 0;
  el.setAttribute('aria-label', text);
  el.innerHTML = lines.map((l) => (lang === 'ja' ? [...l] : l.split(/\s+/)).map((w) => `<span class="w${k++ >= total - accentLast ? ' w--acc' : ''}" aria-hidden="true"><span>${w}</span></span>`).join(lang === 'ja' ? '' : ' ')).join('<br />');
  return el.querySelectorAll('.w > span');
};

// trồi xong thì bỏ khe che để dấu (ngã, nặng…) không bị cắt khi chữ nghiêng/đổi cỡ
function unmask() { this.targets().forEach((s) => s.parentNode.classList.add("is-done")); }

// ---------- 1. Đầu trang: khung ngắm khép vào, ô lấy nét thu lại → khoá (chớp sáng), chữ trồi lên ----------
const hero = document.querySelector('.bg-hero');
const tc = hero.querySelector('.bg-tc');
const words = splitWords(hero.querySelector('.bg-hero__title'), lang === 'ja' ? 0 : 2);
if (!reduced) {
  const frame = hero.querySelectorAll('.bg-hero__frame > i');
  const af = hero.querySelector('.bg-hero__af');
  const tl = gsap.timeline({ paused: true, delay: 0.15 });
  tl.from(frame, { x: (i) => (i % 2 ? 60 : -60), y: (i) => (i < 2 ? -40 : 40), opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04 })
    .from(hero.querySelectorAll('.bg-hud'), { opacity: 0, y: (i) => (i < 2 ? -8 : 8), duration: 0.6, stagger: 0.06, ease: 'power2.out' }, 0.3)
    .fromTo(af, { scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.2)
    .to(af, { scale: 0.96, duration: 0.12, yoyo: true, repeat: 3, ease: 'power1.inOut' }) // săn nét
    .add(() => { if (flash) gsap.fromTo(flash, { autoAlpha: 0.55 }, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }); }) // khoá nét: chớp
    .to(af, { opacity: 0, scale: 1.04, duration: 0.6, ease: 'power2.in' }, '+=0.25')
    .from(hero.querySelector('.bg-hero__label'), { opacity: 0, y: 12, duration: 0.5 }, 0.55)
    .from(words, { yPercent: 140, rotate: 4, onComplete: unmask, duration: 1.1, ease: 'expo.out', stagger: 0.06 }, 0.6)
    .from(hero.querySelector('.bg-hero__lead'), { opacity: 0, y: 20, filter: 'blur(8px)', duration: 0.8, ease: 'power3.out' }, 1.0)
    // menu 3 nhóm: mở như màn trập, lần lượt từng thẻ
    .fromTo(hero.querySelectorAll('.bg-nav__it'), { clipPath: 'inset(50% 0% 50% 0%)', y: 24 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 0.9, ease: 'expo.inOut', stagger: 0.1, clearProps: 'clipPath,transform' }, 1.15)
    .from(hero.querySelectorAll('.bg-nav__ico'), { scale: 0, rotate: -90, duration: 0.6, ease: 'back.out(1.8)', stagger: 0.1 }, 1.45)
    .from(hero.querySelector('.bg-hero__cue'), { opacity: 0, y: -10, duration: 0.6 }, 1.7);
  // nút ở đầu trang dịch vụ (.sv-hero__btns): hiện SAU khi chữ đầu trang đã hiện, mở như màn trập lần lượt từng nút
  const heroBtns = hero.querySelectorAll('.sv-hero__btns .btn');
  if (heroBtns.length) tl.fromTo(heroBtns, { clipPath: 'inset(50% 0% 50% 0% round 999px)', y: 22, opacity: 0 }, { clipPath: 'inset(0% 0% 0% 0% round 999px)', y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.12, clearProps: 'clipPath,transform,opacity' }, 1.55);
  Promise.resolve(curtainOpened).then(() => tl.play());
  // cuộn qua: chữ lớn trôi nhẹ, khung ngắm nở ra
  gsap.to(hero.querySelector('.bg-hero__in'), { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to(hero.querySelector('.bg-hero__frame'), { scale: 1.08, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '30% top', end: 'bottom top', scrub: true } });
}
// mã thời gian chạy như máy quay đang ghi (25 hình/giây)
if (tc) {
  const t0 = performance.now(), p = (n) => String(n).padStart(2, '0');
  const tick = () => { const f = Math.floor((performance.now() - t0) / 40); tc.textContent = `${p(Math.floor(f / 90000) % 24)}:${p(Math.floor(f / 1500) % 60)}:${p(Math.floor(f / 25) % 60)}:${p(f % 25)}`; };
  reduced ? tick() : gsap.ticker.add(tick);
}

// ---------- các nhóm gói ----------
document.querySelectorAll('.bg-group').forEach((g) => {
  const plans = g.querySelectorAll('.plan');
  if (reduced) return;
  const title = g.querySelector('.bg-group__title');
  const tw = splitWords(title);
  // chữ PHOTO / FILM / WEB khổng lồ trôi ngang ngược chiều cuộn
  gsap.fromTo(g.querySelector('.bg-group__word'), { xPercent: 18 }, { xPercent: -18, ease: 'none', scrollTrigger: { trigger: g, start: 'top bottom', end: 'bottom top', scrub: true } });
  const tl = gsap.timeline({ scrollTrigger: { trigger: g, start: 'top 75%', once: true } });
  tl.from(g.querySelector('.bg-group__ico'), { scale: 0, rotate: -90, duration: 0.7, ease: 'back.out(1.8)' })
    .from(tw, { yPercent: 140, onComplete: unmask, duration: 0.9, ease: 'expo.out', stagger: 0.05 }, 0.05)
    .from(g.querySelector('.bg-group__rule'), { scaleX: 0, transformOrigin: '0 50%', duration: 1.1, ease: 'power3.out' }, 0.1)
    // thẻ mở ra như màn trập: khe sáng từ giữa mở dọc
    .fromTo(plans, { clipPath: 'inset(50% 0% 50% 0%)', y: 50 }, { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: 1, ease: 'expo.inOut', stagger: 0.12, clearProps: 'clipPath' }, 0.15)
    .from(g.querySelectorAll('.plan > *'), { opacity: 0, y: 14, duration: 0.5, stagger: 0.025, ease: 'power2.out' }, 0.6);
  g.querySelectorAll('[data-price]').forEach((el, i) => tl.add(() => countUp(gsap, el, { format: vnd, duration: 1.3 }), 0.55 + i * 0.12));
});

// ---------- viên menu nổi ở đáy: hiện khi qua đầu trang, ẩn ở khối Đặt lịch; viên cam trượt theo nhóm đang xem ----------
const dock = document.querySelector('.bg-dock');
if (dock) {
  const its = [...dock.querySelectorAll('.bg-dock__it')];
  const secs = its.map((a) => document.querySelector(a.getAttribute('href')));
  const pill = dock.querySelector('.bg-dock__pill');
  const cta = document.querySelector('.bg-cta');
  let cur = -2, raf = 0;
  const update = () => {
    raf = 0;
    const vh = innerHeight;
    const on = hero.getBoundingClientRect().bottom < vh * 0.35 && (!cta || cta.getBoundingClientRect().top > vh * 0.85);
    dock.classList.toggle('is-on', on);
    const i = secs.findIndex((s) => { const r = s.getBoundingClientRect(); return r.top < vh * 0.5 && r.bottom > vh * 0.5; });
    if (i === cur) return;
    cur = i;
    its.forEach((a, k) => a.classList.toggle('is-cur', k === i));
    if (i < 0) { pill.style.opacity = 0; return; }
    const a = its[i];
    pill.style.width = `${a.offsetWidth}px`; pill.style.translate = `${a.offsetLeft}px 0`; pill.style.opacity = 1;
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', () => { cur = -2; update(); });
  update();
}

// thẻ nghiêng 3D theo chuột + vệt sáng theo con trỏ (chỉ máy có chuột)
if (fine && !reduced) {
  const tilt = (el, max) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${px * 100}%`); el.style.setProperty('--my', `${py * 100}%`);
      if (max) { rx((0.5 - py) * max); ry((px - 0.5) * max); }
    });
    if (max) el.addEventListener('pointerleave', () => { rx(0); ry(0); });
  };
  document.querySelectorAll('.bg-group .plan').forEach((p) => { gsap.set(p, { transformPerspective: 1000 }); tilt(p, 7); });
  document.querySelectorAll('.bg-tile').forEach((t) => { gsap.set(t, { transformPerspective: 1200 }); tilt(t, 5); });
}

// ---------- 3–6. khối dưới ----------
if (!reduced) {
  document.querySelectorAll('.bg-block .sec-head').forEach((h) => {
    const t = h.querySelector('.h2');
    const ws = t ? splitWords(t) : [];
    gsap.timeline({ scrollTrigger: { trigger: h, start: 'top 82%', once: true } })
      .from(h.querySelector('.label'), { opacity: 0, y: 12, duration: 0.5 })
      .from(ws, { yPercent: 140, onComplete: unmask, duration: 0.9, ease: 'expo.out', stagger: 0.05 }, 0.05);
  });
  // Gói nào cũng có (bento): ô bật lên lần lượt kiểu lật nhẹ, số lớn trượt vào, biểu tượng tự vẽ nét
  const bento = document.querySelector('.bg-bento');
  if (bento) {
    const tiles = bento.querySelectorAll('.bg-tile');
    const lines = bento.querySelectorAll('.bg-tile__ico *');
    // dùng độ dài thật của từng nét (pathLength=1 làm Safari vẽ vòng tròn thành chấm, nét nhiều đoạn vẽ lệch)
    lines.forEach((l) => { l.removeAttribute('pathLength'); const n = Math.ceil(l.getTotalLength()) + 1; gsap.set(l, { strokeDasharray: n, strokeDashoffset: n }); });
    gsap.timeline({ scrollTrigger: { trigger: bento, start: 'top 78%', once: true } })
      .from(tiles, { y: 70, rotationX: -14, opacity: 0, transformOrigin: '50% 100%', duration: 1, ease: 'power3.out', stagger: 0.12, clearProps: 'transform' })
      .to(lines, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.04 }, 0.5);
  }
  // Quy trình: vạch cam chạy theo cuộn, tới bước nào bước đó sáng
  const steps = document.querySelector('.bg-steps__list');
  if (steps) {
    const lis = [...steps.children];
    gsap.from(lis, { y: 40, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: steps, start: 'top 82%', once: true } });
    ScrollTrigger.create({
      trigger: steps, start: 'top 75%', end: 'bottom 45%', scrub: 0.6,
      onUpdate: (s) => {
        steps.style.setProperty('--p', s.progress.toFixed(3));
        lis.forEach((li, i) => li.classList.toggle('is-on', s.progress >= (lis.length > 1 ? i / (lis.length - 1) : 0) - 0.02));
      },
    });
  }
  if (document.querySelector('.bg-faq__list')) gsap.from('.bg-faq__item', { y: 30, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: '.bg-faq__list', start: 'top 82%', once: true } });
  // Đặt lịch: 4 góc từ xa khép vào theo cuộn, chữ trồi lên, chớp sáng như bấm máy
  const cta = document.querySelector('.bg-cta');
  const ctw = splitWords(cta.querySelector('.bg-cta__title'));
  gsap.fromTo(cta.querySelectorAll('.bg-cta__vf i'), { x: (i) => (i % 2 ? 90 : -90), y: (i) => (i < 2 ? -60 : 60), opacity: 0.2 }, { x: 0, y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: cta, start: 'top 90%', end: 'center 55%', scrub: 0.8 } });
  gsap.timeline({ scrollTrigger: { trigger: cta, start: 'top 65%', once: true } })
    .from(cta.querySelector('.label'), { opacity: 0, y: 12, duration: 0.5 })
    .from(ctw, { yPercent: 140, onComplete: unmask, duration: 1, ease: 'expo.out', stagger: 0.06 }, 0.05)
    .add(() => { if (flash) gsap.fromTo(flash, { autoAlpha: 0.35 }, { autoAlpha: 0, duration: 0.5, ease: 'power2.out' }); }, 0.5)
    .from(cta.querySelectorAll('.sub, .bg-cta__btns .btn'), { opacity: 0, y: 20, duration: 0.7, ease: 'power3.out', stagger: 0.08 }, 0.45);
} else {
  document.querySelector('.bg-steps__list')?.querySelectorAll('li').forEach((li) => li.classList.add('is-on'));
}

// Hỏi đáp: mở/đóng trượt mượt (thẻ <details> gốc vẫn chạy khi không có JS)
document.querySelectorAll('.bg-faq__item').forEach((d) => {
  const sum = d.querySelector('summary');
  const body = d.querySelector('.bg-faq__a');
  sum.addEventListener('click', (e) => {
    if (reduced) return;
    e.preventDefault();
    if (d.open) {
      d.classList.add('is-closing');
      gsap.to(body, { height: 0, duration: 0.35, ease: 'power2.inOut', onComplete: () => { d.open = false; d.classList.remove('is-closing'); gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
    } else {
      d.open = true;
      gsap.fromTo(body, { height: 0 }, { height: 'auto', duration: 0.45, ease: 'power3.out', onComplete: () => ScrollTrigger.refresh() });
      gsap.from(body.querySelector('p'), { y: 10, opacity: 0, duration: 0.5, ease: 'power2.out', delay: 0.1 });
    }
  });
});

// máy tính: mỗi nhóm gói trượt ngang bằng nút ‹ › (điện thoại vuốt, nút tự ẩn)
document.querySelectorAll('.bg-group__rail').forEach((r) => railNav(r.querySelector('.plans'), r.querySelector('.pricing__nav')));
