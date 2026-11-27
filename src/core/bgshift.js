// Nền đổi màu theo từng phần khi cuộn (chuyển mượt như dissolve trong dựng phim).
// Một bộ điều khiển duy nhất: tính màu theo vị trí cuộn rồi gán biến CSS trên :root → nền, chữ, vòng tròn đổi cùng lúc.
const LIGHT = { '--ink': '#2a2118', '--ink-2': '#5a4128', '--label': '#7f4a0e', '--paper-1': '#f4ebdc', '--glass': 'rgba(244,235,220,0.6)', '--line': 'rgba(42,33,24,0.12)', '--dark': 0 };
const DARK = { '--ink': '#f4ebdc', '--ink-2': '#cbb89c', '--label': '#e8a948', '--paper-1': '#1d1610', '--glass': 'rgba(29,22,16,0.6)', '--line': 'rgba(244,235,220,0.14)', '--dark': 1 };
const bg = (a, b, c) => ({ '--bg-1': a, '--bg-2': b, '--bg-3': c });

const CREAM = { ...bg('#f4ebdc', '#e6d6bd', '#cfb895'), ...LIGHT }; // màu mặc định
const WHITE = { ...bg('#ffffff', '#faf8f4', '#ede6da'), ...LIGHT }; // gradient trắng
const NIGHT = { ...bg('#2e2319', '#1d1610', '#120d08'), ...DARK }; // trầm tối kiểu phòng chiếu
// [phần, bảng màu, đoạn chuyển màu (mép trên phần mới đi từ … → … màn hình)]
const SCENES = [
  ['.about', NIGHT, ['top 100%', 'top 20%']], // Về Xuân Hào: nền tối như phòng dựng, chuyển dài cho mềm
  ['.finale', { ...bg('#1c150f', '#110c08', '#070504'), ...DARK }], // tối hơn để tập trung vào câu chuyện (ngay sau About, đúng thứ tự trên trang)
  ['.photo', CREAM], // giống Bảng giá
  ['.album', WHITE],
  ['.video', NIGHT],
  ['.fe', CREAM, ['top 55%', 'top 5%']], // đợi đọc xong phần Dịch vụ trên nền tối
  ['.podcast', NIGHT],
  ['.pricing', CREAM],
  ['.contact', CREAM],
];

// Cách đổi màu MƯỢT + NHẸ MÁY (như cross-dissolve trong dựng phim):
// • Nền: màu mới nằm ở lớp riêng (.backdrop__fade), mỗi khung hình chỉ đổi độ mờ lớp đó → card đồ hoạ lo, không vẽ lại cả trang.
//   (Trước đây đổi biến --bg-* mỗi khung hình → trình duyệt vẽ lại gradient toàn màn hình liên tục → giật.)
// • Màu chữ/viền (--ink…): chuyển dần theo vài nấc ở khúc giữa đoạn, không tính lại toàn trang mỗi khung hình.
const BG = ['--bg-1', '--bg-2', '--bg-3'];
const TEXT = ['--ink', '--ink-2', '--label', '--paper-1', '--glass', '--line', '--dark'];
const TEXT_STEPS = 8; // số nấc đổi màu chữ trong một đoạn chuyển
const grad = (p) => `radial-gradient(120% 90% at 50% 0%, ${p['--bg-1']} 0%, ${p['--bg-1']} 30%, ${p['--bg-2']} 62%, ${p['--bg-3']} 100%)`;
const pick = (p, keys) => Object.fromEntries(keys.map((k) => [k, p[k]]));

export function initBgShift(gsap, ScrollTrigger) {
  const root = document.documentElement;
  const set = (pal) => { for (const k in pal) root.style.setProperty(k, pal[k]); };
  set(CREAM);
  const backdrop = document.querySelector('.backdrop');
  const fade = document.createElement('div');
  fade.className = 'backdrop__fade';
  backdrop?.prepend(fade);

  let prev = CREAM;
  const steps = SCENES.map(([sel, to, [start, end] = ['top 85%', 'top 25%']]) => {
    const sec = document.querySelector(sel);
    const step = sec && { from: prev, to, mixText: gsap.utils.interpolate(pick(prev, TEXT), pick(to, TEXT)), st: ScrollTrigger.create({ trigger: sec, start, end }) };
    if (step) prev = to;
    return step;
  }).filter(Boolean);

  let base = null, fadeTo = null, op = -1, textKey = '', lastY = -1;
  const update = () => {
    const y = ScrollTrigger.isTouch ? scrollY : (window.__lenis?.scroll ?? scrollY);
    if (y === lastY) return; // đứng yên thì không tính lại
    lastY = y;
    let step = null, t = 1;
    for (const s of steps) {
      if (y <= s.st.start) break;
      step = s; t = y >= s.st.end ? 1 : (y - s.st.start) / (s.st.end - s.st.start);
    }
    // Nền: lớp dưới = màu cũ, lớp fade = màu mới mờ dần lên; qua hẳn thì đổi lớp dưới 1 lần
    const nBase = !step ? CREAM : t >= 1 ? step.to : step.from;
    if (nBase !== base) { base = nBase; set(pick(base, BG)); }
    if (step && t < 1 && fadeTo !== step.to) { fadeTo = step.to; fade.style.background = grad(fadeTo); }
    const nOp = step && t < 1 ? t : 0;
    if (nOp !== op) { op = nOp; fade.style.opacity = op; }
    // Chữ: chuyển trong khúc 20%→80% của đoạn, làm tròn theo nấc
    const tt = Math.round(Math.min(1, Math.max(0, (t - 0.2) / 0.6)) * TEXT_STEPS) / TEXT_STEPS;
    const k = step ? steps.indexOf(step) + ':' + tt : 'c';
    if (k !== textKey) { textKey = k; set(step ? step.mixText(tt) : pick(CREAM, TEXT)); }
  };
  gsap.ticker.add(update);
}
