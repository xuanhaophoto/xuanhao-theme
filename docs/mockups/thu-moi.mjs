// Thử son môi: nạp ảnh, bật Son môi, xuất ảnh cắt vùng miệng: gốc | có son | vùng mặt nạ (hồng). IMG=..., LIPS=0.6, NAME=...
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const OUT = process.argv[2], W = 1440, H = 900, PORT = process.env.PORT || 9361;
const IMG = process.env.IMG || '/img/portfolio/portrait/img-1946-1600.webp';
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let l; for (let i = 0; i < 40; i++) { try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(l.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(); const errs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text).slice(0, 300)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('err ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(6500);
const out = await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
let b=await (await fetch('${IMG}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:b.type}));
const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(1200);
const fd=await import('/src/core/facedetect.js');const faces=await fd.detectFaces(__ed.source);const f=faces.sort((a,c)=>(c[454][0]-c[234][0])-(a[454][0]-a[234][0]))[0];
const src=__ed.source,Wd=src.width,Hd=src.height;
const xs=[61,291,0,17].map(i=>f[i][0]*Wd),ys=[61,291,0,17].map(i=>f[i][1]*Hd);const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,R=Math.round((Math.max(...xs)-Math.min(...xs))*0.85);
const x0=Math.round(cx-R),y0=Math.round(cy-R*0.62),Sw=2*R,Sh=Math.round(R*1.24),Z=Math.max(1,Math.min(4,Math.round(560/Sw)));
const C=document.createElement('canvas');C.width=Sw*Z;C.height=Sh*Z*3+8;const x=C.getContext('2d');x.imageSmoothingEnabled=false;x.fillStyle='#111';x.fillRect(0,0,C.width,C.height);
x.drawImage(src,x0,y0,Sw,Sh,0,0,Sw*Z,Sh*Z);
const s=$('[data-k="lips"]');s.value=${process.env.LIPS || 0.6};s.dispatchEvent(new Event('input',{bubbles:true}));
${process.env.SETS ? `for(const [k,v] of Object.entries(${process.env.SETS})){const q=$('[data-k="'+k+'"]');q.value=v;q.dispatchEvent(new Event('input',{bubbles:true}))}` : ''}
${process.env.COLOR ? `__ed.setLipColor(${process.env.COLOR});` : ''}
await Wt(400);__ed.renderNow();x.drawImage($('.ce-canvas'),x0,y0,Sw,Sh,0,Sh*Z+4,Sw*Z,Sh*Z);
__ed.setMkView('lip');__ed.renderNow();x.drawImage($('.ce-canvas'),x0,y0,Sw,Sh,0,2*Sh*Z+8,Sw*Z,Sh*Z);__ed.setMkView(null);
window.__pair=C.toDataURL('image/png');return {Wd,Hd,Sw,Z}})()`);
console.log(JSON.stringify(out), errs.join('\n'));
const png = await ev(`window.__pair`); if (png) writeFileSync(join(OUT, (process.env.NAME || 'moi') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
ws.close(); chrome.kill();
