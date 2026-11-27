// Trang Thiết kế website (/thiet-ke-website/): dùng lại chuyển động trang Bảng giá (hero khung ngắm, quy trình, đặt lịch)
// + khối riêng: 3 bậc thang nhu cầu (hình phác tự vẽ), thanh trượt Thiết kế ↔ Trang thật (của trang chủ), mục không gồm.
// HTML: templates/thiet-ke-website.php · CSS: styles/service.css (khối ws-*) + styles/sections/frontend.css (thanh trượt)
import './bang-gia.js';
import './styles/service.css';
import './styles/sections/frontend.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { viewfinder } from './core/viewfinder.js';
import { initFrontend } from './sections/frontend.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
gsap.registerPlugin(ScrollTrigger);

// khung ngắm (4 góc VUÔNG) bay theo thẻ đang rê chuột
if (fine) document.querySelectorAll('.ws-tier').forEach((t) => {
  t.addEventListener('mouseenter', () => viewfinder.hover(t));
  t.addEventListener('mouseleave', () => viewfinder.unhover(t));
});

// thanh trượt Thiết kế ↔ Trang thật
initFrontend(gsap, ScrollTrigger, { reduced });

if (!reduced) {
  // ---------- 3 bậc: cuộn tới là cả nhóm hiện lần lượt, hình phác tự vẽ nét (chạy lại mỗi lần cuộn tới) ----------
  const grid = document.querySelector('.ws-tiers__grid');
  if (grid) {
    const tiers = [...grid.querySelectorAll('.ws-tier')];
    const paths = tiers.map((t) => [...t.querySelectorAll('.ws-draw')]);
    paths.flat().forEach((p) => { const len = p.getTotalLength ? p.getTotalLength() : 200; p.style.strokeDasharray = len; p.style.strokeDashoffset = len; });
    const parts = (t) => t.querySelectorAll('.ws-tier__ask, .ws-tier__name, .sv-pick__price, .ws-tier__time, .ws-tier__list li, .ws-tier .btn');
    const tl = gsap.timeline({ paused: true });
    tiers.forEach((t, i) => {
      const at = i * 0.5;
      tl.fromTo(t, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform,opacity' }, at)
        .to(paths[i], { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', stagger: 0.06 }, at + 0.1)
        .fromTo(parts(t), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.07, clearProps: 'transform,opacity' }, at + 0.35);
    });
    const reset = () => { tl.pause(0); };
    gsap.set(tiers, { opacity: 0 });
    gsap.set(tiers.flatMap(parts), { opacity: 0 });
    ScrollTrigger.create({ trigger: grid, start: 'top 78%', end: 'bottom 5%', onEnter: () => tl.restart(), onEnterBack: () => tl.restart(), onLeave: reset, onLeaveBack: reset });
  }

  // ---------- Không gồm: từng hàng trồi lên khi cuộn tới (chạy lại mỗi lần) ----------
  document.querySelectorAll('.ws-ex__row').forEach((row) => {
    const tw = gsap.fromTo(row.children, { opacity: 0, y: 28, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, ease: 'power3.out', stagger: 0.12, clearProps: 'filter,transform,opacity', paused: true });
    gsap.set(row.children, { opacity: 0 });
    ScrollTrigger.create({ trigger: row, start: 'top 86%', end: 'bottom 6%', onEnter: () => tw.restart(), onEnterBack: () => tw.restart(), onLeave: () => tw.pause(0), onLeaveBack: () => tw.pause(0) });
  });
}
