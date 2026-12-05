// Cột tab hướng A (anh chọn 6.12): tab bình thường giữ icon nét màu trầm · tab đang mở: icon hoá viên đá màu của tab, xoay nhẹ ·
// tab đã chỉnh (class is-edited do markRail gắn) mà KHÔNG đang mở: viên đá nhỏ TÍM đứng yên ở góc icon (anh chọn 6.12: nhiều màu cùng lúc bị rối). Chỉ MỘT viên chuyển động nên nhẹ máy.
import { GEMS } from './gemcolors.js';
import { drawGem, gemHalo, gemStar } from './crystalslider.js';
import { isIdle, touchDevice } from './idle.js';

const S = 56, M = 22; // cỡ canvas viên lớn / viên nhỏ (px CSS)

export function railGems(rails, panel, still) {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const canvas = (b, cls, size) => {
    const cv = document.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true');
    cv.width = cv.height = Math.round(size * dpr); b.append(cv); cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); return cv;
  };
  const items = rails.filter((b) => GEMS[b.dataset.go]).map((b) => {
    const pal = GEMS[b.dataset.go], rgb = `rgb(${pal.s})`;
    b.style.setProperty('--gem', rgb); panel.querySelector(`.ce-group[data-g="${pal.id}"]`)?.style.setProperty('--gem', rgb); // số của thanh kéo đã chỉnh cùng màu tab
    const svg = b.querySelector(':scope > svg'); // nút Miracle đã là khối đá riêng: chỉ thêm viên nhỏ "đã chỉnh"
    return { b, pal, box: svg || b.querySelector('.ce-gemico'), big: svg ? canvas(b, 'ce-rb__gem', S) : null, mark: canvas(b, 'ce-rb__mark', M), marked: false, at: '' };
  });
  const place = (it) => { // canh theo ô icon thật (mỗi cỡ màn một kích thước)
    if (!it.box) return;
    const r = it.box.getBoundingClientRect(), o = it.b.getBoundingClientRect();
    const x = r.left - o.left - it.b.clientLeft, y = r.top - o.top - it.b.clientTop, key = `${x | 0},${y | 0},${r.width | 0}`;
    if (key === it.at) return; it.at = key;
    if (it.big) { it.big.style.left = x + r.width / 2 - S / 2 + 'px'; it.big.style.top = y + r.height / 2 - S / 2 + 'px'; }
    it.mark.style.left = x + r.width - M * 0.55 + 'px'; it.mark.style.top = y - M * 0.3 + 'px';
  };
  let last = 0;
  const wait = () => setTimeout(() => requestAnimationFrame(frame), 250);
  const frame = (now) => {
    if (document.hidden || !items[0]?.b.offsetParent) return wait();
    if (now - last < (touchDevice ? 40 : 15)) return requestAnimationFrame(frame);
    last = now;
    const t = still ? 0 : now / 1000;
    for (const it of items) {
      const active = it.b.getAttribute('aria-pressed') === 'true', edited = it.b.classList.contains('is-edited');
      if (active || edited) place(it);
      if (edited && !it.marked) { const g = it.mark.getContext('2d'); g.clearRect(0, 0, M, M); gemHalo(g, M / 2, M / 2, M / 2, 0.45, GEMS.quick); drawGem(g, M / 2, M / 2, M, 12, GEMS.quick); it.marked = true; }
      if (active && it.big) {
        const g = it.big.getContext('2d'), c = S / 2; g.clearRect(0, 0, S, S);
        gemHalo(g, c, c, c, 0.55 + 0.12 * Math.sin(t * 2.4), it.pal);
        drawGem(g, c, c, S * 0.82, t * 30, it.pal);
        gemStar(g, c, S * 0.17, 3 + 3 * Math.max(0, Math.sin(t * 1.7)), 0.85, it.pal);
      }
    }
    if (still || (touchDevice && isIdle())) return wait();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
