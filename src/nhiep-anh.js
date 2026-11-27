// Trang Nhiếp ảnh (/nhiep-anh/): dùng lại toàn bộ chuyển động trang Bảng giá (hero khung ngắm, quy trình, thẻ, đặt lịch)
// + khối riêng: nỗi lo (chọn câu hỏi → lời đáp), ảnh mẫu (khung chat mô phỏng), thể loại, chọn dịp.
// HTML: templates/nhiep-anh.php · CSS: styles/service.css
import './bang-gia.js';
import './styles/service.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { viewfinder } from './core/viewfinder.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
gsap.registerPlugin(ScrollTrigger);

// khung ngắm (4 góc VUÔNG) bay theo thẻ đang rê chuột
if (fine) document.querySelectorAll('.sv-genre, .sv-pick').forEach((t) => {
  t.addEventListener('mouseenter', () => viewfinder.hover(t));
  t.addEventListener('mouseleave', () => viewfinder.unhover(t));
});

// ---------- Nỗi lo: chọn câu hỏi → hiện lời đáp + ảnh; khung ngắm khoá vào câu đang chọn ----------
const wa = document.querySelector('.sv-wa');
if (wa) {
  const items = [...wa.querySelectorAll('.sv-wa__item')];
  let cur = 0, inside = false;
  const set = (i) => {
    if (i === cur) return;
    if (fine && inside) viewfinder.unhover(items[cur].querySelector('.sv-wa__q'));
    cur = i;
    items.forEach((it, k) => { const on = k === i; it.classList.toggle('is-on', on); it.querySelector('.sv-wa__q').setAttribute('aria-expanded', String(on)); });
    if (fine && inside) viewfinder.hover(items[cur].querySelector('.sv-wa__q'));
  };
  items.forEach((it, i) => {
    const q = it.querySelector('.sv-wa__q');
    q.addEventListener('click', () => set(i));
    q.addEventListener('focus', () => set(i));
    if (fine) q.addEventListener('mouseenter', () => set(i));
  });
  if (fine) {
    wa.addEventListener('mouseenter', () => { inside = true; viewfinder.hover(items[cur].querySelector('.sv-wa__q')); });
    wa.addEventListener('mouseleave', () => { inside = false; viewfinder.unhover(items[cur].querySelector('.sv-wa__q')); });
  }
}

// ---------- Ảnh mẫu: khung chat mô phỏng, tin nhắn hiện dần mỗi lần cuộn tới ----------
const chat = document.querySelector('.sv-chat');
if (chat) {
  const body = chat.querySelector('.sv-chat__body');
  const msgs = [...body.querySelectorAll('.sv-msg')];
  if (reduced) msgs.forEach((m) => m.classList.add('is-in'));
  else {
    let run = 0;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const play = async () => {
      const id = ++run;
      msgs.forEach((m) => m.classList.remove('is-in'));
      await wait(500);
      for (const m of msgs) {
        if (id !== run) return;
        const dots = document.createElement('div');
        dots.className = 'sv-typing' + (m.classList.contains('sv-msg--you') ? ' sv-typing--you' : '');
        dots.innerHTML = '<i></i><i></i><i></i>';
        body.insertBefore(dots, m);
        await wait(m.querySelector('img') ? 900 : 1100);
        if (id !== run) { dots.remove(); return; }
        dots.remove();
        m.classList.add('is-in');
        await wait(650);
      }
    };
    ScrollTrigger.create({ trigger: chat, start: 'top 75%', end: 'bottom 10%', onEnter: play, onEnterBack: play, onLeave: () => { run++; }, onLeaveBack: () => { run++; msgs.forEach((m) => m.classList.remove('is-in')); body.querySelectorAll('.sv-typing').forEach((d) => d.remove()); } });
  }
}

// ---------- cuộn tới là tự chạy (chạy lại mỗi lần cuộn tới), không ghim, không tua theo cuộn ----------
if (!reduced) {
  const open = (targets) => gsap.fromTo(targets,
    { clipPath: 'inset(50% 0% 50% 0% round 20px)', y: 40, opacity: 0 },
    { clipPath: 'inset(0% 0% 0% 0% round 20px)', y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.09, clearProps: 'clipPath,transform,opacity', paused: true });
  const bind = (sel, cardSel) => {
    const wrap = document.querySelector(sel); if (!wrap) return;
    const tw = open(wrap.querySelectorAll(cardSel));
    ScrollTrigger.create({ trigger: wrap, start: 'top 82%', end: 'bottom 5%', onEnter: () => tw.restart(), onEnterBack: () => tw.restart(), onLeave: () => tw.pause(0), onLeaveBack: () => tw.pause(0) });
    gsap.set(wrap.querySelectorAll(cardSel), { opacity: 0 });
  };
  bind('.sv-genres__grid', '.sv-genre');
  bind('.sv-picks', '.sv-pick');
  // danh sách nỗi lo: từng hàng trượt vào lần lượt
  const list = document.querySelector('.sv-wa');
  if (list) {
    const rows = list.querySelectorAll('.sv-wa__q');
    const tw = gsap.fromTo(rows, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity', paused: true });
    ScrollTrigger.create({ trigger: list, start: 'top 82%', end: 'bottom 5%', onEnter: () => tw.restart(), onEnterBack: () => tw.restart(), onLeave: () => tw.pause(0), onLeaveBack: () => tw.pause(0) });
    gsap.set(rows, { opacity: 0 });
  }
}
