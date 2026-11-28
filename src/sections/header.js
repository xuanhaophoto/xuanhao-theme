import { t } from '../core/i18n.js';
import { buildIris, irisTween, setIris } from '../core/loader.js';

export function initHeader(gsap, ScrollTrigger, lenis) {
  const header = document.querySelector('.header');
  const nav = header.querySelector('.nav');
  const bar = nav.querySelector('.nav__bar');
  const links = [...nav.querySelectorAll('a')];

  // vào trang: logo + menu trượt xuống so le
  const intro = () => gsap.from([header.querySelector('.header__logo'), ...nav.querySelectorAll(':scope > a, :scope > .nav__drop'), ...header.querySelectorAll('.header__right > *')], {
    y: -30, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06,
  });

  // viền nút Đặt lịch tự vẽ
  const book = header.querySelector('.btn--book');
  const rect = book.querySelector('rect');
  const sizeOutline = () => {
    const w = book.offsetWidth, h = book.offsetHeight;
    if (!w) return 0;
    rect.setAttribute('width', w - 1.5); rect.setAttribute('height', h - 1.5);
    rect.setAttribute('rx', 0); // viền vuông kiểu khung ngắm
    const len = 2 * (w + h);
    rect.style.strokeDasharray = len;
    return len;
  };
  let len = sizeOutline();
  addEventListener("resize", () => { len = sizeOutline(); rect.style.strokeDashoffset = 0; });
  gsap.fromTo(rect, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', delay: 0.6 });

  // thu nhỏ + mờ kính khi cuộn quá 80px; cuộn xuống ẩn, cuộn lên hiện
  let lastY = 0;
  const onScroll = (y) => {
    header.classList.toggle('is-scrolled', y > 80);
    const down = y > lastY;
    const menuOpen = document.querySelector('.menu-btn')?.getAttribute('aria-expanded') === 'true';
    header.classList.toggle('is-hidden', down && y > 400 && !menuOpen);
    lastY = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else window.addEventListener('scroll', () => onScroll(scrollY), { passive: true });

  // vạch cam dưới mục đang xem
  let active = null;
  // trang con (Portfolio, About…): mục của trang đang xem luôn có vạch cam khi không ở mục nào khác
  const current = links.find((l) => l.getAttribute('aria-current') === 'page') || null;
  const moveBar = (a) => {
    a = a || current;
    active = a ? a.dataset.nav : null;
    if (!a) return gsap.to(bar, { opacity: 0, duration: 0.3 });
    // mục nằm trong "Dịch vụ ▾" → vạch cam nằm dưới chữ "Dịch vụ"
    const el = a.closest('.nav__drop')?.querySelector('.nav__toggle') || a;
    const r = el.getBoundingClientRect(), n = nav.getBoundingClientRect();
    nav.querySelectorAll('.nav__menu a').forEach((x) => x.classList.toggle('is-active', x === a));
    gsap.to(bar, { x: r.left - n.left, width: r.width, opacity: 1, duration: 0.5, ease: 'power3.out' });
  };
  // gọi SAU khi các phần ghim đã tạo, để vị trí tính đúng
  const initNav = () => ['nhiep-anh', 'quay-dung', 'front-end', 'podcast', 'bang-gia'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    const endEl = id === 'nhiep-anh' ? document.querySelector('.album') : sec;
    ScrollTrigger.create({
      trigger: sec, endTrigger: endEl, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => { if (self.isActive) moveBar(links.find((l) => l.dataset.nav === id)); else if (!ScrollTrigger.getAll().some((t) => t.vars.id === 'nav' && t.isActive)) moveBar(null); },
      id: 'nav',
    });
  });

  // Chọn ngôn ngữ (điện thoại): bấm viên thuốc mở bảng 3 ngôn ngữ, bấm ra ngoài / Esc để đóng
  const lp = header.querySelector('.lang-pick');
  if (lp) {
    const lb = lp.querySelector('.lang-pick__btn');
    const setLp = (v) => { lp.classList.toggle('is-open', v); lb.setAttribute('aria-expanded', String(v)); };
    lb.addEventListener('click', (e) => { e.stopPropagation(); setLp(!lp.classList.contains('is-open')); });
    document.addEventListener('click', (e) => { if (!lp.contains(e.target)) setLp(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setLp(false); });
  }

  // Menu điện thoại: 6 lá khẩu khép kín rồi hiện chữ
  const btn = header.querySelector('.menu-btn');
  const menu = document.getElementById('mobile-menu');
  const iris = menu.querySelector('.mobile-menu__iris');
  const blades = buildIris(iris);
  setIris(blades, 1);
  const items = menu.querySelectorAll('.mobile-menu__hud, .mobile-menu__nav a, .mobile-menu__foot > *');
  const vf = menu.querySelectorAll('.mobile-menu__vf i');
  const mlinks = [...menu.querySelectorAll('.mobile-menu__nav a')];
  // cuộn menu: ẩn 4 góc khung để không đè lên chữ, nút đang trôi qua
  menu.addEventListener('scroll', () => menu.classList.toggle('is-scrolled', menu.scrollTop > 4), { passive: true });
  let open = false;
  const toggle = (v = !open) => {
    open = v;
    btn.setAttribute('aria-expanded', String(open));
    header.classList.toggle('menu-open', open); // menu mở: header về chữ tối cho hợp nền menu (nút đóng không bị chìm)
    btn.setAttribute('aria-label', open ? t('Đóng menu') : t('Mở menu'));
    // icon 3 gạch → ✕: CSS theo aria-expanded (base.css .burger)
    if (open) {
      // tô mục đang xem (theo vạch cam trên menu máy tính)
      const cur = active;
      mlinks.forEach((a) => a.classList.toggle('is-active', !!cur && a.dataset.nav === cur));
      menu.hidden = false;
      lenis?.stop();
      gsap.timeline()
        .add(irisTween(gsap, blades, false, { duration: 0.7 }))
        .fromTo(vf, { scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out' }, '-=0.2')
        .fromTo(items, { y: 30, opacity: 0, filter: 'blur(8px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.5, stagger: 0.06, ease: 'power2.out' }, '<');
    } else {
      lenis?.start();
      gsap.timeline({ onComplete: () => { if (!open) menu.hidden = true; } })
        .to([...items, ...vf], { opacity: 0, duration: 0.2 })
        .add(irisTween(gsap, blades, true, { duration: 0.7 }));
    }
  };
  if (current) document.fonts.ready.then(() => moveBar(current));
  // "Dịch vụ ▾": bấm để mở/đóng (màn cảm ứng, bàn phím); bấm ra ngoài thì đóng
  const drop = nav.querySelector('.nav__drop');
  if (drop) {
    const tg = drop.querySelector('.nav__toggle');
    const set = (v) => { drop.classList.toggle('is-open', v); tg.setAttribute('aria-expanded', String(v)); };
    tg.addEventListener('click', (e) => { e.stopPropagation(); set(!drop.classList.contains('is-open')); });
    drop.querySelectorAll('.nav__menu a').forEach((x) => x.addEventListener('click', () => set(false)));
    document.addEventListener('click', (e) => { if (!drop.contains(e.target)) set(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }
  // menu chữ sáng khi nằm trên vùng nền tối (phần có data-dark, vd. ảnh bìa Portfolio, túi đồ nghề About)
  document.querySelectorAll('[data-dark]').forEach((el) => ScrollTrigger.create({
    trigger: el, start: 'top 40px', end: 'bottom 40px', onToggle: (s) => header.classList.toggle('on-dark', s.isActive),
  }));
  btn.addEventListener('click', () => toggle());
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggle(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) toggle(false); });

  return { intro, initNav };
}
