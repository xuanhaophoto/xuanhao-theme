// Bộ icon nét 1.5px, khung 24×24, currentColor. <span data-icon="ten"></span> sẽ được thay bằng SVG.
const P = {
  camera: '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle class="m-spin" cx="12" cy="13" r="3.6"/><path d="M17.5 9.8h.01"/>',
  aperture: '<g class="m-rot"><circle cx="12" cy="12" r="9"/><path d="M14.3 3.3 8.6 13.2M20.1 8.4H8.7M18.4 17.9 12.7 8M9.7 20.7l5.7-9.9M3.9 15.6h11.4M5.6 6.1l5.7 9.9"/></g>',
  shutter: '<circle cx="12" cy="12" r="9"/><g class="m-rot"><path d="M12 3v6M19.8 7.5l-5.2 3M19.8 16.5l-5.2-3M12 21v-6M4.2 16.5l5.2-3M4.2 7.5l5.2 3"/></g>',
  film: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  timeline: '<path d="M3 6h18M3 18h18"/><rect x="4" y="9" width="7" height="2.5" rx="1"/><rect x="12" y="12.5" width="8" height="2.5" rx="1"/><path class="m-slide" d="M14 4v16"/>',
  play: '<path class="m-bounce" d="M8 5.5v13l10.5-6.5z"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>',
  browser: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M3 8.5h18M6 6.5h.01M8.5 6.5h.01"/>',
  mic: '<g class="m-shake"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></g>',
  wave: '<path d="M3 12h1.5M6.5 8v8M10 5v14M13.5 9v6M17 6.5v11M20.5 12H21"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h2M14 13.5h2M8 16.5h2"/>',
  phone: '<path d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  zalo: '<path d="M12 3.5c-5 0-9 3.4-9 7.6 0 2.4 1.3 4.5 3.3 5.9L5.8 20.5l3.6-2.1c.8.2 1.7.3 2.6.3 5 0 9-3.4 9-7.6s-4-7.6-9-7.6z"/><path d="M8 9h3l-3 4h3M13.5 9v4M16 9v4h1.6"/>',
  messenger: '<path d="M12 3.2c-5 0-8.8 3.6-8.8 8.3 0 2.6 1.2 4.9 3.1 6.4v3l2.8-1.6c.9.3 1.9.4 2.9.4 5 0 8.8-3.6 8.8-8.3S17 3.2 12 3.2z"/><path d="m7.5 13.8 3-3.2 2.2 2 3.8-2.4-3 3.3-2.2-2z"/>',
  facebook: '<path d="M14.5 8H16V4.8h-2.2c-2.4 0-3.8 1.5-3.8 4V11H8v3.2h2V21h3.3v-6.8h2.4L16 11h-2.7V9.2c0-.8.4-1.2 1.2-1.2z"/>',
  tiktok: '<path d="M14 3.5v11.3a3.3 3.3 0 1 1-3.3-3.3M14 3.5c.3 2.6 2 4.3 4.8 4.5"/>',
  spark: '<path class="m-spin" d="M12 3.5l1.6 4.6a3 3 0 0 0 1.8 1.8l4.6 1.6-4.6 1.6a3 3 0 0 0-1.8 1.8L12 19.5l-1.6-4.6a3 3 0 0 0-1.8-1.8L4 11.5l4.6-1.6a3 3 0 0 0 1.8-1.8z"/><path d="M18.5 3v3M17 4.5h3"/>',
  // icon 9 gói trong bảng giá
  'p-aodai': '<path d="M9.5 3.5h5l1.6 3 3 5-1.9 1.1-2.2-3V20.5L12 19l-3 1.5V9.6l-2.2 3-1.9-1.1 3-5z"/><path d="M10.5 3.5 12 5.6l1.5-2.1M12 5.6V19"/>',
  'p-home': '<path d="M3.5 11 12 4l8.5 7M6 9v11.5h12V9"/><path d="M12 17.5s-3-1.8-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.8-3 3.6-3 3.6z"/>',
  'p-outdoor': '<circle class="m-spin" cx="16.5" cy="7.5" r="2"/><path d="M3 19.5l6-8 4.5 5.5 2.5-3 5 5.5zM3 19.5h18"/>',
  'p-catalog': '<rect x="7.5" y="3.5" width="13" height="13" rx="1"/><path d="M4.5 7v13h13M7.5 13l3.5-3.5 3 3 2-2 4.5 4.5"/>',
  'p-lantern': '<path d="M12 2.5v2M9.5 4.5h5M9.5 19.5h5M12 19.5V22"/><ellipse cx="12" cy="12" rx="6.5" ry="7.5"/><path d="M12 4.5c-2.6 2-2.6 13 0 15M12 4.5c2.6 2 2.6 13 0 15"/>',
  'p-blossom': '<g class="m-rot"><circle cx="12" cy="7.3" r="2.9"/><circle cx="16.5" cy="10.5" r="2.9"/><circle cx="14.8" cy="15.8" r="2.9"/><circle cx="9.2" cy="15.8" r="2.9"/><circle cx="7.5" cy="10.5" r="2.9"/></g><circle cx="12" cy="12" r="1.3"/>',
  'p-gift': '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v6.5A1.5 1.5 0 0 0 6.5 20.5h11A1.5 1.5 0 0 0 19 19v-6.5M12 8.5v12M12 8.5C10.5 5 7 4.5 7 6.6 7 8.3 9.5 8.5 12 8.5zM12 8.5c1.5-3.5 5-4 5-1.9 0 1.7-2.5 1.9-5 1.9z"/>',
  'p-family': '<circle cx="8.5" cy="8" r="2.6"/><circle cx="16" cy="9.5" r="2.1"/><path d="M3.5 19.5a5 5 0 0 1 10 0M13.5 19.5a3.8 3.8 0 0 1 7-2.1"/>',
  'p-dish': '<path d="M3 17.5h18M5 17.5a7 7 0 0 1 14 0M12 10.5V8.5M10.5 8.5h3M6 20.5h12"/>',
  'p-glass': '<path d="M4.5 3.5h5.5l-.6 5a2.2 2.2 0 0 1-4.3 0zM7.25 10.7V20M5 20h4.5M14 3.5h5.5l-.6 5a2.2 2.2 0 0 1-4.3 0zM16.75 10.7V20M14.5 20H19M12 2v1.5"/>',
  'p-building': '<path d="M3.5 20.5h17M6 20.5v-15A1.5 1.5 0 0 1 7.5 4h6A1.5 1.5 0 0 1 15 5.5v15M15 9.5h3.5A1.5 1.5 0 0 1 20 11v9.5M9 8h3M9 11.5h3M9 15h3M17.5 13.5v.01M17.5 16.5v.01"/>',
  'p-portrait': '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="10" r="2.6"/><path d="M7.5 17a4.5 4.5 0 0 1 9 0"/>',
  'p-product': '<path d="M5.5 8.5h13l-1.1 11.2a1.5 1.5 0 0 1-1.5 1.3H8.1a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>',
  'p-rings': '<circle cx="9" cy="14.5" r="5"/><circle cx="15" cy="14.5" r="5"/><path d="M13.6 7.8 15 6.1l1.4 1.7L15 9.5z"/>',
  'p-reel': '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 9.5v5l4-2.5z"/><path d="M10.5 18.5h3"/>',
  'p-camcorder': '<rect x="2.5" y="7" width="13" height="10" rx="1.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/><circle cx="6.5" cy="10.5" r="1"/>',
  'p-clapper': '<path d="M3.5 10.5h17v8a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="m3.5 10.5-.6-3a1 1 0 0 1 .8-1.2l14.7-2.6a1 1 0 0 1 1.2.8l.5 2.9z"/><path d="m7.6 5.6 3 4.2M13.1 4.6l3 4.2"/>',
  'p-landing': '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 8h18"/><rect x="6" y="10.5" width="12" height="4" rx=".8"/><path d="M6 17h7"/>',
  'p-pages': '<rect x="7.5" y="3" width="13" height="15" rx="1.5"/><path d="M4.5 7v12.5A1.5 1.5 0 0 0 6 21h10.5"/><path d="M7.5 7h13M10.5 11h7M10.5 14h5"/>',
  'p-cube': '<path d="M12 2.8 20 7.3v9.4L12 21.2l-8-4.5V7.3z"/><path d="M4 7.3 12 12l8-4.7M12 12v9.2"/>',
  arrow: '<path class="m-slide" d="M4 12h15M13.5 6.5 19 12l-5.5 5.5"/>',
  question: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.5a2.4 2.4 0 0 1 4.7.7c0 1.6-2.4 2-2.4 3.6"/><path d="M12 16.9v.1" stroke-width="2.4"/>',
  'arrow-left':'<path d="M20 12H5M10.5 6.5 5 12l5.5 5.5"/>',
  'arrow-down':'<path d="M12 4v15M6.5 13.5 12 19l5.5-5.5"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  heart: '<path d="M12 20.2C6.6 16.4 3 13.1 3 8.9 3 6.2 5.1 4 7.7 4c1.8 0 3.3 1 4.3 2.5C13 5 14.5 4 16.3 4 18.9 4 21 6.2 21 8.9c0 4.2-3.6 7.5-9 11.3z" stroke-linejoin="round"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.3 2.6 2.6 5-5.4"/>',
  send: '<path d="M4 12 20 4l-4.5 16-3.5-6.5z"/><path d="m12 13.5 8-9.5"/>',
  rewind: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2"/><path d="M7.5 1.8 5 3.8l2.4 2"/>',
};

export function renderIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.querySelector('svg')) return;
    const name = el.dataset.icon;
    if (!P[name]) return;
    el.insertAdjacentHTML('afterbegin', `<svg class="ico ico--${name}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`);
  });
}

// Icon tự vẽ nét khi hiện ra + motion nhỏ khi rê chuột
export function initIconMotion(gsap, ScrollTrigger) {
  document.querySelectorAll('.chip, .card, .plan, .sec-head, .contact__links').forEach((group) => {
    const strokes = group.querySelectorAll('.ico path, .ico circle, .ico rect');
    if (!strokes.length) return;
    strokes.forEach((s) => {
      const len = s.getTotalLength ? s.getTotalLength() : 60;
      s.style.strokeDasharray = len;
      s.style.strokeDashoffset = len;
    });
    ScrollTrigger.create({
      trigger: group, start: 'top 85%', once: true,
      onEnter: () => gsap.to(strokes, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.1,
        onComplete: () => strokes.forEach((s) => { s.style.strokeDasharray = ''; s.style.strokeDashoffset = ''; }) }),
    });
  });
  const hoverMap = {
    '.m-rot': { rotate: 60, duration: 0.6, ease: 'power3.out' },
    '.m-shake': { keyframes: { rotate: [0, -10, 10, -6, 6, 0] }, duration: 0.5 },
    '.m-bounce': { keyframes: { y: [0, -3, 0] }, duration: 0.45, ease: 'power2.out' },
    '.m-slide': { keyframes: { x: [0, 4, 0] }, duration: 0.5, ease: 'power2.inOut' },
    '.m-spin': { scale: 1.2, duration: 0.3, yoyo: true, repeat: 1 },
  };
  document.querySelectorAll('a, button:not(.menu-btn), .card, .chip, .plan').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      for (const [sel, vars] of Object.entries(hoverMap)) {
        const t = el.querySelectorAll(sel);
        if (t.length) gsap.fromTo(t, { rotate: 0, x: 0, y: 0, scale: 1 }, { ...vars, transformOrigin: '50% 50%', overwrite: true });
      }
    });
  });
}
