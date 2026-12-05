// Chạy lõi xoá khuyết điểm (core/blemish.js) ở luồng nền → app không đơ trong lúc tính.
// Tăng tốc 5.12: app cắt vùng mặt + thu nhỏ (blemishFast.prepareFast), chia DẢI và gửi mỗi dải cho một worker này → nhiều nhân chạy song song.
// input.direct = một dải (chạy lõi thẳng); không có cờ = cả ảnh theo bản nhanh một luồng.
import { removeBlemishes } from './blemish.js';
import { removeBlemishesFast } from './blemishFast.js';

self.onmessage = (e) => {
  const { id, input } = e.data;
  try {
    const onProgress = (f, label) => self.postMessage({ id, progress: f, label });
    const out = input.direct ? removeBlemishes({ ...input, onProgress }) : removeBlemishesFast({ ...input, onProgress });
    const L = out.layers;
    self.postMessage({ id, rgba: out.rgba, layers: L, stats: out.stats }, [out.rgba.buffer, L.a.buffer, L.b.buffer, L.p.buffer, L.e.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.stack || err) });
  }
};
