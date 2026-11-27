// Khung ngắm 4 góc: MỘT phần tử cố định duy nhất, "bay" theo mục tiêu đang được chọn.
// Mục tiêu: phần tử có [data-vf] đang ở giữa màn hình, hoặc thẻ giá đang được rê chuột.
const state = { x: 0, y: 0, w: 100, h: 100, o: 0 };
let el, scrollTarget = null, hoverTarget = null, hidden = false;

export const viewfinder = {
  hover(t) { hoverTarget = t; },
  unhover(t) { if (hoverTarget === t) hoverTarget = null; },
  hide(v) { hidden = v; },
  get el() { return el; },
};

export function initViewfinder(gsap, ScrollTrigger) {
  el = document.querySelector('.viewfinder');
  const pad = 10;
  document.querySelectorAll('[data-vf]').forEach((t) => {
    ScrollTrigger.create({
      trigger: t, start: 'top 70%', end: 'bottom 30%',
      onToggle: (self) => {
        if (self.isActive) scrollTarget = t;
        else if (scrollTarget === t) scrollTarget = null;
      },
    });
  });
  // các phần ghim: giữ khung ngắm suốt thời gian ghim
  document.querySelectorAll('.plan[data-vf-hover]').forEach((p) => {
    p.addEventListener('mouseenter', () => viewfinder.hover(p));
    p.addEventListener('mouseleave', () => viewfinder.unhover(p));
  });

  gsap.ticker.add(() => {
    const t = hoverTarget || scrollTarget;
    let tx = state.x, ty = state.y, tw = state.w, th = state.h, to = 0;
    if (t && !hidden) {
      const r = t.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        // data-vf-pad: khoảng hở riêng; data-vf-thin: nét góc mảnh
        const pd = t.dataset.vfPad != null ? +t.dataset.vfPad : pad;
        tx = r.left - pd; ty = r.top - pd; tw = r.width + pd * 2; th = r.height + pd * 2; to = 1;
        el.style.setProperty('--vf-bw', t.hasAttribute('data-vf-thin') ? '1.25px' : '2px');
      }
    }
    const k = 0.16;
    // lần đầu xuất hiện: nhảy thẳng tới chỗ, không bay từ (0,0)
    if (state.o < 0.02 && to === 1) { state.x = tx; state.y = ty; state.w = tw * 1.15; state.h = th * 1.15; state.x -= tw * 0.075; state.y -= th * 0.075; }
    state.x += (tx - state.x) * k;
    state.y += (ty - state.y) * k;
    state.w += (tw - state.w) * k;
    state.h += (th - state.h) * k;
    state.o += (to - state.o) * 0.12;
    el.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
    el.style.width = `${state.w}px`;
    el.style.height = `${state.h}px`;
    el.style.opacity = state.o.toFixed(3);
    // góc chữ L tỉ lệ theo khung: khung nhỏ thì góc nhỏ
    const fixedC = (hoverTarget || scrollTarget)?.dataset.vfCorner;
    el.style.setProperty('--vf-c', fixedC ? `${fixedC}px` : `${Math.round(Math.max(14, Math.min(28, Math.min(state.w, state.h) * 0.08)))}px`);
  });
}
