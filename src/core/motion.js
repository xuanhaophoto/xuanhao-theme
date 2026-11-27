// Chuyển động chuẩn: opacity 0→1, blur 8→0, trượt lên 20px, power2.out 0.6s
export const REVEAL_FROM = { opacity: 0, filter: 'blur(8px)', y: 20 };
export const REVEAL_TO = { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.6, ease: 'power2.out' };

export function initReveals(gsap, SplitText, ScrollTrigger) {
  document.querySelectorAll('.reveal').forEach((el) => {
    // tiếng Nhật: không tách dòng theo dấu cách được → hiện cả khối
    if (document.documentElement.lang === 'ja') return gsap.from(el, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    const split = SplitText.create(el, { type: 'lines', mask: 'lines', autoSplit: true, aria: 'none',
      onSplit: (self) => {
        // khung che từng dòng (mask) cắt mất dấu tiếng Việt phía trên và chân chữ g, y, p phía dưới
        // → nới khung ra trên/dưới rồi bù margin âm để bố cục không đổi
        (self.masks || self.lines.map((l) => l.parentElement)).forEach((m) => { m.style.padding = '0.16em 0 0.22em'; m.style.margin = '-0.16em 0 -0.22em'; });
        return gsap.from(self.lines, { ...REVEAL_FROM, ...REVEAL_TO, stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
      } });
    return split;
  });
  // khối có data-rise: trượt lên + hiện dần khi cuộn tới; data-rise="children" thì từng phần tử con lần lượt
  document.querySelectorAll('[data-rise]').forEach((el) => {
    const items = el.dataset.rise === 'children' ? [...el.children] : [el];
    gsap.from(items, { y: 36, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' } });
  });
  document.querySelectorAll('.sec-head .label, .sec-head .sec-icon').forEach((el) => {
    gsap.from(el, { ...REVEAL_FROM, ...REVEAL_TO, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

// Đếm số từ 0, kết thúc bằng nhịp "bật"
export function countUp(gsap, el, { format = (v) => String(Math.round(v)), duration = 1.6 } = {}) {
  const target = parseFloat(el.dataset.count ?? el.dataset.price);
  const o = { v: 0 };
  el.textContent = format(0);
  el.classList.add('is-counting'); // CSS có thể dùng chữ số rộng đều khi đang chạy
  return gsap.timeline({ onComplete: () => el.classList.remove('is-counting') })
    .to(o, { v: target, duration, ease: 'power3.out', onUpdate: () => { el.textContent = format(o.v); } })
    .fromTo(el, { scale: 1 }, { scale: 1.12, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out', transformOrigin: '50% 80%' });
}

// Cuộn theo bước (dùng cho phần ghim): lăn 1 nấc → trượt tới bước kế theo hướng cuộn; cuộn nhanh thì lướt qua.
// points: các mốc 0..1 của phần ghim. Lệch dưới eps (vừa chạm vào) thì giữ bước hiện tại, không nhảy cóc.
export const stepSnap = (points, eps = 0.02) => ({
  snapTo: (p, self) => {
    const L = [...points].sort((a, b) => a - b);
    if (self.direction > 0) return L.find((v) => v >= p - eps) ?? L[L.length - 1];
    return [...L].reverse().find((v) => v <= p + eps) ?? L[0];
  },
  duration: { min: 0.35, max: 0.7 }, delay: 0.04, ease: 'power2.inOut', inertia: false,
});
