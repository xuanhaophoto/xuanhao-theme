// Ô chọn tùy biến thay cho bảng xổ mặc định của trình duyệt (xấu, không chỉnh được kiểu).
// Thẻ <select> gốc vẫn giữ nguyên để gửi form; khung này chỉ là "mặt ngoài", luôn đồng bộ với nó:
// đổi danh sách (innerHTML), gán select.value bằng code, form.reset() đều tự cập nhật.
// Màn cảm ứng (điện thoại) giữ bảng chọn gốc của máy vì dễ dùng hơn.
export function niceSelect(sel) {
  if (!sel || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const field = sel.closest('.field');
  const label = field.querySelector(`label[for="${sel.id}"]`);
  if (label && !label.id) label.id = `${sel.id}-label`;
  sel.classList.add('nsel__native');
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nsel__btn';
  btn.setAttribute('role', 'combobox');
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  if (label) btn.setAttribute('aria-labelledby', label.id);
  const list = document.createElement('ul');
  list.className = 'nsel__list';
  list.id = `${sel.id}-list`;
  list.setAttribute('role', 'listbox');
  list.setAttribute('data-lenis-prevent', ''); // cuộn mượt (Lenis) của trang chặn con lăn → cho danh sách tự cuộn
  list.hidden = true;
  btn.setAttribute('aria-controls', list.id);
  sel.after(btn, list);

  // "Tên gói · Từ 2.000.000đ" → tên bên trái, giá bên phải
  const parts = (o) => { const [n, ...p] = o.textContent.split(' · '); return [n, p.join(' · ')]; };
  let active = -1;
  const build = () => {
    list.innerHTML = [...sel.options].map((o, i) => {
      const [n, p] = parts(o);
      return `<li role="option" id="${sel.id}-o${i}" data-i="${i}" aria-selected="${o.selected}"><span>${n}</span>${p ? `<em>${p}</em>` : ''}</li>`;
    }).join('');
    sync();
  };
  const sync = () => {
    const o = sel.options[sel.selectedIndex];
    btn.textContent = o ? parts(o)[0] : '';
    btn.classList.toggle('is-empty', !sel.value);
    list.querySelectorAll('li').forEach((li) => li.setAttribute('aria-selected', String(+li.dataset.i === sel.selectedIndex)));
  };
  const mark = (i) => {
    const items = list.querySelectorAll('li');
    active = Math.max(0, Math.min(items.length - 1, i));
    items.forEach((li, k) => li.classList.toggle('is-active', k === active));
    btn.setAttribute('aria-activedescendant', items[active]?.id || '');
    items[active]?.scrollIntoView({ block: 'nearest' });
  };
  const open = (v) => {
    list.hidden = !v;
    field.classList.toggle('is-open', v);
    btn.setAttribute('aria-expanded', String(v));
    if (v) mark(sel.selectedIndex); else btn.removeAttribute('aria-activedescendant');
  };
  const pickI = (i) => {
    if (sel.selectedIndex !== i) { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    sync(); open(false); btn.focus();
  };

  btn.addEventListener('click', () => open(list.hidden));
  list.addEventListener('mousedown', (e) => e.preventDefault()); // giữ focus ở nút
  list.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) pickI(+li.dataset.i); });
  list.addEventListener('mousemove', (e) => { const li = e.target.closest('li'); if (li && +li.dataset.i !== active) mark(+li.dataset.i); });
  btn.addEventListener('keydown', (e) => {
    const n = sel.options.length;
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); if (list.hidden) open(true); else mark(active + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Home' && !list.hidden) { e.preventDefault(); mark(0); }
    else if (e.key === 'End' && !list.hidden) { e.preventDefault(); mark(n - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && !list.hidden) { e.preventDefault(); pickI(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') open(false);
  });
  document.addEventListener('click', (e) => { if (!field.contains(e.target)) open(false); });

  // đồng bộ khi code đổi danh sách hoặc gán select.value
  new MutationObserver(build).observe(sel, { childList: true });
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', { get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); sync(); } });
  sel.form?.addEventListener('reset', () => setTimeout(sync));
  sel.addEventListener('change', sync);
  build();
}
