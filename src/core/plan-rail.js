// Hàng thẻ gói trượt ngang (máy tính): bước trượt = 1 thẻ, kéo chuột để trượt, nút ‹ › + số "1–3 / 6".
// Dùng: trang chủ (sections/pricing.js, 1 bộ nút cho nhiều tab) + /bang-gia/ (mỗi nhóm 1 bộ nút — railNav).
export const railStep = (p) => { const c = p.children; return c.length > 1 ? c[1].offsetLeft - c[0].offsetLeft : p.clientWidth; };

// kéo chuột ngang để trượt thẻ (touchpad vuốt ngang thì trình duyệt tự lo); thả ra thì bám về thẻ gần nhất
export function railDrag(p) {
  let x0 = null, s0 = 0, dragged = false;
  p.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || p.scrollWidth <= p.clientWidth + 4) return;
    x0 = e.clientX; s0 = p.scrollLeft; dragged = false;
  });
  addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    if (!dragged && Math.abs(dx) > 6) { dragged = true; p.classList.add('is-drag'); }
    if (dragged) p.scrollLeft = s0 - dx;
  });
  addEventListener('pointerup', () => {
    if (x0 === null) return;
    x0 = null;
    if (!dragged) return;
    const w = railStep(p);
    p.classList.remove('is-drag'); p.scrollTo({ left: Math.round(p.scrollLeft / w) * w, behavior: 'smooth' });
  });
  p.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true); // kéo xong không tính là bấm nút
  p.addEventListener('dragstart', (e) => e.preventDefault());
}

// cập nhật nút + số đếm cho hàng thẻ p; ẩn cả bộ nút khi không có gì để trượt hoặc ở điện thoại (vuốt)
export function railUpdate(p, nav) {
  const [prev, next] = nav.querySelectorAll('.pricing__arr');
  const max = p.scrollWidth - p.clientWidth;
  nav.hidden = max < 4 || matchMedia('(max-width: 900px)').matches;
  if (nav.hidden) return;
  const n = p.children.length, w = railStep(p), first = Math.round(p.scrollLeft / w) + 1, per = Math.round((p.clientWidth + 1) / w) || 1;
  nav.querySelector('.pricing__count').textContent = `${first}–${Math.min(first + per - 1, n)} / ${n}`;
  prev.disabled = p.scrollLeft < 4; next.disabled = p.scrollLeft > max - 4;
}

// một hàng thẻ có bộ nút riêng (/bang-gia/)
export function railNav(p, nav) {
  const [prev, next] = nav.querySelectorAll('.pricing__arr');
  const up = () => railUpdate(p, nav);
  prev.addEventListener('click', () => p.scrollBy({ left: -railStep(p), behavior: 'smooth' }));
  next.addEventListener('click', () => p.scrollBy({ left: railStep(p), behavior: 'smooth' }));
  p.addEventListener('scroll', () => requestAnimationFrame(up), { passive: true });
  addEventListener('resize', up);
  railDrag(p);
  up();
}
