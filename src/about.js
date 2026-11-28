// Trang About: mở đầu khoá AF · câu chuyện sáng dần theo cuộn · dải phim hành trình · con số · túi đồ nghề vẽ nét · băng chuyền khách hàng · khung ngắm kết trang.
// Ảnh hậu trường: ../Source/hau truong → `npm run about`
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/lightbg.css';
import './styles/aboutpage.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { renderIcons } from './core/icons.js';
import { initCursor } from './core/cursor.js';
import { initSubpage } from './core/subpage.js';
import { initCurtain } from './core/curtain.js';
import { countUp } from './core/motion.js';
import { initLightBg } from './core/lightbg.js';

gsap.registerPlugin(ScrollTrigger);
const curtainOpened = initCurtain(gsap); // màn tách khung logo: vào web + chuyển trang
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
initCursor(gsap);
initSubpage(gsap, ScrollTrigger, lenis); // menu giống trang chủ

initLightBg(gsap, reduced); // nền sáng: vệt nắng, bụi, lưới 1/3

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const el = document.querySelector(a.getAttribute('href')); if (!el) return;
  e.preventDefault();
  lenis ? lenis.scrollTo(el, { offset: -72, duration: 1.4 }) : el.scrollIntoView();
});

// ---------- Hình vẽ nét cho từng món đồ nghề ----------
const P = (d, c = '') => `<path pathLength="1" ${c && `class="${c}"`} d="${d}"/>`;
const R = (x, y, w, h, r = 0, c = '') => `<rect pathLength="1" ${c && `class="${c}"`} x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const C = (x, y, r, c = '') => `<circle pathLength="1" ${c && `class="${c}"`} cx="${x}" cy="${y}" r="${r}"/>`;
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
const SHAPES = {
  body: () => svg(140, 90, P('M10 30H46L53 13H87L94 30H128Q134 30 134 36V78Q134 84 128 84H16Q10 84 10 78Z') + P('M108 30V84') + R(112, 23, 12, 7, 2) + C(66, 56, 23) + C(66, 56, 16, 'acc') + C(66, 56, 8) + R(60, 18, 12, 6, 1)),
  lens: (el) => {
    const L = 30 + (+el.dataset.len || 1) * 70, F = +el.dataset.front || 1, e = 12 + L;
    const b1 = 12 + L * 0.68, b2 = 12 + L * 0.8, top = 40 - 25 * F, bot = 40 + 25 * F;
    const rings = [0.18, 0.24, 0.3, 0.36, 0.42].map((k) => P(`M${12 + L * k} 18V62`)).join('');
    return svg(e + 6, 80, R(2, 24, 10, 32, 2) + P(`M12 17H${b1}L${b2} ${top}H${e}V${bot}H${b2}L${b1} 63H12Z`) + rings + P(`M${b1 - 6} 17V63`, 'acc') + P(`M${e} ${top + 6}V${bot - 6}`, 'acc'));
  },
  gimbal: (el) => {
    const s = el.dataset.small ? 0.86 : 1;
    return `<svg viewBox="8 0 76 130" aria-hidden="true"><g transform="translate(${50 - 50 * s} ${130 - 130 * s}) scale(${s})">${R(42, 74, 16, 52, 5) + C(50, 68, 6, 'acc') + P('M50 62V50H18V34') + C(18, 29, 5) + P('M23 29H66') + C(71, 29, 5, 'acc') + R(30, 6, 38, 20, 3) + C(56, 16, 6) + P('M47 92H53M47 100H53')}</g></svg>`;
  },
  flash: () => svg(80, 124, R(28, 108, 24, 10, 2) + R(24, 60, 32, 48, 4) + P('M34 60V50M46 60V50') + R(12, 14, 56, 36, 4) + R(17, 19, 46, 26, 2, 'acc') + R(31, 72, 18, 10, 2)),
  strobe: () => svg(170, 100, P('M44 34L12 16V84L44 66') + R(44, 28, 92, 44, 9) + C(26, 50, 8, 'acc') + P('M90 72V88M72 90H108') + R(136, 40, 12, 20, 3) + P('M60 40H76M60 48H76')),
};
document.querySelectorAll('.ab-item').forEach((el) => { el.querySelector('.ab-item__draw').innerHTML = SHAPES[el.dataset.shape](el); });

await curtainOpened; // đợi màn tách khung mở ra rồi mới chạy phần mở đầu
if (reduced) {
  document.querySelector('.ab-hero__af').classList.add('is-lock');
  document.querySelector('.ab-hero__lock').classList.add('is-on');
} else {
  // 1. Mở đầu: ảnh mờ → khung AF đi tìm mặt → khoá nét, nháy đèn
  const af = document.querySelector('.ab-hero__af');
  const img = document.querySelector('.ab-hero__frame img');
  gsap.set(af, { xPercent: 140, yPercent: 260, opacity: 0 });
  gsap.timeline({ delay: 0.15 })
    .from('.ab-hero__frame', { clipPath: 'inset(100% 0 0 0)', duration: 1.1, ease: 'power4.inOut' })
    .from(img, { scale: 1.2, filter: 'blur(18px)', duration: 2.2, ease: 'power2.out', clearProps: 'filter' }, '<')
    .from('.ab-hero__vf i', { scale: 1.8, opacity: 0, duration: 0.7, stagger: 0.05, ease: 'power3.out' }, '-=1.6')
    .from('.ab-hero__name > span', { yPercent: 70, opacity: 0, rotate: 4, duration: 1, stagger: 0.12, ease: 'power4.out' }, '-=1.7')
    .from(['.ab-hero__label', '.ab-hero__roles', '.ab-hero__line', '.ab-hero__down', '.ab-hero__hud'], { y: 24, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out' }, '-=1.3')
    .to(af, { opacity: 1, duration: 0.2 }, '-=1.3')
    .to(af, { xPercent: -50, yPercent: 120, duration: 0.32, ease: 'power2.inOut' }, '-=1.1')
    .to(af, { xPercent: 70, yPercent: 40, duration: 0.28, ease: 'power2.inOut' })
    .to(af, { xPercent: 0, yPercent: 0, scale: 1.25, duration: 0.25, ease: 'power2.out' })
    .to(af, { scale: 1, duration: 0.18, ease: 'back.out(3)', onStart: () => { af.classList.add('is-lock'); document.querySelector('.ab-hero__lock').classList.add('is-on'); } })
    .fromTo('.flash', { autoAlpha: 0.55 }, { autoAlpha: 0, duration: 0.5, ease: 'power2.out' }, '<');
  // cuộn ra khỏi mở đầu: ảnh trôi chậm, chữ trôi nhanh hơn
  gsap.to('.ab-hero__frame img', { yPercent: 8, scale: 1.06, ease: 'none', scrollTrigger: { trigger: '.ab-hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.ab-hero__text', { yPercent: -18, ease: 'none', scrollTrigger: { trigger: '.ab-hero', start: 'top top', end: 'bottom top', scrub: true } });

  // tiêu đề các phần hiện lên
  gsap.utils.toArray('.sec-head > *, .jr-head > *, .ab-cta > :not(.ab-cta__vf)').forEach((el) => gsap.from(el, { y: 30, opacity: 0, filter: 'blur(8px)', duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));

  // 2. Câu chuyện: chữ chuyển động theo cuộn
  initStory();

  // 3. Hành trình: mỗi mốc hiện 1 lần; ray tô cam, mốc đã qua sáng năm + chấm
  const jr = document.querySelector('.jr');
  const steps = [...jr.querySelectorAll('.jr-step')];
  gsap.fromTo(jr, { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: jr, start: 'top 60%', end: 'bottom 60%', scrub: 0.6 } });
  steps.forEach((s) => ScrollTrigger.create({ trigger: s, start: 'top 60%', onEnter: () => s.classList.add('is-on'), onLeaveBack: () => s.classList.remove('is-on') }));
  steps.forEach((s) => {
    gsap.timeline({ scrollTrigger: { trigger: s, start: 'top 82%', toggleActions: 'play none none none' } })
      .from(s.querySelector('.jr-step__year'), { y: 30, opacity: 0, duration: 0.7, ease: 'power3.out' })
      .from(s.querySelector('.jr-step__ph'), { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'power4.inOut' }, 0.05)
      .from(s.querySelector('.jr-step__ph > *'), { scale: 1.2, duration: 1.2, ease: 'power2.out' }, 0.05)
      .from(s.querySelectorAll('.jr-step__body > *'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 0.3);
  });
  // 4. Con số: màn thông số hiện lên, khung AF thu vào
  const lcd = document.querySelector('.jr-lcd');
  gsap.timeline({ scrollTrigger: { trigger: lcd, start: 'top 82%', toggleActions: 'play none none none' } })
    .from('.jr-sum__lead', { y: 20, opacity: 0, duration: 0.6, ease: 'power3.out' })
    .from(lcd, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'power4.inOut' }, 0.1)
    .from(lcd.querySelectorAll('.jr-lcd__vf i'), { scale: 1.8, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, 0.6);

  // 5. Đồ nghề: thẻ hiện lần lượt, nét vẽ tự chạy
  ScrollTrigger.batch('.ab-item', {
    start: 'top 88%', once: true,
    onEnter: (els) => {
      gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.08, ease: 'power3.out' });
      els.forEach((el, i) => gsap.fromTo(el.querySelectorAll('.ab-item__draw [pathLength]'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.4, stagger: 0.05, delay: 0.15 + i * 0.08, ease: 'power2.inOut' }));
    },
  });
  gsap.set('.ab-item', { opacity: 0 });
  // nền túi đồ nghề chuyển động: lưới trôi ngược chiều cuộn, đèn rọi đi theo chuột (không có chuột thì tự lượn)
  const gear = document.querySelector('.ab-gear');
  const setH = () => gear.style.setProperty('--gear-h', gear.offsetHeight + 'px');
  setH(); addEventListener('resize', setH);
  gsap.fromTo('.ab-gear__mat', { y: 0 }, { y: -200, ease: 'none', scrollTrigger: { trigger: gear, start: 'top bottom', end: 'bottom top', scrub: true } });
  const light = gear.querySelector('.ab-gear__light');
  const lx = gsap.quickTo(light, 'x', { duration: 1.2, ease: 'power3.out' });
  const ly = gsap.quickTo(light, 'y', { duration: 1.2, ease: 'power3.out' });
  gsap.set(light, { x: gear.offsetWidth * 0.5, y: 120 });
  let mouse = false;
  gear.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mouse = true; const r = gear.getBoundingClientRect(); lx(e.clientX - r.left); ly(e.clientY - r.top); });
  gear.addEventListener('pointerleave', () => { mouse = false; });
  let seen = false;
  ScrollTrigger.create({ trigger: gear, start: 'top bottom', end: 'bottom top', onToggle: (st) => { seen = st.isActive; } });
  const t0 = performance.now();
  gsap.ticker.add(() => { // tự lượn chậm hình số 8 khi không rê chuột (chỉ khi đang nhìn thấy)
    if (mouse || !seen) return;
    const t = (performance.now() - t0) / 1000, w = gear.offsetWidth, h = gear.offsetHeight;
    lx(w * (0.5 + 0.32 * Math.sin(t * 0.35))); ly(h * (0.35 + 0.22 * Math.sin(t * 0.7)));
  });
  gsap.utils.toArray('.ab-kit__group, .ab-kit__note').forEach((el) => gsap.from(el, { y: 20, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));

  // 7. Khung ngắm kết trang thu vào ôm lấy lời mời
  gsap.from('.ab-cta__vf i', { scale: 2.2, opacity: 0, duration: 1, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: '.ab-cta', start: 'top 70%', once: true } });
}

// 4. Con số đếm lên
document.querySelectorAll('.ab-stats b').forEach((b) => {
  if (reduced) return;
  ScrollTrigger.create({ trigger: b, start: 'top 85%', once: true, onEnter: () => countUp(gsap, b) });
});

// 6. Băng chuyền tên khách hàng: hai hàng chạy ngược nhau, cuộn nhanh thì chạy nhanh
document.querySelectorAll('.ab-marquee__row').forEach((row) => {
  row.append(row.querySelector('ul').cloneNode(true));
  row.lastElementChild.setAttribute('aria-hidden', 'true');
  if (reduced) return;
  const rev = row.classList.contains('ab-marquee__row--rev');
  const tw = gsap.fromTo(row, { xPercent: rev ? -50 : 0 }, { xPercent: rev ? 0 : -50, duration: 36, ease: 'none', repeat: -1 });
  ScrollTrigger.create({ trigger: row, start: 'top bottom', end: 'bottom top', onUpdate: (s) => gsap.to(tw, { timeScale: 1 + Math.min(Math.abs(s.getVelocity()) / 400, 5), duration: 0.2, overwrite: true, onComplete: () => gsap.to(tw, { timeScale: 1, duration: 1 }) }) });
  row.addEventListener('mouseenter', () => gsap.to(tw, { timeScale: 0.15, duration: 0.5 }));
  row.addEventListener('mouseleave', () => gsap.to(tw, { timeScale: 1, duration: 0.5 }));
});

// ---------- 2. Câu chuyện: mỗi chương hiện MỘT lần khi cuộn tới (không ghim, không tua theo cuộn) ----------
function initStory() {
  const sec = document.querySelector('.ab-story');
  // tách chữ: mỗi từ một khối không ngắt dòng, mỗi ký tự một ô (tiếng Nhật: từng ký tự)
  const split = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('[aria-hidden]')) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((tok) => {
        if (!tok) return;
        if (/^\s+$/.test(tok)) { frag.append(' '); return; }
        const w = document.createElement('span');
        w.className = 'st-w';
        [...tok].forEach((ch) => { const c = document.createElement('span'); c.className = 'st-c'; c.textContent = ch; w.append(c); });
        if (lang === 'ja') frag.append(...w.childNodes); else frag.append(w);
      });
      n.replaceWith(frag);
    });
    return el.querySelectorAll('.st-c');
  };
  const once = (el, start = 'top 80%') => ({ trigger: el, start, toggleActions: 'play none none none' }); // chạy 1 lần, không tự huỷ (tránh lỗi khi đoạn ghim Hành trình tính lại vị trí)

  // tiêu đề: chữ trồi lên
  const head = sec.querySelector('.st-head');
  gsap.timeline({ scrollTrigger: once(head) })
    .from(head.querySelectorAll('.label, .st-head__hello'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' })
    .from(split(head.querySelector('.st-head__title')), { yPercent: 110, opacity: 0, rotate: 6, duration: 0.6, stagger: 0.015, ease: 'power3.out' }, 0.15);

  // 3 chương: ảnh mở như màn trập + lấy nét, khung AF khoá; chữ trồi lên, kỹ năng hiện lần lượt
  sec.querySelectorAll('.st-ch').forEach((ch) => {
    const tl = gsap.timeline({ scrollTrigger: once(ch, 'top 72%'), onComplete: () => ch.classList.add('is-lock') });
    tl.from(ch.querySelector('.st-ch__ph'), { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'power4.inOut' })
      .from(ch.querySelector('.st-ch__ph img'), { scale: 1.2, filter: 'blur(14px)', duration: 1.4, ease: 'power2.out', clearProps: 'filter' }, 0.1)
      .from(ch.querySelectorAll('.st-ch__vf i'), { scale: 1.8, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, 0.5)
      .from(ch.querySelector('.st-ch__tag'), { y: 16, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.2)
      .from(split(ch.querySelector('.st-ch__title')), { yPercent: 110, opacity: 0, rotate: 6, duration: 0.6, stagger: 0.012, ease: 'power3.out' }, 0.3)
      .from(ch.querySelectorAll('.st-ch__pixel, .st-ch__text'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power3.out' }, 0.7)
      .from(ch.querySelectorAll('.st-ch__skills li'), { y: 12, opacity: 0, duration: 0.4, stagger: 0.06, ease: 'power3.out' }, 0.9);
    // chương Code: chữ "một pixel" lệch khỏi hàng, nhãn đỏ 1px, rồi bật khớp vào chỗ
    const px = ch.querySelector('.st-px');
    if (px) tl.fromTo(px.firstElementChild, { x: 5, y: -6 }, { x: 0, y: 0, duration: 0.4, ease: 'back.out(3)' }, 1.7)
      .fromTo(px.querySelector('em'), { opacity: 0 }, { opacity: 1, duration: 0.2, repeat: 1, yoyo: true, repeatDelay: 0.7 }, 0.9);
  });

  // câu tính cách: từng từ sáng dần
  const me = sec.querySelector('.st-me');
  gsap.timeline({ scrollTrigger: once(me) })
    .from(split(me.querySelector('.st-me__line')), { yPercent: 110, opacity: 0, duration: 0.6, stagger: 0.015, ease: 'power3.out' })
    .from(split(me.querySelectorAll('.st-me__line')[1]), { yPercent: 110, opacity: 0, duration: 0.6, stagger: 0.015, ease: 'power3.out' }, 0.5)
    // điểm chốt "Đó là mình.": chữ đầy ảnh mờ → nét, khung AF thu vào rồi khoá, nháy đèn như vừa chụp
    .from(split(me.querySelector('.st-sign__word')), { opacity: 0, filter: 'blur(10px)', y: 8, duration: 0.9, stagger: 0.05, ease: 'power2.out', clearProps: 'filter' }, 1.0) // từng chữ lấy nét lần lượt
    .from(me.querySelectorAll('.st-sign__af i'), { scale: 1.8, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, 1.2)
    .from(me.querySelector('.st-sign__hud'), { opacity: 0, y: 10, duration: 0.5, ease: 'power3.out' }, 1.6)
    .add(() => me.querySelector('.st-sign').classList.add('is-lock'), 2.0)
    .fromTo('.flash', { autoAlpha: 0.45 }, { autoAlpha: 0, duration: 0.5, ease: 'power2.out', immediateRender: false }, 2.0);
}
