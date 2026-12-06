import { defineConfig } from 'vite';
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

const PORT = 5174; // 5173 để dành cho xuanhao-landing
const HOT = new URL('./hot', import.meta.url);

// Ghi file `hot` khi chạy dev để functions.php biết nạp từ Vite; tắt dev thì xoá.
const hotFile = () => ({
  name: 'xh-hot-file',
  configureServer(server) {
    // ghi lại mỗi 3 giây (nhịp tim): Vite bị tắt ngang thì file cũ dần, WordPress tự quay về bản build
    const beat = () => fs.writeFileSync(HOT, `http://localhost:${PORT}`);
    server.httpServer?.once('listening', () => { beat(); setInterval(beat, 3000).unref(); });
    const clean = () => { try { fs.unlinkSync(HOT); } catch {} };
    process.once('SIGINT', () => { clean(); process.exit(); });
    process.once('SIGTERM', () => { clean(); process.exit(); });
    server.httpServer?.once('close', clean);
  },
});

// Xem trên điện thoại (giống Prepros): Vite mở cho mạng nhà (server.host), in địa chỉ LAN + mã QR ra màn hình và ghi `dev-qr.png`.
// Điện thoại cùng Wi-Fi quét mã là vào. Sửa CSS/JS: tự cập nhật; sửa PHP/HTML/JSON (template, chữ, i18n): tự tải lại trang.
const lanIp = () => {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list || []).map((x) => ({ name, ...x })));
  const v4 = all.filter((x) => x.family === 'IPv4' && !x.internal && !/vEthernet|VirtualBox|VMware|WSL|Bluetooth/i.test(x.name));
  return (v4.find((x) => x.address.startsWith('192.168.')) || v4.find((x) => /^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(x.address)) || v4[0])?.address;
};
const phonePreview = () => ({
  name: 'xh-phone-preview',
  configureServer(server) {
    server.httpServer?.once('listening', async () => {
      const ip = lanIp();
      if (!ip) return;
      const url = `http://${ip}:${PORT}/`;
      try {
        await QRCode.toFile(fileURLToPath(new URL('./dev-qr.png', import.meta.url)), url, { width: 420, margin: 2 });
        const txt = await QRCode.toString(url, { type: 'terminal', small: true });
        console.log(`
  Xem trên điện thoại (cùng Wi-Fi): ${url}
${txt}  (mã QR cũng lưu ở dev-qr.png)
`);
      } catch (e) { console.log(`
  Xem trên điện thoại (cùng Wi-Fi): ${url}
`); }
    });
    // sửa file PHP / HTML / JSON của theme → tải lại trang trên mọi máy đang xem
    server.watcher.add(['templates', 'inc', 'parts', 'i18n'].map((d) => fileURLToPath(new URL(`./${d}`, import.meta.url))));
    server.watcher.on('change', (f) => { if (/[\\/](templates|inc|parts|i18n)[\\/].+\.(php|html|json)$/.test(f)) server.ws.send({ type: 'full-reload', path: '*' }); });
  },
  // anh muốn: sửa gì (CSS, JS, PHP) điện thoại cũng TẢI LẠI HẲN trang để thấy rõ, không cập nhật ngầm
  // (chỉ file trong src/ — KHÔNG tính file `hot` ghi mỗi 3 giây, kẻo trang tải lại liên tục)
  handleHotUpdate({ file, server }) {
    if (!/[\\/]src[\\/]/.test(file)) return;
    server.ws.send({ type: 'full-reload', path: '*' });
    return [];
  },
});

// Nén sẵn file .wasm (nhận diện khuôn mặt) lúc build: host không tự nén file nặng → .htaccess gửi bản .br này.
const brWasm = () => ({
  name: 'xh-br-wasm',
  apply: 'build',
  closeBundle() {
    const dir = fileURLToPath(new URL('./dist/assets/', import.meta.url));
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.wasm'))) {
      const raw = fs.readFileSync(dir + f);
      fs.writeFileSync(`${dir + f}.br`, zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }));
    }
  },
});

// Dấu bản quyền đầu mọi file JS khi build (đứng đầu file, minify không xoá được vì nằm ngoài bước nén).
const copyrightBanner = () => ({
  name: 'xh-copyright',
  apply: 'build',
  generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) if (f.type === 'chunk') f.code = '/*! Miracle Glow · © Xuân Hào Studio · xuanhaophoto.com · Mọi quyền được bảo lưu. */' + String.fromCharCode(10) + f.code;
  },
});

export default defineConfig(({ command }) => ({
  // bản build nằm trong theme → đường dẫn file tính từ thư mục theme trên web
  base: command === 'build' ? '/wp-content/themes/xuanhao/dist/' : '/',
  publicDir: false, // ảnh/video trong public/ nằm ở gốc web (/img, /video) — trên máy là liên kết, trên host đã có sẵn
  plugins: [hotFile(), phonePreview(), brWasm(), copyrightBanner()],
  server: {
    port: PORT, strictPort: true, cors: true,
    host: true, // mở cho mạng nhà để điện thoại xem được (không đặt origin: đường dẫn file đi theo địa chỉ đang mở, localhost hay 192.168.x.x)
    // Mở localhost:5174 = xem WordPress (xuanhao.local) qua Vite, cùng một địa chỉ nên JS/CSS dev nạp được
    proxy: {
      '^/(?!@vite|@id|@fs|src/|node_modules/|__vite).*': {
        target: 'http://xuanhao.local', changeOrigin: true,
        // báo cho WordPress địa chỉ đang mở (tên riêng X-XH-Dev-Host vì nginx của Local tự ghi đè X-Forwarded-Host thành xuanhao.local)
        // (localhost:5174 hoặc 192.168.x.x:5174) để link trong trang trỏ đúng chỗ
        configure: (proxy) => proxy.on('proxyReq', (req, inc) => req.setHeader('X-XH-Dev-Host', inc.headers.host || `localhost:${PORT}`)),
      },
    },
  },
  build: {
    outDir: 'dist', manifest: true, emptyOutDir: true, chunkSizeWarningLimit: 700,
    rollupOptions: { input: ['src/main.js', 'src/about.js', 'src/portfolio.js', 'src/notfound.js', 'src/album.js', 'src/resources.js', 'src/podcast.js', 'src/bang-gia.js', 'src/nhiep-anh.js', 'src/quay-dung.js', 'src/thiet-ke-website.js', 'src/giao-anh.js', 'src/dat-lich.js', 'src/chinh-anh.js', 'src/miracle-glow.js', 'src/game.js'] },
  },
}));
