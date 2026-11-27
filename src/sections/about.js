import { countUp } from '../core/motion.js';

import { sound } from '../core/sound.js';

export function initAbout(gsap, ScrollTrigger, { reduced }) {
  const sec = document.querySelector('.about');
  const media = sec.querySelector('.about__media');

  // ---- contact sheet: khung xem lớn + dải phim 6 khung; chạm khung nào xem khung đó, chưa ai chạm thì tự chạy khi đang nhìn thấy ----
  const imgs = [...media.querySelectorAll('img')];
  const btns = [...sec.querySelectorAll('.about__strip button')];
  const role = sec.querySelector('.about__role'), tc = sec.querySelector('.about__tc');
  const p2 = (n) => String(n).padStart(2, '0');
  let cur = 0, timer = 0, picked = false;
  const show = (i) => {
    cur = i;
    imgs.forEach((im, k) => im.classList.toggle('is-on', k === i));
    btns.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', k === i); });
    role.textContent = btns[i].querySelector('.about__cap').textContent;
    tc.textContent = `${p2(i + 1)} / ${p2(btns.length)}`;
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  const play = () => { if (!timer && !picked && !reduced) timer = setInterval(() => show((cur + 1) % btns.length), 3800); };
  btns.forEach((b, i) => b.addEventListener('click', () => { picked = true; stop(); if (i !== cur) { show(i); sound.shutter(); } }));
  ScrollTrigger.create({ trigger: sec, start: 'top 70%', end: 'bottom 30%', onToggle: (s) => (s.isActive ? play() : stop()) });

  if (!reduced) {
    // mặt nạ mở từ giữa (một lần, không gắn vào cuộn)
    gsap.fromTo(media, { clipPath: 'inset(50% 50% 50% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: media, start: 'top 80%', once: true } });
    // thanh monitor + khung lấy nét + dải phim hiện sau ảnh
    gsap.from(sec.querySelectorAll('.about__bar, .about__af, .about__strip'), { opacity: 0, y: 10, duration: 0.6, stagger: 0.1, delay: 1, ease: 'power2.out', scrollTrigger: { trigger: media, start: 'top 80%', once: true } });
  }

  const nums = sec.querySelectorAll('[data-count]');
  ScrollTrigger.create({
    trigger: sec.querySelector('.stats'), start: 'top 85%', once: true,
    onEnter: () => nums.forEach((n, i) => gsap.delayedCall(i * 0.12, () => countUp(gsap, n))),
  });

  gsap.from(sec.querySelectorAll('.chip'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out', scrollTrigger: { trigger: sec.querySelector('.chips'), start: 'top 90%', once: true } });
}
