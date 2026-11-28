import { hud } from '../core/hud.js';
import { REVEAL_FROM, REVEAL_TO } from '../core/motion.js';
import { sound } from '../core/sound.js';

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export async function initHero(gsap, ScrollTrigger, { reduced, mobile }) {
  const sec = document.querySelector('.hero');
  const pin = sec.querySelector('.hero__pin');
  const canvas = sec.querySelector('.hero__canvas');
  const af = sec.querySelector('.hero__af');
  const l1 = sec.querySelector('.hero__l1');
  const l2 = sec.querySelector('.hero__l2');
  const label = sec.querySelector('.hero__label');
  const foot = sec.querySelector('.hero__foot');
  const white = sec.querySelector('.hero__whiteout');

  gsap.set([label, l1, l2, foot], REVEAL_FROM);

  let lens = null;
  if (!reduced && hasWebGL()) {
    try {
      const { createLens } = await import('../three/lens.js'); // chỉ tải Three.js khi cần
      lens = createLens(canvas, { lite: mobile });
      window.__lens = lens;
      lens.resize();
      // canvas đổi cỡ (kể cả khi ScrollTrigger tính lại phần ghim sau khi đổi cỡ trình duyệt) → vẽ lại đúng tỉ lệ
      new ResizeObserver(() => { lens.resize(); placeLens?.(); }).observe(canvas);
      // chỉ render khi Hero còn trên màn hình
      new IntersectionObserver(([e]) => (e.isIntersecting ? lens.start() : lens.stop())).observe(sec);
      if (!mobile) addEventListener('pointermove', (e) => lens.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
    } catch (err) { console.warn('WebGL lỗi, dùng ảnh tĩnh', err); lens = null; }
  }
  if (!lens) {
    document.documentElement.classList.add('no-webgl');
    gsap.set(canvas, { filter: 'none' });
  }

  // ống kính, ô AF, ảnh dự phòng: căn vào ô .hero__lensbox của bố cục
  const lensbox = sec.querySelector('.hero__lensbox');
  const fallback = sec.querySelector('.hero__fallback');
  const placeLens = () => {
    const b = lensbox.getBoundingClientRect(), p = pin.getBoundingClientRect();
    const cy = b.top - p.top + b.height / 2;
    lens?.place(cy / p.height, b.height / p.height);
    gsap.set([af, fallback], { top: cy });
    gsap.set(fallback, { width: b.height });
  };
  placeLens();
  addEventListener('resize', placeLens);
  document.fonts?.ready.then(placeLens);

  // Timeline mở đầu (~2.5s), gọi sau loader
  let introTl = null;
  function intro() {
    const tl = gsap.timeline();
    introTl = tl;
    const n = { iso: 3200, ss: 30, f: 16 };
    if (reduced) {
      hud.setExposure(gsap, { iso: 100, ss: '1/250', f: 1.8, mm: '50mm' });
      return tl.to([label, l1, l2, foot], { ...REVEAL_TO, stagger: 0.15 });
    }
    // 1. mờ + số chạy loạn
    tl.to(n, {
      iso: 100, ss: 250, f: 1.8, duration: 1.6, ease: 'power2.inOut',
      onUpdate: () => {
        hud.raw('iso', `ISO ${Math.round(n.iso / 10) * 10 || 100}`);
        hud.raw('ss', `1/${Math.round(n.ss)}`);
        hud.raw('f', `f/${n.f.toFixed(1)}`);
        lens?.setAperture(n.f);
      },
    }, 0);
    hud.raw('mm', '50mm');
    // 2. vòng lấy nét xoay 40°, blur 12→0
    const fr = { v: 0 };
    tl.to(fr, { v: (40 * Math.PI) / 180, duration: 1.3, ease: 'power3.inOut', onUpdate: () => lens?.setFocus(fr.v) }, 0.1)
      .fromTo(canvas, { filter: 'blur(12px)' }, { filter: 'blur(0px)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
      // ô AF nháy 2 lần → cam "đã lấy nét"
      .set(af, { opacity: 1 }, 1.2)
      .fromTo(af, { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'power3.out' }, 1.2)
      .to(af, { opacity: 0.15, duration: 0.07, repeat: 3, yoyo: true }, 1.5)
      .add(() => { af.classList.add('is-ok'); sound.beep(); }, 1.8)
      .to(af, { opacity: 0, duration: 0.6, delay: 0.6 }, 1.8)
      // 4. chữ: nhãn, dòng 1, nghỉ 0.4s, dòng 2
      .to(label, REVEAL_TO, 1.3)
      .to(l1, REVEAL_TO, 1.5)
      .to(l2, { ...REVEAL_TO, duration: 0.8 }, 2.5)
      .to(foot, REVEAL_TO, 2.8);
    return tl;
  }

  // Chuyển cảnh: KHÔNG ghim, KHÔNG gắn vào cuộn. Một nhịp lăn chuột → bộ chuyển cảnh (core/snap.js) chạy `dive` (~1,1s)
  // đồng thời cuộn trang sang mục kế: lấy nét → chui vào ống kính → nền giấy. Lăn ngược lại thì `dive` chạy lùi. Điện thoại: không có, cuộn tự nhiên.
  let dive = null;
  if (!reduced) {
    const texts = [label, l1, l2, foot];
    const fadeP = { v: 0 };
    const applyFade = () => {
      if (introTl?.isActive() || !introTl) return; // phần mở đầu đang tự điều khiển chữ
      texts.forEach((el, i) => {
        const t = gsap.utils.clamp(0, 1, (fadeP.v - 0.04 - i * 0.07) / 0.6);
        const e = t * t * (3 - 2 * t);
        gsap.set(el, { opacity: 1 - e, y: -40 * e, filter: `blur(${(6 * e).toFixed(2)}px)` });
      });
    };
    const tl = gsap.timeline({ paused: true });
    dive = tl;
    // lăn khi phần mở đầu chưa chạy xong: cho nó xong ngay để không giành chữ với chuyển cảnh
    tl.eventCallback('onStart', () => { if (introTl?.isActive()) introTl.progress(1); });
    tl.eventCallback('onReverseComplete', () => applyFade());
    const p = { focus: (40 * Math.PI) / 180, dive: 0, f: 1.8 };
    tl.to(p, { focus: p.focus + Math.PI * 0.9, duration: 0.4, ease: 'none', onUpdate: () => lens?.setFocus(p.focus) }, 0)
      // chữ mờ dần mượt theo cuộn; cuộn ngược lên (kể cả về sát đỉnh) thì hiện lại đầy đủ
      .to(fadeP, { v: 1, duration: 0.45, ease: 'none', onUpdate: applyFade }, 0)
      .to(p, { dive: 1, f: 1.0, duration: 0.42, ease: 'power2.in', onUpdate: () => { lens?.setDive(p.dive); lens?.setAperture(Math.max(p.f, 1.2)); } }, 0.4)
      .to(canvas, { scale: lens ? 1 : 3, duration: 0.42, ease: 'power2.in' }, 0.4)
      .to(sec.querySelector('.hero__fallback'), { scale: 4, duration: 0.42, ease: 'power2.in' }, 0.4)
      // cuối cảnh: ống kính mờ dần, lộ nền đang chuyển tối sang mục Về Xuân Hào (không phủ lớp kem → không lộ đường cắt)
      .to({}, { duration: 0.02 });
    // QUY TẮC (cả máy tính lẫn điện thoại): cuối cảnh ống kính PHẢI mờ hẳn về nền trang (không được để lại khối xám/mép cắt khi hero trượt đi).
    tl.to(sec.querySelectorAll('.hero__pin > *'), { opacity: 0, duration: 0.2, ease: 'power1.inOut' }, 0.78);
    tl.duration(1.6);
    // Điện thoại: vuốt rời đỉnh trang là ống kính tự chạy (lấy nét → chui vào tâm → tan về nền, ~1s, theo thời gian chứ không tua theo cuộn);
    // vuốt ngược về đỉnh thì chạy lùi. onUpdate là lưới an toàn: về sát đỉnh mà trạng thái chưa trả lại (vuốt nhanh, nảy mép iOS) thì tự trả.
    if (mobile) {
      tl.timeScale(1.5);
      ScrollTrigger.create({
        trigger: sec, start: 'top top-=24', end: 'bottom top',
        onEnter: () => tl.play(), onLeaveBack: () => tl.reverse(),
        onUpdate: (self) => { if (self.scroll() < 8 && !tl.isActive() && tl.progress() > 0) tl.reverse(); },
      });
    }
    if (import.meta.env.DEV) window.__dive = tl;
  }

  return { intro, dive };
}
