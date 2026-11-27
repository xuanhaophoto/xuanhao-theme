// Sóng âm cam: các vạch dọc chạy ngang, biên độ theo tốc độ cuộn
export function initPodcast(gsap, ScrollTrigger, { reduced, lenis }) {
  const sec = document.querySelector('.podcast');
  const cv = sec.querySelector('.podcast__wave');
  const g = cv.getContext('2d');
  let w = 0, h = 0, dpr = Math.min(devicePixelRatio, 2);
  // đặt sóng nằm ngang giữa ảnh bìa các tập
  const place = () => { const eps = sec.querySelector('.episodes'), c = eps.querySelector('.ep__cover'); if (!c) return; cv.style.top = `${eps.offsetTop + c.offsetTop + c.offsetHeight / 2 - cv.clientHeight / 2}px`; }; // offset: bỏ qua hiệu ứng trượt
  const size = () => { place(); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  ScrollTrigger.addEventListener('refresh', place);
  size();
  addEventListener('resize', size);

  let energy = 0.15, t = 0, visible = false;
  const draw = () => {
    if (!visible) return;
    const v = lenis ? Math.abs(lenis.velocity) : 0;
    energy += (Math.min(0.15 + v * 0.04, 1) - energy) * 0.08;
    t += 0.04 + energy * 0.08;
    g.clearRect(0, 0, w, h);
    const gap = 9, n = Math.ceil(w / gap);
    for (let i = 0; i < n; i++) {
      const x = i * gap;
      const env = Math.sin((i / n) * Math.PI);
      const a = (Math.sin(i * 0.21 + t) * 0.5 + Math.sin(i * 0.067 - t * 0.7) * 0.35 + Math.sin(i * 0.53 + t * 1.7) * 0.15) * env;
      const bar = Math.max(2, Math.abs(a) * (h * 0.48) * energy * 1.6);
      g.fillStyle = `rgba(228,156,35,${0.18 + env * 0.4})`;
      g.fillRect(x, h / 2 - bar, 2, bar * 2);
    }
  };
  if (!reduced) {
    ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    gsap.ticker.add(draw);
  } else { visible = true; energy = 0.25; draw(); visible = false; }

  gsap.from(sec.querySelectorAll('.ep'), { y: 40, opacity: 0, filter: 'blur(6px)', duration: 0.7, stagger: 0.12, ease: 'power2.out', scrollTrigger: { trigger: sec.querySelector('.episodes'), start: 'top 85%', once: true } });
}
