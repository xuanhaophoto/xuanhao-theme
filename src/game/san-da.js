// Game "Săn đá" bản A (5.12): giữ cho khung ngắm nở ra, thả để chụp mọi viên trong khung; 3 viên cùng màu thì nổ dây chuyền; đầy thanh thì "Bùng sáng".
// Đá thoi + màu dùng chung với web (core/xtal3d.js, core/gemcolors.js). Gọi mountSanDa(phần tử) là chạy, CSS tự chèn.
import { createGems } from './gemgl.js';
import { GEMS } from '../core/gemcolors.js';

const ZALO = 'https://zalo.me/0772529177';
const SMOKE_PAL = { ramp: 1, d: [12, 11, 16], m: [56, 54, 64], l: [130, 128, 138], a: [72, 68, 82], g: '110,108,120', q: ['60,58,70', '90,88,100', '70,66,80'], t: ['150,148,160', '110,108,120', '90,88,100', '180,178,186'] };
// 8 màu thường (mỗi màu một dáng cho dễ phân biệt) · đặc biệt: vàng (thêm giây) · khói (hỏng phát) · trắng (nổ vùng) · đen (hố hút) · cầu vồng (phóng sét)
const PALS = [...['quick', 'blend', 'face', 'skin', 'makeup', 'color', 'curve', 'collage', 'light'].map((k) => GEMS[k]), SMOKE_PAL, GEMS.detail, GEMS.crop, GEMS.quick];
const SHAPE = ['thoi', 'nhon', 'lang', 'nuoc', 'thoi', 'nhon', 'lang', 'nuoc', 'nhon', 'thoi', 'nuoc', 'nuoc', 'thoi'];
const NC = 8, GOLD = 8, SMOKE = 9, FLASH = 10, HOLE = 11, BOW = 12, PX = 160, FR = 36; // PX, FR chỉ dùng cho đá phẳng khi máy không có WebGL
const SIZES = [0.74, 1, 1.45]; // nhỏ · vừa · to (viên to tính gấp đôi)
const val = (s) => (s.size === 2 ? 2 : 1);
const DUR = 60000, GROW = 1700, OVER = 650; // khung nở hết cỡ sau GROW ms, giữ thêm OVER ms là rung tay
const FEVER_NEED = 24, FEVER_MS = 6000, LINK = 110, BONUS_MAX = 18000; // tổng giây thưởng tối đa một ván
// 3 đợt, mỗi đợt 20 giây
const WAVES = [
  { name: 'Nắng sớm', n: 0, smoke: 2, drift: 26, cols: [0, 1, 2, 3, 4, 5] },
  { name: 'Giờ vàng', n: 2, smoke: 3, drift: 46, cols: [1, 4, 5, 6, 7, 0, 2] },
  { name: 'Đêm sao', n: 4, smoke: 4, drift: 68, cols: [0, 1, 2, 3, 4, 5, 6, 7] },
];
const RANKS = [[0, 'Thợ ảnh tập sự'], [25000, 'Tay máy vững'], [80000, 'Thợ săn ánh sáng'], [180000, 'Bậc thầy khoảnh khắc']];

const CSS = `
.sd{position:fixed;inset:0;z-index:50;overflow:hidden;background:#0b0716;color:#f4ebdc;font-family:'Manrope Variable',sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}
.sd *{box-sizing:border-box;margin:0;padding:0}
.sd canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:none}
.sd .num{font-family:'Geist Mono','Manrope Variable',monospace;font-variant-numeric:tabular-nums}
.sd-hud{position:absolute;top:max(8px,env(safe-area-inset-top));left:8px;right:8px;display:flex;align-items:center;justify-content:space-between;gap:12px;pointer-events:none;opacity:0;transition:opacity .4s}
.sd-hud.on{opacity:1}
.sd-box{min-width:88px;padding:8px 12px;border-radius:14px;background:rgba(20,12,36,.72);border:1px solid rgba(244,235,220,.12);white-space:nowrap}
.sd-box.r{text-align:right}
.sd-box small{display:block;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,235,220,.6)}
.sd-box b{font-size:22px;font-weight:600;line-height:1.2}
.sd-box em{font-style:normal;font-size:13px;margin-left:6px;color:#ffd27a}
.sd-time{flex:1;max-width:380px}
.sd-bar{height:6px;border-radius:6px;background:rgba(244,235,220,.14);overflow:hidden}
.sd-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#9e6bff,#ff9ee6,#aad6ff);transform-origin:left center}
.sd-bar.hot i{background:linear-gradient(90deg,#ff5a7a,#ffb36b)}
.sd-tl{display:flex;justify-content:center;gap:10px;font-size:12px;margin-top:5px;color:rgba(244,235,220,.75);white-space:nowrap}
.sd-tl span{font-family:'Manrope Variable',sans-serif;font-weight:600;color:rgba(244,235,220,.55)}
.sd-fever{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 62px);left:50%;translate:-50% 0;width:min(320px,70%);text-align:center;pointer-events:none;opacity:0;transition:opacity .3s;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,235,220,.65);white-space:nowrap}
.sd-fever.on{opacity:1}
.sd-fever .sd-bar{margin-bottom:5px}
.sd-fever i{background:linear-gradient(90deg,#ffd27a,#ff9ee6)}
.sd-fever.hot{color:#ffd27a}
.sd-ctl{position:absolute;bottom:max(8px,env(safe-area-inset-bottom));z-index:5;white-space:nowrap;padding:8px 14px;border-radius:999px;border:1px solid rgba(244,235,220,.18);background:rgba(20,12,36,.55);color:#f4ebdc;font:600 12px 'Manrope Variable',sans-serif;cursor:pointer}
.sd-ctl.mute{right:8px}.sd-ctl.pause{left:8px;opacity:0;pointer-events:none;transition:opacity .3s}
.sd-ctl.pause.on{opacity:1;pointer-events:auto}
.sd-panel{position:absolute;inset:0;z-index:4;display:flex;padding:24px;background:rgba(11,7,22,.55);transition:opacity .35s;overflow:auto}
.sd-panel.off{opacity:0;pointer-events:none}
.sd-card{margin:auto;width:min(440px,100%);text-align:center;padding:28px 24px;border-radius:24px;background:rgba(22,14,40,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(244,235,220,.14);box-shadow:0 0 60px rgba(158,107,255,.25)}
.sd-tag{font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:rgba(244,235,220,.55)}
.sd h1{font-size:clamp(40px,10vw,60px);font-weight:800;letter-spacing:-.02em;line-height:1.05;margin:6px 0 10px;background:linear-gradient(90deg,#ffd27a,#ff9ee6 45%,#b89bff);-webkit-background-clip:text;background-clip:text;color:transparent}
.sd-lead{font-size:15px;line-height:1.55;color:rgba(244,235,220,.85)}
.sd-rules{list-style:none;display:grid;gap:10px;margin:20px 0 24px;text-align:left;font-size:14px;line-height:1.5;color:rgba(244,235,220,.85)}
.sd-rules li{display:flex;gap:10px;align-items:flex-start}
.sd-rules i{flex:none;width:22px;height:22px;margin-top:1px;border-radius:6px;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:800;background:rgba(244,235,220,.1);color:#ffd27a}
.sd-btns{display:flex;flex-direction:column;align-items:center;gap:12px}
.sd-btn{display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding:14px 34px;border-radius:999px;border:0;font:800 16px 'Manrope Variable',sans-serif;color:#1a0f2e;background:linear-gradient(90deg,#ffd27a,#ff9ee6,#b89bff);cursor:pointer;box-shadow:0 0 32px rgba(255,158,230,.35);transition:transform .15s;text-decoration:none}
.sd-btn:active{transform:scale(.96)}
.sd-btn.ghost{padding:11px 22px;font-size:14px;font-weight:700;color:#f4ebdc;background:rgba(244,235,220,.06);border:1px solid rgba(244,235,220,.22);box-shadow:none}
.sd-load .sd-bar{max-width:240px;margin:16px auto 0}
.sd-big{font-size:56px;font-weight:600;line-height:1.1;margin:4px 0}
.sd-rank{font-size:18px;font-weight:800;margin-top:2px;background:linear-gradient(90deg,#ffd27a,#ff9ee6);-webkit-background-clip:text;background-clip:text;color:transparent}
.sd-best{font-size:14px;margin-top:4px;color:rgba(244,235,220,.7)}
.sd-best.new{color:#ffd27a;font-weight:700}
.sd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:20px 0 24px}
.sd-stats div{padding:10px 4px;border-radius:12px;background:rgba(244,235,220,.06)}
.sd-stats b{display:block;font-size:20px;font-weight:600}
.sd-stats span{font-size:11px;white-space:nowrap;color:rgba(244,235,220,.65)}
.sd-cta{font-size:13px;line-height:1.5;color:rgba(244,235,220,.7);margin-bottom:4px}
`;

const HTML = `
<canvas></canvas>
<div class="sd-hud">
  <div class="sd-box"><small>Điểm</small><b class="num" data-k="score">0</b></div>
  <div class="sd-time"><div class="sd-bar" data-k="tbar"><i data-k="bar"></i></div><div class="sd-tl"><b class="num" data-k="tl">60</b><span data-k="wave"></span></div></div>
  <div class="sd-box r"><small>Combo</small><b class="num" data-k="combo">0</b><em class="num" data-k="mult"></em></div>
</div>
<div class="sd-fever" data-k="fever"><div class="sd-bar"><i data-k="fbar" style="transform:scaleX(0)"></i></div><span data-k="ftext">Bùng sáng</span></div>
<button class="sd-ctl pause" data-k="pause">Tạm dừng</button>
<button class="sd-ctl mute" data-k="mute"></button>

<div class="sd-panel sd-load" data-p="load"><div class="sd-card">
  <div class="sd-tag">Chờ em chút nha</div>
  <p class="sd-lead" style="margin-top:10px">Đang mài đá <span class="num" data-k="lp">0%</span></p>
  <div class="sd-bar"><i data-k="lbar" style="transform:scaleX(0)"></i></div>
</div></div>

<div class="sd-panel off" data-p="menu"><div class="sd-card">
  <div class="sd-tag">Trò chơi của Xuân Hào</div>
  <h1>Săn đá</h1>
  <p class="sd-lead">60 giây. Gom càng nhiều đá trong một khung ngắm, điểm càng nổ to.</p>
  <ul class="sd-rules">
    <li><i>1</i><span>Giữ chuột hoặc ngón tay: khung nở dần. Thả ra là chụp hết đá trong khung.</span></li>
    <li><i>2</i><span>3 viên cùng màu trở lên thì nổ dây chuyền sang viên bên cạnh.</span></li>
    <li><i>3</i><span>Đừng để đá khói xám lọt vào khung, và đừng giữ quá lâu.</span></li>
    <li><i>4</i><span>Viên to tính gấp đôi. Đá trắng nổ vùng, đá đen hút cả đám, đá cầu vồng phóng sét, đá vàng thêm giây.</span></li>
  </ul>
  <div class="sd-btns"><button class="sd-btn" data-k="go">Bắt đầu</button></div>
</div></div>

<div class="sd-panel off" data-p="pause"><div class="sd-card">
  <div class="sd-tag">Tạm dừng</div>
  <p class="sd-lead" style="margin:12px 0 22px">Đá vẫn đứng yên chờ anh chị.</p>
  <div class="sd-btns"><button class="sd-btn" data-k="resume">Chơi tiếp</button><button class="sd-btn ghost" data-k="quit">Về màn đầu</button></div>
</div></div>

<div class="sd-panel off" data-p="over"><div class="sd-card">
  <div class="sd-tag">Hết giờ</div>
  <div class="sd-big num" data-k="fScore">0</div>
  <div class="sd-rank" data-k="fRank"></div>
  <div class="sd-best" data-k="fBest"></div>
  <div class="sd-stats">
    <div><b class="num" data-k="sShot">0</b><span>Phát to nhất</span></div>
    <div><b class="num" data-k="sChain">0</b><span>Nổ dây chuyền</span></div>
    <div><b class="num" data-k="sFever">0</b><span>Lần bùng sáng</span></div>
    <div><b class="num" data-k="sCombo">0</b><span>Combo dài nhất</span></div>
    <div><b class="num" data-k="sGems">0</b><span>Đá đã gom</span></div>
    <div><b class="num" data-k="sFail">0</b><span>Phát hỏng</span></div>
  </div>
  <div class="sd-btns">
    <button class="sd-btn" data-k="again">Chơi lại</button>
    <p class="sd-cta">Ngoài đời, Xuân Hào cũng săn khoảnh khắc như vậy.</p>
    <a class="sd-btn ghost" href="${ZALO}" target="_blank" rel="noopener">Đặt lịch chụp qua Zalo</a>
  </div>
</div></div>
`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rgb = (s, a) => `rgba(${s},${a})`;
const fmt = (n) => n.toLocaleString('vi-VN');

// ---------- đá: vẽ trước mỗi màu một dải 36 khung xoay đủ vòng ----------
function flatSheet(pal) { // máy không có WebGL: viên thoi phẳng tô chuyển màu
  const sheet = document.createElement('canvas'); sheet.width = PX * FR; sheet.height = PX;
  const sg = sheet.getContext('2d'), c = (a) => `rgb(${a})`;
  for (let f = 0; f < FR; f++) {
    const w = PX * (0.12 + 0.2 * Math.abs(Math.cos((f / FR) * Math.PI * 2))), cx = f * PX + PX / 2;
    const gr = sg.createLinearGradient(cx - w, 0, cx + w, PX); gr.addColorStop(0, c(pal.l)); gr.addColorStop(0.5, c(pal.m)); gr.addColorStop(1, c(pal.d));
    sg.fillStyle = gr; sg.beginPath(); sg.moveTo(cx, PX * 0.04); sg.lineTo(cx + w, PX / 2); sg.lineTo(cx, PX * 0.96); sg.lineTo(cx - w, PX / 2); sg.fill();
  }
  return sheet;
}
// ---------- âm thanh tự tổng hợp (GĐ2 thay bằng SFX thật) ----------
function makeAudio(isMuted) {
  let AC = null, NOISE = null;
  const ok = () => AC && !isMuted();
  const env = (node, t0, peak, len) => { const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); node.connect(g); g.connect(AC.destination); };
  const noise = (t0, freq, q, peak, len, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = NOISE; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); env(f, t0, peak, len); s.start(t0); s.stop(t0 + len + 0.02); };
  const tone = (t0, freq, peak, len, type = 'sine', to) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + len); env(o, t0, peak, len); o.start(t0); o.stop(t0 + len + 0.02); };
  const note = (n) => 880 * Math.pow(2, (Math.floor(n / 5) * 12 + [0, 2, 4, 7, 9][n % 5]) / 12);
  return {
    wake() {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); NOISE = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (AC.state === 'suspended') AC.resume();
    },
    shutter() { if (!ok()) return; const t = AC.currentTime; noise(t, 3200, 1.2, 0.5, 0.035); tone(t, 150, 0.25, 0.05, 'sine', 70); noise(t + 0.06, 2400, 1.2, 0.35, 0.03); },
    chime(n, perf) { if (!ok()) return; const t = AC.currentTime + 0.02, f = note(Math.min(n, 14)); tone(t, f, perf ? 0.16 : 0.1, 0.6, 'triangle'); tone(t, f * 2.01, perf ? 0.07 : 0.04, 0.4); if (perf) tone(t + 0.06, f * 1.5, 0.06, 0.5); noise(t, 7000, 0.8, 0.08, 0.25, 'highpass'); },
    gold() { if (!ok()) return; const t = AC.currentTime + 0.02; [0, 4, 7, 12].forEach((k, i) => tone(t + i * 0.07, 660 * Math.pow(2, k / 12), 0.12, 0.7, 'triangle')); noise(t, 8000, 0.7, 0.12, 0.5, 'highpass'); },
    fanfare() { if (!ok()) return; const t = AC.currentTime + 0.05; [0, 4, 7].forEach((k) => tone(t, 523 * Math.pow(2, k / 12), 0.09, 0.9, 'triangle')); },
    thud() { if (!ok()) return; const t = AC.currentTime; tone(t, 110, 0.4, 0.25, 'sine', 45); noise(t, 400, 0.7, 0.2, 0.2, 'lowpass'); },
    count(n) { if (!ok()) return; tone(AC.currentTime, note(Math.min(n - 1, 14)) * 0.75, 0.07, 0.12, 'triangle'); },
    pop(n) { if (!ok()) return; const t = AC.currentTime; tone(t, note(Math.min(n, 16)), 0.09, 0.22, 'triangle'); noise(t, 5200, 0.8, 0.09, 0.12, 'highpass'); },
    boom(k) { if (!ok()) return; const t = AC.currentTime; tone(t, 130, 0.3, 0.3, 'sine', 40); noise(t, 900, 0.5, Math.min(0.4, 0.1 + k * 0.03), 0.35, 'lowpass'); },
    zap() { if (!ok()) return; const t = AC.currentTime; for (let i = 0; i < 5; i++) { tone(t + i * 0.05, 1800 - i * 220, 0.08, 0.08, 'sawtooth', 300); noise(t + i * 0.05, 6000, 2, 0.12, 0.05); } },
    suck() { if (!ok()) return; const t = AC.currentTime; tone(t, 520, 0.2, 0.42, 'sine', 50); noise(t, 600, 1, 0.12, 0.4); tone(t + 0.4, 90, 0.4, 0.35, 'sine', 35); },
    tick(hi) { if (!ok()) return; tone(AC.currentTime, hi ? 1760 : 1320, 0.08, 0.06); },
  };
}

export function mountSanDa(root) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  root.classList.add('sd'); root.innerHTML = HTML;
  const q = (k) => root.querySelector(`[data-k="${k}"]`), panels = [...root.querySelectorAll('[data-p]')];
  const show = (name) => panels.forEach((p) => p.classList.toggle('off', p.dataset.p !== name));
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), aur = document.createElement('canvas'), ag = aur.getContext('2d');
  const el = Object.fromEntries(['score', 'combo', 'mult', 'bar', 'tbar', 'tl', 'wave', 'fever', 'fbar', 'ftext'].map((k) => [k, q(k)]));
  const hud = root.querySelector('.sd-hud'), pauseBtn = q('pause'), muteBtn = q('mute');

  let muted = localStorage.getItem('sanDaMute') === '1';
  const SFX = makeAudio(() => muted);
  let W = 0, H = 0, DPR = 1, gt = 0, last = performance.now();
  const GEM3D = createGems(), SHEETS = GEM3D ? null : PALS.map(flatSheet);
  const fpsEl = /[?&]fps/.test(location.search) ? root.appendChild(Object.assign(document.createElement('div'), { style: 'position:absolute;left:8px;bottom:48px;font:600 12px monospace;color:#ffd27a;pointer-events:none' })) : null;
  let fpsN = 0, fpsT = 0, fpsWorst = 0;
  const mouse = { x: -999, y: -999, type: 'mouse', on: false };
  const S = { mode: 'load', paused: false, hold: null, stones: [], shards: [], rings: [], bolts: [], comets: [], sparks: [], holes: [], texts: [], queue: [], banner: null, flash: 0, shake: 0, theme: 0, fever: 0, feverEnd: 0, cool: 0 };
  const STARS = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.4 + Math.random() * 1.1, ph: Math.random() * 6.3 }));
  const AUR = [0, 1, 2].map((i) => PALS[0].q[i].split(',').map(Number));

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    GEM3D?.resize(cv.width, cv.height);
    aur.width = Math.max(8, Math.ceil(W / 8)); aur.height = Math.max(8, Math.ceil(H / 8));
  }
  addEventListener('resize', resize); resize();

  // ---------- đá ----------
  const base = () => clamp(Math.min(W, H) * 0.05, 22, 36);
  const waveAt = () => (S.mode !== 'play' ? 0 : Math.min(2, Math.floor((gt - S.start) / 20000)));
  const fevering = () => S.mode === 'play' && gt < S.feverEnd;
  const live = () => S.stones.filter((s) => s.state === 'live');

  const area = () => W * Math.max(200, H - 170);
  const crowd = () => Math.round(clamp(area() / (base() * base() * 26), 16, 30)) + WAVES[waveAt()].n; // số viên trên màn theo cỡ màn
  // cộng giây thưởng, có trần để ván không kéo dài mãi
  function addTime(ms) {
    const real = Math.max(0, Math.min(ms, BONUS_MAX - S.bonus));
    S.bonus += real; S.end += real; return real;
  }
  function spawn(kind) {
    const roll = Math.random(), size = kind === 'smoke' ? 1 : kind ? (kind === 'gold' ? 1 : 2) : roll < 0.26 ? 0 : roll < 0.88 ? 1 : 2;
    const r = base() * SIZES[size] * (0.94 + Math.random() * 0.14) * (size === 2 && kind ? 0.85 : 1), top = 118 + r, bottom = H - 56 - r;
    let x = 0, y = 0, ok = false;
    for (let k = 0; k < 20 && !ok; k++) {
      x = r + Math.random() * Math.max(0, W - 2 * r); y = top + Math.random() * Math.max(0, bottom - top);
      ok = live().every((s) => Math.hypot(s.x - x, s.y - y) > (s.r + r) * 1.15) && !(S.hold && Math.hypot(S.hold.x - x, S.hold.y - y) < frameSide() * 0.75);
    }
    if (!ok) return false;
    const W0 = WAVES[waveAt()], a = Math.random() * Math.PI * 2, v = W0.drift * (0.5 + Math.random() * 0.7) * (kind === 'gold' ? 2.2 : 1);
    // màu hay đi thành cụm: phần lớn lấy theo viên gần nhất, để có cái mà gom
    const cols = W0.cols;
    let pi = cols[Math.floor(Math.random() * cols.length)];
    const near = live().filter((s) => cols.includes(s.pi)).sort((m, n) => Math.hypot(m.x - x, m.y - y) - Math.hypot(n.x - x, n.y - y))[0];
    const have = Array(NC).fill(0); for (const s of live()) if (s.pi < NC) have[s.pi]++;
    const cap = Math.ceil(crowd() * 0.3); // chặn một màu lấn át cả màn
    if (near && Math.random() < 0.66) pi = near.pi;
    if (have[pi] >= cap) pi = cols.reduce((m, c) => (have[c] < have[m] ? c : m), cols[0]);
    if (kind) pi = { gold: GOLD, smoke: SMOKE, flash: FLASH, hole: HOLE, bow: BOW }[kind];
    S.stones.push({ x, y, r, size, w: (0.5 + Math.random() * 0.7) * (size === 2 ? 0.65 : size ? 1 : 1.3), a0: Math.random() * 6.28, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, pi, born: gt, dir: Math.random() < 0.5 ? -1 : 1, f0: Math.random() * FR, ph: Math.random() * 6.3, state: 'live' });
    return true;
  }
  function refill() {
    const W0 = WAVES[waveAt()], now = live(), fever = fevering();
    if (now.length >= crowd() + (fever ? 6 : 0)) return;
    const smokes = now.filter((s) => s.pi === SMOKE).length, roll = Math.random();
    if (!fever && smokes < W0.smoke && (S.mode === 'play' ? roll < 0.35 : false)) spawn('smoke');
    else {
      const pick = S.mode !== 'play' ? null : roll > 0.978 ? ['gold', GOLD] : roll > 0.952 ? ['flash', FLASH] : roll > 0.934 ? ['hole', HOLE] : roll > 0.916 ? ['bow', BOW] : null;
      pick && !now.some((s) => s.pi === pick[1]) ? spawn(pick[0]) : spawn();
    }
  }

  const text = (x, y, big, small, col, size = 24) => S.texts.push({ x: clamp(x, 90, Math.max(90, W - 90)), y: Math.max(140, y), big, small, col, size, born: gt });
  const banner = (big, small, col = '244,235,220', len = 1300) => { S.banner = { big, small, col, born: gt, len }; };
  function burst(s, pal, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 260) * power;
      S.shards.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, sz: 3 + Math.random() * 7, col: pal.t[i % 4], born: gt, life: 500 + Math.random() * 500 });
    }
    if (S.shards.length > 520) S.shards.splice(0, S.shards.length - 520);
    S.rings.push({ x: s.x, y: s.y, r0: s.r, col: pal.g, born: gt });
  }

  // ---------- khung ngắm ----------
  const held = () => (S.hold ? gt - S.hold.t0 : 0);
  const growMs = () => (fevering() ? GROW * 0.55 : GROW);
  const frameSide = () => {
    const k = clamp(held() / growMs(), 0, 1), min = base() * 2.4, max = Math.min(Math.min(W, H) * 0.7, Math.max(base() * 6, Math.sqrt(area() * 0.26)));
    return min + (max - min) * k;
  };
  const inFrame = () => { const h = frameSide() / 2; return live().filter((s) => Math.abs(s.x - S.hold.x) <= h && Math.abs(s.y - S.hold.y) <= h); };
  const comboMult = (c) => Math.min(4, 1 + Math.floor(c / 2) * 0.5);
  function shotValue(list) { // điểm của phát này nếu thả ngay
    const gems = list.filter((s) => s.pi !== SMOKE), n = gems.reduce((a, s) => a + val(s), 0), count = Array(NC).fill(0);
    for (const s of gems) if (s.pi < NC) count[s.pi] += val(s);
    const same = Math.max(0, ...count), color = count.indexOf(same);
    const bonus = same >= 3 ? (same === n ? 3 : 2) : 1;
    return { n, same, color, bonus, smoke: list.length > gems.length, pts: Math.round(10 * n * n * bonus * comboMult(S.combo) * (fevering() ? 2 : 1)) };
  }

  function press(x, y) {
    SFX.wake();
    if (S.mode !== 'play' || gt < S.cool) return false;
    S.hold = { x, y, t0: gt, n: 0, bad: false };
    return true;
  }
  function fail(why, small) {
    const h = S.hold; S.hold = null; S.cool = gt + 450;
    S.combo = 0; S.nFail++; S.shake = 14; S.fever = Math.max(0, S.fever - 6); SFX.thud();
    text(h.x, h.y, why, small, '255,130,140', 28);
  }
  function release() {
    const h = S.hold;
    if (!h) return;
    h.x = mouse.on ? mouse.x : h.x; h.y = mouse.on ? mouse.y : h.y;
    const list = inFrame(), v = shotValue(list), side = frameSide();
    SFX.shutter();
    if (v.smoke) { for (const s of list) if (s.pi === SMOKE) { s.state = 'dead'; burst(s, PALS[SMOKE], 18, 0.9); } fail('Dính khói!', 'mất combo'); return; }
    S.hold = null; S.cool = gt + 220;
    if (!v.n) { S.combo = 0; text(h.x, h.y, '', 'trượt rồi', '244,235,220'); return; }
    S.shot = { chain: 0, extra: 0, x: h.x, y: h.y };
    v.n >= 3 ? S.combo++ : (S.combo = 0); S.maxCombo = Math.max(S.maxCombo, S.combo);
    S.score += v.pts; S.maxShot = Math.max(S.maxShot, v.n);
    S.flash = Math.min(1, 0.3 + v.n * 0.1); S.shake = Math.min(12, v.n * 1.6);
    S.rings.push({ x: h.x, y: h.y, r0: side * 0.35, col: '255,244,224', born: gt });
    const praise = v.n >= 8 ? 'Không tưởng!' : v.n >= 6 ? 'Quá đỉnh!' : v.n >= 4 ? 'Đã tay!' : v.n >= 3 ? 'Đẹp!' : '';
    text(h.x, h.y - 10, '+' + fmt(v.pts), praise && (v.bonus > 1 ? `${praise} cùng màu ×${v.bonus}` : praise), v.n >= 4 ? '255,214,122' : '244,235,220', Math.min(46, 22 + v.n * 3));
    if (v.n >= 6 && addTime(1500)) text(h.x, h.y + 44, '', '+1,5 giây', '170,214,255');
    if (v.n >= 4) for (const s of list) comet(s.x, s.y, 26, 30, PALS[s.pi === BOW ? 0 : s.pi]);
    list.forEach((s, i) => take(s, i * 45, v.same >= 3 && s.pi === v.color, 0));
  }
  // lấy một viên: chờ tới lượt rồi mới nổ, để thấy nổ lan lần lượt
  function take(s, delay, blast, depth) {
    s.state = 'armed'; s.kind = s.pi;
    S.queue.push({ s, at: gt + delay, blast, depth, shot: S.shot });
  }
  const comet = (x, y, tx, ty, pal) => { if (S.comets.length < 40) S.comets.push({ x, y, tx, ty, bx: x + (Math.random() - 0.5) * 220, by: y - 60 - Math.random() * 120, col: pal.g, born: gt, life: 520 + Math.random() * 220 }); };
  const spark = (x, y, r, col, life = 420) => { if (S.sparks.length < 90) S.sparks.push({ x, y, r, col, born: gt, life }); };
  function explode({ s, blast, depth, shot }) {
    s.state = 'dead';
    if (s.pi === BOW) s.pi = 0;
    const kind = s.kind ?? s.pi, pal = PALS[s.pi], flash = kind === FLASH;
    S.theme = s.pi === SMOKE ? S.theme : s.pi; S.nGems++;
    burst(s, pal, flash ? 34 : s.size === 2 ? 30 : blast || depth ? 20 : s.size ? 14 : 9, flash ? 1.5 : s.size === 2 ? 1.35 : blast ? 1.15 : 0.85);
    spark(s.x, s.y, s.r * (s.size === 2 ? 2.6 : 1.7), pal.g);
    for (let i = 0; i < (s.size === 2 ? 5 : blast ? 2 : 0); i++) spark(s.x + (Math.random() - 0.5) * s.r * 4, s.y + (Math.random() - 0.5) * s.r * 4, s.r * (0.4 + Math.random() * 0.5), pal.t[i % 4], 300 + Math.random() * 400);
    SFX.pop(shot.chain + 1);
    if (s.pi === GOLD) { const got = addTime(3000); text(s.x, s.y - 20, 'Đá vàng!', got ? '+' + Math.round(got / 1000) + ' giây' : '', '255,214,122'); SFX.gold(); }
    if (!depth && S.mode === 'play' && !fevering()) { /* chỉ viên do mình gom mới nạp thanh */ S.fever++; if (S.fever >= FEVER_NEED) startFever(); }
    if (depth) { // viên bị nổ lây: điểm tăng dần theo chuỗi
      shot.chain++; S.nChain++;
      const pts = Math.min(300, 20 * shot.chain) * (fevering() ? 2 : 1); S.score += pts; shot.extra += pts;
    }
    if (kind === HOLE) { // hố đen: hút mọi viên quanh nó rồi mới nổ
      const R = base() * 7.5; SFX.suck(); S.holes.push({ x: s.x, y: s.y, r: R, born: gt });
      for (const o of live()) if (Math.hypot(o.x - s.x, o.y - s.y) < R) { o.suck = { x: s.x, y: s.y }; take(o, 430 + Math.random() * 120, false, depth + 1); }
      return;
    }
    if (kind === BOW) { // cầu vồng: phóng sét vào mọi viên của màu đang đông nhất
      const count = Array(NC).fill(0); for (const o of live()) if (o.pi < NC) count[o.pi]++;
      const target = count.indexOf(Math.max(...count)); SFX.zap(); S.flash = 0.8; S.shake = 10;
      live().filter((o) => o.pi === target).forEach((o, i) => { S.bolts.push({ x: s.x, y: s.y, to: o, col: PALS[target].g, born: gt + i * 60 }); take(o, 160 + i * 60, false, depth + 1); });
      return;
    }
    if (!blast && !flash) return;
    const reach = flash ? base() * 6 : s.r * (s.size === 2 ? 3 : 3.3);
    if (flash) spark(s.x, s.y, reach, '255,255,255', 520);
    S.rings.push({ x: s.x, y: s.y, r0: reach / 3.2, col: pal.g, born: gt }); SFX.boom(shot.chain); S.shake = Math.min(14, S.shake + 2);
    for (const o of live()) {
      if (Math.hypot(o.x - s.x, o.y - s.y) > reach + o.r) continue;
      // đá loé sáng cuốn sạch quanh nó; còn lại chỉ lan sang viên cùng màu, đá loé sáng và đá khói
      const special = o.pi === FLASH || o.pi === HOLE || o.pi === BOW;
      if (!flash && o.pi !== s.pi && !special && o.pi !== SMOKE) continue;
      take(o, LINK, o.pi === s.pi || special, depth + 1);
    }
  }
  function startFever() {
    S.fever = 0; S.feverEnd = gt + FEVER_MS; S.nFever++; S.flash = 1;
    for (const s of live()) if (s.pi === SMOKE) { s.pi = Math.floor(Math.random() * NC); S.rings.push({ x: s.x, y: s.y, r0: s.r, col: '255,214,122', born: gt }); }
    banner('Bùng sáng!', 'Hết khói · khung nở nhanh · điểm ×2', '255,214,122', 1400); SFX.gold(); SFX.fanfare();
  }

  const point = (e) => { mouse.type = e.pointerType; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; };
  cv.addEventListener('pointerdown', (e) => {
    point(e);
    if (!S.paused && e.button === 0) { try { cv.setPointerCapture(e.pointerId); } catch {} press(e.clientX, e.clientY); }
  });
  cv.addEventListener('pointermove', point);
  cv.addEventListener('pointerup', (e) => { point(e); release(); if (e.pointerType !== 'mouse') mouse.on = false; });
  cv.addEventListener('pointercancel', () => { S.hold = null; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerleave', () => { if (!S.hold) mouse.on = false; });

  // ---------- các màn ----------
  const setMute = () => { muteBtn.textContent = muted ? 'Bật tiếng' : 'Tắt tiếng'; };
  muteBtn.onclick = () => { muted = !muted; localStorage.setItem('sanDaMute', muted ? '1' : '0'); setMute(); }; setMute();
  const reset = () => { S.stones = []; S.bolts = []; S.comets = []; S.sparks = []; S.holes = []; S.queue = []; S.texts = []; S.hold = null; S.fever = 0; S.feverEnd = 0; };

  function start() { // đếm ngược 3-2-1 rồi mới chơi
    SFX.wake(); reset();
    Object.assign(S, { mode: 'count', paused: false, countStart: gt, lastCount: 4, score: 0, combo: 0, maxCombo: 0, maxShot: 0, nChain: 0, nFever: 0, nGems: 0, nFail: 0, lastSec: -1, wave: 0, banner: null, cool: 0, shot: null, bonus: 0, beat: false, best: +(localStorage.getItem('sanDaBestA') || 0), tutorial: !localStorage.getItem('sanDaHoldA') });
    show(null); hud.classList.add('on'); pauseBtn.classList.add('on'); el.fever.classList.add('on');
    el.score.textContent = '0'; el.combo.textContent = '0'; el.mult.textContent = ''; el.bar.style.transform = 'scaleX(1)'; el.tl.textContent = '60'; el.wave.textContent = ''; el.tbar.classList.remove('hot');
  }
  function begin() { Object.assign(S, { mode: 'play', start: gt, end: gt + DUR }); el.wave.textContent = WAVES[0].name;
    live().sort(() => Math.random() - 0.5).slice(0, WAVES[0].smoke).forEach((s) => { s.pi = SMOKE; }); // có sẵn đá khói từ đầu
  }
  function hideHud() { hud.classList.remove('on'); pauseBtn.classList.remove('on'); el.fever.classList.remove('on'); }
  function finish() {
    S.mode = 'over'; S.hold = null; S.feverEnd = 0; hideHud(); localStorage.setItem('sanDaHoldA', '1');
    const isNew = S.score > S.best, gap = S.best - S.score;
    if (isNew) localStorage.setItem('sanDaBestA', S.score);
    const next = RANKS.find(([min]) => min > S.score);
    q('fScore').textContent = fmt(S.score);
    q('fRank').textContent = RANKS.filter(([min]) => S.score >= min).at(-1)[1];
    q('fBest').textContent = isNew && S.best ? 'Kỷ lục mới!' : S.best && gap > 0 ? `Còn ${fmt(gap)} điểm nữa là phá kỷ lục` : next ? `Còn ${fmt(next[0] - S.score)} điểm lên "${next[1]}"` : '';
    q('fBest').classList.toggle('new', isNew && S.best > 0);
    for (const [k, v] of [['sShot', S.maxShot], ['sChain', S.nChain], ['sFever', S.nFever], ['sCombo', S.maxCombo], ['sGems', S.nGems], ['sFail', S.nFail]]) q(k).textContent = v;
    setTimeout(() => { if (S.mode === 'over') show('over'); }, 700);
  }
  function pause(on) {
    if (S.mode !== 'play' && S.mode !== 'count') return;
    S.paused = on; S.hold = null; show(on ? 'pause' : null); pauseBtn.classList.toggle('on', !on);
  }
  function quit() { S.paused = false; S.mode = 'menu'; reset(); hideHud(); show('menu'); }
  q('go').onclick = start; q('again').onclick = start; q('resume').onclick = () => pause(false); q('quit').onclick = quit;
  pauseBtn.onclick = () => pause(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('blur', () => pause(true));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p') pause(!S.paused); });

  // ---------- cập nhật ----------
  function update(dt) {
    if (S.mode === 'count') {
      const n = 3 - Math.floor((gt - S.countStart) / 600);
      if (n !== S.lastCount) { S.lastCount = n; if (n > 0) { banner(String(n), '', '244,235,220', 600); SFX.tick(false); } else { banner('Chụp!', '', '255,214,122', 600); SFX.tick(true); begin(); } }
    }
    if (S.mode === 'play' && gt >= S.end && !S.queue.length) finish();
    if (S.mode !== 'load') { refill(); if (live().length < 9) refill(); }
    for (const s of S.stones) {
      if (s.state === 'armed' && s.suck) { const k = 1 - Math.exp(-dt / 140); s.x += (s.suck.x - s.x) * k; s.y += (s.suck.y - s.y) * k; }
      if (s.state !== 'live') continue;
      s.x += (s.vx * dt) / 1000; s.y += (s.vy * dt) / 1000;
      if ((s.x < s.r && s.vx < 0) || (s.x > W - s.r && s.vx > 0)) s.vx *= -1;
      if ((s.y < 112 && s.vy < 0) || (s.y > H - 52 && s.vy > 0)) s.vy *= -1;
    }
    const alive = live(); // viên chạm nhau thì đẩy nhẹ ra, không chồng hình
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 1.05, d2 = dx * dx + dy * dy;
      if (d2 >= min * min || !d2) continue;
      const d = Math.sqrt(d2), push = ((min - d) / min) * dt * 0.05, ux = (dx / d) * push, uy = (dy / d) * push;
      a.x -= ux; a.y -= uy; b.x += ux; b.y += uy;
    }
    // nổ lần lượt theo hàng đợi
    const due = S.queue.filter((e) => e.at <= gt);
    if (due.length) { S.queue = S.queue.filter((e) => e.at > gt); due.forEach(explode); }
    if (S.shot && S.shot.chain && !S.queue.length) {
      text(S.shot.x, S.shot.y + 70, `Dây chuyền ${S.shot.chain}`, '+' + fmt(S.shot.extra), '255,158,230', Math.min(40, 22 + S.shot.chain * 2));
      S.shot = null;
    }
    const h = S.hold;
    if (h) {
      if (mouse.on) { h.x = mouse.x; h.y = mouse.y; }
      const v = shotValue(inFrame());
      if (v.n > h.n && !v.smoke) SFX.count(v.n);
      h.n = v.n; h.v = v;
      if (held() > growMs() + OVER) fail('Rung tay!', 'giữ lâu quá');
    }
    S.stones = S.stones.filter((s) => s.state !== 'dead');
    for (const p of S.shards) { const k = dt / 1000; p.x += p.vx * k; p.y += p.vy * k; p.vy += 520 * k; p.vx *= 0.985; p.rot += p.vr * k; }
    S.shards = S.shards.filter((p) => gt - p.born < p.life);
    S.rings = S.rings.filter((r) => gt - r.born < 500);
    S.bolts = S.bolts.filter((b) => gt - b.born < 260);
    S.sparks = S.sparks.filter((p) => gt - p.born < p.life);
    S.comets = S.comets.filter((c) => gt - c.born < c.life);
    S.holes = S.holes.filter((h) => gt - h.born < 620);
    S.texts = S.texts.filter((t) => gt - t.born < 1100);
    if (S.banner && gt - S.banner.born > S.banner.len) S.banner = null;
    S.flash = Math.max(0, S.flash - dt / 220); S.shake = Math.max(0, S.shake - dt / 30);
    const k = 1 - Math.exp(-dt / 500); // cực quang ngả dần về màu viên vừa chụp
    PALS[S.theme].q.forEach((c, i) => c.split(',').forEach((v, j) => { AUR[i][j] += (v - AUR[i][j]) * k; }));
    if (S.mode === 'play') {
      const w = waveAt();
      if (w !== S.wave) { S.wave = w; el.wave.textContent = WAVES[w].name; banner(WAVES[w].name, 'Đá nhanh hơn, khói nhiều hơn', '255,214,122', 1300); }
      if (!S.beat && S.best && S.score > S.best) { S.beat = true; banner('Phá kỷ lục!', 'Gom tiếp đi', '255,214,122', 1300); SFX.fanfare(); }
      const left = Math.max(0, S.end - gt), sec = Math.ceil(left / 1000), mult = comboMult(S.combo), fv = fevering();
      el.score.textContent = fmt(S.score); el.combo.textContent = S.combo; el.mult.textContent = mult > 1 ? '×' + mult : '';
      el.bar.style.transform = `scaleX(${Math.min(1, left / DUR)})`; el.tl.textContent = sec; el.tbar.classList.toggle('hot', sec <= 10);
      el.fbar.style.transform = `scaleX(${fv ? (S.feverEnd - gt) / FEVER_MS : S.fever / FEVER_NEED})`;
      el.fever.classList.toggle('hot', fv); el.ftext.textContent = fv ? 'Đang bùng sáng ×2' : 'Bùng sáng';
      if (sec !== S.lastSec) { if (sec <= 5 && sec > 0 && S.lastSec !== -1) SFX.tick(false); S.lastSec = sec; }
    }
  }

  // ---------- vẽ ----------
  function drawBg() {
    const w = aur.width, h = aur.height;
    ag.globalCompositeOperation = 'source-over'; ag.fillStyle = '#0b0716'; ag.fillRect(0, 0, w, h);
    ag.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const x = (0.2 + 0.3 * i + 0.14 * Math.sin(gt * 0.00011 * (i + 1) + i)) * w, y = (0.3 + 0.22 * Math.sin(gt * 0.00008 * (i + 2) + i * 2)) * h;
      const rad = Math.max(w, h) * (0.42 + 0.08 * Math.sin(gt * 0.0002 + i)), c = AUR[i].map(Math.round).join(',');
      const gr = ag.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, rgb(c, 0.42)); gr.addColorStop(1, rgb(c, 0));
      ag.fillStyle = gr; ag.fillRect(0, 0, w, h);
    }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(aur, 0, 0, W, H);
    g.fillStyle = '#f4ebdc';
    for (const s of STARS) { g.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(gt * 0.0015 + s.ph)); g.fillRect(s.x * W, s.y * H, s.r, s.r); }
    g.globalAlpha = 1;
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(5,3,12,0)'); v.addColorStop(1, 'rgba(5,3,12,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  function corners(x, y, side, len, lw, col) {
    const h = side / 2; g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'square'; g.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = x + sx * h, cy = y + sy * h; g.moveTo(cx, cy - sy * len); g.lineTo(cx, cy); g.lineTo(cx - sx * len, cy); }
    g.stroke();
  }
  const GLOWS = {}; // quầng sáng vẽ sẵn mỗi màu một tấm cho nhẹ máy
  function glow(col, x, y, r, a) {
    let c = GLOWS[col];
    if (!c) {
      c = GLOWS[col] = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, rgb(col, 1)); gr.addColorStop(0.35, rgb(col, 0.45)); gr.addColorStop(1, rgb(col, 0)); q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
    }
    g.globalAlpha = clamp(a, 0, 1); g.drawImage(c, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
  }
  function star(x, y, r, col, a) { // tia loé 4 cánh
    glow(col, x, y, r * 0.8, a * 0.8); g.fillStyle = rgb('255,255,255', a);
    for (const [w, h] of [[r, r * 0.09], [r * 0.09, r]]) { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y, x, y - h); g.quadraticCurveTo(x, y, x + w, y); g.quadraticCurveTo(x, y, x, y + h); g.quadraticCurveTo(x, y, x - w, y); g.fill(); }
  }
  function look(s, picked) { // dáng vẻ của một viên ở khung hình này
    const fade = Math.min(1, (gt - s.born) / 220), kind = s.state === 'armed' ? s.kind : s.pi, bow = kind === BOW;
    const pi = bow ? Math.floor(gt / 140 + s.ph) % NC : s.pi, pal = PALS[pi];
    const y = s.y + Math.sin(gt * 0.0018 + s.ph) * 3 + Math.sin(gt * 0.0011 + s.a0) * 1.5, sz = ((2 * s.r) / 0.91) * (picked ? 1.16 : s.state === 'armed' ? (s.suck ? 0.8 : 1.3) : 0.6 + 0.4 * fade);
    const special = kind === GOLD || kind === FLASH || kind === HOLE || bow, pulse = 0.5 + 0.5 * Math.sin(gt * 0.008 + s.ph);
    return { s, fade, kind, bow, pi, pal, y, sz, special, pulse, picked };
  }
  function drawUnder({ s, fade, kind, bow, pi, pal, y, special, pulse, picked }) {
    g.globalCompositeOperation = 'lighter';
    glow(kind === HOLE ? '170,90,255' : pal.g, s.x, y, s.r * (special ? 2.6 : 2), (picked || s.state === 'armed' ? 0.85 : special ? 0.5 + 0.35 * pulse : s.pi === SMOKE ? 0.12 : 0.34) * fade);
    if (kind === GOLD) for (let i = 0; i < 5; i++) { const a = gt * 0.0025 + i * 1.257; star(s.x + Math.cos(a) * s.r * 1.4, y + Math.sin(a) * s.r * 1.4, s.r * (0.22 + 0.2 * Math.max(0, Math.sin(gt * 0.01 + i * 2))), '255,200,80', fade * 0.9); }
    if (kind === FLASH) for (let i = 0; i < 8; i++) { // tia sáng quay quanh đá trắng
      const a = gt * 0.0012 + i * 0.785, len = s.r * (i % 2 ? 1.7 : 2.4) * (0.85 + 0.15 * pulse);
      g.strokeStyle = rgb('255,255,255', (0.35 + 0.35 * pulse) * fade); g.lineWidth = 2; g.beginPath(); g.moveTo(s.x + Math.cos(a) * s.r * 0.9, y + Math.sin(a) * s.r * 0.9); g.lineTo(s.x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
    if (kind === HOLE) for (let i = 0; i < 3; i++) { // vành xoáy hút vào
      const k = 1 - ((gt * 0.0009 + i / 3) % 1); g.strokeStyle = rgb(['190,140,255', '255,120,220', '120,170,255'][i], (1 - k) * 0.85 * fade); g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(s.x, y, s.r * (0.8 + 1.5 * k), s.r * (0.35 + 0.65 * k), gt * 0.002 + i * 2, 0, Math.PI * 1.5); g.stroke();
    }
    if (bow) for (let i = 0; i < 3; i++) { // dây điện nhảy quanh đá cầu vồng
      const a = gt * 0.004 + i * 2.09; bolt(s.x + Math.cos(a) * s.r * 1.5, y + Math.sin(a) * s.r * 1.5, s.x + Math.cos(a + 1.6) * s.r * 1.5, y + Math.sin(a + 1.6) * s.r * 1.5, PALS[(pi + i * 2) % NC].g, 0.8 * fade, 0.6);
    }
    g.globalCompositeOperation = 'source-over';
  }
  // thông số dựng 3D: xoay đều + lắc lư nhẹ như đang trôi trong không khí
  const mesh3d = ({ s, y, sz, pi, picked }) => {
    const t = gt * 0.001;
    return { x: s.x * DPR, y: y * DPR, d: sz * DPR, pal: PALS[pi], shape: SHAPE[pi], spin: s.a0 + t * s.w * s.dir * (picked ? 3 : 1),
      lean: Math.sin(t * 0.9 + s.ph) * 0.2, tip: 0.1 + Math.sin(t * 0.7 + s.a0) * 0.22, t: 4 + ((t * 0.55 + s.ph) % 60), seed: s.ph, power: picked || s.state === 'armed' ? 0.55 : 0 };
  };
  function drawOver({ s, fade, kind, pal, y, pulse }) {
    const tw = Math.sin(gt * 0.0022 + s.ph * 5); // thỉnh thoảng loé một tia trên mặt đá
    if (tw > 0.93 && s.pi !== SMOKE) { g.globalCompositeOperation = 'lighter'; star(s.x + s.r * 0.22, y - s.r * 0.4, s.r * 0.7 * (tw - 0.93) / 0.07, pal.g, fade); g.globalCompositeOperation = 'source-over'; }
    if (s.pi === SMOKE) { // viền đỏ đứt quãng để nhận ra ngay là đá phải né
      g.setLineDash([5, 6]); g.lineDashOffset = -gt * 0.02; g.strokeStyle = rgb('255,110,125', (0.65 + 0.3 * pulse) * fade); g.lineWidth = 2;
      g.beginPath(); g.arc(s.x, y, s.r * 1.25, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
  }
  function bolt(x0, y0, x1, y1, col, a, w = 1) { // tia sét gấp khúc
    const n = 8, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, jit = Math.min(18, len * 0.12);
    g.beginPath(); g.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const u = i / n, o = (Math.random() - 0.5) * 2 * jit; g.lineTo(x0 + dx * u - (dy / len) * o, y0 + dy * u + (dx / len) * o); }
    g.lineTo(x1, y1); g.lineCap = g.lineJoin = 'round';
    for (const [lw, c, al] of [[9, col, 0.18], [4, col, 0.55], [1.4, '255,255,255', 1]]) { g.lineWidth = lw * w; g.strokeStyle = rgb(c, al * a); g.stroke(); }
  }
  function drawFx() {
    for (const h of S.holes) { // hố đen đang hút
      const t = (gt - h.born) / 620;
      g.fillStyle = rgb('8,2,20', 0.8 * (1 - t)); g.beginPath(); g.arc(h.x, h.y, base() * (1.4 - t), 0, Math.PI * 2); g.fill();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * 7, rr = h.r * (1 - t); g.strokeStyle = rgb(i % 2 ? '190,140,255' : '255,130,220', 0.8 * (1 - t)); g.lineWidth = 3; g.beginPath(); g.arc(h.x, h.y, rr, a, a + 0.7); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
    }
    g.globalCompositeOperation = 'lighter';
    for (const b of S.bolts) if (gt >= b.born) bolt(b.x, b.y, b.to.x, b.to.y, b.col, 1 - (gt - b.born) / 260);
    for (const p of S.sparks) { const t = (gt - p.born) / p.life; star(p.x, p.y, p.r * (0.4 + Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.8), p.col, 1 - t); }
    for (const c of S.comets) { // vệt sao băng bay về ô điểm
      const head = Math.pow((gt - c.born) / c.life, 1.4);
      for (let j = 9; j >= 0; j--) {
        const u = head - j * 0.025; if (u < 0) continue; const v = 1 - u, q = 1 - j / 10;
        const x = v * v * c.x + 2 * v * u * c.bx + u * u * c.tx, y = v * v * c.y + 2 * v * u * c.by + u * u * c.ty;
        glow(c.col, x, y, 4 + 9 * q, q * 0.8); if (!j) star(x, y, 9, c.col, 0.9);
      }
    }
    g.globalCompositeOperation = 'source-over';
  }
  function drawFrame() {
    const h = S.hold, side = frameSide(), v = h.v || shotValue(inFrame()), late = held() - growMs();
    const col = v.smoke || late > 0 ? '255,110,125' : v.same >= 3 ? '255,214,122' : '244,235,220';
    const jit = late > 0 ? (late / OVER) * 7 : 0, x = h.x + (Math.random() - 0.5) * jit, y = h.y + (Math.random() - 0.5) * jit;
    g.fillStyle = rgb(col, 0.07); g.fillRect(x - side / 2, y - side / 2, side, side);
    corners(x, y, side, Math.max(10, side * 0.14), 3.5, rgb(col, 0.95));
    g.fillStyle = rgb(col, 0.9); g.fillRect(x - 2, y - 2, 4, 4);
    const big = v.smoke ? 'Có khói!' : late > 0 ? 'Thả ngay!' : v.n ? `${v.n} viên` : '';
    const small = !v.smoke && v.n ? '+' + fmt(v.pts) + (v.bonus > 1 ? ` · cùng màu ×${v.bonus}` : '') : '';
    const ty = y - side / 2 > 160 ? y - side / 2 - (small ? 30 : 12) : y + side / 2 + 30;
    g.textAlign = 'center'; g.font = `800 ${Math.min(34, 18 + v.n * 2)}px 'Manrope Variable', sans-serif`; g.fillStyle = rgb(col, 1); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8;
    g.fillText(big, clamp(x, 80, W - 80), ty);
    if (small) { g.font = "600 14px 'Geist Mono', 'Manrope Variable', monospace"; g.fillText(small, clamp(x, 100, W - 100), ty + 20); }
    g.shadowBlur = 0;
  }
  function draw() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (S.shake) g.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    drawBg();
    if (fevering()) { // bùng sáng: ba dải cực quang uốn ngang màn
      g.fillStyle = rgb('255,190,90', 0.07 + 0.04 * Math.sin(gt * 0.012)); g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      ['255,190,90', '255,110,220', '110,200,255'].forEach((c, i) => {
        g.beginPath(); for (let x = 0; x <= W + 20; x += 20) { const y = H * (0.3 + 0.22 * i) + Math.sin(x * 0.008 + gt * 0.003 * (i + 1) + i) * H * 0.07; x ? g.lineTo(x, y) : g.moveTo(x, y); }
        for (const [lw, al] of [[46, 0.07], [18, 0.13], [3, 0.5]]) { g.lineWidth = lw; g.strokeStyle = rgb(c, al); g.stroke(); }
      });
      g.globalCompositeOperation = 'source-over';
    }
    const picked = new Set(S.hold ? inFrame() : []);
    const looks = S.stones.map((s) => look(s, picked.has(s)));
    looks.forEach(drawUnder);
    if (GEM3D) { GEM3D.render(looks.map(mesh3d).sort((a, b) => (a.shape < b.shape ? -1 : a.shape > b.shape ? 1 : 0))); g.drawImage(GEM3D.canvas, 0, 0, W, H); }
    else for (const L of looks) g.drawImage(SHEETS[L.pi], 0, 0, PX, PX, L.s.x - L.sz / 2, L.y - L.sz / 2, L.sz, L.sz);
    looks.forEach(drawOver);
    g.globalCompositeOperation = 'lighter';
    for (const r of S.rings) { const t = (gt - r.born) / 500; g.strokeStyle = rgb(r.col, 0.7 * (1 - t)); g.lineWidth = 4 * (1 - t) + 0.5; g.beginPath(); g.arc(r.x, r.y, r.r0 * (1 + 2.2 * t), 0, Math.PI * 2); g.stroke(); }
    for (const p of S.shards) {
      const t = (gt - p.born) / p.life; g.fillStyle = rgb(p.col, 1 - t); g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.beginPath(); g.moveTo(0, -p.sz); g.lineTo(p.sz * 0.5, p.sz * 0.6); g.lineTo(-p.sz * 0.5, p.sz * 0.6); g.fill(); g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    drawFx();
    if (S.hold) drawFrame();
    g.textAlign = 'center';
    for (const t of S.texts) {
      const k = (gt - t.born) / 1100, y = t.y - 40 * k, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      g.font = `800 ${t.size}px 'Manrope Variable', sans-serif`; g.fillStyle = rgb(t.col, a); g.shadowColor = rgb(t.col, 0.6 * a); g.shadowBlur = 14; g.fillText(t.big, t.x, y);
      g.shadowBlur = 0; if (t.small) { g.font = "600 15px 'Manrope Variable', sans-serif"; g.fillStyle = rgb('244,235,220', a * 0.95); g.fillText(t.small, t.x, y + 21); }
    }
    if (S.tutorial && S.mode === 'play' && !S.hold && !S.nGems) { g.font = "700 15px 'Manrope Variable', sans-serif"; g.fillStyle = rgb('244,235,220', 0.7 + 0.3 * Math.sin(gt * 0.006)); g.fillText('Giữ rồi thả: khung càng to, gom càng nhiều', W / 2, H - 70); }
    if (S.banner) { // chữ lớn giữa màn: đếm ngược, đợt mới, bùng sáng
      const b = S.banner, k = (gt - b.born) / b.len, pop = 1 + 0.25 * Math.max(0, 1 - k * 5), a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25, size = Math.min(60, W * 0.11);
      g.save(); g.translate(W / 2, H * 0.3); g.scale(pop, pop);
      g.font = `800 ${size}px 'Manrope Variable', sans-serif`; g.fillStyle = rgb(b.col, a); g.shadowColor = rgb(b.col, 0.5 * a); g.shadowBlur = 24; g.fillText(b.big, 0, 0);
      g.shadowBlur = 0; if (b.small) { g.font = "600 15px 'Manrope Variable', sans-serif"; g.fillStyle = rgb('244,235,220', 0.85 * a); g.fillText(b.small, 0, size * 0.55); }
      g.restore();
    }
    if (S.flash > 0) { g.fillStyle = rgb('255,250,240', S.flash * 0.2); g.fillRect(0, 0, W, H); }
    if (mouse.on && mouse.type === 'mouse' && S.mode === 'play' && !S.paused && !S.hold) { // con trỏ khung ngắm (chỉ khi dùng chuột)
      corners(mouse.x, mouse.y, base() * 2.4, 9, 2, 'rgba(244,235,220,.85)'); g.fillStyle = 'rgba(244,235,220,.85)'; g.fillRect(mouse.x - 1.5, mouse.y - 1.5, 3, 3);
    }
  }

  function loop(now) {
    const dt = Math.min(50, now - last); last = now;
    if (fpsEl) { fpsN++; fpsT += dt; fpsWorst = Math.max(fpsWorst, dt); if (fpsT >= 500) { fpsEl.textContent = `${Math.round((fpsN * 1000) / fpsT)} khung/giây · chậm nhất ${Math.round(fpsWorst)} ms`; fpsN = fpsT = fpsWorst = 0; } }
    if (!S.paused) { gt += dt; update(dt); }
    draw(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  document.fonts.ready.then(() => { S.mode = 'menu'; show('menu'); });

  // dùng khi kiểm tra tự động (giả lập thời gian), không ảnh hưởng người chơi
  // aim: dời tâm ngắm giả lập
  return { S, press, release, shotValue, inFrame, aim(x, y) { mouse.x = x; mouse.y = y; mouse.on = true; }, step(ms) { for (let i = 0; i < ms / 16; i++) { gt += 16; update(16); } draw(); }, size: () => [W, H] };
}
