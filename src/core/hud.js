// HUD máy ảnh: thông số đổi theo phần (cuộn số), timecode theo tiến độ cuộn, thước đo sáng, tên cảnh.
const FPS = 25;
const TOTAL = 60; // giây giả định cho cả trang

const els = {};
const current = {};

function roll(gsap, key, value) {
  const el = els[key];
  if (!el || current[key] === value) return;
  const first = current[key] === undefined;
  current[key] = value;
  if (first) { el.textContent = value; return; }
  const old = el.textContent;
  el.innerHTML = `<span class="roll"><span>${old}</span><span>${value}</span></span>`;
  const inner = el.querySelector('.roll');
  gsap.fromTo(inner.children, { yPercent: 0 }, {
    yPercent: -100, duration: 0.5, ease: 'power3.inOut',
    onComplete: () => { if (current[key] === value) el.textContent = value; },
  });
}

export function tc(seconds) {
  const s = Math.max(0, seconds);
  const f = Math.floor((s % 1) * FPS);
  const sec = Math.floor(s) % 60;
  const min = Math.floor(s / 60) % 60;
  const h = Math.floor(s / 3600);
  return [h, min, sec, f].map((n) => String(n).padStart(2, '0')).join(':');
}

export const hud = {
  setExposure(gsap, { iso, ss, f, mm }) {
    if (iso != null) roll(gsap, 'iso', `ISO ${iso}`);
    if (ss != null) roll(gsap, 'ss', ss);
    if (f != null) roll(gsap, 'f', `f/${f}`);
    if (mm != null) roll(gsap, 'mm', mm);
  },
  setScene(gsap, scene, name) {
    roll(gsap, 'scene', scene);
    roll(gsap, 'name', name);
  },
  raw(key, val) { current[key] = val; if (els[key]) els[key].textContent = val; },
  setMeter(p) { if (els.needle) els.needle.style.transform = `translateX(${p * els.meterW}px)`; },
  timecodeLocked: false,
  setTimecode(seconds) { if (els.tc) els.tc.textContent = tc(seconds); },
};

export function initHud(gsap, ScrollTrigger) {
  const root = document.querySelector('.hud');
  ['iso', 'ss', 'f', 'mm', 'tc', 'scene', 'name'].forEach((k) => { els[k] = root.querySelector(`[data-hud="${k}"]`); });
  els.needle = root.querySelector('.meter__needle');
  const meter = root.querySelector('.meter');
  const measure = () => { els.meterW = meter.offsetWidth - 2; };
  measure();
  window.addEventListener('resize', measure);

  // Mỗi phần có data-hud="ISO|tốc|khẩu|tiêu cự"
  document.querySelectorAll('[data-scene]').forEach((sec) => {
    const [iso, ss, f, mm] = (sec.dataset.hud || '').split('|');
    const apply = () => {
      if (!sec.hasAttribute('data-hud-custom')) hud.setExposure(gsap, { iso, ss, f, mm });
      hud.setScene(gsap, sec.dataset.scene, sec.dataset.name);
    };
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => self.isActive && apply(),
      onUpdate: (self) => hud.setMeter(self.progress),
    });
  });

  // timecode = tiến độ cuộn toàn trang × 60s
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => { if (!hud.timecodeLocked) hud.setTimecode(self.progress * TOTAL); },
  });

  gsap.set(root, { opacity: 1 });
}
