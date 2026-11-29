// Thử nhận diện mặt trên cả loạt ảnh của web, vẽ điểm mặt lên ảnh nhỏ, chụp thành 1 bảng.  node batch.mjs <ra.png> <url1> <url2> ...
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [outPng, ...urls] = process.argv.slice(2);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=9335', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list; for (let i = 0; i < 40; i++) { try { list = await (await fetch('http://127.0.0.1:9335/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const COLS = 4, TW = 400;
await send('Emulation.setDeviceMetricsOverride', { width: COLS * TW, height: 1200, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(4000);
const expr = `(async()=>{
  const fd = await import('/src/core/facedetect.js?t=' + Date.now());
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#000;display:grid;grid-template-columns:repeat(${COLS},${TW}px);font:12px monospace;color:#fff';
  const res = [];
  for (const u of ${JSON.stringify(urls)}) {
    const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
    const t0 = performance.now(); const faces = await fd.detectFaces(c); const ms = Math.round(performance.now() - t0);
    const k = ${TW} / c.width, t = document.createElement('canvas'); t.width = ${TW}; t.height = Math.round(c.height * k);
    const x = t.getContext('2d'); x.drawImage(c, 0, 0, t.width, t.height);
    faces.forEach((f, i) => { x.fillStyle = ['#0f0', '#f0f', '#0ff', '#ff0', '#f80', '#08f'][i % 6]; f.forEach(([a, b]) => x.fillRect(a * t.width, b * t.height, 1.5, 1.5)); });
    x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(0, 0, 230, 18); x.fillStyle = '#fff'; x.fillText(u.split('/').pop() + ' · ' + faces.length + ' mặt · ' + ms + 'ms', 4, 13);
    document.body.append(t); res.push([u.split('/').pop(), faces.length, ms]);
  }
  return res;
})()`;
const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
console.log(JSON.stringify(r.result?.result?.value || r.result));
const h = await send('Runtime.evaluate', { expression: 'document.body.scrollHeight', returnByValue: true });
await send('Emulation.setDeviceMetricsOverride', { width: COLS * TW, height: h.result.result.value, deviceScaleFactor: 1, mobile: false }); await sleep(300);
const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(outPng, Buffer.from(s.result.data, 'base64'));
ws.close(); chrome.kill();
