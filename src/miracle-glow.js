// Trang giới thiệu Miracle Glow (/miracle-glow/): nút pha lê đầu trang chạy đúng hiệu ứng trong app, các khung kéo so trước/sau.
import '@fontsource-variable/manrope';
import './styles/tokens.css';
import './styles/base.css';
import './styles/portfolio.css'; // nền tối + con trỏ sáng dùng chung các trang "phòng chiếu"
import './styles/miracle-glow.css';
import './styles/glowbar.css';
import { initPfShell } from './core/pfshell.js';
import { crystalGem, crystalSliders } from './core/crystalslider.js';
import { createMagic } from './core/magicfx.js';
import { drawTag, tagSize } from './core/glowtag.js';
import { drawStone, drawThoi } from './core/xtal3d.js';
import { GEMS } from './core/gemcolors.js';
import { touchDevice } from './core/idle.js';

const shell = initPfShell();
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ảnh đóng gói cùng theme
const IMG = Object.fromEntries(Object.entries(import.meta.glob('./assets/glow/*.webp', { eager: true, query: '?url', import: 'default' })).map(([p, u]) => [p.split('/').pop().replace('.webp', ''), u]));
$$('img[data-img]').forEach((im) => { im.src = IMG[im.dataset.img]; });

// nhãn Trước / Sau cùng kiểu trong app (core/glowtag.js); chữ lấy từ trang để bản EN/JA tự đổi
const paintTags = () => $$('.glw-tag').forEach((tag) => {
  const cv = $('canvas', tag), text = $('span', tag).textContent.trim(), hot = tag.classList.contains('glw-tag--b');
  const fs = innerWidth > 900 ? 15 : 12, { w, h } = tagSize(text, fs, hot), P = Math.ceil(fs * 1.2), W = Math.ceil(w) + 2 * P, H = Math.ceil(h) + 2 * P, d = Math.min(3, devicePixelRatio || 1);
  cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.cssText = `width:${W}px;height:${H}px;margin:${-P}px`;
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); drawTag(g, text, P, H / 2, fs, hot);
});
document.fonts.ready.then(paintTags);
addEventListener('resize', paintTags);

// khung kéo so trước/sau
$$('.glw-cmp').forEach((box) => {
  const range = $('.glw-cmp__range', box);
  const set = () => box.style.setProperty('--f', (range.value / 10) + '%');
  range.addEventListener('input', set); set();
});

// nút pha lê: bấm = hiệu ứng Miracle, ảnh gốc đổi thành ảnh sau, rồi mở thanh kéo so; bấm lần nữa để xem lại
const gem = $('.glw-gem'), hero = $('.glw-cmp--hero'), before = $('.glw-cmp__before', hero);
const hintA = $('.glw-hint__a'), hintB = $('.glw-hint__b'), heroSec = $('.glw-hero');
crystalGem(gem, shell.reduced);
let busy = false;
const magic = createMagic({
  parent: document.body,
  ready: () => before.complete && before.naturalWidth > 0,
  canPrime: () => false,
  stamp: () => 0,
  snapshot: () => { // chụp ảnh gốc che lên trong lúc chờ đường sáng quét qua
    const g = document.createElement('canvas'); g.width = before.naturalWidth; g.height = before.naturalHeight; g.getContext('2d').drawImage(before, 0, 0);
    g.className = 'glw-ghost'; g.setAttribute('aria-hidden', 'true'); before.after(g);
    return g;
  },
  follow: () => {},
  casting: () => {},
  render: () => {},
  area: () => { const r = hero.getBoundingClientRect(), y = Math.max(0, r.top); return { x: r.left, y, w: r.width, h: Math.min(innerHeight, r.bottom) - y }; },
  button: () => gem,
  magic: (on) => hero.classList.toggle('is-magic', on),
});
gem.addEventListener('click', () => {
  if (busy) return;
  if (!hero.classList.contains('is-before')) { hero.classList.add('is-before'); hintA.hidden = false; hintB.hidden = true; return; }
  busy = true; shell.lenis?.stop(); heroSec.classList.add('is-played');
  const rg = $('.glw-cmp__range', hero), setF = (v) => { rg.value = v; rg.dispatchEvent(new Event('input')); };
  // xong hiệu ứng: đường so trượt êm từ mép trái vào giữa, nhãn hiện dần
  const done = () => {
    shell.lenis?.start(); hero.classList.add('is-done'); hintA.hidden = true; hintB.hidden = false;
    if (shell.reduced) { setF(500); busy = false; return; }
    const o = { v: 0 }; shell.gsap.to(o, { v: 500, duration: 1.8, delay: 0.25, ease: 'power3.inOut', onUpdate: () => setF(o.v), onComplete: () => { busy = false; } });
  };
  const play = () => magic.play(() => { setF(0); hero.classList.remove('is-before', 'is-done'); }, done);
  // ảnh đang khuất (cuộn dở) thì đưa vào tầm nhìn trước rồi mới phóng tia
  const r = hero.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(play)); } else play();
});

// ---------- Mọi viên đá trên trang là đá 3D vẽ trực tiếp (xoay mượt như viên chính), không dùng hình phẳng ----------
const rndO = () => ({ spin: (0.45 + Math.random() * 0.45) * (Math.random() < 0.5 ? -1 : 1), lean: Math.random() - 0.5, wide: 0.82 + Math.random() * 0.2, seed: 1 + Math.random() * 8 });
const live = []; // { el, o, seen }
const toCanvas = (el) => { const c = document.createElement('canvas'); c.className = el.className; c.setAttribute('aria-hidden', 'true'); el.replaceWith(c); return c; };
const seenIO = new IntersectionObserver((es) => es.forEach((e) => { const l = live.find((x) => x.el === e.target); if (l) l.seen = e.isIntersecting; }));
const addLive = (el) => { const l = { el, o: rndO(), seen: false }; live.push(l); seenIO.observe(el); };
$$('.glw-fr__x, .glw-chips li i, .glw-perks i').forEach((el) => addLive(toCanvas(el)));
// viên đá nhỏ trước mỗi nhãn tiêu đề
$$('.glw-eye').forEach((eye) => { const c = document.createElement('canvas'); c.className = 'glw-eye__x'; c.setAttribute('aria-hidden', 'true'); eye.prepend(c); addLive(c); });
$$('.glw-hero .mg-g, .glw-bar__mark .mg-g').forEach((g) => { const star = document.createElement('canvas'); star.className = 'glw-star'; star.setAttribute('aria-hidden', 'true'); g.append(star); addLive(star); }); // viên đá 3D thật trên chữ Glow (hero + logo thanh trên)

// ---------- Bầu trời pha lê: 3 lớp tinh thể trôi theo cuộn (xa chậm, gần nhanh) và nghiêng theo chuột ----------
const { gsap, ScrollTrigger, reduced } = shell;
const phone = innerWidth <= 900;
const rnd = (a, b) => a + Math.random() * (b - a);
const back = Object.assign(document.createElement('div'), { className: 'glw-xt' }), front = Object.assign(document.createElement('div'), { className: 'glw-xt glw-xt--front' });
back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
document.body.append(back, front);
// [số viên PC, điện thoại, cỡ nhỏ, cỡ lớn, độ mờ, độ trong, tốc độ cuộn, độ lệch chuột, 3D?]
const LAYERS = [[12, 7, 16, 32, 2.6, 0.5, 0.12, 10, false], [8, 4, 40, 72, 0.7, 0.88, 0.32, 26, false], [4, 2, 120, 190, 0, 1, 0.62, 55, true]];
const stones = [];
LAYERS.forEach(([nd, nm, s0, s1, blur, op, speed, sway, is3d], li) => {
  const n = phone ? nm : nd;
  for (let i = 0; i < n; i++) {
    const size = rnd(s0, s1) * (phone ? 0.62 : 1);
    const el = document.createElement('canvas');
    el.style.width = el.style.height = size + 'px';
    if (blur) el.style.filter = `blur(${blur}px)`;
    el.style.opacity = phone && li === 1 ? 0.5 : op; // điện thoại: chữ chiếm hết bề ngang nên viên vừa mờ bớt
    // viên gần chỉ ở hai mép để không che chữ và ảnh
    const edge = () => (i % 2 ? rnd(0.72, 0.98) : rnd(0.02, 0.28));
    const x = is3d ? (phone ? (i % 2 ? rnd(1, 1.06) : rnd(-0.06, 0)) : i % 2 ? rnd(0.86, 0.98) : rnd(-0.03, 0.09)) : li ? edge() : rnd(0, 1); // viên vừa né cột chữ giữa
    (is3d ? front : back).append(el);
    stones.push({ el, is3d, size, x, y: (i + Math.random() * 0.8) / n, speed, sway, rot: rnd(-40, 40), rs: rnd(-8, 8), ph: rnd(0, 6.3), o: { spin: rnd(0.35, 0.7) * (Math.random() < 0.5 ? -1 : 1), lean: rnd(-0.5, 0.5), wide: rnd(0.82, 1.02), seed: rnd(1, 9) } });
  }
});
let mx = 0, my = 0, tx = 0, ty = 0, last3d = 0;
if (!phone) addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
const sky = (now) => {
  const t = now / 1000, H = innerHeight, W = innerWidth, V = H * 1.7, sy = scrollY;
  mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
  const draw3d = now - last3d > 33; if (draw3d) last3d = now;
  for (const s of stones) {
    const h = s.size;
    let y = (s.y * V - sy * s.speed) % V; if (y < 0) y += V; y -= (V - H) / 2 + h / 2;
    const x = s.x * W - s.size / 2 - mx * s.sway, bob = reduced ? 0 : Math.sin(t * 0.8 + s.ph) * 10;
    s.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y + bob - my * s.sway).toFixed(1)}px,0)`;
    if (draw3d && y > -h && y < H) drawStone(s.el, reduced ? 1 : t, s.o);
  }
  if (draw3d) for (const l of live) if (l.seen) drawStone(l.el, reduced ? 1 : t, l.o);
  if (!reduced) requestAnimationFrame(sky);
};
requestAnimationFrame(sky);
if (reduced) addEventListener('scroll', () => requestAnimationFrame(sky), { passive: true });

// ---------- Chữ và ảnh xuất hiện khi cuộn ----------
if (!reduced) {
  // đầu trang
  gsap.timeline({ delay: 0.25 })
    .from('.glw-hero h1', { opacity: 0, scale: 0.86, filter: 'blur(14px)', duration: 1.4, ease: 'expo.out' })
    .from('.glw-hero__sub', { opacity: 0, y: 24, duration: 1, ease: 'expo.out' }, '-=1')
    .from('.glw-gemwrap', { opacity: 0, y: -60, scale: 0.5, duration: 1.3, ease: 'elastic.out(1, .6)' }, '-=.8')
    .from('.glw-call, .glw-hero__act .glw-btn', { opacity: 0, y: 16, stagger: 0.1, duration: 0.8 }, '-=.9')
    .from('.glw-stage', { opacity: 0, x: phone ? 0 : 80, y: phone ? 50 : 0, rotateY: phone ? 0 : -14, transformPerspective: 1200, duration: 1.6, ease: 'expo.out' }, 0.2);
  gsap.to('.glw-stage', { y: -60, ease: 'none', scrollTrigger: { trigger: '.glw-hero', start: 'top top', end: 'bottom top', scrub: true } });

  $$('.glw-head').forEach((head) => {
    const h = $('.glw-h', head);
    $$('.glw-h__t, .glw-h__b', head).forEach((l) => { l.innerHTML = `<span>${l.innerHTML}</span>`; });
    // đoạn mô tả: mỗi dòng (ngắt bằng <br>) bay lên riêng
    const p = $('p:not(.glw-eye)', head);
    if (p) p.innerHTML = p.innerHTML.split(/<br\s*\/?>/i).map((x) => `<span class="glw-ln" style="display:inline-block">${x}</span>`).join('<br>');
    const tl = gsap.timeline({ scrollTrigger: { trigger: head, start: 'top 82%', once: true }, onStart: () => h.classList.add('is-in') });
    tl.from($('.glw-eye', head), { opacity: 0, letterSpacing: '1.2em', duration: 1.2, ease: 'expo.out' })
      .from($$('.glw-h__t > span, .glw-h__b > span', head), { yPercent: 115, rotate: 4, duration: 1.2, stagger: 0.14, ease: 'expo.out' }, 0.1)
      .from($$('.glw-ln', head), { opacity: 0, y: 22, filter: 'blur(6px)', duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.5);
  });
  // ảnh bay vào, nghiêng như được nâng lên
  $$('.glw-sec .glw-fr:not(.glw-fr--s), .glw-panel, .glw-chips li, .glw-perks li, .glw-end .glw-btn').forEach((el) => gsap.from(el, { opacity: 0, y: 90, rotateX: 16, scale: 0.9, transformPerspective: 1100, transformOrigin: '50% 100%', duration: 1.4, ease: 'expo.out', ...(el.closest('.glw-trio') ? {} : { clearProps: 'transform' }), scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));
  // bộ ba: mỗi khung trôi một tốc độ
  if (!phone) $$('.glw-trio > .glw-fr').forEach((el, i) => gsap.fromTo(el, { yPercent: [6, 16, 2][i] }, { yPercent: [-6, -10, -12][i], ease: 'none', scrollTrigger: { trigger: '.glw-trio', start: 'top bottom', end: 'bottom top', scrub: true } }));
  // dải ảnh trượt ngang theo cuộn, từng ảnh hiện lần lượt
  gsap.fromTo('.glw-film', { xPercent: 3 }, { xPercent: -3, ease: 'none', scrollTrigger: { trigger: '.glw-film', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.glw-film .glw-fr--s', { opacity: 0, y: 70, rotate: (i) => [-6, 4, -3, 5, -4][i], scale: 0.85, stagger: 0.09, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.glw-film', start: 'top 85%', once: true } });
  // ảnh màn hình + ảnh ghép nghiêng theo chuột
  if (!phone) $$('.glw-shot').forEach((f) => {
    const rx = gsap.quickTo(f, 'rotationX', { duration: 0.8, ease: 'power3' }), ry = gsap.quickTo(f, 'rotationY', { duration: 0.8, ease: 'power3' });
    gsap.set(f, { transformPerspective: 1400 });
    f.addEventListener('pointermove', (e) => { const r = f.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 8); rx(-((e.clientY - r.top) / r.height - 0.5) * 6); });
    f.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
  // bộ đá: viên chủ bừng ra ở giữa, 10 viên còn lại bay lên lần lượt từ trái sang phải khi cuộn tới
  $$('.glw-gemset li').forEach((li, i) => {
    const col = i ? (i - 1) % (phone ? 2 : 5) : 0;
    gsap.from(li, {
      opacity: 0, filter: 'blur(10px)', clearProps: 'transform,translate,rotate,scale,filter,opacity',
      ...(i ? { y: 110, scale: 0.55, rotate: col % 2 ? 7 : -7, duration: 1.3, ease: 'back.out(1.5)' } : { y: 40, scale: 0.2, duration: 1.8, ease: 'elastic.out(1, .65)' }),
      delay: col * 0.13, scrollTrigger: { trigger: li, start: 'top 90%', once: true },
    });
  });
  addEventListener('load', () => ScrollTrigger.refresh());
}

// Quầng sáng phép thuật sau mỗi khung ảnh
$$('.glw-fr').forEach((f) => f.insertAdjacentHTML('afterbegin', '<i class="glw-fr__glow" aria-hidden="true"></i>'));

// ---------- Da: cảnh phim theo cuộn (anh chọn hướng A) ----------
// Ghim khung lại; cuộn tới đâu: cả mặt ảnh gốc → zoom cận gò má → vệt sáng pha lê quét ngang, da đổi sang ảnh đã chỉnh → zoom ra cả mặt.
{
  const cine = $('.glw-cine'), cam = $('.glw-cine__cam', cine), after = $('.glw-cine__b', cine), line = $('.glw-cine__line', cine);
  const caps = $$('.glw-cine__caps li', cine), dots = $$('.glw-cine__dots i', cine);
  $$('.glw-cine__st', cine).forEach((el) => addLive(toCanvas(el)));
  const OX = 0.5, OY = 0.42; // tâm zoom: giữa hai gò má
  const st = { z: 1, r: 0 };
  const draw = () => {
    // phóng bằng kích thước thật chứ không scale(): trình duyệt vẽ lại từ ảnh gốc nên luôn nét
    const z = st.z * 100;
    cam.style.width = cam.style.height = z.toFixed(3) + '%';
    cam.style.left = (OX * (100 - z)).toFixed(3) + '%'; cam.style.top = (OY * (100 - z)).toFixed(3) + '%';
    after.style.clipPath = `inset(0 ${(100 - st.r).toFixed(2)}% 0 0)`;
    // vị trí vệt sáng trên màn (ảnh đang phóng quanh tâm OX)
    const x = (st.r / 100 - OX) * st.z + OX;
    line.style.left = (x * 100).toFixed(2) + '%';
    line.style.opacity = st.r > 0.5 && st.r < 99.5 ? 1 : 0;
    const step = st.r <= 0.5 ? 0 : st.r < 40 ? 1 : st.r < 75 ? 2 : 3;
    caps.forEach((c, i) => c.classList.toggle('is-on', i === step));
    dots.forEach((d, i) => d.classList.toggle('is-on', i <= step));
  };
  if (reduced) { st.r = 100; draw(); }
  else {
    const tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: draw, scrollTrigger: { trigger: cine, start: phone ? 'top 70px' : 'center center', end: '+=' + Math.round(innerHeight * 2.4), pin: true, scrub: 0.6, anticipatePin: 1, refreshPriority: 1 } }); // tính trước tiên: các hiệu ứng bên dưới mới cộng đúng đoạn ghim
    tl.to(st, { z: 2.3, duration: 1, ease: 'power2.inOut' })
      .to(st, { r: 100, duration: 2.4 })
      .to(st, { z: 1, duration: 1, ease: 'power2.inOut' }, '+=0.2');
    draw();
  }
}

// ---------- Chỉnh màu: kiểu màu có sẵn kéo các thanh chạy thật, khách tự kéo cũng được ----------
{
  const sec = $('.glw-color'), img = $('.glw-lab img'), temp = $('.glw-lab__temp'), K = ['sang', 'tuong', 'nhiet', 'ruc', 'sac'];
  const LOOKS = { goc: [0, 0, 0, 0, 0], trong: [22, -14, -20, -8, 0], am: [10, 8, 58, 18, -4], phim: [-6, -30, 32, -48, -6], lanh: [4, 14, -62, -6, 10], dam: [-8, 36, 12, 58, 0] };
  const v = Object.fromEntries(K.map((k) => [k, 0])), ins = Object.fromEntries($$('.glw-sl input', sec).map((i) => [i.dataset.k, i]));
  let paint = () => {
    img.style.filter = `brightness(${1 + v.sang / 260}) contrast(${1 + v.tuong / 220}) saturate(${1 + v.ruc / 95}) hue-rotate(${(v.sac * 0.5).toFixed(1)}deg) sepia(${(Math.max(0, -v.ruc) / 320).toFixed(3)})`;
    temp.style.background = v.nhiet > 0 ? '#ff9636' : '#3f86ff'; temp.style.opacity = (Math.abs(v.nhiet) / 100 * 0.6).toFixed(3);
    for (const k of K) { ins[k].value = v[k]; ins[k].closest('.glw-sl').querySelector('output').textContent = (v[k] > 0 ? '+' : '') + Math.round(v[k]); }
  };
  // thanh kéo pha lê y như trong app (core/crystalslider.js): núm là mũi tinh thể, tia sét chạy từ mốc 0 tới núm
  const rows = K.map((k) => {
    const inp = ins[k], row = inp.closest('.glw-sl'), cv = document.createElement('canvas');
    cv.className = 'ce-xtal'; cv.setAttribute('aria-hidden', 'true'); row.insertBefore(cv, inp);
    inp.addEventListener('pointerdown', () => { row.classList.add('is-drag'); beams.kick(); });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((ev) => inp.addEventListener(ev, () => { row.classList.remove('is-drag'); beams.kick(); }));
    return { row, canvas: cv, inp, zero: () => 0, isShown: () => sec.getBoundingClientRect().bottom > 0 && sec.getBoundingClientRect().top < innerHeight, width: () => inp.offsetWidth };
  });
  const beams = crystalSliders(rows, reduced);
  const paint0 = paint; paint = () => { paint0(); beams.kick(); };
  const btns = $$('.glw-looks button', sec);
  const look = (name, dur = 0.9) => {
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === name)));
    const to = Object.fromEntries(K.map((k, i) => [k, LOOKS[name][i]]));
    if (reduced) { Object.assign(v, to); paint(); } else gsap.to(v, { ...to, duration: dur, ease: 'power2.inOut', onUpdate: paint, overwrite: true });
  };
  let auto = 0;
  const stop = () => { clearInterval(auto); auto = -1; };
  btns.forEach((b) => b.addEventListener('click', () => { stop(); look(b.dataset.look); }));
  K.forEach((k) => ins[k].addEventListener('input', () => { stop(); gsap.killTweensOf(v); v[k] = +ins[k].value; btns.forEach((b) => b.setAttribute('aria-pressed', 'false')); paint(); }));
  paint();
  // tự chạy lần lượt các kiểu màu khi khách cuộn tới, đến khi khách tự bấm
  if (!reduced) {
    const order = ['trong', 'am', 'phim', 'lanh', 'dam', 'goc']; let n = 0;
    ScrollTrigger.create({ trigger: '.glw-color__row', start: 'top 75%', end: 'bottom 20%',
      onToggle: (st) => { if (auto === -1) return; clearInterval(auto); auto = 0; if (st.isActive) { look(order[n++ % order.length], 1.1); auto = setInterval(() => look(order[n++ % order.length], 1.1), 2800); } } });
  }
}

// thanh Glow trên cùng: ở đầu trang trong suốt, kéo xuống thì hiện viền + nền (6.12)
{ const bar = document.querySelector('.glw-bar'); if (bar) { const f = () => bar.classList.toggle('is-scrolled', scrollY > 24); addEventListener('scroll', f, { passive: true }); f(); } }

// ---------- Bộ đá: 11 viên xoay chậm, chỉ vẽ khi mục đang trong tầm nhìn ----------
{
  const box = $('.glw-gemset');
  if (box) {
    const items = $$('li', box).map((li, i) => { const pal = GEMS[li.dataset.gem]; li.style.setProperty('--c', pal.s.replace(/,/g, ' ')); return { pal, cv: li.querySelector('canvas'), at: i * 1.3 }; });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false, raf = 0, last = 0;
    const frame = (now) => {
      raf = 0;
      if (!seen) return;
      if (now - last >= (touchDevice ? 40 : 30)) { last = now; for (const it of items) drawThoi(it.cv, (still ? 0 : now / 1000) + it.at, it.pal); }
      if (!still) raf = requestAnimationFrame(frame);
    };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) { last = -1e3; raf = requestAnimationFrame(frame); } }, { rootMargin: '200px' }).observe(box);
  }
}
