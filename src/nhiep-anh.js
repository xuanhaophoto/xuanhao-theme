// Trang Nhiếp ảnh (/nhiep-anh/): dùng lại toàn bộ chuyển động trang Bảng giá (hero khung ngắm, quy trình, hỏi đáp, thẻ gói, đặt lịch)
// + khối riêng: nỗi lo, ảnh mẫu, thể loại. HTML: templates/nhiep-anh.php · CSS: styles/service.css
import './bang-gia.js';
import './styles/service.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { viewfinder } from './core/viewfinder.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
gsap.registerPlugin(ScrollTrigger);

// khung ngắm (4 góc VUÔNG) bay theo thẻ đang rê chuột
if (fine) document.querySelectorAll('.sv-worry, .sv-genre, .sv-pick, .sv-ref__steps li').forEach((t) => {
  t.addEventListener('mouseenter', () => viewfinder.hover(t));
  t.addEventListener('mouseleave', () => viewfinder.unhover(t));
});

// cuộn tới là tự chạy (chạy lại mỗi lần cuộn tới), không ghim, không tua theo cuộn
if (!reduced) {
  const open = (targets, trigger, extra = {}) => gsap.fromTo(targets,
    { clipPath: 'inset(50% 0% 50% 0% round 20px)', y: 40, opacity: 0 },
    { clipPath: 'inset(0% 0% 0% 0% round 20px)', y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath,transform,opacity', paused: true, ...extra });
  const bind = (sel, cardSel) => {
    const wrap = document.querySelector(sel); if (!wrap) return;
    const tw = open(wrap.querySelectorAll(cardSel));
    ScrollTrigger.create({ trigger: wrap, start: 'top 82%', end: 'bottom 5%', onEnter: () => tw.restart(), onEnterBack: () => tw.restart(), onLeave: () => tw.pause(0), onLeaveBack: () => tw.pause(0) });
    gsap.set(wrap.querySelectorAll(cardSel), { opacity: 0 });
  };
  bind('.sv-worries__grid', '.sv-worry');
  bind('.sv-genres__grid', '.sv-genre');
  bind('.sv-picks', '.sv-pick');
  bind('.sv-ref__steps', 'li');
}
