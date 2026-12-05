// Chạy lõi xoá khuyết điểm tự động (core/blemish.js) ở luồng nền → app không đơ trong lúc tính (vài giây với ảnh lớn).
import { removeBlemishes } from './blemish.js';

self.onmessage = (e) => {
  const { id, input } = e.data;
  try {
    const out = removeBlemishes({ ...input, onProgress: (f, label) => self.postMessage({ id, progress: f, label }) });
    const L = out.layers;
    self.postMessage({ id, rgba: out.rgba, layers: L, stats: out.stats }, [out.rgba.buffer, L.a.buffer, L.b.buffer, L.p.buffer, L.e.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
