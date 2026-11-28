// Lịch chọn ngày riêng của web (thay lịch mặc định của trình duyệt, vốn không chỉnh được kiểu dáng).
// Dùng: datepick(ôHiện, ôẨn, { lang, min }) — ôHiện = <input type="text" readonly> trong .field, ôẨn = <input name="date"> giữ giá trị YYYY-MM-DD.
// Chọn ngày xong bắn sự kiện `change` (nổi lên form) từ ôẨn. HTML/CSS: templates/dat-lich.php · styles/dat-lich.css (.dp)
const TXT = {
  vi: { wd: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], today: 'Hôm nay', clear: 'Xoá', prev: 'Tháng trước', next: 'Tháng sau', loc: 'vi-VN' },
  en: { wd: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], today: 'Today', clear: 'Clear', prev: 'Previous month', next: 'Next month', loc: 'en-GB' },
  ja: { wd: ['月', '火', '水', '木', '金', '土', '日'], today: '今日', clear: 'クリア', prev: '前の月', next: '次の月', loc: 'ja-JP' },
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export function datepick(shown, hidden, { lang = 'vi', min } = {}) {
  const T = TXT[lang] || TXT.vi;
  const field = shown.closest('.field');
  const todayD = new Date(); todayD.setHours(0, 0, 0, 0);
  const minD = min ? parse(min) : todayD;
  let view = new Date(todayD.getFullYear(), todayD.getMonth(), 1);

  const pop = document.createElement('div');
  pop.className = 'dp'; pop.hidden = true; pop.setAttribute('role', 'dialog');
  field.appendChild(pop);
  shown.setAttribute('aria-haspopup', 'dialog');

  const fmt = (d) => d.toLocaleDateString(T.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  const set = (d) => {
    hidden.value = d ? iso(d) : '';
    shown.value = d ? fmt(d) : '';
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const render = () => {
    const sel = hidden.value ? parse(hidden.value) : null;
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const lead = (first.getDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const canPrev = new Date(view.getFullYear(), view.getMonth(), 0) >= minD;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<i></i>';
    for (let n = 1; n <= days; n++) {
      const d = new Date(view.getFullYear(), view.getMonth(), n);
      const off = d < minD;
      const cls = [sel && +d === +sel ? 'is-sel' : '', +d === +todayD ? 'is-today' : ''].filter(Boolean).join(' ');
      cells += `<button type="button" class="dp__d ${cls}" data-d="${iso(d)}"${off ? ' disabled' : ''}>${n}</button>`;
    }
    pop.innerHTML = `<div class="dp__head"><button type="button" class="dp__nav" data-m="-1" aria-label="${T.prev}"${canPrev ? '' : ' disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg></button><b>${cap(view.toLocaleDateString(T.loc, { month: 'long', year: 'numeric' }))}</b><button type="button" class="dp__nav" data-m="1" aria-label="${T.next}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button></div>`
      + `<div class="dp__grid">${T.wd.map((w) => `<span class="dp__w">${w}</span>`).join('')}${cells}</div>`
      + `<div class="dp__foot"><button type="button" data-a="clear">${T.clear}</button><button type="button" data-a="today">${T.today}</button></div>`;
  };

  const open = () => {
    const cur = hidden.value ? parse(hidden.value) : todayD < minD ? minD : todayD;
    view = new Date(cur.getFullYear(), cur.getMonth(), 1);
    render(); pop.classList.remove('dp--up'); pop.hidden = false; field.classList.add('is-open'); shown.setAttribute('aria-expanded', 'true');
    // bên dưới không đủ chỗ (ô ngày nằm sát cuối trang / đáy màn) → lịch bật lên phía trên ô
    const fr = field.getBoundingClientRect(), h = pop.offsetHeight + 16;
    const card = field.closest('.dl-card') || document.body, cr = card.getBoundingClientRect();
    const roomInCard = cr.bottom - fr.bottom, roomInView = innerHeight - fr.bottom; // đừng tràn ra khỏi thẻ form (đè footer) hay khỏi đáy màn
    if ((roomInCard < h || roomInView < h) && fr.top - Math.max(cr.top, 0) > h * 0.6) pop.classList.add('dp--up');
    // vẫn bị khuất thì cuộn nhẹ cho thấy trọn lịch
    const pr = pop.getBoundingClientRect(), over = pr.bottom > innerHeight - 12 ? pr.bottom - innerHeight + 24 : pr.top < 80 ? pr.top - 96 : 0;
    if (over) { if (window.__lenis) window.__lenis.scrollTo(scrollY + over, { duration: 0.6 }); else scrollBy({ top: over, behavior: 'smooth' }); }
  };
  const close = () => { pop.hidden = true; field.classList.remove('is-open'); shown.setAttribute('aria-expanded', 'false'); };

  shown.addEventListener('click', () => (pop.hidden ? open() : close()));
  shown.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); if (pop.hidden) open(); }
    if (e.key === 'Escape') close();
  });
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.m) { view = new Date(view.getFullYear(), view.getMonth() + +b.dataset.m, 1); render(); return; }
    if (b.dataset.d) { set(parse(b.dataset.d)); close(); shown.focus(); return; }
    if (b.dataset.a === 'clear') { set(null); close(); }
    if (b.dataset.a === 'today') { set(todayD < minD ? minD : todayD); close(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !field.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { close(); shown.focus(); } });
  return { close };
}
