// Đo + chụp /chinh-anh/ ở nhiều cỡ màn bằng Chrome ẩn (giao thức DevTools, không cần puppeteer)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = process.argv[2];
const URL = 'http://localhost:5174/chinh-anh/' + (process.env.NEN ? '?nen=' + process.env.NEN : '');
const SIZES = process.env.ONLY ? process.env.ONLY.split(',').map((x) => x.split('x').map(Number)) : [[1746, 980], [1440, 900], [1180, 820], [920, 1000], [520, 900], [390, 844]];
const SHOTS = new Set(['1440', '390']);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=9333', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver; for (let i = 0; i < 40; i++) { try { ver = await (await fetch('http://127.0.0.1:9333/json/list')).json(); break; } catch { await sleep(250); } }
const page = ver.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

const MEASURE = `(async()=>{const $=s=>document.querySelector(s);const W=ms=>new Promise(r=>setTimeout(r,ms));
const b=await (await fetch('/img/photo/a0416-1600.webp')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:'image/webp'}));dt.items.add(new File([b],'b.webp',{type:'image/webp'}));
const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<40&&!/khuôn mặt/.test($('.ce-msg').textContent);i++)await W(500);
document.querySelector('[data-go="light"]').click();document.querySelector('[data-go="${process.env.G || 'skin'}"]').click();${process.env.G === 'quick' ? "document.querySelector('[data-preset=glow]').click();" : ''};await W(400);
const vw=innerWidth,bad=[];
document.querySelectorAll('.ce-ed *').forEach(e=>{if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')return;const r=e.getBoundingClientRect();if(r.width&&(r.right>vw+0.5||r.left<-0.5))bad.push((e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right));});
const wrap=[...document.querySelectorAll('.ce-ed button, .ce-ed label.ce-zbtn, .ce-ed summary, .ce-rb span, .ce-ptitle')].filter(e=>e.offsetParent&&e.getClientRects().length).filter(e=>{const cs=getComputedStyle(e);const lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.3;return e.scrollWidth>e.clientWidth+1||(e.tagName==='SPAN'&&e.getBoundingClientRect().height>lh*1.6)}).map(e=>e.textContent.trim().slice(0,20));
const R=s=>{const e=$(s);if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]};
// chồng lấn trong thanh trên (điện thoại: các nút dời lên)
const tops=[...document.querySelectorAll('.ce-top > *, .ce-toolbar, .ce-save')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none').map(e=>[e.className,e.getBoundingClientRect()]);
const over=[];for(let i=0;i<tops.length;i++)for(let j=i+1;j<tops.length;j++){const a=tops[i][1],c=tops[j][1];if(a.width&&c.width&&a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1)over.push(tops[i][0]+' x '+tops[j][0]);}
const tb=$('.ce-toolbar'),bar=$('.ce-bar');const kids=[...bar.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());let gap=999;for(let i=1;i<kids.length;i++)gap=Math.min(gap,Math.round(kids[i].left-kids[i-1].right));const rl=$('.ce-rail');return {railOver:rl.scrollHeight-rl.clientHeight,tbOver:tb.scrollWidth-tb.clientWidth,barGap:gap,sw:document.documentElement.scrollWidth,vw,bad:bad.slice(0,8),wrap,over,top:R('.ce-top'),rail:R('.ce-rail'),panel:R('.ce-panel'),stage:R('.ce-stage'),bar:R('.ce-bar'),canvas:R('.ce-canvas'),toolbar:R('.ce-toolbar'),save:R('.ce-save'),msg:$('.ce-msg').textContent};})()`;

const res = {};
await send('Page.enable'); await send('Runtime.enable');
for (const [w, h] of SIZES) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: w < 700 });
  await send('Page.navigate', { url: URL }); await sleep(+(process.env.WAIT || 3500));
  const start = await ev(`(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom)]};return {pill:r('.ce-pill'),title:r('.ce-head__title'),drop:r('.ce-drop'),note:r('.ce-note'),vh:innerHeight,sw:document.documentElement.scrollWidth}})()`);
  if (SHOTS.has(String(w))) { const s0 = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, `start-${w}.png`), Buffer.from(s0.data ? s0.data : s0.result.data, 'base64')); }
  res[w] = await ev(MEASURE); res[w].start = start;
  if (process.env.CHECK) res[w].check = await ev(`(async()=>{const st=async()=>{const b=await __ed.toBlob('image/png');const bm=await createImageBitmap(b);const c=new OffscreenCanvas(200,300);const x=c.getContext('2d');x.drawImage(bm,0,0,200,300);const d=x.getImageData(0,0,200,300).data;let r=0,g=0,bl=0,sat=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2];const mx=Math.max(d[i],d[i+1],d[i+2]),mn=Math.min(d[i],d[i+1],d[i+2]);sat+=mx?(mx-mn)/mx:0}const n=d.length/4;return [r/n,g/n,bl/n,sat/n].map(v=>+v.toFixed(3))};
const set=(k,v)=>{const s=document.querySelector('#ce-'+k);s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}))};
const a=await st();set('s1',1);await new Promise(r=>setTimeout(r,300));const b=await st();set('s1',-1);await new Promise(r=>setTimeout(r,300));const c=await st();set('s1',0);set('h1',1);await new Promise(r=>setTimeout(r,300));const d=await st();set('h1',0);set('l5',1);await new Promise(r=>setTimeout(r,300));const e=await st();set('l5',0);return {base:a,orangeSatUp:b,orangeSatDown:c,orangeHue:d,blueLum:e}})()`);
  res[w].font = await ev(`getComputedStyle(document.querySelector('.ce-rb')).fontFamily + ' | ' + getComputedStyle(document.querySelector('.ce-ib')).fontFamily`);
  await ev(`(()=>{const s=document.querySelector('[data-k="skin"]');s.value=.62;s.dispatchEvent(new Event('input',{bubbles:true}));s.closest('.ce-row').classList.add('is-drag');const t=document.querySelector('[data-k="glow"]');t.value=.3;t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`); await sleep(300);
  if (process.env.G === 'mix') await ev(`(()=>{document.querySelector('[data-mix="1"]').click();const s=document.querySelector('#ce-s1');s.value=.5;s.dispatchEvent(new Event('input',{bubbles:true}));const h=document.querySelector('#ce-h1');h.value=-.3;h.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  if (process.env.G === 'grade') res[w].g = await ev(`(async()=>{const st=async()=>{const b=await __ed.toBlob('image/png');const bm=await createImageBitmap(b);const c=new OffscreenCanvas(100,150);const x=c.getContext('2d');x.drawImage(bm,0,0,100,150);const d=x.getImageData(0,0,100,150).data;let r=0,g=0,bl=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2]}const n=d.length/4;return [r/n,g/n,bl/n].map(v=>+v.toFixed(1))};
const set=(k,v,ch)=>{const s=document.querySelector('[data-k="'+k+'"]');s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));if(ch)s.dispatchEvent(new Event('change',{bubbles:true}))};
const a=await st();set('gShX',-0.35);set('gShY',-0.45,1);set('gHiX',0.55);set('gHiY',0.25,1);set('gMiL',0.2,1);await new Promise(r=>setTimeout(r,300));const b=await st();return {before:a,after:b,undo:!document.querySelector('[data-h=undo]').disabled,midL:document.querySelector('output[for=ce-gMiL]').textContent}})()`);
  if (process.env.G === 'makeup') await ev(`(()=>{document.querySelectorAll('.ce-chip')[1].click();return 1})()`);
  await sleep(400);
  if (SHOTS.has(String(w))) { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, `chinh-anh-${w}.png`), Buffer.from(s.result.data, 'base64')); }
}
console.log(JSON.stringify(res, null, 0));
ws.close(); chrome.kill();
