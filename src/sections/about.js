import { countUp } from '../core/motion.js';
import { sound } from '../core/sound.js';

// Về Xuân Hào (bản gọn) — cuộn tới là chạy MỘT lần, không gắn vào cuộn:
// ảnh mở từ dưới lên + khung ngắm khép vào (bíp lấy nét) → chữ trồi lên từng dòng → câu ký tên gạch chân → số đếm.
export function initAbout(gsap, ScrollTrigger, { reduced }) {
  const sec = document.querySelector('.about');
  if (!sec) return;
  const frame = sec.querySelector('.ab2__frame');
  const img = frame.querySelector('img');
  const vf = frame.querySelectorAll('.ab2__vf i');
  const af = frame.querySelector('.ab2__af');
  const lines = sec.querySelectorAll('.ab2__label, .ab2__hello, .ab2__title, .ab2__code > p, .ab2__stats, .ab2__chips, .afbtn, .ab2__hud');
  const nums = sec.querySelectorAll('[data-count]');
  const count = () => nums.forEach((n, i) => gsap.delayedCall(i * 0.12, () => countUp(gsap, n)));

  if (reduced) { ScrollTrigger.create({ trigger: sec, start: 'top 75%', once: true, onEnter: count }); return; }

  gsap.set(frame, { clipPath: 'inset(100% 0% 0% 0% round 20px)' });
  gsap.set(lines, { opacity: 0, y: 28 });
  gsap.set(vf, { opacity: 0, scale: 1.8 });
  gsap.set(af, { opacity: 0 });
  ScrollTrigger.create({
    trigger: sec, start: 'top 70%', once: true,
    onEnter: () => {
      gsap.timeline()
        .to(frame, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.2, ease: 'power4.inOut' })
        .fromTo(img, { scale: 1.2 }, { scale: 1, duration: 1.6, ease: 'power3.out' }, 0)
        .to(vf, { opacity: 0.9, scale: 1, duration: 0.6, stagger: 0.06, ease: 'power3.out' }, 0.8)
        // khung AF tìm mặt: co 140→100%, nháy rồi khoá nét (bíp)
        .fromTo(af, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }, 1.0)
        .to(af, { opacity: 0.25, duration: 0.06, repeat: 3, yoyo: true }, 1.35)
        .add(() => sound.beep(), 1.6)
        .to(lines, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, ease: 'power3.out' }, 0.3)
        .add(count, 1.1);
    },
  });
}
