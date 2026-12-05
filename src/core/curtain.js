// Màn "tách khung logo" dùng chung mọi trang (khung HTML nằm trong partials/header.html, kiểu ở base.css):
// • Vào web (xh-intro): logo mờ → nét dần theo tiến độ tải → khung AF khoá (LOCKED) → nét chéo cam thành đường cắt → màn giấy tách đôi.
// • Chuyển trang: chạy NGƯỢC đoạn tách (2 nửa khép lại, mảnh logo bay về, khoá nét) → sang trang mới (xh-in) → tách ra như lúc mở.
// Script nhỏ trong <head> mỗi trang gắn class xh-intro / xh-in trước khi trang vẽ, nên không nháy.
// Trả về Promise: xong khi màn bắt đầu tách → trang chạy phần mở đầu của nó.

const KEY = 'xh-wipe';
const ANG = -51.8; // góc nét chéo lớn của logo

export function initCurtain(gsap) {
  const root = document.documentElement;
  const loader = document.querySelector('.loader');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mode = root.classList.contains('xh-in') ? 'in' : root.classList.contains('xh-intro') ? 'intro' : null;
  const quick = sessionStorage.getItem('xh-seen') === '1';
  sessionStorage.setItem('xh-seen', '1');
  sessionStorage.removeItem(KEY);
  if (!loader) { root.classList.remove('xh-in', 'xh-intro'); return Promise.resolve(); }

  const logo = loader.querySelector('.loader__logo');
  const af = loader.querySelector('.loader__af');
  const state = loader.querySelector('.loader__state');
  const bar = state.querySelector('b');
  const [halfA, halfB] = loader.querySelectorAll('.loader__half');
  const seam = loader.querySelector('.loader__seam');
  // màn chờ kiểu Glow: có sẵn trong trang Miracle Glow / chỉnh ảnh; trang Xuân Hào thì tạo khi bấm sang trang Glow
  const GLOW_HTML = '<div class="loader__glow" aria-hidden="true"><i class="loader__flash"></i><i class="loader__iris"></i><span class="lg-word"><span class="lg-m">Miracle</span><span class="lg-g">Glow<img class="lg-star" src="/img/glow-stone.png" alt="" width="160" height="160"></span></span><i class="loader__gbar"><b></b></i><span class="loader__pct"><span>ĐANG TẢI</span> · <em>0</em>%</span></div>';
  const isGlowPath = (p) => /^\/(?:en\/|ja\/)?(?:miracle-glow|chinh-anh)\//.test(p);
  const glowPage = document.body.classList.contains('has-glwbar');
  let glow = document.querySelector('.loader__glow'), pct = glow?.querySelector('.loader__pct em');
  const makeGlow = () => {
    if (glow) return glow;
    const w = document.createElement('div'); w.innerHTML = GLOW_HTML; glow = w.firstElementChild; document.body.append(glow);
    const lang = document.documentElement.lang; glow.querySelector('.loader__pct span').textContent = lang === 'en' ? 'LOADING' : lang === 'ja' ? '読み込み中' : 'ĐANG TẢI';
    pct = glow.querySelector('.loader__pct em'); return glow;
  };
  const $ = (c) => logo.querySelector(c);
  const sideA = [$('.lg-tl'), $('.lg-dl')];
  const sideB = [$('.lg-br'), $('.lg-dr')];

  // hướng bay của mảnh logo: vuông góc với đường cắt
  const a = (ANG - 90) * Math.PI / 180;
  const D = 160, nx = Math.cos(a) * D, ny = Math.sin(a) * D;

  // ---- đoạn tách khung (mở). Chạy ngược đoạn này = khép lại khi chuyển trang ----
  let onSplit = null;
  const paper = gsap.timeline({ paused: true }); let tl = paper;
  paper.to([af, state, $('.lg-text')], { opacity: 0, duration: 0.3, ease: 'power2.out' }, 0)
    .fromTo(seam, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.45, ease: 'power3.inOut' }, 0)
    .to($('.lg-main'), { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0.15)
    .addLabel('split', 0.45)
    .call(() => { if (!paper.reversed() && onSplit) { onSplit(); onSplit = null; } }, null, 'split-=0.05')
    .to(loader, { '--sh': 1, duration: 0.2 }, 'split')
    .to(seam, { opacity: 0, duration: 0.4 }, 'split')
    .to(halfA, { yPercent: -100, duration: 1.15, ease: 'power3.inOut' }, 'split')
    .to(halfB, { yPercent: 100, duration: 1.15, ease: 'power3.inOut' }, 'split')
    // mảnh logo: bay ra theo 2 nửa và tắt nhanh, mượt
    .to(sideA, { x: nx, y: ny, rotate: -6, duration: 0.55, ease: 'power2.in' }, 'split')
    .to(sideB, { x: -nx, y: -ny, rotate: 6, duration: 0.55, ease: 'power2.in' }, 'split')
    .to([...sideA, ...sideB], { opacity: 0, duration: 0.3, ease: 'power1.in' }, 'split+=0.08');

  // ---- trang Glow (Miracle Glow, chỉnh ảnh — anh duyệt 6.12): không xé giấy; logo sáng rực → chớp sáng pha lê → vòng sáng tím nở, khoét lỗ tròn lộ trang ----
  let glowTl = null;
  const makeGlowTl = () => {
    if (glowTl) return glowTl;
    makeGlow();
    const word = glow.querySelector('.lg-word'), info = glow.querySelectorAll('.loader__gbar, .loader__pct');
    const flash = glow.querySelector('.loader__flash'), iris = glow.querySelector('.loader__iris');
    const far = () => Math.hypot(innerWidth, innerHeight) * 0.62 + 140; // bán kính đủ phủ hết góc màn hình
    const gt = (glowTl = gsap.timeline({ paused: true }));
    gt.to(info, { opacity: 0, y: 10, duration: 0.3, ease: 'power2.out' }, 0)
      .to(word, { scale: 1.08, filter: 'brightness(1.5) drop-shadow(0 0 28px rgba(190,150,255,.95))', duration: 0.45, ease: 'power2.out' }, 0)
      .fromTo(flash, { opacity: 0, scale: 0.15 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }, 0.25)
      .addLabel('split', 0.55)
      .call(() => { if (!gt.reversed() && onSplit) { onSplit(); onSplit = null; } }, null, 'split-=0.05')
      .fromTo(glow, { '--r': 0 }, { '--r': far, duration: 1.15, ease: 'power3.inOut' }, 'split')
      .fromTo(iris, { '--r': 0, opacity: 1 }, { '--r': far, opacity: 0.2, duration: 1.15, ease: 'power3.inOut' }, 'split')
      .to(flash, { opacity: 0, scale: 2.6, duration: 0.8, ease: 'power2.out' }, 'split')
      .to(word, { scale: 1.6, opacity: 0, filter: 'blur(12px) brightness(2)', duration: 0.6, ease: 'power2.in' }, 'split');
    return gt;
  };
  if (glowPage && glow) tl = makeGlowTl(); // trang Glow mở bằng màn Glow

  const hide = () => { root.classList.remove('xh-in', 'xh-intro', 'xh-out', 'xh-glow', 'xh-paper'); loader.classList.remove('is-locked'); };
  const openNow = () => new Promise((resolve) => {
    onSplit = resolve;
    tl.eventCallback('onComplete', hide).timeScale(1).play(0);
  });

  let ready;
  if (mode === 'in' && !reduce) {
    loader.classList.add('is-locked');
    if (glow) { glow.style.setProperty('--p', 1); pct.textContent = 100; }
    // đợi font + 2 khung hình cho trang mới dựng xong rồi mới tách → không giật
    ready = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 600))])
      .then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      .then(() => new Promise((r) => setTimeout(r, 120)))
      .then(openNow);
  } else if (mode === 'intro' && !reduce) {
    ready = focus().then(openNow);
  } else {
    hide();
    ready = Promise.resolve();
  }

  // ---- lấy nét theo tiến độ tải, rồi khoá nét ----
  function focus() {
    gsap.set(logo, { filter: 'blur(14px)', opacity: 0.35, scale: 1.06 });
    gsap.from([af, state], { opacity: 0, duration: 0.5, ease: 'power2.out' });
    const hunt = gsap.to(af, { scale: 1.12, duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    return new Promise((resolve) => {
      const imgs = [...document.images].filter((i) => i.loading !== 'lazy');
      const tasks = [document.fonts?.ready ?? Promise.resolve(), ...imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); })))];
      let done = 0;
      tasks.forEach((t) => t.then(() => { done++; }));
      const minTime = quick ? 0.5 : 1.5;
      const start = performance.now();
      const st = { p: 0 };
      const tick = () => {
        const target = Math.min(done / tasks.length, (performance.now() - start) / 1000 / minTime);
        st.p += (target - st.p) * 0.12;
        if (target >= 1 && st.p > 0.995) st.p = 1;
        const e = 1 - st.p;
        gsap.set(logo, { filter: `blur(${(14 * e * e).toFixed(2)}px)`, opacity: 0.35 + 0.65 * st.p, scale: 1 + 0.06 * e });
        bar.style.setProperty('--p', st.p.toFixed(3));
        if (glow) { glow.style.setProperty('--p', st.p.toFixed(3)); pct.textContent = Math.round(st.p * 100); }
        if (st.p < 1) return;
        gsap.ticker.remove(tick);
        hunt.kill();
        gsap.set(logo, { clearProps: 'filter,transform,scale' }); // bỏ hẳn blur/scale → trình duyệt vẽ lại SVG nét căng
        logo.style.opacity = 1; logo.style.filter = 'none'; // ghi đè blur mặc định của CSS (html.xh-intro)
        gsap.timeline({ onComplete: resolve })
          .to(af, { scale: 0.92, duration: 0.18, ease: 'power3.in' })
          .add(() => loader.classList.add('is-locked'))
          .to(af, { scale: 1, duration: 0.35, ease: 'back.out(3)' })
          .to({}, { duration: quick ? 0.1 : 0.3 });
      };
      gsap.ticker.add(tick);
      setTimeout(() => { done = tasks.length; }, 6000); // mạng chậm vẫn vào trang
    });
  }

  if (reduce) return ready;

  // ---- chuyển trang: chạy ngược đoạn tách → khép lại → sang trang ----
  let leaving = false;
  document.addEventListener('click', (e) => {
    if (leaving || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return; // mailto, tel, Zalo, YouTube… đi thẳng
    if (url.pathname === location.pathname && url.search === location.search) return; // chỉ là #mục trong trang
    if (/\.(php|pdf|jpe?g|png|webp|mp4|zip)$/i.test(url.pathname)) return;
    e.preventDefault();
    leaving = true;
    onSplit = null;
    // màn khép theo TRANG ĐÍCH: sang trang Glow → màn Glow; sang trang Xuân Hào → màn giấy logo XH
    if (isGlowPath(url.pathname)) { tl = makeGlowTl(); root.classList.add('xh-glow'); root.classList.remove('xh-paper'); }
    else { tl = paper; root.classList.add('xh-paper'); root.classList.remove('xh-glow'); }
    if (glow) { glow.style.setProperty('--p', 1); pct.textContent = 100; }
    gsap.set(logo, { clearProps: 'filter,transform,scale', opacity: 1 });
    logo.style.filter = 'none';
    gsap.set(state.querySelector('b'), { '--p': 1 });
    loader.classList.add('is-locked');
    root.classList.add('xh-out');
    tl.eventCallback('onComplete', null).eventCallback('onReverseComplete', () => {
      sessionStorage.setItem(KEY, '1');
      setTimeout(() => { location.href = url.href; }, 120);
    });
    tl.progress(1).timeScale(1.25).reverse();
  });

  // bấm Back mà trình duyệt giữ trang cũ trong bộ nhớ → mở lại, không kẹt màn khép
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    leaving = false;
    sessionStorage.removeItem(KEY);
    tl.eventCallback('onReverseComplete', null).eventCallback('onComplete', hide).timeScale(1).play(0);
  });

  return ready;
}
