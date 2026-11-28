import { hud } from '../core/hud.js';
import { createPfbox } from '../core/pfbox.js';

// Nhiếp ảnh trang chủ (2026-11-29): lưới bento 6 thể loại, gộp Album nổi bật.
// Cuộn tới → từng ô "bật nguồn" (chớp sáng, mờ → nét, AF khoá, HUD gõ số). Chạy lại mỗi lần cuộn tới.
// Ô có nhiều ảnh tự đổi ảnh kiểu màn trập, các ô lệch nhịp. Không ghim, không gắn vào cuộn.
const metaOf = (m) => { const o = {}; (m || '').split(' · ').forEach((x) => { if (x.startsWith('ISO ')) o.iso = x.slice(4); else if (x.startsWith('f/')) o.f = x.slice(2); else if (x.endsWith('mm')) o.mm = x; else if (x) o.ss = x; }); return o; };

export function initPhoto(gsap, ScrollTrigger, { reduced, mm }) {
  const sec = document.querySelector('.photo');
  const grid = sec.querySelector('.pg');
  sec.setAttribute('data-hud-custom', '');
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;

  const T = [...sec.querySelectorAll('.pg__tile')].map((el) => ({
    el, cur: 0, on: true, timer: null,
    imgs: [...el.querySelectorAll('.pg__img')],
    power: el.querySelector('.pg__power'),
    focus: el.querySelector('.pg__focus'),
    corners: el.querySelector('.pg__corners'),
    huds: el.querySelectorAll('.pg__hud'),
    exp: el.querySelector('.pg__exp'),
    count: el.querySelector('.pg__count'),
    blades: el.querySelectorAll('.pg__blade'),
    cap: el.querySelector('.pg__cap'),
  }));
  // ảnh cắt theo điểm lấy nét (ô dọc/ngang đều giữ chủ thể)
  T.forEach((t) => t.imgs.forEach((im) => { const [x, y] = im.dataset.af.split(',').map(Number); im.style.objectPosition = `${x * 100}% ${y * 100}%`; }));

  // vị trí điểm lấy nét trong ô (tính theo object-fit: cover)
  const afPos = (t, im) => {
    const [x, y] = im.dataset.af.split(',').map(Number);
    const W = t.el.clientWidth, H = t.el.clientHeight;
    const iw = im.naturalWidth || W, ih = im.naturalHeight || H;
    const s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s;
    const clamp = (v, max) => Math.min(Math.max(v, 48), max - 48);
    return [clamp((W - dw) * x + dw * x, W), clamp((H - dh) * y + dh * y, H)];
  };
  const lock = (t) => {
    const [fx, fy] = afPos(t, t.imgs[t.cur]);
    t.focus.classList.remove('is-ok');
    gsap.killTweensOf(t.focus);
    return gsap.timeline()
      .set(t.focus, { left: fx, top: fy, autoAlpha: 1 })
      .fromTo(t.focus, { scale: 1.8 }, { scale: 1, duration: 0.35, ease: 'power3.out' })
      .to(t.focus, { opacity: 0.25, duration: 0.06, repeat: 3, yoyo: true })
      .add(() => t.focus.classList.add('is-ok'))
      .to(t.focus, { autoAlpha: 0, duration: 0.5, delay: 1.1 });
  };
  // HUD gõ từng ký tự
  const type = (el, str, d = 0.5) => { const o = { n: 0 }; return gsap.to(o, { n: str.length, duration: d, ease: 'none', onUpdate: () => { el.textContent = str.slice(0, Math.round(o.n)); } }); };

  // đổi ảnh kế: lá màn trập khép → đổi → mở, AF khoá lại
  const ready = (im) => (im.complete && im.naturalWidth ? Promise.resolve() : new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); im.loading = 'eager'; }));
  const next = (t) => {
    if (t.busy) return;
    const a = t.imgs[t.cur];
    const n = (t.cur + 1) % t.imgs.length;
    const b = t.imgs[n];
    t.busy = true;
    ready(b).then(() => { t.cur = n; t.busy = false; go(); });
    const go = () => gsap.timeline()
      .to(t.blades, { scaleY: 1, duration: 0.22, ease: 'power3.in' })
      .add(() => { a.classList.remove('is-on'); b.classList.add('is-on'); if (t.count) t.count.textContent = `${t.cur + 1}/${t.imgs.length}`; t.exp.textContent = b.dataset.meta; })
      .to(t.blades, { scaleY: 0, duration: 0.28, ease: 'power3.out' })
      .fromTo(b, { scale: 1.06 }, { scale: 1, duration: 1.2, ease: 'power3.out' }, '<')
      .add(() => lock(t), '-=1');
  };
  // đổi ảnh NGẪU NHIÊN: mỗi lần chỉ 1 ô, chọn ô bất kỳ (không trùng ô vừa đổi), nhịp 1,6–3,2 giây (anh dặn 29.11)
  let timer = null, last = null;
  const stop = () => { timer?.kill(); timer = null; };
  const tick = () => {
    const pool = T.filter((t) => t.on && !t.busy && t.imgs.length > 1 && t !== last);
    if (!document.hidden && pool.length) { last = pool[Math.floor(Math.random() * pool.length)]; next(last); }
    timer = gsap.delayedCall(gsap.utils.random(1.6, 3.2), tick);
  };
  const start = () => {
    if (timer) return; // ScrollTrigger làm mới có thể gọi lại → không đặt lại nhịp
    T.forEach((t) => t.imgs.forEach((im) => { im.loading = 'eager'; })); // tải sẵn ảnh kế khi khối gần tới
    timer = gsap.delayedCall(2.4, tick);
  };

  // màn hình tắt
  const off = (list) => list.forEach((t) => {
    t.on = false;
    gsap.killTweensOf([t.power, t.cap, ...t.huds, t.corners, t.imgs[t.cur]]);
    gsap.set(t.power, { autoAlpha: 1, backgroundColor: '#0e0a07' });
    gsap.set(t.cap, { autoAlpha: 0, y: 24 });
    gsap.set(t.huds, { autoAlpha: 0 });
    gsap.set(t.corners, { autoAlpha: 0, scale: 1.06 });
  });
  // bật nguồn dây chuyền
  const boot = (list) => {
    const tl = gsap.timeline();
    list.forEach((t, k) => {
      if (t.on) return;
      t.on = true;
      const at = k * 0.14, im = t.imgs[t.cur];
      const from = touch ? { scale: 1.12 } : { scale: 1.14, filter: 'blur(14px)' };
      const to = touch ? { scale: 1 } : { scale: 1, filter: 'blur(0px)' };
      tl.to(t.power, { backgroundColor: '#f4ebdc', duration: 0.08, ease: 'none' }, at)
        .to(t.power, { autoAlpha: 0, duration: 0.45, ease: 'power2.out' }, at + 0.08)
        .fromTo(im, from, { ...to, duration: 1.1, ease: 'power3.out', clearProps: 'filter' }, at + 0.05)
        .to(t.corners, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power3.out' }, at + 0.2)
        .to(t.huds, { autoAlpha: 1, duration: 0.2 }, at + 0.35)
        .add(type(t.exp, im.dataset.meta, 0.55), at + 0.4)
        .add(() => lock(t), at + 0.45)
        .to(t.cap, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, at + 0.5);
    });
    return tl;
  };

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    off(T);
    // ô vào khung cùng lúc thì bật dây chuyền theo thứ tự; ô ra khỏi màn hẳn mới tắt (để lần sau chạy lại)
    let q = [], qf = 0;
    const queue = (t) => { q.push(t); if (!qf) qf = requestAnimationFrame(() => { qf = 0; const l = q.sort((a, b) => T.indexOf(a) - T.indexOf(b)); q = []; boot(l); }); };
    const triggers = T.flatMap((t) => [
      ScrollTrigger.create({ trigger: t.el, start: 'top 88%', end: 'bottom 12%', onEnter: () => queue(t), onEnterBack: () => queue(t) }),
      ScrollTrigger.create({ trigger: t.el, start: 'top bottom', end: 'bottom top', onLeave: () => off([t]), onLeaveBack: () => off([t]) }),
    ]);
    const run = ScrollTrigger.create({ trigger: grid, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? start() : stop()) });
    return () => { stop(); run.kill(); triggers.forEach((s) => s.kill()); T.forEach((t) => { t.on = true; gsap.set([t.power, t.cap, ...t.huds, t.corners, ...t.imgs], { clearProps: 'all' }); }); };
  });

  // máy tính: rê chuột → ô nghiêng 3D nhẹ (chỉ thêm vui, nội dung đã hiện sẵn)
  mm.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const offs = T.map((t) => {
      gsap.set(t.el, { transformPerspective: 1000 });
      const rx = gsap.quickTo(t.el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      const ry = gsap.quickTo(t.el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      const mv = (e) => { const r = t.el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 7); rx(-((e.clientY - r.top) / r.height - 0.5) * 7); };
      const lv = () => { rx(0); ry(0); };
      t.el.addEventListener('pointermove', mv); t.el.addEventListener('pointerleave', lv);
      return () => { t.el.removeEventListener('pointermove', mv); t.el.removeEventListener('pointerleave', lv); gsap.set(t.el, { clearProps: 'transform' }); };
    });
    return () => offs.forEach((f) => f());
  });

  // thông số HUD góc màn hình theo ảnh Portrait
  ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && hud.setExposure(gsap, metaOf(T[0].imgs[0].dataset.meta)) });

  // Xem ảnh lớn: khung phòng chiếu dùng chung (core/pfbox.js), mở đúng ảnh đang hiện của ô
  const box = createPfbox(gsap, { reduced, lenis: window.__lenis });
  const all = T.flatMap((t) => t.imgs.map((im) => ({ t, im })));
  const item = ({ t, im }) => ({ src: im.currentSrc || im.src, full: im.dataset.full, zoom: im.dataset.zoom || '', alt: im.alt, cat: t.el.querySelector('h3').textContent, meta: im.dataset.meta });
  T.forEach((t) => t.el.querySelector('.pg__shots').addEventListener('click', () => box.open(all.map(item), all.findIndex((a) => a.im === t.imgs[t.cur]))));
}
