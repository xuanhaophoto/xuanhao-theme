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


  // màn kết: dòng 2 câu chốt tô màu nhấn; tên → câu chốt (trồi từng dòng) → câu phụ → nút → hàng liên hệ
  const big = sec.querySelector('.contact__big');
  const af = sec.querySelector('.contact__af');
  const lines = big.innerHTML.split(/<br\s*\/?>/i);
  big.innerHTML = lines.map((l, i) => `<span class="w${i === lines.length - 1 ? ' w--acc' : ''}" style="display:inline-block;overflow:hidden;vertical-align:top;padding:.12em .04em .2em;margin:-.12em -.04em -.2em"><span style="display:inline-block">${l.trim()}</span></span>`).join('<br />');
  gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top 70%', once: true } })
    .from(sec.querySelector('.contact__who-t'), { x: -16, opacity: 0, duration: 0.6, ease: 'power2.out' })
    .fromTo(af, { scale: 1.18, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'power3.out' }, 0)
    .to(af, { scale: 0.985, duration: 0.1, yoyo: true, repeat: 3, ease: 'power1.inOut' }, 0.6) // săn nét
    .add(() => af.classList.add('is-lock'), 1.0) // khoá nét: 4 góc đổi cam
    .from(big.querySelectorAll('.w > span'), { yPercent: 120, duration: 1.1, ease: 'expo.out', stagger: 0.12, onComplete() { big.querySelectorAll('.w').forEach((w) => { w.style.overflow = 'visible'; }); } }, 0.1)
    .from(sec.querySelector('.contact__lead'), { y: 18, opacity: 0, filter: 'blur(8px)', duration: 0.7, ease: 'power3.out' }, 0.55)
    .fromTo(sec.querySelector('.contact__cta'), { clipPath: 'inset(50% 0% 50% 0% round 999px)', y: 20, opacity: 0 }, { clipPath: 'inset(0% 0% 0% 0% round 999px)', y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', clearProps: 'clipPath,transform,opacity' }, 0.75)
    .from(sec.querySelectorAll('.contact__links .btn'), { y: 16, opacity: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out', clearProps: 'transform,opacity' }, 0.95);

  // link cũ kiểu /?dv=photo&goi=2 → trang Đặt lịch riêng
  const qs = new URLSearchParams(location.search);
  if (qs.get('dv')) location.replace(`${lang === 'vi' ? '' : '/' + lang}/dat-lich/${location.search}`);

  initToTop(gsap, lenis); // nút về đầu trang (dùng chung mọi trang)
}
