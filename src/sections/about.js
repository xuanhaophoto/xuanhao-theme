import { countUp } from '../core/motion.js';

// Dòng code chạy nền (bên trái) — chủ đề "từ dòng code đến khung hình"
const CODE = [
  '<b>const</b> shot = camera.<em>capture</em>({',
  '  iso: <b>100</b>, shutter: <em>\'1/250\'</em>, f: <b>1.8</b>,',
  '});',
  '<b>&lt;section</b> class=<em>"story"</em> data-frame=<em>"01"</em><b>&gt;</b>',
  '  <b>&lt;h1&gt;</b>Từ dòng code<b>&lt;/h1&gt;</b>',
  '<b>&lt;/section&gt;</b>',
  '.frame { aspect-ratio: <b>3 / 2</b>; }',
  'gsap.<em>to</em>(<em>\'.lens\'</em>, { focus: <b>1</b> });',
  '<b>if</b> (light.isGolden) <em>shoot</em>();',
  '<b>export default function</b> <em>Story</em>() {',
  '  <b>return</b> frames.<em>map</em>(f =&gt; f.<em>grade</em>());',
  '}',
  'timeline.<em>cut</em>(<b>00</b>:<b>00</b>:<b>04</b>:<b>12</b>);',
  'color.<em>lut</em>(<em>\'XH-warm\'</em>);',
  '<b>await</b> render({ fps: <b>25</b>, res: <em>\'4K\'</em> });',
  '<b>const</b> focus = af.<em>track</em>(face);',
  'export.<em>webp</em>({ quality: <b>78</b> });',
  '<b>&lt;img</b> loading=<em>"lazy"</em> alt=<em>"khoảnh khắc"</em> <b>/&gt;</b>',
];

export function initAbout(gsap, ScrollTrigger, { reduced }) {
  const sec = document.querySelector('.about');
  const media = sec.querySelector('.about__media');
  const img = media.querySelector('img');

  // ---- nền động ----
  const code = sec.querySelector('.about__code');
  const cols = 3;
  code.innerHTML = Array.from({ length: cols }, (_, c) => {
    const lines = Array.from({ length: 26 }, (_, k) => CODE[(k * 5 + c * 7) % CODE.length]).join('\n');
    return `<div class="about__col" style="--d:${46 + c * 14}s">${lines}\n${lines}</div>`; // nhân đôi để chạy vòng liền mạch
  }).join('');
  const setH = () => sec.style.setProperty('--about-h', sec.offsetHeight + 'px');
  setH(); addEventListener('resize', setH);

  if (!reduced) {
    // đèn rọi theo chuột, không có chuột thì tự lượn
    const light = sec.querySelector('.about__light');
    const lx = gsap.quickTo(light, 'x', { duration: 1.2, ease: 'power3.out' });
    const ly = gsap.quickTo(light, 'y', { duration: 1.2, ease: 'power3.out' });
    gsap.set(light, { x: sec.offsetWidth * 0.3, y: sec.offsetHeight * 0.4 });
    let mouse = false, seen = false;
    sec.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mouse = true; const r = sec.getBoundingClientRect(); lx(e.clientX - r.left); ly(e.clientY - r.top); });
    sec.addEventListener('pointerleave', () => { mouse = false; });
    ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: (s) => { seen = s.isActive; } });
    const t0 = performance.now();
    const tc = sec.querySelector('.about__tc');
    gsap.ticker.add(() => {
      if (!seen) return;
      const t = (performance.now() - t0) / 1000;
      // timecode REC chạy như máy quay đang ghi
      const f = Math.floor(t * 25), p = (n) => String(n).padStart(2, '0');
      tc.textContent = `${p(Math.floor(f / 90000) % 24)}:${p(Math.floor(f / 1500) % 60)}:${p(Math.floor(f / 25) % 60)}:${p(f % 25)}`;
      if (mouse) return;
      const w = sec.offsetWidth, h = sec.offsetHeight;
      lx(w * (0.45 + 0.35 * Math.sin(t * 0.3))); ly(h * (0.5 + 0.3 * Math.sin(t * 0.6)));
    });

    // mặt nạ mở từ giữa + zoom 110→100%
    gsap.fromTo(media, { clipPath: 'inset(50% 50% 50% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: media, start: 'top 80%', once: true } });
    gsap.fromTo(img, { scale: 1.1 }, { scale: 1, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: media, start: 'top 80%', once: true } });
    // thanh monitor + khung lấy nét hiện sau ảnh
    gsap.from(sec.querySelectorAll('.about__bar, .about__af'), { opacity: 0, y: 10, duration: 0.6, stagger: 0.1, delay: 1, ease: 'power2.out', scrollTrigger: { trigger: media, start: 'top 80%', once: true } });
    // ảnh trôi chậm hơn chữ
    gsap.fromTo(img, { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
  }

  const nums = sec.querySelectorAll('[data-count]');
  ScrollTrigger.create({
    trigger: sec.querySelector('.stats'), start: 'top 85%', once: true,
    onEnter: () => nums.forEach((n, i) => gsap.delayedCall(i * 0.12, () => countUp(gsap, n))),
  });

  gsap.from(sec.querySelectorAll('.chip'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out', scrollTrigger: { trigger: sec.querySelector('.chips'), start: 'top 90%', once: true } });
}
