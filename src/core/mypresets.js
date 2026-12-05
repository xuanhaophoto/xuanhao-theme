// Bộ màu của tôi: lưu công thức (Ánh sáng + Đường cong + Màu sắc + Làn da + Xoá khuyết điểm) ngay trong trình duyệt, xuất / nhập tệp .json để chuyển máy.
const KEY = 'xh-ce-mypresets';
const MAX = 200;

// Tệp nhập từ ngoài: chỉ nhận đúng khoá thanh đang có, số hữu hạn, kẹp trong min/max
export function cleanPreset(p, ranges) {
  if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.v || typeof p.v !== 'object') return null;
  const v = {};
  for (const [k, [lo, hi]] of ranges) {
    const x = Number(p.v[k]);
    if (Object.prototype.hasOwnProperty.call(p.v, k) && Number.isFinite(x)) v[k] = Math.min(hi, Math.max(lo, x));
  }
  const pts = (a) => (Array.isArray(a) && a.length >= 2 && a.length <= 32 && a.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
    && a.every((q, i) => !i || q[0] > a[i - 1][0]) ? a.map((q) => [q[0], q[1]]) : null);
  const c = p.curve;
  const curve = c && typeof c === 'object' ? { m: pts(c.m), r: pts(c.r), g: pts(c.g), b: pts(c.b), luma: !!c.luma } : null;
  const name = p.name.trim().slice(0, 40);
  // xoá khuyết điểm đang bật: 4 mức 'mụn,nâu,ruồi,đều' (0..1); bộ màu cũ không có thì giữ nguyên ảnh
  const bl = typeof p.bl === 'string' && /^(0\.\d\d|1\.00)(,(0\.\d\d|1\.00)){3}$/.test(p.bl) ? p.bl : null;
  return name && Object.keys(v).length ? { name, v, curve, ...(bl && { bl }) } : null;
}

// root: khối .ce-my · ranges: Map khoá → [min, max] · grab(): công thức đang chỉnh · apply(preset) · say(chữ, lỗi?) · download(blob, tên)
export function initMyPresets({ root, ranges, grab, apply, say, download }) {
  const nameIn = root.querySelector('.ce-my__name'), saveB = root.querySelector('.ce-my__save'), list = root.querySelector('.ce-my__list'),
    empty = root.querySelector('.ce-my__empty'), expB = root.querySelector('[data-my="export"]'), impB = root.querySelector('[data-my="import"]'), file = root.querySelector('.ce-my__file');
  let on = false, armed = -1, armT = 0;
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.map((p) => cleanPreset(p, ranges)).filter(Boolean) : []; } catch { return []; } };
  let items = read();
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch { say('Trình duyệt không cho lưu (có thể đang ở chế độ ẩn danh). Hãy bấm Xuất tệp để giữ lại.', true); return false; } };
  const put = (p) => { const i = items.findIndex((o) => o.name === p.name); if (i >= 0) items[i] = p; else items.push(p); items = items.slice(-MAX); return i >= 0; };
  const sync = () => {
    nameIn.disabled = saveB.disabled = !on; impB.disabled = false; expB.disabled = !items.length;
    list.querySelectorAll('.ce-my__use').forEach((b) => { b.disabled = !on; });
  };
  const render = () => {
    list.textContent = '';
    items.forEach((p, i) => {
      const li = document.createElement('li');
      const use = document.createElement('button'); use.type = 'button'; use.className = 'ce-my__use'; use.textContent = p.name; use.title = 'Áp bộ màu này cho ảnh đang mở';
      use.addEventListener('click', () => { apply(p); say(`Đã áp bộ màu “${p.name}”.`); });
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ce-my__del' + (armed === i ? ' is-armed' : ''); del.textContent = armed === i ? 'Xoá?' : '×'; del.setAttribute('aria-label', 'Xoá bộ màu ' + p.name);
      del.addEventListener('click', (e) => {
        e.stopPropagation(); clearTimeout(armT);
        if (armed !== i) { armed = i; render(); armT = setTimeout(() => { armed = -1; render(); }, 3000); return; } // bấm lần 2 mới xoá thật
        armed = -1; items.splice(i, 1); write(); render();
      });
      li.append(use, del); list.append(li);
    });
    empty.hidden = !!items.length; sync();
  };
  const save = () => {
    if (!on) return;
    const name = nameIn.value.trim().slice(0, 40) || 'Bộ màu ' + (items.length + 1);
    const p = cleanPreset({ name, ...grab() }, ranges); if (!p) return;
    const over = put(p); if (!write()) return;
    nameIn.value = ''; render(); say(over ? `Đã cập nhật bộ màu “${name}”.` : `Đã lưu bộ màu “${name}”.`);
  };
  saveB.addEventListener('click', save);
  nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') nameIn.blur(); });
  expB.addEventListener('click', () => {
    if (!items.length) return;
    download(new Blob([JSON.stringify({ app: 'miracle-glow', version: 1, presets: items }, null, 2)], { type: 'application/json' }), 'miracle-glow-bo-mau.json');
  });
  impB.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; file.value = ''; if (!f) return;
    try {
      if (f.size > 2e6) throw new Error('lớn quá');
      const data = JSON.parse(await f.text());
      const got = (Array.isArray(data?.presets) ? data.presets : []).map((p) => cleanPreset(p, ranges)).filter(Boolean);
      if (!got.length) throw new Error('trống');
      got.forEach(put); if (write()) say(`Đã nhập ${got.length} bộ màu.`); render();
    } catch { say('Tệp này không phải bộ màu của Miracle Glow.', true); }
  });
  render();
  return { enable(v) { on = !!v; sync(); } };
}
