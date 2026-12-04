// Chạy lõi xoá khuyết điểm tự động (core/blemish.js) ở luồng nền → app không đơ trong lúc tính (vài giây với ảnh lớn).
import { removeBlemishes } from './blemish.js';

self.onmessage = (e) => {
  const { id, input } = e.data;
  try {
    const out = removeBlemishes({ ...input, onProgress: (f, label) => self.postMessage({ id, progress: f, label }) });
    self.postMessage({ id, rgba: out.rgba, stats: out.stats }, [out.rgba.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
