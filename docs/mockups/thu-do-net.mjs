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
// Độ nét toàn ảnh trước/sau: năng lượng Laplace (r=1 và r=2) ở cỡ ảnh thật; cả ảnh + vùng tóc/áo (ngoài da). Thử từng thanh của Miracle để tìm thủ phạm.
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(6500);
console.log(await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
let b=await (await fetch('${IMG}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.webp',{type:b.type}));
const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(800);
const cv=$('.ce-canvas');const E=(c)=>{const w=c.width,h=c.height,x=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0);const d=x.getImageData(0,0,w,h).data;let e1=0,e2=0,n=0;
 const Y=(i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];for(let y=3;y<h-3;y+=3)for(let xx=3;xx<w-3;xx+=3){const i=(y*w+xx)*4,c0=Y(i);e1+=Math.abs(4*c0-Y(i-4)-Y(i+4)-Y(i-4*w)-Y(i+4*w));e2+=Math.abs(4*c0-Y(i-8)-Y(i+8)-Y(i-8*w)-Y(i+8*w));n++}return [+(e1/n).toFixed(2),+(e2/n).toFixed(2)]};
__ed.renderNow();const base=E(cv);const out={base};
$('.ce-mbtn').click();await Wt(3800);__ed.renderNow();out.miracle=E(cv);
const vals={};document.querySelectorAll('input[data-k]').forEach(s=>{const z={keep:.35,teethSoft:.3,eyeSoft:.3,browSoft:.3,blushSoft:.5,lipSoft:.3,grainSize:.3,sculptSoft:.5}[s.dataset.k]||0;if(Math.abs(+s.value-z)>1e-6)vals[s.dataset.k]=+s.value});out.vals=vals;
// bỏ từng thanh một để xem thanh nào làm mờ
for(const k of ['denoise','skin','even','sharp','clarity','sculpt','dehaze']){if(!(k in vals))continue;const s=document.querySelector('[data-k="'+k+'"]');const old=s.value;s.value=({skin:0,keep:.35}[k]??0);s.dispatchEvent(new Event('input',{bubbles:true}));await Wt(200);__ed.renderNow();out['no_'+k]=E(cv);s.value=old;s.dispatchEvent(new Event('input',{bubbles:true}));}
return JSON.stringify(out)})()`));
ws.close(); chrome.kill();
