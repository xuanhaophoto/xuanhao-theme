// Trang Podcast (/podcast/) — templates/podcast.php. Nền tối "phòng chiếu" dùng chung Portfolio (core/pfshell.js).
// Hero: sóng âm cam chạy chậm, nhạt phía sau chữ; nhỉnh lên khi cuộn và chỗ con trỏ.
import '@fontsource-variable/manrope';
import '@fontsource/geist-mono/400.css';
import '@fontsource/geist-mono/500.css';
import '@fontsource/geist-mono/600.css';
import { lang } from './core/i18n.js';
if (lang === 'ja') { import('@fontsource/noto-sans-jp/400.css'); import('@fontsource/noto-sans-jp/700.css'); }
import './styles/tokens.css';
import './styles/base.css';
import './styles/portfolio.css';
import './styles/podcast-page.css';
import { initPfShell, splitWords } from './core/pfshell.js';
import { initEpPlayer } from './core/epplayer.js';

const { gsap, ScrollTrigger, lenis, reduced, curtainOpened } = initPfShell();
initEpPlayer(); // bấm tập → xem ngay trên trang

// ---------- sóng âm hero ----------
const hero = document.querySelector('.pc-hero');
const cv = hero.querySelector('.pc-hero__wave');
const g = cv.getContext('2d');
let w = 0, h = 0, dpr = Math.min(devicePixelRatio, 2);
const size = () => { w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
size();
addEventListener('resize', size);

let energy = 0, base = 0.26, t = 0, visible = true, mx = -1, boost = 0;
hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; } });
hero.addEventListener('pointerleave', () => { mx = -1; });
const draw = () => {
  if (!visible) return;
  const v = lenis ? Math.abs(lenis.velocity) : 0;
  energy += (Math.min(base + v * 0.025, 0.6) - energy) * 0.04;
  boost += ((mx < 0 ? 0 : 1) - boost) * 0.08;
  t += 0.012 + energy * 0.02;
  g.clearRect(0, 0, w, h);
  const gap = w < 700 ? 7 : 9, n = Math.ceil(w / gap), bw = 2;
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const env = Math.pow(Math.sin(p * Math.PI), 0.8);
    const a = (Math.sin(i * 0.18 + t) * 0.5 + Math.sin(i * 0.061 - t * 0.7) * 0.35 + Math.sin(i * 0.47 + t * 1.6) * 0.15) * env;
    const near = mx < 0 ? 0 : Math.exp(-((p - mx) ** 2) / 0.004) * boost; // nhô lên quanh con trỏ
    const bar = Math.max(1, Math.abs(a) * (h * 0.46) * energy * 1.5 + near * h * 0.06);
    g.fillStyle = `rgba(232,169,72,${0.04 + env * 0.16 + near * 0.12})`;
    g.fillRect(i * gap, h / 2 - bar, bw, bar * 2);
  }
};
if (!reduced) {
  ScrollTrigger.create({ trigger: hero, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
  gsap.ticker.add(draw);
} else { energy = base; draw(); visible = false; }

// ---------- mở đầu + tập trượt lên khi cuộn tới ----------
const title = document.querySelector('.pc-hero__title');
const wordEls = splitWords(title, lang);
await curtainOpened;
if (reduced) title.classList.add('is-done');
else {
  energy = 0;
  gsap.timeline()
    // mic hiện đầu tiên: nảy nhẹ từ nhỏ + mờ → rõ, icon bên trong hiện trễ một nhịp; sóng lan (CSS) bắt đầu sau đó
    .fromTo('.pc-hero__mic', { opacity: 0, scale: 0.55, y: 16, filter: 'blur(8px)' }, { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', duration: 1.1, ease: 'back.out(1.7)', clearProps: 'filter' }, 0)
    .fromTo('.pc-hero__mic .ico', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'back.out(2)' }, 0.35)
    .fromTo('.pc-hero__label', { opacity: 0, letterSpacing: '0.5em' }, { opacity: 1, letterSpacing: '0.28em', duration: 1.2, ease: 'power3.out' }, 0.2)
    .fromTo(wordEls, { yPercent: 110, opacity: 0, filter: 'blur(14px)' }, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, stagger: 0.1, ease: 'expo.out', clearProps: 'filter', onComplete: () => title.classList.add('is-done') }, 0.3)
    .fromTo('.pc-hero__slogan, .pc-hero__lead, .pc-hero__bar', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, 0.9)
    .call(() => { energy = 0.5; }, null, 0.35); // sóng nhỉnh lên cùng chữ rồi lắng dần
  gsap.to('.pc-hero__in', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  const feat = document.querySelector('.pc-feat');
  if (feat) gsap.timeline({ scrollTrigger: { trigger: feat, start: 'top 80%', once: true } })
    .fromTo('.pc-feat__cover', { opacity: 0, y: 60, clipPath: 'inset(10% 10% 10% 10%)' }, { opacity: 1, y: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.out' })
    .fromTo('.pc-frame__side', { opacity: 0, y: 30 }, { opacity: 0.7, y: 0, duration: 1, ease: 'power3.out' }, 0.4)
    .fromTo('.pc-feat__body > *', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, 0.2);
  const cards = gsap.utils.toArray('.pc-card');
  if (cards.length) {
    gsap.set(cards, { opacity: 0, y: 50 });
    ScrollTrigger.batch(cards, { start: 'top 92%', once: true, onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out' }) });
  }
}
document.fonts?.ready.then(() => ScrollTrigger.refresh());
