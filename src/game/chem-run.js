// Chế độ "Chém + chọn phép" (bản thử): sống qua 20 đợt chia 5 chặng, hết đợt chọn 1 trong 3 phép, cuối chặng đấu trùm. Gục là chơi lại từ đầu.
const ALL = ['bottom', 'top', 'left', 'right', 'cross'];
export const RUN_TIME = 20, RUN_MISS = 6, MAX_LIVES = 5, BOSS_HP = 40;

// speed = đá bay nhanh hơn; càng về sau càng dày và lắm khói. Năm chặng, mỗi chặng 4 đợt + 1 trận trùm; mỗi đợt một kiểu riêng (note).
const W = (gap, count, smoke, speed, cols, extra = {}) => ({ gap, count, smoke, speed, cols, ways: ALL, specials: ['flash', 'hole', 'ice'], note: 'Đá nhanh và dày hơn', ...extra });
const BOSS = (name, hp, time, scene, extra = {}) => ({ name, boss: true, hp, time, scene, gap: 1350, count: [2, 3], smoke: 0.24, speed: 1.15, cols: [0, 4, 5, 6], ways: ALL, specials: ['flash'], ...extra });
export const STAGES = [
  // chặng 1
  W(1050, [2, 4], 0.09, 1, [0, 1, 2], { ways: ['bottom', 'top'], note: 'Sống qua 20 giây', scene: 'dawn' }),
  W(950, [3, 4], 0.13, 1.1, [0, 1, 2, 3], { note: 'Đá quăng từ bốn phía', scene: 'dawn' }),
  W(880, [3, 5], 0.12, 1.16, [4, 5, 6, 0], { note: 'Mưa vàng: chém đá vàng để thêm giờ', specials: ['gold', 'gold', 'star', 'flash'], scene: 'gold' }),
  W(820, [4, 5], 0.17, 1.22, [2, 3, 5, 7], { note: 'Viên khổng lồ xuất hiện', giant: true, scene: 'gold' }),
  BOSS('Trùm Pha Lê', 30, 60, 'night'),
  // chặng 2
  W(800, [4, 5], 0.15, 1.26, [2, 6, 0, 3], { note: 'Bão băng: đứng hình rồi quét', specials: ['ice', 'ice', 'slow', 'flash'], scene: 'frost' }),
  W(760, [4, 6], 0.18, 1.3, [1, 4, 5, 6, 7], { note: 'Mưa sao: đá tuôn không ngớt', specials: ['star', 'star', 'gold', 'bow'], scene: 'night' }),
  W(740, [4, 6], 0.19, 1.34, [6, 2, 5, 0], { note: 'Dưới biển sâu, đá đen hút mạnh', specials: ['hole', 'hole', 'ice'], scene: 'deep' }),
  W(720, [4, 6], 0.21, 1.38, [1, 4, 7, 5], { note: 'Hai bên quăng chéo liên tục', ways: ['left', 'right', 'cross'], giant: true, scene: 'deep' }),
  BOSS('Trùm Lửa', 45, 60, 'lava', { speed: 1.25, smoke: 0.28, cols: [1, 4, 7, 5] }),
  // chặng 3
  W(690, [5, 6], 0.22, 1.42, [0, 5, 7, 3], { note: 'Cầu vồng giật sét cả một màu', specials: ['bow', 'bow', 'gold', 'slow'], scene: 'cave' }),
  W(670, [5, 6], 0.3, 1.44, [2, 3, 7, 0], { note: 'Đêm khói: nhìn kỹ rồi hãy vuốt', specials: ['ice', 'slow', 'flash'], scene: 'cave' }),
  W(640, [5, 7], 0.22, 1.5, [1, 4, 5, 7, 6], { note: 'Đá phóng cực nhanh', specials: ['flash', 'slow', 'gold', 'star'], giant: true, scene: 'galaxy' }),
  W(610, [5, 7], 0.24, 1.54, [0, 1, 2, 3, 4, 5], { note: 'Đợt cuối: đủ mọi loại đá', specials: ['gold', 'flash', 'ice', 'slow', 'star', 'bow', 'hole'], giant: true, scene: 'galaxy' }),
  BOSS('Trùm Băng', 60, 70, 'frost', { speed: 1.28, smoke: 0.26, gap: 1150, count: [3, 4], cols: [2, 6, 0, 5], specials: ['flash', 'ice', 'bow'] }),
  // chặng 4
  W(610, [5, 7], 0.24, 1.55, [2, 6, 3, 7], { note: 'Gió tuyết: đá lao từ trên xuống', ways: ['top', 'cross'], specials: ['ice', 'slow', 'gold', 'star'], scene: 'frost' }),
  W(600, [5, 7], 0.26, 1.56, [1, 4, 5, 7], { note: 'Mưa than: khói dày, nổ cũng nhiều', specials: ['flash', 'flash', 'hole'], giant: true, scene: 'lava' }),
  W(600, [6, 7], 0.24, 1.58, [0, 5, 2, 6], { note: 'Ngàn sao: đá thưởng khắp trời', specials: ['star', 'gold', 'gold', 'bow', 'slow'], scene: 'night' }),
  W(590, [6, 7], 0.27, 1.6, [3, 6, 7, 1], { note: 'Vực sâu: đá đen gom đá', specials: ['hole', 'hole', 'ice', 'flash'], giant: true, scene: 'deep' }),
  BOSS('Trùm Bóng Tối', 80, 80, 'cave', { speed: 1.34, smoke: 0.3, gap: 1050, count: [3, 5], cols: [0, 5, 3, 2], specials: ['flash', 'hole', 'ice', 'slow'] }),
  // chặng 5
  W(590, [6, 7], 0.25, 1.6, [0, 1, 2, 3, 4], { note: 'Cổng ngân hà mở ra', specials: ['bow', 'star', 'flash', 'ice'], scene: 'galaxy' }),
  W(580, [6, 7], 0.28, 1.62, [4, 5, 6, 7], { note: 'Hai bên quăng dồn dập', ways: ['left', 'right', 'cross'], specials: ['slow', 'bow', 'gold'], giant: true, scene: 'galaxy' }),
  W(580, [6, 7], 0.3, 1.62, [1, 4, 0, 7], { note: 'Đêm không trăng: khói dày nhất', specials: ['ice', 'flash', 'slow'], scene: 'cave' }),
  W(570, [6, 8], 0.26, 1.64, [0, 1, 2, 3, 4, 5, 6, 7], { note: 'Đợt cuối: tất cả cùng đổ về', specials: ['gold', 'flash', 'ice', 'slow', 'star', 'bow', 'hole'], giant: true, scene: 'galaxy' }),
  BOSS('Chúa Tể Pha Lê', 100, 90, 'galaxy', { speed: 1.38, smoke: 0.3, gap: 1000, count: [3, 5], specials: ['flash', 'ice', 'bow', 'slow'] }),
];
// đánh số đợt (không tính trận trùm)
let no = 0;
for (const st of STAGES) if (!st.boss) st.name = `Đợt ${++no}`;
export const WAVE_COUNT = no;

// max = số cấp cộng dồn; say(cấp) = mô tả đúng cấp sắp nhận
export const POWERS = {
  fire: { name: 'Dao lửa', col: '255,120,50', max: 3, say: (l) => `Chém trúng có ${[35, 60, 85][l - 1]}% làm đá quanh đó cháy nổ theo` },
  zap: { name: 'Sét nhảy', col: '110,200,255', max: 3, say: (l) => `Cứ ${[6, 4, 3][l - 1]} nhát, sét đánh thêm ${l + 1} viên` },
  shard: { name: 'Mảnh văng', col: '255,110,220', max: 3, say: (l) => `Đá vỡ bắn ra ${l + 1} mảnh nhọn, trúng đâu nổ đó` },
  shock: { name: 'Sóng chấn', col: '255,214,122', max: 3, say: (l) => `Combo từ 3 viên nổ một vòng sóng ${['vừa', 'rộng', 'cực rộng'][l - 1]}` },
  wide: { name: 'Lưỡi rộng', col: '190,140,255', max: 3, say: (l) => `Lưỡi dao to hơn ${l * 35}%, quẹt gần là trúng` },
  frost: { name: 'Băng nổ', col: '170,240,255', max: 3, say: (l) => `Cứ ${[14, 10, 7][l - 1]} nhát, cả màn đóng băng một lát` },
  shield: { name: 'Khiên khói', col: '150,255,180', max: 3, say: (l) => `Mỗi đợt đỡ ${l} lần chém nhầm đá khói` },
  meteor: { name: 'Thiên thạch', col: '255,160,90', max: 3, say: (l) => `Cứ ${[6, 5, 4][l - 1]} giây, một khối đá trời giáng xuống nổ tung` },
  vortex: { name: 'Lốc hút', col: '170,120,255', max: 3, say: (l) => `Cứ ${[18, 13, 9][l - 1]} nhát, mở lốc xoáy hút đá lại cho nổ` },
  chain: { name: 'Cộng hưởng', col: '120,230,200', max: 1, say: () => 'Chỉ cần 2 viên cùng màu liên tiếp là cả màu nổ theo' },
  rich: { name: 'Tay vàng', col: '255,205,80', max: 3, say: (l) => `Mọi điểm kiếm được tăng thêm ${l * 30}%` },
  fever: { name: 'Mau bùng', col: '255,120,190', max: 3, say: (l) => `Bùng sáng đầy nhanh hơn ${[25, 45, 60][l - 1]}%, kéo dài thêm ${[1.5, 3, 4.5][l - 1]} giây`.replace(/(\d)\.(\d)/, '$1,$2') },
  hammer: { name: 'Búa tạ', col: '210,215,235', max: 2, say: (l) => `Viên to và trùm: mỗi nhát ăn bằng ${l + 1} nhát` },
  slow: { name: 'Ngưng giờ', col: '150,160,255', max: 3, say: (l) => `Mỗi combo làm đá quay chậm ${[1, 1.6, 2.2][l - 1]} giây`.replace(/(\d)\.(\d)/, '$1,$2') },
  net: { name: 'Lưới đỡ', col: '140,255,150', max: 3, say: (l) => `Được để rớt thêm ${l * 3} viên mới mất một mạng` },
  echo: { name: 'Nhát kép', col: '255,255,255', max: 3, say: (l) => `Cứ ${[5, 4, 3][l - 1]} nhát, một lưỡi dao bóng chém thêm viên khác` },
  beam: { name: 'Tia xuyên', col: '120,255,240', max: 3, say: (l) => `Mỗi combo phóng một tia ${['mảnh', 'dày', 'cực dày'][l - 1]} quét ngang màn` },
  rain: { name: 'Gọi mưa', col: '255,170,230', max: 3, say: (l) => `Cứ ${[22, 17, 12][l - 1]} giây có một trận mưa đá, không khói` },
  feather: { name: 'Lông vũ', col: '200,240,255', max: 3, say: (l) => `Đá bay lơ lửng, chậm hơn ${[12, 20, 28][l - 1]}%` },
  wind: { name: 'Gió lành', col: '180,255,200', max: 3, say: (l) => `Gió thổi bớt ${[30, 50, 70][l - 1]}% đá khói` },
  titan: { name: 'Gọi khổng lồ', col: '255,190,110', max: 3, say: (l) => `Cứ ${[18, 14, 10][l - 1]} giây một viên khổng lồ, phá được thưởng x${l + 1}` },
  chest: { name: 'Kho báu', col: '255,220,90', max: 3, say: (l) => `Cứ ${[10, 8, 6][l - 1]} giây rơi thêm một viên đá quyền năng` },
  revive: { name: 'Hồi sinh', col: '255,150,170', max: 1, say: () => 'Hết mạng được đứng dậy một lần với 2 mạng' },
  heart: { name: 'Thêm mạng', col: '255,130,150', max: 9, say: () => `Hồi một mạng ngay (tối đa ${MAX_LIVES})` },
};

// bốc 3 phép khác nhau, bỏ phép đã đầy cấp
export function offer(have, lives) {
  const pool = Object.keys(POWERS).filter((k) => (k === 'heart' ? lives < MAX_LIVES : (have[k] || 0) < POWERS[k].max));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.length ? pool.slice(0, 3) : ['heart']; // đầy hết phép thì vẫn còn một lựa chọn
}
