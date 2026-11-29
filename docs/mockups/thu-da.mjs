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
const INT = process.env.INT || '1.5', SETS = process.env.SETS || '';
const out = await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
let b=await (await fetch('${IMG}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:b.type}));
const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(800);
const fd=await import('/src/core/facedetect.js');const faces=await fd.detectFaces(__ed.source);const f=faces.sort((a,c)=>(c[454][0]-c[234][0])-(a[454][0]-a[234][0]))[0];
const src=__ed.source,Wd=src.width,Hd=src.height,fw=(f[454][0]-f[234][0])*Wd;
const cx=f[${process.env.PT || 205}][0]*Wd,cy=f[${process.env.PT || 205}][1]*Hd,R=Math.round(fw*0.16),x0=Math.round(cx-R),y0=Math.round(cy-R),S=2*R;
const grab=(cv)=>{const c=new OffscreenCanvas(S,S).getContext('2d',{willReadFrequently:true});c.drawImage(cv,x0,y0,S,S,0,0,S,S);return c.getImageData(0,0,S,S)};
const stat=(im)=>{const d=im.data,n=S*S,Y=new Float32Array(n);let r=0,g=0,bb=0,sat=0;for(let i=0,k=0;i<n;i++,k+=4){r+=d[k];g+=d[k+1];bb+=d[k+2];const mx=Math.max(d[k],d[k+1],d[k+2]),mn=Math.min(d[k],d[k+1],d[k+2]);sat+=mx?(mx-mn)/mx:0;Y[i]=(.2126*d[k]+.7152*d[k+1]+.0722*d[k+2])/255}
 const lap=(s)=>{let e=0,m=0;for(let y=s;y<S-s;y+=2)for(let x=s;x<S-s;x+=2){const i=y*S+x;e+=Math.abs(4*Y[i]-Y[i-s]-Y[i+s]-Y[i-s*S]-Y[i+s*S]);m++}return +(e/m*1000).toFixed(2)};
 const blk=Math.max(4,Math.round(S/8));const bm=[];for(let by=0;by+blk<=S;by+=blk)for(let bx=0;bx+blk<=S;bx+=blk){let s=0;for(let y=by;y<by+blk;y++)for(let x=bx;x<bx+blk;x++)s+=Y[y*S+x];bm.push(s/blk/blk)}const mu=bm.reduce((a,b)=>a+b,0)/bm.length;const blot=Math.sqrt(bm.reduce((a,b)=>a+(b-mu)**2,0)/bm.length);
 return {rgb:[r/n,g/n,bb/n].map(v=>+v.toFixed(1)),sat:+(sat/n).toFixed(3),fine:lap(1),mid:lap(3),big:lap(8),blot:+(blot*1000).toFixed(2)}};
const before=grab(src);
${SETS ? `for(const [k,v] of Object.entries(${SETS})){const s=document.querySelector('[data-k="'+k+'"],[data-f="'+k+'"]');s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))}` : `$('.ce-mbtn').click();await Wt(3500);const s=$('#ce-int');s.value=${INT};s.dispatchEvent(new Event('input',{bubbles:true}));`}
await Wt(500);__ed.renderNow();const after=grab($('.ce-canvas'));
const vals=['skin','keep','even','redu','glow','skinDet','denoise','temp','tint','exposure','sculpt','vib','sharp','clarity'].map(k=>k+'='+(+$('#ce-'+k).value).toFixed(2)).join(' ');
// ảnh ghép trước | sau
const C=document.createElement('canvas');C.width=2*S;C.height=S;const x=C.getContext('2d');x.putImageData(before,0,0);x.putImageData(after,S,0);window.__pair=C.toDataURL('image/png');
return {B:stat(before),A:stat(after),vals,S}})()`);
console.log(JSON.stringify(out));
const png = await ev(`window.__pair`); if (png) writeFileSync(join(OUT, (process.env.NAME || 'skin') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
ws.close(); chrome.kill();
