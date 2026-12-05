// Máy đứng yên (6.12, điện thoại nóng máy): hiệu ứng trang trí (đá pha lê, vệt sáng, sao) chỉ chạy vài giây sau lần chạm/rê/gõ cuối,
// rồi NGỦ hẳn (không gọi khung hình nào) tới khi người dùng chạm lại → đứng yên ~0% CPU/GPU.
let lastInput = performance.now();
const wakers = new Set();
const poke = () => {
  lastInput = performance.now();
  if (wakers.size) { const list = [...wakers]; wakers.clear(); list.forEach((fn) => fn()); }
};
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input', 'focusin']) addEventListener(ev, poke, { passive: true, capture: true });
export const IDLE_MS = 15000; // 6.12: 6s → 15s, đang ngắm ảnh trên điện thoại không bị đứng hình sớm
// máy cảm ứng (điện thoại, máy tính bảng): hiệu ứng vẫn chạy nhưng ít hình/giây hơn, nét canvas tối đa 2x (crystalslider, xtalfill)
export const touchDevice = matchMedia('(pointer: coarse)').matches;
// 6.12 (anh dặn): máy tính KHÔNG BAO GIỜ ngủ hiệu ứng — chỉ điện thoại/máy tính bảng mới nghỉ khi đứng yên (chống nóng máy)
export const isIdle = () => touchDevice && performance.now() - lastInput > IDLE_MS;
export const onWake = (fn) => { wakers.add(fn); };
