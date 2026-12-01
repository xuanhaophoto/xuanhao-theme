// Thử nút Miracle trên NHIỀU ảnh: in thông số Miracle tự chọn (nhiệt màu, sắc, sáng, tương phản…) cho từng ảnh → thấy ngay ảnh nào bị đẩy quá tay.
// Cách chạy (cần dev server cổng 5174 đang chạy): MSYS_NO_PATHCONV=1 node docs/mockups/thu-miracle-bo-anh.mjs /img/portfolio/portrait/a.webp /img/_t/b.jpg
// Lưu ý: tắt hết cửa sổ Chrome thử nghiệm cũ trước khi chạy; trong Git Bash phải có MSYS_NO_PATHCONV=1 (đường dẫn bắt đầu bằng / bị đổi thành đường dẫn Windows).
import { spawn } from 'node:child_process'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const PORT = 9421;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let l; for (let i = 0; i < 40; i++) { try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(l.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? JSON.stringify(r.result?.exceptionDetails ?? r).slice(0,300); };
await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const imgs = process.argv.slice(2);
for (const im of imgs) {
  await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(7000);
  const out = await ev(`(async()=>{try{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
  let b=await (await fetch('${im}')).blob();const dt=new DataTransfer();dt.items.add(new File([b],'a.jpg',{type:b.type}));
  const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
  for(let i=0;i<60&&!(window.__ed?.faceCount>0);i++)await Wt(500);await Wt(1200);
  const fc=__ed.faceCount;$('.ce-mbtn').click();await Wt(5500);
  const g=k=>{const e=document.querySelector('#ce-'+k);return e?+(+e.value).toFixed(2):null};
  return JSON.stringify({ok:1,url:location.href,faces:fc,temp:g('temp'),tint:g('tint'),exposure:g('exposure'),highlights:g('highlights'),contrast:g('contrast'),sat:g('sat'),vib:g('vib')})}catch(e){return 'ERR '+e.message}})()`);
  console.log(im.split('/').pop().slice(0, 30).padEnd(31), out);
}
ws.close(); chrome.kill();
