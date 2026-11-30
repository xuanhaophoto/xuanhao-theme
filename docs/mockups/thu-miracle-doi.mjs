// Thử nút Miracle trên danh sách ảnh: đo Lab da + vùng xám trước/sau, xuất ảnh trước|sau. IMGS=m1,m2 ; OUT dir = argv[2]
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const OUT = process.argv[2], PORT = process.env.PORT || 9581, IMGS = (process.env.IMGS || 'm1,m2').split(','), VARS = (process.env.VARS || 'yellow,blue,green,magenta,dark,bright,pale').split(',');
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + PORT, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'cdp-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let l; for (let i = 0; i < 40; i++) { try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(l.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const wait = new Map(); const errs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text).slice(0, 300)); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description; };
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const res = {};
for (const name of IMGS) for (const vr of VARS) {
  await send('Page.navigate', { url: 'http://localhost:5174/chinh-anh/' }); await sleep(5500);
  const o = await ev(`(async()=>{const $=s=>document.querySelector(s),Wt=ms=>new Promise(r=>setTimeout(r,ms));
  let b0=await (await fetch('/img/_t/${name}.jpg')).blob(); const bm=await createImageBitmap(b0); const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}; const TR=mk(32,48);TR.getContext('2d',{willReadFrequently:true}).drawImage(bm,0,0,32,48);
  const VAR='${vr}', lin2=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4), enc=v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055; const DC=mk(bm.width,bm.height),dg=DC.getContext('2d',{willReadFrequently:true});dg.drawImage(bm,0,0);const im=dg.getImageData(0,0,DC.width,DC.height),px=im.data;
  for(let k=0;k<px.length;k+=4){let r=lin2(px[k]/255),g=lin2(px[k+1]/255),b=lin2(px[k+2]/255);
   if(VAR==='yellow'){r*=1.25;b*=.72}else if(VAR==='blue'){r*=.78;b*=1.25}else if(VAR==='green'){g*=1.15}else if(VAR==='magenta'){g*=.88}else if(VAR==='dark'){r*=.28;g*=.28;b*=.28}else if(VAR==='bright'){r*=2.6;g*=2.6;b*=2.6}
   let R=enc(Math.min(1,r)),G=enc(Math.min(1,g)),B=enc(Math.min(1,b));
   if(VAR==='pale'){const y=.2126*R+.7152*G+.0722*B;R=y+(R-y)*.45;G=y+(G-y)*.45;B=y+(B-y)*.45;R=.5+(R-.5)*.62;G=.5+(G-.5)*.62;B=.5+(B-.5)*.62}
   px[k]=Math.round(Math.max(0,Math.min(1,R))*255);px[k+1]=Math.round(Math.max(0,Math.min(1,G))*255);px[k+2]=Math.round(Math.max(0,Math.min(1,B))*255)}
  dg.putImageData(im,0,0); let b=await new Promise(r=>DC.toBlob(r,'image/jpeg',.95));const dt=new DataTransfer();dt.items.add(new File([b],'a.jpg',{type:b.type}));
  const fi=$('#ce-file');fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));
  for(let i=0;i<120&&!(window.__ed?.faceCount>0);i++)await Wt(500); await Wt(1200);
  const fd=await import('/src/core/facedetect.js');const faces=await fd.detectFaces(__ed.source);const F=faces.sort((a,c)=>(c[454][0]-c[234][0])-(a[454][0]-a[234][0]))[0];
  const lin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4), f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;
  const lab=(R,G,B)=>{R=lin(R);G=lin(G);B=lin(B);const X=(.4124*R+.3576*G+.1805*B)/.95047,Y=.2126*R+.7152*G+.0722*B,Z=(.0193*R+.1192*G+.9505*B)/1.08883;return [116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))]};
  const meas=()=>{__ed.renderNow();const cv=$('.ce-canvas'),x=cv.getContext?null:null;const C=document.createElement('canvas');C.width=cv.width;C.height=cv.height;const g=C.getContext('2d',{willReadFrequently:true});g.drawImage(cv,0,0);
    const S=[],r=Math.max(3,Math.round(C.height/220));
    for(const i of [205,425,151,117,346,50,280]){const px=Math.round(F[i][0]*C.width),py=Math.round(F[i][1]*C.height);const d=g.getImageData(px-r,py-r,2*r+1,2*r+1).data;for(let k=0;k<d.length;k+=4){const L=lab(d[k]/255,d[k+1]/255,d[k+2]/255);if(L[0]>25)S.push(L)}}
    const med=j=>S.map(s=>s[j]).sort((a,b)=>a-b)[S.length>>1];
    // toàn ảnh: độ sáng trung vị, % cháy, % tối
    const D=g.getImageData(0,0,C.width,C.height).data;let ys=[],cl=0,dk=0;for(let k=0;k<D.length;k+=16){const y=(.2126*D[k]+.7152*D[k+1]+.0722*D[k+2])/255;ys.push(y);if(y>.97)cl++;if(y<.04)dk++}ys.sort((a,b)=>a-b);
    return {skinL:+med(0).toFixed(1),skinA:+med(1).toFixed(1),skinB:+med(2).toFixed(1),n:S.length,p50:+ys[ys.length>>1].toFixed(2),clip:+(cl/ys.length*100).toFixed(1),dark:+(dk/ys.length*100).toFixed(1)}};
  const dE=()=>{const T=mk(32,48),tg=T.getContext('2d',{willReadFrequently:true});tg.drawImage($('.ce-canvas'),0,0,32,48);const a=tg.getImageData(0,0,32,48).data,t=TR.getContext('2d').getImageData(0,0,32,48).data;let sum=0,n=0,sa=0,sb=0;for(let k=0;k<a.length;k+=4){const A=lab(a[k]/255,a[k+1]/255,a[k+2]/255),Tt=lab(t[k]/255,t[k+1]/255,t[k+2]/255);sum+=Math.hypot(A[0]-Tt[0],A[1]-Tt[1],A[2]-Tt[2]);sa+=A[1]-Tt[1];sb+=A[2]-Tt[2];n++}return {dE:+(sum/n).toFixed(1),da:+(sa/n).toFixed(1),db:+(sb/n).toFixed(1)}};
  const before=Object.assign(meas(),dE()); const W=$('.ce-canvas').width,H=$('.ce-canvas').height;const A=document.createElement('canvas');A.width=W;A.height=H;A.getContext('2d').drawImage($('.ce-canvas'),0,0);
  $('.ce-mbtn').click(); await Wt(4200); const after=Object.assign(meas(),dE());
  const P=document.createElement('canvas');const s=Math.min(1,900/H);P.width=Math.round(W*s)*2+8;P.height=Math.round(H*s);const q=P.getContext('2d');q.fillStyle='#111';q.fillRect(0,0,P.width,P.height);q.drawImage(A,0,0,W*s,H*s);q.drawImage($('.ce-canvas'),W*s+8,0,W*s,H*s);
  window.__pair=P.toDataURL('image/jpeg',.9);
  const sl=Object.fromEntries(['exposure','temp','tint','sat','vib','contrast'].map(k=>[k,+$('#ce-'+k).value]));window.__dbg=JSON.stringify(window.__wbDbg);return JSON.stringify({before,after,sl,did:[...document.querySelectorAll('.ce-mdid li')].map(x=>x.textContent)})})()`);
  res[name+'/'+vr] = JSON.parse(o); if(process.env.DBG) console.log(vr, await ev('window.__dbg')); const png = await ev('window.__pair'); if (png) writeFileSync(join(OUT, (process.env.TAG || 'base') + '-' + name + '-' + vr + '.jpg'), Buffer.from(png.split(',')[1], 'base64'));
}
console.log(JSON.stringify(res, null, 1), errs.join('\n'));
ws.close(); chrome.kill();
