// wp-admin → Giao ảnh → sửa bộ ảnh: anh kéo thả ảnh/thư mục JPG vào là xong.
// Trình duyệt tự thu nhỏ (1920px bản xem/tải + 600px ảnh lưới), xoay đúng chiều, bỏ EXIF/GPS, giữ nguyên tên file
// rồi gửi từng ảnh lên (admin-ajax: xh_gallery_upload — inc/gallery.php). Host không phải xử lý ảnh gốc nặng.
(function () {
  const box = document.getElementById('xh-gal-up');
  if (!box) return;
  const { id, nonce, ajax } = box.dataset;
  const have = new Set(JSON.parse(box.dataset.existing || '[]'));
  const haveLow = new Set([...have].map((n) => n.toLowerCase()));
  const input = box.querySelector('input[type=file]');
  const drop = box.querySelector('.xh-drop');
  const state = box.querySelector('.xh-up-state');
  const bar = box.querySelector('progress');
  const errs = box.querySelector('.xh-up-err');
  const reload = box.querySelector('.xh-up-reload');
  let busy = false;

  const okType = (f) => /\.(jpe?g|png|webp)$/i.test(f.name);
  const outName = (f) => f.name.replace(/\.(jpe?g|png|webp)$/i, '') + '.jpg';
  const bad = (n) => /[%/\\<>:"|?*\x00-\x1f]/.test(n) || n.startsWith('.') || n.length > 150;

  async function shrink(bmp, long, q) {
    const s = Math.min(1, long / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    return new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  }

  async function send(name, v, t) {
    const fd = new FormData();
    fd.append('action', 'xh_gallery_upload'); fd.append('id', id); fd.append('nonce', nonce); fd.append('name', name);
    fd.append('v', v, name); fd.append('t', t, name);
    for (let k = 0; k < 3; k++) { // mạng chập chờn → thử lại
      try {
        const r = await fetch(ajax, { method: 'POST', body: fd, credentials: 'same-origin' });
        const j = await r.json().catch(() => null);
        if (j && j.success) return true;
        if (j && !j.success) throw new Error(typeof j.data === 'string' ? j.data : 'Host từ chối');
      } catch (e) { if (k === 2 || !/fetch|network/i.test(e.message)) throw e; }
      await new Promise((r) => setTimeout(r, 1500));
    }
    throw new Error('Không gửi được');
  }

  async function run(files) {
    if (busy) return;
    const list = [], skipped = [];
    const seen = new Set();
    errs.innerHTML = '';
    for (const f of files) {
      if (!okType(f)) { skipped.push(f.name + ' (không phải JPG/PNG/WebP)'); continue; }
      const n = outName(f);
      if (bad(n)) { skipped.push(f.name + ' (tên có ký tự không dùng được, vd dấu %)'); continue; }
      if (have.has(n)) continue; // đã có trên host → bỏ qua (bấm lại sau khi mất mạng không bị trùng)
      if (haveLow.has(n.toLowerCase()) || seen.has(n.toLowerCase())) { skipped.push(f.name + ' (trùng tên chỉ khác hoa/thường)'); continue; }
      seen.add(n.toLowerCase());
      list.push([f, n]);
    }
    for (const s of skipped) { const li = document.createElement('li'); li.textContent = 'Bỏ qua: ' + s; errs.append(li); }
    if (!list.length) { state.textContent = skipped.length ? 'Không có ảnh mới để thêm.' : 'Các ảnh này đã có trong bộ rồi.'; return; }
    busy = true; box.classList.add('is-busy');
    let done = 0, fail = 0, i = 0;
    bar.hidden = false; bar.max = list.length; bar.value = 0;
    const tick = () => { state.textContent = `Đang thêm ảnh ${done + fail}/${list.length}` + (fail ? ` · lỗi ${fail}` : '') + ' — đừng đóng trang này'; bar.value = done + fail; };
    tick();
    const worker = async () => {
      while (i < list.length) {
        const [f, n] = list[i++];
        try {
          let bmp;
          try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
          catch (e) { throw new Error('trình duyệt không đọc được ảnh này'); }
          const v = await shrink(bmp, 1920, 0.86);
          const t = await shrink(bmp, 600, 0.8);
          bmp.close?.();
          await send(n, v, t);
          have.add(n); haveLow.add(n.toLowerCase()); done++;
        } catch (e) {
          fail++;
          errs.insertAdjacentHTML('beforeend', '<li></li>');
          errs.lastChild.textContent = `${f.name}: ${e.message}`;
        }
        tick();
      }
    };
    await Promise.all([worker(), worker(), worker()]); // 3 ảnh cùng lúc
    busy = false; box.classList.remove('is-busy');
    state.textContent = `Xong: thêm ${done} ảnh` + (fail ? `, lỗi ${fail} ảnh (xem danh sách dưới, bấm thêm lại các ảnh đó)` : '') + '.';
    if (done) reload.hidden = false;
  }

  // đọc cả thư mục khi kéo thả thư mục vào
  async function filesFromDrop(dt) {
    const out = [];
    const items = [...(dt.items || [])].map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (!items.length) return [...dt.files];
    const walk = async (entry) => {
      if (entry.isFile) out.push(await new Promise((r, j) => entry.file(r, j)));
      else if (entry.isDirectory) {
        const rd = entry.createReader();
        let batch;
        do { batch = await new Promise((r, j) => rd.readEntries(r, j)); for (const e of batch) await walk(e); } while (batch.length);
      }
    };
    for (const e of items) await walk(e);
    return out;
  }

  input.addEventListener('change', () => { run([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', async (e) => { e.preventDefault(); run(await filesFromDrop(e.dataTransfer)); });
  addEventListener('beforeunload', (e) => { if (busy) { e.preventDefault(); e.returnValue = ''; } });
  reload.addEventListener('click', () => location.reload());

  // xoá 1 ảnh (nút × trên lưới ảnh bìa)
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.xh-del'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const n = b.dataset.name;
    if (!confirm(`Xoá ảnh ${n} khỏi bộ này? (xoá trên host, không hoàn tác)`)) return;
    const fd = new FormData();
    fd.append('action', 'xh_gallery_delphoto'); fd.append('id', id); fd.append('nonce', nonce); fd.append('name', n);
    const j = await fetch(ajax, { method: 'POST', body: fd, credentials: 'same-origin' }).then((r) => r.json()).catch(() => null);
    if (j && j.success) { b.closest('label').remove(); have.delete(n); haveLow.delete(n.toLowerCase()); }
    else alert('Không xoá được ảnh này.');
  });
})();
