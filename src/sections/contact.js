import { initToTop } from '../core/totop.js';
import { lang } from '../core/i18n.js';

export function initContact(gsap, ScrollTrigger, { lenis }) {
  const sec = document.querySelector('.contact');
  const avatar = sec.querySelector('.avatar');
  const main = avatar.querySelector('.avatar__main');
  const dot = avatar.querySelector('.avatar__dot');
  const L = 2 * Math.PI * 88;
  gsap.set(main, { strokeDasharray: L, strokeDashoffset: L, rotate: -90, svgOrigin: '100 100' });
  gsap.set(dot, { opacity: 0 });

  // khung ngắm bay tới avatar rồi "cuộn tròn" thành vòng cam
  ScrollTrigger.create({
    trigger: avatar, start: 'top 75%', once: true,
    onEnter: () => {
      gsap.timeline({ delay: 0.5 })
        .to(main, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' })
        .set(dot, { opacity: 1 }, 0)
        .fromTo(dot, { rotate: 0 }, { rotate: 360, svgOrigin: '100 100', duration: 1.4, ease: 'power2.inOut' }, 0)
        .to(dot, { rotate: '+=360', duration: 8, ease: 'none', repeat: -1 });
    },
  });


  gsap.from(sec.querySelectorAll('.contact__id > *:not(.avatar)'), { y: 20, opacity: 0, filter: 'blur(8px)', duration: 0.6, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: sec, start: 'top 70%', once: true } });

  // link cũ kiểu /?dv=photo&goi=2 → trang Đặt lịch riêng
  const qs = new URLSearchParams(location.search);
  if (qs.get('dv')) location.replace(`${lang === 'vi' ? '' : '/' + lang}/dat-lich/${location.search}`);

  initToTop(gsap, lenis); // nút về đầu trang (dùng chung mọi trang)
}
