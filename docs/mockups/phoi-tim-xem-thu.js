// đổi tông vàng-nâu-kem → tím tinh thể (xem thử: sửa chữ trong các thẻ <style>)
window.__mau = () => {
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
  const rgb = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  const map = (r, g, b) => {
    const [h, s, l] = hsl(r, g, b);
    if (Math.max(r, g, b) - Math.min(r, g, b) < 6) return [r, g, b];              // đen trắng xám: giữ
    if (h >= 12 && h < 62) {                                                       // họ vàng, nâu, kem
      if (l < .24) return rgb(252, .5, l * 1.05 + .01);                          // nâu tối → chàm đêm
      if (r - b < 75 && l > .55) return rgb(256, l > .85 ? .8 : .28, l);           // kem, be → trắng băng, xám tím
      if (l > .8) return rgb(262, 1, l);                                           // vàng nhạt → tím băng nhạt
      return rgb(h > 34 ? 262 : 270, .96, Math.min(.84, l * .5 + .39));            // vàng, cam → tím tinh thể
    }
    if (h >= 320 && h < 352) return rgb(282, s, Math.min(.86, l + .03));           // hồng → tím lan
    return [r, g, b];                                                              // đỏ báo lỗi, xanh, tím sẵn có: giữ
  };
  const fix = (all) => all.split('\n').map((t) => /--trk|conic-gradient\(#|--c[pn]?:/.test(t) ? t : t
    .replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi, (m, x) => { if (x.length === 3) x = [...x].map((c) => c + c).join(''); const n = map(...[0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16))); return '#' + n.map((v) => v.toString(16).padStart(2, '0')).join(''); })
    .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g, (m, r, g, b) => m.slice(0, m.indexOf('(') + 1) + map(+r, +g, +b).join(', '))
    .replace(/%23([0-9a-f]{6})/gi, (m, x) => '%23' + map(...[0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16))).map((v) => v.toString(16).padStart(2, '0')).join(''))).join('\n');
  document.querySelectorAll('style').forEach((s) => { s.textContent = fix(s.textContent); });
  document.querySelectorAll('svg [stroke^="#"], svg [fill^="#"], svg [stop-color^="#"]').forEach((e) => ['stroke', 'fill', 'stop-color'].forEach((a) => e.getAttribute(a) && e.setAttribute(a, fix(e.getAttribute(a)))));
};
