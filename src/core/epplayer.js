// Khung xem podcast ngay trên trang (/podcast/ + mục #podcast trang chủ) — kiểu album:
// • bấm thẻ có data-play → mở lớp tối, phát tập đó; vuốt trái/phải, nút ‹ ›, phím ← → để sang tập khác
// • nút lặp: Không lặp → Lặp 1 tập → Lặp cả album (nhớ lựa chọn trong localStorage)
// • hết video: YouTube (iframe API qua postMessage) và Facebook (SDK chính thức, sự kiện finishedPlaying) báo được → lặp / sang tập kế;
//   TikTok không báo → chỉ chuyển tay. Facebook SDK không tải được (bị chặn…) → dùng khung nhúng thường.
// Thuộc tính thẻ (inc/podcast.php xh_ep_play_attr): data-play, data-ratio, data-kind (yt|fb|tt), data-fb, data-ep, data-label, data-title.
import '../styles/epplayer.css';
import { lang } from './i18n.js';
import { createNative } from './epnative.js';

const T = {
  vi: { off: 'Không lặp', one: 'Lặp 1 tập', all: 'Lặp cả album', close: 'Đóng', prev: 'Tập trước', next: 'Tập sau', fs: 'Toàn màn hình', unmute: 'Bật tiếng', play: 'Phát', pause: 'Tạm dừng', seek: 'Thời gian', list: 'Danh sách tập', listen: 'Chế độ nghe', watch: 'Xem video', sleep: 'Hẹn giờ tắt', sleepOff: 'Tắt', endEp: 'Hết tập' },
  en: { off: 'No repeat', one: 'Repeat episode', all: 'Repeat all', close: 'Close', prev: 'Previous', next: 'Next', fs: 'Full screen', unmute: 'Tap to unmute', play: 'Play', pause: 'Pause', seek: 'Seek', list: 'Episodes', listen: 'Listen mode', watch: 'Watch video', sleep: 'Sleep timer', sleepOff: 'Off', endEp: 'End of episode' },
  ja: { off: 'リピートなし', one: '1話リピート', all: '全話リピート', close: '閉じる', prev: '前の話', next: '次の話', fs: '全画面', unmute: 'タップで音声オン', play: '再生', pause: '一時停止', seek: '再生位置', list: 'エピソード一覧', listen: '聴くモード', watch: '動画で見る', sleep: 'スリープタイマー', sleepOff: 'オフ', endEp: 'この話の終わり' },
}[lang] || {};
const MODES = ['off', 'one', 'all'];
const FS = !!document.fullscreenEnabled; // iPhone không có → giữ nút toàn màn hình của Facebook
const ICON_FS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_REP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>';

let fbSdk = null; // Promise<FB> | null
function loadFb() {
  if (fbSdk) return fbSdk;
  fbSdk = new Promise((ok, fail) => {
    if (!document.getElementById('fb-root')) document.body.insertAdjacentHTML('beforeend', '<div id="fb-root"></div>');
    window.fbAsyncInit = () => { window.FB.init({ xfbml: false, version: 'v19.0' }); ok(window.FB); };
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = `https://connect.facebook.net/${{ en: 'en_US', ja: 'ja_JP' }[lang] || 'vi_VN'}/sdk.js`;
    s.onerror = fail;
    document.head.append(s);
    setTimeout(() => fail(new Error('fb timeout')), 6000);
  });
  fbSdk.catch(() => {});
  return fbSdk;
}

export function initEpPlayer() {
  let box = null, list = [], i = 0, last = null, token = 0, fbPlayer = null, ytFrame = null, ytState = -1, nat = null;
  let mode = MODES.includes(localStorage.getItem('xh-ep-repeat')) ? localStorage.getItem('xh-ep-repeat') : 'off';

  // danh sách tập: ưu tiên <script id="ep-list"> (đủ mọi tập, xh_ep_playlist); không có thì gom thẻ trên trang, bỏ trùng, mới nhất trước
  const collect = () => {
    try { const l = JSON.parse(document.getElementById('ep-list')?.textContent || 'null'); if (Array.isArray(l) && l.length) return l; } catch {}
    const seen = new Map();
    document.querySelectorAll('[data-play]').forEach((a) => { const k = a.dataset.ep || a.dataset.play; if (!seen.has(k)) seen.set(k, { ...a.dataset }); });
    return [...seen.values()].sort((a, b) => (+b.ep || 0) - (+a.ep || 0));
  };

  const ytCmd = (func, args = []) => ytFrame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  const ended = () => {
    if (mode === 'one') return replay();
    if (mode === 'all') go(i + 1);
  };
  // lặp 1 tập: Facebook không chịu phát lại sau khi đã hết (seek về 0 rồi đứng yên) → dựng lại trình phát, tự phát như lúc mở
  const replay = () => {
    if (nat && box?.classList.contains('epp--native')) return nat.replay();
    if (ytFrame) { ytCmd('seekTo', [0, true]); ytCmd('playVideo'); }
    else if (box) { box.classList.add('is-swap'); setTimeout(() => { if (!box) return; render(); box.classList.remove('is-swap'); }, 220); }
  };

  // YouTube báo trạng thái qua postMessage (0 = hết video)
  addEventListener('message', (e) => {
    if (!ytFrame || e.source !== ytFrame.contentWindow || typeof e.data !== 'string') return;
    let d; try { d = JSON.parse(e.data); } catch { return; }
    const st = d.event === 'onStateChange' ? d.info : d.event === 'infoDelivery' ? d.info?.playerState : undefined;
    if (st === undefined) return;
    // YouTube báo "hết" (0) nhiều lần liên tiếp → chỉ tính lần chuyển sang 0
    if (st === 0 && ytState !== 0) { ytState = 0; ended(); } else ytState = st;
  });

  const iframe = (src) => {
    const f = document.createElement('iframe');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = src;
    return f;
  };

  const render = () => {
    const it = list[i], my = ++token;
    const frame = box.querySelector('.epp__frame');
    box.classList.toggle('epp--v', it.ratio === '9/16');
    frame.style.setProperty('--r', it.ratio || '16/9');
    box.querySelector('.epp__info small').textContent = `${it.label || ''}${it.label ? ' · ' : ''}${String(i + 1).padStart(2, '0')}/${String(list.length).padStart(2, '0')}`;
    box.querySelector('.epp__info b').textContent = it.title || '';
    box.setAttribute('aria-label', it.title || 'Video');

    // video tự lưu trên web → trình phát riêng (một thẻ <video> cho cả album)
    if (it.kind === 'mp4') {
      nat ||= createNative({ box, T, getList: () => list, getIndex: () => i, go, onEnded: () => ended() });
      if (!box.querySelector('.epp__xtra')) box.querySelector('.epp__btns').prepend(nat.extra);
      box.classList.add('epp--native');
      fbPlayer = null; ytFrame = null;
      nat.mount(frame); nat.load(it);
      return;
    }
    if (nat) { nat.pause(); box.classList.remove('epp--native', 'is-listen', 'is-list', 'is-playing', 'is-idle'); }

    // YouTube → YouTube: giữ NGUYÊN trình phát, chỉ nạp video mới bên trong (như playlist)
    // → trình duyệt không chặn tiếng, đang toàn màn hình (nút của YouTube) vẫn giữ, nghe tắt màn hình vẫn nối tập
    const ytId = it.kind === 'yt' && (String(it.play).match(/embed\/([\w-]{11})/) || [])[1];
    if (ytId && ytFrame && frame.contains(ytFrame)) { ytCmd('loadVideoById', [ytId]); return; }

    fbPlayer = null; ytFrame = null; ytState = -1;
    frame.innerHTML = '';

    if (it.kind === 'fb' && it.fb) {
      // trình phát Facebook chính thức: báo được lúc hết video
      const id = `epp-fb-${my}`;
      const w = Math.round(frame.getBoundingClientRect().width) || 360;
      // có nút toàn màn hình riêng (cả khung xem) thì tắt nút của Facebook: sang tập mới vẫn giữ toàn màn hình
      frame.insertAdjacentHTML('afterbegin', `<div class="fb-video" id="${id}" data-href="${it.fb.replace(/"/g, '&quot;')}" data-width="${w}" data-autoplay="true" data-allowfullscreen="${FS ? 'false' : 'true'}" data-show-text="false"></div>`);
      const fallback = () => { if (my === token) { frame.innerHTML = ''; frame.append(iframe(it.play)); } };
      // khung SDK Facebook tạo chỉ có allow="encrypted-media" → trình duyệt chặn tự phát tập kế; cấp thêm quyền rồi nạp lại khung
      const mo = new MutationObserver(() => {
        const f = frame.querySelector('iframe');
        if (!f || /autoplay/.test(f.getAttribute('allow') || '')) return;
        mo.disconnect();
        f.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
        if (f.src) f.src = f.src;
      });
      mo.observe(frame, { childList: true, subtree: true });
      setTimeout(() => mo.disconnect(), 8000);
      loadFb().then((FB) => {
        if (my !== token) return;
        const onReady = (msg) => {
          if (msg.type !== 'video' || msg.id !== id || my !== token) return;
          const p = fbPlayer = msg.instance;
          let playing = false;
          p.subscribe('startedPlaying', () => { playing = true; frame.querySelector('.epp__unmute') && !p.isMuted() && frame.querySelector('.epp__unmute').remove(); });
          p.subscribe('paused', () => { playing = false; });
          p.subscribe('finishedPlaying', () => { playing = false; if (my === token) ended(); });
          // Facebook tự phát luôn ở chế độ tắt tiếng → thử bật tiếng; trình duyệt chặn (dừng video) thì phát tắt tiếng + nút Bật tiếng
          p.play();
          setTimeout(() => { if (my === token) p.unmute(); }, 900);
          setTimeout(() => {
            if (my !== token) return;
            if (playing && !p.isMuted()) return;
            if (!playing) { p.mute(); p.play(); }
            if (frame.querySelector('.epp__unmute')) return;
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'epp__unmute';
            b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg><span>${T.unmute}</span>`;
            b.addEventListener('click', () => { p.unmute(); p.play(); b.remove(); });
            frame.append(b);
          }, 2400);
        };
        FB.Event.subscribe('xfbml.ready', onReady);
        FB.XFBML.parse(frame);
        setTimeout(() => { if (my === token && !frame.querySelector('iframe')) fallback(); }, 5000);
      }, fallback);
    } else {
      const f = iframe(it.play);
      frame.append(f);
      if (it.kind === 'yt') {
        ytFrame = f;
        f.addEventListener('load', () => {
          f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: my }), '*');
          ytCmd('addEventListener', ['onStateChange']);
        });
      }
    }
  };

  const go = (n) => {
    if (!box || list.length < 2) { if (box && mode !== 'off' && n !== i) replay(); return; }
    i = (n + list.length) % list.length;
    box.classList.add('is-swap');
    setTimeout(() => { if (!box) return; render(); box.classList.remove('is-swap'); }, 220);
  };

  const setMode = (m) => {
    mode = m;
    localStorage.setItem('xh-ep-repeat', m);
    const b = box?.querySelector('.epp__rep');
    if (!b) return;
    b.dataset.mode = m;
    b.querySelector('span').textContent = T[m] || m;
    b.setAttribute('aria-pressed', m !== 'off');
  };

  const close = () => {
    if (!box) return;
    token++;
    box.classList.remove('is-open');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    nat?.stop(); nat = null;
    const b = box; box = null; fbPlayer = null; ytFrame = null;
    setTimeout(() => b.remove(), 350); // đợi mờ dần rồi bỏ khung phát → video dừng
    document.documentElement.classList.remove('epp-lock');
    window.__lenis?.start();
    last?.focus({ preventScroll: true });
  };

  const open = (a) => {
    last = a;
    list = collect();
    i = Math.max(0, list.findIndex((x) => (x.ep || x.play) === (a.dataset.ep || a.dataset.play)));
    box = document.createElement('div');
    box.className = FS ? 'epp' : 'epp no-fs';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<button type="button" class="epp__x" aria-label="${T.close || 'Close'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`
      + (list.length > 1 ? `<button type="button" class="epp__nav epp__nav--prev" aria-label="${T.prev}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="epp__nav epp__nav--next" aria-label="${T.next}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : '')
      + '<div class="epp__stage"><div class="epp__frame"></div></div>'
      + `<div class="epp__bar"><p class="epp__info"><small></small><b></b></p><span class="epp__btns"><button type="button" class="epp__rep">${ICON_REP}<i>1</i><span></span></button><button type="button" class="epp__fs" aria-label="${T.fs}" title="${T.fs}">${ICON_FS}</button></span></div>`;
    document.body.append(box);
    setMode(mode);
    box.querySelector('.epp__x').addEventListener('click', close);
    box.querySelector('.epp__nav--prev')?.addEventListener('click', () => go(i - 1));
    box.querySelector('.epp__nav--next')?.addEventListener('click', () => go(i + 1));
    box.querySelector('.epp__rep').addEventListener('click', () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]));
    box.querySelector('.epp__fs')?.addEventListener('click', () => {
      if (!FS) return nat?.fullscreen();
      if (document.fullscreenElement) document.exitFullscreen();
      else box.requestFullscreen?.().catch(() => {});
    });
    box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('epp__stage')) close(); });
    // vuốt trái/phải (trên khung video thì trình duyệt không cho bắt → vuốt ở vùng quanh video / thanh dưới)
    let sx = null, sy = 0;
    box.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, .epp__seek, .epp__list')) { sx = e.clientX; sy = e.clientY; } });
    box.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? i + 1 : i - 1);
    });
    document.documentElement.classList.add('epp-lock');
    window.__lenis?.stop();
    if (list[i]?.kind === 'mp4') { render(); requestAnimationFrame(() => box?.classList.add('is-open')); } // phát ngay trong lúc bấm → điện thoại cho phát có tiếng
    else requestAnimationFrame(() => { box.classList.add('is-open'); render(); });
    box.querySelector('.epp__x').focus({ preventScroll: true });
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-play]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; // giữ Ctrl/Cmd = mở tab mới như link thường
    e.preventDefault();
    open(a);
  });
  addEventListener('keydown', (e) => {
    if (!box) return;
    if (e.key === 'Escape') { if (box.classList.contains('is-list')) box.classList.remove('is-list'); else close(); return; }
    if (e.key === ' ' && box.classList.contains('epp--native') && !e.target.closest('button')) { e.preventDefault(); nat?.toggle(); return; }
    if (e.key === 'ArrowRight') go(i + 1);
    if (e.key === 'ArrowLeft') go(i - 1);
  });
}
