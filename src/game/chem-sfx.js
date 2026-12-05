// Âm thanh game chém đá: file CC0 ở assets/game-sfx (xem CREDITS.md). Mỗi nhóm có vài ứng viên; lựa chọn lưu ở localStorage 'chemDaSfx' (trang nghe thử ghi vào).
export const GROUPS = {
  chem: { label: 'Vung dao', n: 3, vol: 0.5 },
  vo: { label: 'Đá vỡ', n: 3, vol: 0.55, def: 3 },
  chuong: { label: 'Combo (cao độ tăng dần)', n: 3, vol: 0.6 },
  no: { label: 'Nổ lớn, Bùng sáng', n: 3, vol: 0.8 },
  set: { label: 'Sét (đá cầu vồng)', n: 2, vol: 0.7 },
  hut: { label: 'Hố hút (đá đen)', n: 2, vol: 0.8 },
  bom: { label: 'Chém trúng đá khói', n: 3, vol: 1 },
  xu: { label: 'Đá vàng, thưởng', n: 2, vol: 0.55 },
};
const URLS = Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, Array.from({ length: g.n }, (_, i) => new URL(`../assets/game-sfx/${k}-${i + 1}.mp3`, import.meta.url).href)]));
export const picks = () => { try { return JSON.parse(localStorage.getItem('chemDaSfx')) || {}; } catch { return {}; } };
export const pick = (k, i) => localStorage.setItem('chemDaSfx', JSON.stringify({ ...picks(), [k]: i }));

export function createSfx(isMuted = () => false) {
  let AC = null, out = null;
  const raw = {}, buf = {}, last = {};
  const fetching = Promise.all(Object.entries(URLS).flatMap(([k, list]) => list.map((u, i) => fetch(u).then((r) => r.arrayBuffer()).then((a) => { raw[`${k}${i + 1}`] = a; }).catch(() => {}))));
  async function decode() {
    await fetching;
    for (const [key, a] of Object.entries(raw)) {
      const b = await AC.decodeAudioData(a.slice(0)).catch(() => null);
      if (!b) continue;
      const d = b.getChannelData(0); let peak = 0.01, start = 0;
      for (let i = 0; i < d.length; i += 4) peak = Math.max(peak, Math.abs(d[i]));
      while (start < d.length && Math.abs(d[start]) < peak * 0.06) start++; // cắt khoảng lặng đầu file cho khớp nhát chém
      buf[key] = { b, offset: start / b.sampleRate, gain: Math.min(4, 0.9 / peak) };
    }
  }
  return {
    wake() {
      // iPhone để im lặng vẫn tắt tiếng Web Audio → báo là đang "phát nhạc" (iOS 16.4+); tắt tiếng trong game thì trả về mặc định
      try { if (navigator.audioSession) navigator.audioSession.type = isMuted() ? 'auto' : 'playback'; } catch {}
      if (!AC) {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        out = AC.createDynamicsCompressor(); out.connect(AC.destination); // nhiều tiếng chồng nhau không bị vỡ
        this.ready = decode();
      }
      if (AC.state !== 'running') AC.resume()?.catch(() => {}); // gồm cả 'interrupted' của iPhone sau khi chuyển app
      return this.ready;
    },
    // gap: khoảng cách tối thiểu (ms) giữa hai lần phát cùng nhóm
    play(k, { rate = 1, vol = 1, gap = 40, delay = 0, i } = {}) {
      if (!AC || isMuted()) return;
      const s = buf[`${k}${i || picks()[k] || GROUPS[k].def || 1}`], now = performance.now();
      if (!s || (now - (last[k] || 0) < gap)) return;
      last[k] = now;
      const src = AC.createBufferSource(), g = AC.createGain();
      src.buffer = s.b; src.playbackRate.value = rate; g.gain.value = s.gain * GROUPS[k].vol * vol;
      src.connect(g); g.connect(out); src.start(AC.currentTime + delay, s.offset);
    },
  };
}
