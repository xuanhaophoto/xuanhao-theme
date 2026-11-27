// Trang Quay dựng (/quay-dung/): dùng lại chuyển động trang Bảng giá (hero khung ngắm, quy trình, đặt lịch)
// + khối riêng: timeline dựng phim (playhead cam trượt qua 3 clip), thẻ giá tham chiếu.
// HTML: templates/quay-dung.php · CSS: styles/service.css (khối qd-*)
import './bang-gia.js';
import './styles/service.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { viewfinder } from './core/viewfinder.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
gsap.registerPlugin(ScrollTrigger);

// khung ngắm (4 góc VUÔNG) bay theo thẻ đang rê chuột
if (fine) document.querySelectorAll('.sv-pick').forEach((t) => {
  t.addEventListener('mouseenter', () => viewfinder.hover(t));
  t.addEventListener('mouseleave', () => viewfinder.unhover(t));
});

// ---------- Timeline: cuộn tới, playhead trượt từ đầu đến cuối; clip nào playhead lướt qua thì sáng (chạy lại mỗi lần cuộn tới) ----------
const stage = document.querySelector('.qd-tl__stage');
if (stage) {
  const ph = stage.querySelector('.qd-ph');
  const clips = [...stage.querySelectorAll('.qd-clip')];
  const vertical = () => matchMedia('(max-width: 900px)').matches; // điện thoại: clip xếp dọc, playhead chạy từ trên xuống
  if (reduced) clips.forEach((c) => c.classList.add('is-on'));
  else {
    const st = { p: 0 };
    const paint = () => {
      const r = stage.getBoundingClientRect(), v = vertical();
      const size = v ? r.height : r.width;
      ph.style.transform = v ? `translateY(${st.p * size}px)` : `translateX(${st.p * size}px)`;
      clips.forEach((c) => {
        const cr = c.getBoundingClientRect();
        const start = ((v ? cr.top - r.top : cr.left - r.left) / size);
        c.classList.toggle('is-on', st.p >= start - 0.005);
      });
    };
    const tw = gsap.to(st, { p: 1, duration: 3.6, ease: 'power1.inOut', paused: true, onUpdate: paint });
    const reset = () => { tw.pause(0); st.p = 0; ph.style.opacity = 0; clips.forEach((c) => c.classList.remove('is-on')); };
    const play = () => { reset(); ph.style.opacity = 1; tw.restart(); };
    reset(); // trạng thái "chưa chạy" đặt NGAY từ đầu, không lộ chữ trước khi cuộn tới
    ScrollTrigger.create({ trigger: stage, start: 'top 72%', end: 'bottom 8%', onEnter: play, onEnterBack: play, onLeave: reset, onLeaveBack: reset });
    addEventListener('resize', () => { if (tw.progress() === 1) paint(); });
  }
}

// ---------- thẻ giá: cuộn tới là mở như màn trập, chạy lại mỗi lần ----------
if (!reduced) {
  const wrap = document.querySelector('.qd-picks');
  if (wrap) {
    const cards = wrap.querySelectorAll('.sv-pick');
    const tw = gsap.fromTo(cards,
      { clipPath: 'inset(50% 0% 50% 0% round 20px)', y: 40, opacity: 0 },
      { clipPath: 'inset(0% 0% 0% 0% round 20px)', y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath,transform,opacity', paused: true });
    gsap.set(cards, { opacity: 0 });
    ScrollTrigger.create({ trigger: wrap, start: 'top 82%', end: 'bottom 5%', onEnter: () => tw.restart(), onEnterBack: () => tw.restart(), onLeave: () => tw.pause(0), onLeaveBack: () => tw.pause(0) });
  }
}
