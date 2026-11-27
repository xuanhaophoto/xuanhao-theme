import { defineConfig } from 'vite';
import fs from 'node:fs';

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

export default defineConfig(({ command }) => ({
  // bản build nằm trong theme → đường dẫn file tính từ thư mục theme trên web
  base: command === 'build' ? '/wp-content/themes/xuanhao/dist/' : '/',
  publicDir: false, // ảnh/video trong public/ nằm ở gốc web (/img, /video) — trên máy là liên kết, trên host đã có sẵn
  plugins: [hotFile()],
  server: {
    port: PORT, strictPort: true, cors: true, origin: `http://localhost:${PORT}`,
    // Mở localhost:5174 = xem WordPress (xuanhao.local) qua Vite, cùng một địa chỉ nên JS/CSS dev nạp được
    proxy: {
      '^/(?!@vite|@id|@fs|src/|node_modules/|__vite).*': {
        target: 'http://xuanhao.local', changeOrigin: true,
        headers: { 'X-Forwarded-Host': `localhost:${PORT}` },
      },
    },
  },
  build: {
    outDir: 'dist', manifest: true, emptyOutDir: true, chunkSizeWarningLimit: 700,
    rollupOptions: { input: ['src/main.js', 'src/about.js', 'src/portfolio.js', 'src/notfound.js', 'src/album.js', 'src/resources.js', 'src/podcast.js', 'src/bang-gia.js', 'src/nhiep-anh.js', 'src/quay-dung.js', 'src/thiet-ke-website.js'] },
  },
}));
