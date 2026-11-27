import { t } from '../core/i18n.js';
import { stepSnap } from '../core/motion.js';
import { tc } from '../core/hud.js';

// 3 clip nối liền trong reel-scrub (giây): nến & thiệp → cổng hoa → cô dâu chú rể bên sông
const CLIPS = [
  { name: t('Gia tiên · nến & thiệp'), start: 0, end: 2, thumbs: ['0.3', '1', '1.7'] },
  { name: t('Gia tiên · cổng hoa'), start: 2, end: 4, thumbs: ['2.3', '3', '3.7'] },
  { name: t('Officia · bên sông'), start: 4, end: 7, thumbs: ['4.4', '5.2', '6', '6.7'] },
];
const TOTAL = 7;

export function initVideo(gsap, ScrollTrigger, { mm }) {
  const sec = document.querySelector('.video');
  const pin = sec.querySelector('.video__pin');
  const video = sec.querySelector('.video__clip');
  // video tua chỉ tải khi người xem cuộn gần tới (trang đầu nhẹ hơn ~4.7MB)
  ScrollTrigger.create({ trigger: sec, start: 'top 300%', once: true, onEnter: () => { video.preload = 'auto'; video.load(); } });
  const tcEl = sec.querySelector('.video__tc');
  const tl = sec.querySelector('.tl');
  const v1 = sec.querySelector('.tl__track--v1 .tl__lane');
  const v2 = sec.querySelector('.tl__track--v2 .tl__lane');
  const ruler = sec.querySelector('.tl__ruler');
  const wave = sec.querySelector('.tl__wave');
  const head = sec.querySelector('.tl__playhead');

  // khối clip V1
  CLIPS.forEach((c) => {
    v1.insertAdjacentHTML('beforeend', `<div class="tl__clip" style="left:${(c.start / TOTAL) * 100}%;width:calc(${((c.end - c.start) / TOTAL) * 100}% - 3px)">${c.thumbs.map((t) => `<img src="/img/thumb/t${t}.webp" alt="" loading="lazy">`).join('')}<em>${c.name}</em></div>`);
  });
  // V2: phần thừa (offcut) sẽ bị "chỉ xoá" khi playhead chạm ranh giới
  const offcuts = [
    { at: 1.55, w: 0.75, name: 'B-roll' }, { at: 3.45, w: 0.85, name: 'B-roll' }, { at: 5.6, w: 0.9, name: 'Cutaway' },
  ];
  offcuts.forEach((o) => v2.insertAdjacentHTML('beforeend', `<div class="tl__clip tl__clip--b" data-at="${o.at}" style="left:${(o.at / TOTAL) * 100}%;width:${(o.w / TOTAL) * 100}%"><em>${o.name}</em></div>`));
  const offEls = [...v2.querySelectorAll('.tl__clip--b')];
  // thước timecode
  for (let s = 0; s <= TOTAL; s += 0.5) {
    const x = (s / TOTAL) * 100;
    ruler.insertAdjacentHTML('beforeend', Number.isInteger(s) ? `<span style="left:${x}%">00:0${s}</span><b style="left:${x}%;height:7px"></b>` : `<b style="left:${x}%"></b>`);
  }
  // dạng sóng âm thanh
  const W = 1000, H = 30;
  let d = '';
  for (let x = 0; x < W; x += 4) {
    const a = (Math.sin(x * 0.05) * 0.3 + Math.sin(x * 0.013) * 0.4 + Math.random() * 0.5) * (H / 2) * 0.9;
    d += `M${x} ${H / 2 - Math.abs(a)}V${H / 2 + Math.abs(a)}`;
  }
  wave.setAttribute('viewBox', `0 0 ${W} ${H}`);
  wave.innerHTML = `<path d="${d}" stroke="currentColor" stroke-width="2" opacity=".55"/>`;

  const setPlayhead = (p) => {
    const lane = v1.getBoundingClientRect();
    const tr = tl.getBoundingClientRect();
    head.style.left = `${lane.left - tr.left + p * lane.width}px`;
    const sec2 = p * TOTAL;
    tcEl.textContent = tc(sec2);
    offEls.forEach((o) => {
      const cut = sec2 >= parseFloat(o.dataset.at);
      if (cut !== o._cut) {
        o._cut = cut;
        gsap.to(o, cut ? { y: 30, opacity: 0, duration: 0.45, ease: 'power2.in' } : { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' });
      }
    });
  };

  // desktop: thanh cuộn = playhead, video tua theo cuộn
  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    video.pause();
    let target = 0, ready = false;
    video.addEventListener('loadedmetadata', () => { ready = true; }, { once: true });
    if (video.readyState >= 1) ready = true;
    const st = ScrollTrigger.create({
      // 3 clip = 3 bước: lăn 1 nấc sang clip kế, cuộn nhanh thì lướt qua (giống phần Nhiếp ảnh)
      trigger: sec, pin, start: 'top top', end: '+=110%', scrub: 0.4,
      snap: stepSnap([0, ...CLIPS.slice(1).map((c) => c.start / TOTAL), 1]),
      onUpdate: (self) => { target = self.progress; setPlayhead(self.progress); },
    });
    // tua mượt: chỉ seek khi frame trước đã xong
    let seeking = false;
    video.addEventListener('seeked', () => { seeking = false; });
    const tick = () => {
      if (!ready || seeking) return;
      const t = Math.min(target * TOTAL, (video.duration || TOTAL) - 0.04);
      if (Math.abs(video.currentTime - t) > 0.02) { seeking = true; video.currentTime = t; }
    };
    gsap.ticker.add(tick);
    setPlayhead(0);
    return () => { gsap.ticker.remove(tick); st.kill(); };
  });

  // điện thoại: tự phát lặp, tắt tiếng; thanh tiến độ chạy theo video
  mm.add('(max-width: 900px), (prefers-reduced-motion: reduce)', () => {
    video.loop = true;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? video.play().catch(() => {}) : video.pause()));
    io.observe(video);
    const upd = () => { const p = video.currentTime / (video.duration || TOTAL); head.style.left = `${8 + p * (tl.clientWidth - 18)}px`; tcEl.textContent = tc(video.currentTime); };
    video.addEventListener('timeupdate', upd);
    return () => { io.disconnect(); video.removeEventListener('timeupdate', upd); video.loop = false; };
  });

  // 4 thẻ dịch vụ hiện so le
  gsap.from('.services .card', { y: 40, opacity: 0, filter: 'blur(6px)', duration: 0.7, stagger: 0.1, ease: 'power2.out', scrollTrigger: { trigger: '.services', start: 'top 80%', once: true } });
  document.querySelectorAll('.services .card').forEach((c) => {
    c.addEventListener('mouseenter', () => window.__vf?.hover(c));
    c.addEventListener('mouseleave', () => window.__vf?.unhover(c));
  });

  // Showreel: màn xem trước nở ra toàn màn hình
  const modal = document.querySelector('.reel-modal');
  const reel = modal.querySelector('video');
  const monitor = sec.querySelector('.video__monitor');
  sec.querySelector('.video__reel').addEventListener('click', () => {
    const r = monitor.getBoundingClientRect();
    modal.hidden = false;
    window.__lenis?.stop();
    const clip = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 6px)`;
    gsap.fromTo(modal, { clipPath: clip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.8, ease: 'power3.inOut', onComplete: () => { reel.play().catch(() => {}); } });
    modal.querySelector('.reel-modal__close').focus();
  });
  const closeReel = () => {
    reel.pause();
    const r = monitor.getBoundingClientRect();
    gsap.to(modal, { clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 6px)`, duration: 0.6, ease: 'power3.inOut', onComplete: () => { modal.hidden = true; window.__lenis?.start(); } });
  };
  modal.querySelector('.reel-modal__close').addEventListener('click', closeReel);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeReel(); });
}
