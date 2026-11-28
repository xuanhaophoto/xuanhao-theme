// Trang chủ · Website: "kéo thả mảnh ghép" (2026-11-29, anh chọn hướng B — trào lưu nhiều con trỏ cùng dựng trang).
// Cuộn tới: các mảnh đang nằm lộn xộn quanh khung → 3 con trỏ (Thiết kế · Code · Khách) lần lượt nhặt từng mảnh kéo vào đúng chỗ,
// thả xuống thì hít vào lưới + vạch canh lề cam loé → lưới tắt, AF khoá vào mặt, Khách để lại bong bóng. Ra khỏi hẳn thì trả về đầu.
// Không ghim, không gắn vào cuộn, không cần rê/bấm. Giảm chuyển động: trang hiện hoàn chỉnh, không con trỏ.

// [mảnh, lệch x (phần bề ngang khung), lệch y (phần chiều cao khung), độ nghiêng]
const SCATTER = { photo: [0.16, 0.1, 5], logo: [-0.05, -0.17, -12], nav: [0.03, -0.18, 3], btn: [0.06, -0.15, 12], label: [-0.05, -0.08, -7], h1: [-0.07, 0.12, -5], para: [-0.04, 0.27, 4], hud: [0.05, 0.16, -4] };
// thứ tự công việc của từng con trỏ (index con trỏ, mảnh, giây bắt đầu)
const JOBS = [[0, 'photo', 0.3], [1, 'nav', 0.6], [2, 'logo', 0.9], [0, 'h1', 1.7], [1, 'btn', 2.0], [2, 'hud', 2.3], [0, 'label', 3.1], [1, 'para', 3.4]];

export function initWebBuild(gsap, ScrollTrigger, { mm }) {
  const wb = document.querySelector('.wb');
  if (!wb) return;
  const view = wb.querySelector('.wb__view');
  const grid = wb.querySelector('.wb__grid');
  const af = wb.querySelector('.wb__af');
  const lock = wb.querySelector('.wb__lock');
  const curs = [...wb.querySelectorAll('.wb__cur')];
  const bubble = wb.querySelector('.wb__bubble');
  const P = {};
  wb.querySelectorAll('.wb__p').forEach((el) => { P[el.className.match(/wb__p--(\w+)/)[1]] = el; });

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const shown = (k) => getComputedStyle(P[k]).display !== 'none';
    const narrow = () => view.clientWidth < 560;
    const k = () => (narrow() ? 0.55 : 1); // điện thoại: mảnh bay gần hơn
    const off = (name) => { const [x, y, r] = SCATTER[name]; return { x: x * view.clientWidth * k(), y: y * view.clientHeight * k(), rotation: r }; };
    // tâm mảnh (toạ độ trong .wb) khi đã về chỗ
    const center = (el) => ({ x: view.offsetLeft + el.offsetLeft + el.offsetWidth / 2, y: view.offsetTop + el.offsetTop + el.offsetHeight / 2 });

    // ô chờ nét đứt + vạch canh lề cho từng mảnh
    const extra = [];
    const slots = {}, guides = {};
    Object.entries(P).forEach(([name, el]) => {
      const s = document.createElement('i'); s.className = 'wb__slot'; view.insertBefore(s, grid.nextSibling); slots[name] = s;
      const gv = document.createElement('i'); gv.className = 'wb__guide wb__guide--v';
      const gh = document.createElement('i'); gh.className = 'wb__guide wb__guide--h';
      view.append(gv, gh); guides[name] = [gv, gh]; extra.push(s, gv, gh);
    });
    const placeSlots = () => Object.entries(P).forEach(([name, el]) => {
      const s = slots[name];
      s.style.cssText = `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px;${shown(name) ? '' : 'display:none'}`;
      guides[name][0].style.left = `${el.offsetLeft}px`;
      guides[name][1].style.top = `${el.offsetTop}px`;
    });

    // trạng thái đầu: mảnh lộn xộn, con trỏ ẩn ngoài khung
    const start = [[-0.06, 1.08], [1.06, -0.08], [1.04, 1.06]];
    const reset = () => {
      placeSlots();
      Object.keys(P).forEach((name) => gsap.set(P[name], { ...off(name), scale: 0.94, opacity: 1 }));
      P.photo.classList.remove('is-lift');
      gsap.set(Object.values(slots), { opacity: 1 });
      gsap.set(grid, { opacity: 1 });
      gsap.set([af, lock], { opacity: 0 });
      gsap.set(af, { scale: 1.6 });
      curs.forEach((c, i) => gsap.set(c, { x: start[i][0] * wb.clientWidth, y: view.offsetTop + start[i][1] * view.clientHeight, opacity: 0 }));
      gsap.set(bubble, { opacity: 0, scale: 0.6 });
    };

    const build = () => {
      const tl = gsap.timeline();
      tl.to(curs, { opacity: 1, duration: 0.3, stagger: 0.15 }, 0);
      JOBS.forEach(([ci, name, t]) => {
        if (!shown(name)) return;
        const el = P[name], c = curs[ci], arrow = c.querySelector('svg'), o = off(name), end = center(el);
        const from = { x: end.x + o.x, y: end.y + o.y };
        const [gv, gh] = guides[name];
        tl.to(c, { x: from.x, y: from.y, duration: 0.55, ease: 'power2.inOut' }, t)
          .to(arrow, { scale: 0.82, duration: 0.1 }, t + 0.55) // nhặt
          .add(() => el.classList.add('is-lift'), t + 0.55)
          .to(el, { scale: 1.04, rotation: o.rotation * 0.4, duration: 0.15 }, t + 0.55)
          .to(el, { x: 0, y: 0, rotation: 0, duration: 0.65, ease: 'power3.inOut' }, t + 0.7) // kéo
          .to(c, { x: end.x, y: end.y, duration: 0.65, ease: 'power3.inOut' }, t + 0.7)
          .to(el, { scale: 1, duration: 0.35, ease: 'back.out(3)' }, t + 1.35) // thả: hít vào lưới
          .add(() => el.classList.remove('is-lift'), t + 1.35)
          .to(arrow, { scale: 1, duration: 0.15 }, t + 1.35)
          .to(slots[name], { opacity: 0, duration: 0.2 }, t + 1.35)
          .fromTo([gv, gh], { opacity: 0.9 }, { opacity: 0, duration: 0.6, ease: 'power2.in', immediateRender: false }, t + 1.35);
      });
      // khoá nét
      const T = 5.0;
      tl.to(grid, { opacity: 0, duration: 0.5 }, T)
        .to(af, { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }, T + 0.1)
        .to(af, { opacity: 0.3, duration: 0.06, repeat: 3, yoyo: true }, T + 0.55)
        .to(lock, { opacity: 1, duration: 0.3 }, T + 0.85)
        .to(curs.slice(0, 2), { opacity: 0, duration: 0.4, stagger: 0.1 }, T + 0.6);
      // Khách: tới cạnh nút Đặt lịch, để lại bong bóng
      const btn = center(P.btn);
      tl.to(curs[2], { x: btn.x - P.btn.offsetWidth * 0.2, y: btn.y + P.btn.offsetHeight * 0.6, duration: 0.7, ease: 'power2.inOut' }, T + 0.4)
        .to(bubble, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2.2)' }, T + 1.1);
      return tl;
    };

    let tl = null, ready = true;
    reset();
    const play = () => { if (!ready) return; ready = false; tl?.kill(); tl = build(); };
    const back = () => { tl?.kill(); tl = null; ready = true; reset(); };
    const st1 = ScrollTrigger.create({ trigger: view, start: 'top 72%', end: 'bottom 25%', onEnter: play, onEnterBack: play });
    const st2 = ScrollTrigger.create({ trigger: wb, start: 'top bottom', end: 'bottom top', onLeave: back, onLeaveBack: back });
    const rs = () => { if (ready) reset(); };
    addEventListener('resize', rs);
    return () => {
      removeEventListener('resize', rs); st1.kill(); st2.kill(); tl?.kill();
      extra.forEach((e) => e.remove());
      gsap.set([...Object.values(P), grid, af, lock, ...curs, bubble], { clearProps: 'all' });
    };
  });
  // giảm chuyển động: trang hiện hoàn chỉnh, khoá nét sẵn
  mm.add('(prefers-reduced-motion: reduce)', () => { gsap.set([af, lock], { opacity: 1 }); gsap.set(grid, { opacity: 0 }); return () => gsap.set([af, lock, grid], { clearProps: 'all' }); });
}
