// Front-end — "ống kính soi": vòng ống kính lướt trên ảnh chụp trang Portfolio, bên trong là âm bản phim + khung/nhãn code thật.
// • Chuột: ống kính đi theo con trỏ (trượt mềm). Cảm ứng: chạm/kéo ngang để đặt ống kính (cuộn dọc vẫn bình thường).
// • Không ai đụng: ống kính tự lượn. Chỉ chạy khi khung đang nhìn thấy; đứng yên thì không cập nhật.
// • Thẻ nào chứa tâm ống kính → khung đó "khoá nét" (cam) và thanh AF ở góc ghi tên thẻ.
export function initFrontend(gsap, ScrollTrigger, { reduced }) {
  const view = document.querySelector('.fx__view');
  if (!view) return;
  const lens = view.querySelector('.fx__lens');
  const ring = lens.querySelector('svg');
  const hud = view.querySelector('.fx__hud code');
  const boxes = [...view.querySelectorAll('.fx__box')].map((el) => {
    const s = el.style;
    return { el, tag: el.dataset.tag, l: parseFloat(s.left) / 100, t: parseFloat(s.top) / 100, w: parseFloat(s.width) / 100, h: parseFloat(s.height) / 100 };
  });

  let W = 0, H = 0, R = 0;
  const size = () => {
    W = view.clientWidth; H = view.clientHeight;
    R = Math.round(W * (W < 600 ? 0.21 : 0.13));
    view.style.setProperty('--r', R + 'px');
    last.x = -1; // vẽ lại
  };
  const pos = { x: 0.62, y: 0.34 }, target = { x: 0.62, y: 0.34 }, last = { x: -1, y: -1 };
  let cur = null;
  const draw = () => {
    if (Math.abs(pos.x - last.x) < 0.0005 && Math.abs(pos.y - last.y) < 0.0005) return;
    last.x = pos.x; last.y = pos.y;
    const x = pos.x * W, y = pos.y * H;
    view.style.setProperty('--lx', x + 'px');
    view.style.setProperty('--ly', y + 'px');
    lens.style.transform = `translate(${x - R}px, ${y - R}px)`;
    ring.style.transform = `rotate(${pos.x * 300}deg)`; // xoay như vòng lấy nét
    let best = null, area = Infinity;
    for (const b of boxes) {
      if (pos.x >= b.l && pos.x <= b.l + b.w && pos.y >= b.t && pos.y <= b.t + b.h && b.w * b.h < area) { best = b; area = b.w * b.h; }
    }
    if (best !== cur) {
      cur?.el.classList.remove('is-af');
      best?.el.classList.add('is-af');
      cur = best;
      hud.textContent = best ? best.tag : '<body>';
    }
  };
  size();
  addEventListener('resize', size);

  let active = false, user = false, t0 = performance.now();
  // điểm lượn tự động: đi qua tiêu đề, khuôn mặt (AF eye), menu, nút Đặt lịch
  const tick = () => {
    if (!active) return;
    if (!user && !reduced) {
      const t = (performance.now() - t0) / 1000;
      target.x = 0.5 + 0.34 * Math.sin(t * 0.42);
      target.y = 0.42 + 0.33 * Math.sin(t * 0.71 + 1.2);
    }
    const k = user ? 0.2 : 0.08;
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    draw();
  };
  gsap.ticker.add(tick);
  ScrollTrigger.create({ trigger: view, start: 'top bottom', end: 'bottom top', onToggle: (s) => { active = s.isActive; if (active) size(); } });

  const aim = (e) => {
    const r = view.getBoundingClientRect();
    target.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    target.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
  };
  let down = false;
  view.addEventListener('pointerdown', (e) => { user = true; down = true; aim(e); });
  view.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || down) { user = true; aim(e); } });
  const up = () => { down = false; };
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);
  view.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { user = false; t0 = performance.now() - 2000; } });
}
