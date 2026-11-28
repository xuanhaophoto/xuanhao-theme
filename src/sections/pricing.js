import { countUp } from '../core/motion.js';

const vnd = (v) => Math.round(v / 1000) * 1000 === 0 ? '0' : (Math.round(v / 1000) * 1000).toLocaleString('vi-VN');

export function initPricing(gsap, ScrollTrigger) {
  const sec = document.querySelector('.pricing');
  const tabs = [...sec.querySelectorAll('.ptabs__btn')];
  const panels = [...sec.querySelectorAll('.pricing__panels .plans')];
  const pill = sec.querySelector('.ptabs__pill');
  const count = (panel) => panel.querySelectorAll('[data-price]').forEach((el, i) => gsap.delayedCall(0.15 + i * 0.12, () => countUp(gsap, el, { format: vnd, duration: 1.2 })));

  // viên cam trượt tới tab đang chọn
  const movePill = (btn, instant) => gsap.to(pill, { x: btn.offsetLeft, width: btn.offsetWidth, duration: instant ? 0 : 0.5, ease: 'power3.out' });
  let cur = 0;
  const select = (i) => {
    if (i === cur) return;
    const out = panels[cur], inn = panels[i];
    tabs[cur].setAttribute('aria-selected', 'false'); tabs[i].setAttribute('aria-selected', 'true');
    movePill(tabs[i]);
    cur = i;
    gsap.killTweensOf([out, inn]);
    gsap.to(out.children, { y: -16, opacity: 0, duration: 0.2, stagger: 0.04, ease: 'power2.in', onComplete: () => {
      out.hidden = true; gsap.set(out.children, { clearProps: 'y,opacity' });
      inn.hidden = false;
      gsap.fromTo(inn.children, { y: 30, opacity: 0, filter: 'blur(6px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, stagger: 0.08, ease: 'power3.out' });
      count(inn);
      inn.scrollLeft = 0; updateNav();
      ScrollTrigger.refresh();
    } });
  };
  // máy tính: mỗi tab hiện 3 thẻ, nút ‹ › trượt từng thẻ, số đếm "1–3 / 6"; điện thoại: vuốt ngang (CSS), ẩn nút
  const nav = sec.querySelector('.pricing__nav');
  const [prev, next] = nav.querySelectorAll('.pricing__arr');
  const countEl = nav.querySelector('.pricing__count');
  const step = (p) => { const c = p.children; return c.length > 1 ? c[1].offsetLeft - c[0].offsetLeft : p.clientWidth; };
  function updateNav() {
    const p = panels[cur], max = p.scrollWidth - p.clientWidth;
    nav.hidden = max < 4 || matchMedia('(max-width: 900px)').matches;
    if (nav.hidden) return;
    const n = p.children.length, w = step(p), first = Math.round(p.scrollLeft / w) + 1, per = Math.round((p.clientWidth + 1) / w) || 1;
    countEl.textContent = `${first}–${Math.min(first + per - 1, n)} / ${n}`;
    prev.disabled = p.scrollLeft < 4; next.disabled = p.scrollLeft > max - 4;
    p.classList.toggle('is-more-l', !prev.disabled); p.classList.toggle('is-more-r', !next.disabled); // mép mờ báo còn gói (CSS)
  }
  // máy tính: kéo chuột ngang để trượt thẻ (touchpad vuốt ngang thì trình duyệt tự lo)
  panels.forEach((p) => {
    let x0 = null, s0 = 0, dragged = false;
    p.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button || p.scrollWidth <= p.clientWidth + 4) return;
      x0 = e.clientX; s0 = p.scrollLeft; dragged = false;
    });
    addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      if (!dragged && Math.abs(dx) > 6) { dragged = true; p.classList.add('is-drag'); }
      if (dragged) p.scrollLeft = s0 - dx;
    });
    addEventListener('pointerup', () => {
      if (x0 === null) return;
      x0 = null;
      if (!dragged) return;
      const w = step(p), to = Math.round(p.scrollLeft / w) * w; // thả ra: bám về thẻ gần nhất
      p.classList.remove('is-drag'); p.scrollTo({ left: to, behavior: 'smooth' });
    });
    p.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true); // kéo xong không tính là bấm nút
    p.addEventListener('dragstart', (e) => e.preventDefault());
  });
  prev.addEventListener('click', () => panels[cur].scrollBy({ left: -step(panels[cur]), behavior: 'smooth' }));
  next.addEventListener('click', () => panels[cur].scrollBy({ left: step(panels[cur]), behavior: 'smooth' }));
  panels.forEach((p) => p.addEventListener('scroll', () => requestAnimationFrame(updateNav), { passive: true }));
  addEventListener('resize', updateNav);
  updateNav();

  tabs.forEach((b, i) => b.addEventListener('click', () => select(i)));
  // phím mũi tên trái/phải giữa các tab
  sec.querySelector('.ptabs').addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const n = (cur + d + tabs.length) % tabs.length; select(n); tabs[n].focus();
  });
  movePill(tabs[0], true);
  addEventListener('resize', () => movePill(tabs[cur], true));
  document.fonts?.ready.then(() => movePill(tabs[cur], true));

  gsap.from(panels[0].children, {
    y: 60, opacity: 0, filter: 'blur(6px)', duration: 0.8, stagger: 0.12, ease: 'power3.out',
    scrollTrigger: { trigger: sec.querySelector('.pricing__panels'), start: 'top 80%', once: true },
    onStart: () => count(panels[0]),
  });
}
