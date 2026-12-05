// Game "Vũ Điệu Pha Lê" (tên cũ: Chém đá): đá tung từ dưới lên, vuốt để chém vỡ đôi. Đá 3D (gemgl.js), âm thanh file thật (chem-sfx.js).
// Gọi mountChemDa(phần tử) là chạy, CSS tự chèn. Bản chụp cũ ở san-da.js, giữ nguyên.
import { createGems } from './gemgl.js';
import { SHAPES, split, triangles, center, volume } from './gemcut.js';
import { RUN_TIME, RUN_MISS, MAX_LIVES, BOSS_HP, STAGES, WAVE_COUNT, POWERS, offer } from './chem-run.js';
import { LEVELS, CHAPTERS, loadStars, saveStars, unlocked, starsFor, starsByScore } from './chem-levels.js';
import { createSfx } from './chem-sfx.js';
import { createFx } from './chem-fx.js';
import { createBoom } from './chem-boom.js';
import { mountBook } from './chem-book.js';
import { createScenery } from './chem-bg.js';
import { GEMS } from '../core/gemcolors.js';

const SMOKE_PAL = { ramp: 1, d: [12, 11, 16], m: [56, 54, 64], l: [130, 128, 138], a: [72, 68, 82], g: '110,108,120', q: ['60,58,70', '90,88,100', '70,66,80'], t: ['150,148,160', '110,108,120', '90,88,100', '180,178,186'] };
// 8 màu thường (mỗi màu một dáng cho dễ phân biệt) · đặc biệt: vàng (thêm giây) · khói (hỏng phát) · trắng (nổ vùng) · đen (hố hút) · cầu vồng (phóng sét)
const PALS = [...['quick', 'blend', 'face', 'skin', 'makeup', 'color', 'curve', 'collage', 'light'].map((k) => GEMS[k]), SMOKE_PAL, GEMS.detail, GEMS.crop, GEMS.quick];
const SHAPE = ['thoi', 'nhon', 'lang', 'nuoc', 'thoi', 'nhon', 'lang', 'nuoc', 'nhon', 'thoi', 'nuoc', 'nuoc', 'thoi'];
const NC = 8, GOLD = 8, SMOKE = 9, FLASH = 10, HOLE = 11, BOW = 12, PX = 160, FR = 36; // PX, FR chỉ dùng cho đá phẳng khi máy không có WebGL
// đá quyền năng: băng (đóng băng) · nguyệt (quay chậm) · sao (mưa đá)
const ICE = 13, SLOW = 14, STAR = 15;
PALS.push(
  { ramp: 1, d: [20, 90, 140], m: [150, 225, 255], l: [255, 255, 255], a: [190, 240, 255], g: '170,235,255', q: ['90,190,255', '190,240,255', '140,200,255'], t: ['255,255,255', '200,245,255', '150,220,255', '230,250,255'] },
  { ramp: 1, d: [22, 14, 80], m: [92, 78, 220], l: [215, 205, 255], a: [60, 210, 200], g: '120,110,255', q: ['70,60,220', '120,110,255', '60,180,220'], t: ['255,255,255', '180,170,255', '120,230,230', '220,214,255'] },
  { ramp: 1, d: [130, 20, 90], m: [255, 120, 190], l: [255, 245, 200], a: [255, 200, 60], g: '255,150,200', q: ['255,90,170', '255,210,90', '255,140,220'], t: ['255,255,255', '255,220,110', '255,150,200', '255,245,200'] },
);
SHAPE.push('nuoc', 'lang', 'nhon');
const SIZES = [0.74, 1, 1.45]; // nhỏ · vừa · to (viên to tính gấp đôi)
const val = (s) => (s.size === 2 ? 2 : 1);
const TAG = { [GOLD]: 'gold', [SMOKE]: 'smoke', [FLASH]: 'flash', [HOLE]: 'hole', [BOW]: 'bow', [ICE]: 'ice', [SLOW]: 'slow', [STAR]: 'star' }; // đá có hiệu ứng riêng
const FORMS = Object.keys(SHAPES); // đá màu thường lấy ngẫu nhiên đủ 14 dáng
const FREEZE_MS = 4500, SLOW_MS = 6000, DUR = 60000, LIVES = 3, MISS_PER_LIFE = 8, FEVER_NEED = 30, FEVER_MS = 7000;
const WAVES = [
  { name: 'Nắng sớm', gap: 1250, count: [1, 3], smoke: 0.05, cols: [0, 1, 2, 3] },
  { name: 'Giờ vàng', gap: 1100, count: [2, 4], smoke: 0.1, cols: [4, 5, 6, 0, 1] },
  { name: 'Đêm sao', gap: 950, count: [2, 5], smoke: 0.14, cols: [2, 3, 5, 6, 7] },
];
const RANKS = [[0, 'Tay dao tập sự'], [3000, 'Tay dao vững'], [8000, 'Thợ cắt pha lê'], [16000, 'Bậc thầy đường kiếm']];
const TRAIL_MS = 190;
// [màu thân, màu đuôi] theo độ dài combo
const TRAIL = [['120,200,255', '150,110,255'], ['190,140,255', '255,110,220'], ['255,120,210', '255,190,90'], ['255,205,90', '255,100,160']];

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
.sd-fever{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 80px);left:50%;translate:-50% 0;width:min(320px,70%);text-align:center;pointer-events:none;opacity:0;transition:opacity .3s;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,235,220,.65);white-space:nowrap}
.sd-fever.on{opacity:1}
.sd-fever .sd-bar{margin-bottom:5px}
.sd-fever i{background:linear-gradient(90deg,#ffd27a,#ff9ee6)}
.sd-fever.hot{color:#ffd27a}
.sd-ctl{position:absolute;bottom:max(8px,env(safe-area-inset-bottom));z-index:5;white-space:nowrap;padding:8px 14px;border-radius:999px;border:1px solid rgba(244,235,220,.18);background:rgba(20,12,36,.55);color:#f4ebdc;font:600 12px 'Manrope Variable',sans-serif;cursor:pointer}
.sd-ctl.mute{right:8px}.sd-ctl.full{right:112px}
.sd-fulltip{position:absolute;right:8px;bottom:calc(max(8px,env(safe-area-inset-bottom)) + 44px);z-index:6;padding:12px 16px;border-radius:14px;background:#f4f0ff;color:#1d1240;font:600 12.5px/1.7 'Manrope Variable',sans-serif;white-space:nowrap;text-align:center;opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s}
.sd-fulltip.on{opacity:1;visibility:visible}.sd-ctl.pause{left:8px;opacity:0;pointer-events:none;transition:opacity .3s}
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
.sd-lives{display:flex;gap:6px;justify-content:flex-end;padding-top:5px}
.sd-lives i{width:14px;height:14px;rotate:45deg;border-radius:3px;background:linear-gradient(135deg,#ffd27a,#ff9ee6);box-shadow:0 0 10px rgba(255,158,230,.6)}
.sd-lives i.off{background:rgba(244,235,220,.16);box-shadow:none}
.sd-miss{display:block;font-size:11px;margin-top:4px;color:rgba(244,235,220,.6)}
.sd-opts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:-8px 0 18px}
.sd-opts button{font:700 12px 'Manrope Variable',sans-serif;white-space:nowrap;padding:9px 14px;border-radius:999px;cursor:pointer;color:rgba(244,235,220,.6);background:rgba(244,235,220,.05);border:1px solid rgba(244,235,220,.16)}
.sd-opts button:disabled{opacity:.35;cursor:default}
.sd-opts button[aria-pressed=true]{color:#fff;border-color:#ffd27a;background:rgba(255,190,80,.18)}
.sd-links{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.sd .off.sd-btn,.sd .off.sd-stars{display:none}
.sd-btns.row{flex-direction:row;flex-wrap:wrap;justify-content:center}
.sd-card.wide{width:min(620px,100%);padding:22px 20px}
.sd h2{font-size:30px;font-weight:800;line-height:1.15;margin-top:4px;background:linear-gradient(90deg,#ffd27a,#ff9ee6 55%,#b89bff);-webkit-background-clip:text;background-clip:text;color:transparent}
.sd-path{display:flex;justify-content:center;align-items:flex-start;gap:6px;margin:10px 0 14px}
.sd-path button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:7px;background:none;border:0;color:#f4ebdc;font-family:'Manrope Variable',sans-serif;cursor:pointer;padding-top:6px}
.sd-path button:nth-child(even){padding-top:30px}
.sd-node{width:42px;height:42px;rotate:45deg;border-radius:12px;display:grid;place-items:center;border:1.5px solid rgba(244,235,220,.3);background:linear-gradient(135deg,rgba(158,107,255,.45),rgba(255,158,230,.18));transition:transform .15s,box-shadow .2s}
.sd-node b{rotate:-45deg;font-size:17px;font-weight:600}
.sd-path button.on .sd-node{border-color:#ffd27a;color:#1a0f2e;background:linear-gradient(135deg,#ffd27a,#ff9ee6);box-shadow:0 0 24px rgba(255,190,122,.7);transform:scale(1.12)}
.sd-path button:disabled{cursor:default;opacity:.38}
.sd-path em{font-style:normal;font-size:11px;font-weight:700;line-height:1.3;color:rgba(244,235,220,.75)}
.sd-stars{display:flex;gap:5px;justify-content:center;margin-top:3px}
.sd-stars i{width:8px;height:8px;rotate:45deg;border-radius:2px;background:#ffd27a;box-shadow:0 0 8px rgba(255,210,122,.8)}
.sd-stars i.off{background:rgba(244,235,220,.18);box-shadow:none}
.sd-stars.big{gap:18px;margin:14px 0 6px}.sd-stars.big i{width:22px;height:22px;border-radius:5px}
.sd-stars.big i:nth-child(2){translate:0 -6px}
.sd-task{font-size:18px;font-weight:800;color:#ffd27a}
.sd-news{font-size:13px;line-height:1.55;margin-top:4px;color:rgba(244,235,220,.82)}
.sd-meta{font-size:12px;margin:6px 0 14px;color:rgba(244,235,220,.55)}
.sd-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:18px}
.sd-cards button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:20px 10px;border-radius:18px;cursor:pointer;color:#f4ebdc;font-family:'Manrope Variable',sans-serif;border:1.5px solid rgba(var(--c),.55);background:linear-gradient(180deg,rgba(var(--c),.24),rgba(var(--c),.05));box-shadow:0 0 24px rgba(var(--c),.18);transition:transform .15s,box-shadow .2s}
.sd-cards button:hover{transform:translateY(-4px);box-shadow:0 0 34px rgba(var(--c),.55)}
.sd-cards button:active{transform:scale(.96)}
.sd-cards i{width:34px;height:34px;rotate:45deg;border-radius:9px;margin:2px 0 8px;background:linear-gradient(135deg,#fff,rgb(var(--c)));box-shadow:0 0 22px rgba(var(--c),.9)}
.sd-cards b{font-size:17px;font-weight:800;white-space:nowrap}
.sd-cards small{font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:rgb(var(--c));white-space:nowrap}
.sd-cards span{font-size:12.5px;line-height:1.5;color:rgba(244,235,220,.82)}
@media (max-width:520px){.sd-cards{grid-template-columns:1fr}.sd-cards button{padding:14px}.sd-cards i{display:none}}
/* nút gọn: chính là viên thuốc trắng ngà, phụ chỉ viền mảnh */
.sd-btn{background:#f4f0ff;color:#1d1240;box-shadow:none;font-weight:700;transition:background-color .2s,border-color .2s,transform .15s;text-decoration:none}
.sd-btn:hover{background:#fff}
.sd-btn.ghost{background:transparent;color:#efe9ff;border:1px solid #ffffff2e}
.sd-btn.ghost:hover{background:#ffffff0d;border-color:#ffffff80}
.sd-btn:focus-visible{outline:2px solid #c3a6ff;outline-offset:4px}
/* màn đầu: tên ở giữa, tám viên đặc biệt quanh vòng quỹ đạo */
.sd-panel[data-p=menu]{padding:0;background:radial-gradient(55% 60% at 50% 48%,#241648,#140d2b 58%,#0a0719)}
.sd-home{margin:auto;min-height:100%;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px 12px}
.sd-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;max-width:100%}
.sd-hero h1{margin:0;display:flex;flex-direction:column;align-items:center;background:none;-webkit-text-fill-color:currentColor;color:#fbf8ff;font-weight:200;line-height:1.16;letter-spacing:-.01em}
.sd-hero h1 span{font-size:clamp(34px,4.4vw,54px);white-space:nowrap}
/* "Pha Lê" bị chém đôi: lưỡi sáng quét qua, hai nửa trượt theo đường cắt rồi liền lại */
.sd-hero h1 strong{position:relative;display:block;font-size:clamp(58px,8vw,100px);font-weight:600;letter-spacing:-.035em;line-height:1.18;white-space:nowrap}
.sd-hero h1 strong i{display:block;font-style:normal;padding:0 .06em;background:linear-gradient(180deg,#fff 35%,#cbb8f5);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.sd-hero h1 strong i:first-child{clip-path:polygon(-10% -10%,110% -10%,110% 37%,-10% 69%);animation:sdUp 5.5s infinite}
.sd-hero h1 strong i+i{position:absolute;inset:0;clip-path:polygon(-10% 69%,110% 37%,110% 110%,-10% 110%);animation:sdDown 5.5s infinite}
.sd-hero h1 strong b{position:absolute;inset:0 -16%;pointer-events:none;filter:drop-shadow(0 0 6px #b99cff) drop-shadow(0 0 2px #fff);animation:sdBlade 5.5s infinite}
.sd-hero h1 strong b::before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fff 25%,#fff 75%,transparent);clip-path:polygon(0 70.6%,50% 52.2%,100% 35.4%,50% 54.2%)}
@keyframes sdBlade{0%,7%{clip-path:inset(-20% 100% -20% 0);opacity:1}12%{clip-path:inset(-20% 0 -20% 0);opacity:1}24%{clip-path:inset(-20% 0 -20% 0);opacity:0}100%{opacity:0}}
@keyframes sdUp{0%,10%{translate:0 0}13%{translate:.11em -.04em}20%,74%{translate:.07em -.022em;animation-timing-function:cubic-bezier(.6,0,.3,1)}86%,100%{translate:0 0}}
@keyframes sdDown{0%,10%{translate:0 0}13%{translate:-.07em .032em}20%,74%{translate:-.04em .016em;animation-timing-function:cubic-bezier(.6,0,.3,1)}86%,100%{translate:0 0}}
@media (prefers-reduced-motion:reduce){.sd-hero h1 strong i:first-child{animation:none;translate:.07em -.022em}.sd-hero h1 strong i+i{animation:none;translate:-.04em .016em}.sd-hero h1 strong b{display:none}}
.sd-hero .sd-lead{max-width:360px;font-size:13.5px;line-height:1.7;color:rgba(217,207,240,.68)}
.sd-hero .sd-btns .sd-btn{font-size:16px;padding:16px 42px;margin-top:4px}
.sd-hero .sd-links .sd-btn{padding:11px 22px;font-size:14px;font-weight:600}
.sd-hero .sd-opts{margin:4px 0 0;align-items:center;gap:4px 16px;max-width:380px}
.sd-hero .sd-opts button,.sd-hero .sd-opts a{display:flex;align-items:center;gap:7px;white-space:nowrap;padding:6px 2px;border:0;background:none;text-decoration:none;font:600 12px 'Manrope Variable',sans-serif;color:rgba(244,235,220,.45);cursor:pointer}
.sd-hero .sd-opts button::before{content:'';width:8px;height:8px;rotate:45deg;border-radius:2px;background:rgba(244,235,220,.2)}
.sd-hero .sd-opts button[aria-pressed=true]{color:rgba(244,235,220,.85);background:none}
.sd-hero .sd-opts button[aria-pressed=true]::before{background:#c3a6ff;box-shadow:0 0 8px #c3a6ff}
.sd-hero .sd-opts a{text-decoration:underline;text-underline-offset:4px}
.sd-hero .sd-tag{font-size:10px;color:rgba(244,235,220,.35)}
.sd-ring{display:contents}
.sd-gm{position:absolute;width:92px;height:92px;translate:-50% -50%}
.sd-gm span{position:absolute;top:50%;translate:0 -50%;width:150px;font-size:12.5px;line-height:1.5;color:rgba(236,228,255,.85);text-shadow:0 1px 8px #0a0719,0 0 4px #0a0719}
.sd-gm b{display:block;font-size:15px;font-weight:800;white-space:nowrap;color:rgb(var(--c));text-shadow:0 0 14px rgba(var(--c),.7)}
.sd-gm.l span{right:calc(100% + 18px);text-align:right}
.sd-gm.r span{left:calc(100% + 18px);text-align:left}
.sd canvas.sd-bookcv{z-index:5;pointer-events:none;transition:opacity .35s;cursor:auto}
@media (max-width:979px){
  .sd-home{justify-content:flex-start;padding:30px 12px 70px}
  .sd-ring{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 4px;width:min(600px,100%);margin-top:8px}
  .sd-gm{position:static;translate:none;width:auto;height:auto;display:flex;flex-direction:column;align-items:center}
  .sd-gm::before{content:'';display:block;width:76px;height:80px}
  .sd-gm span,.sd-gm.l span,.sd-gm.r span{position:static;translate:none;width:auto;text-align:center;font-size:11px}
  .sd-gm b{font-size:12.5px}
}
@media (max-width:520px){.sd-ring{grid-template-columns:repeat(2,minmax(0,1fr))}.sd-hero .sd-links .sd-btn{padding:10px 18px;font-size:13px}}
/* ba chế độ chơi */
.sd-modes{display:flex;flex-direction:column;gap:8px;width:min(330px,100%);margin-top:2px}
.sd .sd-modes h2{margin:0 0 2px;font-size:13px;font-weight:700;background:none;color:#fff;-webkit-text-fill-color:#fff}
.sd-mode{display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;cursor:pointer;font-family:'Manrope Variable',sans-serif;color:#f4efff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.34);border-radius:16px;padding:10px 16px;transition:background-color .2s,border-color .2s,transform .15s}
.sd-mode:hover{background:rgba(255,255,255,.15);border-color:#fff;transform:translateY(-2px)}
.sd-mode:active{transform:scale(.98)}
.sd-mode:focus-visible{outline:2px solid #c3a6ff;outline-offset:3px}
.sd-mode b{display:block;font-size:15px;font-weight:800;white-space:nowrap}
.sd-mode small{display:block;font-size:11.5px;line-height:1.5;opacity:.72}
.sd-mode i{flex:none;width:9px;height:9px;rotate:45deg;border-top:2px solid currentColor;border-right:2px solid currentColor}
.sd-mode.main{background:#f4f0ff;border-color:#f4f0ff;color:#1d1240}
.sd-mode.main:hover{background:#fff}
.sd a.sd-site,.sd a.sd-home-link{font:600 12px 'Manrope Variable',sans-serif;white-space:nowrap;color:rgba(244,239,255,.82);text-decoration:none}
.sd a.sd-site{position:absolute;top:12px;left:12px;z-index:2;padding:8px 14px;border:1px solid rgba(255,255,255,.2);border-radius:99px;background:rgba(10,7,25,.55)}
.sd a.sd-home-link{display:inline-block;margin-top:6px;text-decoration:underline;text-underline-offset:4px}
.sd-card>a.sd-home-link{margin-top:14px}
.sd a.sd-site:hover,.sd a.sd-home-link:hover{color:#fff;border-color:#fff}
/* các bảng còn lại cùng kiểu màn đầu: nền tím đêm, chữ trắng, viền mảnh */
.sd-panel{background:rgba(10,7,25,.62)}
.sd-card{background:rgba(24,15,48,.86);border-color:rgba(255,255,255,.12);box-shadow:0 24px 60px rgba(5,3,14,.55)}
.sd .sd-card h2,.sd-rank{background:none;color:#fbf8ff;-webkit-text-fill-color:#fbf8ff;font-weight:600;letter-spacing:-.02em}
.sd-tag{color:rgba(217,207,240,.6)}
.sd-task{color:#fff}
.sd-best.new{color:#fff}
.sd-opts button[aria-pressed=true]{color:#1d1240;background:#f4f0ff;border-color:#f4f0ff}
.sd-node{border-color:rgba(255,255,255,.3);background:rgba(255,255,255,.07)}
.sd-path button.on .sd-node{border-color:#fff;color:#1d1240;background:#f4f0ff;box-shadow:0 0 18px rgba(195,166,255,.6)}
.sd-stars i{background:#f4f0ff;box-shadow:0 0 8px rgba(195,166,255,.9)}
.sd-stars i.off{background:rgba(255,255,255,.14);box-shadow:none}
.sd-stats div{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
.sd-cards button{border-color:rgba(255,255,255,.18);border-width:1px;background:rgba(255,255,255,.05)}
.sd-cards button:hover{border-color:#fff;background:rgba(255,255,255,.1);box-shadow:none}
.sd-load .sd-bar i{background:#f4f0ff}
@media (max-width:979px){.sd-home{padding-top:60px}}
`;

const HTML = `
<canvas></canvas>
<div class="sd-hud">
  <div class="sd-box"><small>Điểm</small><b class="num" data-k="score">0</b></div>
  <div class="sd-time"><div class="sd-bar" data-k="tbar"><i data-k="bar"></i></div><div class="sd-tl"><b class="num" data-k="tl">60</b><span data-k="wave"></span></div></div>
  <div class="sd-box r"><small>Mạng</small><div class="sd-lives" data-k="lives"></div><span class="sd-miss num" data-k="miss"></span></div>
</div>
<div class="sd-fever" data-k="fever"><div class="sd-bar"><i data-k="fbar" style="transform:scaleX(0)"></i></div><span data-k="ftext">Bùng sáng</span></div>
<button class="sd-ctl pause" data-k="pause">Menu</button>
<button class="sd-ctl mute" data-k="mute"></button>
<button type="button" class="sd-ctl full" data-k="full">Toàn màn hình</button>
<div class="sd-fulltip" data-k="fulltip" role="status">iPhone chưa cho phóng to ở đây.<br>Bấm nút Chia sẻ của Safari,<br>chọn “Thêm vào MH chính”.</div>

<div class="sd-panel" data-p="menu"><div class="sd-home">
  <a class="sd-site" href="https://xuanhaophoto.com/">Trang chủ Xuân Hào</a>
  <div class="sd-hero">
    <h1><span>Vũ Điệu</span><strong><i>Pha Lê</i><i aria-hidden="true">Pha Lê</i><b aria-hidden="true"></b></strong></h1>
    <p class="sd-lead">Vuốt ngang qua đá để chém. Một nhát từ 3 viên là combo, 3 viên cùng màu liên tiếp thì cả màu nổ theo.</p>
    <div class="sd-modes" role="group" aria-labelledby="sdModes">
      <h2 id="sdModes">Chọn chế độ chơi</h2>
      <button type="button" class="sd-mode main" data-k="runGo"><span><b>Chém + chọn phép</b><small>20 đợt, 24 phép để chọn, 5 trận trùm</small></span><i aria-hidden="true"></i></button>
      <button type="button" class="sd-mode" data-k="journey"><span><b>Hành trình</b><small>40 màn, 8 chương, chấm sao theo điểm</small></span><i aria-hidden="true"></i></button>
      <button type="button" class="sd-mode" data-k="go"><span><b>Tự do 60 giây</b><small>Chém cho đã, phá kỷ lục</small></span><i aria-hidden="true"></i></button>
    </div>
    <div class="sd-opts"><button type="button" data-k="optSmoke"></button><button type="button" data-k="optHole"></button><a href="./nghe-thu.html">Chọn âm thanh</a></div>
    <div class="sd-tag">Trò chơi của Xuân Hào</div>
  </div>
  <div class="sd-ring">
    <div class="sd-gm l" style="--c:130,220,255" data-fx="ice" data-pal="curve" data-shape="lang"><span><b>Đá băng</b>Đóng băng cả màn</span></div>
    <div class="sd-gm l" style="--c:178,155,255" data-fx="slow" data-pal="quick" data-shape="kimcuong"><span><b>Đá nguyệt</b>Thời gian quay chậm</span></div>
    <div class="sd-gm l" style="--c:255,145,220" data-fx="star" data-pal="color" data-shape="ngoisao"><span><b>Đá sao</b>Gọi trận mưa đá</span></div>
    <div class="sd-gm l" style="--c:255,208,100" data-fx="gold" data-pal="light" data-shape="batdien"><span><b>Đá vàng</b>Thêm 3 giây</span></div>
    <div class="sd-gm r" style="--c:228,238,255" data-fx="flash" data-pal="detail" data-shape="thoi"><span><b>Đá chớp</b>Nổ lan viên gần</span></div>
    <div class="sd-gm r" style="--c:208,125,255" data-fx="hole" data-pal="quick" data-shape="batdien"><span><b>Đá đen</b>Hút đá quanh nó</span></div>
    <div class="sd-gm r" style="--c:130,240,205" data-fx="bow" data-pal="color" data-shape="lang"><span><b>Đá cầu vồng</b>Sét đánh cả một màu</span></div>
    <div class="sd-gm r" style="--c:255,105,120" data-fx="smoke" data-pal="crop" data-shape="nhon"><span><b>Đá khói</b>Viền đỏ, đừng chém</span></div>
  </div>
</div></div>

<div class="sd-panel off" data-p="map"><div class="sd-card wide">
  <div class="sd-tag">Hành trình</div>
  <h2 data-k="chapter"></h2>
  <div class="sd-opts" data-k="tabs" style="margin:12px 0 2px"></div>
  <div class="sd-path" data-k="path"></div>
  <p class="sd-task" data-k="lTask"></p>
  <p class="sd-news" data-k="lNews"></p>
  <p class="sd-meta" data-k="lTime"></p>
  <div class="sd-btns row"><button class="sd-btn" data-k="play"></button><button class="sd-btn ghost" data-k="back">Về menu chọn chế độ</button></div>
  <a class="sd-home-link" href="https://xuanhaophoto.com/">Về trang chủ Xuân Hào</a>
</div></div>

<div class="sd-panel off" data-p="pick"><div class="sd-card wide">
  <div class="sd-tag" data-k="pickTag"></div>
  <h2>Chọn phép</h2>
  <div class="sd-cards" data-k="cards"></div>
  <div class="sd-btns" style="margin-top:18px"><button class="sd-btn ghost" data-to="menu">Về menu chọn chế độ</button></div>
</div></div>

<div class="sd-panel off" data-p="pause"><div class="sd-card">
  <div class="sd-tag">Tạm dừng</div>
  <p class="sd-lead" style="margin:12px 0 22px">Đá vẫn đứng yên chờ anh chị.</p>
  <div class="sd-btns"><button class="sd-btn" data-k="resume">Chơi tiếp</button><button class="sd-btn ghost" data-k="quit">Về bản đồ</button><button class="sd-btn ghost" data-to="menu">Về menu chọn chế độ</button><a class="sd-home-link" href="https://xuanhaophoto.com/">Về trang chủ Xuân Hào</a></div>
</div></div>

<div class="sd-panel off" data-p="over"><div class="sd-card">
  <div class="sd-tag" data-k="fWhy">Hết giờ</div>
  <div class="sd-stars big off" data-k="overStars"></div>
  <div class="sd-big num" data-k="fScore">0</div>
  <div class="sd-rank" data-k="fRank"></div>
  <div class="sd-best" data-k="fBest"></div>
  <div class="sd-stats">
    <div><b class="num" data-k="sCut">0</b><span>Đá đã chém</span></div>
    <div><b class="num" data-k="sCombo">0</b><span>Nhát to nhất</span></div>
    <div><b class="num" data-k="sChain">0</b><span>Nổ dây chuyền</span></div>
  </div>
  <div class="sd-btns">
    <button class="sd-btn off" data-k="next">Màn tiếp theo</button>
    <button class="sd-btn" data-k="again">Chơi lại</button>
    <button class="sd-btn ghost" data-k="toMap">Bản đồ</button>
    <button class="sd-btn ghost" data-to="menu">Về menu chọn chế độ</button>
    <a class="sd-home-link" href="https://xuanhaophoto.com/">Về trang chủ Xuân Hào</a>
  </div>
</div></div>
`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rgb = (s, a) => `rgba(${s},${a})`;
const fmt = (n) => n.toLocaleString('vi-VN');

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

// home = link về trang chủ · sounds = trang chọn âm thanh (chỉ bản thử có; web để '' thì ẩn link)
export function mountChemDa(root, { home = 'https://xuanhaophoto.com/', sounds = './nghe-thu.html' } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  root.classList.add('sd'); root.innerHTML = HTML;
  root.querySelectorAll('a.sd-site,a.sd-home-link').forEach((a) => (a.href = home));
  const snd = root.querySelector('a[href="./nghe-thu.html"]'); if (snd) { if (sounds) snd.href = sounds; else snd.remove(); }
  mountBook(root, root.querySelector('[data-p=menu]'));
  const q = (k) => root.querySelector(`[data-k="${k}"]`), panels = [...root.querySelectorAll('[data-p]')];
  const show = (name) => panels.forEach((p) => p.classList.toggle('off', p.dataset.p !== name));
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), aur = document.createElement('canvas'), ag = aur.getContext('2d');
  const el = Object.fromEntries(['score', 'bar', 'tbar', 'tl', 'wave', 'fever', 'fbar', 'ftext', 'lives', 'miss'].map((k) => [k, q(k)]));
  const hud = root.querySelector('.sd-hud'), pauseBtn = q('pause'), muteBtn = q('mute');

  let muted = localStorage.getItem('chemDaMute') === '1';
  const SFX = createSfx(() => muted);
  let W = 0, H = 0, DPR = 1, gt = 0, last = performance.now();
  const GEM3D = createGems(), SHEETS = GEM3D ? null : PALS.map(flatSheet);
  const fpsEl = /[?&]fps/.test(location.search) ? root.appendChild(Object.assign(document.createElement('div'), { style: 'position:absolute;left:8px;bottom:48px;font:600 12px monospace;color:#ffd27a;pointer-events:none' })) : null;
  let fpsN = 0, fpsT = 0, fpsWorst = 0;
  const OPT = () => opt;
  const mouse = { x: -999, y: -999, type: 'mouse', down: false };
  const S = { mode: 'menu', paused: false, freezeUntil: 0, slowEnd: 0, stormUntil: 0, nextGiant: 0, nextPower: 0, darts: [], stones: [], halves: [], chips: [], fx: [], splats: [], shards: [], rings: [], texts: [], queue: [], bolts: [], comets: [], sparks: [], holes: [], cuts: [], trail: [], banner: null, flash: 0, shake: 0, theme: 0, fever: 0, feverEnd: 0, slowUntil: 0, nextWave: 0, swing: null };
  const STARS = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.4 + Math.random() * 1.1, ph: Math.random() * 6.3 }));
  const AUR = [0, 1, 2].map((i) => PALS[0].q[i].split(',').map(Number));

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    GEM3D?.resize(cv.width, cv.height);
    aur.width = Math.max(8, Math.ceil(W / 8)); aur.height = Math.max(8, Math.ceil(H / 8));
  }
  addEventListener('resize', resize); resize();

  // ---------- tung đá ----------
  const base = () => clamp(Math.min(W, H) * 0.063, 28, 56);
  const gravity = () => H * 0.95;
  const waveAt = () => (S.mode !== 'play' ? 0 : Math.min(2, Math.floor((gt - S.start) / 20000)));
  const fevering = () => S.mode === 'play' && gt < S.feverEnd;
  const rules = () => (S.run ? STAGES[S.run.n] : S.lvl); // luật riêng của màn / đợt (null = chơi tự do)
  const conf = () => rules() || WAVES[waveAt()];
  const pow = (k) => S.run?.p[k] || S.lvl?.gift?.[k] || 0; // gift: phép tặng sẵn của màn Hành trình
  const feverNeed = () => Math.round(FEVER_NEED * [1, 0.75, 0.55, 0.4][pow('fever')]);
  const feverMs = () => FEVER_MS + 1500 * pow('fever');
  const rich = () => 1 + 0.3 * pow('rich');
  const missMax = () => (S.run ? RUN_MISS + 3 * pow('net') : S.lvl ? 6 : MISS_PER_LIFE);
  const reach = () => 1 + 0.35 * pow('wide');
  const perk = (type) => S.lvl?.goal.type === type; // thưởng riêng của màn Hành trình
  const live = () => S.stones.filter((s) => s.state === 'live' && s.y < H + s.r && s.y > -s.r * 0.6 && s.x > -s.r * 0.6 && s.x < W + s.r * 0.6); // chỉ đá đã vào màn

  // from: 'bottom' tung lên · 'top' rơi xuống · 'left'/'right' quăng ngang; free: đá thưởng, rớt không bị tính
  function toss(kind, delay = 0, from = 'bottom', free = false) {
    const giant = kind === 'giant', plain = !kind || giant, roll = Math.random();
    const size = giant ? 2 : kind === 'smoke' ? 1 : kind ? (kind === 'gold' ? 1 : 2) : roll < 0.18 ? 0 : roll < 0.88 ? 1 : 2;
    const r = base() * (giant ? 2.4 : [0.78, 1, 1.4][size] * (kind && size === 2 ? 0.85 : 1));
    const light = 1 - [0, 0.12, 0.2, 0.28][pow('feather')]; // phép Lông vũ: cùng độ cao nhưng bay chậm hơn
    let x = W * (giant ? 0.35 + Math.random() * 0.3 : 0.1 + Math.random() * 0.8), y = H + r + 4, gk = (giant ? 0.32 : 1) * light * light, vx, vy;
    if (from === 'top') { gk = 0.3 * light * light; y = -r - 4; vy = H * (0.1 + Math.random() * 0.14) * light; vx = (Math.random() - 0.5) * W * 0.08; }
    else if (from === 'left' || from === 'right') {
      const d = from === 'left' ? 1 : -1;
      gk = 0.6 * light * light; x = d > 0 ? -r : W + r; y = H * (0.42 + Math.random() * 0.36);
      vy = -Math.sqrt(2 * gravity() * gk * H * (0.14 + Math.random() * 0.24)); vx = d * W * (0.32 + Math.random() * 0.24) * light;
    } else {
      const G = gravity() * gk, apex = H * (giant ? 0.42 : 0.16 + Math.random() * 0.34);
      vy = -Math.sqrt(2 * G * (y - apex)); vx = giant ? (W / 2 - x) * 0.08 : ((W / 2 - x) / (-vy / G)) * (0.15 + Math.random() * 0.55);
    }
    const cols = conf().cols;
    let pi = cols[Math.floor(Math.random() * cols.length)];
    if (S.lvl?.goal.type === 'color' && Math.random() < 0.3) S.lastCol = pi = S.lvl.goal.col; // màu cần săn ra đủ nhiều
    if (S.lastCol != null && cols.includes(S.lastCol) && Math.random() < 0.45) pi = S.lastCol; // hay ra theo cụm cùng màu
    S.lastCol = pi;
    if (!plain) pi = { gold: GOLD, smoke: SMOKE, flash: FLASH, hole: HOLE, bow: BOW, ice: ICE, slow: SLOW, star: STAR }[kind];
    const hp = giant ? 9 : size === 2 && !kind ? 4 : 1;
    const shape = pi < NC ? FORMS[Math.floor(Math.random() * FORMS.length)] : SHAPE[pi];
    S.stones.push({ shape, x, y, r, size, giant, gk, hp, max: hp, pi, vx, vy, free, born: gt + delay,
      w: (0.7 + Math.random() * 1.3) * (giant ? 0.35 : size === 2 ? 0.65 : 1), a0: Math.random() * 6.28, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 6.3, state: 'wait', safe: 0 });
    if (giant) banner('Viên khổng lồ!', 'Chém liên tiếp cho vỡ', '255,214,122', 1100);
  }
  function wave() {
    const menu = S.mode !== 'play', L = menu ? null : rules(), W0 = menu ? WAVES[0] : conf(), fever = fevering(), storm = gt < S.stormUntil;
    const n = menu ? 1 : fever || storm ? 4 + Math.floor(Math.random() * 3) : W0.count[0] + Math.floor(Math.random() * (W0.count[1] - W0.count[0] + 1));
    const burstAll = Math.random() < 0.55; // cả chùm cùng lúc (dễ combo) hoặc rải lần lượt
    // kiểu ra đá của đợt này: 6 giây đầu chỉ tung từ dưới cho quen tay
    const way = Math.random(), early = !menu && gt - S.start < 6000, side = Math.random() < 0.5 ? 'left' : 'right';
    let pattern = storm ? 'top' : early ? 'bottom' : way < 0.48 ? 'bottom' : way < 0.66 ? 'top' : way < 0.86 ? side : 'cross';
    if (L && !storm && !L.ways.includes(pattern === 'left' || pattern === 'right' ? side : pattern)) pattern = L.ways[Math.floor(Math.random() * L.ways.length)];
    for (let i = 0; i < n; i++) {
      const from = pattern === 'cross' ? (i % 2 ? 'left' : 'right') : fever && i % 3 === 2 ? side : pattern;
      const roll = Math.random();
      let kind;
      if (L) { // trong màn: chỉ ra những loại đá đặc biệt màn đó có
        const k = Math.floor(roll / 0.05);
        kind = k < L.specials.length ? L.specials[k] : !fever && !storm && roll > 1 - L.smoke * (1 - [0, 0.3, 0.5, 0.7][pow('wind')]) ? 'smoke' : null;
      } else kind = menu ? null : roll < 0.022 ? 'gold' : roll < 0.044 ? 'flash' : roll < 0.064 ? 'hole' : roll < 0.084 ? 'bow' : roll < 0.124 ? 'ice' : roll < 0.158 ? 'slow' : roll < 0.188 ? 'star' : !fever && !storm && roll < 0.188 + W0.smoke ? 'smoke' : null;
      if ((kind === 'smoke' && !OPT().smoke) || (kind === 'hole' && !OPT().hole)) kind = null;
      if (kind === 'ice' || kind === 'slow' || kind === 'star') { // quyền năng thưa ra: cách nhau tối thiểu 11 giây
        if (gt < S.nextPower) kind = null; else S.nextPower = gt + 11000;
      }
      toss(kind, burstAll ? i * 40 : i * 190, from);
    }
    if (!menu && gt >= S.nextGiant) { toss('giant', 200); S.nextGiant = gt + (L ? 12000 : 19000 + Math.random() * 4000); }
    S.nextWave = gt + (menu ? 900 : fever || storm ? 620 : W0.gap) * (0.85 + Math.random() * 0.3);
  }

  const text = (x, y, big, small, col, size = 24) => S.texts.push({ x: clamp(x, 90, Math.max(90, W - 90)), y: Math.max(140, y), big, small, col, size, born: gt });
  const banner = (big, small, col = '244,235,220', len = 1300) => { S.banner = { big, small, col, born: gt, len }; };
  function burst(s, pal, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 260) * power;
      S.shards.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, sz: 3 + Math.random() * 8, col: pal.t[i % 4], born: gt, life: 500 + Math.random() * 500 });
    }
    if (S.shards.length > 520) S.shards.splice(0, S.shards.length - 520);
  }
  const comet = (x, y, tx, ty, pal) => { if (S.comets.length < 40) S.comets.push({ x, y, tx, ty, bx: x + (Math.random() - 0.5) * 220, by: y - 60 - Math.random() * 120, col: pal.g, born: gt, life: 520 + Math.random() * 220 }); };
  const spark = (x, y, r, col, life = 420) => { if (S.sparks.length < 90) S.sparks.push({ x, y, r, col, born: gt, life }); };

  // ---------- cắt đá thật: chém đâu gãy đó ----------
  const rx = (v, a) => { const c = Math.cos(a), n = Math.sin(a); return [v[0], c * v[1] - n * v[2], n * v[1] + c * v[2]]; };
  const ry = (v, a) => { const c = Math.cos(a), n = Math.sin(a); return [c * v[0] + n * v[2], v[1], -n * v[0] + c * v[2]]; };
  const rz = (v, a) => { const c = Math.cos(a), n = Math.sin(a); return [c * v[0] - n * v[1], n * v[0] + c * v[1], v[2]]; };
  const toWorld = (p, o) => rz(rx(ry([p[0] * 0.9, p[1], p[2] * 0.9], o.spin), o.tip), o.lean); // giống phép quay trong shader
  const pose = (s, pi) => mesh3d({ s: { ...s, state: 'live' }, y: s.y, sz: (2 * s.r) / 0.91, pi });
  const solidsOf = (s) => s.solids || SHAPES[s.shape].parts;

  // đường dao trên màn hình (A, B tính từ tâm viên) → mặt phẳng cắt trong hệ toạ độ của viên đá
  function planeOf(s, o, A, B) {
    const unit = (0.4 * o.d) / DPR, len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const nw = [-(B.y - A.y) / len, -(B.x - A.x) / len, 0], c = (nw[0] * A.x - nw[1] * A.y) / unit;
    const m = ry(rx(rz(nw, -o.lean), -o.tip), -o.spin), q = [m[0] * 0.9, m[1], m[2] * 0.9], L = Math.hypot(...q);
    const n = q.map((v) => v / L);
    let lo = 9, hi = -9; // chém sượt mép vẫn lấy được một miếng nhìn thấy
    for (const sd of solidsOf(s)) for (const f of sd.faces) for (const p of f.pts) { const d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return { n, c: clamp(c / L, lo + 0.16 * (hi - lo), hi - 0.16 * (hi - lo)) };
  }
  // cắt cả danh sách khối; mảnh quá vụn thì để nguyên cho đỡ nát
  function cutAll(list, n, c, min, only = 0) {
    const out = [];
    for (const sd of list) {
      const m = center(sd);
      if (only && (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] - c) * only < 0) { out.push(sd); continue; }
      const [a, b] = split(sd, n, c);
      if (a && b && volume(a) > min && volume(b) > min && out.length < 30) out.push(a, b); else out.push(sd);
    }
    return out;
  }
  const volOf = (list) => list.reduce((v, sd) => v + volume(sd), 0);
  const fragOf = (sd) => { const mid = center(sd); return { sd, mid, data: triangles([sd], mid) }; };

  // một nhát vào viên bự: nứt thật theo đường dao, các mảnh hé ra
  function crack(s, o, blade) {
    const list = solidsOf(s), pl = planeOf(s, o, blade.A, blade.B);
    s.solids = cutAll(list, pl.n, pl.c, volOf(list) * (s.giant ? 0.018 : 0.035));
    s.frags = s.solids.map(fragOf);
  }

  // vỡ hẳn: nhát chính đúng chỗ chém, thêm vài đường gãy phụ quanh điểm trúng
  function shatter(s, ang, pi, blade) {
    const o = pose(s, pi), unit = (0.4 * o.d) / DPR, total = volOf(solidsOf(s)), min = total * (s.max > 1 ? 0.015 : 0.05);
    const A = blade ? blade.A : { x: -Math.cos(ang) * s.r, y: -Math.sin(ang) * s.r }, B = blade ? blade.B : { x: -A.x, y: -A.y };
    const main = planeOf(s, o, A, B);
    let list = cutAll(solidsOf(s), main.n, main.c, min);
    const extra = !blade ? 3 : s.max > 1 ? 4 : s.size === 0 ? 0 : (s.size === 2 ? 2 : 1) + (blade.speed > 2 ? 1 : 0);
    const dir = Math.atan2(B.y - A.y, B.x - A.x), mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    for (let i = 0; i < extra; i++) {
      const a = dir + (i % 2 ? -1 : 1) * (0.6 + Math.random() * 0.9), px = mx * 0.6 + (Math.random() - 0.5) * s.r * 0.7, py = my * 0.6 + (Math.random() - 0.5) * s.r * 0.7;
      const pl = planeOf(s, o, { x: px, y: py }, { x: px + Math.cos(a) * s.r, y: py + Math.sin(a) * s.r });
      list = cutAll(list, pl.n, pl.c, min, !blade || s.max > 1 ? 0 : i % 2 ? 1 : -1);
    }
    const nx = -Math.sin(dir), ny = Math.cos(dir); // pháp tuyến đường chém trên màn hình (phía dương của mặt cắt)
    for (const sd of list) {
      const f = fragOf(sd), w = toWorld(f.mid, o), side = main.n[0] * f.mid[0] + main.n[1] * f.mid[1] + main.n[2] * f.mid[2] >= main.c ? 1 : -1, small = volume(sd) / total < 0.14;
      const push = 110 + Math.random() * 130, out = 130 + Math.random() * 170, rl = Math.hypot(w[0], w[1]) || 1, spinK = small ? 2.2 : 1;
      S.halves.push({ pi, data: f.data, shift: f.mid, x: s.x + w[0] * unit, y: s.y - w[1] * unit, sz: o.d / DPR, spin: o.spin, lean: o.lean, tip: o.tip, seed: o.seed,
        vx: s.vx * 0.5 + nx * side * push + (w[0] / rl) * out, vy: s.vy * 0.35 + ny * side * push - (w[1] / rl) * out - 120,
        ws: (Math.random() - 0.5) * 6 * spinK, wl: (1 + Math.random() * 2.4) * side * spinK, wt: (Math.random() - 0.5) * 5 * spinK, born: gt });
    }
    if (S.halves.length > 100) S.halves.splice(0, S.halves.length - 100);
    for (let i = 0, N = s.size === 2 ? 14 : s.size ? 7 : 4; i < N; i++) { // mạt pha lê 3D
      const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 420;
      S.chips.push({ pi, x: s.x + mx, y: s.y + my, sz: s.r * (0.16 + Math.random() * 0.36), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, spin: Math.random() * 6, lean: Math.random() * 6, tip: Math.random() * 6,
        ws: (Math.random() - 0.5) * 18, wl: (Math.random() - 0.5) * 16, wt: (Math.random() - 0.5) * 14, seed: Math.random() * 9, born: gt, life: 800 + Math.random() * 600 });
    }
    if (S.chips.length > 110) S.chips.splice(0, S.chips.length - 110);
    S.cuts.push({ x: s.x + mx, y: s.y + my, ang: dir, len: s.r * 5.2, born: gt, col: PALS[pi].g });
    if (blade) BOOM.slash(s.x + mx, s.y + my, dir, s.r, PALS[pi]);
  }

  const addFx = (o) => { S.fx.push({ born: gt, life: 700, vx: 0, vy: 0, g: 0, drag: 0.98, rot: Math.random() * 6, vr: 0, ...o }); if (S.fx.length > 380) S.fx.splice(0, S.fx.length - 380); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spray(n, x, y, v0, v1, make) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = rnd(v0, v1); addFx({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...make(i, a) }); } }
  function blast(s, pi) {
    const pal = PALS[pi], col = pal.g, { x, y } = s, k = s.size === 2 ? 1.45 : s.size ? 1 : 0.75, N = (n) => Math.round(n * k);
    S.splats.push({ x, y, col, born: gt, r: s.r * 3.2, dots: Array.from({ length: 9 }, () => [rnd(-1.5, 1.5), rnd(-1.3, 1.3), rnd(0.15, 0.55)]) }); // vệt sáng loang lại trên nền
    if (S.splats.length > 14) S.splats.shift();
    const big = s.size === 2 || pi === ICE || pi === FLASH || pi === STAR || pi === GOLD;
    if (pi !== SMOKE) BOOM.explode(x, y, s.r, pal, big ? 1.6 : s.size ? 1 : 0.7);
    if (big) S.punch = Math.max(S.punch || 0, 0.7);
    switch (pi) {
      case 0: // tím: ba vành phép xoay + bụi sao xoáy
        for (let i = 0; i < 3; i++) addFx({ type: 'orbit', x, y, size: s.r * (1.6 + i * 0.5), col: ['180,140,255', '255,160,230', '170,214,255'][i], rot: i * 1.05, vr: i % 2 ? 7 : -7, life: 650 });
        spray(N(18), x, y, 80, 300, () => ({ type: 'star', size: rnd(5, 13), col, drag: 0.94, life: rnd(500, 900) })); break;
      case 1: // cam: lửa bùng, than hồng bay lên
        spray(N(14), x, y, 40, 190, () => ({ type: 'flame', size: s.r * rnd(0.7, 1.4), col: Math.random() < 0.5 ? '255,110,0' : '255,190,40', g: -420, life: rnd(350, 650) }));
        spray(N(22), x, y, 120, 480, () => ({ type: 'dot', size: rnd(2, 5), col: '255,170,60', g: -160, life: rnd(600, 1100) })); break;
      case 2: // sapphire: sóng nước lan + giọt văng
        for (let i = 0; i < 3; i++) addFx({ type: 'ring', x, y, size: s.r * 0.8, col: '90,170,255', born: gt + i * 110, life: 600 });
        spray(N(26), x, y, 160, 520, () => ({ type: 'drop', size: rnd(3, 7), col: '100,180,255', g: 900, life: rnd(500, 900) })); break;
      case 3: // lục bảo: lá ngọc xoay rơi
        spray(N(18), x, y, 90, 330, () => ({ type: 'leaf', size: rnd(8, 17), col: Math.random() < 0.5 ? '40,220,120' : '150,255,180', g: 260, drag: 0.95, vr: rnd(-9, 9), life: rnd(800, 1300) })); break;
      case 4: // hồng ngọc: tia đỏ toé ra tứ phía
        for (let i = 0; i < 14; i++) addFx({ type: 'ray', x, y, size: s.r * rnd(2.4, 4.8), col: '255,60,90', rot: (i / 14) * Math.PI * 2 + rnd(-0.1, 0.1), life: rnd(260, 420) });
        spray(N(12), x, y, 120, 380, () => ({ type: 'star', size: rnd(6, 14), col: '255,110,130', drag: 0.93, life: rnd(400, 700) })); break;
      case 5: // cánh sen: bông hoa nở bung rồi cánh bay
        for (let i = 0; i < 8; i++) addFx({ type: 'petal', x, y, size: s.r * 1.7, col: '255,90,220', rot: (i / 8) * Math.PI * 2, vr: 2.2, life: 520 });
        spray(N(20), x, y, 80, 300, () => ({ type: 'petal', size: rnd(8, 16), col: Math.random() < 0.5 ? '255,130,230' : '190,120,255', g: 180, drag: 0.95, vr: rnd(-7, 7), life: rnd(800, 1200) })); break;
      case 6: // ngọc lam: gai băng đâm ra, tuyết rơi
        for (let i = 0; i < 6; i++) addFx({ type: 'spike', x, y, size: s.r * rnd(2.6, 3.6), col: '120,235,255', rot: (i / 6) * Math.PI * 2 + 0.3, life: 480 });
        spray(N(16), x, y, 60, 260, () => ({ type: 'flake', size: rnd(5, 11), col: '200,250,255', g: 150, drag: 0.94, vr: rnd(-4, 4), life: rnd(800, 1300) })); break;
      case ICE: // băng: gai băng và tuyết bung khắp
        for (let i = 0; i < 8; i++) addFx({ type: 'spike', x, y, size: s.r * rnd(2, 3.2), col: '170,235,255', rot: (i / 8) * Math.PI * 2 + rnd(-0.2, 0.2), life: 600 });
        spray(40, x, y, 120, 600, () => ({ type: 'flake', size: rnd(5, 14), col: '225,250,255', g: 90, drag: 0.93, vr: rnd(-4, 4), life: rnd(900, 1700) }));
        spray(16, x, y, 60, 380, () => ({ type: 'mist', size: s.r * rnd(1.6, 3), col: '255,255,255', drag: 0.92, vr: rnd(-1.5, 1.5), life: rnd(800, 1500) })); break;
      case 7: // cốm: bong bóng nổ lép bép
        spray(N(18), x, y, 40, 230, () => ({ type: 'bubble', size: rnd(6, 18), col: '200,255,70', g: -130, drag: 0.95, life: rnd(450, 1000) })); break;
      case SMOKE: // đá khói: cột khói đen cuộn lên
        spray(22, x, y, 40, 260, () => ({ type: 'smoke', size: s.r * rnd(1.4, 2.8), col: '0,0,0', g: -90, drag: 0.93, vr: rnd(-2, 2), life: rnd(800, 1500) }));
        spray(20, x, y, 150, 480, () => ({ type: 'dot', size: rnd(2, 4), col: '255,80,60', g: 200, life: rnd(500, 900) })); break;
      default: // đá đặc biệt và đá vàng: mưa sao
        spray(N(30), x, y, 150, 560, (i) => ({ type: 'star', size: rnd(6, 16), col: i % 2 ? col : '255,255,255', drag: 0.94, life: rnd(500, 1000) }));
    }
  }
  function drawSplats() {
    g.globalCompositeOperation = 'lighter';
    for (const p of S.splats) {
      const t = (gt - p.born) / 2200, a = 0.5 * (1 - t) * (1 - t);
      glow(p.col, p.x, p.y, p.r, a);
      for (const [dx, dy, r] of p.dots) glow(p.col, p.x + dx * p.r, p.y + dy * p.r + t * 26, p.r * r, a * 1.4);
    }
    g.globalCompositeOperation = 'source-over';
  }
  function drawBlasts() {
    g.globalCompositeOperation = 'lighter';
    for (const p of S.fx) {
      const t = (gt - p.born) / p.life;
      if (t < 0 || t >= 1) continue;
      const a = 1 - t * t, c = p.col, z = p.size;
      if (FX.particle(p, t, a)) { g.globalCompositeOperation = 'lighter'; continue; }
      if (p.type === 'disc') { glow(c, p.x, p.y, z * (0.5 + t), 1 - t); continue; }
      if (p.type === 'ring') { g.strokeStyle = rgb(c, 0.9 * (1 - t)); g.lineWidth = 6 * (1 - t) + 1; g.beginPath(); g.arc(p.x, p.y, z * (0.6 + 3.4 * Math.sqrt(t)), 0, Math.PI * 2); g.stroke(); continue; }
      if (p.type === 'glint') { star(p.x, p.y, z * (1 - t * 0.5), c, 1 - t); continue; }
      if (p.type === 'star') { star(p.x, p.y, z * (1.2 - t), c, a); continue; }
      if (p.type === 'dot' || p.type === 'flame') { glow(c, p.x, p.y, z * (p.type === 'flame' ? 1 - t * 0.7 : 2.4), a); if (p.type === 'dot') { g.fillStyle = rgb('255,240,200', a); g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); } continue; }
      g.save(); g.translate(p.x, p.y);
      g.fillStyle = rgb(c, a); g.strokeStyle = rgb(c, a); g.lineCap = 'round';
      if (p.type === 'drop') { g.rotate(Math.atan2(p.vy, p.vx)); g.beginPath(); g.ellipse(0, 0, z * 2.4, z * 0.75, 0, 0, Math.PI * 2); g.fill(); }
      else if (p.type === 'leaf' || p.type === 'petal') {
        g.rotate(p.rot); const w = p.type === 'leaf' ? 0.38 : 0.6, flip = Math.abs(Math.cos(p.rot * 1.7)) * 0.8 + 0.2;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(z * 0.7, -z * w * flip, z * 1.5, 0); g.quadraticCurveTo(z * 0.7, z * w * flip, 0, 0); g.fill();
        g.strokeStyle = rgb('255,255,255', a * 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(z * 0.15, 0); g.lineTo(z * 1.2, 0); g.stroke();
      } else if (p.type === 'ray') { g.rotate(p.rot); const r0 = z * Math.sqrt(t) * 0.8; for (const [lw, al] of [[9, 0.25], [3, 1]]) { g.lineWidth = lw * (1 - t); g.strokeStyle = rgb(c, a * al); g.beginPath(); g.moveTo(r0, 0); g.lineTo(r0 + z * 0.5 * (1 - t) + 6, 0); g.stroke(); } }
      else if (p.type === 'spike') { g.rotate(p.rot); const len = z * Math.min(1, t * 5), w = z * 0.13 * (1 - t); g.beginPath(); g.moveTo(0, -w); g.lineTo(len, 0); g.lineTo(0, w); g.fill(); g.fillStyle = rgb('255,255,255', a); g.beginPath(); g.moveTo(0, -w * 0.35); g.lineTo(len * 0.8, 0); g.lineTo(0, w * 0.35); g.fill(); }
      else if (p.type === 'flake') { g.rotate(p.rot); g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 3; i++) { const an = (i / 3) * Math.PI; g.moveTo(-Math.cos(an) * z, -Math.sin(an) * z); g.lineTo(Math.cos(an) * z, Math.sin(an) * z); } g.stroke(); }
      else if (p.type === 'bubble') { const rr = z * (t > 0.85 ? 1 + (t - 0.85) * 5 : 1); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); g.stroke(); g.fillStyle = rgb(c, a * 0.18); g.fill(); g.fillStyle = rgb('255,255,255', a); g.beginPath(); g.arc(-rr * 0.35, -rr * 0.35, rr * 0.18, 0, Math.PI * 2); g.fill(); }
      else if (p.type === 'orbit') { g.rotate(p.rot); g.lineWidth = 3.5 * (1 - t); g.beginPath(); g.ellipse(0, 0, z * (0.6 + t), z * 0.35 * (0.6 + t), 0, 0, Math.PI * 1.7); g.stroke(); }
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  }

  // phá một viên (do dao hoặc do phép)
  function smash(s, ang, byBlade, depth = 0, blade = null) {
    if (s.state === 'dead' || S.mode !== 'play') return;
    const kind = s.pi, pi = kind === BOW ? Math.floor(gt / 140 + s.ph) % NC : kind, pal = PALS[pi];
    s.state = 'dead';
    shatter(s, ang, pi, blade); blast(s, pi); burst(s, pal, s.size === 2 ? 18 : 8, s.size === 2 ? 1.4 : 1);
    S.shake = Math.min(16, S.shake + (s.size === 2 ? 9 : 3.5));
    if (byBlade) S.stopUntil = performance.now() + (s.size === 2 ? 85 : 40); // khựng một chút cho nhát chém có lực
    S.theme = pi; S.nCut++; if (S.lvl && kind === S.lvl.goal.col) S.nColor++;
    const mul = fevering() ? 2 : 1, pts = (byBlade ? (s.size === 2 ? 40 : s.size ? 20 : 30) : Math.min(200, 15 + depth * 10)) * mul * (perk('color') && kind === S.lvl.goal.col ? 3 : 1);
    S.score += Math.round(pts * rich()); comet(s.x, s.y, 36, 30, pal);
    SFX.play('vo', { rate: (s.size === 2 ? 0.8 : s.size ? 1 : 1.25) * (0.94 + Math.random() * 0.12), gap: 45 });
    if (!byBlade) S.nChain++;
    else if (!fevering() && ++S.fever >= feverNeed()) startFever();
    if (kind === ICE) {
      S.freezeUntil = gt + FREEZE_MS; S.frozeAt = performance.now(); S.flash = 0.9; banner('Đóng băng!', 'Đá đứng yên, chém thoả thích', '190,240,255', 1300); SFX.play('chuong', { i: 2, rate: 0.55, gap: 0 }); SFX.play('vo', { rate: 0.6, vol: 0.7, gap: 0 });
    }
    if (kind === SLOW) { S.slowEnd = gt + SLOW_MS; S.flash = 0.6; banner('Quay chậm', 'Thời gian trôi lờ đờ', '170,160,255', 1300); SFX.play('hut', { rate: 0.6, gap: 0 }); }
    if (kind === STAR) { S.stormUntil = gt + 4000; S.nextWave = gt; S.flash = 0.7; banner('Mưa đá!', 'Đá tuôn xuống, không có khói', '255,180,220', 1300); SFX.play('xu', { rate: 1.3, gap: 0 }); SFX.play('no', { rate: 1.3, vol: 0.6, gap: 0 }); }
    if (kind === GOLD) { const add = Math.min(3000, 15000 - S.bonus); S.bonus += add; S.end += add; text(s.x, s.y - 20, 'Đá vàng!', add ? '+3 giây' : '', '255,214,122'); SFX.play('xu'); }
    if (kind === FLASH) {
      const R = base() * 6; SFX.play('no', { gap: 150 }); S.flash = 1; S.shake = 14; spark(s.x, s.y, R, '255,255,255', 520);
      for (const o of live()) if (o !== s && o.pi !== SMOKE && Math.hypot(o.x - s.x, o.y - s.y) < R) queue(o, 90 + Math.random() * 120, depth + 1);
    }
    if (kind === HOLE) {
      const R = base() * 9; SFX.play('hut'); SFX.play('no', { delay: 0.45, rate: 0.7, gap: 0 }); S.holes.push({ x: s.x, y: s.y, r: R, born: gt });
      for (const o of live()) if (o !== s && Math.hypot(o.x - s.x, o.y - s.y) < R) { o.suck = { x: s.x, y: s.y }; queue(o, 430 + Math.random() * 120, depth + 1); }
    }
    if (kind === BOW) {
      const count = Array(NC).fill(0); for (const o of live()) if (o.pi < NC) count[o.pi]++;
      const target = count.indexOf(Math.max(...count)); S.flash = 0.8; S.shake = 10; SFX.play('set', { gap: 0 });
      live().filter((o) => o.pi === target).forEach((o, i) => { S.bolts.push({ x: s.x, y: s.y, to: o, col: PALS[target].g, born: gt + i * 60 }); queue(o, 160 + i * 60, depth + 1); });
    }
  }
  function queue(s, delay, depth) { if (s.giant) { s.hp = Math.max(1, s.hp - 2); return; } s.state = 'armed'; s.kind = s.pi; S.queue.push({ s, at: gt + delay, depth }); }
  function startFever() {
    S.fever = 0; S.feverEnd = gt + feverMs(); S.flash = 1; S.nextWave = gt;
    for (const s of live()) if (s.pi === SMOKE) { s.pi = Math.floor(Math.random() * NC); S.rings.push({ x: s.x, y: s.y, r0: s.r, col: '255,214,122', born: gt }); }
    banner('Bùng sáng!', 'Hết khói · đá tuôn như mưa · điểm ×2', '255,214,122', 1500); SFX.play('no', { rate: 1.15, gap: 0 });
  }
  function loseLife(why, x, y) {
    if (S.run?.dead) return; // trùm đã gục thì thôi
    S.lives--; S.shake = 18;
    if (S.lives <= 0 && pow('revive') && !S.run.revived) { // phép Hồi sinh: một lần mỗi ván
      S.run.revived = true; S.lives = 2; S.flash = 1; S.missed = 0; drawLives(); SFX.play('xu', { gap: 0 });
      for (const o of live()) if (o.pi === SMOKE) { o.pi = Math.floor(Math.random() * NC); S.rings.push({ x: o.x, y: o.y, r0: o.r, col: POWERS.revive.col, born: gt }); }
      banner('Hồi sinh!', 'Đứng dậy với 2 mạng', POWERS.revive.col, 1600); return;
    } text(x, y, why, 'mất 1 mạng', '255,130,140', 28); drawLives();
    if (S.lives <= 0) finish('Hết mạng');
  }
  const drawLives = () => { el.lives.innerHTML = Array.from({ length: Math.max(LIVES, S.lives || 0) }, (_, i) => `<i class="${i < S.lives ? '' : 'off'}"></i>`).join(''); el.miss.textContent = `rớt ${S.missed}/${missMax()}`; };

  // một đoạn đường dao từ điểm a tới b: ghi điểm lưỡi vào viên đá, ra khỏi viên mới cắt (đúng theo đường đi của dao)
  function slice(a, b) {
    if (S.mode !== 'play' || S.paused) return;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), speed = len / Math.max(4, b.t - a.t);
    if (len < 2 || speed < 0.25) return;
    if (speed > 1.1) SFX.play('chem', { rate: clamp(0.85 + speed * 0.08, 0.9, 1.3), vol: clamp(speed / 3, 0.35, 1), gap: 230 });
    for (const s of live()) {
      if (S.mode !== 'play') return;
      if (!s.mark) {
        if (gt < s.safe) continue;
        const k = clamp(((s.x - a.x) * dx + (s.y - a.y) * dy) / (len * len), 0, 1);
        if (Math.hypot(a.x + dx * k - s.x, a.y + dy * k - s.y) > s.r * 0.95 * reach()) continue;
        s.mark = { A: { x: a.x - s.x, y: a.y - s.y }, at: performance.now(), speed: 0 };
      }
      s.mark.B = { x: b.x - s.x, y: b.y - s.y }; s.mark.speed = Math.max(s.mark.speed, speed);
      if (Math.hypot(s.mark.B.x, s.mark.B.y) > s.r * 0.95 * reach()) strike(s);
    }
  }
  const commit = (age = 0) => { for (const s of live()) if (s.mark && performance.now() - s.mark.at >= age && S.mode === 'play') strike(s); };
  function strike(s) {
      const blade = s.mark; s.mark = null;
      if (!blade || s.state !== 'live') return;
      const ang = Math.atan2(blade.B.y - blade.A.y, blade.B.x - blade.A.x);
      if (s.pi === SMOKE) {
        if (S.run?.shield > 0) { // khiên đỡ: đá khói vỡ mà không mất mạng
          S.run.shield--; s.state = 'dead'; shatter(s, ang, SMOKE, blade); S.rings.push({ x: s.x, y: s.y, r0: s.r, col: POWERS.shield.col, born: gt }); text(s.x, s.y, 'Khiên đỡ!', `còn ${S.run.shield} lần`, POWERS.shield.col); SFX.play('chuong', { rate: 0.7, gap: 0 }); return;
        }
        s.state = 'dead'; shatter(s, ang, SMOKE, blade); burst(s, PALS[SMOKE], 40, 1.6); blast(s, SMOKE); S.flash = 0.5; SFX.play('bom');
        endSwing(); S.streak = 0; S.fever = Math.max(0, S.fever - 8); loseLife('Dính khói!', s.x, s.y); return;
      }
      const dmg = 1 + pow('hammer');
      if (s.hp > dmg) { // viên bự: mỗi nhát nứt thêm, nảy lên, tiếng cao dần
        s.hp -= dmg; s.safe = gt + 120; s.vy = Math.min(s.vy, -H * (s.giant ? 0.13 : 0.22)); s.vx *= 0.5; s.w *= 1.18; s.hit = gt;
        crack(s, pose(s, s.pi), blade);
        BOOM.slash(s.x + (blade.A.x + blade.B.x) / 2, s.y + (blade.A.y + blade.B.y) / 2, ang, s.r, PALS[s.pi]);
        const pal = PALS[s.pi];
        spark(s.x, s.y, s.r * 1.8, pal.g); burst(s, pal, 10, 0.8); S.cuts.push({ x: s.x + (blade.A.x + blade.B.x) / 2, y: s.y + (blade.A.y + blade.B.y) / 2, ang, len: s.r * 3.4, born: gt, col: pal.g });
        for (let i = 0; i < (s.giant ? 6 : 3); i++) S.chips.push({ pi: s.pi, x: s.x, y: s.y, sz: s.r * (0.12 + Math.random() * 0.2), vx: (Math.random() - 0.5) * 700, vy: -Math.random() * 500, spin: Math.random() * 6, lean: 0, tip: 0, ws: (Math.random() - 0.5) * 18, wl: (Math.random() - 0.5) * 16, wt: 6, seed: Math.random() * 9, born: gt, life: 800 });
        S.score += 10 * (fevering() ? 2 : 1); S.shake = Math.min(16, S.shake + 5); S.stopUntil = performance.now() + 45;
        SFX.play('vo', { rate: 1.1 + (s.max - s.hp) * 0.1, vol: 0.55, gap: 40 }); SFX.play('chuong', { rate: Math.pow(2, (s.max - s.hp) / 6), vol: 0.45, gap: 40 });
        return;
      }
      if (s.max > 1) { // nhát cuối: nổ tung
        const bonus = (s.giant ? (perk('giant') ? 1800 : 600) * (1 + pow('titan')) : 100) * (fevering() ? 2 : 1); S.score += bonus; if (s.giant) S.nGiant++;
        text(s.x, s.y - s.r, s.giant ? 'Vỡ tung!' : 'Nổ!', '+' + fmt(bonus), '255,214,122', s.giant ? 52 : 32);
        S.flash = s.giant ? 1 : 0.6; SFX.play('no', { rate: s.giant ? 0.75 : 1.1, gap: 0 }); S.slowUntil = performance.now() + (s.giant ? 800 : 280);
        BOOM.explode(s.x, s.y, s.r, PALS[s.pi], s.giant ? 2.6 : 1.8); S.punch = s.giant ? 1.4 : 0.9;
        if (s.giant) for (let i = 0; i < 6; i++) BOOM.explode(s.x + (Math.random() - 0.5) * s.r * 3, s.y + (Math.random() - 0.5) * s.r * 3, s.r * 0.45, PALS[(s.pi + i) % NC], 1, 120 + i * 90);
        for (let i = 0; i < (s.giant ? 4 : 2); i++) blast({ x: s.x + (Math.random() - 0.5) * s.r * 2, y: s.y + (Math.random() - 0.5) * s.r * 2, r: s.r * 0.6, size: 2 }, s.pi);
        for (let i = 0; i < (s.giant ? 26 : 8); i++) comet(s.x, s.y, Math.random() * W, Math.random() * H * 0.7, PALS[(s.pi + i) % NC]);
      }
      const col = s.pi < NC ? s.pi : null;
      if (s.boss) { if (S.run) S.run.dead = gt; S.slowUntil = performance.now() + 1400; }
      smash(s, ang, true, 0, blade);
      if (S.run || S.lvl?.gift) onCut(s);
      const w = (S.swing ||= { n: 0, x: s.x, y: s.y, t: gt }); w.n++; w.x = s.x; w.y = s.y; w.t = gt;
      SFX.play('chuong', { rate: Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(w.n - 1, 7)] / 12), vol: 0.5 + Math.min(0.5, w.n * 0.1), gap: 60 });
      if (col != null) { // 3 viên cùng màu liên tiếp: cả màu nổ theo
        S.streak = col === S.streakCol ? S.streak + 1 : 1; S.streakCol = col;
        if (S.streak >= (pow('chain') ? 2 : 3)) {
          S.streak = 0;
          const same = live().filter((o) => o.pi === col);
          if (same.length) {
            text(s.x, s.y + 40, 'Dây chuyền!', `${same.length} viên nổ theo`, PALS[col].g, 32); SFX.play('no', { rate: 1.25, vol: 0.7, gap: 150 });
            same.forEach((o, i) => { S.bolts.push({ x: s.x, y: s.y, to: o, col: PALS[col].g, born: gt + i * 50 }); queue(o, 120 + i * 70, i + 1); });
          }
        }
      }
  }
  // thưởng nhát to: đá rơi ào từ trên, rồi quăng chéo từ hai bên (không khói, rớt không mất gì)
  function barrage() {
    S.nextBarrage = gt + 9000; S.nextWave = Math.max(S.nextWave, gt + 2600);
    for (let i = 0; i < 7; i++) toss(null, 250 + i * 90, 'top', true);
    for (let i = 0; i < 5; i++) { toss(null, 1100 + i * 140, 'left', true); toss(null, 1170 + i * 140, 'right', true); }
    banner('Đá tràn về!', 'Trên rơi xuống, hai bên quăng vào', '255,214,122', 1200); SFX.play('xu', { rate: 1.2, gap: 0 });
  }
  // ---------- phép của chế độ chọn phép ----------
  const prey = (s, R = Infinity) => live().filter((o) => o !== s && o.pi !== SMOKE && Math.hypot(o.x - s.x, o.y - s.y) < R);
  function onCut(s) { // chỉ nhát dao mới kích phép, nổ theo thì không (khỏi nổ vô tận)
    const n = ++S.pcuts, fire = pow('fire'), zap = pow('zap'), shard = pow('shard'), frost = pow('frost');
    if (fire && Math.random() < [0.35, 0.6, 0.85][fire - 1]) {
      const R = base() * (2.6 + fire * 0.9);
      S.rings.push({ x: s.x, y: s.y, r0: R / 3.2, col: POWERS.fire.col, born: gt }); spark(s.x, s.y, R * 0.7, POWERS.fire.col, 460);
      spray(8 + fire * 5, s.x, s.y, 80, R * 2.4, () => ({ type: 'flame', size: rnd(6, 14), col: Math.random() < 0.5 ? '255,110,30' : '255,200,70', life: rnd(300, 620), g: -220, drag: 0.94 }));
      spray(6, s.x, s.y, 30, R, () => ({ type: 'smoke', size: rnd(30, 60), col: '0,0,0', g: -140, drag: 0.93, born: gt + 160, life: rnd(500, 900) }));
      prey(s, R).forEach((o) => { spray(7, o.x, o.y, 20, 120, () => ({ type: 'flame', size: o.r * rnd(0.8, 1.3), col: '255,140,40', g: -380, born: gt + 120, life: rnd(300, 560) })); queue(o, 90 + Math.random() * 130, 1); });
    }
    if (zap && n % [6, 4, 3][zap - 1] === 0) {
      const list = prey(s).sort(() => Math.random() - 0.5).slice(0, zap + 1);
      if (list.length) SFX.play('set', { vol: 0.7, gap: 120 });
      list.forEach((o, i) => { for (let k = 0; k < 2; k++) S.bolts.push({ x: s.x, y: s.y, to: o, col: POWERS.zap.col, born: gt + i * 60 + k * 70 }); spark(o.x, o.y, o.r * 2, POWERS.zap.col, 380); queue(o, 130 + i * 60, 1); });
    }
    if (shard) for (let i = 0, a0 = Math.random() * 6.28; i <= shard; i++) { const a = a0 + (i / (shard + 1)) * Math.PI * 2; S.darts.push({ x: s.x, y: s.y, from: s, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, born: gt }); }
    if (frost && n % [14, 10, 7][frost - 1] === 0) { if (gt >= S.freezeUntil) S.frozeAt = performance.now(); S.freezeUntil = Math.max(S.freezeUntil, gt + [1500, 2000, 2600][frost - 1]); S.flash = 0.6; SFX.play('chuong', { i: 2, rate: 0.55, gap: 0 }); }
    const echo = pow('echo');
    if (echo && n % [5, 4, 3][echo - 1] === 0) {
      const list = prey(s), o = list[Math.floor(Math.random() * list.length)];
      if (o) { S.cuts.push({ x: o.x, y: o.y, ang: Math.random() * 3.14, len: o.r * 4.5, born: gt + 110, col: '255,255,255' }); SFX.play('chem', { rate: 1.3, vol: 0.8, gap: 90 }); queue(o, 150, 1); }
    }
    const vortex = pow('vortex');
    if (vortex && n % [18, 13, 9][vortex - 1] === 0) {
      const R = base() * [5, 6.5, 8][vortex - 1];
      S.holes.push({ x: s.x, y: s.y, r: R, born: gt }); SFX.play('hut', { gap: 150 });
      prey(s, R).forEach((o) => { o.suck = { x: s.x, y: s.y }; queue(o, 430 + Math.random() * 120, 1); });
    }
  }
  function meteor() { // phép Thiên thạch: giáng xuống một viên ngẫu nhiên, nổ lan quanh đó
    const l = pow('meteor'), list = live().filter((o) => o.pi !== SMOKE);
    if (!l || gt < S.nextMeteor || !list.length) return;
    S.nextMeteor = gt + [6000, 5000, 4000][l - 1];
    const o = list[Math.floor(Math.random() * list.length)], R = base() * (2 + l * 0.7), col = POWERS.meteor.col;
    for (let i = 0; i < 3; i++) S.bolts.push({ x: o.x + (i - 1) * 26 + 70, y: -20, to: o, col, born: gt + i * 40 });
    S.rings.push({ x: o.x, y: o.y, r0: R / 3.2, col, born: gt + 220 }); spark(o.x, o.y, R, col, 520); S.shake = Math.min(16, S.shake + 7); SFX.play('no', { rate: 0.9, vol: 0.7, gap: 150 });
    BOOM.explode(o.x, o.y, o.r, PALS[o.pi], 1.5, 220);
    prey(o, R).forEach((x) => queue(x, 280 + Math.random() * 100, 1)); queue(o, 220, 1);
  }
  function timedPowers() { // phép tự chạy theo giờ: mưa đá, khổng lồ, kho báu (không chạy lúc đấu trùm trừ kho báu)
    const rain = pow('rain'), titan = pow('titan'), chest = pow('chest'), boss = S.run?.boss;
    if (rain && !boss && gt >= S.nextRain) { S.nextRain = gt + [22000, 17000, 12000][rain - 1]; S.stormUntil = Math.max(S.stormUntil, gt + 3000); S.nextWave = gt; banner('Mưa đá!', 'Đá tuôn xuống, không có khói', POWERS.rain.col, 1100); }
    if (titan && !boss && gt >= S.nextTitan) { S.nextTitan = gt + [18000, 14000, 10000][titan - 1]; toss('giant', 150); }
    if (chest && gt >= S.nextChest) {
      S.nextChest = gt + [10000, 8000, 6000][chest - 1];
      const kinds = ['flash', 'bow', 'ice', ...(OPT().hole ? ['hole'] : [])];
      toss(kinds[Math.floor(Math.random() * kinds.length)], 0, 'top', true);
    }
  }
  function shockwave(w) {
    const R = base() * (2.4 + 1.8 * pow('shock'));
    for (let i = 0; i < 3; i++) S.rings.push({ x: w.x, y: w.y, r0: R / 3.2 - i * 12, col: POWERS.shock.col, born: gt + i * 60 });
    S.shake = Math.min(16, S.shake + 8); SFX.play('no', { rate: 1.2, vol: 0.6, gap: 150 });
    prey(w, R).forEach((o) => queue(o, 80 + Math.hypot(o.x - w.x, o.y - w.y) * 0.5, 1));
  }
  function moveDarts(dt) {
    const sec = dt / 1000;
    for (const d of S.darts) {
      d.x += d.vx * sec; d.y += d.vy * sec;
      const hit = live().find((o) => o !== d.from && o.pi !== SMOKE && Math.hypot(o.x - d.x, o.y - d.y) < o.r);
      if (hit) { queue(hit, 0, 1); d.born = -1e9; spark(d.x, d.y, 26, POWERS.shard.col, 260); }
    }
    S.darts = S.darts.filter((d) => gt - d.born < 520);
  }
  function drawDarts() {
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const d of S.darts) {
      for (const [lw, col, a] of [[9, POWERS.shard.col, 0.45], [3, '255,255,255', 0.95]]) { g.lineWidth = lw; g.strokeStyle = rgb(col, a); g.beginPath(); g.moveTo(d.x - d.vx * 0.045, d.y - d.vy * 0.045); g.lineTo(d.x, d.y); g.stroke(); }
      star(d.x, d.y, 10, POWERS.shard.col, 0.9);
    }
    g.globalCompositeOperation = 'source-over';
    const boss = S.run && S.stones.find((o) => o.boss && o.state === 'live');
    if (boss) { // thanh máu trùm
      const bw = Math.min(360, W * 0.7), x = (W - bw) / 2, y = H - 58;
      g.fillStyle = 'rgba(244,235,220,.16)'; g.fillRect(x, y, bw, 8); g.fillStyle = '#ff6f9c'; g.fillRect(x, y, (bw * boss.hp) / boss.max, 8);
      g.textAlign = 'center'; g.font = "800 13px 'Manrope Variable', sans-serif"; g.fillStyle = '#f4ebdc'; g.fillText(`TRÙM PHA LÊ · còn ${boss.hp} nhát`, W / 2, y - 8);
    }
  }

  function spawnBoss() {
    const r = base() * 2.9, bossHp = S.lvl?.bossHp || (S.run ? STAGES[S.run.n].hp : BOSS_HP);
    S.stones.push({ shape: 'kimcuong', x: W / 2, y: -r, r, size: 2, giant: true, boss: true, gk: 0, hp: bossHp, max: bossHp, pi: 5, vx: 0, vy: 0, born: gt + 600, w: 0.28, a0: 0, dir: 1, ph: 1, state: 'wait', safe: 0, age: 0, rage: 0 });
    banner(`${S.run ? STAGES[S.run.n].name : 'Trùm Pha Lê'}!`, `Chém ${bossHp} nhát trước khi hết giờ`, '255,130,170', 2000); SFX.play('hut', { gap: 0 });
  }
  function moveBoss(s, ms) { // lượn qua lại giữa màn, càng đau càng lượn nhanh và ném khói
    s.age += ms * (1 + s.rage * 0.45); s.t = (s.t ?? gt) + ms;
    const k = 1 - Math.exp(-ms / 260), tx = W / 2 + Math.sin(s.age * 0.0007) * W * 0.3, ty = H * 0.42 + Math.sin(s.age * 0.0013) * H * 0.14;
    s.x += (tx - s.x) * k; s.y += (ty - s.y) * k;
    const rage = s.hp <= s.max / 3 ? 2 : s.hp <= (s.max * 2) / 3 ? 1 : 0;
    if (rage > s.rage) {
      s.rage = rage; S.flash = 0.8; S.shake = 16; banner('Trùm nổi giận!', 'Coi chừng đá khói', '255,100,120', 1200); SFX.play('bom', { gap: 0 });
      for (let i = 0; i < 2 + rage; i++) toss(OPT().smoke ? 'smoke' : null, 300 + i * 240, i % 2 ? 'left' : 'right', true);
    }
  }

  function startRun() {
    start(null, true);
  }
  function runWave() {
    const r = S.run, st = STAGES[r.n], boss = !!st.boss;
    r.boss = boss; r.dead = 0; r.shield = pow('shield');
    S.dur = (boss ? st.time : RUN_TIME) * 1000;
    Object.assign(S, { nextMeteor: gt + 3000, nextRain: gt + 7000, nextTitan: gt + 6000, nextChest: gt + 4000, mode: 'play', paused: false, end: gt + S.dur, nextWave: gt + (boss ? 3200 : 1100), nextGiant: !boss && rules().giant ? gt + 5000 : Infinity, nextPower: gt + 5000, freezeUntil: 0, slowEnd: 0, stormUntil: 0, missed: 0 });
    show(null); hud.classList.add('on'); pauseBtn.classList.add('on'); el.fever.classList.add('on'); drawLives(); el.tbar.classList.remove('hot');
    if (boss) spawnBoss(); else banner(st.name, st.note, '255,214,122', 1500);
  }
  function clearWave() { // hết đợt: quét sạch màn rồi chọn phép
    endSwing(); S.mode = 'pick'; S.queue = []; S.darts = []; hideHud();
    for (const o of S.stones) if (o.state !== 'wait') { burst(o, PALS[o.pi] || SMOKE_PAL, 14, 1); spark(o.x, o.y, o.r * 1.8, (PALS[o.pi] || SMOKE_PAL).g); }
    S.stones = []; S.flash = 0.8; const beat = rules().boss; // hạ trùm cuối chặng: thưởng thêm một mạng
    if (beat) { S.lives = Math.min(MAX_LIVES, S.lives + 1); S.missed = 0; drawLives(); }
    banner(beat ? 'Hạ được trùm!' : `Qua ${rules().name.toLowerCase()}!`, beat ? 'Thưởng thêm 1 mạng' : '', '255,214,122', beat ? 1300 : 900); SFX.play('xu', { gap: 0 });
    const choices = offer(S.run.p, S.lives);
    const done = STAGES.slice(0, S.run.n + 1).filter((x) => !x.boss).length, nx = STAGES[S.run.n + 1];
    q('pickTag').textContent = beat ? `Sang chặng mới, chọn 1 phép` : nx.boss ? `Sắp gặp ${nx.name}, chọn 1 phép` : `Xong ${done}/${WAVE_COUNT} đợt, chọn 1 phép`;
    q('cards').innerHTML = choices.map((k) => { const l = pow(k) + 1, P = POWERS[k]; return `<button type="button" data-p-key="${k}" style="--c:${P.col}"><i></i><b>${P.name}</b><small>${k === 'heart' ? 'Dùng ngay' : l > 1 ? `Lên cấp ${l}` : 'Phép mới'}</small><span>${P.say(l)}</span></button>`; }).join('');
    const run = S.run;
    setTimeout(() => { if (S.mode === 'pick' && S.run === run) show('pick'); }, 800);
  }
  function choose(k) {
    if (S.mode !== 'pick') return;
    if (k === 'heart') S.lives = Math.min(MAX_LIVES, S.lives + 1); else S.run.p[k] = pow(k) + 1;
    S.run.n++; SFX.play('chuong', { rate: 1.2, gap: 0 }); runWave();
  }
  const powerList = () => Object.entries(S.run.p).map(([k, l]) => `${POWERS[k].name} ${l}`).join(' · ') || 'Chưa có phép nào';
  function finishRun(why) {
    const won = !!S.run.dead, best = +(localStorage.getItem('chemDaRunBest') || 0);
    if (S.score > best) localStorage.setItem('chemDaRunBest', S.score);
    banner(won ? 'Hạ được trùm!' : why, '', won ? '255,214,122' : '255,130,140', 1500);
    if (won) { SFX.play('xu', { gap: 0 }); S.flash = 1; for (let i = 0; i < 24; i++) comet(W / 2, H * 0.4, Math.random() * W, Math.random() * H, PALS[i % NC]); }
    q('fWhy').textContent = won ? 'Chiến thắng' : `${why} · ${rules().name.toLowerCase()}`;
    q('fScore').textContent = fmt(S.score); q('fRank').textContent = won ? 'Hạ được trùm!' : 'Gục rồi, làm ván nữa?';
    q('fBest').textContent = powerList(); q('fBest').classList.remove('new');
    q('again').textContent = 'Chơi ván mới'; q('again').classList.remove('ghost'); q('toMap').textContent = 'Về màn đầu';
    setTimeout(() => { if (S.mode === 'over') show('over'); }, 1200);
  }

  // chốt một nhát: đủ 3 viên thì thưởng combo, càng to hiệu ứng càng lớn
  function endSwing() {
    const w = S.swing; S.swing = null;
    if (!w || w.n < 3) return;
    S.nCombo++;
    const pts = w.n * w.n * 20 * (fevering() ? 2 : 1) * (perk('combo') ? 2 : 1) * 1; const got = Math.round(pts * rich()); S.score += got; S.maxSwing = Math.max(S.maxSwing, w.n);
    const big = w.n >= 5;
    text(w.x, w.y - 30, `Combo ${w.n}!`, '+' + fmt(got), big ? '255,214,122' : '255,170,232', Math.min(52, 24 + w.n * 4));
    spark(w.x, w.y, 60 + w.n * 14, '255,214,122', 500); S.shake = Math.min(16, w.n * 2.2);
    SFX.play('xu', { rate: 1 + w.n * 0.04, gap: 0 });
    if (pow('shock')) shockwave(w);
    if (pow('beam')) {
      const band = base() * [0.9, 1.4, 2][pow('beam') - 1], col = POWERS.beam.col;
      for (let i = 0; i < pow('beam'); i++) S.cuts.push({ x: W / 2, y: w.y + (i - (pow('beam') - 1) / 2) * band * 0.7, ang: 0, len: W * 1.3, born: gt + i * 40, col });
      S.shake = Math.min(16, S.shake + 6); SFX.play('set', { rate: 1.2, vol: 0.6, gap: 150 });
      live().filter((o) => o.pi !== SMOKE && Math.abs(o.y - w.y) < band + o.r).forEach((o) => queue(o, 60 + Math.abs(o.x - w.x) * 0.25, 1));
    }
    if (pow('slow')) S.slowEnd = Math.max(S.slowEnd, gt + [1000, 1600, 2200][pow('slow') - 1]);
    if (w.n >= 4 && gt >= (S.nextBarrage || 0)) barrage();
    if (big) { // chậm lại một nhịp cho sướng
      BOOM.explode(w.x, w.y, base(), PALS[S.theme], 1.7); S.punch = 1;
      S.slowUntil = performance.now() + 550; S.flash = 0.7; SFX.play('no', { rate: 0.85, vol: 0.8, gap: 150 });
      for (let i = 0; i < 3; i++) S.rings.push({ x: w.x, y: w.y, r0: 30 + i * 30, col: ['255,214,122', '255,110,220', '110,200,255'][i], born: gt + i * 70 });
      for (let i = 0; i < 12; i++) comet(w.x, w.y, Math.random() * W, Math.random() * H * 0.6, PALS[i % NC]);
    }
  }

  const point = (e) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  function move(p) {
    if (mouse.down) {
      const a = { x: mouse.x, y: mouse.y, t: mouse.t }, d = Math.hypot(p.x - a.x, p.y - a.y);
      S.trail.push({ x: p.x, y: p.y, born: performance.now() });
      if (S.mode === 'play' && d > 14 && Math.random() < 0.7) { // bụi sao rơi ra từ lưỡi dao
        const col = TRAIL[Math.min(3, Math.floor((S.swing?.n || 0) / 2))];
        addFx({ type: 'star', x: p.x - (p.x - a.x) * Math.random(), y: p.y - (p.y - a.y) * Math.random(), vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, g: 220, size: 3 + Math.random() * 6, col: col[Math.random() < 0.5 ? 0 : 1], life: 300 + Math.random() * 300 });
      }
      slice(a, p);
    }
    mouse.x = p.x; mouse.y = p.y; mouse.t = p.t;
  }
  const down = (p) => { mouse.x = p.x; mouse.y = p.y; mouse.t = p.t; mouse.down = true; S.trail = [{ x: p.x, y: p.y, born: performance.now() }]; };
  const up = () => { mouse.down = false; commit(); endSwing(); };
  cv.addEventListener('pointerdown', (e) => { SFX.wake(); mouse.type = e.pointerType; try { cv.setPointerCapture(e.pointerId); } catch {} down(point(e)); });
  cv.addEventListener('pointermove', (e) => { mouse.type = e.pointerType; const list = e.getCoalescedEvents?.() || []; (list.length ? list : [e]).forEach((c) => move(point(c))); });
  cv.addEventListener('pointerup', () => { SFX.wake(); up(); }); // điện thoại chỉ cho bật tiếng lúc nhấc ngón tay
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- các màn ----------
  const setMute = () => { muteBtn.textContent = muted ? 'Bật tiếng' : 'Tắt tiếng'; };
  muteBtn.onclick = () => { muted = !muted; localStorage.setItem('chemDaMute', muted ? '1' : '0'); setMute(); SFX.wake(); }; setMute();
  // toàn màn hình: iPhone không cho trang web tự phóng to → chỉ cách "Thêm vào MH chính"
  const fullBtn = q('full'), tip = q('fulltip'), fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const setFull = () => { fullBtn.textContent = fsEl() ? 'Thu nhỏ' : 'Toàn màn hình'; };
  let tipT = 0;
  fullBtn.onclick = () => {
    const el0 = document.documentElement, req = el0.requestFullscreen || el0.webkitRequestFullscreen;
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (req) Promise.resolve(req.call(el0)).catch(() => {});
    else { tip.classList.toggle('on'); clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('on'), 7000); }
  };
  document.addEventListener('fullscreenchange', setFull); document.addEventListener('webkitfullscreenchange', setFull); setFull();
  if (standalone) fullBtn.remove();
  const reset = () => { BOOM.clear(); S.punch = 0; S.banner = null; S.darts = []; for (const k of ['stones', 'halves', 'chips', 'fx', 'splats', 'bolts', 'comets', 'sparks', 'holes', 'queue', 'texts', 'cuts', 'trail']) S[k] = []; S.swing = null; S.fever = 0; S.feverEnd = 0; S.slowUntil = 0; S.freezeUntil = 0; S.slowEnd = 0; S.stormUntil = 0; };
  function hideHud() { hud.classList.remove('on'); pauseBtn.classList.remove('on'); el.fever.classList.remove('on'); }
  function start(index = null, run = false) {
    SFX.wake(); reset(); S.run = null; S.pcuts = 0; S.nextMeteor = 0;
    const lvl = index == null ? null : LEVELS[index], dur = lvl ? lvl.time * 1000 : DUR;
    Object.assign(S, { lvl, index, dur, starNow: 0, nColor: 0, nCombo: 0, nGiant: 0, mode: 'play', paused: false, start: gt, end: gt + dur, nextWave: gt + 900, nextGiant: lvl ? (lvl.giant ? gt + 3000 : Infinity) : gt + 13000, nextPower: gt + 7000, nextBarrage: 0, freezeUntil: 0, slowEnd: 0, stormUntil: 0, score: 0, lives: LIVES, missed: 0, streak: 0, streakCol: -1, bonus: 0, maxSwing: 0, nCut: 0, nChain: 0, wave: 0, banner: null, beat: false, best: +(localStorage.getItem('chemDaBest') || 0) });
    show(null); hud.classList.add('on'); pauseBtn.classList.add('on'); el.fever.classList.add('on'); drawLives();
    el.score.textContent = '0'; el.wave.textContent = WAVES[0].name; el.tbar.classList.remove('hot');
    if (run) { S.run = { n: 0, p: {}, shield: 0, boss: false, dead: 0 }; S.lives = LIVES; runWave(); }
    else if (lvl) { banner(`Màn ${index + 1}`, lvl.task, '255,214,122', 1600); if (lvl.boss) { spawnBoss(); S.nextWave = gt + 3200; } }
    else banner('Chém!', 'Vuốt qua những viên đá', '255,214,122', 900);
  }
  function finish(why = 'Hết giờ') {
    if (S.mode !== 'play') return;
    endSwing(); S.mode = 'over'; S.feverEnd = 0; hideHud();
    q('overStars').classList.toggle('off', !S.lvl); q('next').classList.add('off'); q('toMap').classList.toggle('off', !S.lvl);
    q('again').textContent = S.lvl ? 'Chơi lại màn này' : 'Chơi lại';
    q('sCut').textContent = S.nCut; q('sCombo').textContent = S.maxSwing; q('sChain').textContent = S.nChain;
    q('again').classList.remove('ghost');
    if (S.run) return finishRun(why);
    if (S.lvl) return finishLevel(why);
    const isNew = S.score > S.best, gap = S.best - S.score;
    if (isNew) localStorage.setItem('chemDaBest', S.score);
    const next = RANKS.find(([min]) => min > S.score);
    q('fWhy').textContent = why; q('fScore').textContent = fmt(S.score);
    q('fRank').textContent = RANKS.filter(([min]) => S.score >= min).at(-1)[1];
    q('fBest').textContent = isNew && S.best ? 'Kỷ lục mới!' : S.best && gap > 0 ? `Còn ${fmt(gap)} điểm nữa là phá kỷ lục` : next ? `Còn ${fmt(next[0] - S.score)} điểm lên "${next[1]}"` : '';
    q('fBest').classList.toggle('new', isNew && S.best > 0);
    setTimeout(() => { if (S.mode === 'over') show('over'); }, 900);
  }
  function finishLevel(why) {
    const { lvl, index } = S, left = Math.max(0, S.end - gt) / 1000;
    const full = why === (lvl.boss ? 'Hạ trùm' : 'Hết giờ'); // hết mạng giữa chừng thì không tính sao
    const n = !full ? 0 : lvl.boss ? starsFor(LIVES - Math.max(0, S.lives), left) : starsByScore(lvl, S.score), won = n > 0;
    if (won) saveStars(index, n);
    banner(won ? 'Qua màn!' : why, won ? '' : 'Thử lại nha', won ? '255,214,122' : '255,130,140', 1400);
    if (won) { SFX.play('xu', { gap: 0 }); S.flash = 0.7; for (let i = 0; i < 18; i++) comet(W / 2, H * 0.32, Math.random() * W, Math.random() * H, PALS[i % NC]); }
    q('fWhy').textContent = `Màn ${index + 1}: ${lvl.name}`; q('fScore').textContent = fmt(S.score);
    q('fRank').textContent = !won ? (full ? 'Chưa đủ điểm' : why) : index % 5 === 4 ? `Xong chương ${Math.floor(index / 5) + 1}!` : 'Qua màn!';
    q('fBest').textContent = lvl.boss ? (won ? '' : 'Trùm vẫn còn đó') : n === 3 ? 'Trọn 3 sao, quá đỉnh!' : !full ? `Cần ${fmt(lvl.need[0])} điểm và còn mạng khi hết giờ` : `Còn ${fmt(lvl.need[n] - S.score)} điểm nữa được ${n + 1} sao`;
    q('fBest').classList.remove('new');
    q('overStars').innerHTML = starRow(n);
    q('next').classList.toggle('off', !won || index === LEVELS.length - 1);
    q('again').classList.toggle('ghost', won && index < LEVELS.length - 1);
    setTimeout(() => { if (S.mode === 'over') show('over'); }, 1100);
  }
  const starRow = (n) => [0, 1, 2].map((i) => `<i class="${i < n ? '' : 'off'}"></i>`).join('');

  // ---------- bản đồ Hành trình ----------
  let sel = 0;
  function drawMap() {
    const stars = loadStars();
    const ch = Math.floor(sel / 5);
    q('chapter').textContent = CHAPTERS[ch];
    q('tabs').innerHTML = CHAPTERS.map((name, c) => `<button type="button" data-c="${c}" aria-pressed="${c === ch}" ${unlocked(stars, c * 5) ? '' : 'disabled'}>Chương ${c + 1}</button>`).join('');
    q('path').innerHTML = LEVELS.map((L, i) => Math.floor(i / 5) !== ch ? '' : `<button type="button" data-i="${i}" class="${i === sel ? 'on' : ''}" ${unlocked(stars, i) ? '' : 'disabled'} aria-label="Màn ${i + 1}: ${L.name}"><span class="sd-node"><b class="num">${i + 1}</b></span><span class="sd-stars">${starRow(stars[i])}</span><em>${L.name}</em></button>`).join('');
    const L = LEVELS[sel];
    q('lTask').textContent = L.task; q('lNews').textContent = L.gift ? `Tặng sẵn phép ${Object.keys(L.gift).map((k) => POWERS[k].name).join(' và ')}. ${L.news}` : L.news; q('lTime').textContent = L.boss ? `${L.time} giây, ${LIVES} mạng` : `${L.time} giây, ${LIVES} mạng. 2 sao: ${fmt(L.need[1])}, 3 sao: ${fmt(L.need[2])}${L.perk ? `. ${L.perk}` : ''}`;
    q('play').textContent = `Chơi màn ${sel + 1}`;
  }
  function openMap(pick) {
    const stars = loadStars(), first = stars.findIndex((n) => !n);
    sel = pick ?? (first < 0 ? LEVELS.length - 1 : first);
    S.paused = false; S.mode = 'menu'; S.lvl = null; S.run = null; reset(); hideHud(); drawMap(); show('map');
  }
  function toMenu() { S.lvl = null; S.run = null; S.paused = false; S.mode = 'menu'; reset(); hideHud(); show('menu'); }
  root.querySelectorAll('[data-to=menu]').forEach((b) => (b.onclick = toMenu));
  function pause(on) { if (S.mode !== 'play') return; if (on) q('quit').classList.toggle('off', !S.lvl); S.paused = on; mouse.down = false; show(on ? 'pause' : null); pauseBtn.classList.toggle('on', !on); }
  function quit() { if (S.lvl) return openMap(S.index); S.run = null; S.paused = false; S.mode = 'menu'; reset(); hideHud(); show('menu'); }
  const opt = (() => { try { return { smoke: true, hole: true, ...JSON.parse(localStorage.getItem('chemDaOpt')) }; } catch { return { smoke: true, hole: true }; } })();
  const optUI = () => { for (const [k, key, name] of [['optSmoke', 'smoke', 'Đá khói (bom)'], ['optHole', 'hole', 'Đá đen (hố hút)']]) { q(k).textContent = `${name}: ${opt[key] ? 'bật' : 'tắt'}`; q(k).setAttribute('aria-pressed', opt[key]); } };
  for (const [k, key] of [['optSmoke', 'smoke'], ['optHole', 'hole']]) q(k).onclick = () => { opt[key] = !opt[key]; localStorage.setItem('chemDaOpt', JSON.stringify(opt)); optUI(); };
  optUI();
  q('go').onclick = () => start(); q('again').onclick = () => (S.run ? startRun() : start(S.lvl ? S.index : null));
  q('runGo').onclick = startRun; q('cards').onclick = (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.pKey); };
  q('journey').onclick = () => openMap(); q('toMap').onclick = quit; q('next').onclick = () => start(S.index + 1); q('play').onclick = () => start(sel);
  q('back').onclick = () => show('menu');
  q('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; const c = +b.dataset.c, stars = loadStars(), first = stars.slice(c * 5, c * 5 + 5).findIndex((n) => !n); sel = c * 5 + (first < 0 ? 0 : first); drawMap(); };
  q('path').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { sel = +b.dataset.i; drawMap(); } }; q('resume').onclick = () => pause(false); q('quit').onclick = quit;
  pauseBtn.onclick = () => pause(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('blur', () => pause(true));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p') pause(!S.paused); });

  // ---------- cập nhật ----------
  function update(dt) {
    const frozen = gt < S.freezeUntil, slowed = gt < S.slowEnd, play = S.mode === 'play';
    const scale = (frozen ? 0.04 : slowed ? 0.38 : 1) * ((play && rules()?.speed) || 1), sec = (dt / 1000) * scale, G = gravity(), fxSec = (dt / 1000) * (frozen || slowed ? 0.45 : 1);
    if (play && frozen) S.end += dt; // đóng băng thì đồng hồ cũng đứng
    if (play && scale < 1) S.nextWave += dt * (1 - scale);
    if (gt >= S.nextWave && (S.mode === 'play' || S.mode === 'menu')) wave();
    for (const s of S.stones) {
      if (s.state === 'wait') { if (gt >= s.born) s.state = 'live'; continue; }
      if (s.state === 'armed') { if (s.suck) { const k = 1 - Math.exp(-dt / 140); s.x += (s.suck.x - s.x) * k; s.y += (s.suck.y - s.y) * k; } continue; } // đang chờ nổ thì lơ lửng
      if (s.boss) { moveBoss(s, dt * Math.min(1, scale)); continue; }
      s.t = (s.t ?? gt) + dt * scale;
      s.vy += G * (s.gk || 1) * sec; s.x += s.vx * sec; s.y += s.vy * sec;
      if ((s.x < s.r && s.vx < 0) || (s.x > W - s.r && s.vx > 0)) s.vx *= -0.8;
      if (s.state === 'live' && s.y > H + s.r * 1.5 && s.vy > 0) {
        s.state = 'dead';
        if (S.mode === 'play' && s.pi !== SMOKE && !s.free && !fevering()) {
          S.missed++; S.streak = 0;
          if (S.missed >= missMax()) { S.missed = 0; loseLife('Rớt nhiều quá!', s.x, H - 80); } else drawLives();
        }
      }
    }
    const due = S.queue.filter((e) => e.at <= gt);
    if (due.length) { S.queue = S.queue.filter((e) => e.at > gt); due.forEach(({ s, depth }) => { s.pi = s.kind ?? s.pi; smash(s, Math.random() * Math.PI, false, depth); }); }
    S.stones = S.stones.filter((s) => s.state !== 'dead');
    moveDarts(dt);
    BOOM.update(dt * (frozen || slowed ? 0.45 : 1), G);
    S.punch = Math.max(0, (S.punch || 0) - dt / 260);
    commit(80); // dao dừng ngay trong viên đá thì cũng cắt
    if (S.swing && gt - S.swing.t > 220) endSwing(); // dừng tay một chút là chốt nhát
    for (const h of [...S.halves, ...S.chips]) { h.vy += G * fxSec; h.x += h.vx * fxSec; h.y += h.vy * fxSec; h.spin += h.ws * fxSec; h.lean += h.wl * fxSec; h.tip += h.wt * fxSec; }
    S.halves = S.halves.filter((h) => h.y < H + 140 && gt - h.born < 2500);
    S.chips = S.chips.filter((c) => c.y < H + 60 && gt - c.born < c.life);
    for (const p of S.fx) { if (gt < p.born) continue; p.vy += p.g * sec; const d = Math.pow(p.drag, dt / 16); p.vx *= d; p.vy *= d; p.x += p.vx * sec; p.y += p.vy * sec; p.rot += p.vr * sec; }
    S.fx = S.fx.filter((p) => gt - p.born < p.life);
    S.splats = S.splats.filter((p) => gt - p.born < 2200);
    for (const p of S.shards) { p.x += p.vx * sec; p.y += p.vy * sec; p.vy += 520 * sec; p.vx *= 0.985; p.rot += p.vr * sec; }
    S.shards = S.shards.filter((p) => gt - p.born < p.life);
    S.cuts = S.cuts.filter((c) => gt - c.born < 200);
    S.trail = S.trail.filter((p) => performance.now() - p.born < TRAIL_MS);
    S.rings = S.rings.filter((r) => gt - r.born < 500);
    S.bolts = S.bolts.filter((b) => gt - b.born < 260);
    S.sparks = S.sparks.filter((p) => gt - p.born < p.life);
    S.comets = S.comets.filter((c) => gt - c.born < c.life);
    S.holes = S.holes.filter((h) => gt - h.born < 620);
    S.texts = S.texts.filter((t) => gt - t.born < 1100);
    if (S.banner && gt - S.banner.born > S.banner.len) S.banner = null;
    S.flash = Math.max(0, S.flash - dt / 220); S.shake = Math.max(0, S.shake - dt / 30);
    const k = 1 - Math.exp(-dt / 500);
    PALS[S.theme].q.forEach((c, i) => c.split(',').forEach((v, j) => { AUR[i][j] += (v - AUR[i][j]) * k; }));
    if (S.mode === 'play') {
      if (S.run?.dead && gt - S.run.dead > 700) return S.run.n >= STAGES.length - 1 ? finish('Chiến thắng') : clearWave();
      if (gt >= S.end && !S.queue.length && !S.run?.dead) return S.run && !S.run.boss ? clearWave() : finish('Hết giờ');
      const w = waveAt();
      if (!S.lvl && !S.run && w !== S.wave) { S.wave = w; el.wave.textContent = WAVES[w].name; banner(WAVES[w].name, 'Đá nhiều hơn, khói nhiều hơn', '255,214,122', 1300); }
      meteor(); timedPowers();
      if (S.lvl?.boss && S.nGiant >= 1) return finish('Hạ trùm');
      if (S.lvl?.need) { // qua mốc sao thì báo, vẫn chơi tiếp tới hết giờ
        const n = starsByScore(S.lvl, S.score);
        if (n > S.starNow) { S.starNow = n; banner(`${n} sao!`, n < 3 ? `Mốc tiếp: ${fmt(S.lvl.need[n])}` : 'Chém tiếp cho đã', '255,214,122', 1100); SFX.play('xu', { gap: 0 }); }
      }
      if (!S.lvl && !S.run && !S.beat && S.best && S.score > S.best) { S.beat = true; banner('Phá kỷ lục!', 'Chém tiếp đi', '255,214,122', 1300); }
      const left = Math.max(0, S.end - gt), fv = fevering();
      el.score.textContent = fmt(S.score); el.bar.style.transform = `scaleX(${Math.min(1, left / S.dur)})`; el.tl.textContent = Math.ceil(left / 1000); el.tbar.classList.toggle('hot', left <= 10000);
      el.fbar.style.transform = `scaleX(${fv ? (S.feverEnd - gt) / feverMs() : Math.min(1, S.fever / feverNeed())})`;
      el.fever.classList.toggle('hot', fv);
      el.wave.textContent = S.run ? `${conf().name}${S.run.boss ? '' : ` / ${WAVE_COUNT}`}${S.run.shield ? ` · khiên ${S.run.shield}` : ''}` : S.lvl ? (S.lvl.boss ? 'Hạ trùm' : S.starNow < 3 ? `${S.starNow + 1} sao: ${fmt(S.lvl.need[S.starNow])}` : '3 sao rồi!') : frozen ? 'Đóng băng' : slowed ? 'Quay chậm' : gt < S.stormUntil ? 'Mưa đá' : WAVES[w].name; el.ftext.textContent = fv ? 'Đang bùng sáng ×2' : 'Bùng sáng';
    }
  }

  // ---------- vẽ ----------
  function drawBg() {
    const scene = sceneNow();
    if (scene) return scenery(scene, W, H, gt * 0.001);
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
  const FX = createFx(g, { glow, star });
  const BOOM = createBoom();
  const scenery = createScenery(g, { glow, star });
  const sceneNow = () => (S.mode === 'menu' ? null : S.run ? STAGES[S.run.n].scene : S.lvl?.scene || null);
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
    const fade = 1, kind = s.state === 'armed' ? s.kind : s.pi, bow = kind === BOW;
    const pi = bow ? Math.floor(gt / 140 + s.ph) % NC : s.pi, pal = PALS[pi];
    const y = s.y, sz = ((2 * s.r) / 0.91) * (s.state === 'armed' ? (s.suck ? 0.8 : 1.15) : 1);
    const special = TAG[kind], pulse = 0.5 + 0.5 * Math.sin(gt * 0.008 + s.ph);
    return { s, fade, kind, bow, pi, pal, y, sz, special, pulse, picked };
  }
  function drawUnder({ s, fade, kind, pi, pal, y, special, picked }) {
    if (special) return FX.behind(special, s.x, y, s.r, gt * 0.001, s.ph);
    g.globalCompositeOperation = 'lighter';
    glow(pal.g, s.x, y, s.r * 1.85, (picked || s.state === 'armed' ? 0.85 : 0.3) * fade);
    FX.aura(pi, pal.g, s.x, y, s.r, gt * 0.001, s.ph);
    g.globalCompositeOperation = 'source-over';
  }
  // thông số dựng 3D: xoay đều + lắc lư nhẹ như đang trôi trong không khí
  const mesh3d = ({ s, y, sz, pi, picked }) => {
    const t = (s.t ?? gt) * 0.001;
    const shape = s.shape || SHAPE[pi], flat = SHAPES[shape].flat; // dáng dẹt chỉ lắc để luôn thấy rõ hình
    return { x: s.x * DPR, y: y * DPR, d: sz * DPR, pal: PALS[pi], shape, spin: flat ? Math.sin(t * s.w * 2.1 + s.a0) * 0.75 : s.a0 + t * s.w * 2.4 * s.dir,
      lean: s.ph + t * s.w * 1.3 * -s.dir, tip: 0.15 + Math.sin(t * 2.1 * s.w + s.a0) * 0.65, t: 4 + ((t * 0.55 + s.ph) % 60), seed: s.ph, power: s.state === 'armed' ? 0.9 : Math.pow(Math.max(0, Math.sin(t * 3.1 * s.w + s.a0)), 12) * 0.7 };
  };
  // viên đã nứt: dựng từng mảnh, hé ra theo số nhát
  function parts(L) {
    const o = mesh3d(L), st = L.s;
    if (!st.frags) return [o];
    const gap = Math.min(0.3, 0.1 + 0.035 * (st.max - st.hp)) + Math.max(0, 1 - (gt - st.hit) / 160) * 0.14, unit = 0.4 * o.d;
    return st.frags.map((f, i) => { const w = toWorld(f.mid, o); return { ...o, x: o.x + w[0] * unit * (1 + gap), y: o.y - w[1] * unit * (1 + gap), data: f.data, shift: f.mid, zoff: w[2], keep: i > 0 }; });
  }
  function drawOver({ s, fade, kind, pal, y, special }) {
    if (special) {
      FX.front(special, s.x, y, s.r, gt * 0.001, s.ph);
      if (special === 'bow') { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = gt * 0.004 + i * 2.09; bolt(s.x + Math.cos(a) * s.r * 1.5, y + Math.sin(a) * s.r * 1.5, s.x + Math.cos(a + 1.6) * s.r * 1.5, y + Math.sin(a + 1.6) * s.r * 1.5, PALS[(i * 2 + 1) % NC].g, 0.85, 0.7); } g.globalCompositeOperation = 'source-over'; }
    }
    if (s.pi !== SMOKE && s.pi !== HOLE) { // loé kính trên mặt đá và hai đốm sáng bay quanh
      g.globalCompositeOperation = 'lighter';
      const tw = Math.sin(gt * 0.0035 + s.ph * 5);
      if (tw > 0.8) { const k = (tw - 0.8) / 0.2; star(s.x + s.r * 0.22, y - s.r * 0.4, s.r * 1.15 * k, pal.g, k); }
      for (let i = 0; i < 2; i++) { const a = gt * 0.0021 * (i ? -1 : 1) + s.ph * 3 + i * 3.1, d = s.r * (1.25 + 0.15 * Math.sin(gt * 0.004 + i)), k = 0.5 + 0.5 * Math.sin(gt * 0.007 + i * 2 + s.ph); star(s.x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, s.r * 0.3 * k, pal.g, 0.9 * k); }
      g.globalCompositeOperation = 'source-over';
    }
    if (s.pi === SMOKE) { // vòng cảnh báo đỏ nhịp thở để nhận ra ngay là đá phải né
      const beat = 0.5 + 0.5 * Math.sin(gt * 0.008 + s.ph);
      g.globalCompositeOperation = 'lighter';
      for (const [lw, a] of [[8, 0.16], [2, 0.55 + 0.4 * beat]]) { g.strokeStyle = rgb('255,70,100', a); g.lineWidth = lw; g.beginPath(); g.arc(s.x, y, s.r * (1.22 + 0.08 * beat), 0, Math.PI * 2); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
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

  // vết dao: đường cong mượt, thân thuôn nhọn hai đầu, nhiều lớp sáng
  function bladePath() {
    const now = performance.now(), T = S.trail.filter((p) => now - p.born < TRAIL_MS);
    if (T.length < 2) return null;
    const P = [], at = (i) => T[clamp(i, 0, T.length - 1)];
    for (let i = 0; i < T.length - 1; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = clamp(Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 7), 1, 24);
      for (let j = 0; j < n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t, f = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
        P.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y), life: 1 - (now - (b.born + (c.born - b.born) * t)) / TRAIL_MS });
      }
    }
    const end = T[T.length - 1]; P.push({ x: end.x, y: end.y, life: 1 - (now - end.born) / TRAIL_MS });
    let len = 0; P[0].d = 0; for (let i = 1; i < P.length; i++) P[i].d = len += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    if (len < 6) return null;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = P[i].d / len;
      P[i].nx = -(b.y - a.y) / l; P[i].ny = (b.x - a.x) / l;
      P[i].w = Math.pow(u, 0.75) * Math.min(1, (len - P[i].d) / 34 + 0.06) * clamp(P[i].life * 1.5, 0, 1); // đuôi mảnh, thân đầy, mũi nhọn
    }
    return P;
  }
  function ribbon(P, width, fill, shift = 0) {
    g.beginPath();
    for (let i = 0; i < P.length; i++) { const p = P[i], o = (p.w * width + shift * p.w) * reach(); i ? g.lineTo(p.x + p.nx * o, p.y + p.ny * o) : g.moveTo(p.x + p.nx * o, p.y + p.ny * o); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i], o = (-p.w * width + shift * p.w) * reach(); g.lineTo(p.x + p.nx * o, p.y + p.ny * o); }
    g.closePath(); g.fillStyle = fill; g.fill();
  }
  function drawBlade() {
    const P = bladePath();
    if (!P) {
      if (S.mode === 'play' && !S.paused && mouse.type === 'mouse' && !mouse.down) { g.globalCompositeOperation = 'lighter'; star(mouse.x, mouse.y, 11, '190,160,255', 0.9); g.globalCompositeOperation = 'source-over'; }
      return;
    }
    const tier = Math.min(3, Math.floor((S.swing?.n || 0) / 2));
    const [c1, c2] = fevering() ? TRAIL[(Math.floor(gt / 120) % 4)] : TRAIL[tier], grow = 1 + tier * 0.16 + (fevering() ? 0.3 : 0);
    const a = P[0], b = P[P.length - 1], grad = (al) => { const gr = g.createLinearGradient(a.x, a.y, b.x + 0.1, b.y); gr.addColorStop(0, rgb(c2, 0)); gr.addColorStop(0.45, rgb(c2, al * 0.8)); gr.addColorStop(1, rgb(c1, al)); return gr; };
    g.globalCompositeOperation = 'lighter';
    ribbon(P, 24 * grow, grad(0.1)); ribbon(P, 14 * grow, grad(0.22));           // quầng sáng mềm
    ribbon(P, 2.2, 'rgba(90,230,255,.75)', 7 * grow); ribbon(P, 2.2, 'rgba(255,90,200,.75)', -7 * grow); // hai viền ánh lăng kính
    ribbon(P, 7.5 * grow, grad(0.95));                                            // thân dao
    ribbon(P, 2.8 * grow, 'rgba(255,255,255,.98)');                               // lõi trắng sắc
    star(b.x, b.y, 18 * grow, c1, 0.95);
    // dao mang phép: lửa liếm dọc lưỡi, điện giật, hơi băng
    for (let i = 2; i < P.length; i += 3) {
      const p = P[i], u = i / P.length, j = Math.sin(gt * 0.03 + i * 2.3);
      if (pow('fire')) FX.particle({ type: 'flame', x: p.x + j * 5, y: p.y - 12 * u, size: (10 + 8 * pow('fire')) * u, vx: j * 40, vy: -200, rot: i }, 0.15, 0.85 * u);
      if (pow('frost')) FX.particle({ type: 'flake', x: p.x - j * 9, y: p.y + j * 9, size: 3 + 3 * u, rot: gt * 0.004 + i }, 0, 0.9 * u);
      if (pow('zap') && i + 3 < P.length) bolt(p.x, p.y, P[i + 3].x + j * 14, P[i + 3].y - j * 14, POWERS.zap.col, 0.8 * u, 0.5);
    }
    g.globalCompositeOperation = 'lighter';
    g.globalCompositeOperation = 'source-over';
  }

  function drawMarks({ s, y, pi }) {
    const r = s.r;
    if (s.max > 1 && !s.boss && s.state === 'live') { // số nhát còn lại
      const w = Math.min(14, (r * 2) / s.max), x0 = s.x - ((s.max - 1) * w) / 2, py = y + r * 1.25;
      for (let i = 0; i < s.max; i++) { g.fillStyle = i < s.hp ? 'rgba(255,214,122,.95)' : 'rgba(244,235,220,.2)'; g.save(); g.translate(x0 + i * w, py); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore(); }
    }
  }
  function drawFrost() { // khung băng khi đóng băng, đồng hồ tím khi quay chậm
    const left = S.freezeUntil - gt, slow = S.slowEnd - gt;
    if (left > 0) FX.frozen(W, H, performance.now() * 0.001, clamp(left / 600, 0, 1), clamp((performance.now() - S.frozeAt) / 650, 0, 1));
    else if (slow > 0) FX.slowed(W, H, performance.now() * 0.001, clamp(slow / 500, 0, 1));
  }
  function draw() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (S.shake) g.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    if (S.punch > 0) { const k = 1 + Math.min(1.4, S.punch) * 0.022; g.translate(W / 2, H / 2); g.scale(k, k); g.translate(-W / 2, -H / 2); } // nhún màn hình khi nổ lớn
    drawBg();
    if (fevering()) {
      g.fillStyle = rgb('255,190,90', 0.07 + 0.04 * Math.sin(gt * 0.012)); g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      ['255,190,90', '255,110,220', '110,200,255'].forEach((c, i) => {
        g.beginPath(); for (let x = 0; x <= W + 20; x += 20) { const y = H * (0.3 + 0.22 * i) + Math.sin(x * 0.008 + gt * 0.003 * (i + 1) + i) * H * 0.07; x ? g.lineTo(x, y) : g.moveTo(x, y); }
        for (const [lw, al] of [[46, 0.07], [18, 0.13], [3, 0.5]]) { g.lineWidth = lw; g.strokeStyle = rgb(c, al); g.stroke(); }
      });
      g.globalCompositeOperation = 'source-over';
    }
    drawSplats();
    const looks = S.stones.filter((s) => s.state !== 'wait').map((s) => look(s, false));
    for (const { s: st, pal, fade } of looks) if (st.state === 'live' && gt >= S.freezeUntil) { // vệt màu kéo sau viên đang bay
      const sp = Math.hypot(st.vx, st.vy);
      g.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 4; i++) { const k = (i * 22) / 1000; glow(pal.g, st.x - st.vx * k, st.y - st.vy * k + gravity() * k * k * 0.5, st.r * (1.1 - i * 0.18), Math.min(0.28, sp / 2500) * (1 - i / 5) * fade * 2); }
      g.globalCompositeOperation = 'source-over';
    }
    looks.forEach(drawUnder);
    if (GEM3D) {
      const bits = (list, shape) => list.map((h) => ({ x: h.x * DPR, y: h.y * DPR, d: h.sz * DPR, pal: PALS[h.pi], shape: shape || h.shape, spin: h.spin, lean: h.lean, tip: h.tip, t: 4 + ((gt * 0.0006 + h.seed) % 60), seed: h.seed,
        power: shape ? Math.max(0, 1 - (gt - h.born) / h.life) * 0.5 : Math.max(0, 0.9 - (gt - h.born) / 500), data: h.data, shift: h.shift }));
      GEM3D.render([...looks.map(parts).sort((a, b) => (a[0].shape < b[0].shape ? -1 : a[0].shape > b[0].shape ? 1 : 0)).flat(), ...bits(S.halves), ...bits(S.chips, 'shard')]);
      g.drawImage(GEM3D.canvas, 0, 0, W, H);
    }
    else for (const L of looks) g.drawImage(SHEETS[L.pi], 0, 0, PX, PX, L.s.x - L.sz / 2, L.y - L.sz / 2, L.sz, L.sz);
    looks.forEach(drawOver);
    for (const L of looks) drawMarks(L);
    drawBlasts();
    drawFrost();
    g.globalCompositeOperation = 'lighter';
    for (const c of S.cuts) { // vệt cắt loé ngang viên đá
      const t = (gt - c.born) / 200, dx = Math.cos(c.ang) * c.len / 2 * (0.6 + t), dy = Math.sin(c.ang) * c.len / 2 * (0.6 + t);
      for (const [lw, col, a] of [[10, c.col, 0.35], [2.5, '255,255,255', 1]]) { g.lineWidth = lw * (1 - t) + 0.3; g.strokeStyle = rgb(col, a * (1 - t)); g.beginPath(); g.moveTo(c.x - dx, c.y - dy); g.lineTo(c.x + dx, c.y + dy); g.stroke(); }
    }
    for (const r of S.rings) { const t = (gt - r.born) / 500; if (t < 0) continue; g.strokeStyle = rgb(r.col, 0.7 * (1 - t)); g.lineWidth = 4 * (1 - t) + 0.5; g.beginPath(); g.arc(r.x, r.y, r.r0 * (1 + 2.2 * t), 0, Math.PI * 2); g.stroke(); }
    for (const p of S.shards) {
      const t = (gt - p.born) / p.life; g.fillStyle = rgb(p.col, 1 - t); g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.beginPath(); g.moveTo(0, -p.sz); g.lineTo(p.sz * 0.5, p.sz * 0.6); g.lineTo(-p.sz * 0.5, p.sz * 0.6); g.fill(); g.restore();
    }
    g.globalCompositeOperation = 'source-over';
    drawFx(); BOOM.draw(g, W, H); drawDarts(); drawBlade();
    g.textAlign = 'center';
    for (const t of S.texts) {
      const k = (gt - t.born) / 1100, y = t.y - 40 * k, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, pop = 1 + 0.5 * Math.max(0, 1 - k * 7);
      g.save(); g.translate(t.x, y); g.scale(pop, pop);
      g.font = `800 ${t.size}px 'Manrope Variable', sans-serif`; g.fillStyle = rgb(t.col, a); g.shadowColor = rgb(t.col, 0.6 * a); g.shadowBlur = 14; g.fillText(t.big, 0, 0);
      g.shadowBlur = 0; if (t.small) { g.font = "600 15px 'Manrope Variable', sans-serif"; g.fillStyle = rgb('244,235,220', a * 0.95); g.fillText(t.small, 0, 21); }
      g.restore();
    }
    if (S.banner) {
      const b = S.banner, k = (gt - b.born) / b.len, pop = 1 + 0.25 * Math.max(0, 1 - k * 5), a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25, size = Math.min(60, W * 0.11);
      g.save(); g.translate(W / 2, H * 0.3); g.scale(pop, pop);
      g.font = `800 ${size}px 'Manrope Variable', sans-serif`; g.fillStyle = rgb(b.col, a); g.shadowColor = rgb(b.col, 0.5 * a); g.shadowBlur = 24; g.fillText(b.big, 0, 0);
      g.shadowBlur = 0; if (b.small) { g.font = "600 15px 'Manrope Variable', sans-serif"; g.fillStyle = rgb('244,235,220', 0.85 * a); g.fillText(b.small, 0, size * 0.55); }
      g.restore();
    }
    if (S.flash > 0) { g.fillStyle = rgb('255,250,240', S.flash * 0.2); g.fillRect(0, 0, W, H); }
  }

  function loop(now) {
    const dt = Math.min(50, now - last); last = now;
    if (fpsEl) { fpsN++; fpsT += dt; fpsWorst = Math.max(fpsWorst, dt); if (fpsT >= 500) { fpsEl.textContent = `${Math.round((fpsN * 1000) / fpsT)} khung/giây · chậm nhất ${Math.round(fpsWorst)} ms`; fpsN = fpsT = fpsWorst = 0; } }
    if (!S.paused) { const step = dt * (now < S.stopUntil ? 0.08 : now < S.slowUntil ? 0.35 : 1); gt += step; update(step); }
    draw(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // dùng khi kiểm tra tự động (giả lập thời gian), không ảnh hưởng người chơi
  return { S, start, startRun, choose, openMap, slice, endSwing, step(ms) { for (let i = 0; i < ms / 16; i++) { gt += 16; update(16); } draw(); }, now: () => gt, size: () => [W, H] };
}
