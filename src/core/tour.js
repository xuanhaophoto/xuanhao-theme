// Tour hướng dẫn trang Chỉnh ảnh: lời chào (lần đầu) + 9 bước chỉ vào đúng nút trên giao diện.
// - Lần đầu VÀO TRANG hiện ngay lời chào (chưa cần chọn ảnh); thêm ?tour=1 vào địa chỉ để xem lại từ đầu. Bấm "Bắt đầu" để xem tour hoặc "Để sau" (nhớ trong localStorage, không hiện lại). Mở lại bất cứ lúc nào bằng nút "Hướng dẫn" trên thanh trên.
// - Chưa có ảnh: tour dừng ở bước "Chọn ảnh" và tự đi tiếp khi ảnh vừa mở (khung chỉnh bật).
// - Bước nào mà nút không có trên màn hình (ví dụ điện thoại) thì tự bỏ qua. Phím: → / Enter đi tiếp, ← lùi, Esc thoát.
const KEY = 'xh-ce-tour';
const store = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (v) => { try { localStorage.setItem(KEY, v); } catch { /* bỏ qua */ } },
};

// mở nhóm công cụ (bấm lại nhóm đang mở sẽ ĐÓNG bảng → chỉ bấm khi nhóm chưa chọn hoặc bảng đang đóng)
const openGroup = (g) => { const b = document.querySelector(`.ce-rb[data-go="${g}"]`), closed = document.querySelector('.ce-app')?.classList.contains('is-closed'); if (b && (b.getAttribute('aria-pressed') !== 'true' || closed)) b.click(); };
const STEPS = [
  { id: 'welcome', title: 'Chào mừng đến Miracle Glow', text: 'Chỉnh ảnh chân dung nhanh ngay trong trình duyệt. Ảnh được xử lý ngay trên máy của bạn, không gửi đi đâu cả. Xem nhanh vài bước (khoảng 30 giây) để biết cách dùng nhé.' },
  { id: 'open', sel: '.ce-drop', pos: 'bottom', title: 'Chọn ảnh', text: 'Kéo ảnh vào đây hoặc bấm để chọn. Chọn được nhiều ảnh một lúc, hoặc dán ảnh bằng Ctrl+V.' },
  { id: 'openTop', sel: '.ce-top__open', pos: 'bottom', title: 'Mở ảnh khác', text: 'Muốn chỉnh ảnh khác thì bấm “Mở ảnh khác” ở góc trên. Chọn được nhiều ảnh một lúc.' },
  { id: 'miracle', sel: '.ce-mstage', dim: 0, force: true, pos: 'belowLeft', title: 'Làm đẹp Miracle', text: 'Chỉ cần bấm một lần là ảnh đẹp. Nhìn nút Miracle nhé, mình sẽ bấm giúp bạn…', enter: async (ctx) => {
      openGroup('quick'); await ctx.sleep(450); if (!ctx.alive()) return;
      const b = document.querySelector('.ce-mbtn'); ctx.lock(true); for (let k = 0; k < 40 && b?.disabled; k++) { await ctx.sleep(200); if (!ctx.alive()) return; } // đợi máy nhận diện xong
      if (!b || b.disabled) return ctx.lock(false);
      if (ctx.did.miracle) { ctx.say('Đã bấm Miracle cho ảnh của bạn rồi. Không ưng thì bấm Ctrl+Z để quay lại.'); return ctx.lock(false); }
      ctx.pulse(true); await ctx.sleep(2200); if (!ctx.alive()) return ctx.pulse(false); // cho khách nhìn kỹ nút trước khi bấm
      b.classList.add('tour-press'); await ctx.sleep(650); ctx.did.miracle = true; ctx.pulse(false); b.classList.remove('tour-press'); b.click(); // nhấn xuống rồi bấm thật
      ctx.say('Đang làm phép thuật… bạn nhìn ảnh nhé.'); await ctx.sleep(4800); if (!ctx.alive()) return; // đủ thời gian xem hiệu ứng bay vào ảnh
      ctx.say('Xong rồi nè: ảnh đã được cân sáng, màu, làm mịn da và làm nét. Không ưng thì bấm Ctrl+Z để quay lại.'); ctx.lock(false); } },
  { id: 'rail', sel: '.ce-rail', pos: 'right', title: 'Các nhóm công cụ', text: 'Làn da, Khuôn mặt, Trang điểm, Ánh sáng, Màu sắc, Chi tiết… Mỗi nhóm có các thanh riêng, chọn nhóm bạn cần.' },
  { id: 'panel', sel: () => document.querySelector('#ce-exposure')?.closest('.ce-row'), dim: 0.3, force: true, pos: 'right', title: 'Kéo thanh để chỉnh', text: 'Nhìn nè, mình kéo thử thanh Độ sáng giúp bạn: kéo sang phải thì sáng hơn, sang trái thì tối hơn…', enter: async (ctx) => {
      openGroup('light'); await ctx.sleep(700); if (!ctx.alive()) return;
      const el = document.querySelector('#ce-exposure'); if (!el || el.disabled) return; const v0 = +el.value, lo = +el.min, hi = +el.max, set = (v) => { el.value = Math.min(hi, Math.max(lo, v)); el.dispatchEvent(new Event('input', { bubbles: true })); };
      const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2); // mượt như tay kéo thật
      const move = (a, b, ms) => new Promise((res) => { const t0 = performance.now(); const f = (n) => { const t = Math.min(1, (n - t0) / ms); set(a + (b - a) * ease(t)); if (t < 1 && ctx.alive()) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      ctx.lock(true); await ctx.sleep(500); // kéo qua rồi lại một lượt, xa hơn
      const A = 1.2; // kéo xa hơn (thanh Độ sáng chạy -2…+2, kéo tới ~60% mỗi bên), chỉ một lượt: sang phải → sang trái → về chỗ cũ
      await move(v0, v0 + A, 850); await ctx.sleep(200); if (!ctx.alive()) { set(v0); return; }
      await move(v0 + A, v0 - A, 1300); await ctx.sleep(200); if (!ctx.alive()) { set(v0); return; }
      await move(v0 - A, v0, 850); set(v0); ctx.say('Xong, mình trả về như cũ rồi. Giờ đến lượt bạn: kéo thử thanh Độ sáng xem nhé. Số bên phải là mức đang chỉnh.'); ctx.lock(false); } },
  { id: 'compare', sel: '.ce-cmpbtn', pos: 'top', title: 'So sánh Trước / Sau', text: 'Bấm để kéo thanh chia, xem ảnh gốc và ảnh đã chỉnh cạnh nhau.' },
  { id: 'history', sel: '.ce-histtab', pos: 'left', title: 'Lịch sử chỉnh sửa', text: 'Nút Lịch sử nằm sát mép phải khung ảnh. Bấm để xem từng bước bạn đã làm, bấm vào một bước để quay về đúng lúc đó.' },
  { id: 'undo', sel: () => document.querySelector('[data-h="undo"]')?.parentElement, pos: 'top', title: 'Làm sai không sao', text: 'Ctrl+Z để quay lại, Ctrl+Y để làm lại. “Đặt lại ảnh” xoá hết chỉnh sửa của ảnh đang mở.' },
  { id: 'multi', sel: '.ce-more summary', pos: 'top', title: 'Nhiều ảnh cùng lúc', text: 'Thêm nhiều ảnh trên dải phim, Ctrl+C rồi Ctrl+V để chép hiệu ứng sang ảnh khác, hoặc ghép thành một ảnh.' },
  { id: 'save', sel: '.ce-save', pos: 'top', title: 'Tải ảnh về', text: 'Chỉnh xong thì bấm ở đây để tải ảnh đã chỉnh về máy.' },
  { id: 'thanks', title: 'Cảm ơn bạn đã dùng', text: 'Chúc bạn có thật nhiều bức ảnh đẹp và thật nhiều niềm vui khi chỉnh ảnh. Cần xem lại hướng dẫn, bấm nút “Hướng dẫn” ở góc trên bất cứ lúc nào nhé.' },
];

export function initTour(app, opened) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.createElement('div'); root.className = 'ce-tour'; root.hidden = true;
  root.innerHTML = '<div class="ce-tour__shade"></div><i class="ce-tour__spot"></i>'
    + '<div class="ce-tour__card" role="dialog" aria-modal="true" aria-labelledby="ce-tour-t"><p class="ce-tour__n"></p><h2 class="ce-tour__t" id="ce-tour-t"></h2><p class="ce-tour__p"></p>'
    + '<div class="ce-tour__dots" aria-hidden="true"></div><div class="ce-tour__btns"><button type="button" class="ce-tour__skip">Bỏ qua</button><button type="button" class="ce-tour__back">Quay lại</button><button type="button" class="ce-tour__next">Tiếp</button></div></div>';
  document.body.append(root);
  const fx = document.createElement('div'); fx.className = 'ce-tour__fx'; fx.setAttribute('aria-hidden', 'true'); root.querySelector('.ce-tour__card').prepend(fx);
  const sparks = () => { // chùm sao lấp lánh bung ra quanh thẻ (lời chào, lời cảm ơn)
    const C = ['#ffe08a', '#ff9fc8', '#c9a8ff', '#fff3cf']; let h = '';
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832 + Math.random() * 0.5, r = 0.55 + Math.random() * 0.3; h += `<i style="--x:${(50 + Math.cos(a) * r * 100).toFixed(1)}%;--y:${(50 + Math.sin(a) * r * 100).toFixed(1)}%;--s:${(8 + Math.random() * 14).toFixed(0)}px;--d:${(Math.random() * 0.7).toFixed(2)}s;--c:${C[i % 4]}"></i>`; }
    fx.innerHTML = h;
  };
  const spot = root.querySelector('.ce-tour__spot'), card = root.querySelector('.ce-tour__card'), nEl = root.querySelector('.ce-tour__n'), tEl = root.querySelector('.ce-tour__t'), pEl = root.querySelector('.ce-tour__p'),
    dots = root.querySelector('.ce-tour__dots'), bSkip = root.querySelector('.ce-tour__skip'), bBack = root.querySelector('.ce-tour__back'), bNext = root.querySelector('.ce-tour__next');
  let order = [], idx = 0, on = false, lastFocus = null, token = 0, did = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isEdit = () => app.classList.contains('is-edit');
  const target = (s) => { const sel = typeof s.sel === 'function' ? s.sel() : s.sel; const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden' ? el : null; };

  const place = () => {
    if (!on) return;
    const s = order[idx], el = s.sel ? target(s) : null, vw = innerWidth, vh = innerHeight, pad = 8, m = 12;
    card.style.right = card.style.bottom = 'auto';
    if (!el) { spot.style.opacity = '0'; root.classList.add('is-center'); card.style.left = Math.max(m, (vw - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(m, (vh - card.offsetHeight) / 2) + 'px'; return; }
    root.classList.remove('is-center');
    const r = el.getBoundingClientRect(); spot.style.opacity = '1';
    spot.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`; spot.style.width = r.width + pad * 2 + 'px'; spot.style.height = r.height + pad * 2 + 'px';
    const cw = Math.min(card.offsetWidth, vw - m * 2), ch = card.offsetHeight; let x, y;
    if (vw < 640) { x = (vw - cw) / 2; y = r.top + r.height / 2 > vh / 2 ? m + 56 : vh - ch - m; } // điện thoại: thẻ nằm ở nửa đối diện với nút được chỉ
    else {
      const tryPos = { right: () => (r.right + 18 + cw <= vw - m ? [r.right + 18, r.top + r.height / 2 - ch / 2] : null), left: () => (r.left - 18 - cw >= m ? [r.left - 18 - cw, r.top + r.height / 2 - ch / 2] : null),
        belowLeft: () => (r.bottom + 16 + ch <= vh - m ? [r.left - 6, r.bottom + 16] : null),
        bottom: () => (r.bottom + 18 + ch <= vh - m ? [r.left + r.width / 2 - cw / 2, r.bottom + 18] : null), top: () => (r.top - 18 - ch >= m ? [r.left + r.width / 2 - cw / 2, r.top - 18 - ch] : null) };
      const pr = [s.pos, 'right', 'bottom', 'top', 'left'];
      for (const k of pr) { const v = tryPos[k]?.(); if (v) { [x, y] = v; break; } }
      if (x == null) { x = (vw - cw) / 2; y = (vh - ch) / 2; }
    }
    card.style.left = Math.min(Math.max(m, x), vw - cw - m) + 'px'; card.style.top = Math.min(Math.max(m, y), vh - ch - m) + 'px';
  };

  const waiting = () => order[idx]?.id === 'open' && !isEdit(); // chưa có ảnh: dừng ở bước Chọn ảnh, có ảnh thì tự đi tiếp
  const show = () => {
    const s = order[idx], first = idx === 0, last = idx === order.length - 1;
    const pad2 = (n) => String(n).padStart(2, '0'), fin = s.id === 'thanks', total = order.length - 2;
    nEl.innerHTML = first ? 'Chào mừng bạn đến với' : fin ? 'Hoàn tất' : `<b>${pad2(idx)}</b><span>/ ${pad2(total)}</span>`;
    if (first) tEl.innerHTML = '<span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span>'; else if (fin) tEl.innerHTML = '<span class="ce-tour__thx">Cảm ơn bạn đã dùng</span><span class="mg-word"><span class="mg-m">Miracle</span><span class="mg-g">Glow</span></span>'; else tEl.textContent = s.title;
    pEl.textContent = s.text;
    dots.innerHTML = order.slice(1, -1).map((_, i) => `<i class="${i === idx - 1 ? 'is-on' : ''}"></i>`).join(''); dots.hidden = first || fin;
    bBack.hidden = first || idx === 1 || fin; bSkip.hidden = fin; bNext.hidden = waiting();
    bNext.textContent = first ? 'Bắt đầu tour' : fin ? 'Bắt đầu chỉnh ảnh' : 'Tiếp'; bSkip.textContent = first ? 'Để sau' : 'Bỏ qua';
    if (waiting()) pEl.textContent = s.text + ' Mình sẽ đi tiếp khi ảnh mở xong.';
    const el = s.sel ? target(s) : null; if (el && !reduce) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if ((first || fin) && !reduce) sparks(); else fx.innerHTML = '';
    const my = ++token; if (s.enter) { // bước có "diễn thử": tour tự bấm / kéo giúp người dùng
      const alive = () => on && token === my && order[idx] === s; bNext.disabled = false; spot.classList.remove('is-pulse'); s.enter({ alive, sleep, did, lock: (v) => { if (alive()) { bNext.disabled = v; bNext.classList.toggle('is-lock', v); } }, pulse: (v) => spot.classList.toggle('is-pulse', v && alive()), say: (t) => { if (alive()) { pEl.textContent = t; place(); } } }).then(() => alive() && place()).catch(() => {});
    }
    root.style.setProperty('--dim', String(s.dim ?? 0.66)); // bước diễn thử: tối nhẹ hoặc không tối để thấy ảnh và hiệu ứng
    root.classList.toggle('is-wait', waiting()); // bước Chọn ảnh: cho bấm / thả ảnh xuyên qua lớp phủ
    root.classList.toggle('is-first', first || fin); root.classList.toggle('is-fin', fin); place(); (waiting() ? bSkip : bNext).focus({ preventScroll: true });
  };
  const usable = (s) => !s.sel || s.force || target(s) || s.id === 'open';
  const go = (d) => {
    let j = idx + d;
    while (j > 0 && j < order.length && !usable(order[j])) j += d; // bước không có nút trên màn hình thì bỏ qua
    if (j >= order.length) return end(true);
    if (j < 0) return;
    idx = j; show();
  };
  function start(fromWelcome) {
    if (on) return; on = true; did = {}; card.classList.add('is-snap'); lastFocus = document.activeElement; root.hidden = false; document.documentElement.classList.add('ce-touring');
    order = STEPS.filter((x) => (isEdit() ? x.id !== 'open' : x.id !== 'openTop')); idx = fromWelcome === false ? 1 : 0; while (idx > 0 && idx < order.length && !usable(order[idx])) idx++; show(); requestAnimationFrame(() => { void card.offsetWidth; card.classList.remove('is-snap'); root.classList.add('is-on'); });
  }
  function end(done) {
    if (!on) return; on = false; token++; store.set('1'); root.classList.remove('is-on'); document.documentElement.classList.remove('ce-touring');
    setTimeout(() => { if (!on) root.hidden = true; }, reduce ? 0 : 220); lastFocus?.focus?.({ preventScroll: true }); void done;
  }
  bNext.addEventListener('click', () => go(1)); bBack.addEventListener('click', () => go(-1)); bSkip.addEventListener('click', () => end(false));
  addEventListener('resize', place); addEventListener('scroll', place, true);
  document.addEventListener('keydown', (e) => {
    if (!on) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); }
    else if ((e.key === 'ArrowRight' || e.key === 'Enter') && !waiting() && !bNext.disabled) { e.preventDefault(); e.stopPropagation(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
    else if (e.key === 'Tab') { const f = [...card.querySelectorAll('button')].filter((b) => !b.hidden); if (!f.length) return; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
  }, true);
  // ảnh vừa mở xong khi đang đợi ở bước "Chọn ảnh" → đi tiếp
  new MutationObserver(() => { if (on && order[idx]?.id === 'open' && isEdit()) setTimeout(() => { if (on && order[idx]?.id === 'open') go(1); }, 150); }).observe(app, { attributes: true, attributeFilter: ['class'] });
  // nút "Hướng dẫn" trên thanh trên: xem lại bất cứ lúc nào (mở từ lời chào, xem đủ từ đầu)
  document.querySelector('.ce-helpbtn')?.addEventListener('click', () => start(true));
  // lần đầu vào trang: chào ngay (chưa cần chọn ảnh). ?tour=1 → xem lại từ đầu
  const force = /[?&]tour=1\b/.test(location.search);
  if (force || !store.get()) Promise.resolve(opened).catch(() => {}).then(() => setTimeout(() => { if (!on && (force || !store.get())) start(true); }, 700)); // đợi màn chờ (curtain) mở xong rồi mới chào
  return { start };
}
