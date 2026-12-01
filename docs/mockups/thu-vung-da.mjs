// Thử đợt 2.12 (2): Miracle + hiệu ứng, tự chỉnh sáng, cắt ảnh Enter/Shift/Alt, Curve đầu mút, nút nhóm, lỗi console.
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const OUT = process.argv[2], W = 1440, H = 900;
const IMG = process.env.IMG || '/img/portfolio/portrait/img-1946-1600.webp';
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + (process.env.PORT || 9348), '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let l; for (let i = 0; i < 40; i++) { try { l = await (await fetch('http://127.0.0.1:' + (process.env.PORT || 9348) + '/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(l.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(); const errs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text).slice(0, 300)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('err ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
const shot = async (name, clip) => { const s = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); writeFileSync(join(OUT, name + '.png'), Buffer.from(s.result.data, 'base64')); };
const mouse = async (type, x, y, mod = 0) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, modifiers: mod });
const key = async (k, code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: k === 'Enter' ? 13 : 27 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: k === 'Enter' ? 13 : 27 }); };
const R = async (sel) => JSON.parse(await ev(`JSON.stringify(document.querySelector('${sel}').getBoundingClientRect())`));
// Đo da trước/sau Miracle: vùng má, so màu (RGB, bão hoà), kết cấu (năng lượng Laplace mịn / vừa), loang (độ lệch mảng lớn). Xuất ảnh cắt trước | sau.
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(6500);
// Xem VÙNG DA nhận diện: ghép [ảnh gốc | mặt nạ da | ảnh sau khi làm da] quanh khuôn mặt lớn nhất. IMGS=a.webp,b.webp  SETS='{"skin":0.7,"even":0.3}' (các thanh Làn da)
const imgs = (process.env.IMGS || '/img/portfolio/portrait/img-1946-1600.webp').split(',');
for (const [n, IMG1] of imgs.entries()) {
  const res = await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
  let b=await (await fetch('${IMG1}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:b.type}));
  const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
  for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(1200);
  const setv=(k,v)=>{const s=$('#ce-'+k);s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))};
  const fd=await import('/src/core/facedetect.js');const faces=await fd.detectFaces(__ed.source);
  if(!faces.length)return 'NOFACE';
  const f=faces.sort((a,c)=>(c[454][0]-c[234][0])-(a[454][0]-a[234][0]))[0];
  const cv=$('.ce-canvas'),Wd=cv.width,Hd=cv.height,fw=(f[454][0]-f[234][0])*Wd,cx=f[1][0]*Wd,cy=f[1][1]*Hd,R=Math.round(fw*0.95),x0=Math.max(0,Math.round(cx-R)),y0=Math.max(0,Math.round(cy-R*1.05)),S=Math.min(2*R,Wd-x0,Hd-y0);
  const grab=()=>{__ed.renderNow();const c=new OffscreenCanvas(S,S).getContext('2d');c.drawImage(cv,x0,y0,S,S,0,0,S,S);return c.getCanvas?c.getCanvas():null};
  const out=document.createElement('canvas');out.width=3*S;out.height=S;const ox=out.getContext('2d');
  ox.drawImage(cv,x0,y0,S,S,0,0,S,S);
  const SETS=${process.env.SETS || '{"skin":0.7,"even":0.3}'};for(const [k,v] of Object.entries(SETS))setv(k,v);await Wt(900);
  __ed.showMask(true);await Wt(300);__ed.renderNow();ox.drawImage(cv,x0,y0,S,S,S,0,S,S);
  __ed.showMask(false);await Wt(300);__ed.renderNow();ox.drawImage(cv,x0,y0,S,S,2*S,0,S,S);
  for(const k of Object.keys(SETS))setv(k,0);
  window.__pair=out.toDataURL('image/jpeg',0.9);return 'ok '+S;})()`);
  console.log(IMG1, res);
  const png = await ev(`window.__pair`); if (png && res !== 'NOFACE') writeFileSync(join(OUT, (process.env.NAME || 'mask') + n + '.jpg'), Buffer.from(png.split(',')[1], 'base64'));
  await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(5000);
}
ws.close(); chrome.kill();
