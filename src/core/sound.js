import { t } from './i18n.js';
// Âm thanh tổng hợp bằng Web Audio (không cần file mp3). Mặc định TẮT, người xem tự bật.
let ctx = null;
let on = false;

function noiseBurst(t, dur, freq, q, gain) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sound = {
  get on() { return on; },
  toggle() {
    on = !on;
    if (on && !ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (on && ctx.state === 'suspended') ctx.resume();
    if (on) this.shutter();
    return on;
  },
  shutter() {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.035, 2600, 1.2, 0.35);       // màn trước
    noiseBurst(t + 0.07, 0.05, 1500, 1.0, 0.28); // màn sau
  },
  key() {
    if (!on || !ctx) return;
    noiseBurst(ctx.currentTime, 0.018, 3800 + Math.random() * 800, 2, 0.12);
  },
  beep() {
    if (!on || !ctx) return;
    const t = ctx.currentTime;
    [0, 0.09].forEach((d) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 2900; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.06);
      o.connect(g).connect(ctx.destination);
      o.start(t + d); o.stop(t + d + 0.07);
    });
  },
};

export function initSoundButton() {
  const btn = document.querySelector('.sound-btn');
  btn?.addEventListener('click', () => {
    const v = sound.toggle();
    btn.setAttribute('aria-pressed', String(v));
    btn.setAttribute('aria-label', v ? t('Tắt âm thanh') : t('Bật âm thanh'));
  });
}
