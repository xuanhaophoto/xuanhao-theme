import { countUp } from '../core/motion.js';
import { sound } from '../core/sound.js';

// Về Xuân Hào — dòng thời gian 5 cảnh.
// • Line cam tự vẽ theo cuộn: chỉ đổi transform (scaleY của vạch, y của chấm sáng) → card đồ hoạ lo, không vẽ lại trang.
// • Mỗi cảnh hiện MỘT lần khi line chạm tới: chấm sáng lên, ảnh mở từ giữa + khung AF khép vào + mờ→nét (như lấy nét), chữ trồi lên.
export function initAbout(gsap, ScrollTrigger, { reduced }) {
  const sec = document.querySelector('.about');
  if (!sec) return;
  const tl = sec.querySelector('.atl');
  const fill = tl.querySelector('.atl__fill');
  const tip = tl.querySelector('.atl__tip');
  const chs = [...tl.querySelectorAll('.atl__ch')];
  const LINE = '60%'; // đầu line luôn nằm ở 60% chiều cao màn hình

  if (reduced) {
    gsap.set(fill, { scaleY: 1 }); gsap.set(tip, { autoAlpha: 0 });
    chs.forEach((c) => c.classList.add('is-on'));
  } else {
    const st = { trigger: tl, start: `top ${LINE}`, end: `bottom ${LINE}`, scrub: 0.5, invalidateOnRefresh: true };
    gsap.fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: st });
    gsap.fromTo(tip, { y: 0 }, { y: () => tl.offsetHeight, ease: 'none', scrollTrigger: { ...st } });

    chs.forEach((c) => {
      const media = c.querySelector('.atl__media');
      const pic = media.querySelector('img, .atl__code');
      const af = media.querySelectorAll('.atl__af i');
      const small = c.querySelectorAll('.atl__meta, .atl__d, .atl__media figcaption');
      gsap.set(media, { clipPath: 'inset(50% 50% 50% 50%)' });
      gsap.set(small, { opacity: 0, y: 16 });
      ScrollTrigger.create({
        trigger: c.querySelector('.atl__dot'), start: `center ${LINE}`,
        onEnter: () => c.classList.add('is-on'),
        onLeaveBack: () => c.classList.remove('is-on'),
      });
      ScrollTrigger.create({
        trigger: c, start: 'top 72%', once: true,
        onEnter: () => {
          gsap.timeline()
            .to(media, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut' })
            .fromTo(pic, { scale: 1.18, filter: 'blur(10px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.3, ease: 'power3.out', clearProps: 'filter' }, 0.15)
            .fromTo(af, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, 0.6)
            .add(() => sound.beep(), 1.1)
            .to(small, { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.2);
        },
      });
    });
  }

  const nums = sec.querySelectorAll('[data-count]');
  ScrollTrigger.create({
    trigger: sec.querySelector('.stats'), start: 'top 85%', once: true,
    onEnter: () => nums.forEach((n, i) => gsap.delayedCall(i * 0.12, () => countUp(gsap, n))),
  });
}
