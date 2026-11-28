import { hud } from '../core/hud.js';
import { sound } from '../core/sound.js';
import { createPfbox } from '../core/pfbox.js';
import exif from '../data/exif.json';

// Ảnh thiếu EXIF thì dùng số dự phòng
const FALLBACK = {
  portrait: { iso: 100, shutter: '1/500', f: 2, mm: 85 },
  wedding: { iso: 200, shutter: '1/1000', f: 2.8, mm: 35 },
  product: { iso: 100, shutter: '1/125', f: 8, mm: 24 },
};

export function initPhoto(gsap, ScrollTrigger, { reduced, mm }) {
  const sec = document.querySelector('.photo');
  const pin = sec.querySelector('.photo__pin');
  const slides = [...sec.querySelectorAll('.slide')];
  const imgs = slides.map((s) => s.querySelector('img'));
  const genres = [...sec.querySelectorAll('.genre')];
  const bars = [...sec.querySelectorAll('.progress5 i')];
  const items = [...sec.querySelectorAll('.photo__index li')];
  const lcdShot = sec.querySelector('.lcd__shot'), lcdCam = sec.querySelector('.lcd__cam'), lcdExp = sec.querySelector('.lcd__exp');
  const numTrack = sec.querySelector('.photo__numtrack');
  const cur = sec.querySelector('.photo__cur');
  const counter = sec.querySelector('.photo__counter');
  const af = sec.querySelector('.af-point');
  const flash = document.querySelector('.flash');
  const [bladeT, bladeB, sweep] = sec.querySelectorAll('.fx-blade--t, .fx-blade--b, .fx-sweep');
  sec.setAttribute('data-hud-custom', '');
  document.querySelector('.album')?.setAttribute('data-hud-custom', '');

  // chú thích cho bản điện thoại
  slides.forEach((s, i) => {
    const g = genres[i];
    s.insertAdjacentHTML('beforeend', `<figcaption><b>${g.querySelector('h3').textContent}</b><em>${g.querySelector('em').textContent}</em><span>${g.querySelector('p').textContent}</span></figcaption>`);
  });

  const exifOf = (i) => {
    const k = slides[i].dataset.exif;
    const e = exif[k] || FALLBACK[k] || {};
    return { iso: e.iso, ss: e.shutter, f: e.f, mm: e.mm ? `${e.mm}mm` : null };
  };

  // màn LCD trong khung: máy + ống kính thật (đọc từ EXIF), thông số phơi sáng
  const tidy = (e) => [e.model && e.model.replace('EOS R6m2', 'EOS R6 Mark II'), e.lens && e.lens.replace(/ DG HSM| DG/g, '').replace(/ \| Art \d+/, ' Art').replace('MACRO', 'Macro')].filter(Boolean).join(' · ') || 'XH STUDIO';
  const pad = (n) => String(n).padStart(2, '0');

  const lcd = (i) => {
    const ex = exifOf(i);
    lcdShot.textContent = `${pad(i + 1)}/${pad(slides.length)}`;
    lcdCam.textContent = tidy(exif[slides[i].dataset.exif] || {});
    lcdExp.textContent = [ex.iso && `ISO ${ex.iso}`, ex.ss, ex.f && `f/${ex.f}`, ex.mm].filter(Boolean).join('  ');
    items.forEach((li, k) => li.classList.toggle('is-on', k === i));
  };
  lcd(0);
  let index = -1;
  function show(i, fromScroll = true) {
    if (i === index) return;
    index = i;
    const ex = exifOf(i);
    hud.setExposure(gsap, ex);
    if (cur) cur.textContent = pad(i + 1);
    counter?.style.setProperty('--p', (i + 1) / slides.length); // vạch tiến độ trong bộ đếm
    lcd(i);
    if (fromScroll) sound.shutter();
    // điểm AF nhảy tới chủ thể
    const [x, y] = slides[i].dataset.af.split(',').map(Number);
    af.classList.remove('is-ok');
    gsap.killTweensOf(af);
    gsap.timeline()
      .set(af, { left: `${x * 100}%`, top: `${y * 100}%`, opacity: 1 })
      .fromTo(af, { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'power3.out' })
      .to(af, { opacity: 0.2, duration: 0.06, repeat: 3, yoyo: true })
      .add(() => { af.classList.add('is-ok'); sound.beep(); })
      .to(af, { opacity: 0, duration: 0.5, delay: 0.9 });
  }

  // desktop: cuộn tới là tự chạy — mỗi ~4,2 giây tự chuyển ảnh kế (đủ 6 hiệu ứng máy ảnh), hết thì quay lại ảnh đầu.
  // Không ghim, không gắn vào cuộn (2026-11-27). Bấm tên thể loại bên phải để nhảy tới ảnh đó.
  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    gsap.set(slides.slice(1), { autoAlpha: 0 });
    const N = slides.length;
    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: 'power2.inOut' },
      onUpdate: () => {
        const t = tl.time();
        let i = 0;
        for (let k = 1; k < N; k++) if (t >= k - 0.45) i = k;
        show(i);
        bars.forEach((b, k) => b.style.setProperty('--p', k <= i ? 1 : 0));
      },
    });
    tl.addLabel('s0', 0);
    // zoom chậm 100→104% trong lúc đứng
    imgs.forEach((im, i) => tl.fromTo(im, { scale: 1 }, { scale: 1.04, duration: 1, ease: 'none' }, Math.max(0, i - 0.35)));

    const swapText = (i, at) => {
      tl.to(genres[i - 1], { y: -40, opacity: 0, filter: 'blur(8px)', duration: 0.3, ease: 'power2.in' }, at)
        .fromTo(genres[i], { y: 40, opacity: 0, filter: 'blur(8px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.35, ease: 'power2.out' }, at + 0.3)
        .to(numTrack, { yPercent: (-100 / N) * i, duration: 0.6, ease: 'power3.inOut' }, at);
    };
    // 01 → 02: lá màn trập khép rồi mở
    let at = 0.35;
    tl.to([bladeT, bladeB], { scaleY: 1, duration: 0.3, ease: 'power3.in' }, at)
      .set(slides[1], { autoAlpha: 1 }, at + 0.3)
      .to([bladeT, bladeB], { scaleY: 0, duration: 0.3, ease: 'power3.out' }, at + 0.33);
    swapText(1, at); tl.addLabel('s1', 1);
    // 02 → 03: iris nở từ điểm AF
    at = 1.35;
    const [ax, ay] = slides[2].dataset.af.split(',').map((v) => `${v * 100}%`);
    tl.set(slides[2], { autoAlpha: 1, clipPath: `circle(0% at ${ax} ${ay})` }, at)
      .to(slides[2], { clipPath: `circle(150% at ${ax} ${ay})`, duration: 0.65, ease: 'power2.in' }, at);
    swapText(2, at); tl.addLabel('s2', 2);
    // 03 → 04: vệt sáng studio quét chéo
    at = 2.35;
    tl.set(slides[3], { autoAlpha: 1, clipPath: 'polygon(0% 0%, 0% 0%, 0% 0%, 0% 0%)' }, at)
      .to(slides[3], { clipPath: 'polygon(0% 0%, 200% 0%, 0% 200%, 0% 0%)', duration: 0.65, ease: 'power2.inOut' }, at)
      .fromTo(sweep, { left: '-60%', opacity: 1 }, { left: '130%', duration: 0.65, ease: 'power2.inOut' }, at)
      .set(sweep, { opacity: 0 }, at + 0.66);
    swapText(3, at); tl.addLabel('s3', 3);
    // 04 → 05: xoay -6° → 0°
    at = 3.35;
    tl.fromTo(slides[4], { autoAlpha: 0, rotate: -6, scale: 1.12 }, { autoAlpha: 1, rotate: 0, scale: 1, duration: 0.65, ease: 'power3.out' }, at);
    swapText(4, at); tl.addLabel('s4', 4);
    // 05 → 06: lùi ống kính ra, mờ → nét (cả nhóm hiện ra)
    at = 4.35;
    tl.fromTo(slides[5], { autoAlpha: 0, scale: 1.3, filter: 'blur(18px)' }, { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.65, ease: 'power3.out' }, at);
    swapText(5, at); tl.addLabel('s5', 5);
    tl.to({}, { duration: 0.4 });

    // tự chạy khi đang nhìn thấy
    let step = 0, timer = 0, seen = false;
    const go = (k) => {
      step = k;
      if (k === 0) { tl.pause(0); gsap.fromTo(flash, { autoAlpha: 0.6 }, { autoAlpha: 0, duration: 0.5, ease: 'power2.out' }); index = -1; show(0, true); }
      else tl.tweenTo(`s${k}`, { duration: 1.1, ease: 'power2.inOut' });
    };
    const play = () => { clearInterval(timer); timer = setInterval(() => go((step + 1) % N), 4200); };
    const st = ScrollTrigger.create({
      trigger: sec, start: 'top 60%', end: 'bottom 40%',
      onToggle: (s) => {
        if (s.isActive) { if (!seen) { seen = true; go(0); } play(); }
        else clearInterval(timer);
      },
    });
    const pick = items.map((li, k) => { const f = () => { go(k); play(); }; li.addEventListener('click', f); return f; });

    return () => { clearInterval(timer); st.kill(); items.forEach((li, k) => li.removeEventListener('click', pick[k])); tl.kill(); gsap.set([...slides, ...genres, numTrack], { clearProps: 'all' }); index = -1; };
  });

  // điện thoại / giảm chuyển động: từng khối hiện dần
  mm.add('(max-width: 900px), (prefers-reduced-motion: reduce)', () => {
    slides.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 60%', onEnter: () => show(i, false), onEnterBack: () => show(i, false) }));
    gsap.utils.toArray(slides).forEach((s) => gsap.from(s, { opacity: 0, y: reduced ? 0 : 30, duration: 0.8, scrollTrigger: { trigger: s, start: 'top 85%', once: true } }));
  });

  ScrollTrigger.create({ trigger: '.album', start: 'top 55%', end: 'bottom 55%', onToggle: (s) => s.isActive && hud.setExposure(gsap, { iso: 250, ss: '1/160', f: 4, mm: '130mm' }) });
  initAlbum(gsap, mm, ScrollTrigger);
}

function initAlbum(gsap, mm, ScrollTrigger) {
  const album = document.querySelector('.album');
  const all = [...album.querySelectorAll('.shot')];
  // masonry: mỗi ảnh chiếm đủ số dòng 4px theo chiều cao thật (ảnh có aspect-ratio nên biết trước khi tải)
  const featEl = album.querySelector('.album__feat');
  const masonry = () => {
    if (!featEl) return;
    const gap = parseFloat(getComputedStyle(featEl).columnGap) || 8;
    featEl.classList.add('is-masonry');
    featEl.querySelectorAll('.feat').forEach((f) => { f.style.gridRowEnd = `span ${Math.ceil((f.offsetHeight + gap) / 4)}`; });
  };
  masonry();
  let mz; addEventListener('resize', () => { clearTimeout(mz); mz = setTimeout(() => { masonry(); ScrollTrigger.refresh(); }, 150); });
  addEventListener('load', masonry);
  document.fonts?.ready.then(masonry);
  // ảnh hiện dần: mờ → nét, từ dưới lên
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    gsap.set(all, { opacity: 0, y: 40 });
    ScrollTrigger.batch(all, { start: 'top 90%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.12, ease: 'power3.out' }) });
  });
  // Xem ảnh lớn: dùng chung khung phòng chiếu của Portfolio (core/pfbox.js) — dải ảnh nhỏ, vuốt ngang trên điện thoại
  const LABEL = { portrait: 'Portrait', kids: 'Kids', wedding: 'Wedding', event: 'Event', product: 'Product', food: 'Food' };
  const box = createPfbox(gsap, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, lenis: window.__lenis });
  const toItem = (s) => ({ src: s.querySelector('img').currentSrc || s.querySelector('img').src, full: s.dataset.full, zoom: s.dataset.zoom || '', alt: s.querySelector('img').alt, cat: LABEL[s.dataset.cat] || '', meta: s.dataset.meta || '' });
  all.forEach((s) => s.addEventListener('click', () => { const v = all.filter((x) => !x.hidden); box.open(v.map(toItem), v.indexOf(s)); sound.shutter(); }));
}
