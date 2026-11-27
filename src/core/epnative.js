// Trình phát riêng cho video tự lưu trên web (/video/podcast/tap-N.mp4) — hướng "Rạp đêm" + chế độ nghe "Radio đêm".
// MỘT thẻ <video> (và một <audio> cho chế độ nghe) dùng suốt cả album → điện thoại không chặn tiếng khi sang tập,
// giữ toàn màn hình. Có: thanh thời gian, nút tự ẩn, ánh màu video toả nền, danh sách tập, hẹn giờ tắt,
// điều khiển ở màn hình khoá (Media Session). Gắn vào khung xem của epplayer.js.

const I = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5v14"/><path d="M19 5.5v13L9 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M18 5v14"/><path d="M5 5.5v13L15 12z" fill="currentColor"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  ear: '<svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="7" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.5"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M8 4v16M16 4v16"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M4 6h11M4 12h11M4 18h7"/><path d="M17 14v6l4-3z" fill="currentColor"/></svg>',
};
const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const SLEEP = ['off', 15, 30, 60, 'ep'];

export function createNative({ box, T, getList, getIndex, go, onEnded }) {
  const V = document.createElement('video');
  V.className = 'epp__v';
  V.playsInline = true; V.setAttribute('playsinline', ''); V.setAttribute('webkit-playsinline', '');
  V.preload = 'auto';
  const A = new Audio(); A.preload = 'auto';
  let media = V, listen = false, cur = null, idleT = 0, sleep = 'off', sleepEnd = 0, sleepT = 0, ambT = 0;

  // ---- lớp trên video: nút giữa, thanh dưới, vòng chờ, chế độ nghe ----
  const ui = document.createElement('div');
  ui.className = 'epp__nat';
  ui.innerHTML = `<div class="epp__lis" aria-hidden="true"><img class="epp__lis-bg" alt=""><img class="epp__lis-cv" alt=""><div class="epp__wave">${'<i></i>'.repeat(28)}</div><p class="epp__quote"></p></div>`
    + '<div class="epp__spin" aria-hidden="true"></div>'
    + `<button type="button" class="epp__big" aria-label="${T.play}">${I.play}</button>`
    + `<div class="epp__ctl"><div class="epp__seek" role="slider" tabindex="0" aria-label="${T.seek}" aria-valuemin="0"><i class="epp__buf"></i><i class="epp__cur"></i><b class="epp__knob"></b></div>`
    + `<div class="epp__row"><button type="button" class="epp__c epp__c--prev" aria-label="${T.prev}">${I.prev}</button><button type="button" class="epp__c epp__c--play" aria-label="${T.play}">${I.play}</button><button type="button" class="epp__c epp__c--next" aria-label="${T.next}">${I.next}</button><span class="epp__time"><b>0:00</b> / <span>0:00</span></span></div></div>`;
  const $ = (s) => ui.querySelector(s);
  const seek = $('.epp__seek'), curBar = $('.epp__cur'), bufBar = $('.epp__buf'), knob = $('.epp__knob');

  // nút thêm ở thanh dưới: hẹn giờ · chế độ nghe · danh sách
  const extra = document.createElement('span');
  extra.className = 'epp__xtra';
  extra.innerHTML = `<button type="button" class="epp__pill epp__sleep" aria-label="${T.sleep}" title="${T.sleep}">${I.moon}<span></span></button>`
    + `<button type="button" class="epp__pill epp__mode" aria-pressed="false" title="${T.listen}">${I.ear}<span>${T.listen}</span></button>`
    + `<button type="button" class="epp__pill epp__lsbtn" aria-label="${T.list}" title="${T.list}">${I.list}</button>`;

  // danh sách tập (PC: cột phải; điện thoại: tấm trượt lên)
  const aside = document.createElement('aside');
  aside.className = 'epp__list';
  aside.setAttribute('data-lenis-prevent', ''); // Lenis (cuộn mượt của trang) chặn con lăn → cho danh sách tự cuộn
  aside.innerHTML = `<header><b>${T.list}</b><button type="button" class="epp__list-x" aria-label="${T.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><ol></ol>`;
  const ol = aside.querySelector('ol');
  const drawList = () => {
    ol.innerHTML = getList().map((x, k) => `<li><button type="button" data-k="${k}"><span class="epp__th">${x.cover ? `<img src="${x.cover}" alt="" loading="lazy">` : ''}<i class="epp__eq"><i></i><i></i><i></i></i></span><span class="epp__lt"><small>${x.label || ''}</small><b>${x.title || ''}</b></span></button></li>`).join('');
  };
  ol.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { go(+b.dataset.k); box.classList.remove('is-list'); } });
  aside.querySelector('.epp__list-x').addEventListener('click', () => box.classList.remove('is-list'));

  // ánh màu video toả ra nền (vẽ khung hình nhỏ rồi làm nhoè bằng CSS)
  const amb = document.createElement('canvas');
  amb.className = 'epp__amb'; amb.width = 48; amb.height = 27; amb.setAttribute('aria-hidden', 'true');
  const actx = amb.getContext('2d');
  const drawAmb = () => {
    try {
      if (listen) { const im = $('.epp__lis-cv'); if (im.complete && im.naturalWidth) actx.drawImage(im, 0, 0, 48, 27); }
      else if (V.readyState >= 2) actx.drawImage(V, 0, 0, 48, 27);
    } catch {}
  };

  // ---- trạng thái ----
  const playing = () => !media.paused && !media.ended;
  const syncPlay = () => {
    const p = playing();
    ui.classList.toggle('is-paused', !p);
    box.classList.toggle('is-playing', p);
    for (const b of [$('.epp__big'), $('.epp__c--play')]) { b.innerHTML = p ? I.pause : I.play; b.setAttribute('aria-label', p ? T.pause : T.play); }
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = p ? 'playing' : 'paused';
    if (p) wake(); else ui.classList.remove('is-idle');
  };
  const syncTime = () => {
    const d = media.duration || 0, t = media.currentTime || 0, r = d ? t / d : 0;
    curBar.style.transform = `scaleX(${r})`; knob.style.left = `${r * 100}%`;
    try { const b = media.buffered; bufBar.style.transform = `scaleX(${d && b.length ? b.end(b.length - 1) / d : 0})`; } catch {}
    $('.epp__time b').textContent = fmt(t); $('.epp__time span').textContent = fmt(d);
    seek.setAttribute('aria-valuemax', Math.round(d)); seek.setAttribute('aria-valuenow', Math.round(t));
    if (sleep !== 'off' && sleep !== 'ep') {
      const left = (sleepEnd - Date.now()) / 1000;
      extra.querySelector('.epp__sleep span').textContent = fmt(left);
    }
  };
  const toggle = () => { if (playing()) media.pause(); else media.play().catch(() => {}); };
  // nút tự ẩn sau 2,6 giây không chạm/rê chuột (chỉ khi đang phát)
  const wake = () => {
    ui.classList.remove('is-idle'); box.classList.remove('is-idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (playing() && !seeking) { ui.classList.add('is-idle'); box.classList.add('is-idle'); } }, 2600);
  };

  for (const m of [V, A]) {
    m.addEventListener('play', () => { if (m === media) syncPlay(); });
    m.addEventListener('pause', () => { if (m === media) syncPlay(); });
    m.addEventListener('timeupdate', () => { if (m === media) syncTime(); });
    m.addEventListener('progress', () => { if (m === media) syncTime(); });
    m.addEventListener('loadedmetadata', () => { if (m === media) { syncTime(); setSession(); } });
    m.addEventListener('waiting', () => { if (m === media) ui.classList.add('is-wait'); });
    m.addEventListener('playing', () => { if (m === media) ui.classList.remove('is-wait'); });
    m.addEventListener('canplay', () => { if (m === media) ui.classList.remove('is-wait'); });
    m.addEventListener('ended', () => {
      if (m !== media) return;
      if (sleep === 'ep') { setSleep('off'); syncPlay(); return; } // hẹn "hết tập này" → dừng
      onEnded();
    });
  }

  // bấm vào video: chuột = phát/dừng; cảm ứng: chạm lần đầu hiện nút, chạm nữa = phát/dừng
  let lastPtr = 'mouse';
  ui.addEventListener('pointerdown', (e) => { lastPtr = e.pointerType; });
  // chạm bất kỳ chỗ nào trong khung (kể cả nút hẹn giờ / chế độ nghe / danh sách ở thanh dưới) → thanh sáng lại, hẹn giờ ẩn tính lại
  box.addEventListener('pointerdown', () => wake());
  ui.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') wake(); });
  ui.addEventListener('click', (e) => {
    if (e.target.closest('.epp__ctl, .epp__big')) return;
    if (lastPtr !== 'mouse' && ui.classList.contains('is-idle')) { wake(); return; }
    toggle();
  });
  $('.epp__big').addEventListener('click', toggle);
  $('.epp__c--play').addEventListener('click', toggle);
  $('.epp__c--prev').addEventListener('click', () => (media.currentTime > 4 ? (media.currentTime = 0) : go(getIndex() - 1)));
  $('.epp__c--next').addEventListener('click', () => go(getIndex() + 1));

  // tua: kéo/bấm trên thanh thời gian, phím ← → khi thanh đang được chọn
  let seeking = false;
  const seekTo = (e) => { const r = seek.getBoundingClientRect(); const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); if (media.duration) media.currentTime = x * media.duration; syncTime(); };
  seek.addEventListener('pointerdown', (e) => { seeking = true; seek.setPointerCapture(e.pointerId); seek.classList.add('is-drag'); seekTo(e); });
  seek.addEventListener('pointermove', (e) => { if (seeking) seekTo(e); });
  const endSeek = () => { seeking = false; seek.classList.remove('is-drag'); wake(); };
  seek.addEventListener('pointerup', endSeek); seek.addEventListener('pointercancel', endSeek);
  seek.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.stopPropagation(); e.preventDefault();
    media.currentTime = Math.max(0, media.currentTime + (e.key === 'ArrowRight' ? 10 : -10));
  });

  // ---- hẹn giờ tắt: Tắt → 15' → 30' → 60' → Hết tập này ----
  const sleepBtn = extra.querySelector('.epp__sleep');
  const setSleep = (s) => {
    sleep = s; clearTimeout(sleepT);
    stopFade(); // đang giảm tiếng dở mà anh đổi/tắt hẹn giờ → trả âm lượng về như cũ
    sleepBtn.classList.toggle('is-on', s !== 'off');
    sleepBtn.querySelector('span').textContent = s === 'off' ? '' : s === 'ep' ? T.endEp : fmt(s * 60);
    sleepBtn.setAttribute('aria-label', `${T.sleep}: ${s === 'off' ? T.sleepOff : s === 'ep' ? T.endEp : s + "'"}`);
    if (typeof s === 'number') {
      sleepEnd = Date.now() + s * 60000;
      sleepT = setTimeout(() => { setSleep('off'); fadeOut(); }, s * 60000);
    }
  };
  // giảm dần tiếng rồi dừng (iPhone không cho chỉnh âm lượng bằng code → dừng luôn)
  let fadeT = 0, fadeM = null, fadeV = 1;
  const stopFade = () => { if (!fadeT) return; clearInterval(fadeT); fadeT = 0; try { fadeM.volume = fadeV; } catch {} };
  const fadeOut = () => {
    stopFade();
    const m = media; fadeM = m; fadeV = m.volume; let k = 0;
    fadeT = setInterval(() => { k++; try { m.volume = Math.max(0, fadeV * (1 - k / 20)); } catch {} if (k >= 20) { const v = fadeV; stopFade(); m.pause(); try { m.volume = v; } catch {} } }, 300);
  };
  sleepBtn.addEventListener('click', () => setSleep(SLEEP[(SLEEP.indexOf(sleep) + 1) % SLEEP.length]));

  // ---- chế độ nghe: màn hình tối, ảnh bìa + sóng âm + câu trích; phát bằng <audio> để tắt màn hình vẫn nghe ----
  const modeBtn = extra.querySelector('.epp__mode');
  const setListen = (on) => {
    if (on === listen) return;
    const from = media, to = on ? A : V, t = from.currentTime, was = playing();
    listen = on;
    box.classList.toggle('is-listen', on);
    modeBtn.setAttribute('aria-pressed', on);
    modeBtn.innerHTML = on ? `${I.film}<span>${T.watch}</span>` : `${I.ear}<span>${T.listen}</span>`;
    from.pause();
    media = to;
    const src = on ? (cur.audio || cur.play) : cur.play;
    if (to.dataset.src !== src) { to.src = src; to.dataset.src = src; }
    const go2 = () => { try { to.currentTime = t; } catch {} if (was) to.play().catch(() => {}); syncPlay(); };
    if (to.readyState >= 1) go2(); else to.addEventListener('loadedmetadata', go2, { once: true });
    try { localStorage.setItem('xh-ep-listen', on ? '1' : ''); } catch {}
  };
  modeBtn.addEventListener('click', () => setListen(!listen));
  extra.querySelector('.epp__lsbtn').addEventListener('click', () => box.classList.toggle('is-list'));

  // ---- màn hình khoá / tai nghe ----
  const setSession = () => {
    if (!('mediaSession' in navigator) || !cur) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: cur.title || '', artist: `${cur.label || ''} · Lời tự sự`, album: 'XH studio · Xuân Hào',
        artwork: cur.cover ? [{ src: cur.cover, sizes: '800x1422', type: cur.cover.endsWith('.webp') ? 'image/webp' : 'image/jpeg' }] : [] });
      if (media.duration) navigator.mediaSession.setPositionState({ duration: media.duration, position: Math.min(media.currentTime, media.duration), playbackRate: 1 });
    } catch {}
  };
  if ('mediaSession' in navigator) {
    const h = {
      play: () => media.play(), pause: () => media.pause(),
      previoustrack: () => go(getIndex() - 1), nexttrack: () => go(getIndex() + 1),
      seekbackward: () => { media.currentTime = Math.max(0, media.currentTime - 10); },
      seekforward: () => { media.currentTime = Math.min(media.duration || 0, media.currentTime + 10); },
      seekto: (d) => { media.currentTime = d.seekTime; },
    };
    for (const [k, f] of Object.entries(h)) try { navigator.mediaSession.setActionHandler(k, f); } catch {}
  }

  // ---- công khai ----
  return {
    ui, V, extra, aside, amb,
    mount(frame) {
      if (!frame.contains(V)) { frame.innerHTML = ''; frame.append(V, ui); }
      if (!box.contains(aside)) { box.append(aside); drawList(); }
      if (!box.contains(amb)) box.prepend(amb);
      clearInterval(ambT); ambT = setInterval(drawAmb, 220);
    },
    // nạp tập; autoplay chạy được vì cùng một thẻ media đã được người xem bấm phát
    load(it) {
      cur = it;
      if (localStorage.getItem('xh-ep-listen') === '1' && !listen && it.audio !== undefined) { listen = true; box.classList.add('is-listen'); modeBtn.setAttribute('aria-pressed', 'true'); modeBtn.innerHTML = `${I.film}<span>${T.watch}</span>`; media = A; }
      const src = listen ? (it.audio || it.play) : it.play;
      V.poster = it.cover || '';
      $('.epp__lis-bg').src = $('.epp__lis-cv').src = it.cover || '';
      $('.epp__quote').textContent = it.quote || it.title || '';
      ui.classList.add('is-wait');
      if (media.dataset.src !== src) { media.src = src; media.dataset.src = src; }
      else media.currentTime = 0;
      (listen ? V : A).pause();
      media.play().catch(() => { ui.classList.remove('is-wait'); syncPlay(); });
      ol.querySelectorAll('li').forEach((li, k) => li.classList.toggle('is-cur', k === getIndex()));
      ol.querySelector('.is-cur')?.scrollIntoView({ block: 'nearest' });
      setSession(); syncTime();
    },
    replay() { media.currentTime = 0; media.play().catch(() => {}); },
    toggle,
    fullscreen() { // iPhone: trình phát toàn màn hình của máy
      if (V.webkitEnterFullscreen) { if (listen) setListen(false); V.webkitEnterFullscreen(); }
    },
    stop() {
      clearInterval(ambT); clearTimeout(idleT); setSleep('off');
      for (const m of [V, A]) { m.pause(); m.removeAttribute('src'); delete m.dataset.src; m.load(); }
      if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = null; } catch {} }
    },
    pause() { V.pause(); A.pause(); clearInterval(ambT); },
  };
}
