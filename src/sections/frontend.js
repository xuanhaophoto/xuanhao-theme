import { sound } from '../core/sound.js';
import { stepSnap } from '../core/motion.js';

const CODE = `<section class="story">\n  <h1>Xuân Hào</h1>\n</section>`;

// tô màu cú pháp tông nâu/cam
function highlight(src) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc(src)
    .replace(/(&gt;)/g, '\u0001$1\u0002')
    .replace(/ (class)=("[^"]*"?)/g, ' \u0003$1\u0004=\u0005$2\u0004')
    .replace(/(&lt;\/?)([a-z0-9]+)/g, '\u0001$1\u0002\u0006$2\u0004')
    .replace(/\u0001/g, '<span class="p">').replace(/\u0002/g, '</span>')
    .replace(/\u0003/g, '<span class="a">').replace(/\u0005/g, '<span class="s">')
    .replace(/\u0006/g, '<span class="t">').replace(/\u0004/g, '</span>');
}

export function initFrontend(gsap, ScrollTrigger, { mm }) {
  const sec = document.querySelector('.fe');
  const pin = sec.querySelector('.fe__pin');
  const code = sec.querySelector('.code code');
  const pre = sec.querySelector('.code');
  const blocksBox = sec.querySelector('.code__blocks');
  const light = sec.querySelector('.site--light');
  const lightImg = light.querySelector('img');
  const dark = sec.querySelector('.site--dark');
  const skills = sec.querySelectorAll('.skills li');
  if (!lightImg.complete) lightImg.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

  let shown = -1;
  const typeTo = (n) => {
    n = Math.round(n);
    if (n === shown) return;
    if (n > shown && shown >= 0) sound.key();
    shown = n;
    code.innerHTML = highlight(CODE.slice(0, n));
  };

  // khối "build": mỗi dòng code vỡ thành vài khối
  const makeBlocks = () => {
    blocksBox.innerHTML = '';
    const cs = getComputedStyle(pre);
    const lh = parseFloat(cs.lineHeight);
    const fs = parseFloat(cs.fontSize);
    const padL = parseFloat(cs.paddingLeft), padT = parseFloat(cs.paddingTop);
    CODE.split('\n').forEach((line, li) => {
      const indent = line.length - line.trimStart().length;
      const len = line.trim().length;
      let x = indent;
      while (x < indent + len) {
        const w = Math.min(2 + Math.floor(Math.random() * 6), indent + len - x);
        blocksBox.insertAdjacentHTML('beforeend', `<i style="left:${padL + x * fs * 0.6}px;top:${padT + li * lh + lh * 0.2}px;width:${w * fs * 0.6 - 4}px;height:${lh * 0.6}px"></i>`);
        x += w;
      }
    });
    return blocksBox.querySelectorAll('i');
  };

  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    typeTo(0);
    const blocks = makeBlocks();
    gsap.set(light, { yPercent: 100 });
    const o = { n: 0 };
    // 4 bước: gõ code → web hiện → web cuộn → trang tối; lăn 1 nấc qua 1 bước (giống phần Nhiếp ảnh)
    const tl = gsap.timeline({ scrollTrigger: { trigger: sec, pin, start: 'top top', end: '+=140%', scrub: 0.4, snap: stepSnap([0, 0.35, 0.52, 0.82, 1]) } });
    // 0 → 35%: gõ từng ký tự
    tl.to(o, { n: CODE.length, duration: 0.35, ease: 'none', onUpdate: () => typeTo(o.n) }, 0)
      // 35 → 50%: build: dòng code vỡ thành khối, web trượt lên
      .to(pre, { opacity: 0, duration: 0.05 }, 0.36)
      .fromTo(blocks, { opacity: 0.9, x: 0, y: 0, rotate: 0 }, { immediateRender: false, opacity: 0, x: () => gsap.utils.random(-60, 60), y: () => gsap.utils.random(-40, 80), rotate: () => gsap.utils.random(-30, 30), duration: 0.12, stagger: 0.002, ease: 'power2.in' }, 0.36)
      .fromTo(light, { yPercent: 100 }, { yPercent: 0, duration: 0.14, ease: 'power3.out' }, 0.38)
      // 50 → 100%: web tự cuộn bên trong cửa sổ, rồi sang trang tối
      .to(lightImg, { y: () => -(lightImg.offsetHeight - light.offsetHeight) * 0.9, duration: 0.3, ease: 'none' }, 0.52)
      .to(dark, { opacity: 1, duration: 0.12 }, 0.84)
      .to({}, { duration: 0.04 });
    return () => { typeTo(CODE.length); };
  });

  // điện thoại: gõ tự động khi hiện ra
  mm.add('(max-width: 900px), (prefers-reduced-motion: reduce)', () => {
    typeTo(0);
    const o = { n: 0 };
    const tw = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 70%', once: true } })
      .to(o, { n: CODE.length, duration: 2.2, ease: 'none', onUpdate: () => typeTo(o.n) })
      .fromTo(light, { yPercent: 100 }, { yPercent: 0, duration: 0.8, ease: 'power3.out' }, '+=0.6');
    return () => tw.kill();
  });

  // thẻ kỹ năng "gõ" ra
  gsap.from(skills, { opacity: 0, y: 14, scale: 0.9, duration: 0.4, stagger: 0.07, ease: 'back.out(2)', scrollTrigger: { trigger: sec.querySelector('.skills'), start: 'top 85%', once: true } });
}
