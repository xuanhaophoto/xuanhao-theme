// Xem ảnh lớn kiểu phòng chiếu (dùng chung trang chủ + Portfolio): khung AF, dải ảnh nhỏ bên dưới, phím mũi tên, vuốt ngang trên điện thoại.
// Khung HTML .pfbox đặt sẵn trong trang (để dịch EN/JP được), kiểu ở styles/pfbox.css.
// Dùng: const box = createPfbox(gsap, { reduced, lenis }); box.open(items, index)
// items: [{ src (ảnh nhỏ), full (ảnh lớn), alt, cat (chữ thể loại), meta (thông số), dl?, zoom?, dlName? (tên file khi tải) }]
// onSet(d, k): gọi mỗi khi đổi ảnh (trang Giao ảnh dùng để gắn nút chọn)
export function createPfbox(gsap, { reduced = false, lenis = null, onSet = null } = {}) {
  const lb = document.querySelector('.pfbox');
  if (!lb) return { open() {} };
  const img = lb.querySelector('.pfbox__stage img');
  const strip = lb.querySelector('.pfbox__strip');
  const pad = (n) => String(n).padStart(2, '0');
  let seq = [], k = 0, last = null;
  const pre = (d) => { if (d) new Image().src = d.full; };

  // ---------- phóng to: bấm ảnh (hoặc chạm 2 lần) để phóng/thu, kéo để xem chỗ khác, lăn chuột / chụm 2 ngón để chỉnh mức ----------
  const stage = lb.querySelector('.pfbox__stage');
  const ZMAX = 4, ZCLICK = 2.5;
  let z = 1, tx = 0, ty = 0;
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  function apply(smooth = true) {
    const mx = Math.max(0, (img.offsetWidth * z - stage.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * z - stage.clientHeight) / 2);
    tx = clamp(tx, mx); ty = clamp(ty, my);
    img.classList.toggle('is-smooth', smooth);
    img.style.translate = `${tx}px ${ty}px`; img.style.scale = z;
    lb.classList.toggle('is-zoomed', z > 1);
    if (z > 1) { const d = seq[k], hz = d?.zoom || d?.dl; if (hz && img.dataset.hi !== hz) { const hi = new Image(); hi.onload = () => { if (seq[k] === d && z > 1) img.src = hz; }; hi.src = hz; img.dataset.hi = hz; } } // zoom: bản lớn riêng (zoom) hoặc file gốc (dl)
  }
  // đổi mức phóng, giữ nguyên điểm dưới con trỏ (cx, cy: toạ độ màn hình)
  function zoomTo(nz, cx, cy, smooth = true) {
    nz = Math.max(1, Math.min(ZMAX, nz));
    const r = img.getBoundingClientRect();
    const qx = (cx - (r.left + r.width / 2)) / z, qy = (cy - (r.top + r.height / 2)) / z; // điểm trên ảnh (chưa phóng), tính từ tâm
    tx += (z - nz) * qx; ty += (z - nz) * qy; z = nz;
    if (z === 1) { tx = 0; ty = 0; }
    apply(smooth);
  }
  const resetZoom = () => { z = 1; tx = 0; ty = 0; img.dataset.hi = ''; apply(false); };

  // ---------- toàn màn hình: ẩn dải ảnh nhỏ, ảnh tràn màn; máy hỗ trợ thì bật luôn chế độ toàn màn của trình duyệt (iPhone không có → chỉ tràn trong trang) ----------
  const L = { vi: ['Xem toàn màn hình', 'Thoát toàn màn hình'], en: ['Full screen', 'Exit full screen'], ja: ['全画面表示', '全画面を終了'] }[(document.documentElement.lang || 'vi').slice(0, 2)] || ['Xem toàn màn hình', 'Thoát toàn màn hình'];
  const fsBtn = document.createElement('button');
  fsBtn.type = 'button'; fsBtn.className = 'pfbox__fs';
  fsBtn.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path class="fs-in" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="fs-out" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
  lb.querySelector('.pfbox__close').before(fsBtn);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  let idleT = 0;
  const wake = () => { lb.classList.remove('is-idle'); clearTimeout(idleT); if (lb.classList.contains('is-full')) idleT = setTimeout(() => lb.classList.add('is-idle'), 2500); };
  function setFull(on) {
    lb.classList.toggle('is-full', on);
    fsBtn.setAttribute('aria-label', L[on ? 1 : 0]); fsBtn.title = L[on ? 1 : 0];
    if (on && !fsEl()) { const r = lb.requestFullscreen || lb.webkitRequestFullscreen; r?.call(lb)?.catch?.(() => {}); }
    if (!on && fsEl()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    wake(); requestAnimationFrame(() => apply(false));
  }
  setFull(false);
  fsBtn.addEventListener('click', () => setFull(!lb.classList.contains('is-full')));
  // toàn màn thật chỉ vẽ phần tử .pfbox → con trỏ AF (.cursor nằm ngoài) bị mất: dời nó vào trong khung lúc toàn màn, thoát thì trả về chỗ cũ
  const cur = document.querySelector('.cursor'), curHome = cur && [cur.parentNode, cur.nextSibling];
  const onFs = () => {
    if (cur) { if (fsEl() === lb) lb.append(cur); else if (cur.parentNode === lb) curHome[0].insertBefore(cur, curHome[1]); }
    if (!fsEl() && lb.classList.contains('is-full')) setFull(false); // bấm Esc của trình duyệt → thoát luôn chế độ tràn
  };
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  lb.addEventListener('pointermove', wake); lb.addEventListener('pointerdown', wake);

  function set(n, dir = 0) {
    resetZoom();
    k = (n + seq.length) % seq.length;
    const d = seq[k];
    img.src = d.full; img.alt = d.alt || '';
    lb.querySelector('.pfbox__cat').textContent = d.cat || '';
    lb.querySelector('.pfbox__meta').textContent = d.meta || '';
    const dl = lb.querySelector('.pfbox__dl'); // nút tải ảnh (chỉ trang có dữ liệu dl)
    if (dl) { dl.hidden = !d.dl; if (d.dl) { dl.href = d.dl; dl.download = d.dlName || 'XuanHao-' + d.dl.split('/').pop(); } }
    lb.querySelector('.pfbox__count').textContent = `${pad(k + 1)} / ${pad(seq.length)}`;
    onSet?.(d, k); // trang Giao ảnh: cập nhật nút chọn + ô ghi chú theo ảnh đang xem
    [...strip.children].forEach((t, j) => t.classList.toggle('is-on', j === k));
    const t = strip.children[k];
    if (t) strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
    if (!reduced) {
      gsap.fromTo(img, { opacity: 0, x: dir * 40, filter: 'blur(8px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out', clearProps: 'filter' });
      gsap.fromTo(lb.querySelectorAll('.pfbox__vf i'), { scale: 1.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'power3.out' });
    }
    pre(seq[(k + 1) % seq.length]); pre(seq[(k - 1 + seq.length) % seq.length]);
  }
  const unlock = () => { if (lb.classList.contains('is-full')) setFull(false); resetZoom(); gsap.set(img, { opacity: 1 }); lb.style.backgroundColor = ''; lb.hidden = true; lenis?.start(); document.documentElement.style.overflow = ''; };
  // chữ do người nhập (tiêu đề album…) → thoát ký tự trước khi chèn vào thuộc tính HTML
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function open(items, index = 0) {
    seq = items; last = document.activeElement;
    strip.innerHTML = seq.map((d) => `<button type="button" aria-label="${esc(d.alt)}"><img src="${esc(d.src)}" alt="" loading="lazy" /></button>`).join('');
    lb.hidden = false; lenis?.stop(); document.documentElement.style.overflow = 'hidden';
    set(index);
    gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: 0.3 });
    lb.querySelector('.pfbox__close').focus();
  }
  const close = () => gsap.to(lb, { opacity: 0, duration: 0.2, onComplete: () => { unlock(); last?.focus(); } });

  strip.addEventListener('click', (e) => { const t = e.target.closest('button'); if (t) set([...strip.children].indexOf(t)); });
  lb.querySelector('.pfbox__prev').addEventListener('click', () => set(k - 1, -1));
  lb.querySelector('.pfbox__next').addEventListener('click', () => set(k + 1, 1));
  lb.querySelector('.pfbox__close').addEventListener('click', close);
  lb.querySelector('.pfbox__book').addEventListener('click', unlock); // nút Đặt lịch: đóng khung xem rồi để link tự đi tiếp
  lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('pfbox__stage')) close(); });
  addEventListener('keydown', (e) => {
    if (lb.hidden) return;
    if (e.key === 'ArrowLeft') set(k - 1, -1);
    if (e.key === 'ArrowRight') set(k + 1, 1);
    if (e.key === 'f' || e.key === 'F') setFull(!lb.classList.contains('is-full'));
    if (e.key === 'Escape') z > 1 ? resetZoom() : lb.classList.contains('is-full') ? setFull(false) : close();
  });
  // chuột / ngón tay trên khung ảnh: kéo khi đang phóng, chụm 2 ngón, vuốt ngang để chuyển ảnh (khi chưa phóng)
  const pts = new Map();
  let sx = null, sy = 0, moved = false, pinch = null, lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) { pts.clear(); pinch = null; } // ngón/chuột đầu tiên = cử chỉ mới (bỏ điểm cũ bị kẹt)
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z }; moved = true; return; }
    sx = e.clientX; sy = e.clientY; moved = false;
    if (z > 1 && e.target === img) { img.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  stage.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      zoomTo(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2, false);
      return;
    }
    if (sx !== null && Math.hypot(e.clientX - sx, e.clientY - sy) > 6) moved = true;
    if (z > 1 && moved) { tx += dx; ty += dy; apply(false); return; }
    // chưa phóng + kéo dọc: ảnh đi theo ngón tay, nền mờ dần (thả ra đủ xa → thoát)
    const vy = e.clientY - sy;
    if (z === 1 && sx !== null && moved && Math.abs(vy) > Math.abs(e.clientX - sx)) {
      img.classList.remove('is-smooth'); img.style.translate = `0px ${vy}px`;
      lb.style.backgroundColor = `rgba(13,9,6,${1 - Math.min(0.6, Math.abs(vy) / 500)})`;
    }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (sx === null || pts.size) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    sx = null;
    if (z !== 1) return;
    if (Math.abs(dy) > Math.abs(dx)) { // vuốt dọc (lên hoặc xuống)
      if (Math.abs(dy) > 90) { gsap.to(img, { translate: `0px ${Math.sign(dy) * innerHeight * 0.6}px`, opacity: 0, duration: 0.25, ease: 'power2.in' }); close(); }
      else { img.classList.add('is-smooth'); img.style.translate = '0px 0px'; lb.style.backgroundColor = ''; }
      return;
    }
    if (Math.abs(dx) > 50) set(k + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  // bấm ảnh: phóng to tại chỗ bấm / thu về (chạm 2 lần trên điện thoại)
  img.addEventListener('click', (e) => {
    if (moved) return;
    const touch = matchMedia('(hover: none)').matches;
    if (touch) { const now = Date.now(); if (now - lastTap > 320) { lastTap = now; return; } lastTap = 0; }
    z > 1 ? zoomTo(1, e.clientX, e.clientY) : zoomTo(ZCLICK, e.clientX, e.clientY);
  });
  stage.addEventListener('wheel', (e) => {
    if (lb.hidden) return;
    e.preventDefault();
    zoomTo(z * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY, false);
  }, { passive: false });
  addEventListener('resize', () => { if (!lb.hidden) apply(false); });

  return { open };
}
