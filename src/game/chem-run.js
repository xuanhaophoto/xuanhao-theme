// Chế độ "Chém + chọn phép" (bản thử): sống qua 5 đợt, hết đợt chọn 1 trong 3 phép, cuối cùng đấu trùm. Gục là chơi lại từ đầu.
const ALL = ['bottom', 'top', 'left', 'right', 'cross'];
export const RUN_TIME = 20, BOSS_TIME = 60, RUN_MISS = 6, MAX_LIVES = 5, BOSS_HP = 40;

// speed = đá bay nhanh hơn; càng về sau càng dày và lắm khói
export const WAVES_RUN = [
  { name: 'Đợt 1', gap: 1050, count: [2, 4], smoke: 0.09, speed: 1, cols: [0, 1, 2], ways: ['bottom', 'top'] },
  { name: 'Đợt 2', gap: 950, count: [3, 4], smoke: 0.13, speed: 1.1, cols: [0, 1, 2, 3], ways: ALL },
  { name: 'Đợt 3', gap: 880, count: [3, 5], smoke: 0.16, speed: 1.18, cols: [4, 5, 6, 0], ways: ALL, giant: true },
  { name: 'Đợt 4', gap: 800, count: [4, 5], smoke: 0.19, speed: 1.27, cols: [2, 3, 5, 7], ways: ALL },
  { name: 'Đợt 5', gap: 740, count: [4, 6], smoke: 0.22, speed: 1.36, cols: [1, 4, 5, 6, 7], ways: ALL, giant: true },
].map((w) => ({ ...w, specials: ['flash', 'hole', 'ice'] }));
export const BOSS_WAVE = { name: 'Trùm', gap: 1350, count: [2, 3], smoke: 0.24, speed: 1.15, cols: [0, 4, 5, 6], ways: ALL, specials: ['flash'] };

// max = số cấp cộng dồn; say(cấp) = mô tả đúng cấp sắp nhận
export const POWERS = {
  fire: { name: 'Dao lửa', col: '255,120,50', max: 3, say: (l) => `Chém trúng có ${[35, 60, 85][l - 1]}% làm đá quanh đó cháy nổ theo` },
  zap: { name: 'Sét nhảy', col: '110,200,255', max: 3, say: (l) => `Cứ ${[6, 4, 3][l - 1]} nhát, sét đánh thêm ${l + 1} viên` },
  shard: { name: 'Mảnh văng', col: '255,110,220', max: 3, say: (l) => `Đá vỡ bắn ra ${l + 1} mảnh nhọn, trúng đâu nổ đó` },
  shock: { name: 'Sóng chấn', col: '255,214,122', max: 3, say: (l) => `Combo từ 3 viên nổ một vòng sóng ${['vừa', 'rộng', 'cực rộng'][l - 1]}` },
  wide: { name: 'Lưỡi rộng', col: '190,140,255', max: 3, say: (l) => `Lưỡi dao to hơn ${l * 35}%, quẹt gần là trúng` },
  frost: { name: 'Băng nổ', col: '170,240,255', max: 3, say: (l) => `Cứ ${[14, 10, 7][l - 1]} nhát, cả màn đóng băng một lát` },
  shield: { name: 'Khiên khói', col: '150,255,180', max: 3, say: (l) => `Mỗi đợt đỡ ${l} lần chém nhầm đá khói` },
  heart: { name: 'Thêm mạng', col: '255,130,150', max: 9, say: () => `Hồi một mạng ngay (tối đa ${MAX_LIVES})` },
};

// bốc 3 phép khác nhau, bỏ phép đã đầy cấp
export function offer(have, lives) {
  const pool = Object.keys(POWERS).filter((k) => (k === 'heart' ? lives < MAX_LIVES : (have[k] || 0) < POWERS[k].max));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}
