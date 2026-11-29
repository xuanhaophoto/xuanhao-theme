// Thử hiệu ứng khuôn mặt trên ảnh thật trong app: mỗi ảnh 1 hàng các ô cắt sát mặt (gốc + từng thiết lập).  node fx.mjs <ra.png> <url…>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [outPng, ...urls] = process.argv.slice(2);
const SETS = JSON.parse(process.env.SETS || '[["gốc",{}],["V-line +1",{"chin":1}],["Thon mặt +1",{"jaw":1}],["Son, toả 0",{"lips":0.9,"lipSoft":0}],["Son, toả 1",{"lips":0.9,"lipSoft":1}]]');
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=9336', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list; for (let i = 0; i < 40; i++) { try { list = await (await fetch('http://127.0.0.1:9336/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.onopen = r);
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.consoleAPICalled') console.error('[page]', d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const TW = 300;
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Runtime.enable'); await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(5000);
const expr = `(async()=>{
  const $ = (s) => document.querySelector(s), W = (ms) => new Promise((r) => setTimeout(r, ms));
  const sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;inset:0;z-index:99999;visibility:visible;background:#000;display:grid;grid-template-columns:repeat(${SETS.length},${TW}px);font:12px monospace;color:#fff;overflow:auto';
  const out = [];
  window.__stat = async () => { const bm = await createImageBitmap(await __ed.toBlob('image/png')); const c = new OffscreenCanvas(240, 360); const x = c.getContext('2d'); x.drawImage(bm, 0, 0, 240, 360); const d = x.getImageData(0, 0, 240, 360).data;
    const s0 = new OffscreenCanvas(240, 360).getContext('2d'); s0.drawImage(__ed.source, 0, 0, 240, 360); const o = s0.getImageData(0, 0, 240, 360).data;
    let sat = 0, lum = 0, diff = 0; for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i+1], d[i+2]), mn = Math.min(d[i], d[i+1], d[i+2]); sat += mx ? (mx - mn) / mx : 0; lum += (d[i] + d[i+1] + d[i+2]) / 3; diff += Math.abs(d[i] - o[i]) + Math.abs(d[i+1] - o[i+1]) + Math.abs(d[i+2] - o[i+2]); }
    const n = d.length / 4; return { sat: +(sat / n).toFixed(3), lum: +(lum / n).toFixed(1), diffVsGoc: +(diff / n / 3).toFixed(2) }; };
  for (const u of ${JSON.stringify(urls)}) {
    const b = await (await fetch(u)).blob(); const dt = new DataTransfer(); dt.items.add(new File([b], 'x.webp', { type: b.type }));
    const fi = $('#ce-file'); fi.files = dt.files; fi.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 60 && !/khuôn mặt/.test($('.ce-msg').textContent); i++) await W(500);
    console.log('msg', $('.ce-msg').textContent);
    const fd = await import('/src/core/facedetect.js'); const faces = await fd.detectFaces(__ed.source);
    if (!faces.length) { out.push([u, 0]); continue; }
    const f = faces.sort((a, c) => (c[454][0] - c[234][0]) - (a[454][0] - a[234][0]))[0]; // mặt to nhất
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0; f.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const S = __ed.source, cx = (x0 + x1) / 2 * S.width, cy = (y0 + y1) / 2 * S.height, side = Math.max((x1 - x0) * S.width, (y1 - y0) * S.height) * 1.5;
    for (const [name, vals] of ${JSON.stringify(SETS)}) {
      document.querySelectorAll('.ce-reset')[0].click(); await W(150);
      for (const [k, v] of Object.entries(vals)) { if (k === '__click') { for (const sel of v) document.querySelector(sel).click(); continue; } const s = document.querySelector('[data-k="' + k + '"], [data-f="' + k + '"]'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }
      if (window.__stat) out.push([name, await window.__stat()]);
      await W(500);
      console.log('render', name);
      const bm = await createImageBitmap(await __ed.toBlob('image/png'));
      const k = bm.width / S.width, t = document.createElement('canvas'); t.width = ${TW}; t.height = ${TW};
      const x = t.getContext('2d'); x.drawImage(bm, (cx - side / 2) * k, (cy - side / 2) * k, side * k, side * k, 0, 0, ${TW}, ${TW});
      x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(0, 0, ${TW}, 16); x.fillStyle = '#fff'; x.fillText(u.split('/').pop().slice(0, 18) + ' · ' + name, 4, 12);
      sheet.append(t);
    }
    out.push([u.split('/').pop(), faces.length]);
  }
  document.body.append(sheet); return out;
})()`;
const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
console.log(JSON.stringify(r.result?.result?.value || r.result?.exceptionDetails?.exception?.description || r.result));
const rows = Math.max(1, urls.length);
await send('Emulation.setDeviceMetricsOverride', { width: SETS.length * TW, height: rows * TW, deviceScaleFactor: 1, mobile: false }); await sleep(400);
const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(outPng, Buffer.from(s.result.data, 'base64'));
ws.close(); chrome.kill();
