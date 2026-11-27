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

// ---------- Nỗi lo → hết lo: cuộn tới hàng nào hàng đó chạy (chạy lại mỗi lần cuộn tới) ----------
// nỗi lo hiện từng chữ → nét cam quét gạch bỏ, chữ mờ đi → lời đáp trồi lên → câu giải thích hiện nhẹ
const splitInto = (el) => {
  // giữ chỗ xuống dòng <br> do anh đặt (sau dấu phẩy/chấm)
  const lines = el.innerHTML.split(/<br\s*\/?>/i).map((l) => l.replace(/<[^>]+>/g, '').trim());
  el.setAttribute('aria-label', lines.join(' '));
  el.innerHTML = lines.map((l) => l.split(/\s+/).map((w) => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(' ')).join('<br />');
  return el.querySelectorAll('.w > span');
};
document.querySelectorAll('.sv-lo__row').forEach((row) => {
  if (reduced) return; // chữ tĩnh: nỗi lo đã gạch, lời đáp hiện sẵn
  const q = row.querySelector('.sv-lo__q > span'), ht = row.querySelector('.sv-lo__ht'), d = row.querySelector('.sv-lo__d'), ar = row.querySelector('.sv-lo__ar');
  const qw = splitInto(q), hw = splitInto(ht);
  const unmask = (ws) => ws.forEach((s) => s.parentNode.classList.add('is-done'));
  const mask = () => { qw.forEach((s) => s.parentNode.classList.remove('is-done')); hw.forEach((s) => s.parentNode.classList.remove('is-done')); };
  const tl = gsap.timeline({ paused: true })
    .set(q, { '--strike': '0%', color: 'rgb(42, 33, 24)' })
    .fromTo(qw, { yPercent: 120 }, { yPercent: 0, duration: 0.65, ease: 'expo.out', stagger: 0.05, onComplete: () => unmask(qw) }, 0)
    .to(q, { '--strike': '100%', duration: 0.55, ease: 'power3.inOut' }, 0.55)
    .to(q, { color: 'rgba(90, 65, 40, 0.5)', duration: 0.5, ease: 'power2.out' }, '<0.15')
    .fromTo(ar, { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(1.8)' }, '<0.15')
    .fromTo(hw, { yPercent: 120 }, { yPercent: 0, duration: 0.7, ease: 'expo.out', stagger: 0.045, onComplete: () => unmask(hw) }, '<0.05')
    .fromTo(d, { opacity: 0, y: 16, filter: 'blur(7px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.65, ease: 'power3.out', clearProps: 'filter' }, '-=0.4');
  // trạng thái "chưa chạy": nét gạch 0% (không có dòng này thì nét vàng lộ ra trước khi cuộn tới)
  const reset = () => { tl.pause(0); mask(); gsap.set(q, { '--strike': '0%', color: 'rgb(42, 33, 24)' }); };
  reset();
  ScrollTrigger.create({ trigger: row, start: 'top 72%', end: 'bottom 8%', onEnter: () => { mask(); tl.restart(); }, onEnterBack: () => { mask(); tl.restart(); }, onLeave: reset, onLeaveBack: reset });
});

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
}
