// Đá trang trí của app (đá bay màn đầu + viên đá trên chữ "Glow") vẽ bằng đá 3D thật thay cho hình phẳng ce-xtal.svg.
import { drawStone } from './xtal3d.js';
import { isIdle, onWake, touchDevice } from './idle.js';

export function fillStones(reduced) {
  const step = touchDevice ? 40 : 33; // điện thoại: đá vẫn chuyển động (6.12), ~25 hình/giây cho mát máy
  const opt = (i) => ({ spin: (0.4 + (i % 5) * 0.09) * (i % 2 ? -1 : 1), lean: ((i * 37) % 10) / 10 - 0.5, wide: 0.82 + (i % 3) * 0.08, seed: 1.7 + i * 1.3 });
  const make = (host, cls) => { const c = document.createElement('canvas'); c.className = cls; c.setAttribute('aria-hidden', 'true'); host.append(c); host.classList.add('has-xt'); return c; };
  const shards = [...document.querySelectorAll('.ce-shards b')].map((b, i) => ({ c: make(b, 'ce-shard3d'), o: opt(i) }));
  let last = -1e9;
  const draw = (c, t, o) => { if (c.getClientRects().length) drawStone(c, t, o); }; // đang ẩn thì khỏi vẽ
  const tick = (now) => {
    if (isIdle() && last > 0) { onWake(() => requestAnimationFrame(tick)); return; } // đứng yên: ngủ hẳn
    if (reduced && last > 0) { setTimeout(() => requestAnimationFrame(tick), 600); } else requestAnimationFrame(tick);
    if (document.hidden || now - last < (reduced ? 600 : step)) return;
    last = now;
    const t = reduced ? 1 : now / 1000;
    if (!document.querySelector('.is-edit')) shards.forEach((s) => draw(s.c, t, s.o)); // vào chế độ chỉnh thì đá màn đầu bị che
    // chữ "Glow" có chỗ được dựng sau (tour hướng dẫn) nên dò lại mỗi lượt
    document.querySelectorAll('.mg-g').forEach((g, i) => draw(g.querySelector('canvas.mg-star') || make(g, 'mg-star'), t, opt(i + 3)));
  };
  requestAnimationFrame(tick);
}
