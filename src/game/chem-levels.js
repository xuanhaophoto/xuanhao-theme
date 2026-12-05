// Hành trình 8 chương, mỗi chương 5 màn và một cảnh riêng. Màn nào cũng chơi hết giờ rồi chấm sao theo điểm (trừ màn trùm).
// goal.type: 'color' đá màu đó x3 điểm · 'combo' combo x2 điểm · 'giant' có viên khổng lồ thưởng x3; speed = đá bay nhanh hơn.
// cols = màu đá ra trong màn (0 tím · 1 cam · 2 xanh dương · 3 lục · 4 đỏ · 5 cánh sen · 6 ngọc lam · 7 xanh cốm)
const ALL = ['bottom', 'top', 'left', 'right', 'cross'];
const EVERY = ['gold', 'flash', 'ice', 'slow', 'star', 'bow', 'hole'];
export const CHAPTERS = ['Nắng sớm', 'Giờ vàng', 'Đêm sao', 'Biển sâu', 'Núi lửa', 'Trời băng', 'Hang tinh thể', 'Ngân hà'];
export const LEVELS = [
  { name: 'Làm quen', time: 45, goal: { type: 'score', n: 1500, unit: 'điểm' }, task: 'Kiếm 1.500 điểm', news: 'Vuốt ngang qua đá là chém. Một nhát nhiều viên thì điểm cao hơn.',
    cols: [0, 1, 2], gap: 1200, count: [2, 3], smoke: 0, specials: [], ways: ['bottom'] },
  { name: 'Đá khói', time: 45, goal: { type: 'cut', n: 35, unit: 'viên' }, task: 'Chém 35 viên đá', news: 'Đá giờ rơi cả từ trên xuống. Đừng chém đá khói viền đỏ!',
    cols: [0, 1, 2, 3], gap: 1150, count: [2, 4], smoke: 0.12, specials: ['gold'], ways: ['bottom', 'top'] },
  { name: 'Săn sắc đỏ', time: 55, goal: { type: 'color', col: 4, n: 14, unit: 'viên đỏ' }, task: 'Chém 14 viên đá đỏ', news: 'Chỉ đá đỏ được tính. Đá giờ quăng cả từ hai bên, có đá sét trợ giúp.',
    cols: [4, 2, 3, 7], gap: 1100, count: [2, 4], smoke: 0.1, specials: ['gold', 'flash', 'bow'], ways: ALL },
  { name: 'Băng giá', time: 60, goal: { type: 'combo', n: 6, unit: 'combo' }, task: 'Làm 6 combo (mỗi nhát từ 3 viên)', news: 'Chém đá băng: cả màn đứng yên, tha hồ quét một nhát thật to.',
    cols: [0, 2, 6, 5], gap: 1100, count: [3, 4], smoke: 0.1, specials: ['ice', 'ice', 'gold', 'star'], ways: ALL },
  { name: 'Viên khổng lồ', time: 60, goal: { type: 'giant', n: 2, unit: 'viên khổng lồ' }, task: 'Phá 2 viên khổng lồ', news: 'Viên khổng lồ cần 9 nhát. Chém liên tiếp trước khi nó rơi mất.',
    cols: [1, 4, 5, 6, 7], gap: 1150, count: [1, 3], smoke: 0.12, specials: ['gold', 'flash', 'ice', 'slow', 'star'], ways: ALL, giant: true },
  // ---------- chương 2 · Giờ vàng ----------
  { name: 'Hoàng hôn', time: 45, goal: { type: 'score', n: 9000, unit: 'điểm' }, task: 'Kiếm 9.000 điểm', news: 'Đá bay nhanh hơn. Gom nhiều viên một nhát mới đủ điểm.',
    cols: [4, 5, 1], gap: 1000, count: [3, 4], smoke: 0.12, specials: ['gold', 'star', 'flash'], ways: ALL, speed: 1.12 },
  { name: 'Hố đen', time: 50, goal: { type: 'cut', n: 70, unit: 'viên' }, task: 'Chém 70 viên đá', news: 'Đá đen hút sạch đá quanh nó, chém đúng lúc là lời to.',
    cols: [0, 5, 1, 4], gap: 950, count: [3, 5], smoke: 0.15, specials: ['hole', 'hole', 'gold', 'ice'], ways: ALL, speed: 1.15 },
  { name: 'Sắc biển', time: 55, goal: { type: 'color', col: 2, n: 24, unit: 'viên xanh dương' }, task: 'Chém 24 viên xanh dương', news: 'Đá cầu vồng giật sét cả một màu.',
    cols: [2, 6, 3, 0, 5], gap: 950, count: [3, 5], smoke: 0.15, specials: ['bow', 'flash', 'slow'], ways: ALL, speed: 1.2 },
  { name: 'Bão khói', time: 55, goal: { type: 'combo', n: 10, unit: 'combo' }, task: 'Làm 10 combo', news: 'Khói dày đặc. Nhìn kỹ rồi hãy vuốt.',
    cols: [1, 4, 7], gap: 900, count: [4, 5], smoke: 0.28, specials: ['ice', 'slow', 'gold'], ways: ALL, speed: 1.18 },
  { name: 'Song trụ', time: 60, goal: { type: 'giant', n: 3, unit: 'viên khổng lồ' }, task: 'Phá 3 viên khổng lồ', news: 'Ba viên khổng lồ nối nhau trong cơn đá hoàng hôn.',
    cols: [4, 5, 1, 7], gap: 950, count: [2, 4], smoke: 0.16, specials: EVERY, ways: ALL, speed: 1.2, giant: true },
  // ---------- chương 3 · Đêm sao ----------
  { name: 'Mưa sao', time: 45, goal: { type: 'score', n: 16000, unit: 'điểm' }, task: 'Kiếm 16.000 điểm', news: 'Đá sao gọi mưa đá, đó là lúc kiếm điểm.',
    cols: [2, 6, 0], gap: 880, count: [3, 5], smoke: 0.16, specials: ['star', 'star', 'gold', 'flash', 'bow'], ways: ALL, speed: 1.25 },
  { name: 'Cực quang', time: 55, goal: { type: 'cut', n: 100, unit: 'viên' }, task: 'Chém 100 viên đá', news: 'Đá tuôn không ngớt, giữ tay thật đều.',
    cols: [3, 6, 5, 7], gap: 800, count: [4, 6], smoke: 0.18, specials: EVERY, ways: ALL, speed: 1.28 },
  { name: 'Tím đêm', time: 55, goal: { type: 'color', col: 0, n: 32, unit: 'viên tím' }, task: 'Chém 32 viên tím', news: 'Ba viên tím liền nhau thì cả màu nổ theo.',
    cols: [0, 5, 2, 6], gap: 820, count: [4, 6], smoke: 0.2, specials: ['bow', 'slow', 'ice'], ways: ALL, speed: 1.3 },
  { name: 'Vực khói', time: 60, goal: { type: 'combo', n: 15, unit: 'combo' }, task: 'Làm 15 combo', news: 'Khói và đá đen khắp nơi. Màn khó nhất trước khi gặp trùm.',
    cols: [2, 3, 7, 0], gap: 780, count: [4, 6], smoke: 0.3, specials: ['hole', 'ice', 'flash'], ways: ALL, speed: 1.32 },
  { name: 'Trùm pha lê', time: 70, goal: { type: 'giant', n: 1, unit: 'trùm' }, task: 'Hạ Trùm Pha Lê (40 nhát)', news: 'Càng đau nó càng lượn nhanh và ném khói.',
    cols: [0, 4, 5, 6], gap: 1300, count: [2, 3], smoke: 0.25, specials: ['flash', 'ice', 'bow'], ways: ALL, speed: 1.18, boss: true },
  // ---------- chương 4 · Biển sâu · chương 5 · Núi lửa ----------
  { name: 'Đáy biển', time: 50, goal: { type: 'score' }, news: 'Xuống biển sâu: đá dày hơn và nhanh hơn.',
    cols: [2, 6, 3], gap: 860, count: [3, 5], smoke: 0.16, specials: ['gold', 'ice', 'star', 'flash'], ways: ALL, speed: 1.3 },
  { name: 'San hô', time: 55, goal: { type: 'color', col: 5 }, news: 'Đá cánh sen đáng giá gấp ba, ưu tiên nó.',
    cols: [5, 6, 2, 4], gap: 830, count: [4, 5], smoke: 0.18, specials: ['bow', 'gold', 'slow'], ways: ALL, speed: 1.32 },
  { name: 'Xoáy nước', time: 55, goal: { type: 'combo' }, news: 'Combo ăn điểm gấp đôi. Đá đen gom đá lại cho anh chị quét.',
    cols: [6, 2, 7], gap: 800, count: [4, 5], smoke: 0.18, specials: ['hole', 'hole', 'ice', 'gold'], ways: ALL, speed: 1.34 },
  { name: 'Rãnh tối', time: 60, goal: { type: 'score' }, news: 'Khói nổi lên từ đáy, nhìn kỹ rồi vuốt.',
    cols: [2, 0, 6, 3], gap: 780, count: [4, 6], smoke: 0.28, specials: ['flash', 'slow', 'star'], ways: ALL, speed: 1.36 },
  { name: 'Hai ngọc trai', time: 60, goal: { type: 'giant' }, news: 'Viên khổng lồ thưởng gấp ba.',
    cols: [6, 5, 0, 2], gap: 800, count: [3, 5], smoke: 0.2, specials: EVERY, ways: ALL, speed: 1.36, giant: true },
  { name: 'Tro nóng', time: 50, goal: { type: 'score' }, news: 'Núi lửa thức giấc, đá phóng rất nhanh.',
    cols: [1, 4, 7], gap: 780, count: [4, 5], smoke: 0.2, specials: ['gold', 'star', 'flash'], ways: ALL, speed: 1.42 },
  { name: 'Dung nham', time: 55, goal: { type: 'color', col: 1 }, news: 'Đá cam đáng giá gấp ba.',
    cols: [1, 4, 5, 7], gap: 760, count: [4, 6], smoke: 0.22, specials: ['bow', 'ice', 'gold'], ways: ALL, speed: 1.45 },
  { name: 'Mưa than', time: 55, goal: { type: 'combo' }, news: 'Đá tuôn liên tục, gom thật nhiều viên một nhát.',
    cols: [4, 1, 5, 0], gap: 720, count: [4, 6], smoke: 0.24, specials: ['star', 'hole', 'slow', 'gold'], ways: ALL, speed: 1.46 },
  { name: 'Miệng núi', time: 60, goal: { type: 'giant' }, news: 'Khói đen đặc và những viên khổng lồ.',
    cols: [1, 4, 0, 7], gap: 740, count: [4, 6], smoke: 0.3, specials: EVERY, ways: ALL, speed: 1.48, giant: true },
  { name: 'Trùm lửa', time: 70, goal: { type: 'giant', n: 1, unit: 'trùm' }, task: 'Hạ Trùm Pha Lê giữa núi lửa (40 nhát)', news: 'Trùm trở lại, nhanh hơn và ném khói dày hơn.',
    cols: [1, 4, 5, 7], gap: 1100, count: [3, 4], smoke: 0.3, specials: ['flash', 'ice', 'bow'], ways: ALL, speed: 1.35, boss: true },
  // ---------- chương 6 · Trời băng (màn tặng sẵn phép) ----------
  { name: 'Tuyết đầu mùa', time: 50, goal: { type: 'score' }, news: 'Đá băng rơi nhiều, đứng hình rồi quét.',
    cols: [2, 6, 0], gap: 780, count: [4, 5], smoke: 0.18, specials: ['ice', 'ice', 'gold', 'star'], ways: ALL, speed: 1.4, gift: { frost: 1 } },
  { name: 'Vết nứt', time: 55, goal: { type: 'color', col: 6 }, news: 'Đá ngọc lam đáng giá gấp ba.',
    cols: [6, 2, 3, 5], gap: 760, count: [4, 6], smoke: 0.2, specials: ['ice', 'flash', 'gold'], ways: ALL, speed: 1.42, gift: { wide: 2 } },
  { name: 'Gió buốt', time: 55, goal: { type: 'combo' }, news: 'Sét nhảy giúp một tay, gom nhát thật to.',
    cols: [2, 0, 6, 7], gap: 740, count: [4, 6], smoke: 0.22, specials: ['ice', 'bow', 'slow'], ways: ALL, speed: 1.44, gift: { zap: 2 } },
  { name: 'Tảng băng', time: 60, goal: { type: 'giant' }, news: 'Búa tạ trong tay, đập viên khổng lồ cho nhanh.',
    cols: [0, 2, 5, 6], gap: 760, count: [3, 5], smoke: 0.2, specials: EVERY, ways: ALL, speed: 1.42, giant: true, gift: { hammer: 1 } },
  { name: 'Trùm băng', time: 70, goal: { type: 'giant', n: 1, unit: 'trùm' }, task: 'Hạ Trùm Băng (60 nhát, có Búa tạ)', news: 'Trùm dày máu hơn. Búa tạ làm mỗi nhát ăn đôi.',
    cols: [2, 6, 0, 5], gap: 1100, count: [3, 4], smoke: 0.26, specials: ['flash', 'ice', 'bow'], ways: ALL, speed: 1.34, boss: true, bossHp: 60, gift: { hammer: 1 } },
  // ---------- chương 7 · Hang tinh thể ----------
  { name: 'Cửa hang', time: 50, goal: { type: 'score' }, news: 'Mảnh văng tung khắp hang.',
    cols: [0, 5, 7], gap: 740, count: [4, 6], smoke: 0.2, specials: ['gold', 'flash', 'star'], ways: ALL, speed: 1.46, gift: { shard: 2 } },
  { name: 'Thạch anh tím', time: 55, goal: { type: 'color', col: 0 }, news: 'Hai viên tím liền nhau là cả màu nổ.',
    cols: [0, 5, 2, 6, 3], gap: 730, count: [4, 6], smoke: 0.22, specials: ['bow', 'slow', 'gold'], ways: ALL, speed: 1.46, gift: { chain: 1 } },
  { name: 'Lốc ngầm', time: 55, goal: { type: 'combo' }, news: 'Lốc hút gom đá lại thành chùm.',
    cols: [3, 7, 6, 1], gap: 720, count: [4, 6], smoke: 0.24, specials: ['hole', 'hole', 'ice'], ways: ALL, speed: 1.48, gift: { vortex: 2 } },
  { name: 'Mạch vàng', time: 55, goal: { type: 'score' }, news: 'Điểm nào cũng được cộng thêm, tranh thủ.',
    cols: [1, 4, 5, 7], gap: 710, count: [5, 6], smoke: 0.24, specials: ['gold', 'gold', 'star', 'flash'], ways: ALL, speed: 1.48, gift: { rich: 2 } },
  { name: 'Trụ hang', time: 60, goal: { type: 'giant' }, news: 'Khói dày, viên khổng lồ liên tiếp.',
    cols: [5, 0, 4, 2], gap: 720, count: [4, 6], smoke: 0.28, specials: EVERY, ways: ALL, speed: 1.48, giant: true, gift: { shock: 2 } },
  // ---------- chương 8 · Ngân hà ----------
  { name: 'Sao băng', time: 55, goal: { type: 'score' }, news: 'Thiên thạch giáng xuống liên hồi.',
    cols: [0, 2, 5, 6], gap: 700, count: [5, 6], smoke: 0.22, specials: ['star', 'gold', 'flash', 'bow'], ways: ALL, speed: 1.5, gift: { meteor: 2 } },
  { name: 'Tinh vân', time: 55, goal: { type: 'color', col: 5 }, news: 'Đá cánh sen đáng giá gấp ba.',
    cols: [5, 0, 2, 6, 3], gap: 700, count: [5, 6], smoke: 0.24, specials: ['slow', 'bow', 'ice'], ways: ALL, speed: 1.5, gift: { fire: 2 } },
  { name: 'Vành đai', time: 60, goal: { type: 'combo' }, news: 'Mỗi combo làm đá chậm lại.',
    cols: [1, 4, 7, 3, 0], gap: 690, count: [5, 7], smoke: 0.26, specials: ['ice', 'hole', 'gold'], ways: ALL, speed: 1.52, gift: { slow: 2 } },
  { name: 'Siêu tân tinh', time: 60, goal: { type: 'score' }, news: 'Bùng sáng đầy rất nhanh, giữ nhịp tay.',
    cols: [0, 1, 2, 3, 4, 5], gap: 680, count: [5, 7], smoke: 0.28, specials: EVERY, ways: ALL, speed: 1.54, gift: { fever: 2 } },
  { name: 'Chúa tể pha lê', time: 80, goal: { type: 'giant', n: 1, unit: 'trùm' }, task: 'Hạ Chúa Tể Pha Lê (80 nhát)', news: 'Trận cuối. Búa tạ và thiên thạch đứng về phe mình.',
    cols: [0, 2, 5, 6], gap: 1000, count: [3, 4], smoke: 0.28, specials: ['flash', 'ice', 'bow', 'slow'], ways: ALL, speed: 1.4, boss: true, bossHp: 80, gift: { hammer: 1, meteor: 2 } },
];
// chỉnh khó chung, chấm mốc sao theo lượng đá của màn
const fmtN = (n) => n.toLocaleString('vi-VN');
LEVELS.forEach((L, i) => {
  const ch = Math.floor(i / 5);
  L.scene = ['dawn', 'gold', 'night', 'deep', 'lava', 'frost', 'cave', 'galaxy'][ch];
  L.speed = (L.speed || 1) * 1.08; L.gap = Math.round(L.gap * 0.9); L.smoke = Math.min(0.34, L.smoke * 1.2);
  if (L.boss) return;
  const stones = ((L.time * 1000) / L.gap) * ((L.count[0] + L.count[1]) / 2), one = stones * [35, 48, 60, 68, 75, 82, 88, 94][ch] * (L.gift ? 1.15 : 1); // màn có phép tặng thì mốc cao hơn chút
  L.need = [1, 1.4, 1.9].map((k) => Math.round((one * k) / 100) * 100);
  const { type, col } = L.goal;
  L.perk = type === 'color' ? `Đá ${['tím', 'cam', 'xanh dương', 'lục', 'đỏ', 'cánh sen', 'ngọc lam', 'xanh cốm'][col]} được x3 điểm` : type === 'combo' ? 'Combo được x2 điểm' : type === 'giant' ? 'Viên khổng lồ thưởng x3' : '';
  L.task = `Cần ${fmtN(L.need[0])} điểm khi hết giờ`;
});

const KEY = 'chemDaMap';
export const loadStars = () => { let a = []; try { a = JSON.parse(localStorage.getItem(KEY)) || []; } catch {} return LEVELS.map((_, i) => a[i] || 0); };
export const saveStars = (i, n) => { const a = loadStars(); a[i] = Math.max(a[i], n); localStorage.setItem(KEY, JSON.stringify(a)); };
export const unlocked = (stars, i) => i === 0 || stars[i - 1] > 0;
// màn thường chấm theo điểm; màn trùm chấm theo mạng và thời gian dư
export const starsByScore = (L, score) => L.need.filter((n) => score >= n).length;
export const starsFor = (lost, secondsLeft) => 1 + (lost <= 1 ? 1 : 0) + (lost === 0 && secondsLeft >= 8 ? 1 : 0);
