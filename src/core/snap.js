// Dừng hẳn ở các "màn hình đứng" (Hero, Câu chốt): lăn chuột 1 nhịp → sang thẳng mục kế (khoảng 1 giây), lăn ngược lại → về đúng màn đó.
// Không ghim, không tua theo cuộn. Máy tính: lăn chuột/phím. Điện thoại: chỉ Hero — lần vuốt đầu bị giữ lại (preventDefault ở touchmove ĐẦU TIÊN, lúc đó còn huỷ được) rồi chạy cảnh + nhảy; các chỗ khác cuộn tự nhiên. Giảm chuyển động: không chặn gì.
// Nhịp lăn thừa (touchpad còn quán tính) bị nuốt trong lúc chuyển cảnh và cho tới khi người dùng ngừng lăn một chút.
export function initSnap(gsap, { lenis, reduced, mobile }, { hero }) {
  if (!lenis || reduced) return;

  const DUR = 0.9;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // easeInOutCubic
  const stages = [
    { el: document.querySelector('.hero'), dive: hero?.dive },
    mobile ? null : { el: document.querySelector('.finale') }, // điện thoại: chỉ Hero bị giữ lại, Câu chốt cuộn tự nhiên
  ].filter((s) => s && s.el);

  const geo = (s) => { const top = s.el.getBoundingClientRect().top + lenis.scroll; return { top, bottom: top + s.el.offsetHeight }; };

  let locked = false, needFresh = false, lastWheel = 0, unlockT = 0;
  const done = () => { locked = false; needFresh = true; clearTimeout(unlockT); };
  const scroll = (y, dur, cb) => lenis.scrollTo(y, { duration: dur, easing: ease, force: true, lock: true, onComplete: cb });
  const go = (y, s, dir) => {
    locked = true;
    const d = s?.dive;
    if (!d) { // Câu chốt: trượt thẳng tới
      scroll(y, DUR, done);
      unlockT = setTimeout(done, DUR * 1000 + 500); // phòng khi onComplete không chạy
      return;
    }
    // Hero: chuyển cảnh ống kính chạy ĐỨNG YÊN tại chỗ (lấy nét → đi thẳng vào tâm ống kính → ống kính tắt hẳn). Hero lúc này trống nên
    // NHẢY thẳng sang mục kế (không trượt → không lộ đường cắt nền), mục kế hiện dần. Lăn ngược: mục hiện tại mờ đi → nhảy về hero (trống) → ống kính chạy lùi.
    const main = document.querySelector('main');
    // Math.abs: sau khi chạy lùi (reverse) timeScale() trả số ÂM → left âm → trang nhảy ngay, mất cảnh zoom
    const left = (d.duration() / Math.abs(d.timeScale() || 1)) * (dir > 0 ? 1 - d.progress() : d.progress()) * 1000 + 60; // duration() là thời gian nội bộ; thời gian thật = duration / timeScale
    if (dir > 0) {
      d.play();
      setTimeout(() => {
        gsap.set(main, { opacity: 0 });
        lenis.scrollTo(y, { immediate: true, force: true });
        gsap.to(main, { opacity: 1, duration: 0.7, ease: 'power1.out', clearProps: 'opacity', onComplete: done });
      }, left);
    } else {
      gsap.to(main, {
        opacity: 0, duration: 0.25, ease: 'power1.in',
        onComplete: () => {
          lenis.scrollTo(y, { immediate: true, force: true });
          gsap.set(main, { clearProps: 'opacity' });
          d.reverse();
          setTimeout(done, left);
        },
      });
    }
    unlockT = setTimeout(() => { gsap.set(main, { clearProps: 'opacity' }); done(); }, left + 2500);
  };

  // quyết định cho 1 nhịp lăn theo hướng dir (+1 xuống, -1 lên); trả true nếu đã xử lý
  const step = (dir) => {
    const y = lenis.scroll, vh = innerHeight, eps = 6;
    for (const s of stages) {
      const { top, bottom } = geo(s);
      if (dir > 0) {
        if (y >= top - eps && y <= top + vh * 0.4) { go(bottom, s, 1); return true; } // đang ở (hoặc lệch nhẹ khỏi) màn này → sang mục kế
        if (y < top - eps && top - y <= vh * 0.6) { go(top, s, 1); return true; }      // sắp tới màn này → dừng hẳn ở đó
      } else if (y > top + eps && y <= bottom + vh * 0.25) { go(top, s, -1); return true; } // vừa qua màn này → về lại
    }
    return false;
  };

  if (import.meta.env.DEV) window.__snap = () => ({ locked, needFresh });
  const skip = (e) => lenis.isStopped || e.target.closest?.('[data-lenis-prevent], input, textarea, select, [contenteditable]');

  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY) || skip(e)) return;
    const now = performance.now(), gap = now - lastWheel; lastWheel = now;
    if (locked) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (needFresh) {                                   // đuôi quán tính của lần lăn trước: nuốt cho tới khi ngừng lăn ~150ms
      if (gap < 150) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      needFresh = false;
    }
    if (Math.abs(e.deltaY) < 2) return;
    if (step(Math.sign(e.deltaY))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, { passive: false, capture: true });

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || skip(e)) return;
    if (e.target !== document.body && e.target !== document.documentElement) return;
    let dir = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') dir = 1;
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') dir = -1;
    else if (e.key === ' ') dir = e.shiftKey ? -1 : 1;
    if (!dir) return;
    if (locked) { e.preventDefault(); return; }
    if (step(dir)) e.preventDefault();
  }, { capture: true });

  // Điện thoại: quyết định ở touchmove đầu tiên của mỗi lần chạm (sau khi trình duyệt bắt đầu cuộn thì không huỷ được nữa)
  if (mobile) {
    let y0 = 0, decided = true;
    addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; decided = locked || e.touches.length > 1; }, { passive: true, capture: true });
    addEventListener('touchmove', (e) => {
      if (locked) { if (e.cancelable) e.preventDefault(); return; }
      if (decided) return;
      const dy = e.touches[0].clientY - y0;
      if (Math.abs(dy) < 6) return;
      decided = true;
      if (!e.cancelable || skip(e)) return;
      if (step(dy < 0 ? 1 : -1)) e.preventDefault();
    }, { passive: false, capture: true });
  }

  // về đầu trang bằng cách khác (bấm logo, mục menu…) khi Hero còn đang "chui vào ống kính" → trả Hero về nguyên vẹn
  const hd = hero?.dive;
  if (hd) {
    lenis.on('scroll', () => {
      if (locked || hd.isActive() || hd.progress() === 0) return;
      if (lenis.scroll < innerHeight * 0.4) hd.reverse();
    });
  }
}
