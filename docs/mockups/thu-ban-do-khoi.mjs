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
// Bản đồ khối: so ảnh có khối (sculpt 1) với ảnh gốc → vùng sáng lên tô vàng, vùng tối đi tô nâu, trên nền ảnh xám. Cắt quanh mặt to nhất.
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(6500);
const png = await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
let b=await (await fetch('${IMG}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:b.type}));
const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(800);
const fd=await import('/src/core/facedetect.js');const faces=await fd.detectFaces(__ed.source);const f=faces.sort((a,c)=>(c[454][0]-c[234][0])-(a[454][0]-a[234][0]))[${process.env.FACE || 0}];
const src=__ed.source,Wd=src.width,Hd=src.height;let x0=1,y0=1,x1=0,y1=0;f.forEach(([x,y])=>{x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)});
const side=Math.max((x1-x0)*Wd,(y1-y0)*Hd)*1.25,cx=(x0+x1)/2*Wd,cy=(y0+y1)/2*Hd,X=Math.round(cx-side/2),Y=Math.round(cy-side/2),T=420;
const grab=(cv)=>{const c=new OffscreenCanvas(T,T).getContext('2d',{willReadFrequently:true});c.drawImage(cv,X,Y,side,side,0,0,T,T);return c.getImageData(0,0,T,T)};
const s=$('[data-k="sculpt"]');s.value=1;s.dispatchEvent(new Event('input',{bubbles:true}));const so=$('[data-k="sculptSoft"]');so.value=${process.env.SOFT || 0.3};so.dispatchEvent(new Event('input',{bubbles:true}));
await Wt(400);__ed.renderNow();const A=grab($('.ce-canvas')).data,B0=grab(src),Bd=B0.data;
const M=new ImageData(T,T);for(let i=0;i<A.length;i+=4){const la=.2126*A[i]+.7152*A[i+1]+.0722*A[i+2],lb=.2126*Bd[i]+.7152*Bd[i+1]+.0722*Bd[i+2],d=(la-lb)/255,g=lb*.75;
 const k=Math.min(1,Math.abs(d)*7);const col=d>0?[255,225,120]:[150,70,30];for(let q=0;q<3;q++)M.data[i+q]=g*(1-k)+col[q]*k;M.data[i+3]=255}
const C=document.createElement('canvas');C.width=3*T;C.height=T;const x=C.getContext('2d');x.putImageData(B0,0,0);const after=new ImageData(new Uint8ClampedArray(A),T,T);x.putImageData(after,T,0);x.putImageData(M,2*T,0);return C.toDataURL('image/png')})()`);
writeFileSync(join(OUT, (process.env.NAME || 'map') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
ws.close(); chrome.kill();
