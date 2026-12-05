// Máy đứng yên (6.12, điện thoại nóng máy): hiệu ứng trang trí (đá pha lê, vệt sáng, sao) chỉ chạy vài giây sau lần chạm/rê/gõ cuối,
// rồi NGỦ hẳn (không gọi khung hình nào) tới khi người dùng chạm lại → đứng yên ~0% CPU/GPU. Điện thoại (cảm ứng) thì hiệu ứng tĩnh luôn.
let lastInput = performance.now();
const wakers = new Set();
const poke = () => {
  lastInput = performance.now();
  if (wakers.size) { const list = [...wakers]; wakers.clear(); list.forEach((fn) => fn()); }
};
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input', 'focusin']) addEventListener(ev, poke, { passive: true, capture: true });
export const IDLE_MS = 6000;
export const isIdle = () => performance.now() - lastInput > IDLE_MS;
export const onWake = (fn) => { wakers.add(fn); };
// máy cảm ứng (điện thoại, máy tính bảng): hiệu ứng trang trí đứng yên cho nhẹ máy
export const touchDevice = matchMedia('(pointer: coarse)').matches;
