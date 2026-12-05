// "Ghép đá mở ảnh" (bản thử, 5.12): đổi chỗ 2 viên kề nhau để ghép 3; ô nào ghép được thì sương tan, tan hết là mở trọn tấm ảnh.
// Ghép 4 trở lên ra đá Flash (nổ cả hàng hoặc cột). Đá + màu dùng chung với web (core/xtal3d.js, core/gemcolors.js).
import { thoiSheet } from '../core/xtal3d.js';
import { GEMS } from '../core/gemcolors.js';

const PHOTO = new URL('../assets/glow/p2958-sau.webp', import.meta.url).href;
const ZALO = 'https://zalo.me/0772529177';
const PALS = ['quick', 'blend', 'skin', 'face', 'makeup'].map((k) => GEMS[k]);
const COLS = 6, ROWS = 8, KINDS = PALS.length, PX = 160, FR = 36, MOVES = 36;
const T_SWAP = 160, T_CLEAR = 230;

const CSS = `
.gd{position:fixed;inset:0;z-index:50;overflow:hidden;background:#0b0716;color:#f4ebdc;font-family:'Manrope Variable',sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}
.gd *{box-sizing:border-box;margin:0;padding:0}
.gd canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:pointer}
.gd .num{font-family:'Geist Mono','Manrope Variable',monospace;font-variant-numeric:tabular-nums}
.gd-hud{position:absolute;top:max(8px,env(safe-area-inset-top));left:50%;translate:-50% 0;width:min(440px,calc(100% - 16px));display:flex;gap:8px;pointer-events:none}
.gd-box{flex:1;text-align:center;padding:7px 6px;border-radius:14px;background:rgba(20,12,36,.6);border:1px solid rgba(244,235,220,.12);white-space:nowrap}
.gd-box small{display:block;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,235,220,.6)}
.gd-box b{font-size:21px;font-weight:600;line-height:1.2}
.gd-box.low b{color:#ff8a96}
.gd-mute{position:absolute;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:5;white-space:nowrap;padding:8px 14px;border-radius:999px;border:1px solid rgba(244,235,220,.18);background:rgba(20,12,36,.55);color:#f4ebdc;font:600 12px 'Manrope Variable',sans-serif;cursor:pointer}
.gd-panel{position:absolute;inset:0;z-index:4;display:flex;padding:24px;background:rgba(11,7,22,.55);transition:opacity .45s;overflow:auto}
.gd-panel.off{opacity:0;pointer-events:none}
.gd-panel.low{align-items:flex-end;background:linear-gradient(transparent 45%,rgba(11,7,22,.75))}
.gd-card{margin:auto;width:min(420px,100%);text-align:center;padding:24px 22px;border-radius:24px;background:rgba(22,14,40,.76);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(244,235,220,.14);box-shadow:0 0 60px rgba(158,107,255,.25)}
.gd-panel.low .gd-card{margin:0 auto 36px;padding:18px 20px}
.gd-tag{font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:rgba(244,235,220,.55)}
.gd h1{font-size:clamp(34px,9vw,48px);font-weight:800;letter-spacing:-.02em;line-height:1.1;margin:6px 0 10px;background:linear-gradient(90deg,#ffd27a,#ff9ee6 45%,#b89bff);-webkit-background-clip:text;background-clip:text;color:transparent}
.gd-lead{font-size:14px;line-height:1.55;color:rgba(244,235,220,.85);margin-bottom:18px}
.gd-stars{font-size:34px;letter-spacing:6px;color:#ffd27a;margin:4px 0 10px}
.gd-stars i{font-style:normal;color:rgba(244,235,220,.18)}
.gd-btns{display:flex;justify-content:center;flex-wrap:wrap;gap:10px}
.gd-btn{display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding:13px 26px;border-radius:999px;border:0;font:800 15px 'Manrope Variable',sans-serif;color:#1a0f2e;background:linear-gradient(90deg,#ffd27a,#ff9ee6,#b89bff);cursor:pointer;text-decoration:none}
.gd-btn.ghost{color:#f4ebdc;background:rgba(244,235,220,.06);border:1px solid rgba(244,235,220,.22);font-size:14px;font-weight:700}
`;

const HTML = `
<canvas></canvas>
<div class="gd-hud">
  <div class="gd-box" data-k="mbox"><small>Lượt</small><b class="num" data-k="moves">${MOVES}</b></div>
  <div class="gd-box"><small>Sương còn</small><b class="num" data-k="fog">${COLS * ROWS}</b></div>
  <div class="gd-box"><small>Điểm</small><b class="num" data-k="score">0</b></div>
</div>
<button class="gd-mute" data-k="mute"></button>
<div class="gd-panel" data-p="load"><div class="gd-card"><div class="gd-tag">Chờ em chút nha</div><p class="gd-lead" style="margin:10px 0 0">Đang mài đá và tráng ảnh…</p></div></div>
<div class="gd-panel off" data-p="menu"><div class="gd-card">
  <div class="gd-tag">Bản thử · Màn 1</div>
  <h1>Ghép đá mở ảnh</h1>
  <p class="gd-lead">Có một tấm ảnh nằm sau lớp sương. Đổi chỗ hai viên kề nhau để ghép 3 viên cùng màu, ô nào ghép được thì sương tan. Ghép 4 viên được đá Flash, nổ cả hàng. Tan hết sương trong ${MOVES} lượt là mở được ảnh.</p>
  <div class="gd-btns"><button class="gd-btn" data-k="go">Bắt đầu</button></div>
</div></div>
<div class="gd-panel off low" data-p="win"><div class="gd-card">
  <div class="gd-tag">Mở được ảnh rồi</div>
  <div class="gd-stars" data-k="stars"></div>
  <p class="gd-lead" data-k="winText"></p>
  <div class="gd-btns"><button class="gd-btn" data-k="again">Chơi lại</button><a class="gd-btn ghost" href="${ZALO}" target="_blank" rel="noopener">Đặt lịch chụp</a></div>
</div></div>
<div class="gd-panel off" data-p="lose"><div class="gd-card">
  <div class="gd-tag">Hết lượt</div>
  <h1 data-k="loseHead"></h1>
  <p class="gd-lead">Sát nút rồi, thử lại một ván nha.</p>
  <div class="gd-btns"><button class="gd-btn" data-k="retry">Chơi lại</button></div>
</div></div>
`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = (s, a) => `rgba(${s},${a})`;
const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function makeAudio(isMuted) {
  let AC = null, NOISE = null;
  const ok = () => AC && !isMuted();
  const env = (node, t0, peak, len) => { const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); node.connect(g); g.connect(AC.destination); };
  const noise = (t0, freq, q, peak, len, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = NOISE; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); env(f, t0, peak, len); s.start(t0); s.stop(t0 + len + 0.02); };
  const tone = (t0, freq, peak, len, type = 'sine', to) => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + len); env(o, t0, peak, len); o.start(t0); o.stop(t0 + len + 0.02); };
  const note = (n) => 520 * Math.pow(2, (Math.floor(n / 5) * 12 + [0, 2, 4, 7, 9][n % 5]) / 12);
  return {
    wake() {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); NOISE = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (AC.state === 'suspended') AC.resume();
    },
    swap() { if (!ok()) return; tone(AC.currentTime, 420, 0.08, 0.09, 'sine', 640); },
    no() { if (!ok()) return; tone(AC.currentTime, 220, 0.14, 0.16, 'sine', 130); },
    pop(chain) { if (!ok()) return; const t = AC.currentTime, f = note(Math.min(chain * 2, 14)); tone(t, f, 0.16, 0.35, 'triangle'); tone(t + 0.05, f * 1.5, 0.08, 0.35); noise(t, 6000, 0.8, 0.14, 0.18, 'highpass'); },
    flash() { if (!ok()) return; const t = AC.currentTime; noise(t, 1800, 0.6, 0.4, 0.4); tone(t, 1600, 0.12, 0.45, 'sawtooth', 120); },
    win() { if (!ok()) return; const t = AC.currentTime + 0.05; [0, 4, 7, 12, 16].forEach((k, i) => tone(t + i * 0.1, 523 * Math.pow(2, k / 12), 0.12, 1, 'triangle')); },
  };
}

function sheetFor(pal) {
  const sheet = thoiSheet(PX, FR, pal);
  if (sheet) return sheet;
  const s = document.createElement('canvas'); s.width = PX * FR; s.height = PX; // máy không có WebGL
  const g = s.getContext('2d');
  for (let f = 0; f < FR; f++) { const cx = f * PX + PX / 2, w = PX * 0.3; g.fillStyle = `rgb(${pal.m})`; g.beginPath(); g.moveTo(cx, PX * 0.05); g.lineTo(cx + w, PX / 2); g.lineTo(cx, PX * 0.95); g.lineTo(cx - w, PX / 2); g.fill(); }
  return s;
}

export function mountGhepDa(root) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  root.classList.add('gd'); root.innerHTML = HTML;
  const q = (k) => root.querySelector(`[data-k="${k}"]`), panels = [...root.querySelectorAll('[data-p]')];
  const show = (name) => panels.forEach((p) => p.classList.toggle('off', p.dataset.p !== name));
  const cv = root.querySelector('canvas'), g = cv.getContext('2d');
  const sharp = document.createElement('canvas'), misty = document.createElement('canvas'); // ảnh rõ và ảnh phủ sương, đúng cỡ bàn
  const photo = new Image(); photo.src = PHOTO;

  let muted = localStorage.getItem('sanDaMute') === '1';
  const SFX = makeAudio(() => muted);
  let W = 0, H = 0, DPR = 1, CELL = 50, BX = 0, BY = 0, SHEETS = null, gt = 0, last = performance.now();
  const S = { mode: 'load', phase: 'idle', t0: 0, grid: [], fog: [], sel: null, swap: null, dying: [], chain: 0, moves: MOVES, score: 0, idle: 0, hint: null, shards: [], beams: [], texts: [], shake: 0 };

  // ---------- bàn ----------
  const rnd = () => Math.floor(Math.random() * KINDS);
  const gem = (k, y = 0) => ({ k, sp: null, y, vy: 0, seed: Math.random() * FR }); // y: còn cách chỗ đứng bao nhiêu ô
  const at = (c, r) => (c >= 0 && c < COLS && r >= 0 && r < ROWS ? S.grid[r][c] : null);

  function matches() { // các dải từ 3 viên cùng màu trở lên
    const out = [];
    const scan = (n, m, cell) => {
      for (let a = 0; a < n; a++) {
        let run = [cell(a, 0)];
        for (let b = 1; b <= m; b++) {
          const p = b < m ? cell(a, b) : null, x = at(...run[0]), y = p && at(...p);
          if (x && y && x.k === y.k) run.push(p); else { if (run.length >= 3) out.push({ cells: run, dir: run[0][1] === run[1][1] ? 'row' : 'col' }); if (p) run = [p]; }
        }
      }
    };
    scan(ROWS, COLS, (r, c) => [c, r]); scan(COLS, ROWS, (c, r) => [c, r]);
    return out;
  }
  const exchange = (a, b) => { const x = S.grid[a[1]][a[0]]; S.grid[a[1]][a[0]] = S.grid[b[1]][b[0]]; S.grid[b[1]][b[0]] = x; };
  function findMove() { // một nước đi hợp lệ, null = hết nước
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dc, dr] of [[1, 0], [0, 1]]) {
      if (c + dc >= COLS || r + dr >= ROWS) continue;
      const a = [c, r], b = [c + dc, r + dr];
      exchange(a, b); const ok = matches().length > 0; exchange(a, b);
      if (ok) return [a, b];
    }
    return null;
  }
  function fill() { // bàn mới: không có sẵn dải nào, còn ít nhất một nước đi
    do {
      S.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        let k; do { k = rnd(); } while ((at(c - 1, r)?.k === k && at(c - 2, r)?.k === k) || (at(c, r - 1)?.k === k && at(c, r - 2)?.k === k));
        S.grid[r][c] = gem(k, -ROWS - 1 + (c % 2) * 0.4);
      }
    } while (!findMove());
  }

  // ---------- nổ ----------
  const center = (c, r) => [BX + (c + 0.5) * CELL, BY + (r + 0.5) * CELL];
  function burst(c, r, pal, n) {
    const [x, y] = center(c, r);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 70 + Math.random() * 240; S.shards.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, sz: 3 + Math.random() * CELL * 0.1, col: pal.t[i % 4], born: gt, life: 450 + Math.random() * 450 }); }
  }
  function explode(ms) { // gom ô phải nổ (kể cả Flash dây chuyền), tạo đá Flash mới, rồi chuyển sang pha nổ
    const hit = new Map(), born = [];
    const add = (c, r) => { const x = at(c, r); if (x) hit.set(c + ',' + r, [c, r]); };
    for (const m of ms) {
      for (const [c, r] of m.cells) add(c, r);
      if (m.cells.length >= 4) {
        const moved = S.swap && m.cells.find(([c, r]) => (c === S.swap[0][0] && r === S.swap[0][1]) || (c === S.swap[1][0] && r === S.swap[1][1]));
        born.push({ p: moved || m.cells[1], sp: m.dir === 'row' ? 'col' : 'row', k: at(...m.cells[0]).k });
      }
    }
    const queue = [...hit.values()];
    for (let i = 0; i < queue.length; i++) {
      const [c, r] = queue[i], x = at(c, r);
      if (!x.sp) continue;
      const dir = x.sp; x.sp = null;
      S.beams.push({ c, r, dir, born: gt, col: PALS[x.k].t[1] }); S.shake = 10; SFX.flash();
      for (let j = 0; j < (dir === 'row' ? COLS : ROWS); j++) {
        const p = dir === 'row' ? [j, r] : [c, j];
        if (!hit.has(p.join(','))) { hit.set(p.join(','), p); queue.push(p); }
      }
    }
    S.chain++;
    let cleared = 0;
    S.dying = [...hit.values()].map(([c, r]) => {
      const x = at(c, r);
      burst(c, r, PALS[x.k], 7);
      if (S.fog[r][c]) { S.fog[r][c] = false; cleared++; }
      return { c, r };
    });
    const pts = S.dying.length * 20 * S.chain + cleared * 10;
    S.score += pts; SFX.pop(S.chain);
    const mid = ms[0]?.cells[1] || [S.dying[0].c, S.dying[0].r], [tx, ty] = center(...mid);
    S.texts.push({ x: tx, y: ty, big: S.chain > 1 ? `Dây chuyền ×${S.chain}` : `+${pts}`, born: gt });
    if (S.chain >= 3) S.shake = Math.max(S.shake, 7);
    S.born = born; S.phase = 'clear'; S.t0 = gt; hud();
  }
  function drop() { // bỏ viên đã nổ, cho viên trên rơi xuống
    for (const { c, r } of S.dying) S.grid[r][c] = null;
    for (const b of S.born) { const x = gem(b.k); x.sp = b.sp; S.grid[b.p[1]][b.p[0]] = x; }
    S.dying = []; S.born = []; S.swap = null;
    for (let c = 0; c < COLS; c++) {
      let to = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) { const x = S.grid[r][c]; if (!x) continue; if (to !== r) { x.y -= to - r; S.grid[to][c] = x; S.grid[r][c] = null; } to--; }
      const holes = to + 1;
      for (let r = to; r >= 0; r--) S.grid[r][c] = gem(rnd(), -holes);
    }
    S.phase = 'fall'; S.t0 = gt;
  }
  const fogLeft = () => S.fog.flat().filter(Boolean).length;
  function settle() {
    const ms = matches();
    if (ms.length) { explode(ms); return; }
    S.chain = 0; S.phase = 'idle'; S.idle = gt;
    if (S.mode !== 'play') return;
    if (!fogLeft()) return win();
    if (S.moves <= 0) return lose();
    if (!findMove()) { S.texts.push({ x: W / 2, y: H / 2, big: 'Xáo đá!', born: gt }); fill(); S.phase = 'fall'; }
  }
  function win() {
    S.mode = 'win'; S.t0 = gt; SFX.win();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) burst(c, r, PALS[S.grid[r][c].k], 3);
    const stars = S.moves >= 12 ? 3 : S.moves >= 6 ? 2 : 1;
    q('stars').innerHTML = '★'.repeat(stars) + `<i>${'★'.repeat(3 - stars)}</i>`;
    q('winText').textContent = `${S.score.toLocaleString('vi-VN')} điểm · còn dư ${S.moves} lượt. Ảnh do Xuân Hào chụp.`;
    setTimeout(() => S.mode === 'win' && show('win'), 1400);
  }
  function lose() { S.mode = 'lose'; q('loseHead').textContent = `Còn ${fogLeft()} ô`; setTimeout(() => S.mode === 'lose' && show('lose'), 500); }

  // ---------- thao tác ----------
  function trySwap(a, b) {
    if (S.mode !== 'play' || S.phase !== 'idle' || !at(...a) || !at(...b) || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return false;
    SFX.wake(); SFX.swap(); S.sel = null; S.hint = null; S.swap = [a, b]; exchange(a, b); S.phase = 'swap'; S.t0 = gt;
    return true;
  }
  const cellAt = (e) => { const c = Math.floor((e.clientX - BX) / CELL), r = Math.floor((e.clientY - BY) / CELL); return at(c, r) ? [c, r] : null; };
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    SFX.wake();
    if (S.mode !== 'play' || S.phase !== 'idle') return;
    const p = cellAt(e); S.idle = gt; S.hint = null;
    if (!p) { S.sel = null; return; }
    if (S.sel && trySwap(S.sel, p)) return;
    S.sel = p; drag = { p, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch {}
  });
  cv.addEventListener('pointermove', (e) => { // vuốt sang hướng nào thì đổi với viên bên đó
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL * 0.35) return;
    const [c, r] = drag.p; drag = null;
    trySwap([c, r], Math.abs(dx) > Math.abs(dy) ? [c + Math.sign(dx), r] : [c, r + Math.sign(dy)]);
  });
  cv.addEventListener('pointerup', () => { drag = null; });
  cv.addEventListener('pointercancel', () => { drag = null; });

  const muteBtn = q('mute'), setMute = () => { muteBtn.textContent = muted ? 'Bật tiếng' : 'Tắt tiếng'; };
  muteBtn.onclick = () => { muted = !muted; localStorage.setItem('sanDaMute', muted ? '1' : '0'); setMute(); }; setMute();
  function hud() { q('moves').textContent = S.moves; q('fog').textContent = fogLeft(); q('score').textContent = S.score.toLocaleString('vi-VN'); q('mbox').classList.toggle('low', S.moves <= 5); }
  function start() {
    SFX.wake();
    Object.assign(S, { mode: 'play', phase: 'fall', t0: gt, sel: null, swap: null, dying: [], born: [], chain: 0, moves: MOVES, score: 0, idle: gt, hint: null, shards: [], beams: [], texts: [] });
    S.fog = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
    fill(); hud(); show(null);
  }
  q('go').onclick = start; q('again').onclick = start; q('retry').onclick = start;

  // ---------- cỡ màn ----------
  function paintPhoto() {
    if (!photo.naturalWidth) return;
    const bw = Math.round(CELL * COLS * DPR), bh = Math.round(CELL * ROWS * DPR), k = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight);
    const sw = bw / k, sh = bh / k, sx = (photo.naturalWidth - sw) / 2, sy = (photo.naturalHeight - sh) * 0.3;
    sharp.width = misty.width = bw; sharp.height = misty.height = bh;
    sharp.getContext('2d').drawImage(photo, sx, sy, sw, sh, 0, 0, bw, bh);
    const tiny = document.createElement('canvas'); tiny.width = 14; tiny.height = 19; // thu rất nhỏ rồi phóng lên = mờ, chạy mọi trình duyệt
    tiny.getContext('2d').drawImage(sharp, 0, 0, 14, 19);
    const m = misty.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(tiny, 0, 0, bw, bh);
    m.fillStyle = 'rgba(30,18,58,.72)'; m.fillRect(0, 0, bw, bh);
  }
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const top = 74, bottom = 52;
    CELL = Math.max(24, Math.floor(Math.min((W - 16) / COLS, (H - top - bottom) / ROWS, 92)));
    BX = Math.round((W - CELL * COLS) / 2); BY = Math.round(top + Math.max(0, H - top - bottom - CELL * ROWS) / 2);
    paintPhoto();
  }
  addEventListener('resize', resize); resize();

  // ---------- cập nhật + vẽ ----------
  function update(dt) {
    let moving = false;
    for (const row of S.grid) for (const x of row) if (x && x.y < 0) { x.vy += dt * 0.00006; x.y += x.vy * dt; if (x.y >= 0) { x.y = 0; x.vy = 0; } else moving = true; }
    const t = gt - S.t0;
    if (S.phase === 'swap' && t >= T_SWAP) {
      const ms = matches();
      if (ms.length) { S.moves--; explode(ms); }
      else { exchange(...S.swap); S.phase = 'back'; S.t0 = gt; SFX.no(); }
    } else if (S.phase === 'back' && t >= T_SWAP) { S.swap = null; S.phase = 'idle'; S.idle = gt; }
    else if (S.phase === 'clear' && t >= T_CLEAR) drop();
    else if (S.phase === 'fall' && !moving && t >= 90) settle();
    if (S.mode === 'play' && S.phase === 'idle' && !S.hint && gt - S.idle > 5000) S.hint = findMove();
    for (const p of S.shards) { const k = dt / 1000; p.x += p.vx * k; p.y += p.vy * k; p.vy += 600 * k; p.rot += p.vr * k; }
    S.shards = S.shards.filter((p) => gt - p.born < p.life);
    S.beams = S.beams.filter((b) => gt - b.born < 380);
    S.texts = S.texts.filter((x) => gt - x.born < 900);
    S.shake = Math.max(0, S.shake - dt / 30);
  }

  const frame = (x, spin) => Math.floor((((x.seed + (spin ? gt * 0.02 : 0)) % FR) + FR) % FR);
  function drawGem(x, cx, cy, size, spin) {
    g.drawImage(SHEETS[x.k], frame(x, spin) * PX, 0, PX, PX, cx - size / 2, cy - size / 2, size, size);
    if (x.sp) { // đá Flash: vạch sáng chỉ hướng sẽ nổ, nhịp thở
      const pulse = 0.65 + 0.35 * Math.sin(gt * 0.008), len = CELL * 0.44, a = x.sp === 'row' ? [len, 0] : [0, len];
      g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = '#fff'; g.shadowBlur = 10;
      g.strokeStyle = rgb('255,255,255', pulse); g.lineWidth = Math.max(2, CELL * 0.06); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - a[0], cy - a[1]); g.lineTo(cx + a[0], cy + a[1]); g.stroke(); g.restore();
    }
  }
  function draw() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1a0e38'); bg.addColorStop(0.5, '#0b0716'); bg.addColorStop(1, '#2a1030');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (S.shake) g.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    const bw = CELL * COLS, bh = CELL * ROWS, won = S.mode === 'win', open = won ? clamp((gt - S.t0) / 900, 0, 1) : 0;
    if (!SHEETS || S.mode === 'load' || S.mode === 'menu' || !sharp.width) return;
    g.save(); g.beginPath(); g.roundRect(BX, BY, bw, bh, 12); g.clip();
    g.drawImage(sharp, BX, BY, bw, bh);
    const px = sharp.width / COLS, py = sharp.height / ROWS;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!S.fog[r][c]) continue;
      g.drawImage(misty, c * px, r * py, px, py, BX + c * CELL, BY + r * CELL, CELL + 0.5, CELL + 0.5);
      g.strokeStyle = 'rgba(244,235,220,.1)'; g.lineWidth = 1; g.strokeRect(BX + c * CELL + 0.5, BY + r * CELL + 0.5, CELL - 1, CELL - 1);
    }
    // đá
    g.globalAlpha = 1 - open;
    const t = clamp((gt - S.t0) / T_SWAP, 0, 1), die = S.phase === 'clear' ? clamp((gt - S.t0) / T_CLEAR, 0, 1) : 0;
    const dead = new Set(S.dying.map((d) => d.c + ',' + d.r));
    for (let r = 0; r < ROWS && open < 1; r++) for (let c = 0; c < COLS; c++) {
      const x = S.grid[r][c]; if (!x) continue;
      let [cx, cy] = center(c, r + x.y), size = CELL * 0.98;
      if ((S.phase === 'swap' || S.phase === 'back') && S.swap) {
        const [a, b] = S.swap, other = c === a[0] && r === a[1] ? b : c === b[0] && r === b[1] ? a : null;
        if (other) { const k = 1 - easeIO(t); cx += (other[0] - c) * CELL * k; cy += (other[1] - r) * CELL * k; }
      }
      if (dead.has(c + ',' + r)) { size *= (1 + die * 0.5) * (1 - die * die); }
      const sel = S.sel && S.sel[0] === c && S.sel[1] === r;
      const hint = S.hint && S.hint.some((h) => h[0] === c && h[1] === r);
      if (sel) { size *= 1.12; g.strokeStyle = '#ffd27a'; g.lineWidth = 2.5; g.strokeRect(cx - CELL * 0.45, cy - CELL * 0.45, CELL * 0.9, CELL * 0.9); }
      if (hint) size *= 1 + 0.12 * Math.abs(Math.sin(gt * 0.006));
      if (size > 1) drawGem(x, cx, cy, size, sel || hint || !!x.sp);
    }
    g.globalAlpha = 1; g.restore();
    g.strokeStyle = won ? rgb('255,210,122', 0.9) : 'rgba(244,235,220,.22)'; g.lineWidth = won ? 3 : 1.5; g.beginPath(); g.roundRect(BX - 2, BY - 2, bw + 4, bh + 4, 14); g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (const b of S.beams) { // tia Flash quét hàng / cột
      const k = (gt - b.born) / 380, th = CELL * 0.8 * (1 - k), [cx, cy] = center(b.c, b.r);
      const x0 = b.dir === 'row' ? BX : cx - th / 2, y0 = b.dir === 'row' ? cy - th / 2 : BY, w = b.dir === 'row' ? bw : th, h = b.dir === 'row' ? th : bh;
      g.fillStyle = rgb(b.col, 0.7 * (1 - k)); g.fillRect(x0, y0, w, h); g.fillStyle = rgb('255,255,255', 0.8 * (1 - k)); g.fillRect(x0 + (b.dir === 'row' ? 0 : th * 0.3), y0 + (b.dir === 'row' ? th * 0.3 : 0), b.dir === 'row' ? w : th * 0.4, b.dir === 'row' ? th * 0.4 : h);
    }
    for (const p of S.shards) { const k = (gt - p.born) / p.life; g.fillStyle = rgb(p.col, 1 - k); g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -p.sz); g.lineTo(p.sz * 0.5, p.sz * 0.6); g.lineTo(-p.sz * 0.5, p.sz * 0.6); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'source-over'; g.textAlign = 'center';
    for (const x of S.texts) {
      const k = (gt - x.born) / 900;
      g.font = "800 24px 'Manrope Variable', sans-serif"; g.lineWidth = 5; g.strokeStyle = rgb('11,7,22', 0.7 * (1 - k)); g.fillStyle = rgb('255,226,160', 1 - k * k);
      g.strokeText(x.big, clamp(x.x, 100, W - 100), x.y - 30 * k); g.fillText(x.big, clamp(x.x, 100, W - 100), x.y - 30 * k);
    }
  }
  function loop(now) { const dt = Math.min(50, now - last); last = now; gt += dt; update(dt); draw(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  (async () => {
    await Promise.all([document.fonts.ready, photo.decode().catch(() => {})]);
    await new Promise((r) => setTimeout(r, 30));
    SHEETS = PALS.map(sheetFor); paintPhoto(); S.mode = 'menu'; show('menu');
  })();

  // dùng khi kiểm tra tự động (giả lập thời gian)
  return { S, start, trySwap, findMove, matches, fogLeft, step(ms) { for (let i = 0; i < ms / 16; i++) { gt += 16; update(16); } draw(); } };
}
